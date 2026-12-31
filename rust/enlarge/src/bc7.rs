//! Packs points into blocks of BC7, 16 bytes for 4 by 4 of them. Of its eight modes only the sixth is written: one line through the colours with 16 steps, and see-through as a fourth part beside the colours. A picture that
//! was made larger is smooth within four points, so this line comes near all of them.

use crate::line::{Four, Points};

const STEPS: [i32; 16] = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];

/// The end of a line as the block has it: seven bits for each part, and a last one for all four
fn round_end(end: &Four, is_opaque: bool) -> (([u8; 4], u8), Four) {
    let with = |last: u8| {
        let parts = end.map(|part| ((part - last as f32) * 0.5 + 0.5).clamp(0.0, 127.0) as u8);
        let there = parts.map(|part| (2 * part + last) as f32);
        let off = (0..4).fold(0.0, |sum, c| sum + (end[c] - there[c]) * (end[c] - there[c]));
        (off, ((parts, last), there))
    };
    let (one, zero) = (with(1), with(0));
    // What nobody can see through stays so.
    if is_opaque || one.0 <= zero.0 { one.1 } else { zero.1 }
}

pub fn pack(points: &[[u8; 4]; 16]) -> [u8; 16] {
    let from = Points::new(points);
    let (mut ends, mut steps) = from.fit(15, |end| round_end(end, from.is_opaque));
    // The first step has no room for its highest bit.
    if steps[0] >= 8 {
        ends.swap(0, 1);
        steps = steps.map(|step| 15 - step);
    }
    let (mut block, mut at) = (1u128 << 6, 7);
    let mut put = |value: u8, bits: u32| {
        block |= (value as u128) << at;
        at += bits;
    };
    for c in 0..4 {
        put(ends[0].0[c], 7);
        put(ends[1].0[c], 7);
    }
    put(ends[0].1, 1);
    put(ends[1].1, 1);
    for (i, &step) in steps.iter().enumerate() {
        put(step, if i == 0 { 3 } else { 4 });
    }
    block.to_le_bytes()
}

/// What a card makes of a block that `pack` has written, for whoever wants to know how near it is.
pub fn unpack(block: &[u8; 16]) -> [[u8; 4]; 16] {
    let block = u128::from_le_bytes(*block);
    let part = |at: usize| (block >> at & 127) as i32;
    let end = |which: usize| -> [i32; 4] { std::array::from_fn(|c| 2 * part(7 + 14 * c + 7 * which) + (block >> (63 + which) & 1) as i32) };
    let (a, b) = (end(0), end(1));
    std::array::from_fn(|i| {
        let step = STEPS[if i == 0 { block >> 65 & 7 } else { block >> (64 + 4 * i) & 15 } as usize];
        std::array::from_fn(|c| ((a[c] * (64 - step) + b[c] * step + 32) >> 6) as u8)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_block_there_and_back() {
        let smooth: [[u8; 4]; 16] = std::array::from_fn(|i| [40 + 9 * i as u8, 200 - 5 * i as u8, 90 + 2 * i as u8, 255]);
        let holes: [[u8; 4]; 16] = std::array::from_fn(|i| [90, 120, 60, if i % 4 < 2 { 0 } else { 255 }]);
        for points in [smooth, holes, [[13, 77, 200, 255]; 16], [[0; 4]; 16]] {
            let back = unpack(&pack(&points));
            for (a, b) in points.iter().flatten().zip(back.iter().flatten()) {
                assert!(a.abs_diff(*b) <= 2, "{points:?} {back:?}");
            }
        }
    }
}
