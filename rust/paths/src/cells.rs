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

//! Translated to Rust and changed: of AIPathfind.h and AIPathfind.cpp class PathfindCell. The fields of all cells lie side by side: first those of the ground, column by column, behind them those of each bridge and of the walls. So a cell is a number.
//!
//! What stands on a cell is here. The original keeps it in a PathfindCellInfo, of which there are 30,000, together with what a search writes; that is in `field.rs`, once for each thread.

use crate::seeker::Room;
use crate::zones::ZONE_BLOCK_SIZE;
use enums::*;
use fields::fields;
use math::basetype::{ICoord2D, IRegion2D};
use std::collections::BTreeMap;
use std::sync::{Mutex, MutexGuard, PoisonError};
use xfer::{Runs, State};

pub const CELL_CLEAR: u8 = PathfindCell_CellType::CELL_CLEAR.0 as u8;
pub const CELL_WATER: u8 = PathfindCell_CellType::CELL_WATER.0 as u8;
pub const CELL_CLIFF: u8 = PathfindCell_CellType::CELL_CLIFF.0 as u8;
pub const CELL_RUBBLE: u8 = PathfindCell_CellType::CELL_RUBBLE.0 as u8;
pub const CELL_OBSTACLE: u8 = PathfindCell_CellType::CELL_OBSTACLE.0 as u8;
pub const CELL_BRIDGE_IMPASSABLE: u8 = PathfindCell_CellType::CELL_BRIDGE_IMPASSABLE.0 as u8;
pub const CELL_IMPASSABLE: u8 = PathfindCell_CellType::CELL_IMPASSABLE.0 as u8;

pub const NO_UNITS: u8 = PathfindCell_CellFlags::NO_UNITS.0 as u8;
pub const UNIT_GOAL: u8 = PathfindCell_CellFlags::UNIT_GOAL.0 as u8;
pub const UNIT_PRESENT_MOVING: u8 = PathfindCell_CellFlags::UNIT_PRESENT_MOVING.0 as u8;
pub const UNIT_PRESENT_FIXED: u8 = PathfindCell_CellFlags::UNIT_PRESENT_FIXED.0 as u8;
pub const UNIT_GOAL_OTHER_MOVING: u8 = PathfindCell_CellFlags::UNIT_GOAL_OTHER_MOVING.0 as u8;

/// A layer as a byte
pub const LAYER_INVALID: u8 = PathfindLayerEnum::LAYER_INVALID.0 as u8;
pub const LAYER_GROUND: u8 = PathfindLayerEnum::LAYER_GROUND.0 as u8;
pub const LAYER_WALL: u8 = PathfindLayerEnum::LAYER_WALL.0 as u8;

/// Of m_obstacleFlags
const OBSTACLE_IS_FENCE: u8 = 1;
const OBSTACLE_IS_TRANSPARENT: u8 = 2;

const NOBODY: ObjectID = ObjectID::INVALID_ID;
/// CELL_INFOS_TO_ALLOCATE
pub const CELL_INFOS: u32 = 30000;

/// Return true if cell is impassable to ground units. jba. [8/18/2003]
pub fn IS_IMPASSABLE(kind: u8) -> bool {
    kind == CELL_IMPASSABLE || kind == CELL_OBSTACLE || kind == CELL_BRIDGE_IMPASSABLE
}

/// A PathfindCell: its place among all of them.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Cell(pub u32);
impl Cell {
    #[inline(always)]
    fn at(self) -> usize {
        self.0 as usize
    }
}

/// By the rules Original. The original keeps the info of a cell as long as something stands there, from one search to the next, and in it what the last search that has looked at it has said.
#[derive(Clone, Copy, PartialEq, Default, Debug)]
pub struct KeptInfo {
    /// An ally stood in the way. Who comes to the cell from another layer does not look again and goes by this.
    pub m_blockedByAlly: bool,
    /// A search block by block that comes to a bridge goes on from here with this cost, without having said what it is.
    pub m_costSoFar: u16,
}
/// The cells of which one has something to say
#[derive(Debug, Default)]
pub struct KeptInfos(Mutex<BTreeMap<u32, KeptInfo>>);
impl KeptInfos {
    fn all(&self) -> MutexGuard<'_, BTreeMap<u32, KeptInfo>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}
impl Clone for KeptInfos {
    fn clone(&self) -> Self {
        KeptInfos(Mutex::new(self.all().clone()))
    }
}
impl State for KeptInfos {
    fn put(&self, to: &mut Vec<u8>) {
        self.all().iter().flat_map(|(cell, it)| [*cell, it.m_blockedByAlly as u32 | (it.m_costSoFar as u32) << 1]).collect::<Vec<u32>>().put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut all = Vec::<u32>::new();
        all.take(from)?;
        let info = |word: u32| KeptInfo { m_blockedByAlly: word & 1 != 0, m_costSoFar: (word >> 1) as u16 };
        *self.all() = all.as_chunks::<2>().0.iter().map(|[cell, word]| (*cell, info(*word))).collect();
        Ok(())
    }
}

fields! {
    #[derive(Clone)]
    pub struct Cells, state {
        m_type: Runs<u8>, state;
        /// CellFlags: what kind of unit is here
        m_flags: Runs<u8>, state;
        m_layer: Runs<u8>, state;
        /// Where one can change to another layer
        m_connectsToLayer: Runs<u8>, state;
        /// This cell is surrounded by obstacle cells.
        m_pinched: Runs<bool>, state;
        /// Zone. Each zone is a set of adjacent terrain type.  If from & to in the same zone, you can successfully pathfind.
        m_zone: Runs<u32>, state;
        m_obstacleID: Runs<ObjectID>, state;
        m_obstacleFlags: Runs<u8>, state;
        m_posUnit: Runs<ObjectID>, state;
        m_goalUnit: Runs<ObjectID>, state;
        m_goalAircraft: Runs<ObjectID>, state;
        /// One bit for each cell: is somebody there, is it impassable, is it anything but clear? They are written with m_flags and m_type.
        m_occupied: Runs<u32>, state;
        m_impassable: Runs<u32>, state;
        m_notClear: Runs<u32>, state;
        /// Of how many cells the original has an info because something stands there. With its rules there are CELL_INFOS of them for these and for a search together.
        m_infos: u32, state;
        m_hasLimits: bool, state;
        m_keptInfos: KeptInfos, state;
        /// A bit for each 16 cells of which one is another for who wants to go there than it was when the crate `large` looked last. After loading it looks at all.
        m_changed: Vec<u64>, derived;
        /// And which of these 16 it is
        m_changedCells: Vec<u16>, derived;
        /// The same for whoever counts zones (`zones.rs`), which has its own time for it
        m_rezoned: Vec<u64>, derived;
        /// For each block of zones: none of its cells without a zone found one when `updateZonesForModify` looked at all of it, and nothing in it has changed since
        m_findsNoZone: Vec<bool>, derived;
        /// Grid extent limits, of the ground: it begins at 0.
        m_extent: IRegion2D = NO_MAP, state;
    }
}

/// `m_changed` and `m_changedCells` of the cells
#[derive(Default)]
pub struct Touched {
    blocks: Vec<u64>,
    cells: Vec<u16>,
}
impl Touched {
    pub fn isEmpty(&self) -> bool {
        self.blocks.iter().all(|bits| *bits == 0)
    }
    /// Each of them, and none is left. Of a state that somebody has just taken nobody knows which, and it is all.
    pub fn drain(&mut self, mut each: impl FnMut(Cell)) {
        for (word, bits) in self.blocks.iter_mut().enumerate() {
            let mut left = std::mem::take(bits);
            while left != 0 {
                let block = word * 64 + left.trailing_zeros() as usize;
                left &= left - 1;
                let mut cells = self.cells.get_mut(block).map_or(0, std::mem::take);
                while cells != 0 {
                    each(Cell((block << 4) as u32 + cells.trailing_zeros()));
                    cells &= cells - 1
                }
            }
        }
    }
}

/// Nothing lies in it.
const NO_MAP: IRegion2D = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: -1, y: -1 } };

fn setBit(bits: &mut [u32], at: usize, set: bool) {
    let bit = 1 << (at & 31);
    if set { bits[at >> 5] |= bit } else { bits[at >> 5] &= !bit }
}
/// The bits from this one on, 32 of them
#[inline(always)]
pub fn bitsFrom(bits: &[u32], at: usize) -> u32 {
    let word = at >> 5;
    ((bits[word] as u64 | (bits[word + 1] as u64) << 32) >> (at & 31)) as u32
}

impl Cells {
    /// The ground, and nothing on it
    pub fn new(m_hasLimits: bool, m_extent: IRegion2D) -> Cells {
        let mut cells = Cells { m_hasLimits, m_extent, ..Default::default() };
        cells.add(cells.groundCount(), LAYER_GROUND);
        cells
    }
    pub fn groundCount(&self) -> usize {
        ((self.m_extent.hi.x + 1) * (self.m_extent.hi.y + 1)) as usize
    }
    /// So many cells of a column of the ground, one after the other
    #[inline(always)]
    pub fn column(&self) -> i32 {
        self.m_extent.hi.y + 1
    }
    /// The cell of the ground at a place on the map
    #[inline(always)]
    pub fn ground(&self, x: i32, y: i32) -> Cell {
        Cell((x * self.column() + y) as u32)
    }
    pub fn zonesOfGround(&mut self) -> &mut [u32] {
        let count = self.groundCount();
        &mut self.m_zone[..count]
    }
    /// So many more, and the first of them
    pub fn add(&mut self, count: usize, layer: u8) -> u32 {
        let first = self.m_type.len();
        let all = first + count;
        // First comes the ground, which is nearly all, and then each bridge. A vector that grows by itself would take twice the room for them: 90 MB for nothing on the largest maps.
        fn room<T>(each: &mut Vec<T>, all: usize) {
            if each.capacity() < all {
                each.reserve_exact(all + all / 16 - each.len())
            }
        }
        for each in [&mut self.m_type, &mut self.m_flags, &mut self.m_layer, &mut self.m_connectsToLayer, &mut self.m_obstacleFlags] {
            room(each, all)
        }
        room(&mut self.m_pinched, all);
        room(&mut self.m_zone, all);
        for each in [&mut self.m_obstacleID, &mut self.m_posUnit, &mut self.m_goalUnit, &mut self.m_goalAircraft] {
            room(each, all)
        }
        self.m_type.resize(all, CELL_CLEAR);
        self.m_flags.resize(all, NO_UNITS);
        self.m_layer.resize(all, layer);
        self.m_connectsToLayer.resize(all, LAYER_INVALID);
        self.m_pinched.resize(all, false);
        self.m_obstacleFlags.resize(all, 0);
        self.m_zone.resize(all, 0);
        for each in [&mut self.m_obstacleID, &mut self.m_posUnit, &mut self.m_goalUnit, &mut self.m_goalAircraft] {
            each.resize(all, NOBODY)
        }
        for bits in [&mut self.m_occupied, &mut self.m_impassable, &mut self.m_notClear] {
            bits.resize((all >> 5) + 2, 0)
        }
        self.m_changed.resize((all >> 10) + 1, 0);
        self.m_changedCells.resize((all >> 4) + 1, 0);
        self.m_rezoned.resize((all >> 10) + 1, 0);
        first as u32
    }
    pub fn len(&self) -> usize {
        self.m_type.len()
    }
    pub fn is_empty(&self) -> bool {
        self.m_type.is_empty()
    }

    #[inline(always)]
    pub fn getType(&self, cell: Cell) -> u8 {
        self.m_type[cell.at()]
    }
    #[inline(always)]
    pub fn getFlags(&self, cell: Cell) -> u8 {
        self.m_flags[cell.at()]
    }
    #[inline(always)]
    pub fn getLayer(&self, cell: Cell) -> u8 {
        self.m_layer[cell.at()]
    }
    #[inline(always)]
    pub fn getConnectLayer(&self, cell: Cell) -> u8 {
        self.m_connectsToLayer[cell.at()]
    }
    pub fn setConnectLayer(&mut self, cell: Cell, layer: u8) {
        if std::mem::replace(&mut self.m_connectsToLayer[cell.at()], layer) != layer {
            self.touch(cell)
        }
    }
    fn touch(&mut self, cell: Cell) {
        let at = cell.at() >> 4;
        for bits in [&mut self.m_changed, &mut self.m_rezoned] {
            if bits.len() <= at >> 6 {
                bits.resize((self.m_type.len() >> 10) + 1, 0)
            }
            bits[at >> 6] |= 1 << (at & 63)
        }
        if self.m_changedCells.len() <= at {
            self.m_changedCells.resize((self.m_type.len() >> 4) + 1, 0)
        }
        self.m_changedCells[at] |= 1 << (cell.at() & 15);
        self.findsZone(cell, true)
    }
    /// For the crate `large`: what has changed since it asked last
    pub fn takeChanged(&mut self) -> Touched {
        Touched { blocks: std::mem::take(&mut self.m_changed), cells: std::mem::take(&mut self.m_changedCells) }
    }
    /// It has looked at all of them, and gives back the memory.
    pub fn giveBack(&mut self, touched: Touched) {
        (self.m_changed, self.m_changedCells) = (touched.blocks, touched.cells)
    }
    fn blockOf(&self, cell: Cell) -> usize {
        let (column, size) = (self.column().max(1) as usize, ZONE_BLOCK_SIZE as usize);
        cell.at() / column / size * column.div_ceil(size) + cell.at() % column / size
    }
    /// Whether it is worth a look if the cells without a zone in the block of this one find one
    pub fn mayFindZone(&self, cell: Cell) -> bool {
        self.m_findsNoZone.get(self.blockOf(cell)) != Some(&true)
    }
    pub fn findsZone(&mut self, cell: Cell, may: bool) {
        // A bridge has cells too, behind those of the ground.
        if cell.at() >= self.groundCount() || may && self.m_findsNoZone.is_empty() {
            return;
        }
        let block = self.blockOf(cell);
        if self.m_findsNoZone.len() <= block {
            self.m_findsNoZone.resize(block + 1, false)
        }
        self.m_findsNoZone[block] = !may
    }
    #[inline(always)]
    pub fn getPinched(&self, cell: Cell) -> bool {
        self.m_pinched[cell.at()]
    }
    pub fn setPinched(&mut self, cell: Cell, pinched: bool) {
        if std::mem::replace(&mut self.m_pinched[cell.at()], pinched) != pinched {
            self.touch(cell)
        }
    }
    #[inline(always)]
    pub fn getZone(&self, cell: Cell) -> u32 {
        self.m_zone[cell.at()]
    }
    pub fn setZone(&mut self, cell: Cell, zone: u32) {
        self.m_zone[cell.at()] = zone
    }
    #[inline(always)]
    pub fn getGoalUnit(&self, cell: Cell) -> ObjectID {
        self.m_goalUnit[cell.at()]
    }
    #[inline(always)]
    pub fn getPosUnit(&self, cell: Cell) -> ObjectID {
        self.m_posUnit[cell.at()]
    }
    #[inline(always)]
    pub fn getGoalAircraft(&self, cell: Cell) -> ObjectID {
        self.m_goalAircraft[cell.at()]
    }
    #[inline(always)]
    pub fn getObstacleID(&self, cell: Cell) -> ObjectID {
        self.m_obstacleID[cell.at()]
    }
    #[inline(always)]
    pub fn isObstacleFence(&self, cell: Cell) -> bool {
        self.m_obstacleFlags[cell.at()] & OBSTACLE_IS_FENCE != 0
    }
    pub fn isObstacleTransparent(&self, cell: Cell) -> bool {
        self.m_obstacleFlags[cell.at()] & OBSTACLE_IS_TRANSPARENT != 0
    }
    /// Return true if the given object ID is registered as an obstacle in this cell
    #[inline]
    pub fn isObstaclePresent(&self, cell: Cell, objID: ObjectID) -> bool {
        objID != ObjectID::INVALID_ID && self.getType(cell) == CELL_OBSTACLE && self.getObstacleID(cell) == objID
    }
    /// Whether the original has an info for it also when nobody searches: something stands there.
    #[inline]
    pub fn hasInfo(&self, cell: Cell) -> bool {
        let at = cell.at();
        self.m_type[at] == CELL_OBSTACLE || self.m_goalAircraft[at] != NOBODY || self.m_hasLimits && self.m_flags[at] != NO_UNITS
    }
    /// How many infos are left for a search. In Optimized what stands there takes none of them, but there are no more either: a search into a building would look at all of a large map.
    pub fn infosLeft(&self) -> u32 {
        CELL_INFOS.saturating_sub(if self.m_hasLimits { self.m_infos } else { 0 })
    }

    fn writeType(&mut self, cell: Cell, kind: u8) {
        if std::mem::replace(&mut self.m_type[cell.at()], kind) == kind {
            return;
        }
        self.touch(cell);
        setBit(&mut self.m_impassable, cell.at(), IS_IMPASSABLE(kind));
        setBit(&mut self.m_notClear, cell.at(), kind != CELL_CLEAR)
    }
    /// The number of infos that are taken stays right.
    fn change(&mut self, cell: Cell, change: impl FnOnce(&mut Self)) {
        let had = self.hasInfo(cell);
        change(self);
        let has = self.hasInfo(cell);
        self.m_infos = self.m_infos + has as u32 - had as u32;
        if self.m_hasLimits && had && !has {
            self.m_keptInfos.all().remove(&cell.0);
        }
    }
    /// Calls `each` for those of so many cells, one after the other from this one on, in which somebody is or to which somebody goes.
    #[inline]
    pub fn eachOccupied(&self, first: Cell, count: usize, mut each: impl FnMut(Cell)) {
        for at in (0..count).step_by(32) {
            let mut bits = bitsFrom(&self.m_occupied, first.at() + at) & if count - at < 32 { (1 << (count - at)) - 1 } else { u32::MAX };
            while bits != 0 {
                each(Cell(first.0 + at as u32 + bits.trailing_zeros()));
                bits &= bits - 1
            }
        }
    }
    /// What the last search that has looked at this cell left in the info that it keeps
    pub fn keptInfo(&self, cell: Cell) -> KeptInfo {
        if !self.m_hasLimits || !self.hasInfo(cell) {
            return KeptInfo::default();
        }
        self.m_keptInfos.all().get(&cell.0).copied().unwrap_or_default()
    }
    /// A search is over: what it leaves behind in the cells that keep their infos
    pub fn keepInfos(&self, searched: impl Iterator<Item = (Cell, KeptInfo)>) {
        if self.m_hasLimits {
            let mut all = self.m_keptInfos.all();
            for (cell, info) in searched.filter(|it| self.hasInfo(it.0)) {
                if info == KeptInfo::default() {
                    all.remove(&cell.0)
                } else {
                    all.insert(cell.0, info)
                };
            }
        }
    }

    /// Reset the cell to default values
    pub fn reset(&mut self, cell: Cell) {
        self.change(cell, |all| {
            let at = cell.at();
            all.writeType(cell, CELL_CLEAR);
            all.touch(cell);
            (all.m_zone[at], all.m_pinched[at], all.m_connectsToLayer[at]) = (0, false, LAYER_INVALID);
            (all.m_obstacleID[at], all.m_obstacleFlags[at], all.m_goalAircraft[at]) = (NOBODY, 0, NOBODY);
            (all.m_posUnit[at], all.m_goalUnit[at]) = (NOBODY, NOBODY);
            all.setFlagsOfUnits(cell)
        })
    }
    /// Flag this cell as given type.
    pub fn setType(&mut self, cell: Cell, kind: u8) {
        self.change(cell, |all| all.writeType(cell, if all.m_obstacleID[cell.at()] != NOBODY { CELL_OBSTACLE } else { kind }))
    }
    /// Flag this cell as an obstacle, from the given one.
    /// Return true if cell was flagged.
    pub fn setTypeAsObstacle(&mut self, cell: Cell, obstacle: ObjectID, isRubble: bool, isFence: bool, isTransparent: bool) -> bool {
        if !matches!(self.getType(cell), CELL_CLEAR | CELL_IMPASSABLE) {
            return false;
        }
        self.change(cell, |all| {
            all.writeType(cell, if isRubble { CELL_RUBBLE } else { CELL_OBSTACLE });
            all.m_obstacleID[cell.at()] = if isRubble { NOBODY } else { obstacle };
            all.m_obstacleFlags[cell.at()] = if isRubble { 0 } else { isFence as u8 * OBSTACLE_IS_FENCE + isTransparent as u8 * OBSTACLE_IS_TRANSPARENT }
        });
        true
    }
    /// Unflag this cell as an obstacle, from the given one.
    /// Return true if this cell was previously flagged as an obstacle by this object.
    pub fn removeObstacle(&mut self, cell: Cell, obstacle: ObjectID) -> bool {
        if self.getType(cell) == CELL_RUBBLE {
            self.writeType(cell, CELL_CLEAR)
        }
        if self.getObstacleID(cell) != obstacle {
            return false;
        }
        self.change(cell, |all| {
            all.writeType(cell, CELL_CLEAR);
            (all.m_obstacleID[cell.at()], all.m_obstacleFlags[cell.at()]) = (NOBODY, 0)
        });
        true
    }

    /// Whether the original could write down one more who stands there
    fn hasRoom(&self, cell: Cell, unit: ObjectID) -> bool {
        unit == ObjectID::INVALID_ID || self.hasInfo(cell) || self.infosLeft() > 0
    }
    /// setGoalUnit and setPosUnit
    fn setFlagsOfUnits(&mut self, cell: Cell) {
        let (here, goal) = (self.m_posUnit[cell.at()], self.m_goalUnit[cell.at()]);
        let flags = match (here, goal) {
            (NOBODY, NOBODY) => NO_UNITS,
            (NOBODY, _) => UNIT_GOAL,
            (_, NOBODY) => UNIT_PRESENT_MOVING,
            _ if here == goal => UNIT_PRESENT_FIXED,
            _ => UNIT_GOAL_OTHER_MOVING,
        };
        self.m_flags[cell.at()] = flags;
        setBit(&mut self.m_occupied, cell.at(), flags != NO_UNITS)
    }
    pub fn setGoalUnit(&mut self, cell: Cell, unit: ObjectID) {
        if self.hasRoom(cell, unit) {
            self.change(cell, |all| {
                all.m_goalUnit[cell.at()] = unit;
                all.setFlagsOfUnits(cell)
            })
        }
    }
    pub fn setPosUnit(&mut self, cell: Cell, unit: ObjectID) {
        let here = self.getPosUnit(cell);
        if unit != ObjectID::INVALID_ID && here != ObjectID::INVALID_ID && here == self.getGoalUnit(cell) {
            return; // A unit is already occupying this cell.
        }
        if self.hasRoom(cell, unit) {
            self.change(cell, |all| {
                all.m_posUnit[cell.at()] = unit;
                all.setFlagsOfUnits(cell)
            })
        }
    }
    /// A unit on the ground goes from one cell to another one: what both have of it stays as it is, and that is most.
    pub fn moveUnit(&mut self, unit: ObjectID, room: Room, from: ICoord2D, to: ICoord2D) {
        let (lo, above) = (-room.radius, room.cellsAbove());
        let column = self.column();
        let has = |cell: ICoord2D, x: i32, y: i32| x >= cell.x + lo && x < cell.x + above && y >= cell.y + lo && y < cell.y + above;
        if from.x >= 0 && from.y >= 0 {
            for x in (from.x + lo).max(0)..(from.x + above).min(self.m_extent.hi.x + 1) {
                for y in (from.y + lo).max(0)..(from.y + above).min(column) {
                    let cell = self.ground(x, y);
                    if !has(to, x, y) && self.getPosUnit(cell) == unit {
                        self.setPosUnit(cell, ObjectID::INVALID_ID)
                    }
                }
            }
        }
        for x in (to.x + lo).max(0)..(to.x + above).min(self.m_extent.hi.x + 1) {
            for y in (to.y + lo).max(0)..(to.y + above).min(column) {
                let cell = self.ground(x, y);
                if self.getPosUnit(cell) != unit {
                    self.setPosUnit(cell, unit)
                }
            }
        }
    }
    pub fn setGoalAircraft(&mut self, cell: Cell, unit: ObjectID) {
        if self.hasRoom(cell, unit) {
            self.change(cell, |all| all.m_goalAircraft[cell.at()] = unit)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cells_take_hardly_more_room_than_they_need() {
        let mut cells = Cells::new(false, IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: 299, y: 299 } });
        for _ in 0..12 {
            cells.add(200, LAYER_WALL);
        }
        let all = cells.len();
        assert_eq!(all, 90_000 + 12 * 200);
        for room in [cells.m_type.capacity(), cells.m_pinched.capacity(), cells.m_zone.capacity(), cells.m_posUnit.capacity(), cells.m_goalAircraft.capacity()]
        {
            assert!(room < all * 9 / 8, "room for {room} and there are {all}")
        }
    }
}
