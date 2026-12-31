//! Packs points into blocks of ASTC, 16 bytes for 4 by 4 of them, for the cards of phones and tablets. One way of its many is written: one line through the colours, whose ends have 192 steps for each part, with 16 steps along it
//! for what nobody can see through, and 8 where there is a fourth part.

use std::sync::LazyLock;

use crate::line::{Four, Points};

/// How the ends are written: six bits for each part, and three parts of what is left, five of them together in eight bits.
struct Ends {
    /// The nearest of the 192 for each of the 256 numbers
    of: [u8; 256],
    /// What a card reads
    number: [u8; 192],
    /// Eight bits for five numbers from 0 to 2
    five: [u8; 243],
}

static ENDS: LazyLock<Ends> = LazyLock::new(|| {
    let number: [u8; 192] = std::array::from_fn(|code| {
        let (bits, third) = (code & 63, code >> 6);
        let all = if bits & 1 == 1 { 0x1ff } else { 0 };
        let high = bits >> 1;
        let wide = (third * 5 + (high << 4 | high >> 4)) ^ all;
        (all & 0x80 | wide >> 2) as u8
    });
    let mut five = [0; 243];
    for (code, [t0, t1, t2, t3, t4]) in (0..=255u8).map(|code| (code, thirds(code as usize))).rev() {
        five[t0 + 3 * (t1 + 3 * (t2 + 3 * (t3 + 3 * t4)))] = code;
    }
    let of = std::array::from_fn(|wanted| (0..192u8).min_by_key(|&code| number[code as usize].abs_diff(wanted as u8)).unwrap());
    Ends { of, number, five }
});

/// What a card reads in the eight bits
fn thirds(code: usize) -> [usize; 5] {
    let bit = |at: usize| code >> at & 1;
    let (rest, t3, t4) = if code >> 2 & 7 == 7 {
        (code >> 5 << 2 | code & 3, 2, 2)
    } else if code >> 5 & 3 == 3 {
        (code & 31, bit(7), 2)
    } else {
        (code & 31, code >> 5 & 3, bit(7))
    };
    let bit = |at: usize| rest >> at & 1;
    if rest & 3 == 3 {
        [bit(3) << 1 | bit(2) & (bit(3) ^ 1), bit(4), 2, t3, t4]
    } else if rest >> 2 & 3 == 3 {
        [rest & 3, 2, 2, t3, t4]
    } else {
        [bit(1) << 1 | bit(0) & (bit(1) ^ 1), rest >> 2 & 3, bit(4), t3, t4]
    }
}

pub fn pack(points: &[[u8; 4]; 16]) -> [u8; 16] {
    let from = Points::new(points);
    let Ends { of, number, five } = &*ENDS;
    let last = if from.is_opaque { 15 } else { 7 };
    let (mut ends, mut steps) = from.fit(last, |end: &Four| {
        let codes = end.map(|part| of[(part.clamp(0.0, 255.0) + 0.5) as usize]);
        (codes, codes.map(|code| number[code as usize] as f32))
    });
    // With a brighter first end the card would take the ends for something else.
    let bright = |end: &[u8; 4]| end[..3].iter().map(|&code| number[code as usize] as u32).sum::<u32>();
    if bright(&ends[1]) < bright(&ends[0]) {
        ends.swap(0, 1);
        steps = steps.map(|step| last - step);
    }
    let parts = if from.is_opaque { 3 } else { 4 };
    // Four by four steps on one line, of 4 bits or of 3; one line in the block; its ends as three parts each, or as four
    let head = if from.is_opaque { 0x242 | 8 << 13 } else { 0x053 | 12 << 13 };
    let (mut block, mut at) = (head as u128, 17);
    let mut put = |value: usize, bits: usize| {
        block |= (value as u128) << at;
        at += bits;
    };
    let codes: [usize; 8] = std::array::from_fn(|i| ends[i & 1][i >> 1] as usize);
    for codes in codes[..2 * parts].chunks(5) {
        let together = five[codes.iter().rev().fold(0, |sum, code| 3 * sum + (code >> 6))] as usize;
        for (&code, (from, bits)) in codes.iter().zip([(0, 2), (2, 2), (4, 1), (5, 2), (7, 1)]) {
            put(code & 63, 6);
            put(together >> from & ((1 << bits) - 1), bits);
        }
    }
    // The steps begin at the other end of the block, backwards.
    let bits = if from.is_opaque { 4 } else { 3 };
    for (i, &step) in steps.iter().enumerate() {
        block |= ((step as u128) << (128 - bits)).reverse_bits() << (128 - bits * (i + 1));
    }
    block.to_le_bytes()
}
