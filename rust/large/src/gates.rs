//! Searches from gate to gate, and what is remembered of them.

use crate::ground::{Ground, STEP_STRAIGHT, Shape, note};
use crate::tile::FAR;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::{Arc, PoisonError, RwLock};

/// What it costs where no way leads
pub const ENDLESS: i32 = 0x7fffffff;
/// One search over the gates serves all goals in a square of 1 << 3 cells, or for the places of a group of 1 << 4.
pub const GOAL_SHIFT: u8 = 3;
pub const GROUP_SHIFT: u8 = 4;
/// So many costs of gates are kept in all searches together, which is some 1200 of them on a large map of the original and 80 on one of 1900 cells.
const KEPT: usize = 4000000;
const NEAREST_KEPT: usize = 4096;

/// What the way from each gate to a goal costs, and where it leads
pub struct GateWays {
    pub cost: Box<[i32]>,
    /// The next gate + 1, or 0 where the goal lies in the tile; << 1, and the side of the gate itself on which the way goes on
    to: Box<[u32]>,
    /// Costs below this are final: a search ends when it has reached the tile for which it was made.
    last: i32,
    askedIn: AtomicU32,
}
impl GateWays {
    pub fn next(&self, gate: u32) -> Option<u32> {
        (self.to[gate as usize] >> 1).checked_sub(1)
    }
    /// The side on which the way goes on
    pub fn side(&self, gate: u32) -> u32 {
        self.to[gate as usize] & 1
    }
    fn isFinal(&self, ground: &Ground, tile: u32) -> bool {
        self.last == ENDLESS || isFinal(ground, &self.cost, tile, self.last)
    }
}
fn isFinal(ground: &Ground, cost: &[i32], tile: u32, last: i32) -> bool {
    ground.gatesOf(tile).iter().all(|gate| cost[*gate as usize] < last)
}

/// What is remembered of a ground until it changes. Everything in it is a function of the ground, so it makes no difference who has asked first, on which thread, and what has been forgotten.
#[derive(Default)]
pub struct Memory {
    ways: RwLock<BTreeMap<u64, Arc<GateWays>>>,
    nearest: RwLock<BTreeMap<(u32, u32), Option<u32>>>,
}
impl Memory {
    /// At least from the tile `from` on. `waits`: where gates are dearer for an order, and then this is the memory of that order.
    pub fn ways(&self, ground: &Ground, shape: &Shape, key: Goal, from: u32, frame: u32, waits: Option<&[i32]>) -> Arc<GateWays> {
        let old = self.ways.read().unwrap_or_else(PoisonError::into_inner).get(&key.number()).cloned();
        if let Some(old) = &old
            && old.isFinal(ground, from)
        {
            note(&old.askedIn, frame);
            return old.clone();
        }
        // Whoever asks from farther away gets all at once.
        let ways = Arc::new(searchGates(ground, shape, key.tile, key.middle, if old.is_some() { None } else { Some(from) }, waits));
        ways.askedIn.store(frame, Relaxed);
        self.ways.write().unwrap_or_else(PoisonError::into_inner).insert(key.number(), ways.clone());
        ways
    }
    pub fn nearest(&self, cell: u32, part: Option<u32>, find: impl FnOnce() -> Option<u32>) -> Option<u32> {
        let key = (cell, part.map_or(0, |part| part + 1));
        if let Some(found) = self.nearest.read().unwrap_or_else(PoisonError::into_inner).get(&key) {
            return *found;
        }
        let found = find();
        self.nearest.write().unwrap_or_else(PoisonError::into_inner).insert(key, found);
        found
    }
    #[cfg(test)]
    pub fn count(&self) -> usize {
        self.ways.read().unwrap().len()
    }
    /// Some tiles have changed. Of `gates`, all that they had and have now, no search that is kept knows a final cost: it has not come so far, so nothing behind them can be another for it. What it says of others is what it would say if it were
    /// made again. The goal's own tile always has gates with a final cost, unless it has none.
    pub fn keep<'a>(&mut self, tiles: &[u32], gates: impl Iterator<Item = &'a [u32]>) {
        let gates: Vec<u32> = gates.flatten().copied().collect();
        self.nearest.get_mut().unwrap_or_else(PoisonError::into_inner).clear();
        self.ways.get_mut().unwrap_or_else(PoisonError::into_inner).retain(|key, ways| {
            let goal = (*key >> 24) as u32;
            ways.last != ENDLESS && tiles.binary_search(&goal).is_err() && gates.iter().all(|gate| ways.cost[*gate as usize] >= ways.last)
        })
    }
    /// Those go first for which nobody has asked for the longest time.
    pub fn forget(&mut self, gates: usize) {
        let nearest = self.nearest.get_mut().unwrap_or_else(PoisonError::into_inner);
        if nearest.len() >= NEAREST_KEPT {
            nearest.clear()
        }
        let ways = self.ways.get_mut().unwrap_or_else(PoisonError::into_inner);
        let most = (KEPT / gates.max(1)).max(8);
        if ways.len() > most {
            let mut all: Vec<(u32, u64)> = ways.iter().map(|(key, ways)| (ways.askedIn.load(Relaxed), *key)).collect();
            all.sort_unstable();
            all[..ways.len() - most * 3 / 4].iter().for_each(|(_, key)| _ = ways.remove(key))
        }
    }
}

/// A square of goals that have one search together
#[derive(Clone, Copy)]
pub struct Goal {
    pub tile: u32,
    /// The square's place in the tile, and its size
    pub square: u8,
    pub shift: u8,
    /// The first gate that can be reached from the goal: those of a square that do not hang together have one search each.
    pub slot: u8,
    /// The place from which is searched: a function of the others
    pub middle: u8,
}
impl Goal {
    fn number(&self) -> u64 {
        (self.tile as u64) << 24 | (self.square as u64) << 16 | (self.shift as u64) << 8 | self.slot as u64
    }
}

// The gates that wait, in a ring of lists for costs that are nearly the same. A gate stands in it again each time that a cheaper way from it is found.
const GATE_SHIFT: i32 = 4;
/// More than one way through a tile can cost
const GATE_RING: usize = 4096;
const NONE: u32 = u32::MAX;
struct Waiting {
    first: Box<[u32; GATE_RING]>,
    /// The gate, its cost, and the next one in its list
    entries: Vec<(u32, i32, u32)>,
    count: usize,
}
impl Waiting {
    fn push(&mut self, gate: u32, all: i32) {
        let list = &mut self.first[(all >> GATE_SHIFT) as usize % GATE_RING];
        self.entries.push((gate, all, std::mem::replace(list, self.entries.len() as u32)));
        self.count += 1
    }
}
thread_local! {
    static WAITING: std::cell::RefCell<Waiting> = std::cell::RefCell::new(Waiting { first: Box::new([NONE; GATE_RING]), entries: Vec::new(), count: 0 });
}

/// The ways of all gates to a place in a tile. With `only` it ends when those of the gates of this tile are known.
fn searchGates(ground: &Ground, shape: &Shape, goalTile: u32, goalPlace: u8, only: Option<u32>, waits: Option<&[i32]>) -> GateWays {
    WAITING.with_borrow_mut(|waiting| {
        waiting.entries.clear();
        waiting.count = 0;
        let mut cost = vec![ENDLESS; ground.gateCount].into_boxed_slice();
        let mut to = vec![0u32; ground.gateCount].into_boxed_slice();
        let wait = |gate: u32| waits.map_or(0, |waits| waits[gate as usize]);
        let sideOf = |gate: u32, tile: u32| (ground.gateTile[(gate << 1) as usize] != tile) as u32;
        let ways = ground.ways(shape, goalTile);
        for (slot, &gate) in ground.gatesOf(goalTile).iter().enumerate() {
            let first = ways.cost[slot << 8 | goalPlace as usize];
            if first != FAR {
                cost[gate as usize] = first as i32 + wait(gate);
                to[gate as usize] = sideOf(gate, goalTile);
                waiting.push(gate, cost[gate as usize])
            }
        }
        let mut last = ENDLESS;
        let mut now = 0;
        while waiting.count > 0 {
            let at = now as usize % GATE_RING;
            if waiting.first[at] == NONE {
                now += 1;
                continue;
            }
            if only.is_some_and(|only| isFinal(ground, &cost, only, now << GATE_SHIFT)) {
                last = now << GATE_SHIFT;
                waiting.first.fill(NONE);
                break;
            }
            while waiting.first[at] != NONE {
                let (gate, base, next) = waiting.entries[waiting.first[at] as usize];
                waiting.first[at] = next;
                waiting.count -= 1;
                if cost[gate as usize] != base {
                    continue;
                }
                for side in gate << 1..=(gate << 1 | 1) {
                    let through = ground.gateTile[side as usize];
                    let gates = ground.gatesOf(through);
                    let row = &ground.between(shape, through)[ground.gateSlot[side as usize] as usize * gates.len()..][..gates.len()];
                    for (&from, &way) in gates.iter().zip(row) {
                        if way == FAR {
                            continue;
                        }
                        let all = base + way as i32 + STEP_STRAIGHT + wait(from);
                        if all < cost[from as usize] {
                            cost[from as usize] = all;
                            to[from as usize] = (gate + 1) << 1 | sideOf(from, through);
                            waiting.push(from, all)
                        }
                    }
                }
            }
            now += 1
        }
        GateWays { cost, to, last, askedIn: AtomicU32::new(0) }
    })
}
