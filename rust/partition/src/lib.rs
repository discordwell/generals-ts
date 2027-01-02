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

//! Translated to Rust and changed: PartitionManager.h and PartitionManager.cpp: who is where, who is near, who touches whom, and who sees what.
//!
//! - **The fast order** has everybody in columns of numbers, sorted by the cells of the map (`columns.rs`). A search finds all who are in range where they stand now; from the nearest to the farthest, and of equals first the one with
//!   the lower lot. Whoever is made or comes out of somebody is found from the end of that frame on, as in the original.
//! - **The exact order** has the original's lists of who touches a cell, and goes through them as the original does (`exact.rs`).
//!
//! Others ask by the slots `PartitionManager_...` and the functions in `object/src/distance.rs`.

mod areas;
pub mod cells;
mod collide;
pub mod columns;
mod contacts;
mod exact;
mod few;
mod findposition;
mod remembered;
mod search;
mod sight;
mod slots;
mod values;
pub use cells::Cells;
pub use collide::{Contact, Shape, collidesWith, geomCollidesWithGeom};
pub use findposition::{findPositionAround, tryPosition};
pub use remembered::{Remembered, isOfTheMap};
pub use sight::{Sight, handlePartitionCellMaintenance, looksOfNobody, xferPartition};
pub use slots::fill;
pub use values::setActiveBoundary;

use cells::NONE;
use columns::{Columns, MOVED, SLACK, STRAY, Standing, TOUCHED, placeOf, setOf};
use enums::*;
use exact::Lists;
use fields::fields;
use math::basetype::Region3D;
use object::*;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use threads::Threads;
use world::{One, World};
use xfer::State;

/// Small and on the move, large and on the move, small and fixed, large and fixed
const SETS: usize = 4;
/// What is larger lies in columns of its own, so that a look around has not to go so far for the many who are small.
const SMALL: Real = 32.0;
/// Whose a thing is that belongs to nobody
const NOBODY: u8 = 127;

#[derive(Default)]
pub struct PartitionManager {
    exact: bool,
    pub cells: Cells,
    // By the places of the rows of objects
    standing: Vec<Standing>,
    /// In which columns it stands and where, or NONE
    entries: Vec<AtomicU32>,
    /// In which columns it belongs, or NONE for whoever is not here at all
    home: Vec<u32>,

    sets: [Columns; SETS],
    /// Which of them were sorted anew since `inAnotherCell` has looked: where nobody has come, gone or moved nobody is in another cell.
    isSorted: [bool; SETS],
    /// Those who are farther from their cells than SLACK
    strays: Vec<AtomicU32>,
    strayCount: AtomicU32,

    lists: Lists,
    contacts: contacts::Contacts,
    pub sight: Sight,
    highest: values::Highest,
    /// In which cell it was when it looked around last, in the fast order
    looksFrom: Vec<u32>,
    /// By the rules Original: the map has another border since the last round of all, and nobody knows yet who is hidden.
    isAnew: bool,
}
impl One for PartitionManager {
    const NUMBER: usize = ones::PARTITION_MANAGER;
}

impl PartitionManager {
    /// For a map of this size. `cellSize` is PartitionCellSize of the global data.
    pub fn new(world: Region3D, cellSize: Real, exact: bool) -> PartitionManager {
        let cells = Cells::new(world, cellSize);
        PartitionManager {
            exact,
            sets: if exact { Default::default() } else { std::array::from_fn(|_| Columns::new(&cells)) },
            lists: if exact { Lists::new(&cells) } else { Lists::default() },
            sight: Sight::new(&cells),
            cells,
            ..Default::default()
        }
    }
    /// Room for whoever has his row there
    fn room(&mut self, place: usize) {
        if self.home.len() <= place {
            let count = (place + 1).next_power_of_two();
            self.standing.resize(count, Standing::default());
            self.home.resize(count, NONE);
            self.entries.resize_with(count, || AtomicU32::new(NONE));
            self.strays.resize_with(count, AtomicU32::default);
            self.looksFrom.resize(count, NONE);
            self.sight.room(count);
            if self.exact {
                self.lists.room(count)
            }
        }
    }
    /// Everybody who is here, in the order in which they have come. Of the fast order, where it makes no difference, by their numbers.
    pub fn registered(&self) -> Vec<Obj> {
        if self.exact {
            return self.lists.all.clone();
        }
        let mut all: Vec<(u32, Obj)> = self.sets.iter().flat_map(|columns| columns.members.iter().copied()).collect();
        all.sort_unstable_by_key(|member| member.0);
        all.into_iter().map(|(_, it)| it).collect()
    }
    /// Of what is on the move the small ones (0) and the large ones (1), as they stand when nobody moves
    pub fn onTheMove(&self, set: usize) -> &Columns {
        &self.sets[set]
    }
    /// Whether somebody lies at this place who is on the move, or could be, and stands on the map
    #[inline(always)]
    pub fn canMove(&self, place: usize) -> bool {
        self.entries.get(place).is_some_and(|entry| (entry.load(Relaxed) as usize >> 29) < SETS / 2)
    }
    /// So many places there are.
    pub fn places(&self) -> usize {
        self.home.len()
    }
    pub fn standing(&self, it: Obj) -> &Standing {
        &self.standing[it.place()]
    }
    pub fn isRegistered(&self, it: Obj) -> bool {
        self.home.get(it.place()).is_some_and(|home| *home != NONE)
    }

    /// For a test of the exact order: nobody is looked at again before he moves.
    pub fn nobodyHasMoved(&mut self) {
        while self.lists.takeDirty().is_some() {}
    }
    fn isFixed(&self, it: Obj) -> bool {
        self.isRegistered(it) && self.home[it.place()] as usize >= SETS / 2
    }
    /// Those who have come into another cell since they looked around last, by their numbers
    fn inAnotherCell(&mut self) -> Vec<Obj> {
        let mut all = Vec::new();
        let isSorted = std::mem::take(&mut self.isSorted);
        for columns in self.sets.iter().zip(isSorted).filter(|(_, isSorted)| *isSorted).map(|(columns, _)| columns) {
            for (number, it) in &columns.members {
                let entry = self.entries[it.place()].load(Relaxed);
                let cell = if entry == NONE { NONE } else { columns.cell.get(placeOf(entry)) };
                if std::mem::replace(&mut self.looksFrom[it.place()], cell) != cell {
                    all.push((*number, *it))
                }
            }
        }
        all.sort_unstable_by_key(|it| it.0);
        all.into_iter().map(|(_, it)| it).collect()
    }

    /// He has only turned, or is not among the others at all: nobody who searches meanwhile reads what `placed` writes then.
    fn isStillAt(&self, it: Obj, x: Real, y: Real) -> bool {
        let entry = self.entries[it.place()].load(Relaxed);
        entry == NONE || self.sets[setOf(entry)].x.real(placeOf(entry)) == x && self.sets[setOf(entry)].y.real(placeOf(entry)) == y
    }
    /// He stands elsewhere now, or looks elsewhere. Only called when nobody else searches.
    #[inline]
    fn placed(&self, it: Obj, x: Real, y: Real) {
        let entry = self.entries[it.place()].load(Relaxed);
        if entry == NONE {
            return;
        }
        let (columns, at) = (&self.sets[setOf(entry)], placeOf(entry));
        let since = columns.since.get(at);
        columns.since.set(at, since | MOVED);
        if columns.x.real(at) == x && columns.y.real(at) == y {
            return;
        }
        columns.x.setReal(at, x);
        columns.y.setReal(at, y);
        columns.hasChanged.store(true, Relaxed);
        let (cells, (cx, cy)) = (&self.cells, self.cells.xy(columns.cell.get(at)));
        let isBehind = |x: Real, lo: Real, cell: i32| {
            let from = lo + cell as Real * cells.m_cellSize;
            x < from - SLACK || x > from + cells.m_cellSize + SLACK
        };
        if since & STRAY == 0 && (isBehind(x, cells.m_worldExtents.lo.x, cx) || isBehind(y, cells.m_worldExtents.lo.y, cy)) {
            columns.since.set(at, since | MOVED | STRAY);
            self.strays[self.strayCount.fetch_add(1, Relaxed) as usize].store(it.place() as u32, Relaxed)
        }
    }

    /// Behind a new border, in the middle of a frame of the fast order: everybody can be found from then on, and not only when the frame is over. `at`: where each stands, by the place of his row.
    /// At the end of the frame `sort` does what it does for whoever has just come, also for what is fixed.
    pub(crate) fn fill(&mut self, threads: &Threads, at: &[(Real, Real)]) {
        for (set, columns) in self.sets.iter_mut().enumerate() {
            self.isSorted[set] = true;
            columns.sort(set as u32, &self.cells, threads, &self.standing, &self.entries, |it| (at[it.place()].0, at[it.place()].1, MOVED));
            *columns.hasChanged.get_mut() = true
        }
    }
    /// All into the columns, by all threads. What is fixed only when some of it has come, gone or moved.
    fn sort(&mut self, w: &World) {
        let (threads, mut fixed) = (&w.threads, Vec::new());
        for (set, columns) in self.sets.iter_mut().enumerate() {
            let isFixed = set >= SETS / 2;
            if isFixed && !*columns.hasChanged.get_mut() {
                continue;
            }
            self.isSorted[set] = true;
            columns.sort(set as u32, &self.cells, threads, &self.standing, &self.entries, |it| {
                let pos = w[it].getPosition();
                (pos.x, pos.y, MOVED)
            });
            if isFixed {
                // What is fixed looks at nobody, so this only says that it has moved.
                let moved = columns.all().filter(|at| std::mem::take(&mut *columns.since.get_mut(*at)) != 0);
                let moved: Vec<Obj> = moved.map(|at| w.at_place(columns.place.get(at) as usize)).collect();
                fixed.extend(moved)
            }
        }
        for it in fixed {
            self.touchAnew(w, it)
        }
        *self.strayCount.get_mut() = 0;
        #[cfg(debug_assertions)]
        self.check(w);
    }
    /// Does each stand in the columns where his row says? If not, somebody has moved him and has not said so.
    #[cfg(debug_assertions)]
    fn check(&self, w: &World) {
        for columns in &self.sets {
            for at in columns.all() {
                let it: Obj = w.at_place(columns.place.get(at) as usize);
                let pos = w[it].getPosition();
                let (x, y) = (columns.x.real(at), columns.y.real(at));
                assert!(
                    pos.x == x && pos.y == y || pos.x.is_nan() || pos.y.is_nan(),
                    "{it:?} stands at {} {} and the partition manager thinks at {x} {y}",
                    pos.x,
                    pos.y
                )
            }
        }
    }
}

/// What the partition manager keeps of it
fn standingOf(w: &W, it: Obj) -> Standing {
    let geom = &w[it].m_geometryInfo;
    // The bounding sphere is never smaller than the circle, but for a shape that nobody has set.
    let radius = if geom.m_boundingSphereRadius < geom.m_boundingCircleRadius { geom.m_boundingCircleRadius } else { geom.m_boundingSphereRadius };
    Standing {
        radius,
        reach: Shape::reach(geom),
        player: Object::getPlayerIndex(w, it).unwrap_or(NOBODY),
        isGhost: Object::isKindOf(w, it, KindOfType::KINDOF_NO_COLLIDE),
        crowd: crowdKindOf(w, it),
        crusher: Object::getTemplate(w, it).m_crusherLevel,
        crushable: Object::getTemplate(w, it).m_crushableLevel,
        collides: w[it]
            .m_behaviors
            .iter()
            .enumerate()
            .filter(|(_, module)| moduleClass(w, **module).onCollide.is_some())
            .fold(0, |all, (i, _)| all | 1 << i.min(63)),
    }
}

/// PartitionManager::registerObject
pub fn registerObject(w: &mut Now, it: Obj) {
    let standing = standingOf(w, it);
    let isFixed = Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE);
    let number = w.number(it);
    let p = w.the_mut::<PartitionManager>();
    p.room(it.place());
    // if object is already part of this system get out of here
    if p.home[it.place()] != NONE {
        return;
    }
    let set = isFixed as usize * 2 + (standing.radius > SMALL) as usize;
    p.standing[it.place()] = standing;
    p.home[it.place()] = set as u32;
    if p.exact { exact::attach(w, it) } else { p.sets[set].enter(number, it, &standing) }
}
/// PartitionManager::unRegisterObject
pub fn unRegisterObject(w: &mut Now, it: Obj) {
    let number = w.number(it);
    let p = w.the_mut::<PartitionManager>();
    if !p.isRegistered(it) {
        return;
    }
    let set = std::mem::replace(&mut p.home[it.place()], NONE);
    p.looksFrom[it.place()] = NONE;
    p.leaveSight(it);
    if p.exact {
        return exact::detach(w, it);
    }
    p.sets[set as usize].leave(number);
    let entry = std::mem::replace(p.entries[it.place()].get_mut(), NONE);
    if entry != NONE {
        // no comparison is true with it, so nobody finds him
        p.sets[setOf(entry)].x.setReal(placeOf(entry), Real::NAN)
    }
}
/// PartitionData::updatePlayer, after the object has got another team, or its team another player.
pub fn updatePlayer(w: &mut Now, it: Obj) {
    w.stir(it);
    let player = Object::getPlayerIndex(w, it).unwrap_or(NOBODY);
    let p = w.the_mut::<PartitionManager>();
    if !p.isRegistered(it) {
        return;
    }
    p.standing[it.place()].player = player;
    let entry = *p.entries[it.place()].get_mut();
    if entry != NONE {
        let (columns, at) = (&p.sets[setOf(entry)], placeOf(entry));
        columns.player.set(at, player as u32);
        columns.owns(columns.cell.get(at), &p.cells, player)
    }
}
/// The transform of the one whose turn it is has changed: he stands elsewhere, or has turned.
pub fn moved(w: &mut W) {
    let me = w.me().idx();
    if w.isExact() {
        return w.then(rank::PLACE, me, move |w| exact::moved(w, me));
    }
    let p = w.the::<PartitionManager>();
    if !p.isRegistered(me) {
        return;
    }
    let pos = *w[me].getPosition();
    if !w.othersLook() || p.isStillAt(me, pos.x, pos.y) {
        return p.placed(me, pos.x, pos.y);
    }
    w.tell(rank::PLACE, me, |w| {
        let (me, pos) = (w.me().idx(), *w[w.me()].getPosition());
        w.the::<PartitionManager>().placed(me, pos.x, pos.y)
    })
}

/// PartitionManager::update, at the end of a frame: everybody into his cells, and those who touch each other learn of it.
pub fn update(w: &mut World) {
    if w.isExact() {
        w.the_mut::<PartitionManager>().isAnew = false;
        exact::update(w, |w, other, contact| contacts::onCollide(w, other, contact));
        return endLooks(w);
    }
    w.with(|p: &mut PartitionManager, w| p.sort(w));
    w.mark("cells");
    lookAround(w);
    w.mark("sight");
    contacts::update(w);
    endLooks(w);
    w.mark("sight")
}
/// Object::onPartitionCellChange for all who have come into another cell
fn lookAround(w: &mut World) {
    let all = w.the_mut::<PartitionManager>().inAnotherCell();
    let look = |w: &mut Now| all.iter().for_each(|it| handlePartitionCellMaintenance(w, *it));
    if all.len() > sight::MANY / 2 {
        w.now_nobody(|w| PartitionManager::manyLooks(w, &mut |w| look(w)))
    } else if !all.is_empty() {
        w.now_nobody(look)
    }
}
/// Whoever has seen what is fixed is noted, and then what was seen a moment ago is not seen any more.
fn endLooks(w: &mut World) {
    let (now, threads) = (w.frame, w.threads.clone());
    let p = w.the_mut::<PartitionManager>();
    let asksWhoSees = p.sight.asksWhoSees;
    let fixed: Vec<Obj> = if !p.sight.hasNews() && !asksWhoSees {
        Vec::new()
    } else if p.exact {
        p.lists.all.clone()
    } else {
        p.sets[SETS / 2..].iter().flat_map(|columns| columns.members.iter().map(|it| it.1)).collect()
    };
    if p.sight.hasNews() {
        p.noteSeen(&fixed, &threads)
    }
    p.endLooks(now, &threads);
    if asksWhoSees {
        let things: Vec<Obj> = w.all().collect();
        w.with(|p: &mut PartitionManager, w| {
            let isFirst = p.sight.newest == 0;
            p.lookAtAll(w, &things);
            if isFirst {
                p.knowTheMap(w, &fixed)
            }
            p.remember(w, &fixed)
        })
    }
}
/// For a test of the exact order: who touches whom, and nobody hears of it.
pub fn touched(w: &mut World) -> Vec<(Obj, Obj, Contact)> {
    let mut all = Vec::new();
    exact::update(w, |w, other, contact| all.push((w.me().idx(), other, *contact)));
    endLooks(w);
    all
}
/// Everybody can be found, before the first frame of a game that did not begin here.
pub fn settle(w: &mut World) {
    if w.isExact() {
        exact::settle(w)
    } else {
        w.with(|p: &mut PartitionManager, w| p.sort(w));
        lookAround(w)
    }
    endLooks(w)
}

fields! {
    /// One of the columns' members
    struct Member, state {
        number: u32, state;
        it: Obj, state;
        /// None when it is off the map
        at: Option<(Real, Real)>, state;
        since: u32, state;
        standing: Standing, state;
    }
}
/// Who is here, and what is noted of him. All else is worked out again.
impl State for PartitionManager {
    fn put(&self, to: &mut Vec<u8>) {
        // Of two machines one may be behind a script of a mission that gives the map another border, and the other not yet.
        let Region3D { lo, hi } = self.cells.m_worldExtents;
        [lo.x, lo.y, hi.x, hi.y].map(Real::to_bits).put(to);
        self.sight.put(to);
        // Two machines may have made room for more or for fewer.
        let count = self.looksFrom.iter().rposition(|cell| *cell != NONE).map_or(0, |last| last + 1);
        self.looksFrom[..count].to_vec().put(to);
        if self.exact {
            let count = self.home.iter().rposition(|it| *it != NONE).map_or(0, |last| last + 1);
            self.home[..count].to_vec().put(to);
            self.standing[..count].to_vec().put(to);
            return self.lists.put(to, count);
        }
        for (set, columns) in self.sets.iter().enumerate() {
            let member = |(number, it): &(u32, Obj)| {
                let entry = self.entries[it.place()].load(Relaxed);
                let (columns, at) = if entry == NONE { (columns, None) } else { (&self.sets[setOf(entry)], Some(placeOf(entry))) };
                Member {
                    number: *number,
                    it: *it,
                    at: at.map(|at| (columns.x.real(at), columns.y.real(at))),
                    // Of what is fixed the cells are worked out anew on the other side.
                    since: at.filter(|_| set < SETS / 2).map_or(MOVED, |at| columns.since.get(at) & (MOVED | TOUCHED)),
                    standing: self.standing[it.place()],
                }
            };
            columns.members.iter().map(member).collect::<Vec<_>>().put(to)
        }
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut corners = [0u32; 4];
        corners.take(from)?;
        let mut extent = self.cells.m_worldExtents;
        if corners != [extent.lo.x, extent.lo.y, extent.hi.x, extent.hi.y].map(Real::to_bits) {
            [extent.lo.x, extent.lo.y, extent.hi.x, extent.hi.y] = corners.map(Real::from_bits);
            let mut new = PartitionManager::new(extent, self.cells.m_cellSize, self.exact);
            new.highest = std::mem::take(&mut self.highest);
            new.sight.goesOnAskingAs(&self.sight);
            *self = new
        }
        self.sight.take(from)?;
        let mut looksFrom = Vec::<u32>::new();
        looksFrom.take(from)?;
        self.room(looksFrom.len().max(1) - 1);
        self.sight.room(self.home.len());
        self.looksFrom.fill(NONE);
        self.looksFrom[..looksFrom.len()].copy_from_slice(&looksFrom);
        self.isSorted = [true; SETS];
        self.home.fill(NONE);
        if self.exact {
            let (mut home, mut standing) = (Vec::<u32>::new(), Vec::<Standing>::new());
            home.take(from)?;
            standing.take(from)?;
            // More may be here than there are places of those who look. What has room for more keeps it.
            self.room(home.len().max(1) - 1);
            self.home[..home.len()].copy_from_slice(&home);
            self.standing.fill(Standing::default());
            self.standing[..standing.len()].copy_from_slice(&standing);
            self.lists.take(from)?;
            self.lists.room(self.home.len());
            for it in &self.lists.all {
                self.sight.touch(*it, self.lists.cellsOf(*it))
            }
            return Ok(());
        }
        self.entries.iter_mut().for_each(|entry| *entry.get_mut() = NONE);
        *self.strayCount.get_mut() = 0;
        for set in 0..SETS {
            self.sets[set] = Columns::new(&self.cells);
            let mut members = Vec::<Member>::new();
            members.take(from)?;
            for member in &members {
                self.room(member.it.place());
                self.home[member.it.place()] = set as u32;
                self.standing[member.it.place()] = member.standing;
                self.sets[set].enter(member.number, member.it, &member.standing)
            }
            let known: BTreeMap<usize, &Member> = members.iter().map(|member| (member.it.place(), member)).collect();
            self.sets[set].sort(set as u32, &self.cells, &Threads::new(1), &self.standing, &self.entries, |it| {
                let (x, y) = known[&it.place()].at.unwrap_or((Real::INFINITY, Real::INFINITY));
                (x, y, known[&it.place()].since)
            });
            *self.sets[set].hasChanged.get_mut() = set >= SETS / 2
        }
        Ok(())
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.sight.retime(xfer::Unit::Nothing, to)
    }
}
