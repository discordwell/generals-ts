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

//! Translated to Rust and changed: of AIPathfind.cpp how a place is found for somebody: free, near to the one where he wants to be, and such that a way leads there.

use crate::cells::*;
use crate::find::search;
use crate::seeker::*;
use crate::*;
use math::basetype::{Coord3D, ICoord2D, RTS};
use math::real::toInt;

const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
const MAX_CELLS_TO_TRY: i32 = 400;

/// From a cell outward, round and round, until `is` says yes or so many cells have been looked at (the round that has begun is finished).
fn spiral(cell: ICoord2D, mut limit: i32, mut is: impl FnMut(i32, i32) -> bool) -> bool {
    let (mut i, mut j, mut delta) = (cell.x, cell.y, 1);
    while limit > 0 {
        for (di, dj) in [(1, 0), (0, 1), (-1, 0), (0, -1)] {
            for _ in 0..delta {
                (i, j) = (i + di, j + dj);
                limit -= 1;
                if is(i, j) {
                    return true;
                }
            }
            delta += (dj != 0) as i32
        }
    }
    false
}

impl Seeker<'_, '_> {
    fn quickDoesPathExist(&self, from: &Coord3D, to: &Coord3D) -> bool {
        if self.who.viewer == Viewer::Nobody {
            return self.pf.quickDoesPathExist(self.w, self.who.surfaces, from, to, self.ignore);
        }
        self.validMovementAt(TerrainLogic_getLayerForDestination(self.w, to), to)
            && self.areTogether(from, to).unwrap_or_else(|| self.pf.quickDoesPathExist(self.w, self.who.surfaces, from, to, self.ignore))
    }

    /// For who goes by what his player knows. The zones know the truth alone.
    fn areTogether(&self, from: &Coord3D, to: &Coord3D) -> Option<bool> {
        let unit = self.who.obj.filter(|_| self.who.viewer != Viewer::Nobody)?;
        object::Large_areTogether(self.w, unit, self.who.surfaces, from, to)
    }

    /// Find an unoccupied spot for a unit to move to.
    /// Returns false if there are no spots available within a reasonable radius.
    pub fn adjustDestination(&self, dest: &mut Coord3D, groupDest: Option<&Coord3D>) -> bool {
        let cell = self.pf.worldToCell(&self.who.room.shifted(dest)).0;
        let layer = TerrainLogic_getLayerForDestination(self.w, groupDest.unwrap_or(dest));
        let mut is = |i, j| self.checkForAdjust(self.who.isHuman, i, j, layer, dest, groupDest);
        if is(cell.x, cell.y) || spiral(cell, MAX_CELLS_TO_TRY, is) {
            return true;
        }
        // Didn't work, so just do simple adjust.
        groupDest.is_some() && self.adjustDestination(dest, None)
    }
    fn checkForAdjust(&self, isHuman: bool, cellX: i32, cellY: i32, layer: PathfindLayerEnum, dest: &mut Coord3D, groupDest: Option<&Coord3D>) -> bool {
        let (w, cells) = (self.w, &self.pf.m_cells);
        let Some(cell) = self.pf.getCell(layer, cellX, cellY) else { return false };
        // no final destinations on cliffs, and check if new cell is in logical map.	(computer can move off logical map)
        if cells.getType(cell) == CELL_CLIFF
            || isHuman && !self.pf.m_logicalExtent.contains(&ICoord2D { x: cellX, y: cellY })
            || !self.checkDestination(cellX, cellY, layer)
        {
            return false;
        }
        let mut adjustDest = self.adjustCoordToCell(cellX, cellY, self.who.room.center, PathfindLayerEnum(cells.getLayer(cell) as i32));
        let Some(obj) = self.who.obj else { return false };
        if !Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT) {
            let pos = w[obj].getPosition();
            let isNearIt = || !self.quickDoesPathExist(pos, dest) && self.quickDoesPathExist(dest, &adjustDest);
            if !isNearIt() && !self.quickDoesPathExist(pos, &adjustDest) {
                return false;
            }
        }
        if let Some(groupDest) = groupDest {
            self.tightenPath(&mut adjustDest, groupDest);
            // Check to see if it is a long way to get to the adjusted destination.
            let cost = search(w, self.who, self.ignore, |search| search.checkPathCost(groupDest, &adjustDest));
            let (dx, dy) = (toInt(groupDest.x - adjustDest.x).abs(), toInt(groupDest.y - adjustDest.y).abs());
            if cost.is_none_or(|cost| 1.4 * ((dx + dy) as Real) < cost as Real) {
                return false;
            }
        }
        *dest = adjustDest;
        true
    }
    /// On a straight line to the goal as near to it as there is a place
    fn tightenPath(&self, from: &mut Coord3D, to: &Coord3D) {
        let layer = TerrainLogic_getLayerForDestination(self.w, from);
        // The original leaves the first of these unset, and the first cell asks for a way from there. The reference puts zeros into it, and near a bridge what the bridge has left on the stack.
        let mut newDestPos = Coord3D::default();
        let mut foundNewDest = false;
        self.pf.iterateCellsAlongLine(from, to, layer, |before, cell, x, y| {
            if before.is_some() && self.pf.m_cells.getLayer(cell) == layer.0 as u8 {
                let mut pos = newDestPos;
                if self.checkForAdjust(true, x, y, layer, &mut pos, None) {
                    (foundNewDest, newDestPos) = (true, pos)
                }
            }
            false
        });
        if foundNewDest {
            *from = newDestPos
        }
    }

    /// Find an unoccupied spot for a unit to land at.
    /// Returns false if there are no spots available within a reasonable radius.
    pub fn adjustToLandingDestination(&self, dest: &mut Coord3D) -> bool {
        let extent = TerrainLogic_getMaximumPathfindExtent(self.w);
        // If the object is off the map & the goal is off the map, it is a scripted setup, so just go to the dest.
        if !extent.isInRegionNoZ(dest) && self.who.obj.is_some_and(|obj| !extent.isInRegionNoZ(self.w[obj].getPosition())) {
            return true;
        }
        let cell = self.pf.worldToCell(&self.who.room.shifted(dest)).0;
        let layer = TerrainLogic_getLayerForDestination(self.w, dest);
        // Any ground unit is in the way.
        let nobody = Who { room: self.who.room, viewer: self.who.viewer, ..Who::nobody() };
        let anybody = Seeker { who: &nobody, ..*self };
        let mut checkForLanding = |cellX, cellY| {
            let Some(cell) = self.pf.getCell(layer, cellX, cellY) else { return false };
            // no final destinations on cliffs, water, etc.
            let isOpen = !matches!(self.pf.m_cells.getType(cell), CELL_CLIFF | CELL_WATER | CELL_IMPASSABLE) && anybody.checkDestination(cellX, cellY, layer);
            if isOpen {
                *dest = self.adjustCoordToCell(cellX, cellY, self.who.room.center, PathfindLayerEnum(self.pf.m_cells.getLayer(cell) as i32))
            }
            isOpen
        };
        checkForLanding(cell.x, cell.y) || spiral(cell, MAX_CELLS_TO_TRY, checkForLanding)
    }

    /// Find an unoccupied spot for a unit to move to that can fire at victim.
    /// Returns false if there are no spots available within a reasonable radius.
    pub fn adjustTargetDestination(&self, target: Target, weapon: Idx<Weapon>, dest: &mut Coord3D) -> bool {
        let Some(obj) = self.who.obj else { return false };
        let (cell, isOutside) = self.pf.worldToCell(&self.who.room.shifted(dest));
        if isOutside {
            return false; // outside of bounds.
        }
        let mut checkForTarget = |cellX, cellY| {
            if !self.checkDestination(cellX, cellY, GROUND) {
                return false;
            }
            let adjustDest = self.adjustCoordToCell(cellX, cellY, self.who.room.center, GROUND);
            let reaches = Weapon::isGoalPosWithinAttackRange(self.w, weapon, obj, &adjustDest, target);
            if reaches {
                *dest = adjustDest
            }
            reaches
        };
        checkForTarget(cell.x, cell.y) || spiral(cell, MAX_CELLS_TO_TRY, checkForTarget)
    }

    /// Find a pathable spot near the destination. Returns false if there are no spots available within a reasonable radius.
    pub fn adjustToPossibleDestination(&self, dest: &mut Coord3D) -> bool {
        let (w, pf, who, cells) = (self.w, self.pf, self.who, &self.pf.m_cells);
        let Some(obj) = who.obj else { return false };
        let (goal, isOutside) = pf.worldToCell(&who.room.shifted(dest));
        if isOutside {
            return false; // outside of bounds.
        }
        // determine goal cell and start cell
        let destinationLayer = TerrainLogic_getLayerForDestination(w, dest);
        let (Some(goalCell), Some(startCell)) = (pf.getCell(destinationLayer, goal.x, goal.y), pf.getClippedCell(w[obj].m_layer, w[obj].getPosition())) else {
            return false;
        };
        let zm = &pf.m_zoneManager;
        let effective = |zone| zm.getEffectiveZone(who.surfaces, who.isCrusher, zone);
        let mut zone1 = effective(cells.getZone(startCell));
        let isObstacle = self.seen.getType(startCell) == CELL_OBSTACLE;
        if isObstacle {
            zone1 = effective(zm.getEffectiveTerrainZone(zone1))
        }
        let pos = w[obj].getPosition();
        let isReached = |to: &Coord3D| self.areTogether(pos, to);
        if isReached(dest).unwrap_or_else(|| zone1 == effective(cells.getZone(goalCell))) && self.checkDestination(goal.x, goal.y, destinationLayer) {
            return true;
        }
        let isReachable = |there: &Coord3D, cell| {
            isReached(there).unwrap_or_else(|| {
                let zone2 = effective(cells.getZone(cell));
                zone1 == if isObstacle { zm.getEffectiveTerrainZone(zone2) } else { zone2 }
            })
        };
        // Where somebody else has the place, and whether a way leads there is asked only of the last of them: among many most places are taken.
        let mut taken = Vec::new();
        let isFound = spiral(goal, MAX_CELLS_TO_TRY, |i, j| {
            // checkForPossible
            let Some(cell) = pf.getCell(destinationLayer, i, j) else { return false };
            let kind = self.seen.getType(cell);
            if if RTS::GENERALS() { kind == CELL_OBSTACLE } else { IS_IMPASSABLE(kind) } {
                return false;
            }
            let there = self.adjustCoordToCell(i, j, who.room.center, destinationLayer);
            if !self.checkDestination(i, j, destinationLayer) {
                taken.push((there, cell));
                return false;
            }
            let isReached = isReachable(&there, cell);
            if isReached {
                *dest = there
            }
            isReached
        });
        // It stays there also when somebody else has the place, in the C++ too.
        if !isFound && let Some((there, _)) = taken.into_iter().rev().find(|(there, cell)| isReachable(there, *cell)) {
            *dest = there
        }
        isFound
    }

    /// Snaps the current position to it's grid location.
    pub fn snapPosition(&self, pos: &mut Coord3D) {
        let cell = self.pf.worldToCell(&self.who.room.shifted(pos)).0;
        *pos = self.adjustCoordToCell(cell.x, cell.y, self.who.room.center, GROUND)
    }
    /// Adjusts a goal position to the center of it's cell.
    pub fn snapClosestGoalPosition(&self, pos: &mut Coord3D) {
        let cells = &self.pf.m_cells;
        let cell = self.pf.worldToCell(&self.who.room.shifted(pos)).0;
        let layer = TerrainLogic_getLayerForDestination(self.w, pos);
        *pos = self.adjustCoordToCell(cell.x, cell.y, self.who.room.center, GROUND);
        if self.checkDestination(cell.x, cell.y, layer) {
            return;
        }
        // Try adjusting by 1.
        let near = || (cell.x - 1..cell.x + 2).flat_map(|i| (cell.y - 1..cell.y + 2).map(move |j| (i, j)));
        let mut found = near().find(|(i, j)| self.checkDestination(*i, *j, layer));
        if found.is_none() && self.who.room.radius == 0 {
            // Try to find an unoccupied cell.
            let isFree = |cell| [ObjectID::INVALID_ID, self.who.id].contains(&cells.getGoalUnit(cell)) || !self.isKnown(cells.getGoalUnit(cell));
            let isNotFixed = |cell| cells.getFlags(cell) != UNIT_PRESENT_FIXED;
            found = near().find(|(i, j)| self.pf.getCell(layer, *i, *j).is_some_and(isFree));
            found = found.or_else(|| near().find(|(i, j)| self.pf.getCell(layer, *i, *j).is_some_and(isNotFixed)))
        }
        if let Some((i, j)) = found {
            *pos = self.adjustCoordToCell(i, j, self.who.room.center, layer)
        }
    }
}
