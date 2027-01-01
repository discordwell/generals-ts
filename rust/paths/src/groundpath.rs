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

//! Translated to Rust and changed: of AIPathfind.cpp the way for a whole group: along the ground, as wide as it is asked for.

use crate::cells::*;
use crate::search::*;
use crate::*;
use math::basetype::{Coord3D, ICoord2D, sqr};
use math::real::toInt;

// What the search remembers of a cell: how wide it is there in the lowest byte, and
const CLEAR_DIAMETER: u32 = 0xff;
const BLOCKED: u32 = 1 << 8;
const ZONE_CLOSED: u32 = 1 << 9;

#[derive(Clone, Copy)]
pub struct Width {
    pub diameter: i32,
    pub crusher: bool,
}

impl Search<'_, '_> {
    /// Checks to see if there is enough path width at this cell for ground movement. Returns the width available.
    fn clearCellForDiameter(&self, cellX: i32, cellY: i32, layer: PathfindLayerEnum, width: Width) -> i32 {
        let (s, cells) = (self.s, self.cells());
        let (radius, crusher) = (width.diameter / 2, width.crusher);
        let numCellsAbove = if radius == 0 { 1 } else { radius };
        let cutCorners = radius > 1; // We remove the outside corner cells from the check.
        let widest = if radius == 0 { 1 } else { 2 * radius };
        if layer.0 <= PathfindLayerEnum::LAYER_GROUND.0
            && s.isSquareFree(cellX - radius, cellY - radius, radius + numCellsAbove, Some(&cells.m_notClear), cutCorners)
        {
            return widest;
        }
        let mut clear = true;
        for i in -radius..numCellsAbove {
            for j in -radius..numCellsAbove {
                let isOutside = |at: i32| at == -radius || at == numCellsAbove - 1;
                if cutCorners && isOutside(i) && isOutside(j) {
                    continue; // this is an outside corner cell, and we are cutting corners. jba. :)
                }
                let Some(cell) = s.pf.getCell(layer, cellX + i, cellY + j) else { return 0 }; // off the map.
                let kind = cells.getType(cell);
                if kind != CELL_CLEAR && !(kind == CELL_OBSTACLE && cells.isObstacleFence(cell) && crusher) {
                    clear = false
                }
                if cells.getFlags(cell) == UNIT_PRESENT_FIXED
                    && width.diameter >= 2
                    && let Some(obj) = s.w.findObjectByID(cells.getPosUnit(cell))
                    && Object::getTemplate(s.w, obj).m_crushableLevel > crusher as u8
                {
                    clear = false
                }
                if !clear {
                    break;
                }
            }
        }
        if clear {
            widest
        } else if width.diameter < 2 {
            0
        } else {
            self.clearCellForDiameter(cellX, cellY, layer, Width { diameter: width.diameter - 2, crusher })
        }
    }
    /// What a cell means for this search. It and the straightening of its path come by each cell many times, and nothing that this looks at changes before they end.
    fn lookAtGroundCell(&mut self, cell: Cell, x: i32, y: i32, width: Width) -> u32 {
        let known = self.f.m_known[cell.0 as usize];
        if known >> 16 == self.f.m_search {
            return known;
        }
        let cells = self.cells();
        let layer = cells.getLayer(cell);
        let mut known = self.f.m_search << 16 | self.clearCellForDiameter(x, y, PathfindLayerEnum(layer as i32), width) as u32;
        if cells.getType(cell) != CELL_CLEAR || cells.getPinched(cell) {
            known |= BLOCKED
        }
        // check if we are within 3.
        let isNear = |by: (i32, i32)| self.isZonePassable(x + by.0, y + by.1);
        if layer == LAYER_GROUND && !isNear((0, 0)) && ![(3, 3), (-3, 3), (3, -3), (-3, -3)].into_iter().any(isNear) {
            known |= ZONE_CLOSED
        }
        self.f.m_known[cell.0 as usize] = known;
        known
    }
    /// What it costs to come to a cell from this one.
    fn costOnGround(&mut self, info: u32, parent: u32, width: Width) -> u32 {
        let cost = self.costSoFar(info, parent);
        // See how wide the cell is.
        let at = *self.f.info(info);
        let clearDiameter = (self.lookAtGroundCell(at.cell(), at.x(), at.y(), width) & CLEAR_DIAMETER) as i32;
        if clearDiameter >= width.diameter {
            return cost;
        }
        let delta = width.diameter - clearDiameter;
        toInt(cost as Real + 0.6 * (delta * COST_ORTHOGONAL as i32) as Real) as u32
    }

    /// Find a short, valid path between given locations. Uses A* algorithm.
    pub fn findGroundPath(&mut self, from: &Coord3D, rawTo: &Coord3D, width: Width) -> Option<Path> {
        let (s, cells) = (self.s, self.cells());
        let (pf, zm) = (s.pf, &s.pf.m_zoneManager);
        self.clearPassableFlags();
        if !self.findHierarchicalPath(from, rawTo, false, false) {
            self.setAllPassable()
        }
        if rawTo.x == 0.0 && rawTo.y == 0.0 || !pf.m_isMapReady {
            return None;
        }
        let (mut to, mut clipFrom) = (*rawTo, *from);
        pf.clip(&mut clipFrom, &mut to);
        self.f.m_isTunneling = false;
        let destinationLayer = TerrainLogic_getLayerForDestination(s.w, &to);
        let goalAt = self.wideCellNear(pf.worldToCell(&to).0, destinationLayer, width)?;
        // determine goal cell
        let goalCell = pf.getCell(destinationLayer, goalAt.x, goalAt.y)?;
        // determine start cell
        let startCell = pf.getClippedCell(TerrainLogic_getLayerForDestination(s.w, from), &clipFrom)?;
        let zoneOf = |cell| zm.getEffectiveZone(s.who.surfaces, false, cells.getZone(cell));
        if zoneOf(startCell) != zoneOf(goalCell) || !self.begin(Some((goalCell, goalAt)), startCell, pf.worldToCell(&clipFrom).0) {
            return None;
        }

        // The original sets it for each neighbor except the goal, so that the goal gets what the last cell has left. The reference begins with 0.
        let mut newCostSoFar = 0;
        // Not in the C++: the last neighbor, if its cost was not needed. It is still to be worked out for newCostSoFar.
        let mut withoutCost = 0;
        // Continue search until "open" list is empty, or until goal is found.
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            if at.cell() == goalCell {
                // success - found a path to the goal
                let mut path = self.prependCells(from, parent, false);
                self.optimizeGroundPath(&mut path, width);
                self.f.end();
                return Some(path);
            }
            self.f.close(parent);
            self.checkChangeLayers(parent);
            let layer = cells.getLayer(at.cell());
            self.goAlongLine(parent, layer, goalAt, width);

            // expand search to neighboring orthogonal cells
            let mut openSides = 0;
            for (i, (dx, dy)) in NEIGHBORS.into_iter().enumerate() {
                let (x, y) = (at.x() + dx, at.y() + dy);
                let Some(cell) = self.getCell(layer, x, y) else { continue };
                let known = self.lookAtGroundCell(cell, x, y, width);
                if known & ZONE_CLOSED != 0 {
                    continue;
                }
                let onList = self.f.isOnList(cell);
                if cell != goalCell {
                    // make sure one of the adjacent sides is open.
                    if i >= 4 && openSides & SIDES[i] == 0 || known & BLOCKED != 0 {
                        continue;
                    }
                    openSides |= 1 << i;
                    let Some(info) = self.f.allocateInfo(cells, cell, x, y) else { continue }; // Out of cells for pathing...
                    self.f.infoMut(info).m_blockedByAlly = false;
                    // Most cells are on a list already and cost no more than the step alone.
                    if onList && self.f.info(info).m_costSoFar as u32 <= self.f.info(parent).m_costSoFar as u32 + COST_ORTHOGONAL {
                        withoutCost = info;
                        continue;
                    }
                    withoutCost = 0;
                    newCostSoFar = self.costOnGround(info, parent, width)
                } else if withoutCost != 0 {
                    newCostSoFar = self.costOnGround(withoutCost, parent, width);
                    withoutCost = 0
                }
                let info = self.f.infoOf(cell);
                // already on one of the lists - if existing costSoFar is less, the new cell is on a longer path, so skip it
                if !onList || self.f.info(info).m_costSoFar as u32 > newCostSoFar {
                    self.openCell(info, parent, newCostSoFar, costToGoal(self.f.info(info), goalAt))
                }
            }
            if withoutCost != 0 {
                newCostSoFar = self.costOnGround(withoutCost, parent, width);
                withoutCost = 0
            }
        }
        // failure - goal cannot be reached
        self.f.end();
        None
    }
    /// This cell, or one near it, where it is wide enough
    fn wideCellNear(&self, cell: ICoord2D, layer: PathfindLayerEnum, width: Width) -> Option<ICoord2D> {
        let isWide = |cell: ICoord2D| self.clearCellForDiameter(cell.x, cell.y, layer, width) == width.diameter;
        if isWide(cell) {
            return Some(cell);
        }
        for offset in 1..8 {
            let mut at = cell;
            for (dx, dy) in [(1, 0), (0, 1), (-1, 0), (-1, 0), (0, -1), (0, -1), (1, 0), (1, 0)] {
                (at.x, at.y) = (at.x + dx * offset, at.y + dy * offset);
                if isWide(at) {
                    return Some(at);
                }
            }
        }
        None
    }
    /// groundCellsCallback: opens the cells of a straight line toward the goal, as far as it is wide enough.
    fn goAlongLine(&mut self, parent: u32, layer: u8, goal: ICoord2D, width: Width) {
        let (pf, cells) = (self.s.pf, self.cells());
        let from = *self.f.info(parent);
        let mut at = parent;
        pf.iterateCells(ICoord2D { x: from.x(), y: from.y() }, goal, PathfindLayerEnum(layer as i32), |from, to, x, y| {
            if from.is_none() {
                return false;
            }
            // already on one of the lists, or see how wide the cell is.
            if self.f.isOnList(to) || (self.lookAtGroundCell(to, x, y, width) & CLEAR_DIAMETER) as i32 != width.diameter {
                return true; // abort.
            }
            let Some(info) = self.f.allocateInfo(cells, to, x, y) else { return true }; // Out of cells for pathing...
            let newCostSoFar = self.f.info(at).m_costSoFar as u32 + COST_ORTHOGONAL / 2;
            self.f.infoMut(info).m_blockedByAlly = false;
            self.openCell(info, at, newCostSoFar, costToGoal(self.f.info(info), goal));
            at = info;
            false
        });
    }

    /// Optimize the path by checking line of sight
    fn optimizeGroundPath(&mut self, path: &mut Path, width: Width) {
        let (pf, cells) = (self.s.pf, self.cells());
        shorten(path, false, |nodes, layer, anchor, node| {
            !pf.iterateCellsAlongLine(&nodes[anchor].m_pos, &nodes[node].m_pos, layer, |from, to, x, y| {
                // groundPathPassableCallback
                let toLayer = cells.getLayer(to);
                (self.lookAtGroundCell(to, x, y, width) & CLEAR_DIAMETER) as i32 != width.diameter
                    && !(toLayer != LAYER_GROUND && from.is_some_and(|from| cells.getLayer(from) == toLayer))
            })
        });
        // Remove jig/jogs :) jba.
        let nodes = &mut path.m_nodes;
        let mut anchor = Some(0);
        while let Some(at) = anchor {
            if let Some(node) = nodes[at as usize].m_nextOpti
                && let Some(next) = nodes[node as usize].m_nextOpti
            {
                let (from, to) = (nodes[at as usize].m_pos, nodes[node as usize].m_pos);
                let (dx, dy) = (to.x - from.x, to.y - from.y);
                // If the x & y offsets are less than 2 pathfind cells, kill it.
                if dx * dx + dy * dy < sqr(PATHFIND_CELL_SIZE_F) * 3.9 {
                    let pos = nodes[next as usize].m_pos;
                    nodes[at as usize].m_nextOpti = Some(next);
                    nodes[at as usize].setNextOptimized(&pos)
                }
            }
            anchor = nodes[at as usize].m_nextOpti
        }
    }
}
