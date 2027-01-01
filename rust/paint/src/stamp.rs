//! What is laid onto a picture piece by piece: stones, blades of grass, cracks. What lies higher covers what lies lower.

use crate::field::{Dice, Field, mix, smooth};

/// A picture while it is drawn
#[derive(Clone)]
pub struct Sheet {
    pub height: Field,
    /// How bright, 0 is the middle
    pub value: Field,
    /// How far of another colour: what that is says the kind of ground
    pub tone: Field,
}

#[derive(Clone, Copy)]
pub struct Stone {
    pub x: f32,
    pub y: f32,
    /// In points
    pub radius: f32,
    /// Its top above the ground, in units of the map
    pub rise: f32,
    pub value: f32,
    pub tone: f32,
}

impl Sheet {
    pub fn new(size: usize) -> Sheet {
        let empty = || Field::flat(size, 0.0);
        Sheet { height: empty(), value: empty(), tone: empty() }
    }

    /// A stone with some flat sides, half in the ground. `round` from 0 (broken) to 1 (from a river)
    pub fn stone(&mut self, dice: &mut Dice, stone: Stone, round: f32) {
        let Stone { x, y, radius, rise, value, tone } = stone;
        let base = self.height.at(x as i32, y as i32) - 0.25 * rise;
        let rise = 1.25 * rise;
        let turn = dice.between(0.0, std::f32::consts::TAU);
        let narrow = dice.between(0.62, 1.0);
        let sides: Vec<[f32; 3]> = (0..if radius > 2.5 { 7 } else { 5 })
            .map(|side| {
                let turn = turn + (side as f32 + dice.between(-0.35, 0.35)) * std::f32::consts::TAU / if radius > 2.5 { 7.0 } else { 5.0 };
                let steep = dice.between(1.1, 2.6);
                [turn.cos() * steep, turn.sin() * steep / narrow, steep * dice.between(0.75, 1.0)]
            })
            .collect();
        let lean = [dice.between(-0.25, 0.25), dice.between(-0.25, 0.25)];
        let reach = (radius * 1.15).ceil() as i32 + 1;
        let soft = 1.0 / radius.max(0.5);
        for down in -reach..=reach {
            for across in -reach..=reach {
                let (u, v) = ((across as f32 - x.fract()) / radius, (down as f32 - y.fract()) / radius);
                let far = u * u + v * v / (narrow * narrow);
                let flat = sides.iter().fold(1.0f32, |least, [a, b, c]| least.min(c - a * u - b * v)).min(1.0 + lean[0] * u + lean[1] * v);
                let dome = 1.0 - far;
                let top = mix(flat, dome, round);
                if top <= -soft {
                    continue;
                }
                let at = self.height.place(x as i32 + across, y as i32 + down);
                let height = base + rise * top.max(0.0).powf(mix(0.8, 0.5, round));
                let cover = smooth(-soft, soft, top) * smooth(-0.02, 0.06, height - self.height.points[at] + 0.02);
                if cover <= 0.0 {
                    continue;
                }
                let put = |field: &mut Field, new: f32| field.points[at] = mix(field.points[at], new, cover);
                put(&mut self.height, height);
                put(&mut self.value, value + 0.35 * (top - 0.6));
                put(&mut self.tone, tone);
            }
        }
    }

    /// Something low under a cover of snow: a soft hill, whose sides run out. `radius` in points; `form`: how much longer than wide it is, and its turn
    pub fn cushion(&mut self, [x, y]: [f32; 2], radius: f32, [long, turn]: [f32; 2], rise: f32) {
        let reach = (2.0 * radius) as i32 + 1;
        let (sine, cosine) = turn.sin_cos();
        for down in -reach..=reach {
            for across in -reach..=reach {
                let (u, v) = (across as f32 - x.fract(), down as f32 - y.fract());
                let (u, v) = ((u * cosine + v * sine) / (radius * long), (v * cosine - u * sine) / radius * long);
                let at = self.height.place(x as i32 + across, y as i32 + down);
                self.height.points[at] += rise * (-1.5 * (u * u + v * v)).exp();
            }
        }
    }

    /// A blade from its root to its tip, bent. `lengths` in points: how long, how wide. It rises to `rise`.
    pub fn blade(&mut self, [x, y]: [f32; 2], turn: f32, bend: f32, [length, width]: [f32; 2], rise: f32, value: [f32; 2], tone: f32) {
        let steps = (length * 1.3).ceil().max(2.0) as i32;
        let base = self.height.at(x as i32, y as i32);
        let (mut x, mut y) = (x, y);
        for step in 0..steps {
            let k = step as f32 / (steps - 1) as f32;
            let turn = turn + bend * k;
            x += turn.cos() * length / steps as f32;
            y += turn.sin() * length / steps as f32;
            let half = 0.5 * width * (1.0 - k * k * 0.8);
            let height = base + rise * k * (1.6 - 0.6 * k);
            let (left, below) = ((x - half).floor() as i32, (y - half).floor() as i32);
            for row in below..=(y + half).ceil() as i32 {
                for column in left..=(x + half).ceil() as i32 {
                    let far = ((column as f32 - x).powi(2) + (row as f32 - y).powi(2)).sqrt();
                    let cover = (half + 0.5 - far).clamp(0.0, 1.0) * (1.0f32).min(2.0 * half);
                    let at = self.height.place(column, row);
                    if cover <= 0.0 || self.height.points[at] > height + 0.02 {
                        continue;
                    }
                    let put = |field: &mut Field, new: f32| field.points[at] = mix(field.points[at], new, cover);
                    put(&mut self.height, height);
                    put(&mut self.value, mix(value[0], value[1], k));
                    put(&mut self.tone, tone);
                }
            }
        }
    }

    /// Hollows lie in the shade of what stands around them.
    pub fn shade(&mut self, radius: usize, strength: f32) {
        let around = self.height.blurred(radius);
        let hollow = self.height.clone().with(&around, |height, around| height - around).levelled();
        self.value = std::mem::replace(&mut self.value, Field::flat(1, 0.0)).with(&hollow, |value, k| value + strength * k.clamp(-2.5, 1.5));
    }
}
