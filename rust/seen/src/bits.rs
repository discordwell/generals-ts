//! Bits by chance: what often comes costs little. A binary range coder whose guesses learn from each bit. One function says how a letter is made up and serves both ways: a `Writer` takes the value and gives it back, a `Reader` leaves
//! it aside and gives what stands there.

use crate::letter::Spoilt;

pub type Coded<T> = Result<T, Spoilt>;

pub trait Coder {
    /// What it is given says nothing.
    const IS_READER: bool;
    /// 0 or 1. `at` is the place of its guess among the guesses.
    fn bit(&mut self, at: usize, value: bool) -> bool;
    /// `count` bits of which nobody knows anything beforehand.
    fn plain(&mut self, count: u32, value: u32) -> u32;
    fn guesses(&mut self) -> &mut [u32];
    /// Of a writer: so many bytes are certain by now.
    fn size(&self) -> usize {
        0
    }
}

/// So many places does `whole` take, and so many `signed`.
pub const NUMBER: usize = 32;

/// A whole number from 0 to 2^30: how many bits it has, then the bits behind the first, of which the uppermost is guessed.
pub fn whole<C: Coder>(c: &mut C, at: usize, value: i32) -> Coded<i32> {
    debug_assert!(C::IS_READER || (0..0x3fff_ffff).contains(&value), "{value} at {at} is no number for a letter");
    let all = value.wrapping_add(1) as u32;
    let mut bits = 0;
    while c.bit(at + bits.min(15), all >> (bits + 1) != 0) {
        bits += 1;
        if bits > 30 {
            return Err(Spoilt);
        }
    }
    if bits == 0 {
        return Ok(0);
    }
    let next = c.bit(at + 16 + bits.min(14), (all >> (bits - 1)) & 1 != 0) as u32;
    let rest = if bits > 1 { c.plain(bits as u32 - 1, all & ((1 << (bits - 1)) - 1)) } else { 0 };
    Ok((((2 | next) << (bits - 1)) | rest).wrapping_sub(1) as i32)
}
pub fn signed<C: Coder>(c: &mut C, at: usize, value: i32) -> Coded<i32> {
    let size = whole(c, at, value.wrapping_abs())?;
    Ok(if size != 0 && c.bit(at + 31, value < 0) { -size } else { size })
}
/// Any whole number of 32 bits, of which most are small. It takes `WIDE` places.
pub const WIDE: usize = NUMBER + 1;
pub fn wide<C: Coder>(c: &mut C, at: usize, value: i32) -> Coded<i32> {
    let isBig = c.bit(at + NUMBER, value.unsigned_abs() > 0xfffff);
    if isBig { Ok(c.plain(32, value as u32) as i32) } else { signed(c, at, value) }
}
/// One of 2^bits things of which some come often. It takes 2^bits places.
pub fn oneOf<C: Coder>(c: &mut C, at: usize, bits: u32, value: u32) -> u32 {
    let mut node = 1;
    for i in (0..bits).rev() {
        node = node << 1 | c.bit(at + node as usize, (value >> i) & 1 != 0) as u32
    }
    node - (1 << bits)
}

const EVEN: u32 = 1024;
/// Behind the guesses whoever says a letter keeps what has come last, so they have room for whole numbers.
pub type Guesses = Box<[u32]>;
pub fn freshGuesses(count: usize) -> Guesses {
    vec![EVEN; count].into_boxed_slice()
}

pub struct Writer {
    guesses: Guesses,
    bytes: Vec<u8>,
    low: u64,
    range: u32,
    held: u8,
    waiting: usize,
}

impl Writer {
    /// `bytes` is room that somebody has left over.
    pub fn new(guesses: Guesses, mut bytes: Vec<u8>) -> Writer {
        bytes.clear();
        Writer { guesses, bytes, low: 0, range: u32::MAX, held: 0, waiting: 1 }
    }
    /// The bytes, of which the first is none of them, and the guesses as they are now
    pub fn end(mut self) -> (Vec<u8>, Guesses) {
        (0..5).for_each(|_| self.shift());
        // The first byte is always 0, and a reader takes what is missing at the end for 0.
        let end = self.bytes.iter().rposition(|byte| *byte != 0).map_or(1, |last| last + 1);
        self.bytes.truncate(end.max(1));
        (self.bytes, self.guesses)
    }
    #[inline]
    fn grow(&mut self) {
        while self.range < 0x100_0000 {
            self.range <<= 8;
            self.shift()
        }
    }
    fn shift(&mut self) {
        if self.low < 0xff00_0000 || self.low > 0xffff_ffff {
            let carry = (self.low >> 32) as u8;
            let mut byte = self.held;
            while self.waiting > 0 {
                self.bytes.push(byte.wrapping_add(carry));
                byte = 0xff;
                self.waiting -= 1
            }
            self.held = (self.low >> 24) as u8
        }
        self.waiting += 1;
        self.low = (self.low & 0xff_ffff) << 8
    }
}
impl Coder for Writer {
    const IS_READER: bool = false;
    #[inline]
    fn bit(&mut self, at: usize, value: bool) -> bool {
        let guess = self.guesses[at];
        let bound = (self.range >> 11) * guess;
        if !value {
            self.range = bound;
            self.guesses[at] = guess + ((2048 - guess) >> 5)
        } else {
            self.low += bound as u64;
            self.range -= bound;
            self.guesses[at] = guess - (guess >> 5)
        }
        self.grow();
        value
    }
    fn plain(&mut self, count: u32, value: u32) -> u32 {
        for i in (0..count).rev() {
            self.range >>= 1;
            if value >> i & 1 != 0 {
                self.low += self.range as u64
            }
            self.grow()
        }
        value
    }
    fn guesses(&mut self) -> &mut [u32] {
        &mut self.guesses
    }
    fn size(&self) -> usize {
        self.bytes.len() + self.waiting + 4
    }
}

pub struct Reader<'a> {
    guesses: Guesses,
    bytes: std::slice::Iter<'a, u8>,
    range: u32,
    code: u32,
}
impl<'a> Reader<'a> {
    pub fn new(guesses: Guesses, bytes: &'a [u8]) -> Reader<'a> {
        let mut it = Reader { guesses, bytes: bytes.iter(), range: u32::MAX, code: 0 };
        for _ in 0..4 {
            it.code = it.code << 8 | it.next()
        }
        it
    }
    pub fn end(self) -> Guesses {
        self.guesses
    }
    fn next(&mut self) -> u32 {
        self.bytes.next().copied().unwrap_or(0) as u32
    }
    #[inline]
    fn grow(&mut self) {
        while self.range < 0x100_0000 {
            self.range <<= 8;
            self.code = self.code << 8 | self.next()
        }
    }
}
impl Coder for Reader<'_> {
    const IS_READER: bool = true;
    #[inline]
    fn bit(&mut self, at: usize, _: bool) -> bool {
        let guess = self.guesses[at];
        let bound = (self.range >> 11) * guess;
        let value = self.code >= bound;
        if !value {
            self.range = bound;
            self.guesses[at] = guess + ((2048 - guess) >> 5)
        } else {
            self.code -= bound;
            self.range -= bound;
            self.guesses[at] = guess - (guess >> 5)
        }
        self.grow();
        value
    }
    fn plain(&mut self, count: u32, _: u32) -> u32 {
        let mut value = 0;
        for _ in 0..count {
            self.range >>= 1;
            let bit = self.code >= self.range;
            if bit {
                self.code -= self.range
            }
            value = value << 1 | bit as u32;
            self.grow()
        }
        value
    }
    fn guesses(&mut self) -> &mut [u32] {
        &mut self.guesses
    }
}
