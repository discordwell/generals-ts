//! The random inputs and the checksum, the same as in tools/original/numbers.c, wwmath.cpp and random.cpp.
use std::panic::Location;

/** Which NaN comes out is not compared. The originals' programs write this one. */
pub const NAN: u32 = 0x7fc00000;

pub struct Judge {
    pub state: u32,
    pub kind: u32,
    pub hash: u32,
    /** Each word with the line of the test that gave it, when a block is looked at closely. */
    pub log: Option<Vec<(u32, u32)>>,
}

impl Judge {
    /** Every block begins with its own numbers. */
    pub fn new(block: u32) -> Judge {
        let state = 0x9e3779b9 ^ block.wrapping_mul(2654435761);
        Judge { state: if state == 0 { 1 } else { state }, kind: 0, hash: 2166136261, log: None }
    }

    pub fn next(&mut self) -> u32 {
        self.state ^= self.state << 13;
        self.state ^= self.state >> 17;
        self.state ^= self.state << 5;
        self.state
    }

    #[track_caller]
    #[inline(always)]
    pub fn word(&mut self, w: u32) {
        if let Some(log) = &mut self.log {
            log.push((Location::caller().line(), w));
        }
        self.hash = (self.hash ^ w).wrapping_mul(16777619);
        self.hash ^= self.hash >> 15;
    }
    #[track_caller]
    #[inline(always)]
    pub fn put(&mut self, x: f32) {
        self.word(if x == x { x.to_bits() } else { NAN });
    }
    #[track_caller]
    #[inline(always)]
    pub fn double(&mut self, d: f64) {
        let bits = if d == d { d.to_bits() } else { 0x7ff8000000000000 };
        self.word(bits as u32);
        self.word((bits >> 32) as u32);
    }
    #[track_caller]
    pub fn int(&mut self, i: i32) {
        self.word(i as u32);
    }
    #[track_caller]
    pub fn bool(&mut self, b: bool) {
        self.word(b as u32);
    }
}
