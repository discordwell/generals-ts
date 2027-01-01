//! A small net in the place of a player: what it costs to ask one in the middle of a match, and how the arrays go in and orders come out. Its numbers are by chance, so it plays like nobody.

use crate::{Begin, F, Glance, M, Orders, Player, Row};
use seen::PLACE;

/// So many numbers are added up at a time, so that the compiler can take them together. The sum does not hang on the machine: always the same ones.
const LANES: usize = 32;
/// So many things are looked at, and so many numbers of each
const THINGS: usize = 96;
const OF_EACH: usize = 8;
const INPUT: usize = THINGS * OF_EACH + LANES;
const MIDDLE: usize = 768;
/// Which of his units, whither, and what they shall do
const OUTPUT: usize = 64;

/// 800 numbers in, twice 768 in the middle, 64 out: 1.2 million in all
pub struct Net {
    player: u8,
    size: f32,
    layers: [Vec<f32>; 3],
    input: Vec<f32>,
}
impl Net {
    /// The same numbers for the same seed
    pub fn new(seed: u32) -> Net {
        let mut dice = seed;
        let mut layer = |from: usize, to: usize| {
            let scale = 1.0 / (from as f32).sqrt();
            let one = |_| {
                dice = dice.wrapping_mul(1664525).wrapping_add(1013904223);
                ((dice >> 8) as f32 / (1 << 23) as f32 - 1.0) * scale
            };
            (0..from * to).map(one).collect::<Vec<f32>>()
        };
        Net { player: 0, size: 1.0, layers: [layer(INPUT, MIDDLE), layer(MIDDLE, MIDDLE), layer(MIDDLE, OUTPUT)], input: vec![0.0; INPUT] }
    }
}
#[inline(never)]
fn through(weights: &[f32], from: &[f32], to: usize, isLast: bool) -> Vec<f32> {
    let one = |row: &[f32]| {
        let mut sums = [0.0f32; LANES];
        for (weights, from) in row.chunks_exact(LANES).zip(from.chunks_exact(LANES)) {
            for i in 0..LANES {
                sums[i] += weights[i] * from[i]
            }
        }
        let sum: f32 = sums.iter().sum();
        if isLast || sum > 0.0 { sum } else { 0.0 }
    };
    weights.chunks_exact(from.len()).take(to).map(one).collect()
}

impl Player for Net {
    fn begin(&mut self, begin: &Begin) {
        self.player = begin.player;
        self.size = begin.ground.wide.max(begin.ground.high).max(1) as f32 * crate::SQUARE
    }
    fn look(&mut self, seen: &Glance, orders: &mut Orders) {
        self.input.fill(0.0);
        // His own first, then others, each in the order of their names
        let isMine = |row: &Row| row[F::OWNER] == self.player as i32;
        let moves = |row: &Row| row[F::MARKS] & M::BUILDING as i32 == 0;
        let order =
            (0..seen.rows.len()).filter(|i| isMine(&seen.rows[*i])).chain((0..seen.rows.len()).filter(|i| !isMine(&seen.rows[*i]) && moves(&seen.rows[*i])));
        for (i, to) in order.zip(self.input.chunks_exact_mut(OF_EACH).take(THINGS)) {
            let row = &seen.rows[i];
            let at = |axis: usize| row[axis] as f32 / PLACE as f32 / self.size;
            to.copy_from_slice(&[
                at(F::X),
                at(F::Y),
                isMine(row) as i32 as f32,
                moves(row) as i32 as f32,
                row[F::HEALTH] as f32 / 255.0,
                row[F::SPEED] as f32 / 64.0,
                (row[F::LOOK] % 64) as f32 / 64.0,
                row[F::PROGRESS] as f32 / 100.0,
            ])
        }
        for (to, fact) in self.input[THINGS * OF_EACH..].iter_mut().zip(&seen.facts) {
            *to = *fact as f32 / 10000.0
        }
        let middle = through(&self.layers[0], &self.input, MIDDLE, false);
        let middle = through(&self.layers[1], &middle, MIDDLE, false);
        let out = through(&self.layers[2], &middle, OUTPUT, true);
        let best = (0..OUTPUT).max_by(|a, b| out[*a].total_cmp(&out[*b])).unwrap_or(0);
        // One of his units goes somewhere, in eight directions and four distances.
        let units: Vec<usize> = (0..seen.rows.len()).filter(|i| isMine(&seen.rows[*i]) && moves(&seen.rows[*i])).collect();
        if let Some(i) = units.get((seen.frame as usize / 8) % units.len().max(1)) {
            let [x, y] = [[1.0, 0.0], [0.7, 0.7], [0.0, 1.0], [-0.7, 0.7], [-1.0, 0.0], [-0.7, -0.7], [0.0, -1.0], [0.7, -0.7]][best % 8];
            let out = 100.0 * (1 + best / 8 % 4) as f32;
            let row = &seen.rows[*i];
            let onMap = |at: f32| {
                if at < 0.0 {
                    0.0
                } else if at > self.size {
                    self.size
                } else {
                    at
                }
            };
            orders.choose(&[seen.names[*i]]);
            orders.attackTowards(onMap(row[F::X] as f32 / PLACE as f32 + x * out), onMap(row[F::Y] as f32 / PLACE as f32 + y * out))
        }
    }
}
