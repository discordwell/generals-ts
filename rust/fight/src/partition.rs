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

//! Translated to Rust and changed: of PartitionManager.cpp who is where, who sees what, the searches, and who touches whom.
//!
//! Both orders search the same columns: all living units in the order of their cells, one column for each number that a search or steering reads, filled anew in each frame by all threads. So four are looked at
//! with one instruction, and the row of nobody who is too far. The exact order also has the original's lists of cells: they say who is met first.

use crate::few::Few;
use crate::field::Field;
use crate::rules::{COUNT, canHit, clamp, normal, onCollide, score, touch, worth};
use crate::things::*;
use math::four::{F32x4, I32x4};
use math::unitrandom::mix;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use threads::Threads;
use world::{One, W, World};
use xfer::State;

const NONE: u32 = u32::MAX;
#[inline(always)]
pub fn toCell(x: f32) -> i32 {
    floor(x * (1.0 / R::cell))
}
#[inline(always)]
fn floor(x: f32) -> i32 {
    let i = x as i32;
    if i as f32 > x { i - 1 } else { i }
}
fn ringOf(x: i32, y: i32) -> i32 {
    let (dx, dy) = ((x.abs() - 1).max(0), (y.abs() - 1).max(0));
    ((dx * dx + dy * dy) as f64).sqrt().ceil() as i32
}

const RINGS: i32 = 8;
/// The rings of cells around a cell, as PartitionManager::calcRadiusVec makes them
struct Rings {
    cells: Vec<(i32, i32)>,
    end: Vec<usize>,
    of: [[u8; 12]; 12],
    /// The place of a cell in the order of a search, by its distance from the middle plus 11
    place: [[u16; 23]; 23],
}
impl Rings {
    fn new() -> Rings {
        let mut r = Rings { cells: Vec::new(), end: Vec::new(), of: [[0; 12]; 12], place: [[u16::MAX; 23]; 23] };
        for ring in 0..=RINGS {
            for y in -RINGS - 1..=RINGS + 1 {
                for x in -RINGS - 1..=RINGS + 1 {
                    if ringOf(x, y) == ring {
                        r.cells.push((x, y))
                    }
                }
            }
            r.end.push(r.cells.len());
        }
        for (n, &(x, y)) in r.cells.iter().enumerate() {
            r.place[(y + 11) as usize][(x + 11) as usize] = n as u16
        }
        for y in 0..12 {
            for x in 0..12 {
                r.of[y][x] = ringOf(x as i32, y as i32) as u8
            }
        }
        r
    }
}

/// What steering wants to know of somebody near
#[derive(Copy, Clone, Default)]
pub struct Neighbour {
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub radius: f32,
    order: u64,
}
pub type Found = Few<Neighbour, 24>;
impl Found {
    /// Mostly none or two or three
    #[inline(always)]
    fn sort(&mut self) {
        let at = self.all_mut();
        for i in 1..at.len() {
            let mut j = i;
            while j > 0 && at[j - 1].order > at[j].order {
                at.swap(j - 1, j);
                j -= 1
            }
        }
    }
}

/// A number of each living unit. Whoever is hurt or dies puts his own right after they have been filled; nobody searches while others are hurt.
#[derive(Default)]
struct Column(Vec<AtomicU32>);
impl Column {
    /// Four more than there are, so that four can be taken anywhere.
    fn room(&mut self, count: usize) {
        self.0.resize_with(count + 4, AtomicU32::default)
    }
    #[inline(always)]
    fn get(&self, at: usize) -> f32 {
        f32::from_bits(self.0[at].load(Relaxed))
    }
    #[inline(always)]
    fn set(&self, at: usize, x: f32) {
        self.0[at].store(x.to_bits(), Relaxed)
    }
    /// The numbers of a span, four by four; behind the last one stand others.
    #[inline(always)]
    fn fours(&self, span: &std::ops::Range<usize>) -> &[[AtomicU32; 4]] {
        self.0[span.start..span.start + span.len().next_multiple_of(4)].as_chunks().0
    }
}
#[inline(always)]
fn floats(four: &[AtomicU32; 4]) -> F32x4 {
    // SAFETY: as large, and nobody writes while somebody searches: see above. To load them one by one takes twice as long.
    F32x4::from_array(unsafe { *(&raw const *four).cast::<[f32; 4]>() })
}
/// Each four of a span: where they begin, the bits of those that belong to it, and their numbers in these columns.
#[inline(always)]
fn fours<const N: usize>(columns: [&Column; N], span: std::ops::Range<usize>) -> impl Iterator<Item = (usize, u8, [F32x4; N])> {
    let rows = columns.map(|column| column.fours(&span));
    (span.start..span.end).step_by(4).enumerate().map(move |(i, at)| {
        let left = span.end - at;
        (at, if left >= 4 { 15 } else { (1 << left) - 1 }, rows.map(|row| floats(&row[i])))
    })
}

/// The living units, cell after cell, in each cell by their numbers. Each stands in the cell of its centre.
#[derive(Default)]
struct Columns {
    start: Vec<AtomicU32>,
    fill: Vec<AtomicU32>,
    x: Column,
    y: Column,
    radius: Column,
    team: Column,
    worth: Column,
    /// How gladly a tank and a buggy shoot at it
    likes: [Column; 2],
    /// What is only asked of those that a search has found
    vx: Column,
    vy: Column,
    place: Column,
    id: Column,
    living: usize,
    /// Where an object stands in the columns
    entry: Vec<AtomicU32>,
    /// Of each unit its cell, and which circles it begins and ends to see
    cell: Vec<AtomicU32>,
    from: Vec<AtomicU32>,
}
impl Columns {
    #[inline(always)]
    fn place(&self, at: usize) -> usize {
        self.place.0[at].load(Relaxed) as usize
    }
    #[inline(always)]
    fn id(&self, at: usize) -> u32 {
        self.id.0[at].load(Relaxed)
    }
}

/// The original's lists. A place in them is an object's number times 16 and which of its cells it is.
#[derive(Default)]
struct Lists {
    first: Vec<u32>,
    cell: Vec<u32>,
    prev: Vec<u32>,
    next: Vec<u32>,
    /// Counts who enters a cell: whoever has come last stands first in its list
    came: Vec<u32>,
    entered: u32,
    of: Vec<Listed>,
    /// Those who have moved, the last first
    dirtyHead: Option<Obj>,
    addNumber: u32,
    pairs: Pairs,
    list: Vec<(Obj, Obj)>,
}
#[derive(Copy, Clone, Default)]
struct Listed {
    used: u32,
    foundBy: u32,
    dirty: u8,
    inDirty: bool,
    prevDirty: Option<Obj>,
    nextDirty: Option<Obj>,
}

/// Lists for the few cells that have one
#[derive(Default)]
struct InCells {
    at: Vec<u32>,
    lists: Vec<Vec<Obj>>,
}
impl InCells {
    fn new(cells: usize) -> InCells {
        InCells { at: vec![0; cells], lists: vec![Vec::new()] }
    }
    #[inline(always)]
    fn of(&self, cell: usize) -> &[Obj] {
        &self.lists[self.at[cell] as usize]
    }
    fn add(&mut self, cell: usize, o: Obj) {
        if self.at[cell] == 0 {
            self.at[cell] = self.lists.len() as u32;
            self.lists.push(Vec::new())
        }
        self.lists[self.at[cell] as usize].push(o)
    }
}

pub struct Partition {
    exact: bool,
    pub cells: i32,
    rings: Rings,
    /// For each team and cell, how many units see it
    lookers: Vec<Vec<AtomicU32>>,
    /// Of a circle of sight, by kind of unit: how far each of its rows goes to the side
    halves: [Vec<i32>; 3],
    /// From which cell an object sees now
    looksFrom: Vec<AtomicU32>,
    columns: Columns,
    lists: Lists,
    /// Obstacles never move: those that stand in a cell, and those that a look around from there finds
    standing: InCells,
    around: InCells,
    /// The cells of each obstacle
    cells_of: Vec<Vec<u32>>,
}
impl One for Partition {
    const NUMBER: usize = 1;
}
/// All but the original's lists is worked out again from where everybody stands, and those are chance: a state of the exact order is not handed over here.
impl State for Partition {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        self.looksFrom.iter_mut().for_each(|from| *from.get_mut() = NONE);
        self.lookers.iter_mut().flatten().for_each(|n| *n.get_mut() = 0);
        Ok(())
    }
}

impl Partition {
    pub fn new(cells: i32, exact: bool, sides: usize) -> Partition {
        let n = (cells * cells) as usize;
        let none = |count: usize| (0..count).map(|_| AtomicU32::new(0)).collect::<Vec<_>>();
        let halves = [0, 1, 2].map(|k| {
            let r = (KINDS[k].sight * (1.0 / R::cell)).ceil() as i32;
            (-r..=r).map(|dy| ((r * r - dy * dy) as f64).sqrt() as i32).collect()
        });
        Partition {
            exact,
            cells,
            rings: Rings::new(),
            lookers: (0..sides).map(|_| none(n)).collect(),
            halves,
            looksFrom: Vec::new(),
            columns: Columns { start: none(n + 1), fill: none(n), ..Default::default() },
            lists: Lists { first: vec![NONE; if exact { n } else { 0 }], ..Default::default() },
            standing: InCells::new(n),
            around: InCells::new(n),
            cells_of: Vec::new(),
        }
    }
    /// Room for one more object
    pub fn grow(&mut self, slots: usize) {
        if self.looksFrom.len() >= slots {
            return;
        }
        let slots = slots.next_power_of_two();
        self.looksFrom.resize_with(slots, || AtomicU32::new(NONE));
        self.columns.entry.resize_with(slots, || AtomicU32::new(NONE));
        if self.exact {
            let l = &mut self.lists;
            l.of.resize(slots, Listed::default());
            for v in [&mut l.cell, &mut l.prev, &mut l.next, &mut l.came] {
                v.resize(16 * slots, NONE)
            }
        }
    }
    #[inline(always)]
    fn cellOf(&self, t: &Thing) -> u32 {
        (toCell(t.y()) * self.cells + toCell(t.x())) as u32
    }

    /// An obstacle comes at the start and stays.
    pub fn addObstacle(&mut self, o: Obj, t: &Thing, radius: f32) {
        let mut mine = Vec::new();
        self.obstacleCells(t, radius, |cell| {
            if !mine.contains(&cell) {
                mine.push(cell)
            }
        });
        for &cell in &mine {
            self.standing.add(cell as usize, o)
        }
        if self.cells_of.len() <= o.place() {
            self.cells_of.resize(o.place() + 1, Vec::new())
        }
        let (x, y) = (toCell(t.x()), toCell(t.y()));
        for cy in (y - 5).max(0)..(y + 6).min(self.cells) {
            for cx in (x - 5).max(0)..(x + 6).min(self.cells) {
                let finds = self.rings.cells[..self.rings.end[1]].iter().any(|&(x, y)| self.inside(cx + x, cy + y).is_some_and(|cell| mine.contains(&cell)));
                if finds {
                    self.around.add((cy * self.cells + cx) as usize, o)
                }
            }
        }
        self.cells_of[o.place()] = mine;
    }
    #[inline(always)]
    fn inside(&self, x: i32, y: i32) -> Option<u32> {
        if x < 0 || y < 0 || x >= self.cells || y >= self.cells { None } else { Some((y * self.cells + x) as u32) }
    }
    /// doCircleFill
    fn obstacleCells(&self, t: &Thing, radius: f32, mut enter: impl FnMut(u32)) {
        let (cx, cy) = (toCell(t.x()), toCell(t.y()));
        let cellRadius = ((radius * (1.0 / R::cell)).ceil() as i32).max(1);
        let mut line = |x1: i32, x2: i32, y: i32| {
            for x in x1..=x2 {
                if let Some(cell) = self.inside(x, y) {
                    enter(cell)
                }
            }
        };
        let (mut y, mut dec) = (cellRadius - 1, 3 - 2 * cellRadius);
        for x in 0..cellRadius {
            line(cx - x, cx + x, cy + y);
            line(cx - x, cx + x, cy - y);
            line(cx - y, cx + y, cy + x);
            line(cx - y, cx + y, cy - x);
            if dec >= 0 {
                dec += (1 - y) << 2;
                y -= 1
            }
            dec += (x << 2) + 6;
        }
    }

    // ---- who sees what

    /// `change` to all cells of a circle whose rows are among `rows`.
    fn look(&self, team: usize, kind: usize, cell: u32, change: u32, rows: &std::ops::Range<i32>) {
        let (cx, cy, halves) = (cell as i32 % self.cells, cell as i32 / self.cells, &self.halves[kind]);
        let r = halves.len() as i32 / 2;
        for y in (cy - r).max(rows.start)..=(cy + r).min(rows.end - 1) {
            let half = halves[(y - cy + r) as usize];
            let row = (y * self.cells) as usize;
            for n in &self.lookers[team][row + (cx - half).max(0) as usize..=row + (cx + half).min(self.cells - 1) as usize] {
                n.store(n.load(Relaxed).wrapping_add(change), Relaxed)
            }
        }
    }
    #[inline(always)]
    fn sees(&self, team: u8, x: i32, y: i32) -> bool {
        self.lookers[team as usize][(y * self.cells + x) as usize].load(Relaxed) > 0
    }
    /// How many units of a team see each cell.
    pub fn lookers(&self, team: usize) -> impl Iterator<Item = u32> + '_ {
        self.lookers[team].iter().map(|n| n.load(Relaxed))
    }
    /// After it has moved, and when it dies: Object::look and unlook. The exact order does it at once.
    fn updateLook(&mut self, o: Obj, row: &Object) {
        if !row.isUnit() {
            return;
        }
        let cell = if row.dead { NONE } else { self.cellOf(row) };
        let from = std::mem::replace(self.looksFrom[o.place()].get_mut(), cell);
        if cell != from {
            let (all, team, kind) = (0..self.cells, row.team as usize, row.kind as usize);
            if from != NONE {
                self.look(team, kind, from, u32::MAX, &all)
            }
            if cell != NONE {
                self.look(team, kind, cell, 1, &all)
            }
        }
    }
    pub fn forget(&mut self, o: Obj) {
        if self.exact {
            self.removeDirty(o);
            self.leaveCells(o)
        }
        *self.looksFrom[o.place()].get_mut() = NONE;
        *self.columns.entry[o.place()].get_mut() = NONE
    }

    // ---- the exact order

    /// Somebody new
    pub fn enter(&mut self, o: Obj) {
        self.grow(o.place() + 1);
        if self.exact {
            self.makeDirty(o, true)
        }
    }
    fn makeDirty(&mut self, o: Obj, cells: bool) {
        let l = &mut self.lists;
        let mine = &mut l.of[o.place()];
        if !mine.inDirty {
            if cells {
                mine.dirty = 2
            } else if mine.dirty == 0 {
                mine.dirty = 1
            }
            mine.inDirty = true;
            mine.nextDirty = l.dirtyHead;
            if let Some(head) = l.dirtyHead {
                l.of[head.place()].prevDirty = Some(o)
            }
            l.dirtyHead = Some(o);
        } else if cells {
            mine.dirty = 2
        }
    }
    fn removeDirty(&mut self, o: Obj) {
        let l = &mut self.lists;
        let mine = l.of[o.place()];
        if !mine.inDirty {
            return;
        }
        if let Some(next) = mine.nextDirty {
            l.of[next.place()].prevDirty = mine.prevDirty
        }
        if let Some(prev) = mine.prevDirty {
            l.of[prev.place()].nextDirty = mine.nextDirty
        } else {
            l.dirtyHead = mine.nextDirty
        }
        l.of[o.place()] = Listed { dirty: 0, inDirty: false, prevDirty: None, nextDirty: None, ..mine };
    }
    fn leaveCells(&mut self, o: Obj) {
        let l = &mut self.lists;
        for coi in 16 * o.place()..16 * o.place() + l.of[o.place()].used as usize {
            let (prev, next) = (l.prev[coi], l.next[coi]);
            if prev != NONE {
                l.next[prev as usize] = next
            } else {
                l.first[l.cell[coi] as usize] = next
            }
            if next != NONE {
                l.prev[next as usize] = prev
            }
        }
        l.of[o.place()].used = 0;
    }
    fn enterCell(&mut self, o: Obj, cell: u32) {
        let l = &mut self.lists;
        let (from, used) = (16 * o.place(), l.of[o.place()].used as usize);
        if l.cell[from..from + used].contains(&cell) {
            return;
        }
        assert!(used < 16);
        let coi = from + used;
        l.of[o.place()].used += 1;
        let next = l.first[cell as usize];
        (l.cell[coi], l.prev[coi], l.next[coi]) = (cell, NONE, next);
        if next != NONE {
            l.prev[next as usize] = coi as u32
        }
        l.first[cell as usize] = coi as u32;
        l.entered += 1;
        l.came[coi] = l.entered;
    }
    fn enterCells(&mut self, o: Obj, row: &Object) {
        self.leaveCells(o);
        if row.isImmobile() {
            let mut cells = Vec::new();
            self.obstacleCells(row, row.radius, |cell| cells.push(cell));
            for cell in cells {
                self.enterCell(o, cell)
            }
            return;
        }
        let ((x1, y1), (x2, y2)) = touched(row.x(), row.y(), row.radius);
        for x in x1..=x2 {
            for y in y1..=y2 {
                if let Some(cell) = self.inside(x, y) {
                    self.enterCell(o, cell)
                }
            }
        }
    }
    /// When a search that begins in a cell meets somebody: the first of his cells in the order of the rings, and then his place in its list. PartitionManager::getClosestObjects goes through all lists for that.
    #[inline(always)]
    fn order(&self, o: usize, id: u32, (cx, cy): (i32, i32), (x, y, radius): (f32, f32, f32)) -> u64 {
        let place =
            |x: i32, y: i32| self.rings.place.get((y - cy + 11) as usize).and_then(|row| row.get((x - cx + 11) as usize)).copied().unwrap_or(u16::MAX) as u64;
        if self.exact || radius > R::cell * 0.5 {
            return self.order_in_lists(o, id, place);
        }
        let ((x1, y1), (x2, y2)) = touched(x, y, radius);
        let mut first = u64::MAX;
        for y in y1.max(0)..=y2.min(self.cells - 1) {
            for x in x1.max(0)..=x2.min(self.cells - 1) {
                first = first.min(place(x, y))
            }
        }
        first << 32 | id as u64
    }
    fn order_in_lists(&self, o: usize, id: u32, place: impl Fn(i32, i32) -> u64) -> u64 {
        let l = &self.lists;
        if !self.exact {
            return self.cells_of[o].iter().map(|&cell| place(cell as i32 % self.cells, cell as i32 / self.cells)).min().unwrap() << 32 | id as u64;
        }
        (16 * o..16 * o + l.of[o].used as usize)
            .map(|coi| place(l.cell[coi] as i32 % self.cells, l.cell[coi] as i32 / self.cells) << 32 | (u32::MAX - l.came[coi]) as u64)
            .min()
            .unwrap_or(u64::MAX)
    }

    // ---- the columns, for both orders

    /// All living units into the columns, and in the fast order who sees what. The map is cut into bands of rows: each thread goes through all units, in their order, and takes what lies in its band. So nothing hangs on
    /// how many bands there are.
    pub fn fill(&mut self, units: &[Obj], w: &World, threads: &Threads) {
        const PIECE: usize = 256;
        let c = &mut self.columns;
        for column in [&mut c.cell, &mut c.from] {
            column.resize_with(units.len(), AtomicU32::default)
        }
        for column in
            [&mut c.x, &mut c.y, &mut c.radius, &mut c.team, &mut c.worth, &mut c.vx, &mut c.vy, &mut c.place, &mut c.id].into_iter().chain(&mut c.likes)
        {
            column.room(units.len())
        }
        let this = &*self;
        let (c, exact) = (&this.columns, this.exact);
        threads.run(units.len().div_ceil(PIECE), |piece| {
            for i in piece * PIECE..units.len().min((piece + 1) * PIECE) {
                let (o, row) = (units[i], &w[units[i]]);
                let cell = if row.dead { NONE } else { this.cellOf(row) };
                c.cell[i].store(cell, Relaxed);
                c.entry[o.place()].store(NONE, Relaxed);
                if !exact {
                    let from = &this.looksFrom[o.place()];
                    c.from[i].store(from.load(Relaxed), Relaxed);
                    from.store(cell, Relaxed)
                }
            }
        });
        let bands = threads.count();
        let band = |i: usize| this.cells * i as i32 / bands as i32..this.cells * (i as i32 + 1) / bands as i32;
        let counts: Vec<AtomicU32> = (0..bands).map(|_| AtomicU32::default()).collect();
        threads.run(bands, |i| {
            let rows = band(i);
            let cells = (rows.start * this.cells) as u32..(rows.end * this.cells) as u32;
            let (start, mut count) = (&c.start[cells.start as usize..cells.end as usize], 0);
            start.iter().for_each(|n| n.store(0, Relaxed));
            for (i, o) in units.iter().enumerate() {
                let (cell, from) = (c.cell[i].load(Relaxed), c.from[i].load(Relaxed));
                if cells.contains(&cell) {
                    let n = &start[(cell - cells.start) as usize];
                    n.store(n.load(Relaxed) + 1, Relaxed);
                    count += 1
                }
                if !exact && cell != from {
                    let row = &w[*o];
                    let (team, kind) = (row.team as usize, row.kind as usize);
                    if from != NONE {
                        this.look(team, kind, from, u32::MAX, &rows)
                    }
                    if cell != NONE {
                        this.look(team, kind, cell, 1, &rows)
                    }
                }
            }
            counts[i].store(count, Relaxed)
        });
        let mut living = 0;
        let firsts: Vec<u32> = counts
            .iter()
            .map(|count| {
                living += count.load(Relaxed);
                living - count.load(Relaxed)
            })
            .collect();
        threads.run(bands, |i| {
            let rows = band(i);
            let cells = (rows.start * this.cells) as u32..(rows.end * this.cells) as u32;
            let (start, fill) = (&c.start[cells.start as usize..cells.end as usize], &c.fill[cells.start as usize..cells.end as usize]);
            let mut at = firsts[i];
            for (start, fill) in start.iter().zip(fill) {
                let count = start.load(Relaxed);
                start.store(at, Relaxed);
                fill.store(at, Relaxed);
                at += count
            }
            for (i, &o) in units.iter().enumerate() {
                let cell = c.cell[i].load(Relaxed);
                if !cells.contains(&cell) {
                    continue;
                }
                let fill = &fill[(cell - cells.start) as usize];
                let at = fill.load(Relaxed) as usize;
                fill.store(at as u32 + 1, Relaxed);
                let row = &w[o];
                c.x.set(at, row.x());
                c.y.set(at, row.y());
                c.radius.set(at, row.radius);
                c.team.0[at].store(row.team as u32, Relaxed);
                c.worth.set(at, worth(row));
                c.likes[0].set(at, LIKES[0][row.kind as usize]);
                c.likes[1].set(at, LIKES[2][row.kind as usize]);
                c.vx.set(at, row.vx);
                c.vy.set(at, row.vy);
                c.place.0[at].store(o.place() as u32, Relaxed);
                c.id.0[at].store(w.number(o), Relaxed);
                c.entry[o.place()].store(at as u32, Relaxed)
            }
        });
        let c = &mut self.columns;
        *c.start[(self.cells * self.cells) as usize].get_mut() = living;
        c.living = living as usize
    }
    /// The units whose centres are in the cells x1..=x2 of a row
    #[inline(always)]
    fn span(&self, x1: i32, x2: i32, y: i32) -> std::ops::Range<usize> {
        if y < 0 || y >= self.cells {
            return 0..0;
        }
        let row = y * self.cells;
        let at = |x: i32| self.columns.start[(row + x) as usize].load(Relaxed) as usize;
        at(x1.max(0))..at(x2.min(self.cells - 1) + 1)
    }
}

/// The cells that the square of a mobile object touches: doSmallFill
#[inline(always)]
fn touched(x: f32, y: f32, radius: f32) -> ((i32, i32), (i32, i32)) {
    let radius = if radius < R::cell * 0.5 { radius } else { R::cell * 0.5 };
    ((toCell(x - radius), toCell(y - radius)), (toCell(x + radius), toCell(y + radius)))
}
#[inline(always)]
fn each_bit(mut bits: u8, mut f: impl FnMut(usize)) {
    while bits != 0 {
        f(bits.trailing_zeros() as usize);
        bits &= bits - 1
    }
}
/// The largest radius of a unit
const LARGEST: f32 = 9.0;

/// Who and what is in the way within R::steer of my edge, and before me, in the order of the original's search.
pub fn near(w: &W, found: &mut Found) {
    let o = w.me();
    let p = w.the::<Partition>();
    let t = &w[o];
    let (x, y, radius) = (t.x(), t.y(), t.radius);
    let isNear = |d2: f32, r: f32| {
        let between = d2.sqrt() - radius - r;
        (if between <= 0.0 { 0.0 } else { between * between }) < R::steer * R::steer
    };
    let (cx, cy) = (toCell(x), toCell(y));
    let c = &p.columns;
    for &n in p.around.of((cy * p.cells + cx) as usize) {
        let t = &w[n];
        let (dx, dy) = (t.x() - x, t.y() - y);
        if isNear(dx * dx + dy * dy, t.radius) {
            found.push(Neighbour {
                x: t.x(),
                y: t.y(),
                vx: 0.0,
                vy: 0.0,
                radius: t.radius,
                order: p.order(n.place(), w.number(n), (cx, cy), (0.0, 0.0, f32::INFINITY)),
            })
        }
    }
    let of = F32x4::splat;
    let (fx, fy, fradius) = (of(x), of(y), of(radius));
    let (cos, sin, zero, four, about) = (of(t.m[0]), of(t.m[4]), of(0.0), of(4.0), of(radius + R::steer + 0.01));
    let reach = R::steer + radius + LARGEST;
    let (x1, x2) = (toCell(x - reach), toCell(x + reach));
    for row in toCell(y - reach)..=toCell(y + reach) {
        for (at, there, [xs, ys, r]) in fours([&c.x, &c.y, &c.radius], p.span(x1, x2, row)) {
            let (dx, dy) = (xs - fx, ys - fy);
            // Those that lookAround would pass over at once are left out here already; the bound is a little too wide, and asked exactly below.
            let bound = about + r;
            let ahead = zero.lt(dx * cos + dy * sin);
            let (lateral, reach) = (dy * cos - dx * sin, fradius + r + four);
            let isInTheWay = (dx * dx + dy * dy).lt(bound * bound) & ahead & lateral.lt(reach) & (zero - reach).lt(lateral);
            each_bit(isInTheWay.bits() & there, |i| {
                let at = at + i;
                let (place, r) = (c.place(at), c.radius.get(at));
                let (hx, hy) = (c.x.get(at), c.y.get(at));
                let (dx, dy) = (hx - x, hy - y);
                if place == o.idx().place() || !isNear(dx * dx + dy * dy, r) {
                    return;
                }
                found.push(Neighbour { x: hx, y: hy, vx: c.vx.get(at), vy: c.vy.get(at), radius: r, order: p.order(place, c.id(at), (cx, cy), (hx, hy, r)) })
            })
        }
    }
    found.sort()
}

/// Whom to shoot at: a soldier the closest enemy in sight (of those in the innermost ring in which there is one), the others the one with the lowest score.
pub fn findEnemy(w: &W) -> Option<Obj> {
    let o = w.me();
    let p = w.the::<Partition>();
    let me = &w[o];
    let (x, y, sight, team) = (me.x(), me.y(), me.info().sight, me.team);
    let mut best = None;
    let c = &p.columns;
    let (cx, cy) = (toCell(x), toCell(y));
    let of = F32x4::splat;
    let (fx, fy, far, ours) = (of(x), of(y), of(sight * sight), I32x4::splat(team as i32));
    let visible = |at: usize| p.sees(team, toCell(c.x.get(at)), toCell(c.y.get(at)));
    let reach = (sight * (1.0 / R::cell)).ceil() as i32;
    let rows = (-reach..=reach).map(|dy| {
        let up = (dy.abs() - 1).max(0) as f32 * R::cell;
        let left = sight * sight - up * up;
        (cy + dy, ((if left > 0.0 { left } else { 0.0 }).sqrt() * (1.0 / R::cell)) as i32 + 1)
    });
    // Of equals the exact order takes the one that it meets first, the fast one draws.
    let lot_of =
        |at: usize| if p.exact { p.order(c.place(at), c.id(at), (cx, cy), (c.x.get(at), c.y.get(at), c.radius.get(at))) } else { mix(c.id(at)) as u64 };
    let mut lot = 0;
    if me.kind == SOLDIER {
        let (mut ring, mut closest) = (u8::MAX, f32::INFINITY);
        for (row, half) in rows {
            for (at, there, [xs, ys, teams]) in fours([&c.x, &c.y, &c.team], p.span(cx - half, cx + half, row)) {
                let (dx, dy) = (xs - fx, ys - fy);
                let d2 = dx * dx + dy * dy;
                let bits = d2.lt(far).bits() & !teams.to_bits().eq(ours).bits() & there;
                if bits == 0 {
                    continue;
                }
                let d2 = d2.to_array();
                each_bit(bits, |i| {
                    let at = at + i;
                    let ((x1, y1), (x2, y2)) = touched(c.x.get(at), c.y.get(at), c.radius.get(at));
                    let its = p.rings.of[(cy.clamp(y1, y2) - cy).unsigned_abs() as usize][(cx.clamp(x1, x2) - cx).unsigned_abs() as usize];
                    if (its, d2[i]) > (ring, closest) || !visible(at) || (its, d2[i]) == (ring, closest) && lot_of(at) >= lot {
                        return;
                    }
                    (ring, closest, lot, best) = (its, d2[i], lot_of(at), Some(c.place(at)))
                })
            }
        }
    } else {
        let likes = &c.likes[(me.kind == BUGGY) as usize];
        let mut lowest = f32::INFINITY;
        for (row, half) in rows {
            for (at, there, [xs, ys, teams, worth, likes]) in fours([&c.x, &c.y, &c.team, &c.worth, likes], p.span(cx - half, cx + half, row)) {
                let (dx, dy) = (xs - fx, ys - fy);
                let d2 = dx * dx + dy * dy;
                let s = score(d2, worth, likes);
                let bits = (d2.lt(far) & s.le(of(lowest))).bits() & !teams.to_bits().eq(ours).bits() & there;
                if bits == 0 {
                    continue;
                }
                let s = s.to_array();
                each_bit(bits, |i| {
                    let at = at + i;
                    if s[i] > lowest || !visible(at) || s[i] == lowest && lot_of(at) >= lot {
                        return;
                    }
                    (lowest, lot, best) = (s[i], lot_of(at), Some(c.place(at)))
                })
            }
        }
    }
    best.map(|place| w.at_place(place))
}

/// No obstacle on the line between me and `t`. Goes through the cells of the line.
pub fn isClear(w: &W, t: Obj) -> bool {
    let p = w.the::<Partition>();
    let (a, b) = (&w[w.me()], &w[t]);
    let (ox, oy) = (a.x(), a.y());
    let (mut x, mut y, x2, y2) = (toCell(ox), toCell(oy), toCell(b.x()), toCell(b.y()));
    let (dx, dy, sx, sy) = ((x2 - x).abs(), (y2 - y).abs(), if x < x2 { 1 } else { -1 }, if y < y2 { 1 } else { -1 });
    let mut error = dx - dy;
    let (lx, ly) = (b.x() - ox, b.y() - oy);
    let l2 = lx * lx + ly * ly;
    loop {
        for &b in p.standing.of((y * p.cells + x) as usize) {
            let (bx, by) = (w[b].x() - ox, w[b].y() - oy);
            let part = if l2 > 0.0 { clamp((bx * lx + by * ly) / l2, 0.0, 1.0) } else { 0.0 };
            let (px, py) = (bx - lx * part, by - ly * part);
            if px * px + py * py < w[b].radius * w[b].radius {
                return false;
            }
        }
        if x == x2 && y == y2 {
            return true;
        }
        let twice = 2 * error;
        if twice > -dy {
            error -= dy;
            x += sx
        }
        if twice < dx {
            error += dx;
            y += sy
        }
    }
}

pub type Victims = Few<Obj, 16>;
/// The living units within `outer` of a place, as they stand now
pub fn victims(w: &W, x: f32, y: f32, outer: f32) -> Victims {
    let mut found = Victims::new();
    let p = w.the::<Partition>();
    // The columns are from the end of the last frame; nobody drives a whole cell in one.
    let (cx, cy, cells) = (toCell(x), toCell(y), (outer * (1.0 / R::cell)).ceil() as i32 + 1);
    let c = &p.columns;
    for row in cy - cells..=cy + cells {
        for at in p.span(cx - cells, cx + cells, row) {
            // Somebody else may have his row by now.
            let Some(o) = w.findObjectByID(c.id(at)) else { continue };
            let him = &w[o];
            let (dx, dy) = (him.x() - x, him.y() - y);
            if dx * dx + dy * dy < outer * outer && !him.dead && !him.destroyed {
                found.push(o)
            }
        }
    }
    if p.exact {
        found.all_mut().sort_by_key(|o| p.order(o.place(), 0, (cx, cy), (0.0, 0.0, 0.0)))
    }
    found
}
/// I have moved. The fast order puts everybody into his cells anew in each frame.
pub fn moved(w: &mut W) {
    if w.isExact() {
        let me = w.me().idx();
        w.then(COUNT, me, move |w| w.the_mut::<Partition>().makeDirty(me, true))
    }
}
/// I have died. In the fast order the dead stop to see when the cells are filled.
pub fn died(w: &mut W) {
    if w.isExact() {
        let me = w.me().idx();
        w.then(COUNT, me, move |w| {
            let row = w[me].clone();
            w.the_mut::<Partition>().updateLook(me, &row)
        })
    }
    let c = &w.the::<Partition>().columns;
    let at = c.entry[w.me().idx().place()].load(Relaxed);
    if at != NONE {
        // no comparison is true with it, so nobody finds him
        c.x.set(at as usize, f32::NAN)
    }
}
pub fn healthChanged(w: &mut W) {
    let c = &w.the::<Partition>().columns;
    let at = c.entry[w.me().idx().place()].load(Relaxed);
    if at != NONE {
        c.worth.set(at as usize, worth(&w[w.me()]))
    }
}

// ---- PartitionManager::update

#[derive(Default)]
struct Pairs {
    keys: Vec<(u64, u32)>,
    stamp: u32,
    n: usize,
}
impl Pairs {
    fn clear(&mut self) {
        self.stamp += 1;
        self.n = 0;
        if self.keys.is_empty() {
            self.keys.resize(1 << 14, (0, 0))
        }
    }
    /// Whether it is new
    fn insert(&mut self, key: u64) -> bool {
        if 2 * self.n > self.keys.len() {
            let old = std::mem::take(&mut self.keys);
            self.keys.resize(2 * old.len(), (0, 0));
            self.n = 0;
            for (k, stamp) in old {
                if stamp == self.stamp {
                    self.insert(k);
                }
            }
        }
        let mask = self.keys.len() - 1;
        let mut at = (key.wrapping_mul(0x9e3779b97f4a7c15) >> 40) as usize & mask;
        loop {
            let (k, stamp) = self.keys[at];
            if stamp != self.stamp {
                self.keys[at] = (key, self.stamp);
                self.n += 1;
                return true;
            }
            if k == key {
                return false;
            }
            at = (at + 1) & mask
        }
    }
}

/// The original's: who has moved leaves his cells and enters them anew, and is paired with all in them; then what the pairs do to each other.
pub fn updateExact(w: &mut World) {
    let list = w.with(|p: &mut Partition, w| {
        let mut list = std::mem::take(&mut p.lists.list);
        list.clear();
        p.lists.pairs.clear();
        while let Some(o) = p.lists.dirtyHead {
            let moved = p.lists.of[o.place()].dirty == 2;
            p.removeDirty(o);
            let row = &w[o];
            if moved {
                p.enterCells(o, row);
                p.updateLook(o, row)
            }
            if row.isImmobile() || row.noCollide() {
                continue;
            }
            let l = &mut p.lists;
            l.addNumber += 1;
            let number = l.addNumber;
            l.of[o.place()].foundBy = number;
            for mine in 16 * o.place()..16 * o.place() + l.of[o.place()].used as usize {
                let mut coi = l.first[l.cell[mine] as usize];
                while coi != NONE {
                    let place = coi as usize / 16;
                    coi = l.next[coi as usize];
                    if l.of[place].foundBy == number {
                        continue;
                    }
                    l.of[place].foundBy = number;
                    let that: Obj = w.at_place(place);
                    // Nobody moves in here, so who does not touch now will not below.
                    if w[that].noCollide() || touch(row, &w[that]).is_none() {
                        continue;
                    }
                    let (a, b) = (w.number(o) as u64, w.number(that) as u64);
                    if l.pairs.insert(a.min(b) << 32 | a.max(b)) {
                        list.push((o, that))
                    }
                }
            }
        }
        list
    });
    fill(w);
    // the C++ puts each new pair before the others
    for &(a, b) in list.iter().rev() {
        let gone = |w: &World, o: Obj| w[o].destroyed;
        if gone(w, a) || gone(w, b) || w[a].dead || w[b].dead {
            continue;
        }
        let Some(d) = touch(&w[a], &w[b]) else { continue };
        let (nx, ny) = normal(&w[a], &w[b], d, w.number(a) < w.number(b));
        w.now(a, |w| onCollide(w, b, nx, ny, d));
        if !gone(w, a) && !gone(w, b) {
            w.now(b, |w| onCollide(w, a, -nx, -ny, d))
        }
        for o in [a, b] {
            if !gone(w, o) && !w[o].isImmobile() {
                w.the_mut::<Partition>().makeDirty(o, false)
            }
        }
    }
    w.the_mut::<Partition>().lists.list = list
}

/// All living units into the columns.
pub fn fill(w: &mut World) {
    let threads = w.threads.clone();
    w.with(|p: &mut Partition, w| p.fill(&w.the::<Field>().units, w, &threads))
}

type Touching = Few<(u32, u32), 24>;
impl Partition {
    pub fn living(&self) -> usize {
        self.columns.living
    }
    /// The place of the unit that stands at `at` in the columns
    pub fn unit(&self, at: usize) -> usize {
        self.columns.place(at)
    }
    /// Who overlaps with a circle in the plane, and the obstacles in its cells: numbers and places. Most have nobody, and that is seen here without a look at a row of anybody.
    #[inline(always)]
    fn touching(&self, w: &W, me: usize, x: f32, y: f32, radius: f32) -> Touching {
        let c = &self.columns;
        let mut touching = Touching::new();
        let reach = radius + LARGEST;
        let (x1, x2) = (toCell(x - reach), toCell(x + reach));
        let (fx, fy, fr) = (F32x4::splat(x), F32x4::splat(y), F32x4::splat(radius));
        for row in toCell(y - reach)..=toCell(y + reach) {
            for (at, there, [xs, ys, radii]) in fours([&c.x, &c.y, &c.radius], self.span(x1, x2, row)) {
                let (dx, dy, r) = (xs - fx, ys - fy, radii + fr);
                each_bit((dx * dx + dy * dy).le(r * r).bits() & there, |i| {
                    if c.place(at + i) != me {
                        touching.push((c.id(at + i), c.place(at + i) as u32))
                    }
                })
            }
        }
        let ((x1, y1), (x2, y2)) = touched(x, y, radius);
        for y in y1..=y2 {
            for x in x1..=x2 {
                let Some(cell) = self.inside(x, y) else { continue };
                for &b in self.standing.of(cell as usize) {
                    let it = (w.number(b), b.place() as u32);
                    if !touching.all().contains(&it) {
                        touching.push(it)
                    }
                }
            }
        }
        touching
    }
}
/// I am the unit that stands at `at` in the columns: whoever touches me pushes me, the lowest number first.
pub fn collide_unit(w: &mut W, at: usize) {
    let p = w.the::<Partition>();
    let c = &p.columns;
    let mut touching = p.touching(w, c.place(at), c.x.get(at), c.y.get(at), c.radius.get(at));
    if touching.all().is_empty() {
        return;
    }
    let me = w.me().idx();
    touching.all_mut().sort_unstable();
    for &(_, place) in touching.all() {
        let that = w.at_place(place as usize);
        if let Some(d) = touch(&w[me], &w[that]) {
            let (nx, ny) = normal(&w[me], &w[that], d, w.number(me) < w.number(that));
            onCollide(w, that, nx, ny, d)
        }
    }
}
/// A projectile hits the one whose centre is closest.
pub fn collide_projectile(w: &mut W) {
    let me = w.me().idx();
    let row = &w[me];
    if row.destroyed {
        return;
    }
    let touching = w.the::<Partition>().touching(w, me.place(), row.x(), row.y(), row.radius);
    let mut hit: Option<(f32, u32, Obj)> = None;
    for &(id, place) in touching.all() {
        let that = w.at_place(place as usize);
        if !canHit(row, &w[that]) {
            continue;
        }
        let Some(d) = touch(row, &w[that]) else { continue };
        if hit.is_none_or(|(best, lot, _)| d < best || d == best && mix(id) < lot) {
            hit = Some((d, mix(id), that))
        }
    }
    if let Some((d, _, that)) = hit {
        onCollide(w, that, 0.0, 0.0, d)
    }
}
