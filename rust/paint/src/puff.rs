//! Single puffs of smoke, fire, dust and flying earth: what stands around each of thousands of points in an explosion. They are drawn as bodies in space, through which one looks.

use crate::field::{Dice, Field, hash, mix, smooth};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Smoke,
    Dust,
    Fire,
    Earth,
    /// The relief of a large cloud, whose shape is that of the game's. It is no puff, there is one of it, and its sides fit each other.
    Billows,
}
pub const KINDS: [Kind; 4] = [Kind::Smoke, Kind::Dust, Kind::Fire, Kind::Earth];
/// So many of each, so that no two beside each other are the same
pub const VARIANTS: usize = 4;

/// Four bytes for each point: how much of it there is, where its surface looks to the side and up, with 128 straight ahead, and how bright it is beside the others. Of fire: how hot it is, and how much it hides
pub type Points = Vec<[u8; 4]>;

/// Noise in space that repeats after each step of 1: 48 points on a side
struct Space(Vec<f32>);
const SIDE: usize = 48;

impl Space {
    /// Layers of noise, each with twice as many hills. With `lumps` the hills are sharp ridges with round valleys between them, as in cloth.
    fn new(seed: u32, hills: u32, layers: u32, gain: f32, lumps: bool) -> Space {
        let mut all = vec![0.0; SIDE * SIDE * SIDE];
        let (mut height, mut sum) = (1.0, 0.0);
        for layer in 0..layers {
            let across = hills << layer;
            // Which way it goes up at a corner of the net, and how high that makes a place beside it
            let slopes: Vec<[f32; 3]> = (0..across * across * across)
                .map(|at| {
                    let [round, z] = [0, 1].map(|k| hash(at, k, seed + layer));
                    let (turn, z) = (round * std::f32::consts::TAU, 2.0 * z - 1.0);
                    let wide = (1.0 - z * z).sqrt();
                    [wide * turn.cos(), wide * turn.sin(), z]
                })
                .collect();
            let at = |[x, y, z]: [u32; 3], [u, v, w]: [f32; 3]| {
                let [a, b, c] = slopes[((z % across * across + y % across) * across + x % across) as usize];
                a * u + b * v + c * w
            };
            let places: Vec<(u32, f32)> = (0..SIDE)
                .map(|k| {
                    let place = (k as f32 + 0.5) / SIDE as f32 * across as f32;
                    (place as u32, place.fract())
                })
                .collect();
            for (number, value) in all.iter_mut().enumerate() {
                let [(x, u), (y, v), (z, w)] = [number % SIDE, number / SIDE % SIDE, number / SIDE / SIDE].map(|k| places[k]);
                let [p, q, r] = [u, v, w].map(|k| k * k * k * (k * (k * 6.0 - 15.0) + 10.0));
                let corner = |i: u32, j: u32, k: u32| at([x + i, y + j, z + k], [u - i as f32, v - j as f32, w - k as f32]);
                let level = |k: u32| mix(mix(corner(0, 0, k), corner(1, 0, k), p), mix(corner(0, 1, k), corner(1, 1, k), p), q);
                let hill = mix(level(0), level(1), r);
                *value += height * if lumps { 1.0 - 4.0 * hill.abs() } else { 1.9 * hill };
            }
            sum += height;
            height *= gain;
        }
        all.iter_mut().for_each(|value| *value /= sum);
        Space(all)
    }

    fn at(&self, place: [f32; 3]) -> f32 {
        let [(x, u), (y, v), (z, w)] = place.map(|k| {
            let k = (k - k.floor()) * SIDE as f32;
            (k as usize % SIDE, k.fract())
        });
        let row = |y: usize, z: usize| {
            let from = (z % SIDE * SIDE + y % SIDE) * SIDE;
            mix(self.0[from + x], self.0[from + (x + 1) % SIDE], u)
        };
        let level = |z: usize| mix(row(y, z), row(y + 1, z), v);
        mix(level(z), level(z + 1), w)
    }
}

/// `size` points on a side, with nothing at its edge
pub fn puff(kind: Kind, variant: usize, size: usize) -> Points {
    let seed = 1000 + 50 * kind as u32 + 7 * variant as u32;
    match kind {
        Kind::Smoke => body(seed, size, Body { radius: 0.46, lumps: 0.46, fine: 0.10, dense: 5.0, sharp: 2.2, is_hot: false }),
        Kind::Dust => body(seed, size, Body { radius: 0.40, lumps: 0.50, fine: 0.30, dense: 3.2, sharp: 2.2, is_hot: false }),
        Kind::Fire => body(seed, size, Body { radius: 0.54, lumps: 0.46, fine: 0.20, dense: 14.0, sharp: 6.0, is_hot: true }),
        Kind::Earth => earth(seed, size),
        Kind::Billows => billows(seed, size),
    }
}

/// In half sides of the picture
struct Body {
    radius: f32,
    /// How far its lumps stand out, and the small ones on them
    lumps: f32,
    fine: f32,
    /// How soon one sees no farther into it, and how suddenly it begins
    dense: f32,
    sharp: f32,
    is_hot: bool,
}

const STEPS: usize = 44;

fn body(seed: u32, size: usize, body: Body) -> Points {
    let Body { radius, lumps, fine, dense, sharp, is_hot } = body;
    let (large, small) = (Space::new(seed, 3, if is_hot { 3 } else { 2 }, 0.45, true), Space::new(seed + 20, 6, 3, 0.6, !is_hot));
    let mut dice = Dice::new(seed);
    let shift: [f32; 6] = std::array::from_fn(|_| dice.part());
    // It is a little longer one way, and not round.
    let (turn, long) = (dice.between(0.0, std::f32::consts::TAU), dice.between(1.0, 1.22));
    let mut cover = Field::flat(size, 0.0);
    let mut depth = Field::flat(size, -1.0);
    let mut heat = Field::flat(size, 0.0);
    let mut hides = Field::flat(size, 0.0);
    for at in 0..size * size {
        let (x, y) = ((at % size) as f32, (at / size) as f32);
        let [x, y] = [x, y].map(|k| (k + 0.5) / size as f32 * 2.0 - 1.0);
        let far = (x * x + y * y).sqrt();
        if far > 0.98 {
            continue;
        }
        let (u, v) = ((x * turn.cos() + y * turn.sin()) / long, (y * turn.cos() - x * turn.sin()) * long);
        let (mut clear, mut middle, mut weight, mut glow) = (1.0f32, 0.0, 0.0, 0.0);
        let step = 2.0 / STEPS as f32;
        for number in 0..STEPS {
            let z = 1.0 - (number as f32 + 0.5) * step;
            let from = (u * u + v * v + z * z).sqrt();
            if from > radius + lumps + fine {
                continue;
            }
            let hill = large.at([0.36 * x + shift[0], 0.36 * y + shift[1], 0.36 * z + shift[2]]);
            let inside = radius - from + lumps * (hill - 0.1);
            if inside < -fine {
                continue;
            }
            let grain = small.at([0.55 * x + shift[3], 0.55 * y + shift[4], 0.55 * z + shift[5]]);
            let here = ((inside + fine * grain) * sharp).clamp(0.0, 1.0);
            if here == 0.0 {
                continue;
            }
            let seen = clear * (1.0 - (-here * dense * step).exp());
            clear -= seen;
            middle += seen * z;
            weight += seen;
            // The lumps are cooler, and where they part one sees how hot it is inside. Most of all in the middle: seen from afar a small one with a dark lump there was a ring.
            glow += seen * (0.14 + 0.86 * smooth(-0.75, 0.80, 0.80 - (0.45 + 0.55 * smooth(0.1, 0.5, far)) * hill - 0.45 * grain - 0.35 * from - 0.75 * far));
            if clear < 0.01 {
                break;
            }
        }
        // Nothing may be cut off at the edge.
        let edge = smooth(0.98, 0.80, far);
        cover.points[at] = (1.0 - clear) * edge;
        heat.points[at] = glow * edge;
        // The rim of a flame is thin. If it hid as much as the folds do, each would have a dark ring around it where it lies over others.
        hides.points[at] = (1.0 - clear) * smooth(0.80, 0.25, far);
        if weight > 0.0 {
            depth.points[at] = middle / weight;
        }
    }
    // Where there is nothing the surface goes on as it stood.
    let soft = depth.blurred(size / 30);
    let around = soft.blurred(size / 24);
    let strong = size as f32 * 0.5 * 0.5;
    (0..size * size)
        .map(|at| {
            let (x, y) = ((at % size) as i32, (at / size) as i32);
            let slope = |a: f32, b: f32| (a - b) * strong;
            let (to_side, up) = (slope(soft.at(x - 1, y), soft.at(x + 1, y)), slope(soft.at(x, y - 1), soft.at(x, y + 1)));
            let long = (to_side * to_side + up * up + 1.0).sqrt();
            let bright = 0.5 + 1.6 * (soft.points[at] - around.points[at]);
            if is_hot {
                return [heat.points[at], hides.points[at], 0.0, 0.0].map(|k| (k * 255.0 + 0.5).clamp(0.0, 255.0) as u8);
            }
            [cover.points[at], 0.5 + 0.5 * to_side / long, 0.5 + 0.5 * up / long, bright].map(|k| (k * 255.0 + 0.5).clamp(0.0, 255.0) as u8)
        })
        .collect()
}

/// So many round lumps, and how large they are as parts of a side: each lies on those before it.
const LUMPS: [(u32, f32); 3] = [(24, 0.18), (130, 0.085), (480, 0.042)];

/// Cotton wool all over, in place of how much there is of it how high it stands
fn billows(seed: u32, size: usize) -> Points {
    let mut dice = Dice::new(seed);
    // Nobody can tell that they are balls once their outlines are pushed to and fro.
    let [aside, along] = [1, 2].map(|k| Field::clouds(size, 6, 4, 0.55, seed + k));
    let mut high = Field::flat(size, 0.0);
    for (count, radius) in LUMPS {
        let before = high.clone();
        for _ in 0..count {
            let [x, y] = [dice.part(), dice.part()].map(|k| k * size as f32);
            let radius = radius * size as f32 * dice.between(0.6, 1.3);
            let under = before.at(x as i32, y as i32) - 0.35 * radius / size as f32;
            let reach = (1.3 * radius) as i32 + 1;
            for down in -reach..=reach {
                for across in -reach..=reach {
                    let at = high.place(x as i32 + across, y as i32 + down);
                    let (dx, dy) =
                        (across as f32 - x.fract() + 0.02 * size as f32 * aside.points[at], down as f32 - y.fract() + 0.02 * size as f32 * along.points[at]);
                    let left = radius * radius - dx * dx - dy * dy;
                    if left > 0.0 {
                        high.points[at] = high.points[at].max(under + left.sqrt() / size as f32);
                    }
                }
            }
        }
    }
    // What lies deeper than all that is near it has less light.
    let [soft, near, around] = [128, 50, 16].map(|part| high.blurred(size / part));
    let level = soft.clone().levelled();
    let strong = size as f32 * 0.5 * 0.8;
    (0..size * size)
        .map(|at| {
            let (x, y) = ((at % size) as i32, (at / size) as i32);
            let (to_side, up) = ((soft.at(x - 1, y) - soft.at(x + 1, y)) * strong, (soft.at(x, y - 1) - soft.at(x, y + 1)) * strong);
            let long = (to_side * to_side + up * up + 1.0).sqrt();
            let bright = 0.5 + 6.0 * (soft.points[at] - near.points[at]) + 2.5 * (soft.points[at] - around.points[at]);
            [0.5 + 0.2 * level.points[at], 0.5 + 0.5 * to_side / long, 0.5 + 0.5 * up / long, bright].map(|k| (k * 255.0 + 0.5).clamp(0.0, 255.0) as u8)
        })
        .collect()
}

/// Clods and crumbs that fly apart, with dust between them
fn earth(seed: u32, size: usize) -> Points {
    let mut dice = Dice::new(seed);
    let dust = body(seed + 5, size, Body { radius: 0.30, lumps: 0.55, fine: 0.35, dense: 2.4, sharp: 2.0, is_hot: false });
    let mut points: Vec<[f32; 4]> = dust.iter().map(|point| [point[0] as f32 / 255.0 * 0.7, point[1] as f32 / 255.0, point[2] as f32 / 255.0, 0.62]).collect();
    let half = size as f32 * 0.5;
    for _ in 0..900 {
        let turn = dice.between(0.0, std::f32::consts::TAU);
        let far = dice.part().powf(0.7) * 0.9;
        let radius = half * dice.size(0.006, 0.05, 2.0) * (1.15 - far);
        // What flies fast is drawn out a little along its way.
        let long = 1.0 + dice.between(0.0, 1.6) * far;
        let (x, y) = (half + half * far * turn.cos(), half + half * far * turn.sin());
        let bright = dice.between(0.15, 0.75);
        let shape = [dice.between(0.0, 6.3), dice.between(0.0, 6.3)];
        let reach = (radius * long * 1.4).ceil() as i32 + 1;
        for down in -reach..=reach {
            for across in -reach..=reach {
                let (column, row) = (x as i32 + across, y as i32 + down);
                if column < 1 || row < 1 || column >= size as i32 - 1 || row >= size as i32 - 1 {
                    continue;
                }
                let (dx, dy) = (column as f32 - x, row as f32 - y);
                let (along, beside) = ((dx * turn.cos() + dy * turn.sin()) / long, dy * turn.cos() - dx * turn.sin());
                let angle = beside.atan2(along);
                let ragged = 1.0 + 0.22 * (3.0 * angle + shape[0]).sin() + 0.14 * (5.0 * angle + shape[1]).sin();
                let from = (along * along + beside * beside).sqrt();
                let cover = (radius * ragged - from + 0.5).clamp(0.0, 1.0);
                if cover <= 0.0 {
                    continue;
                }
                let point = &mut points[row as usize * size + column as usize];
                let new = [1.0, 0.5 + 0.4 * dx / radius.max(1.0) / long, 0.5 + 0.4 * dy / radius.max(1.0) / long, bright];
                *point = std::array::from_fn(|k| mix(point[k], new[k], cover));
            }
        }
    }
    points.iter().map(|point| point.map(|k| (k * 255.0 + 0.5).clamp(0.0, 255.0) as u8)).collect()
}

#[cfg(test)]
mod tests {
    use super::{Kind, VARIANTS, puff};

    #[test]
    fn a_large_cloud_has_round_lumps_with_sharp_hollows_between_them_and_its_sides_fit() {
        // The other way round, ridges between round hollows, it is crumpled cloth: the steam of a locomotive was made of sheets of paper.
        let size = 128;
        let points = puff(Kind::Billows, 0, size);
        let high = |x: usize, y: usize| points[y % size * size + x % size][0] as i32;
        let step = |x: usize| (0..size).map(|y| (high(x, y) - high(x + 1, y)).abs()).sum::<i32>();
        let (seam, inside) = (step(size - 1), (0..size - 1).map(step).max().unwrap());
        let mut bends: Vec<i32> =
            (0..size * size).map(|at| (at % size + size, at / size + size)).map(|(x, y)| high(x - 1, y) + high(x + 1, y) - 2 * high(x, y)).collect();
        bends.sort_unstable();
        let (crest, hollow) = (-bends[bends.len() / 100], bends[bends.len() * 99 / 100]);
        assert!(5 * hollow > 6 * crest && seam <= inside, "{crest} {hollow} {seam} {inside}");
    }

    #[test]
    fn a_flame_is_brightest_in_its_middle_and_no_ring() {
        let size = 96;
        for variant in 0..VARIANTS {
            let points = puff(Kind::Fire, variant, size);
            let sorted = |from: f32, to: f32| {
                let is_in = |at: &usize| {
                    let [x, y] = [at % size, at / size].map(|k| (k as f32 + 0.5) / size as f32 * 2.0 - 1.0);
                    (from..to).contains(&(x * x + y * y).sqrt())
                };
                let mut all: Vec<u8> = (0..size * size).filter(is_in).map(|at| points[at][0]).collect();
                all.sort_unstable();
                all
            };
            let (middle, around) = (sorted(0.0, 0.3), sorted(0.4, 0.6));
            let [darkest, usual, beside] = [middle[middle.len() / 20], middle[middle.len() / 2], around[around.len() / 2]].map(u32::from);
            println!("{variant}: {darkest} {usual} {beside}");
            assert!(usual > 4 * beside / 3 && darkest > beside, "{variant}: {darkest} {usual} {beside}");
        }
    }
}
