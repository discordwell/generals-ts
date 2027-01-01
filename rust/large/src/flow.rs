//! How many units of one order are on their way through each gate of a ground. Who asks later takes another way when the shortest one is full.

use crate::gates::Memory;
use crate::ground::{Ground, Kind};
use crate::paged::Paged;
use fields::fields;
use std::collections::BTreeMap;
use std::sync::OnceLock;

/// Each unit that goes through a gate before another one holds that one up by so much, on a gate one cell wide.
const DELAY: f64 = 45.0;
/// So many frames of 30 a second pass until the next one is through.
const THROUGH: f64 = 120.0;
/// Longer than this no wait counts: more than the ring of `gates.rs` holds.
const LONGEST: i32 = 20000;

fields! {
    /// For one kind of mover, since each has gates of its own
    #[derive(Clone)]
    pub struct Load, state {
        kind: Kind, state;
        /// The version of the ground whose gates these are
        version: u32, state;
        began: u32, state;
        /// By gate, of those through which somebody goes
        loads: BTreeMap<u32, u32>, state;
    }
}
fields! {
    /// What one order counts
    #[derive(Clone)]
    pub struct Flow, state {
        number: u32, state;
        loads: Vec<Load>, state;
    }
}
impl Flow {
    pub fn of(&self, ground: &Ground) -> Option<&Load> {
        self.loads.iter().find(|load| load.kind == ground.kind && load.version == ground.version)
    }
    /// One more goes through these gates.
    pub fn add(&mut self, ground: &Ground, gates: &[u32], frame: u32) {
        let kind = ground.kind;
        if self.of(ground).is_none() {
            self.loads.retain(|load| load.kind != kind);
            self.loads.push(Load { kind, version: ground.version, began: frame, loads: BTreeMap::new() })
        }
        if let Some(load) = self.loads.iter_mut().find(|load| load.kind == kind) {
            gates.iter().for_each(|gate| *load.loads.entry(*gate).or_insert(0) += 1)
        }
    }
}

/// What the gates cost more for an order, and the ways that come of it. A function of its `Load` and of the frame.
pub struct Waits {
    pub waits: Paged<i32>,
    pub memory: Memory,
}
impl Waits {
    /// `seconds`: frames of 30 a second since its first unit
    fn of(ground: &Ground, load: Option<&Load>, frames: f64) -> Waits {
        let mut waits = Paged::new(ground.gateCount, 0);
        for (gate, count) in load.iter().flat_map(|load| &load.loads) {
            let width = ground.gateWidth[*gate as usize] as f64;
            let left = *count as f64 - frames * width / THROUGH;
            if left > 0.0 {
                waits.set(*gate, crate::trace::round(left * DELAY / width).min(LONGEST))
            }
        }
        Waits { waits, memory: Memory::default() }
    }
}

/// The waits of a flow on the grounds on which somebody asks for them. They are forgotten when the frame or the flow is another one.
#[derive(Default)]
pub struct AllWaits(Vec<OnceLock<Waits>>);
impl AllWaits {
    pub fn new(grounds: usize) -> AllWaits {
        AllWaits((0..grounds).map(|_| OnceLock::new()).collect())
    }
    /// `at`: the place of the ground among all
    pub fn of(&self, at: usize, ground: &Ground, flow: &Flow, frame: u32, steps: u32) -> &Waits {
        self.0[at].get_or_init(|| {
            let load = flow.of(ground);
            Waits::of(ground, load, load.map_or(0.0, |load| (frame - load.began) as f64 * 30.0 / steps as f64))
        })
    }
}
