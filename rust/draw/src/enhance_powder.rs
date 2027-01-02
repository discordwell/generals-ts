//! "Upscaled", pictures: what is thrown up where snow or dust lies. Who drives draws a cloud of powder behind him, a large gun blows it off the ground before its mouth, and a blast throws up more of it, and lumps, and leaves steam over the
//! hole that it has melted. Dust is thinner than powder, has the colour of the ground, hangs in the air for some seconds and goes with the wind. The logic knows nothing of it: a frame tells who has moved and who has fired, and the rest happens here.

use std::collections::BTreeMap;

use paint::field::Dice;

use crate::effects::{ALPHA, Puff};
use crate::enhance_drive::Exhaust;
use crate::enhance_snow::WIND;
use crate::pose::{Vector, add};

/// The number of our own picture of powder among those of effects.rs, far behind the game's
pub const PICTURE: u16 = 126;
/// So many puffs there are at most. From half of them on each vehicle throws up fewer.
const MOST: usize = 1400;
/// Steps of the world in a frame of the logic, 30 a second: below that one throws up nothing, and above the other one it is all there is.
const SPEEDS: [f32; 2] = [0.25, 1.6];
/// From here on what lay on somebody falls off him.
const STARTS: f32 = 0.02;
/// Of dust there are so many puffs beside those of powder, each lasts so many times as long, and the wind carries it so far in a frame.
const LESS: f32 = 0.5;
const HANGS: f32 = 3.2;
const BLOWS: f32 = 0.07;
/// So many frames of the logic steam comes out of a hole.
const STEAMS: u32 = 540;
/// Smoke of an engine, as a part of the light on it. It is gone within a second from the start on and stays low, since smoke that goes on and rises says that somebody is hit.
const SOOT: Vector = [0.17, 0.165, 0.165];
/// When more tanks than these start at once each has less of it, so that an army that sets off does not vanish in it.
const ENGINES: f32 = 16.0;

#[derive(Clone, Copy, Default, Debug)]
struct Grain {
    place: Vector,
    velocity: Vector,
    size: f32,
    /// A frame
    growth: f32,
    alpha: f32,
    /// In frames
    age: f32,
    life: f32,
    turn: f32,
    spin: f32,
    /// What is left of its speed after a frame, and how fast it falls
    drag: f32,
    weight: f32,
    number: u32,
    /// Dust has the colour of its ground, and powder that of snow.
    dust: Option<Vector>,
}

/// Who throws something up, as far as it counts here
#[derive(Clone, Copy, Debug)]
pub struct Mover {
    pub name: (u32, u32),
    pub place: Vector,
    /// Since the frame before
    pub step: Vector,
    /// Half its length
    pub long: f32,
    pub wide: f32,
    pub high: f32,
    /// How much of the snow that lay on him still does, from 0 to 1
    pub snow: f32,
    /// The colour of the dust that he throws up, and how much there is of it, as a part of what sand gives. None: it is snow.
    pub dust: Option<(Vector, f32)>,
}
impl Mover {
    /// How fast he goes over the ground, and where to. Who sinks as a wreck, rises or is set down has no way, and nothing falls to the sides of it.
    fn way(&self) -> (f32, [f32; 2]) {
        let speed = self.step[0].hypot(self.step[1]);
        (speed, [0, 1].map(|k| self.step[k] / speed.max(1e-3)))
    }
}

/// A gun has fired: where its mouth is, which way it points, how long its tube is.
#[derive(Clone, Copy, Debug)]
pub struct Shot {
    pub place: Vector,
    pub way: [f32; 2],
    pub size: f32,
    /// As for a `Mover`
    pub dust: Option<(Vector, f32)>,
}

/// The mouth of a soldier near by, and which way he looks
#[derive(Clone, Copy, Debug)]
pub struct Breath {
    pub place: Vector,
    pub way: [f32; 2],
}

#[derive(Clone, Copy, Debug)]
struct Hole {
    place: Vector,
    size: f32,
    age: u32,
}

pub struct Powder {
    grains: Vec<Grain>,
    holes: Vec<Hole>,
    dice: Dice,
    number: u32,
    /// How much each one has thrown up and not yet given: a puff is a whole one
    owes: BTreeMap<(u32, u32), f32>,
    /// What effects.rs draws
    pub puffs: Vec<Puff>,
    /// The frame of the logic
    logic: u32,
}

impl Default for Powder {
    fn default() -> Powder {
        Powder { grains: Vec::new(), holes: Vec::new(), dice: Dice::new(77), number: 0, owes: BTreeMap::new(), puffs: Vec::new(), logic: 0 }
    }
}

impl Powder {
    fn throw(&mut self, grain: Grain) {
        if self.grains.len() < MOST {
            self.number = self.number % 60000 + 1;
            self.grains.push(Grain { number: self.number, turn: self.dice.between(0.0, 65536.0), spin: self.dice.between(-200.0, 200.0), ..grain });
        }
    }
    fn around(&mut self, size: f32) -> Vector {
        [self.dice.between(-size, size), self.dice.between(-size, size), self.dice.between(-size, size)]
    }

    /// Snow slides off somebody who starts, over his sides and behind him.
    fn shed(&mut self, mover: &Mover) {
        let (speed, way) = mover.way();
        if speed < STARTS || self.dice.part() > 0.9 * mover.snow.sqrt() {
            return;
        }
        let (along, side) = (mover.long * self.dice.between(-0.8, 0.6), self.dice.between(-1.0, 1.0));
        let (aside, big, life) = (0.9 * mover.wide * side, self.dice.between(0.7, 1.3), self.dice.between(14.0, 24.0));
        self.throw(Grain {
            place: [mover.place[0] + way[0] * along - way[1] * aside, mover.place[1] + way[1] * along + way[0] * aside, mover.place[2] + 0.75 * mover.high],
            velocity: [0.55 * mover.step[0] - 0.14 * way[1] * side, 0.55 * mover.step[1] + 0.14 * way[0] * side, 0.02],
            size: 1.5 * big,
            growth: 0.13,
            alpha: if mover.dust.is_some() { 0.3 } else { 0.6 },
            life,
            drag: 0.96,
            weight: 0.022,
            dust: mover.dust.map(|(colour, _)| colour),
            ..Grain::default()
        });
    }

    /// Powder behind somebody who drives, as much as he is large and fast
    fn drive(&mut self, mover: &Mover, crowd: f32) {
        let (speed, way) = mover.way();
        let much = ((speed - SPEEDS[0]) / (SPEEDS[1] - SPEEDS[0])).clamp(0.0, 1.0);
        if much == 0.0 {
            self.owes.remove(&mover.name);
            return;
        }
        let owes = self.owes.entry(mover.name).or_insert(0.5);
        *owes += (0.16 + 0.5 * much) * (mover.wide / 7.0).clamp(0.5, 1.6) * crowd * mover.dust.map_or(1.0, |(_, dusty)| LESS * dusty);
        let count = *owes as u32;
        *owes -= count as f32;
        for _ in 0..count {
            let side = if self.dice.part() < 0.5 { -1.0 } else { 1.0 } * mover.wide * self.dice.between(0.45, 0.95);
            let back = -mover.long * self.dice.between(0.55, 1.05);
            let place = [mover.place[0] + way[0] * back - way[1] * side, mover.place[1] + way[1] * back + way[0] * side, mover.place[2] + 0.8];
            let (wild, big, life) = (self.around(0.10), self.dice.between(0.7, 1.3), self.dice.between(16.0, 30.0));
            let velocity = [mover.step[0] * 0.28 + wild[0], mover.step[1] * 0.28 + wild[1], 0.04 + 0.08 * much + 0.6 * wild[2].abs()];
            if let Some((colour, _)) = mover.dust {
                self.throw(Grain {
                    place,
                    velocity,
                    size: 2.6 * big,
                    growth: 0.20 + 0.12 * much,
                    alpha: 0.13 + 0.10 * much,
                    life: HANGS * life,
                    drag: 0.94,
                    dust: Some(colour),
                    ..Grain::default()
                });
                continue;
            }
            self.throw(Grain {
                place,
                velocity,
                size: 2.2 * big,
                growth: 0.16 + 0.12 * much,
                alpha: 0.3 + 0.25 * much,
                life,
                drag: 0.94,
                weight: 0.006,
                ..Grain::default()
            });
        }
    }

    /// A puff behind a tank that starts
    fn smoke(&mut self, exhaust: &Exhaust, share: f32) {
        if self.dice.part() > share {
            return;
        }
        let place = exhaust.places[(self.dice.part() < 0.5) as usize];
        let (wild, big, life) = (self.around(0.07), self.dice.between(0.8, 1.25), self.dice.between(13.0, 21.0));
        self.throw(Grain {
            place,
            // It hangs back behind who drives away.
            velocity: [wild[0] - 0.12 * exhaust.step[0], wild[1] - 0.12 * exhaust.step[1], 0.07],
            size: 2.4 * big,
            growth: 0.34,
            alpha: 0.7,
            life,
            drag: 0.93,
            dust: Some(SOOT),
            ..Grain::default()
        });
    }

    /// Breath before the mouth of a soldier, who looks this way: once in about three seconds
    fn breathe(&mut self, &Breath { place, way }: &Breath) {
        if self.dice.part() > 0.013 {
            return;
        }
        for number in 0..4 {
            let (far, life) = (1.1 + 0.4 * number as f32, self.dice.between(26.0, 40.0));
            self.throw(Grain {
                place: [place[0] + way[0] * far, place[1] + way[1] * far, place[2]],
                velocity: [way[0] * 0.06, way[1] * 0.06, 0.05],
                size: 0.6 + 0.3 * number as f32,
                growth: 0.11,
                alpha: 0.6 - 0.08 * number as f32,
                life,
                drag: 0.95,
                ..Grain::default()
            });
        }
    }

    /// The air of a shot sweeps the ground before the mouth and to its sides.
    fn blow(&mut self, shot: &Shot) {
        let large = (shot.size / 9.0).clamp(0.6, 1.6);
        for number in 0..(9.0 * large) as u32 {
            let aside = (number as f32 / (8.0 * large) - 0.5) * 2.6;
            let (sine, cosine) = aside.sin_cos();
            let way = [shot.way[0] * cosine - shot.way[1] * sine, shot.way[1] * cosine + shot.way[0] * sine];
            let (fast, far, big) = (self.dice.between(0.35, 0.95) * large, self.dice.between(1.0, 8.0) * large, self.dice.between(0.7, 1.3));
            let (up, life) = (self.dice.between(0.05, 0.2), self.dice.between(18.0, 34.0));
            self.throw(Grain {
                place: [shot.place[0] + way[0] * far, shot.place[1] + way[1] * far, shot.place[2] + 0.7],
                velocity: [way[0] * fast, way[1] * fast, up],
                size: 2.8 * big,
                growth: 0.34,
                alpha: shot.dust.map_or(0.42, |(_, much)| 0.24 * much),
                life: shot.dust.map_or(life, |_| 1.7 * life),
                drag: 0.90,
                weight: if shot.dust.is_some() { 0.0 } else { 0.004 },
                dust: shot.dust.map(|(colour, _)| colour),
                ..Grain::default()
            });
        }
    }

    /// What a tree had carried comes down.
    pub fn fall(&mut self, crown: Vector) {
        for _ in 0..7 {
            let (wild, big, life) = (self.around(4.0), self.dice.between(0.7, 1.4), self.dice.between(28.0, 55.0));
            self.throw(Grain {
                place: [crown[0] + wild[0], crown[1] + wild[1], crown[2] + 1.5 * wild[2]],
                velocity: [0.02 * wild[0], 0.02 * wild[1], -0.08],
                size: 3.2 * big,
                growth: 0.16,
                alpha: 0.6,
                life,
                drag: 0.97,
                weight: 0.014,
                ..Grain::default()
            });
        }
    }

    /// A blast of this radius on dry ground throws up a low ring of dust, which hangs there. The cloud above it is the game's.
    pub fn whirl(&mut self, place: Vector, size: f32, (colour, much): (Vector, f32)) {
        let large = (size / 14.0).clamp(0.4, 3.0);
        for _ in 0..(11.0 * large.min(2.0) * much) as u32 {
            let (turn, out) = (self.dice.between(0.0, std::f32::consts::TAU), self.dice.between(0.35, 0.9) * large);
            let (big, life) = (self.dice.between(0.7, 1.3) * large.sqrt(), self.dice.between(60.0, 110.0));
            self.throw(Grain {
                place: [place[0] + turn.cos() * 0.4 * size, place[1] + turn.sin() * 0.4 * size, place[2] + 1.0],
                velocity: [turn.cos() * out, turn.sin() * out, 0.1],
                size: 3.4 * big,
                growth: 0.34 * large.sqrt(),
                alpha: 0.2,
                life,
                drag: 0.93,
                dust: Some(colour),
                ..Grain::default()
            });
        }
    }

    /// A blast of this radius on snow
    pub fn burst(&mut self, place: Vector, size: f32) {
        let large = (size / 14.0).clamp(0.4, 3.0);
        for number in 0..(26.0 * large.min(2.0)) as u32 {
            let turn = self.dice.between(0.0, std::f32::consts::TAU);
            let is_low = number % 3 == 0;
            let (out, up) = if is_low { (self.dice.between(0.5, 1.1), 0.08) } else { (self.dice.between(0.05, 0.6), self.dice.between(0.5, 1.9)) };
            let (big, life) = (self.dice.between(0.7, 1.3) * large.sqrt(), self.dice.between(26.0, 58.0));
            self.throw(Grain {
                place: [place[0] + turn.cos() * 0.25 * size, place[1] + turn.sin() * 0.25 * size, place[2] + 1.0],
                velocity: [turn.cos() * out * large, turn.sin() * out * large, up * large.sqrt()],
                size: 3.2 * big,
                growth: 0.5 * large.sqrt(),
                alpha: 0.46,
                life,
                drag: 0.92,
                weight: 0.022,
                ..Grain::default()
            });
        }
        self.holes.push(Hole { place, size, age: 0 });
        if self.holes.len() > 24 {
            self.holes.remove(0);
        }
    }

    fn steam(&mut self) {
        let mut holes = std::mem::take(&mut self.holes);
        for hole in &mut holes {
            hole.age += 1;
            let left = 1.0 - hole.age as f32 / STEAMS as f32;
            if hole.age < 25 || self.dice.part() > 0.16 * left {
                continue;
            }
            let (wild, up, life) = (self.around(0.35 * hole.size), self.dice.between(0.10, 0.2), self.dice.between(60.0, 110.0));
            self.throw(Grain {
                place: [hole.place[0] + wild[0], hole.place[1] + wild[1], hole.place[2] + 0.6],
                velocity: [0.03, 0.02, up],
                size: 0.25 * hole.size.min(24.0),
                growth: 0.07,
                alpha: 0.30 * left.sqrt(),
                life,
                drag: 0.995,
                weight: 0.0,
                ..Grain::default()
            });
        }
        holes.retain(|hole| hole.age < STEAMS);
        self.holes = holes;
    }

    /// The logic has come to this frame, one or some after the last one, or to none: it stands still. `light` is the light on level ground.
    pub fn go_on(&mut self, logic: u32, mut movers: Vec<Mover>, shots: &[Shot], breaths: &[Breath], exhausts: &[Exhaust], light: Vector) {
        let passed = logic.wrapping_sub(self.logic);
        self.logic = logic;
        if passed == 0 {
            self.stand();
            return;
        }
        let frames = passed.min(45) as f32;
        for mover in &mut movers {
            mover.step = mover.step.map(|k| k / frames);
            mover.place = std::array::from_fn(|k| mover.place[k] - mover.step[k] * frames);
        }
        for frame in 0..frames as u32 {
            movers.iter_mut().for_each(|mover| mover.place = add(mover.place, mover.step));
            self.step(&movers, if frame == 0 { shots } else { &[] });
            breaths.iter().for_each(|breath| self.breathe(breath));
            exhausts.iter().for_each(|exhaust| self.smoke(exhaust, (ENGINES / exhausts.len() as f32).min(1.0)));
        }
        self.show(light);
    }

    fn step(&mut self, movers: &[Mover], shots: &[Shot]) {
        for grain in &mut self.grains {
            grain.velocity = [grain.velocity[0] * grain.drag, grain.velocity[1] * grain.drag, grain.velocity[2] * grain.drag - grain.weight];
            grain.place = add(grain.place, grain.velocity);
            if grain.dust.is_some() {
                grain.place = add(grain.place, [BLOWS * WIND[0], BLOWS * WIND[1], 0.008]);
            }
            grain.size += grain.growth;
            grain.growth *= 0.965;
            grain.turn += grain.spin;
            grain.age += 1.0;
        }
        self.grains.retain(|grain| grain.age < grain.life);
        let crowd = (2.0 - 2.0 * self.grains.len() as f32 / MOST as f32).clamp(0.0, 1.0) * (60.0 / movers.len().max(1) as f32).clamp(0.15, 1.0);
        movers.iter().filter(|mover| mover.snow > 0.0).for_each(|mover| self.shed(mover));
        movers.iter().for_each(|mover| self.drive(mover, crowd));
        shots.iter().for_each(|shot| self.blow(shot));
        self.steam();
    }

    /// From one picture to the next nothing moves.
    fn stand(&mut self) {
        self.puffs.iter_mut().for_each(|puff| (puff.step, puff.growth, puff.turned, puff.was) = ([0.0; 3], 0.0, 0, puff.colour));
    }

    fn show(&mut self, light: Vector) {
        // Whiter than the light of a low sun
        let bright = light.iter().sum::<f32>() / 3.0;
        let colour: [u8; 3] = std::array::from_fn(|k| ((0.35 * light[k] + 0.65 * bright) * [1.1, 1.14, 1.2][k] * 255.0).min(255.0) as u8);
        self.puffs.clear();
        self.puffs.extend(self.grains.iter().map(|grain| {
            let alpha = |age: f32| (255.0 * grain.alpha * (age / 3.0).clamp(0.3, 1.0) * (1.0 - age / grain.life)) as u8;
            let colour = grain.dust.map_or(colour, |dust| std::array::from_fn(|k| (dust[k] * light[k] * 1.06 * 255.0).min(255.0) as u8));
            Puff {
                place: grain.place,
                size: grain.size,
                step: if grain.age == 0.0 { [0.0; 3] } else { grain.velocity },
                growth: if grain.age == 0.0 { 0.0 } else { grain.growth },
                colour: [colour[0], colour[1], colour[2], alpha(grain.age)],
                was: [colour[0], colour[1], colour[2], alpha((grain.age - 1.0).max(0.0))],
                turn: grain.turn.rem_euclid(65536.0) as u16,
                turned: grain.spin as i16,
                picture: PICTURE,
                way: ALPHA,
                marks: 0,
                tremble: grain.number as f32,
            }
        }));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn who_stands_throws_nothing_up_and_a_crowd_has_an_end() {
        let mut powder = Powder::default();
        let stands = Mover { name: (1, 1), place: [0.0; 3], step: [0.0; 3], long: 10.0, wide: 7.0, high: 9.0, snow: 0.0, dust: None };
        let mut go_on = |logic: u32, movers: Vec<Mover>| {
            powder.go_on(logic, movers, &[], &[], &[], [1.0; 3]);
            powder.puffs.len()
        };
        assert_eq!((0..90).map(|frame| go_on(frame + 1, vec![stands])).sum::<usize>(), 0);
        // A wreck that sinks with sand on it, and a load that is set down: a bright spot hung over the middle of each.
        for down in [-0.1, -2.0] {
            let sinks = Mover { step: [0.0, 0.0, down], snow: 1.0, ..stands };
            assert_eq!((90..180).map(|frame| go_on(frame + 1, vec![sinks])).sum::<usize>(), 0);
        }
        assert!((180..270).map(|frame| go_on(frame + 1, vec![Mover { step: [0.1, 0.0, 0.0], snow: 1.0, ..stands }])).sum::<usize>() > 0);
        let crowd: Vec<Mover> = (0..2000).map(|number| Mover { name: (number, 1), step: [2.0, 0.0, 0.0], ..stands }).collect();
        let many = (270..360).map(|frame| go_on(frame + 1, crowd.clone())).max().unwrap();
        assert!(many > 300 && many <= MOST, "{many}");
        assert_eq!(go_on(420, Vec::new()), 0);
    }
    #[test]
    fn an_army_that_sets_off_smokes_little_and_for_less_than_a_second() {
        let starts = |tanks: usize| {
            let (mut powder, engine) = (Powder::default(), Exhaust { places: [[0.0, 0.0, 5.0]; 2], step: [1.5, 0.0, 0.0] });
            let mut go_on = |logic: u32, tanks: usize| {
                powder.go_on(logic, Vec::new(), &[], &[], &vec![engine; tanks], [1.0; 3]);
                assert!(powder.puffs.iter().all(|puff| puff.place[2] < 8.0 && puff.colour[0] < 50), "low and dark");
                powder.puffs.len()
            };
            let most = (1..=8).map(|logic| go_on(logic, tanks)).max().unwrap();
            assert_eq!((9..=30).map(|logic| go_on(logic, 0)).last(), Some(0));
            most
        };
        let (one, thousand) = (starts(1), starts(1000));
        assert!((4..=8).contains(&one) && thousand <= 160, "{one} {thousand}");
    }
}
