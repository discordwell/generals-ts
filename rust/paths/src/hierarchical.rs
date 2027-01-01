/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of AIPathfind.cpp the search over blocks of ten by ten cells that goes before the one over cells: the latter stays in the blocks that this one has found.

use crate::cells::*;
use crate::search::*;
use crate::zones::*;
use crate::*;
use math::basetype::{Coord3D, ICoord2D, REAL_TO_INT_FLOOR, RTS, sqr};
use math::trig::Sqrt;

const HUGE_DIST: Real = 1000000.0;
const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;

fn blockOf(cell: ICoord2D) -> ICoord2D {
    ICoord2D { x: cell.x / ZONE_BLOCK_SIZE, y: cell.y / ZONE_BLOCK_SIZE }
}

impl Search<'_, '_> {
    /// Marks the blocks through which the way goes. False: there is none. With `closestOK` one that comes near is enough.
    pub fn findHierarchicalPath(&mut self, from: &Coord3D, rawTo: &Coord3D, crusher: bool, closestOK: bool) -> bool {
        let found = self.findBlocks(from, rawTo, crusher, closestOK);
        self.f.m_isTunneling = false;
        if let Some(goal) = found {
            let path = self.prependCells(from, goal, true);
            if !RTS::GENERALS() {
                self.setPassableAround(&path.m_nodes[0].m_pos)
            }
        }
        self.f.end();
        found.is_some()
    }
    fn findBlocks(&mut self, from: &Coord3D, rawTo: &Coord3D, crusher: bool, closestOK: bool) -> Option<u32> {
        let (s, cells) = (self.s, self.cells());
        let (pf, zm, surfaces) = (s.pf, &s.pf.m_zoneManager, s.who.surfaces);
        if rawTo.x == 0.0 && rawTo.y == 0.0 || !pf.m_isMapReady {
            return None;
        }
        let (mut to, mut clipFrom) = (*rawTo, *from);
        pf.clip(&mut clipFrom, &mut to);
        // determine goal cell
        let goalAt = pf.worldToCell(&to).0;
        let goalCell = pf.getCell(TerrainLogic_getLayerForDestination(s.w, &to), goalAt.x, goalAt.y)?;
        // determine start cell
        let startCell = pf.getClippedCell(TerrainLogic_getLayerForDestination(s.w, from), &clipFrom)?;
        let zoneOf = |cell| zm.getEffectiveZone(surfaces, false, cells.getZone(cell));
        if zoneOf(startCell) != zoneOf(goalCell) || !self.begin(Some((goalCell, goalAt)), startCell, pf.worldToCell(&clipFrom).0) {
            return None;
        }
        let goal = self.f.infoOf(goalCell);
        let start = self.f.infoOf(startCell);
        let blockZone = |cell: ICoord2D| zm.getBlockZone(surfaces, crusher, cell.x, cell.y, cells);
        let (goalBlockZone, goalBlock) =
            if cells.getLayer(goalCell) == LAYER_GROUND { (blockZone(goalAt), Some(blockOf(goalAt))) } else { (cells.getZone(goalCell), None) };

        if cells.getLayer(startCell) != LAYER_GROUND {
            // We're starting on a bridge, so link to land at the bridge end points.
            let bridge = &pf.m_layers[cells.getLayer(startCell) as usize];
            let ends = [bridge.m_startCell, bridge.m_endCell].map(|end| pf.getCell(GROUND, end.x, end.y).map(|cell| (cell, end)));
            if let [Some(one), Some(other)] = ends {
                // Close parent cell;
                self.f.removeFromOpenList(start);
                self.f.close(start);
                for (cell, at) in [one, other] {
                    let info = self.f.allocateInfo(cells, cell, at.x, at.y)?;
                    let (cost, remaining) = (self.costToHierGoal(info, start), self.costToHierGoal(info, goal));
                    let it = self.f.infoMut(info);
                    // The cost so far does not count here, in the C++ too.
                    (it.m_pathParent, it.m_costSoFar, it.m_totalCost) = (start, cost as u16, remaining as u16);
                    self.f.open(info)
                }
            }
        }

        let mut closest = None;
        let mut closestDistSqr = sqr(HUGE_DIST);
        // Continue search until "open" list is empty, or until goal is found.
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            let place = ICoord2D { x: at.x(), y: at.y() };
            let block = blockOf(place);
            let parentZone = if cells.getLayer(at.cell()) == LAYER_GROUND { blockZone(place) } else { cells.getZone(at.cell()) };
            let mut reachedGoal = parentZone == goalBlockZone && goalBlock.is_none_or(|goal| goal == block);
            if !reachedGoal && zm.interactsWithBridge(place.x, place.y) {
                reachedGoal = self.crossBridges(parent, goal, block, parentZone, goalBlockZone, &blockZone)?
            }
            if reachedGoal {
                // success - found a path to the goal
                if parent != goal {
                    self.f.infoMut(goal).m_pathParent = parent
                }
                return Some(goal);
            }
            let (dx, dy) = ((goalAt.x - place.x).abs(), (goalAt.y - place.y).abs());
            let distSqr = (dx * dx) as Real + (dy * dy) as Real;
            if distSqr < closestDistSqr {
                (closest, closestDistSqr) = (Some(parent), distSqr)
            }
            self.f.close(parent);

            let extent = zm.getExtent();
            for (isThere, delta) in [(block.x > 0, (-1, 0)), (block.x < extent.x - 1, (1, 0)), (block.y > 0, (0, -1)), (block.y < extent.y - 1, (0, 1))] {
                if isThere {
                    self.crossSide(parent, goal, block, parentZone, crusher, delta, &blockZone)
                }
            }
        }
        // failure - goal cannot be reached
        closest.filter(|_| closestOK)
    }

    /// PathfindCell::costToHierGoal
    fn costToHierGoal(&self, info: u32, goal: u32) -> u32 {
        let (it, goal) = (self.f.info(info), self.f.info(goal));
        let (dx, dy) = (it.x() - goal.x(), it.y() - goal.y());
        REAL_TO_INT_FLOOR(COST_ORTHOGONAL as Real * Sqrt((dx * dx + dy * dy) as Real) + 0.5) as u32
    }

    /// Goes over all bridges that begin in this block. True if one of them has the goal, None when the original is out of infos.
    fn crossBridges(
        &mut self,
        parent: u32,
        goal: u32,
        block: ICoord2D,
        parentZone: u32,
        goalBlockZone: u32,
        blockZone: &impl Fn(ICoord2D) -> u32,
    ) -> Option<bool> {
        let (pf, cells) = (self.s.pf, self.cells());
        for layer in pf.m_layers.iter().filter(|layer| !layer.isUnused() && !layer.m_destroyed) {
            let (mut near, mut far) = (layer.m_startCell, layer.m_endCell);
            if blockOf(near) != block {
                (near, far) = (far, near)
            }
            if near.x < 0 || near.y < 0 || far.x < 0 || far.y < 0 || blockOf(near) != block || blockZone(near) != parentZone {
                continue;
            }
            // Bridge connects to this block. We have a winner.
            if layer.m_zone == goalBlockZone {
                return Some(true);
            }
            let Some(cell) = pf.getCell(GROUND, far.x, far.y).filter(|cell| !self.f.isOnList(*cell)) else { continue };
            let Some(startCell) = pf.getCell(GROUND, near.x, near.y) else { continue };
            let mut start = parent;
            if startCell != self.f.info(parent).cell() {
                start = self.f.allocateInfo(cells, startCell, near.x, near.y)?;
                self.f.infoMut(start).m_pathParent = parent;
                if !self.f.info(start).isOnList() {
                    self.f.close(start)
                }
            }
            let info = self.f.allocateInfo(cells, cell, far.x, far.y)?;
            let (cost, remaining) = (self.costToHierGoal(info, start), self.costToHierGoal(info, goal));
            let soFar = self.f.info(start).m_costSoFar as u32 + cost;
            let it = self.f.infoMut(info);
            (it.m_pathParent, it.m_costSoFar) = (start, soFar as u16);
            it.m_totalCost = (it.m_costSoFar as u32 + remaining) as u16;
            self.f.open(info)
        }
        Some(false)
    }

    /// Over one side of a block into the next one: from the middle of the side outward, once for each zone that lies there.
    fn crossSide(
        &mut self,
        parent: u32,
        goal: u32,
        block: ICoord2D,
        parentZone: u32,
        crusher: bool,
        (dx, dy): (i32, i32),
        blockZone: &impl Fn(ICoord2D) -> u32,
    ) {
        let pf = self.s.pf;
        let mut examinedZones = Vec::new();
        for i in 1..=ZONE_BLOCK_SIZE {
            let offset = if i & 1 != 0 { -(i >> 1) } else { i >> 1 };
            let along = ZONE_BLOCK_SIZE / 2 + offset;
            let across = if dx + dy > 0 { ZONE_BLOCK_SIZE - 1 } else { 0 };
            let (inX, inY) = if dx != 0 { (across, along) } else { (along, across) };
            let scan = ICoord2D { x: block.x * ZONE_BLOCK_SIZE + inX, y: block.y * ZONE_BLOCK_SIZE + inY };
            let Some(cell) = pf.getCell(GROUND, scan.x, scan.y) else { continue };
            if self.f.isOnList(cell) && parentZone == blockZone(scan) {
                break;
            }
            if self.s.who.isHuman && !pf.m_logicalExtent.contains(&scan) {
                continue;
            }
            self.processHierarchicalCell(scan, cell, (dx, dy), parent, goal, parentZone, &mut examinedZones, crusher)
        }
    }
    fn processHierarchicalCell(
        &mut self,
        scan: ICoord2D,
        newCell: Cell,
        (dx, dy): (i32, i32),
        parent: u32,
        goal: u32,
        parentZone: u32,
        examinedZones: &mut Vec<u32>,
        crusher: bool,
    ) {
        const SURFACE: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
        let (pf, zm, cells) = (self.s.pf, &self.s.pf.m_zoneManager, self.cells());
        if !RTS::GENERALS() && parentZone == UNINITIALIZED_ZONE || parentZone != zm.getBlockZone(SURFACE, crusher, scan.x, scan.y, cells) {
            return;
        }
        // A fault of Zero Hour that stays: only a cell with a unit or an obstacle has an info here, so the search seldom leaves its first block.
        if !RTS::GENERALS() && !cells.hasInfo(newCell) && self.f.infoOf(newCell) == 0 {
            return;
        }
        if self.f.isOnList(newCell) || parentZone != cells.getZone(newCell) {
            return; // already looked at this one.
        }
        let adjacent = ICoord2D { x: scan.x + dx, y: scan.y + dy };
        let Some(adjNewCell) = pf.getCell(GROUND, adjacent.x, adjacent.y).filter(|cell| !self.f.isOnList(*cell)) else { return };
        let newZone = zm.getBlockZone(SURFACE, crusher, adjacent.x, adjacent.y, cells);
        if zm.getEffectiveZone(SURFACE, crusher, newZone) != zm.getEffectiveZone(SURFACE, crusher, parentZone) || examinedZones.contains(&newZone) {
            return; // can't step over. jba.
        }
        let Some(info) = self.f.allocateInfo(cells, newCell, scan.x, scan.y) else { return };
        self.f.close(info);
        let Some(info) = self.f.allocateInfo(cells, adjNewCell, adjacent.x, adjacent.y) else { return };
        let mut cost = self.costToHierGoal(info, parent);
        let remaining = self.costToHierGoal(info, goal);
        if cells.getPinched(adjNewCell) || cells.getPinched(newCell) {
            cost += 2 * COST_ORTHOGONAL
        } else {
            examinedZones.push(newZone)
        }
        let soFar = self.f.info(parent).m_costSoFar as u32 + cost;
        let it = self.f.infoMut(info);
        (it.m_pathParent, it.m_costSoFar) = (parent, soFar as u16);
        it.m_totalCost = (it.m_costSoFar as u32 + remaining) as u16;
        self.f.open(info)
    }
}
