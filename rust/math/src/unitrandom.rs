//! Random numbers for the fast order: each unit has a stream of its own, made of the seed of the game, the unit, the frame and a count. So nobody waits for the number of the one before him,
//! nobody's numbers change when another one draws more, and it makes no difference which thread asks.
//!
//! The numbers are mixed as Mark Jarzynski and Marc Olano describe it (Hash Functions for GPU Rendering, 2020), with one step more at the end for the lowest bits, which `% delta` takes.

use crate::four::{F32x4, I32x4};
use crate::randomvalue::{RandomStream, theMultFactor};
use std::num::Wrapping;
use std::ops::{Add, BitXor, Mul};

#[inline(always)]
fn mixed<T>(given: [T; 4], number: impl Fn(u32) -> T, high: impl Fn(T) -> T) -> T
where
    T: Copy + Add<Output = T> + Mul<Output = T> + BitXor<Output = T>,
{
    let round = |[x, y, z, w]: [T; 4]| {
        let x = x + y * w;
        let y = y + z * x;
        let z = z + x * y;
        [x, y, z, w + y * z]
    };
    let fold = |v: T| v ^ high(v);
    let first = round(given.map(|v| v * number(1664525) + number(1013904223)));
    fold(round(first.map(fold))[3])
}

/** Number `count` of a unit in a frame, any of the 2 to the power of 32. */
#[inline]
pub fn unitRandomValue(seed: u32, unit: u32, frame: u32, count: u32) -> u32 {
    mixed([unit, frame, count, seed].map(Wrapping), Wrapping, |v| v >> 16).0
}

/** The same for four units. */
#[inline]
pub fn unitRandomValue4(seed: u32, unit: I32x4, frame: u32, count: u32) -> I32x4 {
    let number = |k: u32| I32x4::splat(k as i32);
    mixed([unit, number(frame), number(count), number(seed)], number, |v| v.unsigned_shr::<16>())
}

/** `real` of the RandomStream for four units: from `lo` to `hi`, and `hi` where there is no distance between them. */
#[inline]
pub fn unitRandomReal4(seed: u32, unit: I32x4, frame: u32, count: u32, lo: F32x4, hi: F32x4) -> F32x4 {
    let delta = hi - lo;
    let value = unitRandomValue4(seed, unit, frame, count).unsigned_to_float() * F32x4::splat(theMultFactor) * delta + lo;
    delta.le(F32x4::splat(0.0)).select(hi, value)
}

/** One number out of one other, without a pattern, and never the same for two: the finish of Austin Appleby's MurmurHash3. */
#[inline]
pub fn mix(h: u32) -> u32 {
    let h = (h ^ h >> 16).wrapping_mul(0x85ebca6b);
    let h = (h ^ h >> 13).wrapping_mul(0xc2b2ae35);
    h ^ h >> 16
}
/** The same for four. */
#[inline]
pub fn mix4(h: I32x4) -> I32x4 {
    let h = (h ^ h.unsigned_shr::<16>()) * I32x4::splat(0x85ebca6b_u32 as i32);
    let h = (h ^ h.unsigned_shr::<13>()) * I32x4::splat(0xc2b2ae35_u32 as i32);
    h ^ h.unsigned_shr::<16>()
}

/**
 * Who comes first, drawn by lot anew in each batch of a frame: ascending by `mix(lots(seed, frame, batch) ^ number)`. No two numbers draw the same lot.
 * So nobody shoots first because he was built first.
 */
#[inline]
pub fn lots(seed: u32, frame: u32, batch: u32) -> u32 {
    mix(mix(seed ^ 0x9e3779b9) ^ frame.wrapping_mul(8).wrapping_add(batch))
}

/**
 * The stream of a unit in one batch of a frame. A unit that thinks, moves and shoots in one frame does it in three batches, and each has its own numbers: `batch` tells them apart.
 * Nothing of it has to be kept or saved: the next frame begins anew.
 */
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct UnitRandom {
    seed: u32,
    unit: u32,
    frame: u32,
    count: u32,
}

impl UnitRandom {
    /** `unit` is the ObjectID, and never the place in an array: that changes when somebody else dies. */
    #[inline]
    pub fn new(seed: u32, unit: u32, frame: u32, batch: u16) -> UnitRandom {
        UnitRandom { seed, unit, frame, count: (batch as u32) << 16 }
    }
}

impl RandomStream for UnitRandom {
    #[inline]
    fn randomValue(&mut self) -> u32 {
        let value = unitRandomValue(self.seed, self.unit, self.frame, self.count);
        self.count = self.count.wrapping_add(1);
        value
    }
}
