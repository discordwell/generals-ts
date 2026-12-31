//! A layer that works each output out of inputs far around it, 17 by 17 points, by Fourier's way: a square of 32 by 32 points is turned into waves, each wave needs only its own weights, and the result is turned back.
//! That is a sixth of the work. What comes out differs from the plain way in the last digits.

use crate::ops::{O, T, product, rows};

/// Points along a side of a square, and in all of it
const N: usize = 32;
const ALL: usize = N * N;
/// Numbers of a point that are turned together
pub const DEEP: usize = 16;
/// Pairs of squares at once. Two are turned as one: the numbers of the first are the real part and those of the second the imaginary one, and as the weights are real both go through by themselves.
const PAIRS: usize = 16;
/// Between the pairs, so that they do not all want the same place in the cache
const GAP: usize = ALL + 8;

type Lane = [f32; DEEP];
/// Real and imaginary
type Wave = [Lane; 2];

pub struct Wide {
    side: usize,
    inputs: usize,
    outputs: usize,
    /// For each wave, for O of the outputs' two parts that lie together, for each of the inputs' two parts
    weights: Vec<f32>,
    more: Lane,
    turns: [[f32; 2]; N / 2],
}

/// Adds and takes away for each of the lines `a` and `b`, and turns the difference by `turn`; or the other way round.
#[inline(always)]
fn cross(a: &mut Wave, b: &mut Wave, [cos, sin]: [f32; 2], is_back: bool) {
    for i in 0..DEEP {
        let (ar, ai, mut br, mut bi) = (a[0][i], a[1][i], b[0][i], b[1][i]);
        if is_back {
            (br, bi) = (br * cos + bi * sin, bi * cos - br * sin);
        }
        (a[0][i], a[1][i]) = (ar + br, ai + bi);
        (br, bi) = (ar - br, ai - bi);
        (b[0][i], b[1][i]) = if is_back { (br, bi) } else { (br * cos - bi * sin, br * sin + bi * cos) };
    }
}

impl Wide {
    pub fn fits(inputs: usize, outputs: usize, side: usize) -> bool {
        inputs <= DEEP && outputs <= DEEP && (9..=17).contains(&side)
    }

    /// PyTorch's order: outputs, inputs, rows, columns
    pub fn new(weights: &[f32], more: Option<&[f32]>, inputs: usize, outputs: usize, side: usize) -> Wide {
        let turns = std::array::from_fn(|k| {
            let angle = -2.0 * std::f64::consts::PI * k as f64 / N as f64;
            [angle.cos() as f32, angle.sin() as f32]
        });
        let mut bias = [0.0; DEEP];
        bias[..outputs].copy_from_slice(more.unwrap_or(&[0.0; DEEP][..outputs]));
        let mut wide = Wide { side, inputs, outputs, weights: vec![0.0; ALL * 2 * DEEP * 2 * DEEP], more: bias, turns };
        for i in 0..inputs {
            let mut square = vec![[[0.0; DEEP]; 2]; ALL];
            for o in 0..outputs {
                for k in 0..side * side {
                    square[k / side * N + k % side][0][o] = weights[(o * inputs + i) * side * side + k] / ALL as f32;
                }
            }
            wide.waves(&mut square);
            for (at, [real, imaginary]) in square.iter().enumerate() {
                for o in 0..outputs {
                    // The weights are laid upon the points as they are and not mirrored: so the imaginary part counts the other way.
                    let (r, m) = (real[o], -imaginary[o]);
                    for (input, output, weight) in [(i, o, r), (i, DEEP + o, m), (DEEP + i, o, -m), (DEEP + i, DEEP + o, r)] {
                        wide.weights[((at * 2 * DEEP / O + output / O) * 2 * DEEP + input) * O + output % O] = weight;
                    }
                }
            }
        }
        wide
    }

    /// Lines down first, then across. The waves come in an order of their own, which `points` knows.
    fn waves(&self, square: &mut [Wave]) {
        let mut half = N / 2;
        while half > 0 {
            for two in square.chunks_exact_mut(2 * half * N) {
                let (upper, lower) = two.split_at_mut(half * N);
                for (at, (a, b)) in upper.iter_mut().zip(lower).enumerate() {
                    cross(a, b, self.turns[at / N * (N / 2 / half)], false);
                }
            }
            half /= 2;
        }
        for line in square.chunks_exact_mut(N) {
            let mut half = N / 2;
            while half > 0 {
                for two in line.chunks_exact_mut(2 * half) {
                    let (left, right) = two.split_at_mut(half);
                    for (at, (a, b)) in left.iter_mut().zip(right).enumerate() {
                        cross(a, b, self.turns[at * (N / 2 / half)], false);
                    }
                }
                half /= 2;
            }
        }
    }

    /// Back again, but only the first `high` rows
    fn points(&self, square: &mut [Wave], high: usize) {
        let mut half = 1;
        while half < N {
            for two in square.chunks_exact_mut(2 * half * N) {
                let (upper, lower) = two.split_at_mut(half * N);
                for (at, (a, b)) in upper.iter_mut().zip(lower).enumerate() {
                    cross(a, b, self.turns[at / N * (N / 2 / half)], true);
                }
            }
            half *= 2;
        }
        for line in square.chunks_exact_mut(N).take(high) {
            let mut half = 1;
            while half < N {
                for two in line.chunks_exact_mut(2 * half) {
                    let (left, right) = two.split_at_mut(half);
                    for (at, (a, b)) in left.iter_mut().zip(right).enumerate() {
                        cross(a, b, self.turns[at * (N / 2 / half)], true);
                    }
                }
                half *= 2;
            }
        }
    }

    /// As `Dense::run_from`
    pub fn run(&self, from: &T, skip: usize, to: &mut T, at: usize) {
        let (w, h, r, fresh) = (from.w, from.h, self.side / 2, N + 1 - self.side);
        let (depth, pitch) = (to.d, to.w * to.d);
        rows(&mut to.v, pitch, |first, part| {
            let high = part.len() / pitch;
            let squares: Vec<(usize, usize)> = (0..high).step_by(fresh).flat_map(|top| (0..w).step_by(fresh).map(move |left| (left, top))).collect();
            let mut waves = vec![[[0.0; DEEP]; 2]; PAIRS * GAP];
            let mut results = waves.clone();
            for squares in squares.chunks(2 * PAIRS) {
                let pairs = squares.len().div_ceil(2);
                waves.fill([[0.0; DEEP]; 2]);
                for (n, &(left, top)) in squares.iter().enumerate() {
                    let square = &mut waves[n / 2 * GAP..][..ALL];
                    for (y, line) in square.chunks_exact_mut(N).enumerate() {
                        let Some(y) = (first + top + y).checked_sub(r).filter(|&y| y < h) else { continue };
                        for (x, wave) in line.iter_mut().enumerate() {
                            let Some(x) = (left + x).checked_sub(r).filter(|&x| x < w) else { continue };
                            wave[n % 2][..self.inputs].copy_from_slice(&from.v[(y * w + x) * from.d + skip..][..self.inputs]);
                        }
                    }
                }
                for square in waves.chunks_exact_mut(GAP).take(pairs) {
                    self.waves(&mut square[..ALL]);
                }
                let (numbers, sums) = (waves.as_flattened().as_flattened(), results.as_flattened_mut().as_flattened_mut());
                for (wave, weights) in self.weights.chunks_exact(2 * DEEP * 2 * DEEP).enumerate() {
                    for (block, weights) in weights.chunks_exact(2 * DEEP * O).enumerate() {
                        let step = GAP * 2 * DEEP;
                        product(pairs, &numbers[wave * 2 * DEEP..], step, weights, 2 * DEEP, &mut sums[wave * 2 * DEEP + block * O..], step);
                    }
                }
                for square in results.chunks_exact_mut(GAP).take(pairs) {
                    self.points(&mut square[..ALL], fresh);
                }
                for (n, &(left, top)) in squares.iter().enumerate() {
                    let square = &results[n / 2 * GAP..][..ALL];
                    for y in 0..fresh.min(high - top) {
                        for x in 0..fresh.min(w - left) {
                            let to = &mut part[((top + y) * w + left + x) * depth + at..][..self.outputs];
                            to.iter_mut().zip(&square[y * N + x][n % 2]).zip(&self.more).for_each(|((to, sum), more)| *to = sum + more);
                        }
                    }
                }
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use crate::ops::{Dense, T};

    #[test]
    fn as_the_plain_way() {
        let mut seed = 7u32;
        let mut some = |count: usize| -> Vec<f32> {
            (0..count)
                .map(|_| {
                    seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                    (seed >> 8) as f32 / 16_777_216.0 - 0.5
                })
                .collect()
        };
        for (side, inputs, outputs, w, h) in [(17, 16, 16, 53, 37), (13, 12, 9, 16, 70)] {
            let (weights, more) = (some(side * side * inputs * outputs), some(outputs));
            let from = T { w, h, d: inputs + 5, v: some(w * h * (inputs + 5)) };
            let mut results =
                [Dense::plain(&weights, Some(&more), inputs, outputs, side), Dense::new(&weights, Some(&more), inputs, outputs, side)].map(|layer| {
                    let mut to = T::new(w, h, outputs + 3);
                    layer.run_from(&from, 2, &mut to, 1);
                    to.v
                });
            let [plain, wide] = &mut results;
            let off = plain.iter().zip(wide.iter()).map(|(a, b)| (a - b).abs()).fold(0.0, f32::max);
            assert!(off < 1e-3 && plain.iter().any(|x| x.abs() > 1.0), "{side}: {off}");
        }
    }
}
