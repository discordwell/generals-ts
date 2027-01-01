//! Dry ground: sand, dunes and earth that the sun has baked. How the wind and the sun have formed it is most of what one sees of them, so they are calm in colour and have their life from the light.

use std::f32::consts::TAU;

use crate::field::{Dice, Field, smooth};
use crate::ground::{Brush, Stones};
use crate::stamp::Sheet;

/// Waves on a sheet, each way: towards where the wind of a map blows, two to the right and a little more than two down (enhance_snow.rs), 3.2 units from crest to crest.
const RIPPLES: [f32; 2] = [20.0, -24.0];

/// Dunes for a whole map, seen so wide that each is a soft swell: so many of them one after the other on a sheet of `size` points, from about -.5 to .5.
pub fn swells(size: usize, waves: [f32; 2], seed: u32) -> Field {
    let Ripples { form, there } = Brush { size, unit: 1.0 }.ripples(waves, 0.8, seed);
    form.with(&there, |form, there| form * there).blurred(1)
}

/// What the wind has made in loose sand: `form` from -.5 in a trough to .5 on a crest, and how much of it is there
struct Ripples {
    form: Field,
    there: Field,
}

impl Brush {
    /// Ripples of sand: crests that run beside each other for a while, bend, fork and end, as they do where each grain finds its own way. They are the sum of many small packets of waves, each of which nearly knows what the others do;
    /// `wild` from 0 to 1 says how little. Gentle towards the wind, and steep behind the crest.
    fn ripples(&self, waves: [f32; 2], wild: f32, seed: u32) -> Ripples {
        const SMALL: usize = 256;
        let mut dice = Dice::new(seed);
        let long = waves[0].hypot(waves[1]);
        // Points from crest to crest, and how far a packet reaches over the crests and along them
        let (wave, side) = (SMALL as f32 / long, SMALL as f32);
        let [over, along] = [0.8 * wave, 1.7 * wave];
        let reach = (2.4 * along) as i32;
        let sway = Field::clouds(SMALL, 3, 2, 0.5, seed + 1);
        let mut both = [Field::flat(SMALL, 0.0), Field::flat(SMALL, 0.0)];
        for _ in 0..(5.0 * side * side / (over * along * TAU)) as usize {
            let (x, y) = (dice.part() * side, dice.part() * side);
            let turn = waves[1].atan2(waves[0]) + 0.5 * sway.at(x as i32, y as i32) + wild * dice.between(-0.25, 0.25);
            let step = TAU / wave * (1.0 + 0.12 * wild * dice.between(-1.0, 1.0));
            let (sine, cosine) = turn.sin_cos();
            let phase = TAU * (waves[0] * x + waves[1] * y) / side + 9.0 * sway.at(y as i32, x as i32) + wild * dice.between(-2.4, 2.4);
            for v in -reach..=reach {
                for u in -reach..=reach {
                    let (dx, dy) = (u as f32 - x.fract(), v as f32 - y.fract());
                    let (ahead, aside) = (dx * cosine + dy * sine, dy * cosine - dx * sine);
                    let far = (ahead / over).powi(2) + (aside / along).powi(2);
                    if far < 9.0 {
                        let (sine, cosine) = (phase + step * ahead).sin_cos();
                        let (much, at) = ((-0.5 * far).exp(), both[0].place(x as i32 + u, y as i32 + v));
                        both[0].points[at] += much * cosine;
                        both[1].points[at] += much * sine;
                    }
                }
            }
        }
        let usual = (both[0].points.iter().zip(&both[1].points).map(|(a, b)| a * a + b * b).sum::<f32>() / (side * side)).sqrt();
        let scale = side / self.size as f32;
        let mut made = Ripples { form: Field::flat(self.size, 0.0), there: Field::flat(self.size, 0.0) };
        for at in 0..self.size * self.size {
            let (x, y) = ((at % self.size) as f32 * scale, (at / self.size) as f32 * scale);
            let [a, b] = [&both[0], &both[1]].map(|field| field.sample(x, y));
            let k = b.atan2(a) / TAU + 0.5;
            made.form.points[at] = if k < 0.66 { smooth(0.0, 0.66, k) } else { 1.0 - smooth(0.66, 1.0, k) } - 0.5;
            made.there.points[at] = smooth(0.1, 0.8, a.hypot(b) / usual);
        }
        made
    }

    /// Fine sand. The wind has laid ripples in it, here clear ones and there hardly any, and small stones lie together in the flats between.
    pub fn sand(&self, wind: f32) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(3, 4, 0.5, 11);
        let blown = self.clouds(3, 3, 0.45, 14).levelled();
        let ripples = self.ripples(RIPPLES, 0.5, 12);
        let (grain, dust) = (self.grain(16), self.clouds(26, 4, 0.6, 17));
        for at in 0..self.size * self.size {
            let ripple = wind * ripples.there.points[at] * ripples.form.points[at] * (0.25 + 0.75 * smooth(-0.9, 0.6, blown.points[at]));
            sheet.height.points[at] = 0.35 * wide.points[at] + 0.02 * dust.points[at] + 0.30 * ripple;
            sheet.value.points[at] = 0.12 * grain.points[at] + 0.07 * dust.points[at] + 0.10 * wide.points[at] + 0.13 * ripple;
            sheet.tone.points[at] = 0.3 * dust.points[at] - 0.3 * wide.points[at];
        }
        let flats = self.clouds(5, 4, 0.6, 18);
        let likes = |at: usize| smooth(0.3, -1.1, blown.points[at]) * smooth(0.0, 0.55, flats.points[at]);
        self.scatter(&mut sheet, Stones { count: 2600, sizes: [0.16, 0.7], steep: 2.3, round: 0.4, value: [-0.4, 0.25], tone: [0.2, 1.3], seed: 19 }, |at| {
            0.02 + 0.9 * likes(at)
        });
        self.scatter(&mut sheet, Stones { count: 90, sizes: [0.5, 1.3], steep: 2.2, round: 0.15, value: [-0.3, 0.2], tone: [0.3, 1.2], seed: 20 }, likes);
        sheet.shade(self.points(0.6) as usize, 0.08);
        sheet
    }

    /// Loose sand lies deep here, and the wind has free play: ripples twice as large, and everywhere.
    pub fn dunes(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let wide = self.clouds(2, 4, 0.5, 31);
        let blown = self.clouds(3, 3, 0.45, 34).levelled();
        let ripples = self.ripples([11.0, -13.0], 0.35, 32);
        let (grain, dust) = (self.grain(35), self.clouds(26, 4, 0.6, 36));
        for at in 0..self.size * self.size {
            let ripple = ripples.there.points[at] * ripples.form.points[at] * (0.6 + 0.4 * smooth(-0.9, 0.6, blown.points[at]));
            sheet.height.points[at] = 0.3 * wide.points[at] + 0.02 * dust.points[at] + 0.72 * ripple;
            sheet.value.points[at] = 0.12 * grain.points[at] + 0.08 * dust.points[at] + 0.06 * wide.points[at] + 0.07 * ripple;
            sheet.tone.points[at] = 0.3 * dust.points[at] + 0.3 * wide.points[at];
        }
        sheet
    }

    /// Earth that was wet once and that the sun has baked: plates with cracks between them, large ones and in these small ones, each a little higher than its edge; crumbs where it is loose, sand in the hollows, few stones
    pub fn earth(&self) -> Sheet {
        let mut sheet = Sheet::new(self.size);
        let (wide, dust, grain) = (self.clouds(3, 4, 0.5, 41), self.clouds(24, 4, 0.55, 42), self.grain(48));
        let loose = self.clouds(4, 4, 0.5, 47).levelled().map(|k| smooth(-0.4, 0.7, k));
        let [push_x, push_y] = [43, 44].map(|seed| self.clouds(9, 4, 0.5, seed));
        let [large, small] =
            [(15, 45, 0.35), (37, 46, 0.5)].map(|(across, seed, push)| Field::cells(self.size, across, across, 0.9, seed, Some((&push_x, &push_y, push))));
        let crack = |cells: &crate::field::Cells, at: usize, wide: f32| 1.0 - smooth(0.0, wide, cells.next.points[at] - cells.near.points[at]);
        for at in 0..self.size * self.size {
            let hard = 1.0 - loose.points[at];
            let deep = crack(&large, at, 0.075) * hard;
            let fine = crack(&small, at, 0.10) * hard * smooth(0.55, 0.9, hard) * smooth(0.3, 0.7, small.whose.points[at]);
            // The edge of a plate has dried first, and curls up a little.
            let curl = (1.0 - smooth(0.05, 0.4, large.next.points[at] - large.near.points[at])) * hard;
            let plate = (large.whose.points[at] - 0.5) * hard;
            sheet.height.points[at] = 0.35 * wide.points[at] + 0.03 * dust.points[at] + 0.05 * plate + 0.05 * curl - 0.22 * deep - 0.07 * fine;
            sheet.value.points[at] = 0.09 * grain.points[at] + 0.11 * dust.points[at] + 0.14 * wide.points[at] + 0.09 * plate - 0.34 * deep - 0.14 * fine;
            sheet.tone.points[at] = 0.5 * wide.points[at] + 0.3 * dust.points[at] - 0.4 * loose.points[at];
        }
        self.scatter(
            &mut sheet,
            Stones { count: 13000, sizes: [0.13, 0.55], steep: 2.4, round: 0.5, value: [-0.2, 0.14], tone: [-0.3, 0.2], seed: 49 },
            |at| loose.points[at] * loose.points[at],
        );
        self.scatter(&mut sheet, Stones { count: 360, sizes: [0.5, 1.5], steep: 2.4, round: 0.3, value: [-0.22, 0.14], tone: [-0.1, 0.5], seed: 50 }, |at| {
            0.05 + 0.8 * loose.points[at]
        });
        sheet.shade(self.points(0.6) as usize, 0.08);
        sheet
    }
}
