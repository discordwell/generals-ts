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

//! Translated to Rust and changed: of AIPathfind.cpp the ways that a unit asks for: to a place, near to it, to where it can shoot at somebody, away from somebody, or on with the one that it has.

use crate::cells::*;
use crate::field::*;
use crate::lines::LineInRegion;
use crate::search::*;
use crate::seeker::*;
use crate::*;
use math::basetype::{Coord2D, Coord3D, ICoord2D, REAL_TO_INT, RTS, Region2D, sqr};

/// The square of the distance of two cells
fn apart(a: ICoord2D, b: &PathfindCellInfo) -> Real {
    let (dx, dy) = ((a.x - b.x()).abs(), (a.y - b.y()).abs());
    (dx * dx) as Real + (dy * dy) as Real
}

/// The first part of every search: how the unit looks at the ground, and an empty field.
pub fn search<R>(w: &W, who: &Who, ignore: ObjectID, does: impl FnOnce(&mut Search) -> R) -> R {
    let s = Seeker::new(w, who, ignore);
    withField(w.isExact(), |f| {
        if !w.isExact() {
            f.forgetTheLast()
        }
        let found = does(&mut Search { s, f: &mut *f, start: ICoord2D::default(), goal: None });
        f.keepInfos(&s.pf.m_cells);
        found
    })
}
impl Search<'_, '_> {
    fn blocks(&self) -> usize {
        self.s.pf.m_zoneManager.m_zoneBlocks.len()
    }
    pub fn setAllPassable(&mut self) {
        self.f.setAllPassable(self.blocks())
    }
    pub fn clearPassableFlags(&mut self) {
        self.f.clearPassableFlags(self.blocks())
    }
    fn checkDestination(&self, cell: &PathfindCellInfo) -> bool {
        self.s.checkDestination(cell.x(), cell.y(), PathfindLayerEnum(self.cells().getLayer(cell.cell()) as i32))
    }
    /// Where the unit would stand
    fn centerOf(&self, cell: &PathfindCellInfo) -> Coord3D {
        self.s.adjustCoordToCell(cell.x(), cell.y(), self.s.who.room.center, PathfindLayerEnum(self.cells().getLayer(cell.cell()) as i32))
    }
    /// Put parent cell onto closed list - its evaluation is finished -, and see if we can change layers in this cell. Then the cells around it.
    fn goOn(&mut self, parent: u32, attackDistance: i32) -> u32 {
        self.checkChangeLayers(parent);
        self.examineNeighboringCells(parent, attackDistance)
    }
    fn end<R>(&mut self, result: R) -> R {
        self.f.m_isTunneling = false;
        self.f.end();
        result
    }

    /// Find a short, valid path between given locations. Uses A* algorithm. Who calls it has asked quickDoesPathExist.
    pub fn findPath(&mut self, from: &Coord3D, rawTo: &Coord3D) -> Option<Path> {
        self.clearPassableFlags();
        if !self.findHierarchicalPath(from, rawTo, false, false) {
            self.setAllPassable()
        }
        self.internalFindPath(from, rawTo)
    }
    fn internalFindPath(&mut self, from: &Coord3D, rawTo: &Coord3D) -> Option<Path> {
        let (s, cells) = (self.s, self.cells());
        let who = s.who;
        if rawTo.x == 0.0 && rawTo.y == 0.0 || !s.pf.m_isMapReady {
            return None;
        }
        let (mut to, mut clipFrom) = (*rawTo, *from);
        s.pf.clip(&mut clipFrom, &mut to);
        let to = who.room.shifted(&to);
        self.f.m_isTunneling = false;
        let destinationLayer = TerrainLogic_getLayerForDestination(s.w, &to);
        // determine goal cell
        let goalCell = s.pf.getCellAt(destinationLayer, &to)?;
        let goal = s.pf.worldToCell(&to).0;
        if !s.checkDestination(goal.x, goal.y, destinationLayer) {
            return None;
        }
        // determine start cell
        self.start = s.pf.worldToCell(&clipFrom).0;
        let layer = who.obj.map_or(PathfindLayerEnum::LAYER_GROUND, |obj| s.w[obj].m_layer);
        let startCell = s.pf.getClippedCell(layer, &clipFrom)?;

        // Determine if this pathfind is "tunneling" or not.
        // A tunneling pathfind starts from within an obstacle, and is allowed
        // to ignore obstacle cells until it reaches a cell that is no longer
        // classified as an obstacle.  At that point, the pathfind behaves normally.
        let isTunneling = s.seen.getType(startCell) == CELL_OBSTACLE;
        let zm = &s.pf.m_zoneManager;
        let effective = |zone| zm.getEffectiveZone(who.surfaces, who.isCrusher, zone);
        let (mut zone1, mut zone2) = (effective(cells.getZone(startCell)), effective(cells.getZone(goalCell)));
        if layer == PathfindLayerEnum::LAYER_WALL && zone1 == 0 || destinationLayer == PathfindLayerEnum::LAYER_WALL && zone2 == 0 {
            return None;
        }
        if s.seen.isObstaclePresent(goalCell, s.ignore) || isTunneling {
            // Use terrain zones instead of building zones, since we are moving into or out of a building.
            (zone1, zone2) = (effective(zm.getEffectiveTerrainZone(zone1)), effective(zm.getEffectiveTerrainZone(zone2)))
        }
        // sanity check - if destination is invalid, can't path there
        if zone1 != zone2 || !s.validMovementAt(destinationLayer, &to) {
            return None;
        }
        // sanity check - if source is invalid, we have to cheat: somehow we got to an impassable location.
        self.f.m_isTunneling = isTunneling || !s.validMovementAt(layer, from);

        if !self.begin(Some((goalCell, goal)), startCell, self.start) {
            return None;
        }
        // Continue search until "open" list is empty, or until goal is found.
        while let Some(parent) = self.f.takeHead() {
            if self.f.info(parent).cell() == goalCell {
                // success - found a path to the goal
                self.f.m_isTunneling = false;
                // construct and return path
                let path = self.buildActualPath(from, parent, false);
                return self.end(Some(path));
            }
            self.f.close(parent);
            self.goOn(parent, NO_ATTACK);
        }
        // failure - goal cannot be reached
        self.end(None)
    }

    /// The way to the place, or to where one comes as near to it as one can. `rawTo` is that place afterwards.
    pub fn findClosestPath(&mut self, from: &Coord3D, rawTo: &mut Coord3D, blocked: bool, pathCostMultiplier: Real) -> Option<Path> {
        let (s, cells) = (self.s, self.cells());
        let who = s.who;
        let obj = who.obj?;
        if who.surfaces == 0 || !s.pf.m_isMapReady {
            return None;
        }
        self.f.m_isTunneling = false;
        let (mut to, mut clipFrom) = (who.room.shifted(rawTo), *from);
        s.pf.clip(&mut clipFrom, &mut to);
        let destinationLayer = TerrainLogic_getLayerForDestination(s.w, &to);
        // determine goal cell
        let goalCell = s.pf.getClippedCell(destinationLayer, &to)?;
        if cells.getZone(goalCell) == 0 && destinationLayer == PathfindLayerEnum::LAYER_WALL {
            return None;
        }
        let mut goalOnObstacle = false;
        if let Some(goalObj) = s.w.findObjectByID(s.ignore) {
            // Check for object on structure.
            // srj sez: check for obstacle on AIRFIELD... only want to do this for things
            // that are "parked" on the airfield, but not for things hovering over an obstacle
            // (eg, a chinook over a supply dock).
            let ignoreCell = s.pf.getClippedCell(s.w[goalObj].m_layer, s.w[goalObj].getPosition())?;
            let obstacle = cells.getObstacleID(goalCell);
            if obstacle == cells.getObstacleID(ignoreCell) && obstacle != ObjectID::INVALID_ID {
                if s.w.findObjectByID(obstacle).is_some_and(|it| Object::isKindOf(s.w, it, KindOfType::KINDOF_FS_AIRFIELD)) {
                    self.s.ignore = obstacle;
                    goalOnObstacle = true
                } else {
                    goalOnObstacle = s.ignore == obstacle
                }
            }
        }
        let s = self.s;

        // determine start cell
        self.start = s.pf.worldToCell(from).0;
        let layer = s.w[obj].m_layer;
        let startCell = s.pf.getClippedCell(layer, &clipFrom)?;
        let (isOnMap, info) = s.checkForMovement(self.start, layer, who.room, blocked);
        if !s.validMovement(Some(startCell)) || !isOnMap || info.enemyFixed {
            self.f.m_isTunneling = true // We can't move from our current location.  So relax the constraints.
        }
        let startedStuck = self.f.m_isTunneling;
        let mut gotHierarchicalPath = false;
        if !startedStuck {
            self.clearPassableFlags();
            gotHierarchicalPath = self.findHierarchicalPath(from, rawTo, false, true)
        }
        if !gotHierarchicalPath {
            self.setAllPassable()
        }

        let goal = s.pf.worldToCell(&to).0;
        if !self.begin(Some((goalCell, goal)), startCell, s.pf.worldToCell(&clipFrom).0) {
            return None;
        }
        let mut closestCell = None;
        const FLT_MAX: Real = Real::MAX;
        let (mut closestDistanceSqr, mut closestDistScreenSqr) = (FLT_MAX, FLT_MAX);
        let mut count = 0;
        // Continue search until "open" list is empty, or until goal is found.
        let mut foundGoal = false;
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            if at.cell() == goalCell {
                // success - found a path to the goal
                // See if the goal is a valid destination.  If not, accept closest cell.
                if !goalOnObstacle && closestCell.is_some() && !who.canPathThroughUnits && !self.checkDestination(&at) {
                    if RTS::GENERALS() {
                        break;
                    }
                    foundGoal = true;
                    // Continue processing the open list to find a possibly closer cell. jba. [8/25/2003]
                    continue;
                }
                self.f.m_isTunneling = false;
                // construct and return path
                let path = self.buildActualPath(from, parent, blocked);
                return self.end(Some(path));
            }
            self.f.close(parent);
            let distSqr = apart(goal, &at);
            if !self.f.m_isTunneling && self.checkDestination(&at) && (!startedStuck || s.validMovement(Some(at.cell()))) {
                if distSqr < closestDistScreenSqr {
                    closestDistScreenSqr = distSqr
                }
                let cost = at.m_costSoFar as Real;
                const COST_TO_DISTANCE_FACTOR: Real = 1.0 / 10.0;
                const COST_TO_DISTANCE_FACTOR_SQR: Real = COST_TO_DISTANCE_FACTOR * COST_TO_DISTANCE_FACTOR;
                let withCost = distSqr + cost * (cost * COST_TO_DISTANCE_FACTOR_SQR) * pathCostMultiplier;
                if withCost < closestDistanceSqr {
                    closestCell = Some(parent);
                    closestDistanceSqr = withCost
                }
            }
            // If we are 2x farther than the closest location already found, don't continue.
            if distSqr > closestDistScreenSqr * 4.0 && (!gotHierarchicalPath || count > 2000 || closestDistScreenSqr < 10.0 * 10.0 * PATHFIND_CELL_SIZE_F) {
                continue;
            }
            // If we haven't already found the goal cell, continue examining. [8/25/2003]
            if !foundGoal {
                count += self.goOn(parent, NO_ATTACK)
            }
        }
        self.f.m_isTunneling = false;
        // failure - goal cannot be reached, or success - found a path to near the goal
        let path = closestCell.map(|closest| {
            let at = self.f.info(closest);
            rawTo.x = at.x() as Real * PATHFIND_CELL_SIZE_F + PATHFIND_CELL_SIZE_F / 2.0;
            rawTo.y = at.y() as Real * PATHFIND_CELL_SIZE_F + PATHFIND_CELL_SIZE_F / 2.0;
            // construct and return path
            self.buildActualPath(from, closest, blocked)
        });
        self.end(path)
    }

    /// The way to where the weapon reaches the victim, or the place.
    pub fn findAttackPath(&mut self, from: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D, weapon: Idx<Weapon>) -> Option<Path> {
        let (s, cells) = (self.s, self.cells());
        let (w, who) = (s.w, s.who);
        let obj = who.obj?;
        if !s.pf.m_isMapReady {
            return None; // Should always be ok.
        }
        let layer = w[obj].m_layer;
        let curPos = *w[obj].getPosition();
        let targetPos = victim.map_or(*victimPos, |victim| *w[victim].getPosition());
        let target = victim.map_or(Target::Pos(*victimPos), Target::Object);
        let reaches = |pos: &Coord3D| Weapon::isGoalPosWithinAttackRange(w, weapon, obj, pos, target);
        // Quick check:  See if moving couple of cells towards the victim will work.
        let mut delta = Coord3D { x: targetPos.x - curPos.x, y: targetPos.y - curPos.y, z: 0.0 };
        delta.normalize();
        (delta.x, delta.y) = (delta.x * PATHFIND_CELL_SIZE_F, delta.y * PATHFIND_CELL_SIZE_F);
        for i in 1..10 {
            let testPos = Coord3D { x: curPos.x + delta.x * i as Real * 0.5, y: curPos.y + delta.y * i as Real * 0.5, z: curPos.z };
            let at = s.pf.worldToCell(&testPos).0;
            let aCell = s.pf.getCell(layer, at.x, at.y);
            if aCell.is_none() || !s.validMovement(aCell) || !s.checkDestination(at.x, at.y, layer) {
                break;
            }
            if reaches(&testPos) && !s.isAttackViewBlockedByObstacle(&testPos, victim, victimPos) {
                // return path.
                let node = |m_pos| PathNode { m_pos, m_layer: layer, ..Default::default() };
                let mut path = Path { m_nodes: vec![node(curPos), node(testPos)], m_cpopCountdown: Path_MAX_CPOP, ..Default::default() };
                path.m_nodes[0].m_nextOpti = Some(1);
                path.m_nodes[0].setNextOptimized(&testPos);
                return Some(path);
            }
        }

        const ATTACK_CELL_LIMIT: u32 = 2500; // this is a rather expensive operation, so limit the search.
        self.clearPassableFlags();
        if !self.findHierarchicalPath(from, victimPos, who.isCrusher, true) {
            self.setAllPassable()
        }
        let attackDistance = REAL_TO_INT(Weapon::getAttackDistance(w, weapon, obj, victim)) + 3 * PATHFIND_CELL_SIZE;
        // determine start cell
        // since worldtocell truncates, add. Of those in the middle of a cell, and not of the others, in the C++ too.
        let mut objPos = curPos;
        if who.room.center {
            objPos.x += PATHFIND_CELL_SIZE_F / 2.0;
            objPos.y += PATHFIND_CELL_SIZE_F / 2.0
        }
        self.start = s.pf.worldToCell(&objPos).0;
        let startCell = s.pf.getClippedCell(layer, &objPos)?;
        w[obj].m_ai?; // shouldn't happen, but can't move it without an ai.
        // determine goal cell
        let goal = s.pf.worldToCell(&targetPos).0;
        let goalCell = s.pf.getCell(PathfindLayerEnum::LAYER_GROUND, goal.x, goal.y)?;
        self.f.begin(cells);
        let start = self.f.allocateInfo(cells, startCell, self.start.x, self.start.y)?;
        self.f.allocateInfo(cells, goalCell, goal.x, goal.y)?;
        self.f.infoMut(start).m_costSoFar = 0; // start node, no cost to get here
        self.f.open(start);
        self.goal = Some(goal);

        let mut cellCount = 0;
        let checkLOS = victim.is_none_or(|victim| !Object::isSignificantlyAboveTerrain(w, victim));
        // Continue search until "open" list is empty, or until goal is found.
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            let cellCenter = self.centerOf(&at);
            // @todo - Adjust cost intersecting path - closer to front is more expensive. jba.
            if reaches(&cellCenter) && self.checkDestination(&at) {
                // We never want to accept our starting cell.
                // If we could attack from there, we wouldn't be calling
                // FindAttackPath.  Usually happens cause the cell is valid for attack, but
                // a point near the cell center isn't, and that happens to be where the
                // attacker is standing, and it's too close to move to.
                // If through some unfortunate rounding, we end up moving near ourselves,
                // don't want it.
                let (dx, dy) = (cellCenter.x - objPos.x, cellCenter.y - objPos.y);
                let isHere = parent == start || sqr(dx) + sqr(dy) < sqr(PATHFIND_CELL_SIZE_F * 0.5);
                // check line of sight.
                if !isHere && !(checkLOS && s.isAttackViewBlockedByObstacle(&cellCenter, victim, victimPos)) {
                    // success - found a path to the goal. The first game gives back the last cell without counting it: who is next in the queue may still have his way in this frame.
                    if !RTS::GENERALS() {
                        self.f.close(parent)
                    }
                    let isVehicle = !RTS::GENERALS() && who.isVehicle;
                    let to = if isVehicle { self.stripBackwards(parent) } else { parent };
                    // construct and return path
                    let path = self.buildActualPath(&curPos, to, false);
                    self.f.end();
                    return Some(path);
                }
            }
            self.f.close(parent);
            if cellCount < ATTACK_CELL_LIMIT {
                cellCount += self.goOn(parent, attackDistance)
            }
        }
        self.end(None)
    }
    /// Of findAttackPath: a vehicle that somebody blocks stops before him.
    fn stripBackwards(&mut self, goal: u32) -> u32 {
        let (s, cells) = (self.s, self.cells());
        let mut lastBlocked = 0;
        let mut cur = goal;
        let mut useLargeRadius = false;
        // Magic number, yes I know - jba.   It is about 4 * size of an average vehicle width (3 cells) [8/15/2003]
        for _ in 0..12 {
            if cur == 0 {
                break;
            }
            let at = *self.f.info(cur);
            let layer = PathfindLayerEnum(cells.getLayer(at.cell()) as i32);
            let place = ICoord2D { x: at.x(), y: at.y() };
            let room = if useLargeRadius { s.who.room } else { Room { radius: 0, center: true } };
            // If the unit present is idle, it doesn't block allies. [8/18/2003]
            let unit = s.pf.getCell(layer, place.x, place.y).and_then(|cell| s.w.findObjectByID(cells.getPosUnit(cell)));
            let unitIdle = unit.and_then(|unit| s.w[unit].m_ai).is_some_and(|ai| AIInterface::isIdle(s.w, ai));
            let (isOnMap, info) = s.checkForMovement(place, layer, room, false);
            useLargeRadius = !isOnMap || info.enemyFixed || !unitIdle && (info.allyFixedCount != 0 || info.allyGoal);
            if useLargeRadius {
                lastBlocked = cur
            }
            cur = at.m_pathParent
        }
        if lastBlocked == 0 {
            return goal;
        }
        let before = self.f.info(lastBlocked).m_pathParent;
        if before != 0 { before } else { lastBlocked }
    }

    /// Away from whoever is at these places
    pub fn findSafePath(&mut self, repulsorPos1: &Coord3D, repulsorPos2: &Coord3D, repulsorRadius: Real) -> Option<Path> {
        const MAX_CELLS: u32 = 2000; // this is a rather expensive operation, so limit the search.
        let s = self.s;
        let obj = s.who.obj?;
        let from = *s.w[obj].getPosition();
        self.setAllPassable();
        self.beginAt(&from, &from)?;
        let repulsorDistSqr = repulsorRadius * repulsorRadius;
        let (mut cellCount, mut farthestDistanceSqr) = (0, 0.0);
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            let cellCenter = self.centerOf(&at);
            let from = |pos: &Coord3D| {
                let (dx, dy) = (cellCenter.x - pos.x, cellCenter.y - pos.y);
                dx * dx + dy * dy
            };
            let (distSqr1, distSqr2) = (from(repulsorPos1), from(repulsorPos2));
            let distSqr = if distSqr2 < distSqr1 { distSqr2 } else { distSqr1 };
            // If the search space is exhausted, just take the last cell.
            let mut ok = distSqr > repulsorDistSqr || self.f.isOpenEmpty() && cellCount > 0;
            if distSqr > farthestDistanceSqr {
                farthestDistanceSqr = distSqr;
                ok |= cellCount > MAX_CELLS // Already a big search, just take this one.
            }
            if ok && self.checkDestination(&at) {
                // success - found a path to the goal
                let path = self.buildActualPath(s.w[obj].getPosition(), parent, false);
                self.f.end();
                return Some(path);
            }
            self.f.close(parent);
            cellCount += self.goOn(parent, NO_ATTACK)
        }
        self.end(None)
    }
    /// A search without a goal, from where the unit is. `at` is the place by which it counts how far it has come.
    fn beginAt(&mut self, from: &Coord3D, at: &Coord3D) -> Option<()> {
        let s = self.s;
        let obj = s.who.obj.filter(|_| s.pf.m_isMapReady)?; // Should always be ok.
        self.start = s.pf.worldToCell(at).0;
        let startCell = s.pf.getClippedCell(s.w[obj].m_layer, from)?;
        s.w[obj].m_ai?; // shouldn't happen, but can't move it without an ai.
        // The info of a cell in which somebody stands knows its own place, and a new one believes what it is told.
        let isTold = !self.cells().hasInfo(startCell) && self.cells().getFlags(startCell) == NO_UNITS;
        self.begin(None, startCell, if isTold { self.start } else { s.pf.worldToCell(from).0 }).then_some(())
    }
    /// Of patchPath and getMoveAwayFromPath: twice x and never y, in the C++ too.
    fn startShifted(&self, pos: &Coord3D) -> Coord3D {
        let mut pos = *pos;
        if !self.s.who.room.center {
            pos.x += PATHFIND_CELL_SIZE_F * 0.5;
            pos.x += PATHFIND_CELL_SIZE_F * 0.5
        }
        pos
    }

    /// The end of the way that the unit has, with a new beginning: around whoever stands before it.
    pub fn patchPath(&mut self, originalPath: &Path, blocked: bool) -> Option<Path> {
        const CELL_LIMIT: u32 = 2000; // max cells to examine.
        let s = self.s;
        let obj = s.who.obj?;
        let original = &originalPath.m_nodes;
        let last = original.len().checked_sub(1)?;
        self.setAllPassable();
        let currentPosition = *s.w[obj].getPosition();
        self.f.m_isTunneling = false;
        self.beginAt(&currentPosition, &self.startShifted(&currentPosition))?;

        let far = |pos: &Coord3D| sqr(pos.x - currentPosition.x) + sqr(pos.y - currentPosition.y);
        let mut goalPos = original[last].m_pos;
        let mut goalDeltaSqr = far(&goalPos);
        // From the end back to the last node behind which nobody stands
        let mut startNode = last;
        while startNode > 0 {
            let node = &original[startNode];
            let at = s.pf.worldToCell(&node.m_pos).0;
            let isNear = (at.x - self.start.x).abs() <= 2 && (at.y - self.start.y).abs() <= 2;
            let (isOnMap, info) = s.checkForMovement(at, node.m_layer, s.who.room, blocked && isNear);
            if !isOnMap || info.allyFixedCount != 0 || info.enemyFixed {
                break; // Don't patch through cells that are occupied.
            }
            let curSqr = far(&node.m_pos);
            if curSqr < goalDeltaSqr {
                (goalPos, goalDeltaSqr) = (node.m_pos, curSqr)
            }
            startNode -= 1
        }
        if startNode == last {
            self.f.end();
            return None; // no open nodes.
        }
        // The C++ takes an info for this cell and nothing more: it is just using for cost estimates that nobody asks for.
        let candidateGoal = s.pf.getCellAt(PathfindLayerEnum::LAYER_GROUND, &goalPos)?;
        let at = s.pf.worldToCell(&goalPos).0;
        self.f.allocateInfo(self.cells(), candidateGoal, at.x, at.y)?;

        let mut cellCount = 0;
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            let cellCenter = self.centerOf(&at);
            let isAt = |node: &PathNode| cellCenter.x == node.m_pos.x && cellCenter.y == node.m_pos.y;
            if let Some(matchNode) = (startNode + 1..=last).rev().find(|node| isAt(&original[*node])) {
                // success - found a path to the goal
                self.f.m_isTunneling = false;
                // construct and return path
                let mut path = self.prependCells(&currentPosition, parent, s.who.room.center);
                path.m_nodes.extend(original[matchNode + 1..].iter().map(|node| PathNode { m_pos: node.m_pos, m_layer: node.m_layer, ..Default::default() }));
                // cleanup the path by checking line of sight
                self.optimize(&mut path, blocked);
                self.f.end();
                return Some(path);
            }
            self.f.close(parent);
            if cellCount < CELL_LIMIT {
                cellCount += self.goOn(parent, NO_ATTACK)
            }
        }
        self.end(None)
    }

    /// Out of the way of somebody else, so wide is he, and of a second one
    pub fn getMoveAwayFromPath(&mut self, other: Room, pathToAvoid: &Path, pathToAvoid2: Option<&Path>) -> Option<Path> {
        let s = self.s;
        let (who, obj) = (s.who, s.who.obj?);
        self.setAllPassable();
        // determine start cell
        let pos = *s.w[obj].getPosition();
        let layer = s.w[obj].m_layer;
        self.beginAt(&pos, &self.startShifted(&pos))?;
        let (isOnMap, info) = s.checkForMovement(self.start, layer, who.room, false);
        // We can't move from our current location.  So relax the constraints.
        self.f.m_isTunneling = !s.validMovement(s.pf.getClippedCell(layer, &pos)) || !isOnMap || info.enemyFixed;

        let mut boxHalfWidth = who.room.radius as Real * PATHFIND_CELL_SIZE_F - PATHFIND_CELL_SIZE_F / 4.0;
        if who.room.center {
            boxHalfWidth += PATHFIND_CELL_SIZE_F / 2.0
        }
        boxHalfWidth += other.radius as Real * PATHFIND_CELL_SIZE_F;
        if other.center {
            boxHalfWidth += PATHFIND_CELL_SIZE_F / 2.0
        }
        while let Some(parent) = self.f.takeHead() {
            let at = *self.f.info(parent);
            let cellCenter = self.centerOf(&at);
            let bounds = Region2D {
                lo: Coord2D { x: cellCenter.x - boxHalfWidth, y: cellCenter.y - boxHalfWidth },
                hi: Coord2D { x: cellCenter.x + boxHalfWidth, y: cellCenter.y + boxHalfWidth },
            };
            // Always move at least 1 cell. jba.
            let isHere = (at.x(), at.y()) == (self.start.x, self.start.y);
            let overlap = pathInRegion(pathToAvoid, &bounds) || pathToAvoid2.is_some_and(|path| pathInRegion(path, &bounds)) || isHere;
            if !overlap && self.checkDestination(&at) {
                // success - found a path to the goal
                self.f.m_isTunneling = false;
                // construct and return path
                let path = self.buildActualPath(&pos, parent, false);
                self.f.end();
                return Some(path);
            }
            self.f.close(parent);
            self.goOn(parent, NO_ATTACK);
        }
        self.end(None)
    }

    /// What the way costs, as steps of 10 and 14, or None if there is none
    pub fn checkPathCost(&mut self, from: &Coord3D, to: &Coord3D) -> Option<u32> {
        const MAX_CELL_COUNT: u32 = 500;
        let (s, cells) = (self.s, self.cells());
        let goalCell = s.pf.getClippedCell(TerrainLogic_getLayerForDestination(s.w, to), to)?;
        // determine start cell
        let startCell = s.pf.getCellAt(TerrainLogic_getLayerForDestination(s.w, from), from)?;
        if !s.validMovement(Some(startCell)) || !self.begin(Some((goalCell, s.pf.worldToCell(to).0)), startCell, s.pf.worldToCell(from).0) {
            return None;
        }
        let goal = self.goal?;
        let mut cellCount = 0;
        while let Some(parent) = self.f.takeHead() {
            self.f.close(parent);
            let at = *self.f.info(parent);
            if at.cell() == goalCell {
                return self.end(Some(at.m_totalCost as u32));
            }
            if cellCount > MAX_CELL_COUNT {
                continue;
            }
            self.checkChangeLayers(parent);
            let layer = cells.getLayer(at.cell());
            let mut openSides = 0;
            // expand search to neighboring orthogonal cells
            for (i, (dx, dy)) in NEIGHBORS.into_iter().enumerate() {
                let (x, y) = (at.x() + dx, at.y() + dy);
                let Some(cell) = self.getCell(layer, x, y) else { continue };
                // make sure one of the adjacent sides is open.
                if i >= 4 && openSides & SIDES[i] == 0 || !s.validMovement(Some(cell)) {
                    continue;
                }
                openSides |= 1 << i;
                let onList = self.f.isOnList(cell);
                let Some(info) = self.f.allocateInfo(cells, cell, x, y) else { return self.end(Some(cellCount)) }; // Out of cells for pathing...
                cellCount += 1;
                let newCostSoFar = self.costSoFar(info, parent);
                self.f.infoMut(info).m_blockedByAlly = false;
                // already on one of the lists - if existing costSoFar is less, the new cell is on a longer path, so skip it
                if !onList || self.f.info(info).m_costSoFar as u32 > newCostSoFar {
                    self.openCell(info, parent, newCostSoFar, costToGoal(self.f.info(info), goal))
                }
            }
        }
        self.end(None)
    }
}

/// Does the way, corner to corner, go through the region?
fn pathInRegion(path: &Path, bounds: &Region2D) -> bool {
    let mut at = 0;
    while let Some(next) = path.m_nodes.get(at).and_then(|node| node.m_nextOpti) {
        let point = |node: usize| Coord2D { x: path.m_nodes[node].m_pos.x, y: path.m_nodes[node].m_pos.y };
        if LineInRegion(&point(at), &point(next as usize), bounds) {
            return true;
        }
        at = next as usize
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use math::basetype::IRegion2D;
    use std::sync::Arc;
    use threads::Threads;
    use world::{Order, World};

    /// Two machines with one thread and with eight had other ways from then on: a search that had given up let the next one on its thread go through walls. And the cells that it had looked at counted for the next one, so that fewer got their ways in that frame.
    #[test]
    fn a_search_does_not_hear_how_the_one_before_it_ended() {
        let mut w = World::new(Order::Fast(1), 1, Arc::new(()), Arc::new(Threads::new(1)));
        w.put(Pathfinder::default());
        w.ask(|w| {
            let cells = Cells::new(false, IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: 9, y: 9 } });
            search(w, &Who::nobody(), ObjectID::INVALID_ID, |search| {
                search.f.begin(&cells);
                let info = search.f.allocateInfo(&cells, cells.ground(1, 1), 1, 1);
                search.f.open(info.unwrap_or(0));
                search.f.m_isTunneling = true
            });
            assert!(!search(w, &Who::nobody(), ObjectID::INVALID_ID, |search| {
                let isTunneling = search.f.m_isTunneling;
                search.end(isTunneling)
            }));
            assert_eq!(takeCellsExamined(), 0)
        })
    }

    /// Somebody at the left edge of the map who was to make way for others stopped the match: his search begins in his cell and is told the place one to the right of it, in the C++ too, and the cells around it were counted from the cell.
    #[test]
    fn a_search_that_is_told_another_place_than_its_first_cell_goes_on_from_that_place() {
        let mut w = World::new(Order::Exact, 1, Arc::new(()), Arc::new(Threads::new(1)));
        let extent = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: 9, y: 9 } };
        w.put(Pathfinder { m_cells: Cells::new(true, extent), m_logicalExtent: extent, m_isMapReady: true, ..Default::default() });
        w.ask(|w| {
            search(w, &Who::nobody(), ObjectID::INVALID_ID, |search| {
                search.setAllPassable();
                search.f.m_isTunneling = true;
                assert!(search.begin(None, search.cells().ground(0, 5), ICoord2D { x: 1, y: 5 }));
                let parent = search.f.takeHead().unwrap();
                search.examineNeighboringCells(parent, NO_ATTACK);
                let opened: Vec<_> = (0..=3).filter(|x| search.f.isOnList(search.cells().ground(*x, 4))).collect();
                assert_eq!(opened, [0, 1, 2], "the cells beside 1,5");
                search.end(())
            })
        })
    }
}
