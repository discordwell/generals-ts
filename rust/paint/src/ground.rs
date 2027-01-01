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
    Rock,
    Cliff,
    Grass,
    Tufts,
    Snow,
    SnowyRock,
    Concrete,
    Asphalt,
    Cobbles,
    Thaw,
}

pub const KINDS: [Kind; 14] = [
    Kind::Sand,
    Kind::Dunes,
    Kind::Earth,
    Kind::Gravel,
    Kind::Rock,
    Kind::Cliff,
    Kind::Grass,
    Kind::Tufts,
    Kind::Snow,
    Kind::SnowyRock,
    Kind::Concrete,
    Kind::Asphalt,
    Kind::Cobbles,
    Kind::Thaw,
];

impl Kind {
    /// How much of the map a picture covers, in units: a soldier is about 10 high, a cell is 10 wide.
    pub fn extent(self) -> f32 {
        match self {
            Kind::Cobbles => 60.0,
            Kind::Concrete | Kind::Asphalt => 80.0,
            Kind::Cliff | Kind::SnowyRock => 120.0,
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
        Kind::Rock => brush.rock(),
        Kind::Cliff => brush.cliff(),
        Kind::Grass => brush.grass(),
        Kind::Tufts => brush.tufts(),
        Kind::Snow => brush.snow(),
        Kind::SnowyRock => brush.snowy_rock(),
        Kind::Concrete => brush.concrete(),
        Kind::Asphalt => brush.asphalt(),
        Kind::Cobbles => brush.cobbles(),
        Kind::Thaw => brush.thaw(),
    };
    finish(sheet, brush.unit)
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
        let where_waves = self.clouds(3, 3, 0.5, 14).map(|k| smooth(-0.25, 0.55, k));
        let (waves, small) = (self.waves(23.0, [&push_x, &push_y], 1.2), self.waves(61.0, [&push_y, &push_x], 0.8));
        let (grain, dust) = (self.grain(16), self.clouds(26, 4, 0.6, 17));
        for at in 0..self.size * self.size {
            let strong = wind * where_waves.points[at];
            let wave = waves.points[at] * strong + 0.14 * small.points[at] * wind * (1.0 - 0.6 * strong);
            sheet.height.points[at] = 0.6 * wide.points[at] + 0.09 * dust.points[at] + 0.26 * wave;
            sheet.value.points[at] = 0.15 * grain.points[at] + 0.13 * dust.points[at] + 0.10 * wide.points[at] + 0.26 * wave;
            sheet.tone.points[at] = 0.3 * dust.points[at] - 0.3 * wide.points[at];
        }
        let flats = self.clouds(5, 4, 0.6, 18);
        self.scatter(&mut sheet, Stones { count: 2600, sizes: [0.18, 0.8], steep: 2.2, round: 0.4, value: [-0.5, 0.35], tone: [0.2, 1.3], seed: 19 }, |at| {
            0.05 + 0.9 * smooth(0.0, 0.55, flats.points[at])
        });
        self.scatter(&mut sheet, Stones { count: 110, sizes: [0.7, 1.9], steep: 2.0, round: 0.15, value: [-0.35, 0.25], tone: [0.3, 1.2], seed: 20 }, |at| {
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

    /// Dry earth: clods, cracks where it was wet, small stones, some dead roots
    fn earth(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(3, 5, 0.55, 41);
        let lumps = self.clouds(20, 5, 0.58, 42);
        let [push_x, push_y] = [43, 44].map(|seed| self.clouds(8, 3, 0.45, seed));
        let plates = Field::cells(self.size, 15, 15, 0.95, 45, Some((&push_x, &push_y, 0.40)));
        let small = Field::cells(self.size, 41, 41, 0.95, 46, Some((&push_y, &push_x, 0.6)));
        let wet = self.clouds(4, 4, 0.55, 47).map(|k| smooth(0.2, 0.9, k));
        let grain = self.grain(48);
        for at in 0..self.size * self.size {
            let gap = |cells: &crate::field::Cells, wide: f32| 1.0 - smooth(0.0, wide, cells.next.points[at] - cells.near.points[at]);
            let crack = (gap(&plates, 0.10) + 0.45 * gap(&small, 0.16)) * wet.points[at];
            let clod = lumps.points[at] * (1.0 - 0.7 * wet.points[at]);
            sheet.height.points[at] = 0.55 * wide.points[at] + 0.42 * clod - 0.22 * crack + 0.08 * (plates.whose.points[at] - 0.5) * wet.points[at];
            sheet.value.points[at] = 0.30 * clod + 0.14 * grain.points[at] - 0.30 * crack
                + 0.22 * wide.points[at]
                + 0.20 * (plates.whose.points[at] - 0.5) * wet.points[at]
                + 0.10 * wet.points[at];
            sheet.tone.points[at] = 0.5 * wide.points[at] + 0.3 * clod - 0.4 * wet.points[at];
        }
        self.scatter(&mut sheet, Stones { count: 3800, sizes: [0.22, 1.6], steep: 2.2, round: 0.25, value: [-0.35, 0.5], tone: [0.2, 1.4], seed: 49 }, |at| {
            (1.0 - wet.points[at]) * smooth(-0.5, 0.6, wide.points[at])
        });
        sheet.shade(self.points(0.6) as usize, 0.14);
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

    /// Bare rock that lies flat: shelves that weather has taken down one below the other, cracks through them, rubble at their feet
    fn rock(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(4, 6, 0.56, 61);
        let [push_x, push_y] = [62, 63].map(|seed| self.clouds(6, 4, 0.45, seed));
        let plates = Field::cells(self.size, 7, 9, 1.0, 64, Some((&push_x, &push_y, 0.30)));
        let parts = Field::cells(self.size, 22, 30, 1.0, 65, Some((&push_y, &push_x, 0.35)));
        let (rough, veins) = (self.clouds(24, 5, 0.66, 66), Field::backs(self.size, 9, 4, 0.55, 67));
        let grain = self.grain(68);
        for at in 0..self.size * self.size {
            let gap = |cells: &crate::field::Cells, wide: f32| 1.0 - smooth(0.0, wide, cells.next.points[at] - cells.near.points[at]);
            let some = |cells: &crate::field::Cells, seed: u32| hash((cells.whose.points[at] * 9999.0) as u32, 1, seed);
            // Each plate of the rock has its shelves a little higher or lower than the next one.
            let level = 3.2 * wide.points[at] + 0.9 * plates.whose.points[at] + 0.25 * some(&parts, 71) + 0.10 * rough.points[at];
            let (shelf, inside) = (level.floor(), level - level.floor());
            let foot = 1.0 - smooth(0.0, 0.16, inside);
            let (deep, fine) = (gap(&plates, 0.06) * smooth(0.25, 0.35, some(&plates, 72)), gap(&parts, 0.07) * smooth(0.5, 0.6, some(&parts, 69)));
            sheet.height.points[at] = 0.9 * (shelf + smooth(0.0, 0.14, inside)) + 0.30 * inside + 0.20 * rough.points[at] - 0.8 * deep - 0.3 * fine;
            sheet.value.points[at] = 0.34 * (hash((shelf + 20.0) as u32, (plates.whose.points[at] * 9999.0) as u32, 73) - 0.5)
                + 0.16 * (some(&parts, 74) - 0.5)
                + 0.24 * rough.points[at]
                + 0.18 * grain.points[at]
                + 0.18 * smooth(0.6, 1.0, inside)
                - 0.34 * foot
                - 0.55 * deep
                - 0.28 * fine
                + 0.25 * smooth(0.74, 0.95, veins.points[at]);
            sheet.tone.points[at] = 0.8 * (some(&plates, 75) - 0.5) + 0.6 * wide.points[at] + 0.4 * rough.points[at];
        }
        let hollow = sheet.height.clone().with(&sheet.height.blurred(self.points(1.4) as usize), |height, around| around - height);
        self.scatter(
            &mut sheet,
            Stones { count: 15000, sizes: [0.18, 1.5], steep: 2.1, round: 0.08, value: [-0.3, 0.45], tone: [-0.8, 0.9], seed: 70 },
            |at| 0.03 + 0.8 * smooth(0.05, 0.5, hollow.points[at]),
        );
        sheet.shade(self.points(0.8) as usize, 0.2);
        sheet
    }

    /// A wall of layers that lie on each other, some harder than others, with joints from top to bottom. The rows of the picture are heights.
    fn cliff(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let size = self.size as f32;
        let bend = self.clouds(2, 5, 0.5, 81);
        let [push_x, push_y] = [82, 83].map(|seed| self.clouds(6, 5, 0.42, seed));
        let mut dice = Dice::new(84);
        // Layers of all thicknesses: where each begins, how far it stands out, how bright it is
        let mut layers: Vec<[f32; 4]> = Vec::new();
        let mut from = 0.0;
        while from < 1.0 {
            layers.push([from, dice.between(-1.0, 1.0), dice.between(-1.0, 1.0), dice.between(-1.0, 1.0)]);
            from += dice.size(0.018, 0.13, 0.9);
        }
        let blocks = Field::cells(self.size, 9, 13, 1.0, 85, Some((&push_x, &push_y, 0.35)));
        let joints = Field::cells(self.size, 9, 2, 0.7, 86, Some((&push_x, &push_y, 0.45)));
        let (rough, runs) = (self.clouds(12, 6, 0.6, 87), self.runs(46, 88));
        let grain = self.grain(89);
        for at in 0..self.size * self.size {
            let y = (at / self.size) as f32 / size;
            let k = y + 0.045 * bend.points[at] + 0.006 * rough.points[at];
            let k = k - k.floor();
            let number = layers.partition_point(|layer| layer[0] <= k) - 1;
            let [begin, out, bright, hue] = layers[number];
            let end = layers.get(number + 1).map_or(1.0, |layer| layer[0]);
            let inside = (k - begin) * size;
            let edge = smooth(0.0, 0.5 * self.unit, inside.min((end - k) * size));
            let face = smooth(0.0, 1.0, (k - begin) / (end - begin));
            let joint = 1.0 - smooth(0.0, 0.13, joints.next.points[at] - joints.near.points[at]);
            let block = blocks.whose.points[at] - 0.5;
            let gap = 1.0 - smooth(0.0, 0.10, blocks.next.points[at] - blocks.near.points[at]);
            sheet.height.points[at] = 1.3 * out * edge + 0.8 * face * edge + 1.6 * block - 1.2 * joint - 0.6 * gap - 0.5 * (1.0 - edge)
                + 0.45 * rough.points[at]
                + 0.35 * runs.points[at];
            sheet.value.points[at] = 0.30 * bright + 0.34 * block - 0.50 * joint - 0.22 * gap - 0.32 * (1.0 - edge)
                + 0.24 * rough.points[at]
                + 0.18 * runs.points[at]
                + 0.18 * grain.points[at];
            sheet.tone.points[at] = 0.8 * hue + 0.5 * rough.points[at] + 0.4 * runs.points[at];
        }
        sheet.shade(self.points(1.4) as usize, 0.24);
        sheet
    }
    /// What water has drawn down a wall
    fn runs(&self, across: usize, seed: u32) -> Field {
        let line = Field::noise(self.size, across, seed);
        let push = self.clouds(5, 3, 0.5, seed + 1);
        let size = self.size as f32;
        Field::of(self.size, |x, y| line.sample(x as f32 + 0.012 * size * push.at(x as i32, y as i32), 0.37 * size)).plus(&push, 0.4)
    }

    /// A meadow from above: blades that lean in tufts, dry ones among them
    fn grass(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(3, 4, 0.5, 91);
        let soil = self.clouds(30, 4, 0.6, 92);
        let [push_x, push_y] = [93, 94].map(|seed| self.clouds(6, 4, 0.5, seed));
        // Each bunch is a few units wide.
        let bunches = Field::cells(self.size, 27, 27, 1.0, 98, Some((&push_x, &push_y, 0.6)));
        let [lean_x, lean_y] = [99, 100].map(|seed| self.clouds(12, 3, 0.6, seed));
        let (dry, lush) = (self.clouds(5, 5, 0.6, 95), self.clouds(6, 4, 0.55, 96));
        let stands = |at: usize| (1.0 - 0.95 * bunches.near.points[at]).max(0.0) * (0.5 + 0.5 * bunches.whose.points[at]) + 0.25 * lush.points[at];
        for at in 0..self.size * self.size {
            sheet.height.points[at] = 0.5 * wide.points[at] + 0.15 * soil.points[at] + 0.9 * stands(at);
            sheet.value.points[at] = -0.5 + 0.2 * soil.points[at];
            sheet.tone.points[at] = 0.6 + 0.3 * soil.points[at];
        }
        let mut dice = Dice::new(97);
        let count = 22 * self.size * self.size / 100;
        for number in 0..count {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            let at = sheet.height.place(x as i32, y as i32);
            let stands = stands(at);
            let late = number as f32 / count as f32;
            if stands < 0.25 * late {
                continue; // The later ones stand where the grass is high.
            }
            let whose = bunches.whose.points[at];
            let is_dry = dice.part() < 0.08 + 0.75 * smooth(0.0, 0.7, dry.points[at] + 0.8 * (whose - 0.5));
            let turn =
                (lean_y.points[at] + 0.5 * bunches.along.points[at]).atan2(lean_x.points[at] + 0.5 * bunches.across.points[at]) + dice.between(-1.2, 1.2);
            let length = self.points(dice.between(0.8, 1.7) * (0.75 + 0.5 * stands));
            let bright = dice.between(-0.22, 0.22) + 0.32 * (stands - 0.4) + 0.30 * (late - 0.5) + if is_dry { 0.22 } else { 0.0 };
            let tone = if is_dry { dice.between(0.9, 2.0) } else { dice.between(-0.6, 0.3) - 0.5 * whose };
            sheet.blade(
                [x, y],
                turn,
                dice.between(-0.8, 0.8),
                [length, self.points(0.19)],
                0.35 + 0.5 * stands + 0.3 * late,
                [bright - 0.55, bright + 0.35],
                tone,
            );
        }
        sheet.shade(self.points(0.8) as usize, 0.14);
        sheet
    }

    /// Sand with dry grass in bunches. The tone is where the grass is.
    fn tufts(&self) -> Sheet {
        let mut sheet = self.sand(0.5);
        sheet.tone = sheet.tone.map(|k| 0.15 * k - 0.6);
        let likes = self.clouds(4, 4, 0.6, 101);
        let mut dice = Dice::new(102);
        for _ in 0..1700 {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            if dice.part() > smooth(-0.45, 0.6, likes.at(x as i32, y as i32)) {
                continue;
            }
            let large = dice.size(0.6, 1.8, 1.2);
            let (fresh, count) = (dice.between(0.5, 1.6), (34.0 + 80.0 * large) as usize);
            for number in 0..count {
                let turn = dice.between(0.0, std::f32::consts::TAU);
                let far = self.points(0.7 * large) * dice.part().sqrt();
                let bright = dice.between(-0.35, 0.25);
                let length = self.points(large * dice.between(0.4, 1.0));
                let rise = 0.9 * large * (0.5 + number as f32 / count as f32);
                sheet.blade(
                    [x + far * turn.cos(), y + far * turn.sin()],
                    turn + dice.between(-1.3, 1.3),
                    dice.between(-0.7, 0.7),
                    [length, self.points(0.18)],
                    rise,
                    [bright - 0.75, bright + 0.1],
                    fresh,
                );
            }
        }
        sheet.shade(self.points(0.7) as usize, 0.14);
        sheet
    }

    /// Snow that the wind has packed: low ridges along it, soft hollows, a glitter
    fn snow(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(3, 4, 0.45, 111);
        let long = self.stretched(4, 14, 4, 112);
        let fine = self.stretched(10, 44, 3, 113);
        let (where_packed, grain) = (self.clouds(3, 3, 0.5, 114).map(|k| smooth(-0.3, 0.5, k)), self.clouds(170, 2, 0.6, 115));
        for at in 0..self.size * self.size {
            let ridge = long.points[at].abs().min(1.0);
            let packed = where_packed.points[at];
            sheet.height.points[at] = 0.9 * wide.points[at] - 0.85 * ridge * (0.25 + 0.75 * packed) + 0.16 * fine.points[at] * packed;
            sheet.value.points[at] = 0.16 * wide.points[at] - 0.24 * ridge * packed + 0.09 * fine.points[at] * packed + 0.04 * grain.points[at];
            sheet.tone.points[at] = -0.7 * wide.points[at] + 0.6 * ridge * packed;
        }
        sheet.shade(self.points(1.4) as usize, 0.10);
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

    /// Snow through which rock comes. The tone is where the rock is.
    fn snowy_rock(&self) -> Sheet {
        let (mut sheet, snow) = (self.cliff(), self.snow());
        let ledge = sheet.height.clone().with(&sheet.height.blurred(self.points(1.5) as usize), |height, around| height - around);
        let deep = self.clouds(4, 5, 0.6, 121);
        for at in 0..self.size * self.size {
            // It lies where the rock below is lower than above.
            let (x, y) = ((at % self.size) as i32, (at / self.size) as i32);
            let up = sheet.height.at(x, y + 2) - sheet.height.at(x, y - 2);
            let cover = smooth(-0.15, 0.35, deep.points[at] + 0.10 - 0.5 * ledge.points[at] - 0.9 * up.clamp(-0.6, 0.6));
            sheet.value.points[at] = mix(0.6 * sheet.value.points[at] - 0.5, 0.75 + 0.3 * snow.value.points[at], cover);
            sheet.tone.points[at] = mix(1.0, -1.0, cover);
            sheet.height.points[at] = mix(sheet.height.points[at], sheet.height.points[at].max(0.0) * 0.5 + 0.8, cover);
        }
        sheet
    }

    /// Thin snow over a meadow: short grass stands out of it in bunches, and here and there the earth is bare. The tone is where the snow is not.
    fn thaw(&self) -> Sheet {
        let mut sheet = self.snow();
        sheet.value = sheet.value.map(|k| 0.35 + 0.6 * k);
        sheet.tone = sheet.tone.map(|_| -0.6);
        let likes = self.clouds(5, 5, 0.62, 162);
        let (thin, earth) = (self.clouds(26, 5, 0.66, 163), self.clouds(40, 3, 0.6, 164));
        for at in 0..self.size * self.size {
            let bare = smooth(0.5, 1.1, thin.points[at] + 0.8 * likes.points[at]);
            sheet.value.points[at] = mix(sheet.value.points[at], -0.45 + 0.25 * earth.points[at], bare);
            sheet.tone.points[at] = mix(sheet.tone.points[at], 0.7, bare);
            sheet.height.points[at] -= 0.22 * bare;
        }
        let [lean_x, lean_y] = [165, 166].map(|seed| self.clouds(14, 3, 0.6, seed));
        let mut dice = Dice::new(161);
        for _ in 0..150_000 {
            let (x, y) = (dice.part() * self.size as f32, dice.part() * self.size as f32);
            let at = sheet.height.place(x as i32, y as i32);
            if dice.part() > smooth(0.05, 1.0, 0.8 * likes.points[at] + 0.55 * thin.points[at]) {
                continue;
            }
            let turn = lean_y.points[at].atan2(lean_x.points[at]) + dice.between(-1.3, 1.3);
            let bright = dice.between(-0.3, 0.25);
            let length = self.points(dice.between(0.7, 1.7));
            sheet.blade(
                [x, y],
                turn,
                dice.between(-0.9, 0.9),
                [length, self.points(0.15)],
                dice.between(0.3, 0.8),
                [bright - 0.45, bright + 0.1],
                dice.between(0.5, 1.5),
            );
        }
        sheet.shade(self.points(0.5) as usize, 0.05);
        sheet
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

    /// Rows of stones that were set by hand, with earth between them
    fn cobbles(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (across, down) = (26usize, 36usize);
        let [push_x, push_y] = [151, 152].map(|seed| self.clouds(12, 4, 0.55, seed));
        let (wide, rough, grain) = (self.clouds(3, 4, 0.5, 153), self.clouds(50, 3, 0.6, 154), self.grain(155));
        for at in 0..self.size * self.size {
            let row = (at / self.size) as f32 / self.size as f32 * down as f32 + 0.10 * push_y.points[at];
            let line = row.floor();
            let line_name = line.rem_euclid(down as f32) as u32;
            let column = (at % self.size) as f32 / self.size as f32 * across as f32
                + 0.5 * (line_name % 2) as f32
                + 0.3 * hash(line_name, 5, 156)
                + 0.09 * push_x.points[at];
            let stone = column.floor();
            let name = stone.rem_euclid(across as f32) as u32;
            let luck = |what: u32| hash(name, line_name, 157 + what);
            let (u, v) = (2.0 * (column - stone) - 1.0, 2.0 * (row - line) - 1.0);
            let (u, v) = (u * mix(1.0, 1.1, luck(0)), v * mix(1.0, 1.1, luck(1)));
            let far = (u.abs().powi(5) + v.abs().powi(5)).powf(0.2);
            let top = 1.0 - smooth(0.70, 0.97, far);
            let bow = 1.0 - 0.35 * (u * u + v * v);
            sheet.height.points[at] = 0.25 * wide.points[at] + top * (0.35 * bow + 0.12 * luck(2)) + 0.04 * rough.points[at];
            sheet.value.points[at] = mix(-0.75 + 0.15 * rough.points[at], 0.6 * (luck(3) - 0.5) + 0.12 * rough.points[at] + 0.12 * bow, top)
                + 0.18 * grain.points[at]
                + 0.12 * wide.points[at];
            sheet.tone.points[at] = mix(1.0, 1.4 * (luck(4) - 0.5), top);
        }
        sheet.shade(self.points(0.35) as usize, 0.12);
        sheet
    }
}
