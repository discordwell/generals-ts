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

//! Translated to Rust and changed: of AIPathfind.cpp the search itself: from a cell to those around it and along a line toward the goal, what each costs, and the way that comes of it, made shorter.

use crate::cells::*;
use crate::field::*;
use crate::seeker::*;
use crate::zones::ZONE_BLOCK_SIZE;
use crate::*;
use math::basetype::{Coord3D, ICoord2D, REAL_TO_INT, RTS};
use math::real::toInt;
use math::trig::Sqrt;

pub const COST_ORTHOGONAL: u32 = 10;
pub const COST_DIAGONAL: u32 = 14;
pub const NO_ATTACK: i32 = Pathfinder_NO_ATTACK;

// Not in the C++: what examineNeighboringCells and its line toward the goal ask of a cell, which they come by again and again. The answers are remembered until the search ends, since nothing in a search changes what they are made from: no unit or goal
// moves, nothing is built, no relationship and no zone changes, and it is always the same unit that asks.
/// How many allies stand still there, at most the 25 cells of the largest unit
const KNOWN_ALLIES_FIXED: u32 = 31;
const KNOWN_ALLY_MOVING: u32 = 1 << 5;
const KNOWN_ALLY_GOAL: u32 = 1 << 6;
/// checkForMovement says no, or an enemy stands there
const KNOWN_OCCUPIED: u32 = 1 << 7;
/// validMovementPosition says no
const KNOWN_INVALID: u32 = 1 << 8;
/// but a dozer goes through the buildings of everybody who is no enemy
const KNOWN_DOZER_PASSES: u32 = 1 << 9;
const KNOWN_ZONE_CLOSED: u32 = 1 << 10;
/// outside of the logical map, and the unit is a human's
const KNOWN_OUTSIDE: u32 = 1 << 11;
/// examineCellsCallback ends the line here
const KNOWN_ENDS_LINE: u32 = 1 << 12;

/// The neighboring cells: first the orthogonal ones, then the diagonal ones, of which one of the two beside it has to be open.
pub const NEIGHBORS: [(i32, i32); 8] = [(1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (-1, 1), (-1, -1), (1, -1)];
/// For each its two sides, one bit for each neighbor
pub const SIDES: [u32; 8] = [0xff, 0xff, 0xff, 0xff, 1 | 2, 2 | 4, 4 | 8, 8 | 1];

/// Of PathfindCell::costSoFar: count number of direction changes
fn costOfTurn(dir: (i32, i32), prevDir: (i32, i32)) -> u32 {
    if dir == prevDir {
        return 0;
    }
    match dir.0 * prevDir.0 + dir.1 * prevDir.1 {
        1.. => 4, // 45 degree turn
        0 => 8,   // 90 degree turn
        _ => 16,  // 135 degree turn
    }
}
/// What it may cost from here on, at least
pub fn costToGoal(info: &PathfindCellInfo, goal: ICoord2D) -> u32 {
    let (dx, dy) = ((info.x() - goal.x).unsigned_abs(), (info.y() - goal.y).unsigned_abs());
    let (longer, shorter) = if dx > dy { (dx, dy) } else { (dy, dx) };
    COST_ORTHOGONAL * longer + COST_ORTHOGONAL * shorter / 2
}

/// Where a line toward the goal stands: the cell, its cost so far, Bresenham's numerator, and how many steps of the longer side are left.
struct LinePosition {
    cell: i32,
    cost: i32,
    num: i32,
    steps: i32,
}
const HALF_STEP: i32 = COST_ORTHOGONAL as i32 / 2;
/// Not in the C++: goes along a line as long as each cell is on a list and costs no more than the way along the line, and says whether that is so up to the goal. Nine of ten cells are like that, and examineCellsCallback only goes on there.
#[inline]
fn followLine(onLine: &[i32], base: i32, at: &mut LinePosition, (den, numadd): (i32, i32), long: i32, short: i32) -> bool {
    let (mut cell, mut num, mut steps) = (at.cell, at.num, at.steps);
    let mut limit = base + at.cost + HALF_STEP;
    while steps > 0 {
        let sum = num + numadd;
        let full = (den - 1 - sum) >> 31; // -1 when the numerator is full, and else 0: no processor can guess which one comes, so there is no branch for it
        let corner = cell + (short & full);
        let to = corner + long;
        let (cornerCost, cost) = (onLine[corner as usize], onLine[to as usize]);
        if cornerCost > limit || cost > cornerCost + HALF_STEP {
            break;
        }
        num = sum - (den & full);
        limit = cost + HALF_STEP;
        cell = to;
        steps -= 1
    }
    *at = LinePosition { cell, cost: limit - HALF_STEP - base, num, steps };
    steps == 0
}

/// A search that runs
pub struct Search<'a, 'w> {
    pub s: Seeker<'a, 'w>,
    pub f: &'a mut Field,
    /// Where the unit stands
    pub start: ICoord2D,
    /// The cell of the goal, if it goes to one
    pub goal: Option<ICoord2D>,
}

impl<'a, 'w> Search<'a, 'w> {
    pub fn cells(&self) -> &'a Cells {
        &self.s.pf.m_cells
    }
    pub fn getCell(&self, layer: u8, x: i32, y: i32) -> Option<Cell> {
        self.s.pf.getCell(PathfindLayerEnum(layer as i32), x, y)
    }
    /// The cell from which a search begins: startPathfind, and the "open" list contains it alone. Of the goal the original's info has to be there before that of the start.
    pub fn begin(&mut self, goal: Option<(Cell, ICoord2D)>, start: Cell, at: ICoord2D) -> bool {
        self.f.begin(self.cells());
        self.goal = goal.map(|(_, at)| at);
        if let Some((cell, at)) = goal
            && self.f.allocateInfo(self.cells(), cell, at.x, at.y).is_none()
        {
            return false;
        }
        let Some(info) = self.f.allocateInfo(self.cells(), start, at.x, at.y) else { return false };
        let total = goal.map_or(0, |(_, goal)| costToGoal(self.f.info(info), goal));
        let it = self.f.infoMut(info);
        (it.m_costSoFar, it.m_totalCost) = (0, total as u16); // start node, no cost to get here
        self.f.open(info);
        true
    }
    /// The search comes to a cell, for the first time or in a cheaper way.
    pub fn openCell(&mut self, info: u32, parent: u32, costSoFar: u32, costRemaining: u32) {
        self.f.removeFromLists(info);
        let it = self.f.infoMut(info);
        it.m_costSoFar = costSoFar as u16;
        // keep track of path we're building - point back to cell we moved here from
        it.m_pathParent = parent;
        it.m_totalCost = (it.m_costSoFar as u32 + costRemaining) as u16;
        self.f.open(info)
    }
    /// What it costs to come to a cell from this one
    pub fn costSoFar(&self, info: u32, parent: u32) -> u32 {
        let (it, from) = (self.f.info(info), self.f.info(parent));
        let dir = (from.x() - it.x(), from.y() - it.y());
        // diagonal moves cost a bit more than orthogonal ones
        let mut cost = from.m_costSoFar as u32 + if dir.0 == 0 || dir.1 == 0 { COST_ORTHOGONAL } else { COST_DIAGONAL };
        if self.s.seen.getPinched(it.cell()) {
            cost += COST_DIAGONAL
        }
        // Increase cost of turns.
        if from.m_pathParent != 0 {
            let prev = self.f.info(from.m_pathParent);
            cost += costOfTurn((prev.x() - from.x(), prev.y() - from.y()), dir)
        }
        cost
    }
    /// Check to see if we can change layers in this cell.
    pub fn checkChangeLayers(&mut self, parent: u32) {
        let from = *self.f.info(parent);
        let connects = self.cells().getConnectLayer(from.cell());
        if connects == LAYER_INVALID {
            return;
        }
        let Some(newCell) = self.getCell(connects, from.x(), from.y()) else { return };
        if self.f.isOnList(newCell) {
            return; // already on one of the lists
        }
        let Some(info) = self.f.allocateInfo(self.cells(), newCell, from.x(), from.y()) else { return };
        let it = self.f.infoMut(info);
        (it.m_pathParent, it.m_costSoFar, it.m_totalCost) = (parent, from.m_costSoFar, from.m_totalCost);
        self.f.open(info)
    }

    // ---- what a cell means for the unit

    pub fn isZonePassable(&self, x: i32, y: i32) -> bool {
        self.s.pf.m_zoneManager.blockAt(x, y).is_some_and(|block| self.f.m_passable[block])
    }
    /// What a cell means for the unit that searches, as KNOWN_... The C++ asks for each neighbor and in examineCellsCallback again.
    /// Where the ground is looked at from a bridge the answer is not kept, since checkForMovement then looks at the bridge's cells around it.
    fn lookAtCell(&mut self, cell: Cell, x: i32, y: i32, layer: u8) -> u32 {
        if self.cells().getLayer(cell) != layer {
            return self.lookAtNewCell(cell, x, y, layer);
        }
        let known = self.f.m_known[cell.0 as usize];
        if known >> 16 == self.f.m_search {
            return known;
        }
        let known = self.f.m_search << 16 | self.lookAtNewCell(cell, x, y, layer);
        self.f.m_known[cell.0 as usize] = known;
        known
    }
    fn lookAtNewCell(&self, cell: Cell, x: i32, y: i32, layer: u8) -> u32 {
        let (s, cells) = (&self.s, self.cells());
        let mut known = 0;
        if cells.getLayer(cell) == LAYER_GROUND && !self.isZonePassable(x, y) {
            known |= KNOWN_ZONE_CLOSED
        }
        // check if new cell is in logical map.	(computer can move off logical map)
        if s.who.isHuman && !s.pf.m_logicalExtent.contains(&ICoord2D { x, y }) {
            known |= KNOWN_OUTSIDE
        }
        if !s.validMovement(Some(cell)) {
            known |= KNOWN_INVALID;
            if s.who.isDozer
                && s.seen.getType(cell) == CELL_OBSTACLE
                && let (Some(obj), Some(obstacle)) = (s.who.obj, s.w.findObjectByID(s.seen.getObstacleID(cell)))
                && Object::getRelationship(s.w, obj, obstacle) != Relationship::ENEMIES
            {
                known |= KNOWN_DOZER_PASSES
            }
        }
        let (isOnMap, info) = s.checkForMovement(ICoord2D { x, y }, PathfindLayerEnum(layer as i32), s.who.room, false);
        if !isOnMap || info.enemyFixed {
            known |= KNOWN_OCCUPIED
        }
        if info.allyMoving {
            known |= KNOWN_ALLY_MOVING
        }
        if info.allyGoal {
            known |= KNOWN_ALLY_GOAL
        }
        known |= info.allyFixedCount;
        const ENDS: u32 = KNOWN_INVALID | KNOWN_ZONE_CLOSED | KNOWN_OUTSIDE | KNOWN_OCCUPIED | KNOWN_ALLIES_FIXED;
        if known & ENDS != 0 || s.seen.getPinched(cell) || cells.getType(cell) == CELL_CLIFF {
            known |= KNOWN_ENDS_LINE
        }
        known
    }
    /// A cell is on a list with this cost, or ends each line. The next line over it need not look at it.
    fn noteOnLine(&mut self, cell: Cell, layer: u8, known: u32, info: u32) {
        if self.cells().getLayer(cell) != layer {
            return self.f.forgetLine(cell); // From a bridge the ground looks otherwise, so the next line on the ground has to look itself.
        }
        let cost = if known & KNOWN_ENDS_LINE != 0 { LINE_BLOCKED } else { self.f.info(info).m_costSoFar as i32 };
        self.f.m_onLine[cell.0 as usize] = self.f.lineBase() + cost
    }

    // ---- from cell to cell

    /// Opens the cells around this one, and all along a straight line toward the goal. Returns how many of them are new.
    pub fn examineNeighboringCells(&mut self, parent: u32, attackDistance: i32) -> u32 {
        let from = *self.f.info(parent);
        let (parentX, parentY) = (from.x(), from.y());
        let layer = self.cells().getLayer(from.cell());
        let onGround = layer == LAYER_GROUND;
        if attackDistance == NO_ATTACK
            && !self.f.m_isTunneling
            && !self.s.who.downhillOnly
            && let Some(goal) = self.goal
        {
            if onGround { self.examineCellsOnGround(parent, goal) } else { self.examineCellsOnBridge(parent, layer, goal) }
        }

        let (cells, extent) = (self.cells(), self.cells().m_extent);
        let height = cells.column();
        // Most neighbors are on a list already, and m_onLine says so of those that a line may pass.
        let mut toExamine = 0xff;
        if onGround && parentX > extent.lo.x && parentX < extent.hi.x && parentY > extent.lo.y && parentY < extent.hi.y {
            let limit = self.f.lineBase() + LINE_BLOCKED;
            // Around the place that it has, as everywhere here. The first cell of a search may have been told another than its own (`beginAt`).
            let here = cells.ground(parentX, parentY).0 as i32;
            toExamine = NEIGHBORS.iter().enumerate().fold(0, |bits, (i, (dx, dy))| {
                let onLine = self.f.m_onLine[(here + dx * height + dy) as usize];
                bits | ((onLine >= limit) as u32) << i
            })
        }

        let mut cellCount = 0;
        let mut openSides = 0; // one bit for each neighbor
        // expand search to neighboring orthogonal cells
        for (i, (dx, dy)) in NEIGHBORS.into_iter().enumerate() {
            if toExamine & 1 << i == 0 {
                continue;
            }
            let (x, y) = (parentX + dx, parentY + dy);
            let Some(cell) = self.getCell(layer, x, y) else { continue };
            if self.f.isOnList(cell) {
                continue; // we have already examined this one, so continue.
            }
            let known = self.lookAtCell(cell, x, y, layer);
            // make sure one of the adjacent sides is open.
            if known & KNOWN_OUTSIDE != 0 || i >= 4 && openSides & SIDES[i] == 0 {
                continue;
            }
            // do the gravity check here
            if self.s.who.downhillOnly && self.groundHeightOfCell(parentX, parentY) < self.groundHeightOfCell(x, y) {
                continue;
            }
            let mut movementValid = true;
            let dozerHack = known & KNOWN_DOZER_PASSES != 0;
            if known & KNOWN_INVALID != 0 && !dozerHack {
                movementValid = false;
                if !self.f.m_isTunneling {
                    continue;
                }
            }
            if !dozerHack {
                openSides |= 1 << i
            }
            if known & KNOWN_OCCUPIED != 0 {
                if !self.f.m_isTunneling {
                    continue;
                }
                movementValid = false
            }
            let (kind, pinched) = (self.s.seen.getType(cell), self.s.seen.getPinched(cell));
            if movementValid && !pinched {
                //Note to self - only turn off tunneling after check for movement.jba.
                self.f.m_isTunneling = false
            }
            let isNew = self.f.infoOf(cell) == 0 && !cells.hasInfo(cell);
            let Some(info) = self.f.allocateInfo(cells, cell, x, y) else { return cellCount }; // Out of cells for pathing...
            cellCount += isNew as u32;

            let mut newCostSoFar = self.costSoFar(info, parent);
            let isNear = (x - self.start.x).abs() < 10 && (y - self.start.y).abs() < 10;
            if known & KNOWN_ALLY_MOVING != 0 && isNear {
                newCostSoFar += 3 * COST_DIAGONAL
            }
            if kind == CELL_CLIFF && !pinched {
                let climb = self.groundHeightOfCell(parentX, parentY) - self.groundHeightOfCell(x, y);
                if climb.abs() < PATHFIND_CELL_SIZE_F {
                    newCostSoFar += 7 * COST_DIAGONAL
                }
            } else if pinched {
                newCostSoFar += COST_ORTHOGONAL
            }
            let allyFixedCount = known & KNOWN_ALLIES_FIXED;
            self.f.infoMut(info).m_blockedByAlly = allyFixedCount > 0 && !self.s.who.canPathThroughUnits;
            if allyFixedCount > 0 {
                newCostSoFar += 3 * COST_DIAGONAL * if RTS::GENERALS() { allyFixedCount } else { 1 }
            }
            let mut costRemaining = 0;
            if let Some(goal) = self.goal {
                if attackDistance == NO_ATTACK {
                    costRemaining = costToGoal(self.f.info(info), goal)
                } else {
                    let (dx, dy) = (x - goal.x, y - goal.y);
                    let distance = toInt(COST_ORTHOGONAL as Real * Sqrt((dx * dx + dy * dy) as Real)) - attackDistance / 2;
                    costRemaining = distance.max(0) as u32;
                    if known & KNOWN_ALLY_GOAL != 0 {
                        // Infantry can pass through infantry.
                        newCostSoFar += if self.s.who.isVehicle { 3 * COST_ORTHOGONAL } else { COST_ORTHOGONAL }
                    }
                }
            }
            if known & KNOWN_ZONE_CLOSED != 0 {
                newCostSoFar += 100 * COST_ORTHOGONAL
            }
            if kind == CELL_OBSTACLE {
                newCostSoFar += 100 * COST_ORTHOGONAL
            }
            if self.f.m_isTunneling {
                if known & KNOWN_INVALID != 0 {
                    newCostSoFar += 10 * COST_ORTHOGONAL
                }
                costRemaining = 0 // find the closest valid cell.
            }
            self.openCell(info, parent, newCostSoFar, costRemaining);
            self.noteOnLine(cell, layer, known, info)
        }
        cellCount
    }
    fn groundHeightOfCell(&self, x: i32, y: i32) -> Real {
        TerrainLogic_getLayerHeight(self.s.w, x as Real * PATHFIND_CELL_SIZE_F, y as Real * PATHFIND_CELL_SIZE_F, PathfindLayerEnum::LAYER_GROUND)
    }

    /// examineCellsCallback: the info of the cell to which the line has come, or None where it ends.
    fn examineCell(&mut self, parent: u32, to: Cell, x: i32, y: i32, layer: u8) -> Option<u32> {
        let known = self.lookAtCell(to, x, y, layer);
        if known & KNOWN_ENDS_LINE != 0 {
            self.noteOnLine(to, layer, known, 0);
            return None; // abort.
        }
        let newCostSoFar = self.f.info(parent).m_costSoFar as u32 + COST_ORTHOGONAL / 2;
        let info = self.f.allocateInfo(self.cells(), to, x, y)?; // Out of cells for pathing...
        self.f.infoMut(info).m_blockedByAlly = false;
        // already on one of the lists - if existing costSoFar is less, the new cell is on a longer path, so skip it
        let it = self.f.info(info);
        if !it.isOnList() || it.m_costSoFar as u32 > newCostSoFar {
            let remaining = self.goal.map_or(0, |goal| costToGoal(it, goal));
            self.openCell(info, parent, newCostSoFar, remaining)
        }
        self.noteOnLine(to, layer, known, info);
        Some(info)
    }
    /// The line toward the goal on a bridge
    fn examineCellsOnBridge(&mut self, parent: u32, layer: u8, goal: ICoord2D) {
        let from = *self.f.info(parent);
        let (pf, cells) = (self.s.pf, self.cells());
        let mut at = parent;
        // Where the line leaves the bridge, the layer is that of the cell from which it comes.
        pf.iterateCells(ICoord2D { x: from.x(), y: from.y() }, goal, PathfindLayerEnum(layer as i32), |from, to, x, y| {
            let Some(from) = from else { return false };
            match self.examineCell(at, to, x, y, cells.getLayer(from)) {
                Some(info) => {
                    at = info;
                    false
                }
                None => true,
            }
        });
    }
    /// The same for a line on the ground
    fn examineCellsOnGround(&mut self, parent: u32, goal: ICoord2D) {
        let height = self.cells().column();
        let from = *self.f.info(parent);
        let (delta_x, delta_y) = ((goal.x - from.x()).abs(), (goal.y - from.y()).abs());
        let (stepX, stepY) = (if goal.x >= from.x() { 1 } else { -1 }, if goal.y >= from.y() { 1 } else { -1 });
        // The longer side goes on with each step, the shorter one when the numerator is full, and each of the two comes to a cell of its own.
        let steep = delta_x < delta_y;
        let (long, short) = if steep { (stepY, stepX * height) } else { (stepX * height, stepY) };
        let (den, numadd) = if steep { (delta_y, delta_x) } else { (delta_x, delta_y) };
        let mut at = LinePosition { cell: from.m_cell as i32, cost: from.m_costSoFar as i32, num: den >> 1, steps: den };
        while !followLine(&self.f.m_onLine, self.f.lineBase(), &mut at, (den, numadd), long, short) {
            at.num += numadd;
            if at.num >= den {
                at.num -= den;
                if !self.examineCellOnGround(&mut at, short, height) {
                    return;
                }
            }
            if !self.examineCellOnGround(&mut at, long, height) {
                return;
            }
            at.steps -= 1
        }
        if at.num + numadd < den {
            return;
        }
        // One step of the shorter side behind the goal, which may lead off the map.
        let beyond = if steep { ICoord2D { x: goal.x + stepX, y: goal.y } } else { ICoord2D { x: goal.x, y: goal.y + stepY } };
        if self.cells().m_extent.contains(&beyond) {
            self.examineCellOnGround(&mut at, short, height);
        }
    }
    /// One step on such a line. False if the line ends.
    fn examineCellOnGround(&mut self, at: &mut LinePosition, step: i32, height: i32) -> bool {
        let (from, to) = (Cell(at.cell as u32), Cell((at.cell + step) as u32));
        let known = self.f.m_onLine[to.0 as usize].wrapping_sub(self.f.lineBase());
        at.cell += step;
        if known == LINE_BLOCKED {
            return false;
        }
        if known < LINE_BLOCKED {
            let newCostSoFar = at.cost + HALF_STEP;
            at.cost = known;
            if known > newCostSoFar {
                let info = self.f.infoOf(to);
                let remaining = self.goal.map_or(0, |goal| costToGoal(self.f.info(info), goal));
                self.openCell(info, self.f.infoOf(from), newCostSoFar as u32, remaining);
                self.f.m_onLine[to.0 as usize] = self.f.lineBase() + newCostSoFar;
                at.cost = newCostSoFar
            }
            return true;
        }
        let (x, y) = (at.cell / height, at.cell % height);
        let Some(info) = self.examineCell(self.f.infoOf(from), to, x, y, LAYER_GROUND) else { return false };
        at.cost = self.f.info(info).m_costSoFar as i32;
        true
    }

    // ---- the way

    /// Work backwards from goal cell to construct final path.
    pub fn buildActualPath(&mut self, from: &Coord3D, mut goal: u32, blocked: bool) -> Path {
        let parent = self.f.info(goal).m_pathParent;
        let seen = self.s.seen;
        if parent != 0 && seen.getPinched(self.f.info(goal).cell()) && !seen.getPinched(self.f.info(parent).cell()) {
            goal = parent
        }
        let mut path = self.prependCells(from, goal, self.s.who.room.center);
        // cleanup the path by checking line of sight
        self.optimize(&mut path, blocked);
        path
    }
    /// The cells from the unit to this one, as a path that is not optimized yet
    pub fn prependCells(&mut self, from: &Coord3D, goal: u32, center: bool) -> Path {
        // traverse path cells in REVERSE order, creating path in desired order
        // skip the LAST node, as that will be in the same cell as the unit itself - so use the unit's position
        let (s, cells) = (self.s, self.cells());
        let mut path = Path { m_cpopCountdown: Path_MAX_CPOP, ..Default::default() };
        let mut nodes: Vec<PathNode> = Vec::new(); // from the goal on
        let mut prev = 0;
        let mut at = goal;
        let node = |info: &PathfindCellInfo, m_canOptimize| {
            let layer = PathfindLayerEnum(cells.getLayer(info.cell()) as i32);
            PathNode { m_pos: s.adjustCoordToCell(info.x(), info.y(), center, layer), m_layer: layer, m_canOptimize, ..Default::default() }
        };
        let isShort = self.f.info(goal).m_pathParent == 0;
        while self.f.info(at).m_pathParent != 0 {
            let info = *self.f.info(at);
            self.setPassable(info.x(), info.y());
            let before = (prev != 0).then(|| *self.f.info(prev));
            if let Some(before) = before
                && (before.m_x, before.m_y) == (info.m_x, info.m_y)
            {
                // transitioning layers.
                let layer = if cells.getLayer(info.cell()) == LAYER_GROUND { cells.getLayer(before.cell()) } else { cells.getLayer(info.cell()) };
                if let Some(first) = nodes.last_mut() {
                    first.m_layer = PathfindLayerEnum(layer as i32)
                }
                at = info.m_pathParent;
                continue;
            }
            let isCliff = |info: &PathfindCellInfo| cells.getType(info.cell()) == CELL_CLIFF;
            let mut canOptimize = true;
            if let Some(before) = &before
                && isCliff(&info) != isCliff(before)
            {
                if isCliff(&info) { nodes.iter_mut().last().into_iter().for_each(|first| first.m_canOptimize = false) } else { canOptimize = false }
            }
            nodes.push(node(&info, canOptimize));
            path.m_blockedByAlly |= info.m_blockedByAlly;
            if prev != 0 {
                self.f.infoMut(prev).m_pathParent = 0 // Else a circle would not end.
            }
            prev = at;
            at = info.m_pathParent
        }
        let info = *self.f.info(at);
        self.setPassable(info.x(), info.y());
        if isShort {
            // Very short path.
            nodes.push(node(&info, false))
        }
        // put actual start position as first node on the path, so it begins right at the unit's feet
        if nodes.last().is_none_or(|first| first.m_pos.x != from.x || first.m_pos.y != from.y) {
            let m_layer = PathfindLayerEnum(cells.getLayer(info.cell()) as i32);
            nodes.push(PathNode { m_pos: *from, m_layer, ..Default::default() })
        }
        nodes.reverse();
        path.m_nodes = nodes;
        path
    }
    pub fn setPassable(&mut self, x: i32, y: i32) {
        if let Some(block) = self.s.pf.m_zoneManager.blockAt(x, y) {
            self.f.m_passable[block] = true
        }
    }
    /// Expand the hierarchical path around the starting point. jba [8/24/2003]
    /// This allows the unit to get around friendly units that may be near it.
    pub fn setPassableAround(&mut self, pos: &Coord3D) {
        const WIDTH: Real = ZONE_BLOCK_SIZE as Real * PATHFIND_CELL_SIZE_F;
        let at = |by: Real| self.s.pf.worldToCell(&Coord3D { x: pos.x + by, y: pos.y + by, z: pos.z }).0;
        let (lo, hi) = (at(-WIDTH), at(WIDTH));
        for x in lo.x / ZONE_BLOCK_SIZE..=hi.x / ZONE_BLOCK_SIZE {
            for y in lo.y / ZONE_BLOCK_SIZE..=hi.y / ZONE_BLOCK_SIZE {
                self.setPassable(x * ZONE_BLOCK_SIZE, y * ZONE_BLOCK_SIZE)
            }
        }
    }

    /// Optimize the path by checking line of sight
    pub fn optimize(&mut self, path: &mut Path, blocked: bool) {
        self.f.forgetCells();
        let (s, cells) = (self.s, self.cells());
        shorten(path, true, |nodes, layer, anchor, node| {
            let (from, to) = (&nodes[anchor].m_pos, &nodes[node].m_pos);
            if s.isLinePassable(Some(self.f), layer, from, to, blocked, false) {
                return true;
            }
            let isOnCliff = s.pf.getCellAt(layer, to).is_some_and(|cell| cells.getType(cell) == CELL_CLIFF && !cells.getPinched(cell));
            let step = (REAL_TO_INT(to.x - from.x).abs(), REAL_TO_INT(to.y - from.y).abs());
            isOnCliff || step == (PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE)
        })
    }
}

/// Path::optimize and optimizeGroundPath: for each node the farthest one that has a clear line of sight to it is the next one.
pub fn shorten(path: &mut Path, stopsAtCliffs: bool, mut isPassable: impl FnMut(&[PathNode], PathfindLayerEnum, usize, usize) -> bool) {
    let nodes = &mut path.m_nodes;
    let last = nodes.len() - 1;
    let mut anchor = 0;
    // backwards.
    // For each node in the path, check LOS from last node in path, working forward.
    // When a clear LOS is found, keep the resulting straight line segment.
    while anchor != last {
        // find the farthest node in the path that has a clear line-of-sight to this anchor
        let mut layer = nodes[anchor].m_layer;
        let mut curLayer = layer;
        let mut count = 0;
        const ALLOWED_STEPS: i32 = 3; // we can optimize 3 steps to or from a bridge.  Otherwise, we need to insert a point. jba.
        let mut node = anchor + 1;
        while node != last {
            count += 1;
            if curLayer == PathfindLayerEnum::LAYER_GROUND {
                if nodes[node].m_layer != curLayer {
                    layer = nodes[node].m_layer;
                    if count > ALLOWED_STEPS {
                        break;
                    }
                }
            } else if nodes[node + 1].m_layer != curLayer && count > ALLOWED_STEPS {
                break;
            }
            curLayer = nodes[node].m_layer;
            if stopsAtCliffs && !nodes[node].m_canOptimize {
                break;
            }
            node += 1
        }
        if anchor == 0 && stopsAtCliffs {
            layer = nodes[0].m_layer
        }
        while node != anchor && !isPassable(nodes, layer, anchor, node) && !isStraight(nodes, anchor, node) {
            node -= 1
        }
        // for some reason, there may be no clear LOS between the anchor node and the very next node
        let next = if node == anchor { anchor + 1 } else { node };
        let to = nodes[next].m_pos;
        nodes[anchor].m_nextOpti = Some(next as u32);
        nodes[anchor].setNextOptimized(&to);
        anchor = next
    }
    // the path has been optimized
    path.m_isOptimized = true
}
/// Horizontal, diagonal, and vertical steps are passable: all nodes between the two go in one direction.
fn isStraight(nodes: &[PathNode], anchor: usize, node: usize) -> bool {
    let step = |from: usize, to: usize| {
        let (from, to) = (&nodes[from].m_pos, &nodes[to].m_pos);
        (REAL_TO_INT(to.x - from.x), REAL_TO_INT(to.y - from.y))
    };
    let (dx, dy) = step(anchor, node);
    // The C++ writes into dx and dy as it goes, and the next question of the four is asked with what stands there then.
    let steps = || (anchor + 1..node).rev().map(|at| step(at, at + 1));
    let (mut dx, mut dy, mut mightBePassable) = (dx, dy, false);
    if dx == 0 {
        mightBePassable = true;
        for step in steps() {
            dx = step.0;
            mightBePassable &= dx == 0
        }
    }
    if dy == 0 {
        mightBePassable = true;
        for step in steps() {
            dy = step.1;
            mightBePassable &= dy == 0
        }
    }
    for sign in [1, -1] {
        if dx == sign * dy {
            mightBePassable = true;
            for step in steps() {
                (dx, dy) = step;
                mightBePassable &= dy == sign * dx
            }
        }
    }
    mightBePassable
}
