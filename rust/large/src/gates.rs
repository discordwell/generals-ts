//! Searches from gate to gate, and what is remembered of them.

use crate::ground::{Ground, STEP_DIAGONAL, STEP_STRAIGHT, Shape, note};
use crate::paged::Paged;
use crate::tile::FAR;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::{Arc, PoisonError, RwLock};

/// What it costs where no way leads
pub const ENDLESS: i32 = 0x7fffffff;
/// One search over the gates serves all goals in a square of 1 << 3 cells, or for the places of a group of 1 << 4.
pub const GOAL_SHIFT: u8 = 3;
pub const GROUP_SHIFT: u8 = 4;
/// So many costs of gates are kept in all searches of a ground together: some hundred ways across a map of 1,900 cells, or a dozen searches that went everywhere.
const KEPT: usize = 1000000;
const NEAREST_KEPT: usize = 4096;
/// Of a goal to which ways lead from more sides than these all ways are worked out.
const SIDES: usize = 6;

/// What the way from each gate to a goal costs, and where it leads: as far as a search has come that looks for the way from one tile, and nearly nowhere else. What is final in it is a function of the ground alone, and of equal ways it is the one
/// that leads to the gate with the lower number. So it makes no difference from where somebody else has asked before.
pub struct GateWays {
    /// What it costs, and the next gate + 1, or 0 where the goal lies in the tile; << 1, and the side of the gate itself on which the way goes on
    reached: Paged<(i32, u32)>,
    /// The tile from which it was asked. None: all
    only: Option<Rect>,
    /// What is together with the way to `only` less than this is final.
    last: i32,
    /// The one by which one leaves the tile of the goal: between it and those of its part ways lead.
    first: u32,
    askedIn: AtomicU32,
}
impl GateWays {
    #[inline(always)]
    pub fn cost(&self, gate: u32) -> i32 {
        self.reached.get(gate).0
    }
    pub fn next(&self, gate: u32) -> Option<u32> {
        (self.reached.get(gate).1 >> 1).checked_sub(1)
    }
    /// The side on which the way goes on
    pub fn side(&self, gate: u32) -> u32 {
        self.reached.get(gate).1 & 1
    }
    /// At least so much more the way costs that goes from `only` by this gate.
    #[inline(always)]
    fn rest(&self, ground: &Ground, gate: u32) -> i32 {
        self.only.map_or(0, |only| only.apart(ground.gateAt[gate as usize]))
    }
    fn isFinal(&self, ground: &Ground, tile: u32) -> bool {
        self.last == ENDLESS
            || ground.gatesOf(tile).iter().all(|gate| {
                let cost = self.cost(*gate);
                if cost == ENDLESS { ground.partOfGate(*gate) != ground.partOfGate(self.first) } else { cost + self.rest(ground, *gate) < self.last }
            })
    }
}

/// The places of the cells of a tile on the map, in halves of a cell: the first and the last
#[derive(Clone, Copy)]
pub struct Rect(pub [i32; 2], pub [i32; 2]);
impl Rect {
    /// What the way from it to a place costs at least
    #[inline(always)]
    fn apart(&self, at: [u16; 2]) -> i32 {
        let away = |i: usize| (self.0[i] - at[i] as i32).max(at[i] as i32 - self.1[i]).max(0);
        let (dx, dy) = (away(0), away(1));
        STEP_STRAIGHT / 2 * dx.max(dy) + (STEP_DIAGONAL - STEP_STRAIGHT) / 2 * dx.min(dy)
    }
}

/// What is remembered of a ground until it changes. Everything in it is a function of the ground, so it makes no difference who has asked first, on which thread, and what has been forgotten.
#[derive(Default)]
pub struct Memory {
    ways: RwLock<BTreeMap<u64, Vec<Arc<GateWays>>>>,
    nearest: RwLock<BTreeMap<(u32, u32), Option<u32>>>,
}
impl Memory {
    /// At least from the tile `from` on. `waits`: where gates are dearer for an order, and then this is the memory of that order.
    pub fn ways(&self, ground: &Ground, shape: &Shape, key: Goal, from: u32, frame: u32, waits: Option<&Paged<i32>>) -> Arc<GateWays> {
        let mut sides = 0;
        if let Some(all) = self.ways.read().unwrap_or_else(PoisonError::into_inner).get(&key.number()) {
            if let Some(old) = all.iter().find(|ways| ways.isFinal(ground, from)) {
                note(&old.askedIn, frame);
                return old.clone();
            }
            sides = all.len()
        }
        let ways = Arc::new(searchGates(ground, shape, key, if sides < SIDES { Some(from) } else { None }, waits));
        ways.askedIn.store(frame, Relaxed);
        let mut all = self.ways.write().unwrap_or_else(PoisonError::into_inner);
        let all = all.entry(key.number()).or_default();
        if ways.last == ENDLESS {
            all.clear()
        }
        all.push(ways.clone());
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
    pub fn room(&self) -> usize {
        let ways = self.ways.read().unwrap_or_else(PoisonError::into_inner);
        ways.values().flatten().map(|ways| ways.reached.room() * size_of::<(i32, u32)>()).sum()
    }
    #[cfg(test)]
    pub fn count(&self) -> usize {
        self.ways.read().unwrap().len()
    }
    /// Some tiles have changed. Of `gates`, all that they had and have now, no search that is kept knows a final cost: it has not come so far, so nothing behind them can be another for it. What it says of others is what it would say if it were
    /// made again. The goal's own tile always has gates with a final cost, unless it has none.
    pub fn keep<'a>(&mut self, ground: &Ground, tiles: &[u32], gates: impl Iterator<Item = &'a [u32]>) {
        let gates: Vec<u32> = gates.flatten().copied().collect();
        self.nearest.get_mut().unwrap_or_else(PoisonError::into_inner).clear();
        self.ways.get_mut().unwrap_or_else(PoisonError::into_inner).retain(|key, all| {
            let goal = (*key >> 24) as u32;
            let isFar = |ways: &GateWays, gate: u32| ways.cost(gate) == ENDLESS || ways.cost(gate) + ways.rest(ground, gate) >= ways.last;
            all.retain(|ways| ways.last != ENDLESS && gates.iter().all(|gate| isFar(ways, *gate)));
            !all.is_empty() && tiles.binary_search(&goal).is_err()
        })
    }
    /// Those go first for which nobody has asked for the longest time.
    pub fn forget(&mut self) {
        let nearest = self.nearest.get_mut().unwrap_or_else(PoisonError::into_inner);
        if nearest.len() >= NEAREST_KEPT {
            nearest.clear()
        }
        let ways = self.ways.get_mut().unwrap_or_else(PoisonError::into_inner);
        let room = |all: &Vec<Arc<GateWays>>| all.iter().map(|ways| ways.reached.room()).sum::<usize>();
        let mut sum: usize = ways.values().map(room).sum();
        if sum > KEPT {
            let lastAsked = |all: &Vec<Arc<GateWays>>| all.iter().map(|ways| ways.askedIn.load(Relaxed)).max().unwrap_or(0);
            let mut all: Vec<(u32, u64, usize)> = ways.iter().map(|(key, all)| (lastAsked(all), *key, room(all))).collect();
            all.sort_unstable();
            for (_, key, room) in all {
                if sum <= KEPT * 3 / 4 {
                    break;
                }
                ways.remove(&key);
                sum -= room
            }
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
const GATE_RING: usize = 8192;
const NONE: u32 = u32::MAX;
struct Waiting {
    first: Box<[u32; GATE_RING]>,
    /// The gate, its cost, and the next one in its list
    entries: Vec<(u32, i32, u32)>,
    count: usize,
}
impl Waiting {
    /// `least`: what the way by it costs at least, all in all
    fn push(&mut self, gate: u32, all: i32, least: i32) {
        let list = &mut self.first[(least >> GATE_SHIFT) as usize % GATE_RING];
        self.entries.push((gate, all, std::mem::replace(list, self.entries.len() as u32)));
        self.count += 1
    }
}
thread_local! {
    static WAITING: std::cell::RefCell<Waiting> = std::cell::RefCell::new(Waiting { first: Box::new([NONE; GATE_RING]), entries: Vec::new(), count: 0 });
}

/// The ways of the gates to the goal. With `only` it looks toward this tile first, and ends when those of its gates are known.
fn searchGates(ground: &Ground, shape: &Shape, goal: Goal, only: Option<u32>, waits: Option<&Paged<i32>>) -> GateWays {
    WAITING.with_borrow_mut(|waiting| {
        waiting.entries.clear();
        waiting.count = 0;
        let first = ground.gatesOf(goal.tile)[goal.slot as usize];
        let reached = Paged::new(ground.gateCount, (ENDLESS, 0));
        let mut found = GateWays { reached, only: only.map(|tile| shape.rectOf(tile)), last: 0, first, askedIn: AtomicU32::new(0) };
        let wait = |gate: u32| waits.map_or(0, |waits| waits.get(gate));
        let sideOf = |gate: u32, tile: u32| (ground.gateTile[(gate << 1) as usize] != tile) as u32;
        let ways = ground.ways(shape, goal.tile);
        let mut now = i32::MAX;
        for (slot, &gate) in ground.gatesOf(goal.tile).iter().enumerate() {
            let first = ways.cost[slot << 8 | goal.middle as usize];
            if first != FAR {
                let all = first as i32 + wait(gate);
                let least = all + found.rest(ground, gate);
                found.reached.set(gate, (all, sideOf(gate, goal.tile)));
                waiting.push(gate, all, least);
                now = now.min(least >> GATE_SHIFT)
            }
        }
        while waiting.count > 0 {
            let at = now as usize % GATE_RING;
            if waiting.first[at] == NONE {
                now += 1;
                continue;
            }
            found.last = now << GATE_SHIFT;
            if only.is_some_and(|only| found.isFinal(ground, only)) {
                waiting.first.fill(NONE);
                return found;
            }
            while waiting.first[at] != NONE {
                let (gate, base, next) = waiting.entries[waiting.first[at] as usize];
                waiting.first[at] = next;
                waiting.count -= 1;
                if found.cost(gate) != base {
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
                        let to = (gate + 1) << 1 | sideOf(from, through);
                        let old = found.reached.get(from);
                        if (all, to) < old {
                            found.reached.set(from, (all, to));
                            if all < old.0 {
                                waiting.push(from, all, all + found.rest(ground, from))
                            }
                        }
                    }
                }
            }
            now += 1
        }
        found.last = ENDLESS;
        found
    })
}
