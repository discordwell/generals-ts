/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to Rust and changed: Particle::update of ParticleSys.cpp.

//! Particles that move by themselves: whoever has made one says once what it is like, and it goes on by the original's own steps, one for each frame of the logic. They are not moved in the vertex shader, since those that
//! one sees through have to be sorted, and that needs their places here. A step of 10,000 takes 0.3 ms, in the worker that does nothing but draw.

use std::collections::BTreeMap;

use crate::effects::{ADD, BAND, BEGINS, HEAT, Joint, MULTIPLY, Puff};
use crate::format::Plain;
use crate::pose::Vector;

/// Of a particle that does not die by itself
pub const NEVER: u32 = u32::MAX;
const KEYS: usize = 8;

/// A particle as it is now. From `velocity` on it is the row that particlesys.ts has of it.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Particle {
    /// Whoever is born later has a higher one.
    pub number: u32,
    /// It dies with this step from now on.
    pub left: u32,
    /// In steps
    pub age: u32,
    /// Its picture, way of blending and marks, as in the last words of a `Puff`
    pub look: u32,
    pub alpha_key: u32,
    pub colour_key: u32,
    /// Those of one system make a band, if they are marked for it.
    pub system: u32,
    pub personality: u32,
    pub drift: Vector,
    pub gravity: f32,
    /// Its upper side points away from where it comes from.
    pub is_turned_to_emitter: u32,
    /// Its system has so many that not all are shown: `MOST`.
    pub is_in_crowd: u32,
    /// Its colour in the last frame that was shown
    pub shown_colour: [u8; 4],
    pub spare: u32,

    pub velocity: Vector,
    pub place: Vector,
    pub angle: f32,
    pub angular_rate: f32,
    pub size: f32,
    pub size_rate: f32,
    pub alpha: f32,
    pub alpha_rate: f32,
    pub colour: Vector,
    pub colour_rate: Vector,
    pub velocity_damping: f32,
    pub angular_damping: f32,
    pub size_rate_damping: f32,
    pub colour_scale: f32,
    pub wind_randomness: f32,
    pub emitter: Vector,
    /// When the next key comes, 0 behind the last
    pub alpha_frame: f32,
    pub colour_frame: f32,
    /// Place and size in the last frame that was shown
    pub shown: Vector,
    pub shown_size: f32,
    /// Value and frame
    pub alpha_keys: [[f32; 2]; KEYS],
    /// Red, green, blue and frame
    pub colour_keys: [[f32; 4]; KEYS],
}
impl Plain for Particle {}

fn clamp(value: f32) -> f32 {
    if value < 0.0 {
        0.0
    } else if value > 1.0 {
        1.0
    } else {
        value
    }
}
/// As `DX8Wrapper::Convert_Color_Clamp`
fn byte(value: f32) -> u8 {
    (clamp(value) * 255.0) as u8
}

impl Particle {
    fn way(&self) -> u8 {
        (self.look >> 16) as u8
    }
    fn is_of_band(&self) -> bool {
        (self.look >> 24) as u8 & BAND != 0
    }

    pub fn step(&mut self) {
        // integrate acceleration into velocity
        let [x, y, z] = self.velocity;
        self.velocity = [x * self.velocity_damping, y * self.velocity_damping, (z + self.gravity) * self.velocity_damping];

        // integrate velocity into position
        for k in 0..3 {
            self.place[k] += self.velocity[k] + self.drift[k];
        }

        // update orientation
        self.angle += self.angular_rate;
        self.angular_rate *= self.angular_damping;
        if self.is_turned_to_emitter != 0 {
            // adjust the up position back towards the particle
            self.angle = angle_from_up(self.place[0] - self.emitter[0], self.place[1] - self.emitter[1]) + std::f32::consts::PI;
        }

        // update size
        self.size += self.size_rate;
        self.size_rate *= self.size_rate_damping;

        self.age += 1;
        let age = self.age as f32;
        if self.way() != ADD {
            let mut alpha = self.alpha + self.alpha_rate;
            if self.alpha_frame != 0.0 {
                if age >= self.alpha_frame {
                    alpha = self.alpha_keys[self.alpha_key as usize % KEYS][0];
                    self.alpha_key += 1;
                    self.compute_alpha_rate();
                }
            } else {
                self.alpha_rate = 0.0;
            }
            self.alpha = clamp(alpha);
        }

        let colour = [0, 1, 2].map(|k| self.colour[k] + self.colour_rate[k]);
        if self.colour_frame != 0.0 {
            if age >= self.colour_frame {
                // can't set, because of colorscale
                self.colour_key += 1;
                self.compute_colour_rate();
            }
        } else {
            self.colour_rate = [0.0; 3];
        }
        let [red, green, blue] = colour.map(|value| value + self.colour_scale);
        // The C++ asks for red once more, so green can go below 0.
        self.colour = [clamp(red), if green > 1.0 { 1.0 } else { green }, clamp(blue)];
    }

    fn compute_alpha_rate(&mut self) {
        let key = self.alpha_key as usize;
        let [value, frame] = self.alpha_keys.get(key).copied().unwrap_or_default();
        self.alpha_frame = frame;
        self.alpha_rate = if frame == 0.0 { 0.0 } else { (value - self.alpha_keys[key - 1][0]) / (frame - self.alpha_keys[key - 1][1]) };
    }

    fn compute_colour_rate(&mut self) {
        let key = self.colour_key as usize;
        let to = self.colour_keys.get(key).copied().unwrap_or_default();
        self.colour_frame = to[3];
        self.colour_rate = [0, 1, 2].map(|k| if to[3] == 0.0 { 0.0 } else { (to[k] - self.colour_keys[key - 1][k]) / (to[3] - self.colour_keys[key - 1][3]) });
    }

    fn colour_bytes(&self) -> [u8; 4] {
        [byte(self.colour[0]), byte(self.colour[1]), byte(self.colour[2]), byte(self.alpha)]
    }
    /// Its colour when nobody sees it: in the frame before its first and in that behind its last one. Between those and it, it comes and goes evenly.
    fn unseen(&self, colour: [u8; 4]) -> [u8; 4] {
        let [r, g, b, alpha] = colour;
        match self.way() {
            ADD => [0, 0, 0, alpha],
            MULTIPLY => colour, // White would still show its picture.
            _ => [r, g, b, 0],
        }
    }
    fn step_by(&mut self, steps: u32) {
        (self.shown, self.shown_size, self.shown_colour) = (self.place, self.size, self.colour_bytes());
        for _ in 0..steps {
            self.step();
        }
    }
    fn way_gone(&self) -> Vector {
        [0, 1, 2].map(|k| self.place[k] - self.shown[k])
    }

    fn puff(&self, steps: u32) -> Puff {
        let turned = if self.is_turned_to_emitter != 0 { 0.0 } else { self.angular_rate * TURN * steps as f32 };
        let turn = self.angle * TURN;
        Puff {
            place: self.place,
            size: self.size,
            step: self.way_gone(),
            growth: self.size - self.shown_size,
            colour: self.colour_bytes(),
            was: self.shown_colour,
            turn: (if turn < 0.0 { turn + STEP } else { turn }) as i32 as u16,
            turned: turned as i32 as i16,
            picture: self.look as u16,
            way: self.way(),
            marks: (self.look >> 24) as u8,
            tremble: if self.way() == HEAT { 0.0 } else { self.number as f32 },
        }
    }
}

/// `W3DParticleSystemManager::doParticles` makes a byte of an angle: 255 steps for a whole circle, cut off towards 0. Here is more of it behind the point, and below 0 it is a step farther, so that whoever cuts off from
/// above has the same byte.
const STEP: f32 = 256.0;
const TURN: f32 = 255.0 * STEP / std::f32::consts::TAU;

/// `angleBetween` with the upper direction
fn angle_from_up(x: f32, y: f32) -> f32 {
    let length = (x * x + y * y).sqrt();
    if length == 0.0 {
        0.0
    } else if y == 0.0 {
        if x > 0.0 { std::f32::consts::PI } else { 0.0 }
    } else {
        let theta = (y / length).acos();
        if x > 0.0 { theta } else { -theta }
    }
}

/// MAX_POINTS_PER_GROUP: of a system no more than the oldest ones in sight are shown.
const MOST: usize = 512;

/// All that are in the air, in the order of their numbers
#[derive(Default)]
pub struct Particles {
    list: Vec<Particle>,
    /// Systems that have had more than `MOST`: whether there are any left of each, and how many of them have been in sight
    crowds: BTreeMap<u32, (bool, usize)>,
    /// Of those in bands: system and place in the list
    bands: Vec<(u32, u32)>,
    /// Those that are gone in this frame, and were there in the one before
    dying: Vec<Particle>,
}

impl Particles {
    pub fn len(&self) -> usize {
        self.list.len()
    }
    pub fn is_empty(&self) -> bool {
        self.list.is_empty()
    }

    /// So many frames of the logic have gone by since the last time. `gone` are numbers of those that went before their time, in their order.
    pub fn go_on(&mut self, steps: u32, gone: &[u32], born: &[Particle]) {
        let mut gone = gone.iter().peekable();
        let dying = &mut self.dying;
        dying.clear();
        self.list.retain_mut(|particle| {
            while gone.next_if(|&&number| number < particle.number).is_some() {}
            if gone.peek() == Some(&&particle.number) || particle.left <= steps {
                if steps > 0 && particle.is_in_crowd == 0 && !particle.is_of_band() && particle.way() != MULTIPLY {
                    particle.step_by(steps);
                    dying.push(*particle);
                }
                return false;
            }
            if particle.left != NEVER {
                particle.left -= steps;
            }
            particle.step_by(steps);
            true
        });
        self.list.extend(born.iter().map(|particle| {
            let colour = particle.colour_bytes();
            Particle { shown_colour: if particle.age <= steps { particle.unseen(colour) } else { colour }, ..*particle }
        }));
        self.crowds.extend(born.iter().filter(|particle| particle.is_in_crowd != 0).map(|particle| (particle.system, (true, 0))));
    }

    /// Adds how they look now, `steps` after the last time. Of bands only what is in the box counts, whose middle and extent this is (`W3DParticleSystemManager::doParticles`): so they end there, or take a short cut.
    pub fn show(&mut self, steps: u32, [middle, extent]: [Vector; 2], puffs: &mut Vec<Puff>, joints: &mut Vec<Joint>) {
        self.bands.clear();
        self.crowds.retain(|_, (is_there, shown)| {
            *shown = 0;
            std::mem::take(is_there)
        });
        for (at, particle) in self.list.iter().enumerate() {
            let is_in_sight = (0..3).all(|k| (particle.place[k] - middle[k]).abs() <= extent[k] + particle.size);
            if let Some((is_there, shown)) = self.crowds.get_mut(&particle.system) {
                *is_there = true;
                // Only who is in sight counts.
                *shown += is_in_sight as usize;
                if !is_in_sight || *shown > MOST {
                    continue;
                }
            }
            if !particle.is_of_band() {
                puffs.push(particle.puff(steps));
            } else if is_in_sight {
                self.bands.push((particle.system, at as u32));
            }
        }
        puffs.extend(self.dying.iter().map(|particle| {
            let puff = particle.puff(steps);
            Puff { colour: particle.unseen(puff.was), ..puff }
        }));
        self.bands.sort_unstable();
        // `StreakRendererClass::RenderStreak`: as broad as they are, and the picture lies on it there and back.
        for band in self.bands.chunk_by(|a, b| a.0 == b.0) {
            if let &[(_, at)] = band {
                puffs.push(self.list[at as usize].puff(steps)); // One alone is a point like others.
                continue;
            }
            for (number, &(_, at)) in band.iter().enumerate() {
                let particle = &self.list[at as usize];
                let is_end = number == 0 || number == band.len() - 1;
                joints.push(Joint {
                    place: particle.place,
                    width: 2.0 * particle.size,
                    step: particle.way_gone(),
                    along: if is_end { 0.0 } else { (self.list[band[number + 1].1 as usize].personality & 1) as f32 },
                    colour: particle.colour_bytes(),
                    flow: 0.0,
                    picture: particle.look as u16,
                    way: particle.way(),
                    marks: if number == 0 { BEGINS } else { 0 },
                    was: particle.shown_colour,
                    growth: 2.0 * (particle.size - particle.shown_size),
                });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn they_go_on_until_they_die_or_are_taken() {
        let one = |number: u32, left: u32| Particle {
            number,
            left,
            velocity: [1.0, 0.0, 0.0],
            velocity_damping: 0.5,
            gravity: -2.0,
            size: 1.0,
            size_rate: 1.0,
            size_rate_damping: 1.0,
            ..Particle::default()
        };
        let mut all = Particles::default();
        all.go_on(5, &[], &[one(1, 3), one(2, NEVER), one(4, 9), one(5, 2)]);
        all.go_on(2, &[3, 4], &[one(6, 1)]);
        assert_eq!(all.list.iter().map(|particle| (particle.number, particle.left)).collect::<Vec<_>>(), [(1, 1), (2, NEVER), (6, 1)]);
        let (mut puffs, mut joints) = (Vec::new(), Vec::new());
        all.show(2, [[0.0; 3]; 2], &mut puffs, &mut joints);
        assert_eq!((puffs[0].place, puffs[0].step, puffs[0].size, puffs[0].growth), ([0.75, 0.0, -2.5], [0.75, 0.0, -2.5], 3.0, 2.0));
        assert!(joints.is_empty());
    }

    // Smoke and fire came and went by the frame of the logic, 30 times a second, on a screen with 120 pictures.
    #[test]
    fn what_is_born_comes_evenly_and_what_dies_goes_evenly() {
        let one = Particle { number: 1, left: 2, look: 2 << 16, alpha: 1.0, alpha_rate: -0.25, alpha_frame: 9.0, colour: [1.0; 3], ..Particle::default() };
        let (mut all, mut joints) = (Particles::default(), Vec::new());
        let mut look = |steps: u32, born: &[Particle]| {
            let mut puffs = Vec::new();
            all.go_on(steps, &[], born);
            all.show(steps, [[0.0; 3], [9.0; 3]], &mut puffs, &mut joints);
            puffs.iter().map(|puff| (puff.was[3], puff.colour[3])).collect::<Vec<_>>()
        };
        // Each frame begins with what the one before has ended with.
        assert_eq!([look(1, &[one]), look(1, &[]), look(1, &[]), look(1, &[])], [vec![(0, 255)], vec![(255, 191)], vec![(191, 0)], vec![]]);
    }

    #[test]
    fn a_trail_leaves_out_what_is_out_of_sight() {
        let point =
            |number: u32, x: f32| Particle { number, left: 9, system: 7, look: (BAND as u32) << 24, place: [x, 0.0, 0.0], size: 1.0, ..Particle::default() };
        let mut all = Particles::default();
        all.go_on(0, &[], &[point(1, 0.0), point(2, 500.0), point(3, 20.0), point(4, 101.0)]);
        let (mut puffs, mut joints) = (Vec::new(), Vec::new());
        all.show(0, [[0.0; 3], [100.0; 3]], &mut puffs, &mut joints);
        assert_eq!(joints.iter().map(|joint| joint.place[0]).collect::<Vec<_>>(), [0.0, 20.0, 101.0]);
    }

    #[test]
    fn of_a_crowd_those_count_that_are_in_sight() {
        let one = |number: u32| Particle {
            number,
            left: NEVER,
            system: 3,
            is_in_crowd: (number > MOST as u32) as u32,
            place: [if number <= 300 { 500.0 } else { 0.0 }, 0.0, 0.0],
            ..Particle::default()
        };
        let mut all = Particles::default();
        all.go_on(0, &[], &(1..=900).map(one).collect::<Vec<_>>());
        let mut shown = |extent: f32| {
            let mut puffs = Vec::new();
            all.show(0, [[0.0; 3], [extent; 3]], &mut puffs, &mut Vec::new());
            puffs.len()
        };
        // The first 300 are out of sight, and a picture in which nobody is seen does not make them forgotten.
        assert_eq!([shown(100.0), shown(-1.0), shown(100.0), shown(1000.0)], [512, 0, 512, 512]);
    }

    #[test]
    fn a_trail_of_which_one_point_is_in_sight_is_seen_as_a_point() {
        let point =
            |number: u32, x: f32| Particle { number, left: 9, system: 7, look: (BAND as u32) << 24, place: [x, 0.0, 0.0], size: 1.0, ..Particle::default() };
        let mut all = Particles::default();
        all.go_on(0, &[], &[point(1, 30.0), point(2, 500.0)]);
        let (mut puffs, mut joints) = (Vec::new(), Vec::new());
        all.show(0, [[0.0; 3], [100.0; 3]], &mut puffs, &mut joints);
        assert_eq!((puffs.iter().map(|puff| puff.place[0]).collect::<Vec<_>>(), joints.len()), (vec![30.0], 0));
    }

    #[test]
    fn an_angle_is_cut_off_as_the_original_does_it() {
        let step = |angle: f32| Particle { angle, ..Particle::default() }.puff(1).turn >> 8;
        // (unsigned char)(angle * 255 / (2 * PI)) of the C++, for three circles there and back
        for angle in (-2000..2000).map(|k| k as f32 * 0.01) {
            let steps = angle * 255.0 / std::f32::consts::TAU;
            if (steps - steps.round()).abs() > 0.01 {
                assert_eq!(step(angle), steps as i32 as u8 as u16, "{angle}");
            }
        }
    }

    #[test]
    fn colours_go_from_key_to_key() {
        let mut keys = [[0.0; 2]; KEYS];
        keys[..3].copy_from_slice(&[[0.0, 0.0], [1.0, 4.0], [0.0, 6.0]]);
        let mut particle = Particle { alpha_keys: keys, alpha_key: 1, look: 2 << 16, ..Particle::default() };
        particle.compute_alpha_rate();
        let alphas: Vec<f32> = (0..7).map(|_| (particle.step(), particle.alpha).1).collect();
        assert_eq!(alphas, [0.25, 0.5, 0.75, 1.0, 0.5, 0.0, 0.0]);
    }
}
