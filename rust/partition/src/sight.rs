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

//! Translated to Rust and changed: of PartitionManager.cpp and Object.cpp who sees what: looking, shrouding, and what each player knows of a cell and of a thing.
//!
//! Each cell has the set of players who look at it now and the set of those who ever have. So whoever asks who sees this gets a set, and does not go over 64 players.
//!
//! Whoever looks does so for a set of players, mostly for himself and his allies. A few such sets do for a whole game, so it is counted how many look at a cell for each of them, and not for each player.

use crate::PartitionManager;
use crate::cells::{Cells, NONE};
use crate::exact::cellsOfSmall;
use crate::remembered::Remembered;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::collections::VecDeque;
use std::ops::Range;
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use threads::{Gathered, Threads};
use world::{W, World};
use xfer::{Error, Saved, State, Xfer, XferMode};

/// Counts for cells that have none are not kept: this many lie together.
const TILE: usize = 256;
type Tile = Option<Box<[u16; TILE]>>;

/// There is room for 128 sets. So many of them may be sets of several players, and the others are left for each player by himself.
const SHARED: usize = 48;

/// Those who look at cells, or shroud them, by the sets of players for whom they do it
#[derive(Clone, Default)]
struct Counters {
    /// The set, how many circles there are for it, and for each cell how many of them have it
    of: Vec<(Players, u32, Vec<Tile>)>,
    /// For each cell a bit for each of these sets that has somebody there. Empty as long as there has never been one.
    present: Vec<u128>,
    /// Sets for which there was no room, and how many circles there are for them: those are counted for each of their players by himself.
    apart: Vec<(Players, u32)>,
    /// Where in `of` the last circle was: the next one mostly belongs to the same set.
    last: usize,
}
impl Counters {
    /// The set of these players, if it was the last one too and there are circles for it: then it is not `isApart`.
    fn same(&self, players: Players) -> Option<usize> {
        self.of.get(self.last).filter(|it| it.0 == players && it.1 > 0).map(|_| self.last)
    }
    /// One circle more or less for these players. Is it one of those that are counted for each of them? A set stays what it is as long as it has circles, so a circle is taken away as it was put there.
    fn isApart(&mut self, players: Players, isNew: bool) -> bool {
        let isShared = |players: Players| players.0.count_ones() > 1;
        if let Some(at) = self.apart.iter().position(|it| it.0 == players) {
            let count = &mut self.apart[at].1;
            *count = if isNew { *count + 1 } else { *count - 1 };
            if *count == 0 {
                self.apart.swap_remove(at);
            }
            return true;
        }
        let isFull = || self.of.iter().filter(|it| it.1 > 0 && isShared(it.0)).count() >= SHARED;
        let isApart = isNew && isShared(players) && !self.of.iter().any(|it| it.1 > 0 && it.0 == players) && isFull();
        if isApart {
            self.apart.push((players, 1))
        }
        isApart
    }
    fn setFor(&mut self, players: Players, cells: usize) -> usize {
        if let Some(at) = self.of.iter().position(|it| it.0 == players) {
            return at;
        }
        if self.present.is_empty() {
            self.present = vec![0; cells]
        }
        let new = (players, 0, vec![None; cells.div_ceil(TILE)]);
        match self.of.iter().position(|it| it.1 == 0) {
            Some(at) => {
                self.of[at] = new;
                at
            }
            None => {
                assert!(self.of.len() < 128, "more than 128 sets of players who see the same");
                self.of.push(new);
                self.of.len() - 1
            }
        }
    }
    /// For whom somebody is at this cell
    fn players(&self, cell: usize) -> Players {
        let mut left = self.present.get(cell).copied().unwrap_or(0);
        let mut all = Players::NONE;
        while left != 0 {
            all = all | self.of[left.trailing_zeros() as usize].0;
            left &= left - 1
        }
        all
    }
    /// One more at these cells. `first` hears of each where there has been none of his set.
    fn add(&mut self, set: usize, cells: Range<usize>, mut first: impl FnMut(usize)) {
        let tiles = &mut self.of[set].2;
        let mut from = cells.start;
        while from < cells.end {
            let end = cells.end.min((from / TILE + 1) * TILE);
            let counts = tiles[from / TILE].get_or_insert_with(|| Box::new([0; TILE]));
            for (count, cell) in counts[from % TILE..][..end - from].iter_mut().zip(from..) {
                *count += 1;
                if *count == 1 {
                    self.present[cell] |= 1 << set;
                    first(cell)
                }
            }
            from = end
        }
    }
    /// One less at these cells. `last` hears of each where there is none of his set any more.
    fn remove(&mut self, players: Players, set: usize, cells: Range<usize>, mut last: impl FnMut(usize)) {
        let mut from = cells.start;
        while from < cells.end {
            let end = cells.end.min((from / TILE + 1) * TILE);
            // Not where there is none: the original would count below nothing.
            let mut tile = self.of[set].2[from / TILE].take();
            for cell in from..end {
                match tile.as_mut().map(|tile| &mut tile[cell % TILE]).filter(|count| **count > 0) {
                    Some(count) => {
                        *count -= 1;
                        if *count == 0 {
                            self.present[cell] &= !(1 << set);
                            last(cell)
                        }
                    }
                    None => self.removeApart(players, cell, &mut last),
                }
            }
            self.of[set].2[from / TILE] = tile;
            from = end
        }
    }
    /// What a saved game has for good it has for each player by himself.
    #[cold]
    fn removeApart(&mut self, players: Players, cell: usize, last: &mut impl FnMut(usize)) {
        for player in players.iter().map(Players::of).filter(|player| *player != players) {
            let Some(his) = self.of.iter().position(|it| it.0 == player) else { continue };
            if let Some(count) = self.of[his].2[cell / TILE].as_mut().map(|tile| &mut tile[cell % TILE]).filter(|count| **count > 0) {
                *count -= 1;
                if *count == 0 {
                    self.present[cell] &= !(1 << his);
                    last(cell)
                }
            }
        }
    }
    /// So many at this cell for a player who are no circle that somebody knows
    fn stay(&mut self, player: u8, cell: usize, count: i32, cells: usize) {
        let set = self.setFor(Players::of(player), cells);
        // The set is never free for others again.
        self.of[set].1 = u32::MAX / 2;
        (0..count).for_each(|_| self.add(set, cell..cell + 1, |_| {}))
    }
    /// How many are at this cell for a player
    fn countFor(&self, player: u8, cell: usize) -> i32 {
        let of = self.of.iter().filter(|(players, ..)| players.has(player));
        of.map(|(_, _, tiles)| tiles[cell / TILE].as_ref().map_or(0, |tile| tile[cell % TILE] as i32)).sum()
    }
}

#[derive(Default)]
pub struct Sight {
    lookers: Counters,
    shrouders: Counters,
    /// For each cell the players who look at it now
    pub clear: Vec<Players>,
    /// And those who know it: for them it is in the fog when they do not look at it, and for all others it is dark.
    pub explored: Vec<Players>,
    m_pendingUndoShroudReveals: VecDeque<SightingInfo>,
    /// By the places of rows, of what is fixed: the cells that it touches, and who has seen it since its place was dark for him last
    touched: Vec<Vec<u32>>,
    everSeen: Vec<Players>,
    /// Some cell is seen by others than before, since whoever has seen what was noted last.
    hasChanged: bool,
    /// A bit for each of these cells, and for those of something fixed that has come or moved
    news: Vec<u64>,
    /// A bit for each cell that is seen by others than when somebody took these bits. Empty as long as nobody does.
    changed: Vec<u64>,
    /// Somebody asks who sees each thing: then it is worked out for all at once, when all have looked.
    pub asksWhoSees: bool,
    /// Where `asksWhoSees`: what lies in the fog for somebody, as he saw it last
    pub(crate) remembered: Vec<Remembered>,
    /// Room for `unlook`
    left: Vec<usize>,
    /// The highest number of a thing when who sees it was worked out last
    newest: u32,
    /// By the places of things, and what it was a frame before
    seenBy: [Vec<[AtomicU64; 2]>; 2],
}

/// Of a thing who sees it
fn playersOf([low, high]: &[AtomicU64; 2]) -> Players {
    Players(low.load(Relaxed) as u128 | (high.load(Relaxed) as u128) << 64)
}
impl Sight {
    /// Has somebody come to see something since `noteSeen`, or ceased to?
    pub(crate) fn hasNews(&self) -> bool {
        self.hasChanged
    }
    pub fn new(cells: &Cells) -> Sight {
        Sight {
            clear: vec![Players::NONE; cells.count()],
            explored: vec![Players::NONE; cells.count()],
            hasChanged: true,
            news: vec![u64::MAX; cells.count().div_ceil(64)],
            ..Default::default()
        }
    }
    /// The cells of a thing, where they are not worked out when somebody asks
    pub fn touch(&mut self, it: Obj, cells: &[u32]) {
        self.touched[it.place()] = cells.to_vec();
        self.hasChanged = true;
        cells.iter().for_each(|cell| self.news[*cell as usize / 64] |= 1 << (cell % 64))
    }
    /// Nobody loses it again: a state may have been taken already that knows of more than there was room for here.
    pub fn room(&mut self, count: usize) {
        let count = count.max(self.everSeen.len());
        self.touched.resize(count, Vec::new());
        self.everSeen.resize(count, Players::NONE)
    }
    fn mark(&mut self, cell: usize) {
        self.hasChanged = true;
        self.news[cell / 64] |= 1 << (cell % 64);
        if let Some(bits) = self.changed.get_mut(cell / 64) {
            *bits |= 1 << (cell % 64)
        }
    }
    /// The next `takeChanged` has all cells once more.
    pub fn tellAllAgain(&mut self) {
        self.changed.clear()
    }
    /// For a page: of each cell that has changed since it asked last its number, who looks at it and who knows it. All cells the first time
    pub fn takeChanged(&mut self, mut to: impl FnMut(usize, Players, Players)) {
        if self.changed.is_empty() {
            self.changed = vec![u64::MAX; self.clear.len().div_ceil(64)]
        }
        for (at, bits) in self.changed.iter_mut().enumerate().filter(|(_, bits)| **bits != 0) {
            let mut left = std::mem::take(bits);
            while left != 0 {
                let cell = at * 64 + left.trailing_zeros() as usize;
                left &= left - 1;
                if cell < self.clear.len() {
                    to(cell, self.clear[cell], self.explored[cell])
                }
            }
        }
    }
    /// Of something fixed: who has seen it where it stands, and remembers it. A saved game says so with what each of them remembers of it (CHUNK_GhostObject).
    pub fn everSeen(&mut self, it: Obj) -> &mut Players {
        // Whether he knows its place is asked with the next news.
        self.touched[it.place()].iter().for_each(|cell| self.news[*cell as usize / 64] |= 1 << (cell % 64));
        &mut self.everSeen[it.place()]
    }
    /// The cells that something fixed touches
    pub(crate) fn cellsOfFixed(&self, it: Obj) -> &[u32] {
        &self.touched[it.place()]
    }
    /// Looks that go on for a moment although nobody stands there any more
    pub fn pending(&self) -> &VecDeque<SightingInfo> {
        &self.m_pendingUndoShroudReveals
    }
    /// Who sees a thing, and who saw it a frame before: as it was when all had looked last. Only where `asksWhoSees`
    pub fn seenBy(&self, it: Obj) -> [Players; 2] {
        [&self.seenBy[0], &self.seenBy[1]].map(|all| all.get(it.place()).map_or(Players::NONE, playersOf))
    }

    // ---- when the map grows

    /// Of each cell who knows it and does not look at it
    pub(crate) fn fogged(&self) -> Vec<Players> {
        self.clear.iter().zip(&self.explored).map(|(clear, explored)| Players(explored.0 & !clear.0)).collect()
    }
    /// What others have asked for holds for the new map too.
    pub(crate) fn goesOnAskingAs(&mut self, before: &Sight) {
        self.asksWhoSees = before.asksWhoSees;
        if !before.changed.is_empty() {
            self.changed = vec![u64::MAX; self.clear.len().div_ceil(64)]
        }
    }
    pub(crate) fn seeForGood(&mut self, cell: usize, player: u8, count: i32) {
        self.lookers.stay(player, cell, count, self.clear.len());
        self.clear[cell].set(player, true);
        self.explored[cell].set(player, true);
        self.mark(cell)
    }
    /// It lies in the fog for them, and not in the dark, where nobody shrouds it.
    pub(crate) fn know(&mut self, cell: usize, players: Players) {
        self.explored[cell] = self.explored[cell] | Players(players.0 & !self.shrouders.players(cell).0);
        self.mark(cell)
    }

    fn look(&mut self, players: Players, set: usize, cells: Range<usize>) {
        let Sight { lookers, clear, explored, hasChanged, news, changed, .. } = self;
        lookers.add(set, cells, |cell| {
            clear[cell] = clear[cell] | players;
            explored[cell] = explored[cell] | players;
            *hasChanged = true;
            news[cell / 64] |= 1 << (cell % 64);
            if let Some(bits) = changed.get_mut(cell / 64) {
                *bits |= 1 << (cell % 64)
            }
        })
    }
    fn unlook(&mut self, players: Players, set: usize, cells: Range<usize>) {
        let mut left = std::mem::take(&mut self.left);
        self.lookers.remove(players, set, cells, |cell| left.push(cell));
        for cell in left.drain(..) {
            let clear = self.lookers.players(cell);
            let lost = Players(self.clear[cell].0 & !clear.0);
            self.clear[cell] = clear;
            // Where somebody shrouds it is dark again at once.
            self.forget(cell, lost & self.shrouders.players(cell));
            self.mark(cell)
        }
        self.left = left
    }
    fn forget(&mut self, cell: usize, players: Players) {
        let left = Players(self.explored[cell].0 & !players.0);
        if left != self.explored[cell] {
            self.explored[cell] = left;
            self.mark(cell)
        }
    }
    fn cover(&mut self, players: Players, set: usize, cells: Range<usize>) {
        for cell in cells.clone() {
            self.forget(cell, Players(players.0 & !self.clear[cell].0))
        }
        self.shrouders.add(set, cells, |_| {})
    }
    fn uncover(&mut self, players: Players, set: usize, cells: Range<usize>) {
        self.shrouders.remove(players, set, cells, |_| {})
    }
    /// getShroudStatusForPlayer
    #[inline]
    pub fn status(&self, player: u8, cell: usize) -> CellShroudStatus {
        if self.clear[cell].has(player) {
            CellShroudStatus::CELLSHROUD_CLEAR
        } else if self.explored[cell].has(player) {
            CellShroudStatus::CELLSHROUD_FOGGED
        } else {
            CellShroudStatus::CELLSHROUD_SHROUDED
        }
    }
    /// m_currentShroud and m_activeShroudLevel, as a saved game has them: 1 for dark, 0 for fog, and below that how many look.
    pub fn levels(&self, player: u8, cell: usize) -> [i16; 2] {
        let looking = self.lookers.countFor(player, cell);
        let current = if looking > 0 { -looking } else { !self.explored[cell].has(player) as i32 };
        [current as i16, self.shrouders.countFor(player, cell) as i16]
    }
}

/// What is done to the cells of a circle
#[derive(Clone, Copy)]
enum Act {
    Look,
    Unlook,
    Cover,
    Uncover,
}
impl PartitionManager {
    fn circle(&mut self, act: Act, pos: &Coord3D, radius: Real, players: Players) {
        if players.isEmpty() {
            return;
        }
        let sight = &mut self.sight;
        // One circle more or less for this set
        let (counters, isNew) = match act {
            Act::Look => (&mut sight.lookers, true),
            Act::Unlook => (&mut sight.lookers, false),
            Act::Cover => (&mut sight.shrouders, true),
            Act::Uncover => (&mut sight.shrouders, false),
        };
        let set = match counters.same(players) {
            Some(set) => set,
            None if counters.isApart(players, isNew) => {
                return players.iter().for_each(|player| self.circle(act, pos, radius, Players::of(player)));
            }
            None => counters.setFor(players, self.cells.count()),
        };
        counters.last = set;
        let count = &mut counters.of[set].1;
        *count = if isNew { *count + 1 } else { count.saturating_sub(1) };
        self.cells.circleCells(pos.x, pos.y, radius, |cells| match act {
            Act::Look => sight.look(players, set, cells),
            Act::Unlook => sight.unlook(players, set, cells),
            Act::Cover => sight.cover(players, set, cells),
            Act::Uncover => sight.uncover(players, set, cells),
        })
    }
    pub fn doShroudReveal(&mut self, pos: &Coord3D, radius: Real, players: Players) {
        self.circle(Act::Look, pos, radius, players)
    }
    pub fn undoShroudReveal(&mut self, pos: &Coord3D, radius: Real, players: Players) {
        self.circle(Act::Unlook, pos, radius, players)
    }
    pub fn doShroudCover(&mut self, pos: &Coord3D, radius: Real, players: Players) {
        self.circle(Act::Cover, pos, radius, players)
    }
    pub fn undoShroudCover(&mut self, pos: &Coord3D, radius: Real, players: Players) {
        self.circle(Act::Uncover, pos, radius, players)
    }
    /// keep popping and processing until you get to one that is in the future
    pub(crate) fn processPendingUndoShroudRevealQueue(&mut self, before: u32) {
        while let Some(last) = self.sight.m_pendingUndoShroudReveals.pop_front_if(|it| it.m_data < before) {
            self.undoShroudReveal(&last.m_where, last.m_howFar, last.m_forWhom)
        }
    }

    /// Reveals the map for the given player, but does not override Shroud generation.
    pub fn revealMapForPlayer(&mut self, player: u8) {
        for cell in 0..self.cells.count() {
            self.sight.know(cell, Players::of(player))
        }
    }
    /// Reveals the map for the given player, AND permanently disables all Shroud generation (Observer Mode).
    pub fn revealMapForPlayerPermanently(&mut self, player: u8) {
        self.everywhere(player, 1)
    }
    /// Used solely to undo the permanent reveal.
    pub fn undoRevealMapForPlayerPermanently(&mut self, player: u8) {
        // First make sure no lingering looks will leave holes when they aren't wanted.
        self.processPendingUndoShroudRevealQueue(u32::MAX);
        self.everywhere(player, -1)
    }
    fn everywhere(&mut self, player: u8, more: i32) {
        let (players, all) = (Players::of(player), 0..self.cells.count());
        let set = self.sight.lookers.setFor(players, all.len());
        let count = &mut self.sight.lookers.of[set].1;
        *count = count.saturating_add_signed(more);
        if more > 0 { self.sight.look(players, set, all) } else { self.sight.unlook(players, set, all) }
    }
    /// Resets the shroud for the given player with passive shroud (can re-explore).
    pub fn shroudMapForPlayer(&mut self, player: u8) {
        self.processPendingUndoShroudRevealQueue(u32::MAX);
        for cell in 0..self.cells.count() {
            if !self.sight.clear[cell].has(player) {
                self.sight.forget(cell, Players::of(player))
            }
        }
    }

    /// Who looks at a place, and who knows it. Nobody off the map.
    pub fn whoKnows(&self, pos: &Coord3D) -> (Players, Players) {
        let cell = self.cells.at(self.cells.worldToCell(pos.x, pos.y));
        cell.map_or((Players::NONE, Players::NONE), |cell| (self.sight.clear[cell as usize], self.sight.explored[cell as usize]))
    }

    /// For a thing: who sees all of it, who some of it, who knows its place, and whether it is on the map at all.
    fn seenOf(&self, it: Obj, me: &Object) -> (Players, Players, Players, bool) {
        let (mut all, mut some, mut known, mut count) = (Players(u128::MAX), Players::NONE, Players::NONE, 0);
        let mut see = |cell: u32| {
            let (clear, explored) = (self.sight.clear[cell as usize], self.sight.explored[cell as usize]);
            (all, some, known) = (all & clear, some | clear, known | explored);
            count += 1
        };
        let touched = &self.sight.touched[it.place()];
        if !touched.is_empty() {
            touched.iter().for_each(|cell| see(*cell))
        } else {
            let (pos, geom) = (me.getPosition(), &me.m_geometryInfo);
            if geom.m_isSmall {
                cellsOfSmall(&self.cells, pos, geom.m_majorRadius, |cell| {
                    self.cells.at(cell).into_iter().for_each(&mut see);
                })
            } else {
                self.cellsOf(&crate::Shape::of(me), false, u32::MAX).into_iter().for_each(see)
            }
        }
        (all, some, known, count > 0)
    }
    /// The cells that a thing touches, as `getShroudedStatus` asks them. None when it is not on the map, or inside of somebody
    pub fn cellsTouched(&self, it: Obj, me: &Object, to: &mut Vec<u32>) {
        if !self.isRegistered(it) {
            return;
        }
        let (touched, geom) = (&self.sight.touched[it.place()], &me.m_geometryInfo);
        if !touched.is_empty() {
            to.extend(touched)
        } else if geom.m_isSmall {
            cellsOfSmall(&self.cells, me.getPosition(), geom.m_majorRadius, |cell| to.extend(self.cells.at(cell)))
        } else {
            to.extend(self.cellsOf(&crate::Shape::of(me), false, u32::MAX))
        }
    }
    /// Object::getShroudedStatus and PartitionData::getShroudedStatus
    pub fn getShroudedStatus(&self, w: &W, it: Obj, player: u8) -> ObjectShroudStatus {
        // What is not registered: objects that sit inside of somebody, or have just gone.
        if !self.isRegistered(it) || Object::isKindOf(w, it, KindOfType::KINDOF_ALWAYS_VISIBLE) {
            return ObjectShroudStatus::OBJECTSHROUD_CLEAR;
        }
        let (all, some, known, isOnMap) = self.seenOf(it, &w[it]);
        if !isOnMap || !known.has(player) {
            ObjectShroudStatus::OBJECTSHROUD_SHROUDED
        } else if all.has(player) {
            ObjectShroudStatus::OBJECTSHROUD_CLEAR
        } else if some.has(player) {
            ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR
        } else if self.isRemembered(w, it, player) {
            ObjectShroudStatus::OBJECTSHROUD_FOGGED
        } else {
            ObjectShroudStatus::OBJECTSHROUD_SHROUDED
        }
    }
    /// In the fog: whether he still sees it there, as it was when he saw it last
    fn isRemembered(&self, w: &W, it: Obj, player: u8) -> bool {
        // What moves, or has nothing to draw, the original does not remember: it is in the fog, and its picture does not show it there.
        if !self.isFixed(it) || Object::getTemplate(w, it).m_drawModuleInfo.iter().any(|module| module.first == "W3DDefaultDraw") {
            return true;
        }
        let isNeutral = Object::getPlayerIndex(w, it).is_none_or(|his| w.the::<PlayerList>().getRelationship(player, his) == Relationship::NEUTRAL);
        // enemy unit will always be shrouded unless it's a building that's already been seen by the player.  Fogged Mines are also always shroued no matter what.
        isNeutral || self.sight.everSeen[it.place()].has(player) && !Object::isKindOf(w, it, KindOfType::KINDOF_MINE)
    }

    /// The cells of something fixed: it stands elsewhere than before.
    pub(crate) fn touchAnew(&mut self, w: &World, it: Obj) {
        let cells = self.cellsOf(&crate::Shape::of(&w[it]), w[it].m_geometryInfo.m_isSmall, u32::MAX);
        self.sight.touch(it, &cells)
    }
    pub(crate) fn leaveSight(&mut self, it: Obj) {
        self.sight.touched[it.place()] = Vec::new();
        self.sight.everSeen[it.place()] = Players::NONE
    }
    /// Who has seen what is fixed, when all have looked.
    pub(crate) fn noteSeen(&mut self, fixed: &[Obj], threads: &Threads) {
        self.sight.hasChanged = false;
        let (sight, mut news) = (&self.sight, Gathered::default());
        threads.gather(&mut news, fixed.len(), 1024, |rows, news| {
            for it in &fixed[rows] {
                // Most of a map is as it was.
                let touched = &sight.touched[it.place()];
                if touched.iter().all(|cell| sight.news[*cell as usize / 64] >> (cell % 64) & 1 == 0) {
                    continue;
                }
                let (mut some, mut known) = (Players::NONE, Players::NONE);
                for cell in touched {
                    (some, known) = (some | sight.clear[*cell as usize], known | sight.explored[*cell as usize])
                }
                let old = sight.everSeen[it.place()];
                let seen = (old | some) & known;
                if seen != old {
                    news.push((it.place(), seen))
                }
            }
        });
        news.iter().for_each(|(place, seen)| self.sight.everSeen[*place] = *seen);
        self.sight.news.fill(0)
    }
    pub(crate) fn endLooks(&mut self, now: u32) {
        self.processPendingUndoShroudRevealQueue(now)
    }
    /// Who sees each thing, for all players at once and by all threads
    pub(crate) fn lookAtAll(&mut self, w: &World, things: &[Obj]) {
        self.sight.seenBy.swap(0, 1);
        self.sight.seenBy[0].clear();
        self.sight.seenBy[0].resize_with(things.iter().map(|it| it.place() + 1).max().unwrap_or(0), Default::default);
        // Who is new has the row of somebody who has gone, and nobody has seen him yet.
        let isNew = |it: &&Obj| w.number(**it) > self.sight.newest;
        for it in things.iter().filter(isNew).filter(|it| it.place() < self.sight.seenBy[1].len()) {
            self.sight.seenBy[1][it.place()].iter().for_each(|half| half.store(0, Relaxed))
        }
        self.sight.newest = things.iter().map(|it| w.number(*it)).max().unwrap_or(0).max(self.sight.newest);
        const PIECE: usize = 128;
        let (me, all) = (&*self, &self.sight.seenBy[0]);
        w.threads.run(things.len().div_ceil(PIECE), |piece| {
            for it in &things[piece * PIECE..things.len().min((piece + 1) * PIECE)] {
                let players = me.whoSees(w, *it);
                all[it.place()][0].store(players.0 as u64, Relaxed);
                all[it.place()][1].store((players.0 >> 64) as u64, Relaxed)
            }
        })
    }
    /// Who sees a thing now. The first line that fits counts, as docs/seen-only.md has it.
    pub fn whoSees(&self, w: &World, it: Obj) -> Players {
        let me = &w[it];
        // his own side, always
        let own = me.m_team.map_or(Players::NONE, |team| {
            let player = w[team].m_player;
            w.the::<PlayerList>().m_allies[player as usize] | Players::of(player)
        });
        let isHidden = me.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
            && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED);
        // something that closes around him
        if isHidden || me.testStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED) {
            own
        } else if w.rules::<Rules>().thing(me.m_template).m_kindof.test(KindOfType::KINDOF_ALWAYS_VISIBLE) {
            Players(u128::MAX)
        } else if let Some(carrier) = me.m_containedBy {
            own | self.whoSees(w, carrier)
        } else {
            own | self.seenOf(it, me).1
        }
    }
}

// ---- what a thing does for its player

/// Object::handlePartitionCellMaintenance: what it sees and shrouds is worked out anew, for where it stands, whose it is and how it is now.
pub fn handlePartitionCellMaintenance(w: &mut Now, this: Obj) {
    let Some(more) = w[this].m_more else { return };
    // unlook: the last look goes on for a moment.
    let until = w.getFrame() + rules(w).TheGlobalData.m_unlookPersistDuration;
    for last in [std::mem::take(&mut w[more].m_partitionLastLook), std::mem::take(&mut w[more].m_partitionRevealAllLastLook)] {
        if last.m_howFar != 0.0 {
            w.the_mut::<PartitionManager>().sight.m_pendingUndoShroudReveals.push_back(SightingInfo { m_data: until, ..last })
        }
    }
    // unshroud
    let last = std::mem::take(&mut w[more].m_partitionLastShroud);
    if last.m_howFar != 0.0 {
        w.the_mut::<PartitionManager>().undoShroudCover(&last.m_where, last.m_howFar, last.m_forWhom)
    }
    (w[more].m_partitionLastValue, w[more].m_partitionLastThreat) = Default::default();
    let Some(player) = Object::getPlayerIndex(w, this) else { return };
    let (m_where, me) = (*w[this].getPosition(), &w[this]);
    let (isUnderConstruction, isDead) = (me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION), me.isEffectivelyDead());

    // shroud. things under construction don't shroud. (srj), nor do dead or blind things
    let m_howFar = me.m_shroudRange;
    if !isUnderConstruction && !isDead && m_howFar > 0.0 {
        let m_forWhom = strangersTo(w, player);
        w[more].m_partitionLastShroud = SightingInfo { m_where, m_howFar, m_forWhom, m_data: 0 };
        w.the_mut::<PartitionManager>().doShroudCover(&m_where, m_howFar, m_forWhom)
    }
    look(w, this, more, player, m_where);

    // The values of the map: they are only noted, and added up when somebody asks.
    if !isUnderConstruction && !isDead && getShroudClearingRange(&w[this]) > 0.0 {
        // we are valuable all the way to where we can target.
        let (m_howFar, template) = (w[this].m_visionRange, Object::getTemplate(w, this));
        let info = |m_data: u32| SightingInfo { m_where, m_howFar, m_forWhom: Players::of(player), m_data };
        w[more].m_partitionLastValue = info(template.m_buildCost as u32);
        w[more].m_partitionLastThreat = info(template.m_threatValue as u32)
    }
}
/// Who is no ally of this one
fn strangersTo(w: &W, player: u8) -> Players {
    let list = w.the::<PlayerList>();
    Players(list.everybody().0 & !list.alliesOf(player).0)
}
fn getShroudClearingRange(it: &Object) -> Real {
    // structures under construction have limited vision range.  For now, base it on the geometry extents so the structure can only see itself.
    if it.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) { it.m_geometryInfo.m_boundingCircleRadius } else { it.m_shroudClearingRange }
}
fn look(w: &mut Now, this: Obj, more: Idx<ObjectMore>, player: u8, m_where: Coord3D) {
    // Some things get Destroyed directly without hitting Death.
    if w[this].isDestroyed() || w[this].isEffectivelyDead() {
        return;
    }
    // dont look, 'cause you are in a tunnel, now
    let contain = w[this].m_containedBy.and_then(|it| w[it].m_contain);
    if !math::basetype::RTS::GENERALS() && contain.is_some_and(|contain| !ContainModuleInterface::isGarrisonable(w, contain)) {
        return;
    }
    let m_howFar = getShroudClearingRange(&w[this]);
    if m_howFar > 0.0 {
        let m_forWhom = if Object::isKindOf(w, this, KindOfType::KINDOF_REVEAL_TO_ALL) {
            w.the::<PlayerList>().everybody()
        } else {
            // All allies who can see me, and other players who look through our eyes
            let spied =
                if math::basetype::RTS::GENERALS() { w[w.the::<PlayerList>().getNthPlayer(player)].m_visionSpiedMask } else { w[more].m_visionSpiedMask };
            w.the::<PlayerList>().alliesOf(player) | spied
        };
        w[more].m_partitionLastLook = SightingInfo { m_where, m_howFar, m_forWhom, m_data: 0 };
        w.the_mut::<PartitionManager>().doShroudReveal(&m_where, m_howFar, m_forWhom)
    }
    // Now reveal to everyone if we're special. This template based shroud reveal to all range can specify a different value so we can get a much smaller reveal distance. And don't reveal while under construction.
    let m_howFar = Object::getTemplate(w, this).m_shroudRevealToAllRange;
    let me = &w[this];
    // only reveal to all when the unit is visible
    let stealthedAndNotDetected = me.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
        && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
        && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED);
    if m_howFar > 0.0 && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !stealthedAndNotDetected {
        let mut m_forWhom = strangersTo(w, player);
        m_forWhom.set(player, false);
        w[more].m_partitionRevealAllLastLook = SightingInfo { m_where, m_howFar, m_forWhom, m_data: 0 };
        w.the_mut::<PartitionManager>().doShroudReveal(&m_where, m_howFar, m_forWhom)
    }
}

// ---- a saved game

/// PartitionManager::xfer. `looks`: all that the things of the game have done for their players, of which a saved game has only the sum.
pub fn xferPartition(w: &mut World, xfer: &mut dyn Xfer) -> xfer::Result<()> {
    xfer::xferVersion(xfer, 2)?;
    let (mut cellSize, mut totalCellCount) = (w.the::<PartitionManager>().cells.m_cellSize, w.the::<PartitionManager>().cells.count() as i32);
    cellSize.xfer(xfer)?;
    totalCellCount.xfer(xfer)?;
    if cellSize != w.the::<PartitionManager>().cells.m_cellSize || totalCellCount as usize != w.the::<PartitionManager>().cells.count() {
        return Err(Error("SC_INVALID_DATA"));
    }
    let (players, cells) = (xfer.getPlayerCount(), totalCellCount as usize);
    let sight = &w.the::<PartitionManager>().sight;
    // Of each player all cells
    let mut levels: Vec<Vec<[i16; 2]>> = (0..players as u8).map(|player| (0..cells).map(|cell| sight.levels(player, cell)).collect()).collect();
    if players == MAX_PLAYER_COUNT as usize {
        for cell in 0..cells {
            xfer::xferVersion(xfer, 1)?;
            for levels in &mut levels {
                levels[cell][0].xfer(xfer)?;
                levels[cell][1].xfer(xfer)?
            }
        }
    } else {
        levels.iter_mut().try_for_each(|levels| xferRuns(levels, xfer))?
    }
    let queue = &mut w.the_mut::<PartitionManager>().sight.m_pendingUndoShroudReveals;
    let mut queueSize = queue.len() as i32;
    queueSize.xfer(xfer)?;
    queue.resize(xfer::room(queueSize, 4, xfer)?, SightingInfo::default());
    queue.iter_mut().try_for_each(|info| xfer::Snapshot::xfer(info, xfer))?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        adopt(w, &levels)
    }
    Ok(())
}
/// The same with many players, of whom each knows little of a large map: how many cells one after the other have the same
fn xferRuns(levels: &mut [[i16; 2]], xfer: &mut dyn Xfer) -> xfer::Result<()> {
    let mut at = 0;
    while at < levels.len() {
        let mut level = levels[at];
        let mut count = levels[at..].iter().take_while(|it| **it == level).count() as u32;
        count.xfer(xfer)?;
        level[0].xfer(xfer)?;
        level[1].xfer(xfer)?;
        let run = levels[at..].get_mut(..count as usize).filter(|run| !run.is_empty()).ok_or(Error("SC_INVALID_DATA"))?;
        run.fill(level);
        at += count as usize
    }
    Ok(())
}
/// What stands in the file is the sum of what all do. Who does what stands with the things, and what is left over somebody sees for good: the whole map, or places that a script has shown him.
fn adopt(w: &mut World, levels: &[Vec<[i16; 2]>]) {
    let more: Vec<Idx<ObjectMore>> = w.all().collect();
    let looks: Vec<SightingInfo> = more.iter().flat_map(|it| [w[*it].m_partitionLastLook, w[*it].m_partitionRevealAllLastLook]).collect();
    let shrouds: Vec<SightingInfo> = more.iter().map(|it| w[*it].m_partitionLastShroud).collect();
    let p = w.the_mut::<PartitionManager>();
    let (pending, touched, everSeen) =
        (std::mem::take(&mut p.sight.m_pendingUndoShroudReveals), std::mem::take(&mut p.sight.touched), std::mem::take(&mut p.sight.everSeen));
    let changed = vec![u64::MAX; p.sight.changed.len()];
    p.sight = Sight { touched, everSeen, changed, asksWhoSees: p.sight.asksWhoSees, newest: p.sight.newest, ..Sight::new(&p.cells) };
    for look in looks.iter().chain(&pending).filter(|it| it.m_howFar != 0.0) {
        p.doShroudReveal(&look.m_where, look.m_howFar, look.m_forWhom)
    }
    for shroud in shrouds.iter().filter(|it| it.m_howFar != 0.0) {
        p.doShroudCover(&shroud.m_where, shroud.m_howFar, shroud.m_forWhom)
    }
    p.sight.m_pendingUndoShroudReveals = pending;
    for (player, levels) in levels.iter().enumerate() {
        for (cell, [current, active]) in levels.iter().enumerate() {
            let (player, sight) = (player as u8, &mut p.sight);
            let more = -(*current as i32) - sight.lookers.countFor(player, cell);
            if more > 0 {
                sight.seeForGood(cell, player, more)
            }
            let more = *active as i32 - sight.shrouders.countFor(player, cell);
            if more > 0 {
                sight.shrouders.stay(player, cell, more, sight.clear.len())
            }
            sight.explored[cell].set(player, *current <= 0)
        }
    }
    p.sight.hasChanged = true;
    p.sight.news.fill(u64::MAX)
}

/// The sets and counts of a whole state: they are sums of what stands elsewhere but for what was explored and what is seen for good.
impl State for Sight {
    fn put(&self, to: &mut Vec<u8>) {
        for counters in [&self.lookers, &self.shrouders] {
            counters.apart.put(to);
            (counters.of.len() as u32).put(to);
            for (players, circles, tiles) in &counters.of {
                (*players, *circles).put(to);
                for (at, tile) in tiles.iter().enumerate().filter_map(|(at, tile)| Some((at, tile.as_ref()?))) {
                    (at as u32).put(to);
                    tile.put(to)
                }
                NONE.put(to)
            }
        }
        // Most of a map is as what lies beside it.
        let runs: Vec<(u32, Players)> = self.explored.chunk_by(|a, b| a == b).map(|run| (run.len() as u32, run[0])).collect();
        runs.put(to);
        self.m_pendingUndoShroudReveals.put(to);
        // Two machines may have made room for more or for fewer.
        let count = self.everSeen.iter().rposition(|it| *it != Players::NONE).map_or(0, |last| last + 1);
        self.everSeen[..count].to_vec().put(to);
        (self.remembered.clone(), self.newest).put(to);
        // Who loses sight of something in the next step has to have seen it in this one.
        self.seenBy[0].iter().map(playersOf).collect::<Vec<_>>().put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let cells = self.clear.len();
        for counters in [&mut self.lookers, &mut self.shrouders] {
            let (mut apart, mut count) = (Vec::new(), 0u32);
            apart.take(from)?;
            count.take(from)?;
            *counters = Counters { of: Vec::new(), present: if count > 0 { vec![0; cells] } else { Vec::new() }, apart, last: 0 };
            for set in 0..count as usize {
                let (mut head, mut tiles) = ((Players::NONE, 0u32), vec![None; cells.div_ceil(TILE)]);
                head.take(from)?;
                loop {
                    let mut at = 0u32;
                    at.take(from)?;
                    if at == NONE {
                        break;
                    }
                    let mut tile = Box::new([0u16; TILE]);
                    tile.take(from)?;
                    for (i, _) in tile.iter().enumerate().filter(|(_, count)| **count > 0) {
                        *counters.present.get_mut(at as usize * TILE + i).ok_or(Error("STATE_ENDS"))? |= 1 << set
                    }
                    tiles[at as usize] = Some(tile)
                }
                counters.of.push((head.0, head.1, tiles))
            }
        }
        let mut runs = Vec::<(u32, Players)>::new();
        runs.take(from)?;
        self.explored.clear();
        for (count, players) in runs {
            if self.explored.len() + count as usize > cells {
                return Err(Error("STATE_ENDS"));
            }
            self.explored.extend(std::iter::repeat_n(players, count as usize))
        }
        self.explored.resize(cells, Players::NONE);
        self.m_pendingUndoShroudReveals.take(from)?;
        let room = self.everSeen.len();
        self.everSeen.take(from)?;
        self.everSeen.resize(room.max(self.everSeen.len()), Players::NONE);
        self.remembered.take(from)?;
        self.newest.take(from)?;
        let mut seen = Vec::<Players>::new();
        seen.take(from)?;
        self.seenBy[0] = seen.into_iter().map(|it| [it.0 as u64, (it.0 >> 64) as u64].map(AtomicU64::new)).collect();
        for cell in 0..cells {
            self.clear[cell] = self.lookers.players(cell)
        }
        // Where what is fixed stands is worked out again.
        self.touched = vec![Vec::new(); self.everSeen.len()];
        self.hasChanged = true;
        self.news.fill(u64::MAX);
        self.changed.fill(u64::MAX);
        Ok(())
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.m_pendingUndoShroudReveals.iter_mut().for_each(|it| it.m_data.retime(xfer::Unit::At, to))
    }
}
