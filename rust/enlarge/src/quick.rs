//! A layer that works each output out of 3 by 3 points, with a quarter of the products (Winograd; Lavin and Gray, 2015), as rust/nets/src/quick.rs: 4 by 4 points at a time come out of the 6 by 6 around them. These are
//! turned into 36 others, each of which needs only weights of its own, and the results are turned back. What comes out differs from the plain way in the last digits.

use crate::lane::{self, WIDTH};
use crate::net::{OUTPUTS, Sheet, sums_of};

type Numbers = [f32; WIDTH];

#[inline(always)]
fn sum(a: Numbers, by: f32, b: Numbers) -> Numbers {
    lane::store(lane::add_product(lane::load(&a), lane::all(by), lane::load(&b)))
}
/// Six points in a row, or in a column, into six others
#[inline(always)]
fn there([a, b, c, d, e, f]: [Numbers; 6]) -> [Numbers; 6] {
    let (even, odd) = (sum(e, -4.0, c), sum(d, -4.0, b));
    let (near, far) = (sum(e, -1.0, c), sum(d, -1.0, b));
    [sum(sum(e, 4.0, a), -5.0, c), sum(even, 1.0, odd), sum(even, -1.0, odd), sum(near, 2.0, far), sum(near, -2.0, far), sum(sum(f, 4.0, b), -5.0, d)]
}
/// and back into four
#[inline(always)]
fn back([a, b, c, d, e, f]: [Numbers; 6]) -> [Numbers; 4] {
    let (one, two, three, four) = (sum(b, 1.0, c), sum(b, -1.0, c), sum(d, 1.0, e), sum(d, -1.0, e));
    [sum(sum(a, 1.0, one), 1.0, three), sum(two, 2.0, four), sum(one, 4.0, three), sum(sum(two, 8.0, four), 1.0, f)]
}
const WEIGHTS: [[f32; 3]; 6] = [
    [0.25, 0.0, 0.0],
    [-1.0 / 6.0, -1.0 / 6.0, -1.0 / 6.0],
    [-1.0 / 6.0, 1.0 / 6.0, -1.0 / 6.0],
    [1.0 / 24.0, 1.0 / 12.0, 1.0 / 6.0],
    [1.0 / 24.0, -1.0 / 12.0, 1.0 / 6.0],
    [0.0, 0.0, 1.0],
];

/// So many squares of 4 by 4 points at once: what they need stays in the cache.
const SQUARES: usize = 16;

pub struct Quick {
    inputs: usize,
    outputs: usize,
    /// For each of the 36, for OUTPUTS that lie together, for each input
    weights: Vec<[f32; OUTPUTS]>,
}

impl Quick {
    /// The weights in PyTorch's order: outputs, inputs, rows, columns
    pub fn new(weights: &[f32], inputs: usize, outputs: usize) -> Quick {
        let blocks = outputs.div_ceil(OUTPUTS);
        let mut turned = vec![[0.0; OUTPUTS]; 36 * blocks * inputs];
        for (at, own) in weights.as_chunks::<9>().0.iter().enumerate() {
            let (o, i) = (at / inputs, at % inputs);
            for k in 0..36 {
                let [down, across] = [WEIGHTS[k / 6], WEIGHTS[k % 6]];
                turned[(k * blocks + o / OUTPUTS) * inputs + i][o % OUTPUTS] = (0..9).map(|p| own[p] * down[p / 3] * across[p % 3]).sum();
            }
        }
        Quick { inputs, outputs, weights: turned }
    }

    /// Four rows from `top` on. `to` has them with their rims, and `more` what is added to each output.
    pub fn four_rows(&self, from: &Sheet, top: usize, more: &[[f32; OUTPUTS]], to: &mut [f32]) {
        let (inputs, outputs) = (self.inputs, self.outputs);
        let (deep, wide, pitch) = (inputs.next_multiple_of(WIDTH), more.len() * OUTPUTS, to.len() / 4);
        let mut turned = vec![0.0; 36 * SQUARES * deep];
        let mut made = vec![0.0; 36 * SQUARES * wide];
        let squares = from.width / 4;
        for start in (0..squares).step_by(SQUARES) {
            let count = (squares - start).min(SQUARES);
            for square in 0..count {
                let rows: [&[f32]; 6] = std::array::from_fn(|y| from.row_with_rim(top + y, 4 * (start + square), 6));
                for first in (0..inputs).step_by(WIDTH) {
                    let near = |x: usize, y: usize| {
                        let point = &rows[y][x * inputs + first..(x + 1) * inputs];
                        point.first_chunk().copied().unwrap_or_else(|| std::array::from_fn(|i| point.get(i).copied().unwrap_or(0.0)))
                    };
                    let across: [[Numbers; 6]; 6] = std::array::from_fn(|y| there(std::array::from_fn(|x| near(x, y))));
                    for x in 0..6 {
                        for (y, numbers) in there(std::array::from_fn(|y| across[y][x])).iter().enumerate() {
                            turned[((6 * y + x) * SQUARES + square) * deep + first..][..WIDTH].copy_from_slice(numbers);
                        }
                    }
                }
            }
            for k in 0..36 {
                let (turned, made) = (&turned[k * SQUARES * deep..], &mut made[k * SQUARES * wide..]);
                for block in 0..more.len() {
                    let weights = &self.weights[(k * more.len() + block) * inputs..][..inputs];
                    let mut square = 0;
                    while square + 4 <= count {
                        let points: [&[f32]; 4] = std::array::from_fn(|n| &turned[(square + n) * deep..][..inputs]);
                        for (n, sums) in sums_of(&[0.0; OUTPUTS], [(weights, points)]).iter().enumerate() {
                            made[(square + n) * wide + block * OUTPUTS..][..OUTPUTS].copy_from_slice(sums);
                        }
                        square += 4;
                    }
                    for square in square..count {
                        let [sums] = sums_of(&[0.0; OUTPUTS], [(weights, [&turned[square * deep..][..inputs]])]);
                        made[square * wide + block * OUTPUTS..][..OUTPUTS].copy_from_slice(&sums);
                    }
                }
            }
            for square in 0..count {
                for (first, more) in (0..outputs).step_by(WIDTH).zip(more.as_flattened().as_chunks::<WIDTH>().0) {
                    let own = |k: usize| *made[(k * SQUARES + square) * wide + first..].first_chunk::<WIDTH>().unwrap();
                    let across: [[Numbers; 4]; 6] = std::array::from_fn(|y| back(std::array::from_fn(|x| own(6 * y + x))));
                    let some = WIDTH.min(outputs - first);
                    for x in 0..4 {
                        let points = back(std::array::from_fn(|y| across[y][x]));
                        for (row, numbers) in to.chunks_exact_mut(pitch).zip(points) {
                            row[(4 * (start + square) + x + 1) * outputs + first..][..some].copy_from_slice(&sum(numbers, 1.0, *more)[..some]);
                        }
                    }
                }
            }
        }
    }
}
