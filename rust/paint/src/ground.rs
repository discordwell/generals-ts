//! What the ground is made of, seen from above. A picture has no colour of its own: it says how bright a point is, how far it goes to another colour, how high it lies and how steep it is there.
//! Whoever lays it down gives the colours: the shader of rust/draw/src/enhance_ground.rs.

use crate::field::{Dice, Field, hash, mix, smooth};
use crate::stamp::{Sheet, Stone};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Sand,
    Dunes,
    Earth,
    Gravel,
    Grass,
    Snow,
    Concrete,
    Asphalt,
    /// What lies below trees
    Litter,
}

pub const KINDS: [Kind; 9] = [Kind::Sand, Kind::Dunes, Kind::Earth, Kind::Gravel, Kind::Grass, Kind::Snow, Kind::Concrete, Kind::Asphalt, Kind::Litter];

impl Kind {
    /// How much of the map a picture covers, in units: a soldier is about 10 high, a cell is 10 wide.
    pub fn extent(self) -> f32 {
        match self {
            Kind::Concrete | Kind::Asphalt => 80.0,
            Kind::Litter => 70.0,
            _ => 100.0,
        }
    }
}

/// Four bytes for each point, each with 128 in the middle: how bright it is beside what lies around it, tone, height, and how bright that is which lies around it. And two for the slope to the right and up, 128 for
/// none and 127 more or less for one unit in one. The two of brightness lie apart, since a tile of the game says for each how far it goes: its grain and its spots.
pub struct Picture {
    pub size: usize,
    pub look: Vec<[u8; 4]>,
    pub slope: Vec<[u8; 2]>,
}

/// `size` points on a side, a power of two
pub fn paint(kind: Kind, size: usize) -> Picture {
    let brush = Brush { size, unit: size as f32 / kind.extent() };
    let sheet = match kind {
        Kind::Sand => brush.sand(1.0),
        Kind::Dunes => brush.dunes(),
        Kind::Earth => brush.earth(),
        Kind::Gravel => brush.gravel(),
        Kind::Grass => brush.grass(),
        Kind::Snow => brush.snow(),
        Kind::Concrete => brush.concrete(),
        Kind::Asphalt => brush.asphalt(),
        Kind::Litter => brush.litter(),
    };
    finish(sheet, brush.unit)
}

/// Units of the map from one side of `turf` to the other
pub const TURF: f32 = 1000.0;
/// So many units from the middle of a trail it ends in `turf`.
pub const TRAIL: f32 = 12.0;

/// How a meadow changes from place to place, for a whole map: how near a trail is, how long the grass stands, how thin it is, and how the wind has laid it. 128 is the middle.
pub fn turf(size: usize) -> Vec<[u8; 4]> {
    let clouds = |across: usize, layers: u32, gain: f32, seed: u32| Field::clouds(size, across, layers, gain, seed);
    let (ways, far) = (clouds(5, 3, 0.35, 301), clouds(4, 2, 0.5, 302).levelled());
    let [long, thin] = [(5, 303), (11, 304)].map(|(across, seed)| clouds(across, 5, 0.55, seed).levelled());
    let wind = clouds(9, 4, 0.5, 305).levelled();
    let unit = TURF / size as f32;
    let byte = |k: f32| (k.clamp(0.0, 1.0) * 255.0 + 0.5) as u8;
    (0..size * size)
        .map(|at| {
            let (x, y) = ((at % size) as i32, (at / size) as i32);
            // The trails are where these hills are as high as the plain: how high it is there by how steep says how far that is.
            let slope = (ways.at(x + 1, y) - ways.at(x - 1, y)).hypot(ways.at(x, y + 1) - ways.at(x, y - 1)) / (2.0 * unit);
            let away = ways.points[at].abs() / slope.max(1e-5) + 6.0 * smooth(0.2, 1.1, far.points[at]);
            let soft = |k: f32| 0.5 + 0.5 * (0.6 * k).tanh();
            [1.0 - away / TRAIL, soft(long.points[at]), soft(thin.points[at]), soft(wind.points[at])].map(byte)
        })
        .collect()
}

fn finish(sheet: Sheet, unit: f32) -> Picture {
    let Sheet { height, value, tone } = sheet;
    let size = height.size;
    let broad = value.blurred((SPOT * unit) as usize);
    let (fine, broad, tone) = (value.with(&broad, |value, broad| value - broad).levelled(), broad.levelled(), tone.levelled());
    let level = height.clone().levelled();
    let byte = |k: f32| (k * 255.0 + 0.5).clamp(0.0, 255.0) as u8;
    let look = (0..size * size)
        .map(|at| {
            // Far from the middle it gets closer together, so that nothing is cut off.
            let near = |k: f32| 0.5 + 0.5 * (0.36 * k).tanh();
            [fine.points[at], tone.points[at], level.points[at], broad.points[at]].map(|k| byte(near(k)))
        })
        .collect();
    let slope = (0..size * size)
        .map(|at| {
            let (x, y) = ((at % size) as i32, (at / size) as i32);
            let rise = |a: f32, b: f32| ((a - b) * 0.5 * unit * 127.0 + 128.5).clamp(1.0, 255.0) as u8;
            [rise(height.at(x + 1, y), height.at(x - 1, y)), rise(height.at(x, y + 1), height.at(x, y - 1))]
        })
        .collect();
    Picture { size, look, slope }
}

/// In units: what is smaller is grain. As owngrounds.ts has it
const SPOT: f32 = 0.35;

/// Where the wind blows to that grass lies with: two to the right, one up
const WIND: f32 = 0.4636;

struct Brush {
    size: usize,
    /// Points in a unit of the map
    unit: f32,
}

/// Stones thrown over a sheet, the small ones first
struct Stones {
    count: usize,
    /// In units, and how steep it goes from many small ones to few large ones
    sizes: [f32; 2],
    steep: f32,
    round: f32,
    value: [f32; 2],
    tone: [f32; 2],
    seed: u32,
}

impl Brush {
    fn clouds(&self, across: usize, layers: u32, gain: f32, seed: u32) -> Field {
        Field::clouds(self.size, across, layers, gain, seed)
    }
    /// Another number for each point
    fn grain(&self, seed: u32) -> Field {
        Field::of(self.size, |x, y| hash(x as u32, y as u32, seed) - 0.5)
    }
    fn points(&self, units: f32) -> f32 {
        units * self.unit
    }

    fn scatter(&self, sheet: &mut Sheet, stones: Stones, likes: impl Fn(usize) -> f32) {
        let mut dice = Dice::new(stones.seed);
        let mut all: Vec<Stone> = Vec::with_capacity(stones.count);
        for _ in 0..stones.count {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            let radius = dice.size(stones.sizes[0], stones.sizes[1], stones.steep);
            let [value, tone] = [stones.value, stones.tone].map(|[least, most]| dice.between(least, most));
            let rise = radius * dice.between(0.35, 0.75);
            if dice.part() < likes(sheet.height.place(x as i32, y as i32)) {
                all.push(Stone { x, y, radius: self.points(radius), rise, value, tone });
            }
        }
        all.sort_by(|a, b| a.radius.total_cmp(&b.radius));
        for stone in all {
            sheet.stone(&mut dice, stone, stones.round);
        }
    }

    /// Fine sand, a little wavy where the wind has gone over it, with small stones that lie together in the flats. `wind` is how high the waves are.
    fn sand(&self, wind: f32) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(3, 4, 0.5, 11);
        let [push_x, push_y] = [12, 13].map(|seed| self.clouds(4, 3, 0.45, seed));
        let where_waves = self.clouds(3, 3, 0.5, 14).map(|k| smooth(-0.1, 0.8, k));
        let waves = self.waves(17.0, [&push_x, &push_y], 1.2);
        let (grain, dust) = (self.grain(16), self.clouds(26, 4, 0.6, 17));
        for at in 0..self.size * self.size {
            let wave = wind * where_waves.points[at] * waves.points[at];
            sheet.height.points[at] = 0.6 * wide.points[at] + 0.025 * dust.points[at] + 0.19 * wave;
            sheet.value.points[at] = 0.14 * grain.points[at] + 0.09 * dust.points[at] + 0.10 * wide.points[at] + 0.16 * wave;
            sheet.tone.points[at] = 0.3 * dust.points[at] - 0.3 * wide.points[at];
        }
        let flats = self.clouds(5, 4, 0.6, 18);
        self.scatter(&mut sheet, Stones { count: 2600, sizes: [0.18, 0.8], steep: 2.2, round: 0.4, value: [-0.5, 0.35], tone: [0.2, 1.3], seed: 19 }, |at| {
            0.05 + 0.9 * smooth(0.0, 0.55, flats.points[at])
        });
        self.scatter(&mut sheet, Stones { count: 60, sizes: [0.6, 1.5], steep: 2.0, round: 0.15, value: [-0.35, 0.25], tone: [0.3, 1.2], seed: 20 }, |at| {
            smooth(-0.1, 0.5, flats.points[at])
        });
        sheet.shade(self.points(0.6) as usize, 0.08);
        sheet
    }

    /// Ridges that the wind has made, steep on the side away from it
    fn waves(&self, across: f32, [push_x, push_y]: [&Field; 2], wild: f32) -> Field {
        let size = self.size as f32;
        Field::of(self.size, |x, y| {
            let at = y * self.size + x;
            // They lie a little across, by whole waves, so that the sides fit.
            let phase = (y as f32 / size + wild * 0.030 * push_y.points[at]) * across + (x as f32 / size + wild * 0.05 * push_x.points[at]) * 7.0;
            let k = phase - phase.floor();
            if k < 0.68 { smooth(0.0, 0.68, k) } else { 1.0 - smooth(0.68, 1.0, k) }
        })
        .map(|k| k - 0.5)
    }

    fn dunes(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(2, 4, 0.5, 31);
        let [push_x, push_y] = [32, 33].map(|seed| self.clouds(3, 4, 0.45, seed));
        let (large, small) = (self.waves(15.0, [&push_x, &push_y], 1.5), self.waves(52.0, [&push_y, &push_x], 0.9));
        let (strong, grain) = (self.clouds(4, 3, 0.5, 34), self.grain(35));
        for at in 0..self.size * self.size {
            let strong = smooth(-0.9, 0.5, strong.points[at]);
            let ridge = large.points[at] * (0.35 + 0.65 * strong);
            sheet.height.points[at] = 0.5 * wide.points[at] + 0.60 * ridge + 0.05 * small.points[at];
            sheet.value.points[at] = 0.12 * grain.points[at] + 0.28 * ridge + 0.07 * small.points[at] + 0.08 * wide.points[at];
            sheet.tone.points[at] = 0.5 * ridge + 0.4 * wide.points[at];
        }
        self.scatter(&mut sheet, Stones { count: 260, sizes: [0.18, 0.7], steep: 2.4, round: 0.4, value: [-0.5, 0.1], tone: [-0.5, 1.0], seed: 36 }, |at| {
            smooth(0.1, -0.35, large.points[at])
        });
        sheet
    }

    /// Dry earth, trodden hard and level: fine cracks where it was wet, crumbs that lie together where it is loose, few stones
    fn earth(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, dust, grain) = (self.clouds(3, 4, 0.5, 41), self.clouds(24, 4, 0.55, 42), self.grain(48));
        let loose = self.clouds(5, 4, 0.55, 47).map(|k| smooth(-0.3, 0.7, k));
        let [push_x, push_y] = [43, 44].map(|seed| self.clouds(7, 4, 0.5, seed));
        let plates = Field::cells(self.size, 13, 13, 0.95, 45, Some((&push_x, &push_y, 0.4)));
        for at in 0..self.size * self.size {
            let hard = 1.0 - loose.points[at];
            let crack = (1.0 - smooth(0.0, 0.045, plates.next.points[at] - plates.near.points[at])) * hard * smooth(0.25, 0.7, plates.whose.points[at]);
            let plate = (plates.whose.points[at] - 0.5) * hard;
            sheet.height.points[at] = 0.5 * wide.points[at] + 0.035 * dust.points[at] + 0.03 * plate - 0.09 * crack;
            sheet.value.points[at] = 0.10 * grain.points[at] + 0.12 * dust.points[at] + 0.16 * wide.points[at] + 0.08 * plate - 0.3 * crack;
            sheet.tone.points[at] = 0.5 * wide.points[at] + 0.3 * dust.points[at] - 0.4 * loose.points[at];
        }
        self.scatter(&mut sheet, Stones { count: 15000, sizes: [0.13, 0.6], steep: 2.3, round: 0.5, value: [-0.2, 0.16], tone: [-0.3, 0.2], seed: 49 }, |at| {
            loose.points[at] * loose.points[at]
        });
        self.scatter(&mut sheet, Stones { count: 420, sizes: [0.5, 1.5], steep: 2.4, round: 0.3, value: [-0.25, 0.16], tone: [-0.1, 0.5], seed: 50 }, |at| {
            0.1 + 0.8 * loose.points[at]
        });
        sheet.shade(self.points(0.6) as usize, 0.08);
        sheet
    }

    /// Broken stones of all sizes on sand, close together in places
    fn gravel(&self) -> Sheet {
        let mut sheet = self.sand(0.3);
        let dense = self.clouds(4, 4, 0.55, 51);
        self.scatter(&mut sheet, Stones { count: 26000, sizes: [0.17, 0.8], steep: 1.8, round: 0.2, value: [-0.6, 0.55], tone: [0.0, 1.5], seed: 52 }, |at| {
            smooth(-0.75, 0.25, dense.points[at])
        });
        self.scatter(&mut sheet, Stones { count: 620, sizes: [0.8, 3.0], steep: 2.3, round: 0.08, value: [-0.45, 0.45], tone: [0.2, 1.4], seed: 53 }, |at| {
            smooth(-0.35, 0.45, dense.points[at])
        });
        sheet.shade(self.points(0.6) as usize, 0.2);
        sheet
    }

    /// A meadow from above: tufts that lie with the wind, each a fan of blades over the roots of the next ones, dry ones among them, and the earth between them
    fn grass(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, crumbs, grain) = (self.clouds(3, 4, 0.5, 91), self.clouds(40, 4, 0.6, 92), self.grain(94));
        for at in 0..self.size * self.size {
            sheet.height.points[at] = 0.3 * wide.points[at] + 0.1 * crumbs.points[at];
            sheet.value.points[at] = -0.42 + 0.3 * crumbs.points[at] + 0.1 * grain.points[at];
            sheet.tone.points[at] = 0.55 + 0.5 * crumbs.points[at];
        }
        let (sway, dry, lush) = (self.clouds(5, 3, 0.5, 93), self.clouds(6, 5, 0.6, 95), self.clouds(7, 4, 0.55, 96));
        let swaths = self.swaths(7, 17, 98);
        let mut dice = Dice::new(97);
        for _ in 0..15000 {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            let at = sheet.height.place(x as i32, y as i32);
            let swath = swaths.points[at];
            let stands = smooth(-0.9, 0.6, lush.points[at] + 0.9 * swath);
            if dice.part() > 0.25 + 0.75 * stands {
                continue;
            }
            let long = dice.size(0.8, 2.4, 1.3) * (0.75 + 0.45 * stands);
            let turn = WIND + 0.9 * sway.points[at] + dice.between(-0.45, 0.45);
            let is_dry = dice.part() < 0.06 + 0.6 * smooth(-0.1, 0.8, dry.points[at]);
            let (value, tone) = (dice.between(-0.1, 0.1) + 0.34 * swath, if is_dry { dice.between(0.5, 1.6) } else { dice.between(-0.9, 0.1) });
            let (across, along) = (turn.sin(), turn.cos());
            for _ in 0..(8.0 + 10.0 * long) as usize {
                let side = dice.between(-1.0, 1.0);
                let beside = self.points(0.30 * side + 0.1 * long * side);
                let length = self.points(long * (1.0 - 0.3 * side * side) * dice.between(0.7, 1.1));
                let bright = value + dice.between(-0.16, 0.16);
                sheet.blade(
                    [x - beside * across, y + beside * along],
                    turn + 0.22 * side + dice.between(-0.2, 0.2),
                    dice.between(-0.5, 0.5),
                    [length, self.points(0.15)],
                    0.2 * long * dice.between(0.7, 1.2),
                    [bright - 0.24, bright + 0.16],
                    tone,
                );
            }
        }
        sheet.shade(self.points(0.7) as usize, 0.06);
        sheet
    }

    /// Strips that lie with the wind, soft, from -1 to 1: so many one after the other on the way across, and twice as many beside each other as `beside` on the way up
    fn swaths(&self, after: usize, beside: usize, seed: u32) -> Field {
        let [push_x, push_y] = [1, 2].map(|k| self.clouds(6, 3, 0.5, seed + k));
        let value = |u: f32, v: f32, layer: u32| {
            // A way to the right of one sheet is half a sheet up, so they begin again after half of them.
            let (after, beside) = ((after << layer) as f32, (beside << layer) as f32);
            2.0 * hash(u.rem_euclid(after) as u32, v.rem_euclid(beside) as u32, seed + 10 + layer) - 1.0
        };
        Field::of(self.size, |x, y| {
            let at = y * self.size + x;
            let (x, y) = (x as f32 / self.size as f32 + 0.04 * push_x.points[at], y as f32 / self.size as f32 + 0.025 * push_y.points[at]);
            let strip = |layer: u32| {
                let (u, v) = (x * (after << layer) as f32, (y - 0.5 * x) * ((2 * beside) << layer) as f32);
                let (left, below) = (u.floor(), v.floor());
                let (k, l) = (smooth(0.0, 1.0, u - left), smooth(0.0, 1.0, v - below));
                mix(
                    mix(value(left, below, layer), value(left + 1.0, below, layer), k),
                    mix(value(left, below + 1.0, layer), value(left + 1.0, below + 1.0, layer), k),
                    l,
                )
            };
            0.75 * strip(0) + 0.45 * strip(1)
        })
    }

    /// Snow that has lain for some days: soft cushions, here and there packed by the wind, which has cut low steps into it that are steep on one side; single lumps under it; powder. It is calm: what one sees of it is the light on its
    /// form. The tone is where it is packed.
    fn snow(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, cushions) = (self.clouds(2, 1, 0.5, 111), self.clouds(6, 2, 0.35, 112));
        let [push_x, push_y] = [113, 114].map(|seed| self.clouds(3, 2, 0.4, seed));
        let packed = self.clouds(3, 3, 0.45, 115).map(|k| smooth(-0.15, 0.6, k));
        // The wind has cut steps into it, long ones and between them short ones, and none of them goes far.
        let (steps, small) = (self.waves(13.0, [&push_x, &push_y], 2.2), self.waves(33.0, [&push_y, &push_x], 2.0));
        let [broken, torn] = [(6, 16, 116), (14, 40, 120)].map(|(across, down, seed)| self.stretched(across, down, 2, seed).map(|k| smooth(0.0, 0.5, k)));
        let (powder, grain) = (self.clouds(60, 3, 0.7, 117), self.grain(118));
        for at in 0..self.size * self.size {
            let step = packed.points[at] * broken.points[at] * steps.points[at] + 0.42 * (0.35 + 0.65 * packed.points[at]) * torn.points[at] * small.points[at];
            sheet.height.points[at] = 0.5 * wide.points[at] + 0.18 * cushions.points[at] + 0.19 * step + 0.008 * powder.points[at];
            sheet.value.points[at] = 0.03 * cushions.points[at] + 0.06 * step + 0.03 * powder.points[at] + 0.03 * grain.points[at];
            sheet.tone.points[at] = packed.points[at] + 0.3 * step;
        }
        let mut dice = Dice::new(119);
        for _ in 0..130 {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            let wide = dice.size(0.4, 2.2, 1.8);
            sheet.cushion([x, y], self.points(wide), [dice.between(0.8, 1.25), dice.between(0.0, 3.1)], wide * dice.between(0.07, 0.16));
        }
        sheet.shade(self.points(1.2) as usize, 0.05);
        sheet
    }
    /// Hills that are longer than wide
    fn stretched(&self, across: usize, down: usize, layers: u32, seed: u32) -> Field {
        let push = self.clouds(3, 3, 0.5, seed + 50);
        let mut all = Field::flat(self.size, 0.0);
        let mut height = 1.0;
        for layer in 0..layers {
            let (across, down) = ((across << layer) as f32, (down << layer) as f32);
            let value = |x: f32, y: f32| 2.0 * hash(x.rem_euclid(across) as u32, y.rem_euclid(down) as u32, seed + layer) - 1.0;
            let next = Field::of(self.size, |x, y| {
                let u = x as f32 / self.size as f32 * across;
                let v = (y as f32 / self.size as f32 + 0.05 * push.at(x as i32, y as i32)) * down;
                let (left, below) = (u.floor(), v.floor());
                let (u, v) = (smooth(0.0, 1.0, u - left), smooth(0.0, 1.0, v - below));
                mix(mix(value(left, below), value(left + 1.0, below), u), mix(value(left, below + 1.0), value(left + 1.0, below + 1.0), u), v)
            });
            all = all.plus(&next, height);
            height *= 0.55;
        }
        all
    }

    /// Poured and worn: stains, pits, fine cracks. It has no joints, since the map draws lines of its own on it.
    fn concrete(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, stains, fine) = (self.clouds(4, 5, 0.55, 131), self.clouds(6, 6, 0.6, 132), self.clouds(60, 3, 0.7, 133));
        let [push_x, push_y] = [134, 135].map(|seed| self.clouds(7, 5, 0.42, seed));
        let cracks = Field::cells(self.size, 5, 5, 1.0, 136, Some((&push_x, &push_y, 0.22)));
        let grain = self.grain(138);
        for at in 0..self.size * self.size {
            let is_cracked = smooth(0.70, 0.75, hash((cracks.whose.points[at] * 9999.0) as u32, 3, 140));
            let crack = (1.0 - smooth(0.0, 0.022, cracks.next.points[at] - cracks.near.points[at])) * is_cracked;
            let pit = smooth(0.75, 1.1, fine.points[at]);
            sheet.height.points[at] = 0.12 * wide.points[at] - 0.12 * crack - 0.10 * pit + 0.02 * fine.points[at];
            sheet.value.points[at] = 0.22 * wide.points[at] + 0.20 * grain.points[at] + 0.11 * fine.points[at]
                - 0.35 * crack
                - 0.25 * pit
                - 0.28 * smooth(0.25, 0.9, stains.points[at]);
            sheet.tone.points[at] = 0.8 * stains.points[at] - 0.4 * wide.points[at];
        }
        sheet
    }

    /// Small stones in tar, worn and stained, with cracks of which some were filled
    fn asphalt(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, worn) = (self.clouds(3, 5, 0.55, 141), self.clouds(9, 5, 0.6, 142));
        let [push_x, push_y] = [143, 144].map(|seed| self.clouds(6, 5, 0.42, seed));
        let cracks = Field::cells(self.size, 4, 4, 1.0, 145, Some((&push_x, &push_y, 0.24)));
        let (rough, grain) = (self.clouds(110, 2, 0.7, 146), self.grain(149));
        for at in 0..self.size * self.size {
            let is_filled = hash((cracks.whose.points[at] * 9999.0) as u32, 4, 147);
            let edge = cracks.next.points[at] - cracks.near.points[at];
            let filled = (1.0 - smooth(0.010, 0.018, edge)) * smooth(0.70, 0.75, is_filled);
            let open = (1.0 - smooth(0.0, 0.010, edge)) * smooth(0.35, 0.3, is_filled);
            let stain = smooth(0.35, 0.95, worn.points[at]);
            sheet.height.points[at] = 0.12 * wide.points[at] + 0.03 * rough.points[at] + 0.02 * filled - 0.12 * open;
            sheet.value.points[at] = 0.22 * wide.points[at] + 0.16 * worn.points[at] + 0.13 * rough.points[at] + 0.16 * grain.points[at]
                - 0.32 * stain
                - 0.30 * filled
                - 0.40 * open;
            sheet.tone.points[at] = 0.6 * worn.points[at] - 0.4 * wide.points[at];
        }
        self.scatter(&mut sheet, Stones { count: 5000, sizes: [0.13, 0.3], steep: 2.0, round: 0.7, value: [-0.3, 0.5], tone: [-0.6, 0.9], seed: 148 }, |at| {
            smooth(-0.7, 0.7, worn.points[at])
        });
        sheet
    }

    /// The floor of a wood: needles that lie across each other, leaves of last year on them, twigs, and the black earth that they have become. The tone is from rotten to dry.
    fn litter(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, crumbs, grain) = (self.clouds(3, 4, 0.5, 151), self.clouds(36, 4, 0.6, 152), self.grain(153));
        for at in 0..self.size * self.size {
            sheet.height.points[at] = 0.35 * wide.points[at] + 0.08 * crumbs.points[at];
            sheet.value.points[at] = -0.3 + 0.2 * crumbs.points[at] + 0.08 * grain.points[at];
            sheet.tone.points[at] = -0.7 + 0.3 * crumbs.points[at];
        }
        let heaps = self.clouds(6, 4, 0.55, 154).levelled();
        let mut dice = Dice::new(155);
        let somewhere = |dice: &mut Dice| [dice.part() * self.size as f32, dice.part() * self.size as f32];
        for _ in 0..26000 {
            let at = somewhere(&mut dice);
            let (turn, bright) = (dice.between(0.0, std::f32::consts::TAU), dice.between(-0.2, 0.14));
            sheet.blade(
                at,
                turn,
                dice.between(-0.25, 0.25),
                [self.points(dice.between(0.5, 1.2)), self.points(0.1)],
                0.03,
                [bright, bright],
                dice.between(-0.6, 0.5),
            );
        }
        // A leaf is a blade that is as wide as half its length, and lies in heaps where the wind leaves it.
        for _ in 0..15000 {
            let at = somewhere(&mut dice);
            if dice.part() > 0.12 + 0.88 * smooth(-0.7, 1.1, heaps.points[sheet.height.place(at[0] as i32, at[1] as i32)]) {
                continue;
            }
            let (long, bright) = (dice.size(0.35, 0.95, 1.2), dice.between(-0.22, 0.2));
            let tone = if dice.part() < 0.14 { dice.between(1.1, 1.9) } else { dice.between(-0.5, 0.8) };
            sheet.blade(
                at,
                dice.between(0.0, std::f32::consts::TAU),
                dice.between(-0.8, 0.8),
                [self.points(long), self.points(0.5 * long)],
                0.07,
                [bright - 0.06, bright + 0.08],
                tone,
            );
        }
        for _ in 0..90 {
            let at = somewhere(&mut dice);
            let long = dice.size(1.2, 4.5, 1.5);
            sheet.blade(
                at,
                dice.between(0.0, std::f32::consts::TAU),
                dice.between(-0.5, 0.5),
                [self.points(long), self.points(0.16)],
                0.16,
                [-0.34, -0.16],
                -0.4,
            );
        }
        sheet.shade(self.points(0.5) as usize, 0.09);
        sheet
    }
}
