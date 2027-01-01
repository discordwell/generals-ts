//! Everything that stands on the map, as numbers side by side: one column for each number that a search reads, in the order of the cells. So four are looked at with one instruction, and nobody's row is read who is too far.
//!
//! They are filled anew at the end of a frame, by all threads. Whoever moves after that puts his new place in himself, when nobody looks (`PartitionManager::placed`), so what stands here is what stands in the rows.

use crate::cells::{Cells, NONE};
use fields::fields;
use math::four::F32x4;
use object::{Obj, Real};
use std::ops::Range;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::Relaxed};
use threads::Threads;

/// One number of each. Atomic, since several threads fill it, each his own cells, and since each puts in his own place later: nobody reads one meanwhile that somebody writes.
#[derive(Default)]
pub struct Column(Vec<AtomicU32>);
impl Column {
    /// Four more than there are, so that four can be taken anywhere.
    fn room(&mut self, count: usize) {
        if self.0.len() < count + 4 {
            self.0.resize_with((count + 4).next_power_of_two(), AtomicU32::default)
        }
    }
    #[inline(always)]
    pub fn get(&self, at: usize) -> u32 {
        self.0[at].load(Relaxed)
    }
    pub fn get_mut(&mut self, at: usize) -> &mut u32 {
        self.0[at].get_mut()
    }
    #[inline(always)]
    pub fn set(&self, at: usize, x: u32) {
        self.0[at].store(x, Relaxed)
    }
    #[inline(always)]
    pub fn real(&self, at: usize) -> Real {
        Real::from_bits(self.get(at))
    }
    #[inline(always)]
    pub fn setReal(&self, at: usize, x: Real) {
        self.set(at, x.to_bits())
    }
    /// The numbers of a span, four by four; behind the last one stand others.
    #[inline(always)]
    fn fours(&self, span: &Range<usize>) -> &[[AtomicU32; 4]] {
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
pub fn fours<const N: usize>(columns: [&Column; N], span: Range<usize>) -> impl Iterator<Item = (usize, u8, [F32x4; N])> {
    let rows = columns.map(|column| column.fours(&span));
    (span.start..span.end).step_by(4).enumerate().map(move |(i, at)| {
        let left = span.end - at;
        (at, if left >= 4 { 15 } else { (1 << left) - 1 }, rows.map(|row| floats(&row[i])))
    })
}
#[inline(always)]
pub fn each_bit(mut bits: u8, mut f: impl FnMut(usize)) {
    while bits != 0 {
        f(bits.trailing_zeros() as usize);
        bits &= bits - 1
    }
}

/// What is noted of somebody since the columns were filled last
pub const MOVED: u32 = 1;
/// He has touched somebody in the last frame: he is looked at again, though he may not have moved.
pub const TOUCHED: u32 = 2;
/// He is farther from his cell than a search looks for him there, and stands in `strays`.
pub const STRAY: u32 = 4;
/// So far outside its cell somebody may stand before he is one of these. Nobody on wheels, treads or legs comes so far in a frame.
pub const SLACK: Real = 10.0;

fields! {
    /// What does not change from frame to frame
    #[derive(Clone, Copy)]
    pub struct Standing, state {
        radius: Real, state;
        /// Not farther than this from its centre something can touch it.
        reach: Real, state;
        player: u8, state;
        /// It touches nobody: KINDOF_NO_COLLIDE.
        isGhost: bool, state;
        /// What it is for the crowd: bits of `object::inCrowd`
        crowd: u8, state;
        crusher: u8, state;
        crushable: u8, state;
    }
}

/// So many cells of a column and a row make a square that knows whose things are in it.
const SQUARE: i32 = 8;

/// Those of one kind: small or large, on the move or fixed. What is fixed is only sorted anew when some of it has changed.
#[derive(Default)]
pub struct Columns {
    /// By their numbers
    pub members: Vec<(u32, Obj)>,
    pub hasChanged: AtomicBool,
    start: Vec<AtomicU32>,
    fill: Vec<AtomicU32>,
    /// Two of 64 bits for each square: the players
    owners: Vec<AtomicU64>,
    squaresX: i32,
    pub x: Column,
    pub y: Column,
    /// Of the bounding sphere, which is never smaller than the bounding circle
    pub radius: Column,
    pub reach: Column,
    pub player: Column,
    /// The place of its row, and its number
    pub place: Column,
    pub id: Column,
    pub cell: Column,
    pub since: Column,
    pub count: usize,
    pub largestRadius: Real,
    pub largestReach: Real,

    // In the order of the members, while they are sorted
    nowX: Column,
    nowY: Column,
    nowCell: Column,
    nowSince: Column,
}
impl Columns {
    pub fn new(cells: &Cells) -> Columns {
        let none = |count: usize| (0..count).map(|_| AtomicU32::new(0)).collect::<Vec<_>>();
        let squares = |cells: i32| (cells + SQUARE - 1) / SQUARE;
        let squaresX = squares(cells.m_cellCountX);
        let owners = (0..squaresX * squares(cells.m_cellCountY) * 2).map(|_| AtomicU64::new(0)).collect();
        Columns { start: none(cells.count() + 1), fill: none(cells.count()), owners, squaresX, hasChanged: AtomicBool::new(true), ..Default::default() }
    }

    pub fn enter(&mut self, number: u32, it: Obj, standing: &Standing) {
        if let Err(at) = self.members.binary_search_by_key(&number, |member| member.0) {
            self.members.insert(at, (number, it))
        }
        if self.largestRadius < standing.radius {
            self.largestRadius = standing.radius
        }
        if self.largestReach < standing.reach {
            self.largestReach = standing.reach
        }
        *self.hasChanged.get_mut() = true
    }
    pub fn leave(&mut self, number: u32) {
        if let Ok(at) = self.members.binary_search_by_key(&number, |member| member.0) {
            self.members.remove(at);
            *self.hasChanged.get_mut() = true
        }
    }

    /// Sorts them anew, each into the cell of its centre. `entries` says by the places of rows where somebody has been here, and gets where he is now, with `set` in its upper bits; `at` is only asked where he stands who has not been
    /// here, or was off the map. The map is cut into bands of rows: each thread goes through all, in their order, and takes who lies in its band. So nothing hangs on how many bands there are.
    pub fn sort(
        &mut self,
        set: u32,
        cells: &Cells,
        threads: &Threads,
        things: &[Standing],
        entries: &[AtomicU32],
        at: impl Fn(Obj) -> (Real, Real, u32) + Sync,
    ) {
        const PIECE: usize = 256;
        let count = self.members.len();
        for column in [&mut self.nowX, &mut self.nowY, &mut self.nowCell, &mut self.nowSince] {
            column.room(count)
        }
        let this = &*self;
        threads.run(count.div_ceil(PIECE), |piece| {
            for i in piece * PIECE..count.min((piece + 1) * PIECE) {
                let it = this.members[i].1;
                let entry = entries[it.place()].load(Relaxed);
                let (x, y, since) = if entry == NONE {
                    at(it)
                } else {
                    let at = placeOf(entry);
                    (this.x.real(at), this.y.real(at), this.since.get(at) & !STRAY)
                };
                this.nowX.setReal(i, x);
                this.nowY.setReal(i, y);
                this.nowSince.set(i, since);
                this.nowCell.set(i, cellOf(cells, x, y, things[it.place()].radius))
            }
        });
        for column in
            [&mut self.x, &mut self.y, &mut self.radius, &mut self.reach, &mut self.player, &mut self.place, &mut self.id, &mut self.cell, &mut self.since]
        {
            column.room(count)
        }
        self.owners.iter_mut().for_each(|owners| *owners.get_mut() = 0);
        let this = &*self;
        let bands = if count < PIECE { 1 } else { threads.count() };
        let band = |i: usize| {
            let row = |i: usize| (cells.m_cellCountY as usize * i / bands * cells.m_cellCountX as usize) as u32;
            row(i)..row(i + 1)
        };
        let counts: Vec<AtomicU32> = (0..bands).map(|_| AtomicU32::default()).collect();
        threads.run(bands, |i| {
            let mine = band(i);
            let (start, mut here) = (&this.start[mine.start as usize..mine.end as usize], 0);
            start.iter().for_each(|n| n.store(0, Relaxed));
            for i in 0..count {
                let cell = this.nowCell.get(i);
                if mine.contains(&cell) {
                    let n = &start[(cell - mine.start) as usize];
                    n.store(n.load(Relaxed) + 1, Relaxed);
                    here += 1
                } else if cell == NONE && mine.start == 0 {
                    entries[this.members[i].1.place()].store(NONE, Relaxed)
                }
            }
            counts[i].store(here, Relaxed)
        });
        let mut all = 0;
        let first = |count: &AtomicU32| {
            all += count.load(Relaxed);
            all - count.load(Relaxed)
        };
        let firsts: Vec<u32> = counts.iter().map(first).collect();
        threads.run(bands, |i| {
            let mine = band(i);
            let span = mine.start as usize..mine.end as usize;
            let (start, fill) = (&this.start[span.clone()], &this.fill[span]);
            let mut at = firsts[i];
            for (start, fill) in start.iter().zip(fill) {
                let count = start.load(Relaxed);
                start.store(at, Relaxed);
                fill.store(at, Relaxed);
                at += count
            }
            for i in 0..count {
                let cell = this.nowCell.get(i);
                if !mine.contains(&cell) {
                    continue;
                }
                let fill = &fill[(cell - mine.start) as usize];
                let at = fill.load(Relaxed) as usize;
                fill.store(at as u32 + 1, Relaxed);
                let (number, it) = this.members[i];
                let thing = &things[it.place()];
                this.x.set(at, this.nowX.get(i));
                this.y.set(at, this.nowY.get(i));
                this.since.set(at, this.nowSince.get(i));
                this.cell.set(at, cell);
                this.radius.setReal(at, thing.radius);
                this.reach.setReal(at, thing.reach);
                this.player.set(at, thing.player as u32);
                this.place.set(at, it.place() as u32);
                this.id.set(at, number);
                this.owns(cell, cells, thing.player);
                entries[it.place()].store(set << 29 | at as u32, Relaxed)
            }
        });
        if let Some(end) = self.start.last_mut() {
            *end.get_mut() = all
        }
        self.count = all as usize;
        *self.hasChanged.get_mut() = false
    }
    /// Something of his is in this cell.
    #[inline(always)]
    pub fn owns(&self, cell: u32, cells: &Cells, player: u8) {
        let (x, y) = cells.xy(cell);
        let owners = &self.owners[((y / SQUARE * self.squaresX + x / SQUARE) * 2) as usize + (player as usize >> 6 & 1)];
        let bit = 1 << (player & 63);
        if owners.load(Relaxed) & bit == 0 {
            owners.fetch_or(bit, Relaxed);
        }
    }
    /// Can one of these players have something in the cells of this window? Where nobody has, a search is over at once.
    pub fn hasSomeOf(&self, players: u128, (x1, x2): (i32, i32), (y1, y2): (i32, i32)) -> bool {
        players == u128::MAX
            || (y1 / SQUARE..=y2 / SQUARE).any(|y| {
                let row = &self.owners[((y * self.squaresX + x1 / SQUARE) * 2) as usize..((y * self.squaresX + x2 / SQUARE) * 2) as usize + 2];
                row.as_chunks::<2>().0.iter().any(|[low, high]| low.load(Relaxed) & players as u64 | high.load(Relaxed) & (players >> 64) as u64 != 0)
            })
    }
    /// Those whose centres were in the cells x1..=x2 of a row when they were sorted
    #[inline(always)]
    pub fn span(&self, cells: &Cells, (x1, x2): (i32, i32), y: i32) -> Range<usize> {
        let row = y * cells.m_cellCountX;
        self.start[(row + x1) as usize].load(Relaxed) as usize..self.start[(row + x2) as usize + 1].load(Relaxed) as usize
    }
    /// All, for whoever goes over them in their order here
    pub fn all(&self) -> Range<usize> {
        0..self.count
    }
}

/// Where in the columns, without the number of the set
#[inline(always)]
pub fn placeOf(entry: u32) -> usize {
    (entry & 0x1fff_ffff) as usize
}
#[inline(always)]
pub fn setOf(entry: u32) -> usize {
    (entry >> 29) as usize
}
/// The cell of its centre, or the nearest one when only a part of it is on the map. What is off the map is nowhere.
fn cellOf(cells: &Cells, x: Real, y: Real, radius: Real) -> u32 {
    let (lo, hi) = (&cells.m_worldExtents.lo, &cells.m_worldExtents.hi);
    if x + radius < lo.x || y + radius < lo.y || x - radius > hi.x || y - radius > hi.y {
        return NONE;
    }
    let (cx, cy) = cells.worldToCell(x, y);
    (cy.clamp(0, cells.m_cellCountY - 1) * cells.m_cellCountX + cx.clamp(0, cells.m_cellCountX - 1)) as u32
}
