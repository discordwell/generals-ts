//! A frame of the logic, made ready for the pictures between it and the one before: who was where before, whose bones stand how, and all in the order in which it is drawn.

use crate::format::{CASTS, Frame, Light, Unit};
use crate::gl;
use crate::model::Model;
use crate::pose::{Pose, dot};
use crate::store::{Table, round_up};

/// The last two frames, and a third place for the next one, so that nothing is written that the card may still read.
const PLACES: usize = 3;
const UNITS_A_ROW: usize = 256;
const BONES_A_ROW: usize = 1024;
/// Who is farther away than this from where he was has not gone there. `LEAP` of framepacer.ts
const LEAP: f32 = 50.0;
/// In `Instance::before`: the animation has begun with this frame.
const HAS_BEGUN: u32 = 1 << 31;
const NONE: u32 = u32::MAX;

/// What the shader gets of a unit: where everything of it stands.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Instance {
    pub now: u32,
    pub before: u32,
    /// The first bone of the first frame of the animation, or the first bone now
    pub bones: u32,
    /// Bones of a frame, and in the upper half how many frames there are; or the first bone before
    pub more: u32,
}

/// Units of one model, in `Frames::instances`.
#[derive(Clone, Copy, Debug)]
pub struct Group {
    pub model: usize,
    pub first: usize,
    /// From here on one can see through them.
    pub veiled: usize,
    pub end: usize,
}

#[derive(Default)]
struct Place {
    frame: u32,
    units: Vec<Unit>,
    bones: Vec<Pose>,
    /// The first one of each unit, or NONE
    bones_of: Vec<u32>,
}

pub struct Frames {
    places: [Place; PLACES],
    now: usize,
    pub units: Table,
    pub bones: Table,
    /// How many rows of the tables belong to each place
    unit_rows: usize,
    bone_rows: usize,
    pub groups: Vec<Group>,
    pub instances: Vec<Instance>,
    /// Beside `instances`: where each one was and is, and how far it reaches
    pub spheres: Vec<[[f32; 4]; 2]>,
    /// Beside `instances`: who throws a shadow
    pub casts: Vec<bool>,
    pub lights: Vec<Light>,
    order: Vec<u32>,
    starts: Vec<u32>,
    before: Vec<u32>,
    scratch: Vec<Pose>,
    moved: Vec<bool>,
}

impl Default for Frames {
    fn default() -> Frames {
        Frames {
            places: Default::default(),
            now: 0,
            units: Table::new(UNITS_A_ROW as u32 * 4, gl::RGBA32UI),
            bones: Table::new(BONES_A_ROW as u32 * 2, gl::RGBA32UI),
            unit_rows: 0,
            bone_rows: 0,
            groups: Vec::new(),
            instances: Vec::new(),
            spheres: Vec::new(),
            casts: Vec::new(),
            lights: Vec::new(),
            order: Vec::new(),
            starts: Vec::new(),
            before: Vec::new(),
            scratch: Vec::new(),
            moved: Vec::new(),
        }
    }
}

impl Frames {
    pub fn number(&self) -> u32 {
        self.places[self.now].frame
    }

    /// The row that `instances` has at this place
    pub fn unit(&self, at: usize) -> &Unit {
        &self.places[self.now].units[self.order[at] as usize]
    }

    pub fn take(&mut self, frame: &Frame, models: &[Model]) {
        let old = self.now;
        let new = (old + 1) % PLACES;
        self.now = new;
        self.places[new].frame = frame.head.frame;
        self.places[new].units.clear();
        self.places[new].units.extend_from_slice(frame.units);
        self.lights.clear();
        self.lights.extend(frame.lights.iter().take(crate::shader::LIGHTS));

        self.find_before(old, new);
        self.set_bones(new, frame, models);
        self.shine(new, models);
        self.sort(new, models);
        self.make_instances(old, new, models);
        self.upload(old, new);
    }

    /// Both lists stand in the order of their slots.
    fn find_before(&mut self, old: usize, new: usize) {
        let mut rows = self.places[old].units.iter().enumerate().peekable();
        self.before.clear();
        self.before.extend(self.places[new].units.iter().map(|unit| {
            while rows.next_if(|(_, old)| (old.slot, old.id) < (unit.slot, unit.id)).is_some() {}
            match rows.peek() {
                Some(&(row, old)) if old.id == unit.id && (0..3).all(|k| (old.place[k] - unit.place[k]).abs() <= LEAP) => row as u32,
                _ => NONE,
            }
        }));
    }

    fn set_bones(&mut self, new: usize, frame: &Frame, models: &[Model]) {
        let place = &mut self.places[new];
        place.bones.clear();
        place.bones_of.clear();
        for unit in frame.units {
            let model = models.get(unit.look as usize).filter(|model| model.is_controlled);
            place.bones_of.push(if model.is_some() { place.bones.len() as u32 } else { NONE });
            let Some(model) = model else { continue };
            let first = (unit.controls >> 8) as usize;
            let controls = frame.controls.get(first..first + (unit.controls & 255) as usize).unwrap_or_default();
            let pose = model.pose(unit.animation, unit.frame);
            if controls.is_empty() {
                place.bones.extend(model.seen.iter().map(|&bone| pose[bone as usize]));
            } else {
                model.skeleton.control(pose, controls, &mut self.scratch, &mut self.moved);
                place.bones.extend(model.seen.iter().map(|&bone| self.scratch[bone as usize]));
            }
        }
    }

    /// Which lights reach which unit: up to four numbers, counted from 1, in the word of its controls, which stand in its bones by now.
    fn shine(&mut self, new: usize, models: &[Model]) {
        for unit in &mut self.places[new].units {
            unit.controls = 0;
            for (number, light) in self.lights.iter().enumerate() {
                let way = [light.place[0] - unit.place[0], light.place[1] - unit.place[1], light.place[2] - unit.place[2]];
                let reach = light.outer + models.get(unit.look as usize).map_or(0.0, |model| model.radius * unit.scale);
                if dot(way, way) < reach * reach && unit.controls < 1 << 24 {
                    unit.controls = unit.controls << 8 | (number as u32 + 1);
                }
            }
        }
    }

    /// By model, and in each one first those that nobody sees through. Whoever has no model is left out.
    fn sort(&mut self, new: usize, models: &[Model]) {
        let units = &self.places[new].units;
        let key = |unit: &Unit| 2 * unit.look as usize + (unit.opacity != u16::MAX) as usize;
        self.starts.clear();
        self.starts.resize(2 * models.len() + 1, 0);
        for unit in units.iter().filter(|unit| (unit.look as usize) < models.len()) {
            self.starts[key(unit) + 1] += 1;
        }
        for i in 1..self.starts.len() {
            self.starts[i] += self.starts[i - 1];
        }
        self.groups.clear();
        for (model, starts) in self.starts.windows(3).step_by(2).enumerate().filter(|(_, starts)| starts[0] < starts[2]) {
            self.groups.push(Group { model, first: starts[0] as usize, veiled: starts[1] as usize, end: starts[2] as usize });
        }
        self.order.clear();
        self.order.resize(*self.starts.last().unwrap() as usize, 0);
        for (row, unit) in units.iter().enumerate().filter(|(_, unit)| (unit.look as usize) < models.len()) {
            let to = &mut self.starts[key(unit)];
            self.order[*to as usize] = row as u32;
            *to += 1;
        }
    }

    fn make_instances(&mut self, old: usize, new: usize, models: &[Model]) {
        self.grow();
        let [old_row, new_row] = [old, new].map(|place| (place * self.unit_rows * UNITS_A_ROW) as u32);
        let [old_bone, new_bone] = [old, new].map(|place| (place * self.bone_rows * BONES_A_ROW) as u32);
        let (was, is) = (&self.places[old], &self.places[new]);
        self.instances.clear();
        self.spheres.clear();
        self.casts.clear();
        for &row in &self.order {
            let unit = &is.units[row as usize];
            let model = &models[unit.look as usize];
            let before = self.before[row as usize];
            let unit_before = if before == NONE { unit } else { &was.units[before as usize] };
            let has_same_bones = before != NONE && unit_before.look == unit.look;
            let mut instance = Instance { now: new_row + row, before: if before == NONE { new_row + row } else { old_row + before }, bones: 0, more: 0 };
            if model.is_controlled {
                instance.bones = new_bone + is.bones_of[row as usize];
                instance.more = if has_same_bones { old_bone + was.bones_of[before as usize] } else { instance.bones };
            } else {
                let animation = model.animations.get(unit.animation as usize).unwrap_or(&model.animations[0]);
                instance.bones = animation.base;
                instance.more = model.seen.len() as u32 | animation.frames << 16;
                if !(has_same_bones && unit_before.animation == unit.animation) {
                    instance.before |= HAS_BEGUN;
                }
            }
            self.instances.push(instance);
            self.casts.push(unit.marks & CASTS != 0);
            let radius = model.radius * unit.scale;
            self.spheres.push([unit_before, unit].map(|unit| [unit.place[0], unit.place[1], unit.place[2], radius]));
        }
    }

    /// Room for the new frame in the tables. If they had to grow, the last frame goes there again.
    fn grow(&mut self) {
        let rows = |count: fn(&Place) -> usize, a_row: usize| self.places.iter().map(count).max().unwrap().div_ceil(a_row).next_power_of_two();
        self.unit_rows = self.unit_rows.max(rows(|place| place.units.len(), UNITS_A_ROW));
        self.bone_rows = self.bone_rows.max(rows(|place| place.bones.len(), BONES_A_ROW));
    }

    fn upload(&mut self, old: usize, new: usize) {
        let is_new = [self.units.grow((PLACES * self.unit_rows) as u32), self.bones.grow((PLACES * self.bone_rows) as u32)];
        for place in [old, new] {
            let Place { units, bones, .. } = &mut self.places[place];
            if place == new || is_new[0] {
                let count = units.len();
                round_up(units, UNITS_A_ROW);
                self.units.put((place * self.unit_rows) as u32, units);
                units.truncate(count);
            }
            if place == new || is_new[1] {
                let count = bones.len();
                round_up(bones, BONES_A_ROW);
                self.bones.put((place * self.bone_rows) as u32, bones);
                bones.truncate(count);
            }
        }
    }
}
