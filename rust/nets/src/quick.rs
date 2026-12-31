//! A layer that works each output out of all inputs of 3 by 3 points, with a quarter of the products (Winograd; Lavin and Gray, 2015): 4 by 4 points at a time are worked out of the 6 by 6 around them. These are turned into 36
//! others, each of which needs only its own weights, and the results are turned back. What comes out differs from the plain way in the last digits.

use crate::ops::{O, T, product, rows};

type Lane = [f32; O];

#[inline(always)]
fn sum(a: Lane, by: f32, b: Lane) -> Lane {
    std::array::from_fn(|i| a[i] + by * b[i])
}
/// Six points in a row, or in a column, into six others
#[inline(always)]
fn there([a, b, c, d, e, f]: [Lane; 6]) -> [Lane; 6] {
    let (even, odd) = (sum(e, -4.0, c), sum(d, -4.0, b));
    let (near, far) = (sum(e, -1.0, c), sum(d, -1.0, b));
    [sum(sum(e, 4.0, a), -5.0, c), sum(even, 1.0, odd), sum(even, -1.0, odd), sum(near, 2.0, far), sum(near, -2.0, far), sum(sum(f, 4.0, b), -5.0, d)]
}
/// and back into four
#[inline(always)]
fn back([a, b, c, d, e, f]: [Lane; 6]) -> [Lane; 4] {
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
const SQUARES: usize = 24;

pub struct Quick {
    inputs: usize,
    outputs: usize,
    /// For each of the 36, for O outputs that lie together, for each input
    weights: Vec<f32>,
    more: Vec<f32>,
}

impl Quick {
    /// PyTorch's order: outputs, inputs, rows, columns
    pub fn new(weights: &[f32], more: Option<&[f32]>, inputs: usize, outputs: usize) -> Quick {
        let blocks = outputs.div_ceil(O);
        let mut turned = vec![0.0; 36 * blocks * inputs * O];
        for (at, own) in weights.as_chunks::<9>().0.iter().enumerate() {
            let (o, i) = (at / inputs, at % inputs);
            for k in 0..36 {
                let [down, across] = [WEIGHTS[k / 6], WEIGHTS[k % 6]];
                turned[((k * blocks + o / O) * inputs + i) * O + o % O] = (0..9).map(|p| own[p] * down[p / 3] * across[p % 3]).sum();
            }
        }
        let mut bias = vec![0.0; blocks * O];
        if let Some(more) = more {
            bias[..outputs].copy_from_slice(more);
        }
        Quick { inputs, outputs, weights: turned, more: bias }
    }

    #[allow(clippy::needless_range_loop)] // Rows and columns of a square, not of a list
    /// From the numbers behind the first `skip` of each point, to those behind the first `at`
    pub fn run(&self, from: &T, skip: usize, to: &mut T, at: usize) {
        let (inputs, blocks) = (self.inputs, self.outputs.div_ceil(O));
        let (deep, wide) = (inputs.next_multiple_of(O), blocks * O);
        let (pitch, depth, width) = (to.w * to.d, to.d, to.w);
        rows(&mut to.v, pitch, |first, part| {
            let mut turned = vec![0.0f32; 36 * SQUARES * deep];
            let mut made = vec![0.0f32; 36 * SQUARES * wide];
            let mut near = vec![[[0.0f32; O]; 6]; 6 * deep / O];
            for (band, part) in part.chunks_mut(4 * pitch).enumerate() {
                let top = first + 4 * band;
                for start in (0..width).step_by(4 * SQUARES) {
                    let count = (width - start).div_ceil(4).min(SQUARES);
                    for square in 0..count {
                        let left = start + 4 * square;
                        for y in 0..6 {
                            for x in 0..6 {
                                // Beyond the edges there is nothing.
                                let is_inside = (1..=from.h).contains(&(top + y)) && (1..=from.w).contains(&(left + x));
                                let point = if is_inside { &from.at(left + x - 1, top + y - 1)[skip..][..inputs] } else { &[] };
                                for lane in 0..deep / O {
                                    let own = point.get(lane * O..).unwrap_or(&[]);
                                    let to = &mut near[6 * lane + y][x];
                                    if let Some(whole) = own.first_chunk::<O>() {
                                        *to = *whole;
                                    } else {
                                        *to = [0.0; O];
                                        to[..own.len()].copy_from_slice(own);
                                    }
                                }
                            }
                        }
                        for (lane, near) in near.as_chunks::<6>().0.iter().enumerate() {
                            let across = near.map(there);
                            for x in 0..6 {
                                for (y, numbers) in there(std::array::from_fn(|y| across[y][x])).iter().enumerate() {
                                    turned[((6 * y + x) * SQUARES + square) * deep + lane * O..][..O].copy_from_slice(numbers);
                                }
                            }
                        }
                    }
                    for k in 0..36 {
                        let (turned, made) = (&turned[k * SQUARES * deep..][..count * deep], &mut made[k * SQUARES * wide..][..count * wide]);
                        for block in 0..blocks {
                            let weights = &self.weights[(k * blocks + block) * inputs * O..][..inputs * O];
                            product(count, turned, deep, weights, inputs, &mut made[block * O..], wide);
                        }
                    }
                    for square in 0..count {
                        let left = start + 4 * square;
                        for (block, more) in self.more.as_chunks::<O>().0.iter().enumerate() {
                            let own = |k: usize| *made[(k * SQUARES + square) * wide + block * O..].first_chunk::<O>().unwrap();
                            let across: [[Lane; 4]; 6] = std::array::from_fn(|y| back(std::array::from_fn(|x| own(6 * y + x))));
                            let outputs = O.min(self.outputs - block * O);
                            for x in 0..4.min(width - left) {
                                let points = back(std::array::from_fn(|y| across[y][x]));
                                for (row, numbers) in part.chunks_exact_mut(pitch).zip(points) {
                                    let numbers = sum(numbers, 1.0, *more);
                                    row[(left + x) * depth + at + block * O..][..outputs].copy_from_slice(&numbers[..outputs]);
                                }
                            }
                        }
                    }
                }
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ops::{Dense, set_threads};

    #[test]
    fn it_is_the_plain_way() {
        let mut seed = 1u32;
        let mut some = |count: usize| -> Vec<f32> {
            let one = |_| {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                (seed >> 8) as f32 / 8_388_608.0 - 1.0
            };
            (0..count).map(one).collect()
        };
        for (width, height, inputs, outputs, threads) in [(37, 21, 20, 48, 1), (100, 9, 64, 70, 3), (3, 2, 5, 33, 1)] {
            let from = T { w: width, h: height, d: inputs + 3, v: some(width * height * (inputs + 3)) };
            let (weights, more) = (some(9 * inputs * outputs), some(outputs));
            let [mut plain, mut quick] = [(); 2].map(|()| T::new(width, height, outputs + 5));
            set_threads(threads);
            Dense::plain(&weights, Some(&more), inputs, outputs, 3).run_from(&from, 2, &mut plain, 4);
            Quick::new(&weights, Some(&more), inputs, outputs).run(&from, 2, &mut quick, 4);
            let most = plain.v.iter().zip(&quick.v).map(|(a, b)| (a - b).abs()).fold(0.0, f32::max);
            assert!(most < 1e-3, "{most} beside it, of {width} by {height}, {inputs} to {outputs}");
        }
    }
}
