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

//! Translated to Rust and changed: of AIPathfind.cpp what a search writes: PathfindCellInfo, the open and the closed list, which blocks of zones it may go through. Every search that runs has a field of its own, so many can search at once, and nothing of a
//! search is left when the next one begins.

use crate::cells::{Cell, Cells, KeptInfo};
use enums::ObjectID;
use std::cell::{Cell as One, RefCell};
use std::sync::{Mutex, PoisonError};

/// What a cell has while a search has seen it. The first one is nobody's: 0 stands for none.
#[derive(Clone, Copy, Default)]
pub struct PathfindCellInfo {
    m_nextOpen: u32,
    m_prevOpen: u32,
    pub m_pathParent: u32,
    pub m_cell: u32,
    pub m_costSoFar: u16,
    pub m_totalCost: u16,
    pub m_x: u16,
    pub m_y: u16,
    m_open: bool,
    m_closed: bool,
    pub m_blockedByAlly: bool,
}
impl PathfindCellInfo {
    #[inline(always)]
    pub fn isOnList(&self) -> bool {
        self.m_open || self.m_closed
    }
    #[inline(always)]
    pub fn x(&self) -> i32 {
        self.m_x as i32
    }
    #[inline(always)]
    pub fn y(&self) -> i32 {
        self.m_y as i32
    }
    #[inline(always)]
    pub fn cell(&self) -> Cell {
        Cell(self.m_cell)
    }
}

/// The costs of a cell have 16 bits.
const COSTS: usize = 0x10000;

// What a straight line of a search finds in a cell, in `m_onLine`: the cost so far of the cell, if it is on a list and may be passed, or LINE_BLOCKED. Each search has twice as many numbers as there are costs. The next search has those below: what an older
// one has left there is too high for every cost.
const LINE_SPAN: i32 = 0x20000;
pub const LINE_BLOCKED: i32 = LINE_SPAN - 1;
/// No search knows this cell. It is higher than all others, which are below 0: so the memory of a large map that no search has come to is never touched, and takes no room.
const NOT_ON_LINE: i32 = 0;
/// Then the numbers of the searches begin again.
const LAST_SEARCH: u32 = 0x3ffe;

#[derive(Default)]
pub struct Field {
    /// By cell: its info, or 0
    m_infoOf: Vec<u32>,
    pub infos: Vec<PathfindCellInfo>,
    /// `keepInfos` has been here since the search began.
    m_isKept: bool,
    /// How many more the original has
    m_infosLeft: u32,
    /// By cell what the running search knows of it: the number of the search in the upper half, and in the lower one what search.rs says.
    pub m_known: Vec<u32>,
    pub m_onLine: Vec<i32>,
    pub m_search: u32,

    // The open list. The lowest total cost comes first and among equals the one that came first, as in Electronic Arts' sorted list. The original walks along the list to the place of a new cell. Here each total cost has a list of its own: a cell goes to its end.
    m_first: Vec<u32>,
    m_last: Vec<u32>,
    /// One bit for each total cost that has a list, and the lowest one
    m_used: Vec<u32>,
    m_lowest: usize,
    m_openCount: u32,
    m_closedCount: u32,

    /// ZoneBlock::m_markedPassable of all blocks
    pub m_passable: Vec<bool>,
    pub m_isTunneling: bool,
}

thread_local! {
    /// In the exact order the next search goes on with what one that gave up has left behind, and it is always the same thread's.
    static FIELD: RefCell<Field> = RefCell::default();
    /// Number of pathfind cells examined.
    static EXAMINED: One<u32> = const { One::new(0) };
}
/// Fields that nobody searches on. On a large map one takes 40 MB, and hardly ever do all threads search at once, so they share them: who begins takes the one that was used last.
static FREE: Mutex<Free> = Mutex::new(Free { fields: Vec::new(), taken: 0, most: 0 });
struct Free {
    fields: Vec<Field>,
    taken: usize,
    /// So many were taken at once since `forgetFields`.
    most: usize,
}
fn free() -> std::sync::MutexGuard<'static, Free> {
    FREE.lock().unwrap_or_else(PoisonError::into_inner)
}
/// A field for one search. No search runs inside of another one.
pub fn withField<R>(isExact: bool, does: impl FnOnce(&mut Field) -> R) -> R {
    if isExact {
        return FIELD.with_borrow_mut(does);
    }
    let mut field = {
        let mut free = free();
        free.taken += 1;
        free.most = free.most.max(free.taken);
        free.fields.pop().unwrap_or_default()
    };
    let result = does(&mut field);
    let mut free = free();
    free.taken -= 1;
    free.fields.push(field);
    result
}
/// From time to time: there are no more than were needed at once since this was asked last.
pub fn forgetFields() {
    let mut free = free();
    let left = std::mem::take(&mut free.most).max(1);
    free.fields.truncate(left)
}
/// How many cells the searches of this thread have looked at since this was asked last
pub fn takeCellsExamined() -> u32 {
    EXAMINED.take()
}

impl Field {
    /// A new search. It knows nothing of the cells.
    pub fn begin(&mut self, cells: &Cells) {
        self.keepInfos(cells); // those of the search before it for the same way
        self.m_isKept = false;
        if self.m_infoOf.len() != cells.len() {
            // What was said of this search before it begins stays. Else the first one of each thread would be another, and on each machine another thread comes first.
            *self = Field { m_passable: std::mem::take(&mut self.m_passable), m_isTunneling: self.m_isTunneling, ..Field::default() };
            self.m_infoOf = vec![0; cells.len()];
            self.m_known = vec![0; cells.len()];
            self.m_onLine = vec![NOT_ON_LINE; cells.len()];
            self.m_first = vec![0; COSTS];
            self.m_last = vec![0; COSTS];
            self.m_used = vec![0; COSTS / 32]
        }
        for info in self.infos.drain(..).skip(1) {
            self.m_infoOf[info.m_cell as usize] = 0;
            if info.m_open {
                let cost = info.m_totalCost as usize;
                (self.m_first[cost], self.m_last[cost], self.m_used[cost >> 5]) = (0, 0, 0)
            }
        }
        self.infos.push(PathfindCellInfo::default());
        (self.m_openCount, self.m_closedCount, self.m_lowest) = (0, 0, 0);
        self.m_infosLeft = cells.infosLeft();
        self.forgetCells()
    }
    /// Once behind each search, before anything changes in the cells
    pub fn keepInfos(&mut self, cells: &Cells) {
        if !std::mem::replace(&mut self.m_isKept, true) {
            let kept = |info: &PathfindCellInfo| KeptInfo { m_blockedByAlly: info.m_blockedByAlly, m_costSoFar: info.m_costSoFar };
            cells.keepInfos(self.infos.iter().skip(1).map(|info| (info.cell(), kept(info))))
        }
    }
    /// What it knows of the cells
    pub fn forgetCells(&mut self) {
        if self.m_search == LAST_SEARCH {
            self.m_search = 0;
            self.m_known.fill(0);
            self.m_onLine.fill(NOT_ON_LINE)
        }
        self.m_search += 1
    }
    /// The numbers in m_onLine that belong to this search begin here.
    pub fn lineBase(&self) -> i32 {
        (LAST_SEARCH + 1 - self.m_search) as i32 * LINE_SPAN - i32::MAX
    }
    pub fn forgetLine(&mut self, cell: Cell) {
        self.m_onLine[cell.0 as usize] = NOT_ON_LINE
    }
    /// cleanOpenAndClosedLists: what the search has looked at counts for the frame.
    pub fn end(&mut self) {
        EXAMINED.set(EXAMINED.get() + self.m_openCount + self.m_closedCount);
        (self.m_openCount, self.m_closedCount) = (0, 0)
    }

    /// What a search leaves behind that has given up early: in the original the next one goes on with it. Here the next one on this thread is another one with each number of threads, so it must not hear of it.
    pub fn forgetTheLast(&mut self) {
        self.m_isTunneling = false;
        (self.m_openCount, self.m_closedCount) = (0, 0)
    }

    // ---- infos

    /// 0: it has none.
    #[inline(always)]
    pub fn infoOf(&self, cell: Cell) -> u32 {
        self.m_infoOf[cell.0 as usize]
    }
    pub fn isOnList(&self, cell: Cell) -> bool {
        self.infos[self.infoOf(cell) as usize].isOnList()
    }
    #[inline(always)]
    pub fn info(&self, info: u32) -> &PathfindCellInfo {
        &self.infos[info as usize]
    }
    #[inline(always)]
    pub fn infoMut(&mut self, info: u32) -> &mut PathfindCellInfo {
        &mut self.infos[info as usize]
    }
    /// Allocates an info record for a cell. None: out of cells for pathing, which only happens with the original's limits.
    #[inline]
    pub fn allocateInfo(&mut self, cells: &Cells, cell: Cell, x: i32, y: i32) -> Option<u32> {
        let info = self.infoOf(cell);
        if info != 0 {
            return Some(info);
        }
        if !cells.hasInfo(cell) {
            if self.m_infosLeft == 0 {
                return None;
            }
            self.m_infosLeft -= 1
        }
        let info = self.infos.len() as u32;
        let KeptInfo { m_blockedByAlly, m_costSoFar } = cells.keptInfo(cell);
        self.infos.push(PathfindCellInfo { m_cell: cell.0, m_x: x as u16, m_y: y as u16, m_blockedByAlly, m_costSoFar, ..Default::default() });
        self.m_infoOf[cell.0 as usize] = info;
        Some(info)
    }

    // ---- lists

    /// putOnSortedOpenList
    #[inline]
    pub fn open(&mut self, info: u32) {
        let cost = self.info(info).m_totalCost as usize;
        let prev = self.m_last[cost];
        let it = self.infoMut(info);
        (it.m_prevOpen, it.m_nextOpen, it.m_open, it.m_closed) = (prev, 0, true, false);
        if prev != 0 {
            self.infoMut(prev).m_nextOpen = info
        } else {
            self.m_first[cost] = info
        }
        self.m_last[cost] = info;
        self.m_used[cost >> 5] |= 1 << (cost & 31);
        if self.m_openCount == 0 || cost < self.m_lowest {
            self.m_lowest = cost
        }
        self.m_openCount += 1
    }
    /// Before its total cost changes.
    #[inline]
    pub fn removeFromOpenList(&mut self, info: u32) {
        let PathfindCellInfo { m_prevOpen: prev, m_nextOpen: next, m_totalCost, m_open, .. } = *self.info(info);
        if !m_open {
            return;
        }
        let cost = m_totalCost as usize;
        if prev != 0 {
            self.infoMut(prev).m_nextOpen = next
        } else {
            self.m_first[cost] = next
        }
        if next != 0 {
            self.infoMut(next).m_prevOpen = prev
        } else {
            self.m_last[cost] = prev
        }
        self.infoMut(info).m_open = false;
        self.m_openCount -= 1;
        if prev != 0 || next != 0 {
            return;
        }
        self.m_used[cost >> 5] &= !(1 << (cost & 31));
        if cost != self.m_lowest || self.m_openCount == 0 {
            return;
        }
        let mut word = cost >> 5;
        while self.m_used[word] == 0 {
            word += 1
        }
        self.m_lowest = word * 32 + self.m_used[word].trailing_zeros() as usize
    }
    /// take head cell off of open list - it has lowest estimated total path cost
    #[inline]
    pub fn takeHead(&mut self) -> Option<u32> {
        if self.m_openCount == 0 {
            return None;
        }
        let head = self.m_first[self.m_lowest];
        self.removeFromOpenList(head);
        Some(head)
    }
    pub fn isOpenEmpty(&self) -> bool {
        self.m_openCount == 0
    }
    /// putOnClosedList: its evaluation is finished.
    #[inline]
    pub fn close(&mut self, info: u32) {
        let it = self.infoMut(info);
        if !it.m_closed {
            it.m_closed = true;
            self.m_closedCount += 1
        }
    }
    /// From whichever list it is on
    #[inline]
    pub fn removeFromLists(&mut self, info: u32) {
        if self.info(info).m_closed {
            self.infoMut(info).m_closed = false;
            self.m_closedCount -= 1
        }
        self.removeFromOpenList(info)
    }

    // ---- blocks of zones

    pub fn clearPassableFlags(&mut self, blocks: usize) {
        self.m_passable.clear();
        self.m_passable.resize(blocks, false)
    }
    pub fn setAllPassable(&mut self, blocks: usize) {
        self.m_passable.clear();
        self.m_passable.resize(blocks, true)
    }
}

/// Whom a search may see: all, or what a player knows (docs/seen-only.md).
#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
pub enum Viewer {
    /// The truth
    #[default]
    Nobody,
    Player(u8),
}
impl Viewer {
    /// Whether this one counts for him, who stands in a cell. Today everybody does: what players know of each other is not there yet.
    #[inline(always)]
    pub fn knows(self, _who: ObjectID) -> bool {
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use math::basetype::{ICoord2D, IRegion2D};
    use xfer::State;

    /// A thread gets its memory with its first search, which is like all later ones all the same.
    #[test]
    fn the_first_search_of_a_thread_is_like_all_others() {
        let cells = Cells::new(false, IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: 9, y: 9 } });
        let mut field = Field::default();
        for _ in 0..2 {
            field.setAllPassable(1);
            field.m_isTunneling = true;
            field.begin(&cells);
            assert!(field.m_isTunneling && field.m_passable == [true])
        }
    }

    /// By the rules Original: whoever comes to a cell from another layer asks nobody for it, and goes by what an earlier search has said, as long as somebody stands there. So does a search that comes to the end of a bridge, by what it
    /// has cost an earlier one: a tank in the last battle of the Generals Challenge had its way a frame too early.
    #[test]
    fn what_a_search_has_found_stays_where_somebody_stands() {
        let mut cells = Cells::new(true, IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: 9, y: 9 } });
        let (cell, mut field) = (cells.ground(1, 1), Field::default());
        let mut says = |cells: &Cells, finds: Option<(bool, u16)>| {
            field.begin(cells);
            let info = field.allocateInfo(cells, cell, 1, 1).unwrap();
            if let Some(finds) = finds {
                let it = field.infoMut(info);
                (it.m_blockedByAlly, it.m_costSoFar) = finds
            }
            let it = field.info(info);
            let says = (it.m_blockedByAlly, it.m_costSoFar);
            field.keepInfos(cells);
            says
        };
        says(&cells, Some((true, 70)));
        assert_eq!(says(&cells, None), (false, 0), "nobody stands there");
        cells.setPosUnit(cell, ObjectID(7));
        says(&cells, Some((true, 70)));
        assert_eq!([says(&cells, None), says(&cells, None)], [(true, 70); 2]);
        let mut state = Vec::new();
        cells.put(&mut state);
        let mut there = Cells::default();
        there.take(&mut &state[..]).unwrap();
        assert_eq!(says(&there, None), (true, 70), "on another machine too");
        cells.setPosUnit(cell, ObjectID::INVALID_ID);
        cells.setPosUnit(cell, ObjectID(8));
        assert_eq!(says(&cells, None), (false, 0), "he has gone, and another one has come")
    }
}
