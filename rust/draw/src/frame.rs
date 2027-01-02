//! A frame of the logic, made ready for the pictures between it and the one before: who was where before, whose bones stand how, and all in the order in which it is drawn.

use crate::enhance_lain::{Here, Lain};
use crate::format::{CASTS, Frame, GLOWS_ONLY, HIDE_MESH, HIDES, Hidden, LIT, Light, SHINES_THROUGH, STANDS, Unit};
use crate::gl;
use crate::model::Model;
use crate::pose::{Pose, Vector, add, dot, rotate};
use crate::shader::{LIGHTS, SET_SIZE, SETS};
use crate::shadow;
use crate::store::{Table, round_up};
use crate::traits::Traits;
use crate::waits::{Now, Stands, is_near};

/// The last two frames, and a third place for the next one, so that nothing is written that the card may still read.
const PLACES: usize = 3;
const UNITS_A_ROW: usize = 256;
const BONES_A_ROW: usize = 1024;
/// Who is farther away than this from where he was has not gone there. `LEAP` of framepacer.ts
const LEAP: f32 = 50.0;
/// In `Instance::before`: the animation has begun with this frame.
const HAS_BEGUN: u32 = 1 << 31;
/// In `Instance::more`: `Animation::is_whole`
const IS_WHOLE: u32 = 1 << 15;
const NONE: u32 = u32::MAX;

/// What the shader gets of a unit: where everything of it stands.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Instance {
    pub now: u32,
    pub before: u32,
    /// The first bone of the first frame of the animation, or the first bone now
    pub bones: u32,
    /// Bones of a frame, with `IS_WHOLE`, and in the upper half how many frames there are; or the first bone before
    pub more: u32,
}

/// How a unit is seen. Those of a group lie in this order.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Seen {
    Whole,
    /// One sees through it.
    Veiled,
    /// Only its heat is seen.
    Glowing,
}
pub const SEEN: [Seen; 3] = [Seen::Whole, Seen::Veiled, Seen::Glowing];
impl Seen {
    fn of(unit: &Unit) -> Seen {
        match unit {
            _ if unit.marks & GLOWS_ONLY != 0 => Seen::Glowing,
            _ if unit.opacity != u16::MAX => Seen::Veiled,
            _ => Seen::Whole,
        }
    }
}

/// Units of one model, in `Frames::instances`.
#[derive(Clone, Copy, Debug)]
pub struct Group {
    pub model: usize,
    /// Where those begin that are seen in each way, and the end of the last ones
    pub starts: [usize; SEEN.len() + 1],
    /// The marks that any of them has
    pub marks: u8,
}
impl Group {
    pub fn all(&self) -> std::ops::Range<usize> {
        self.starts[0]..self.starts[SEEN.len()]
    }
    pub fn range(&self, seen: Seen) -> std::ops::Range<usize> {
        self.starts[seen as usize]..self.starts[seen as usize + 1]
    }
}

/// What a unit has of the traits of its model (`Traits::worn`), by which outfit and at which rank, and whether it goes
#[derive(Clone, Copy, Default, PartialEq, Debug)]
struct Dressed {
    outfit: u32,
    rank: u8,
    goes: bool,
    worn: u64,
    /// What is seen of that: some of it waits for something that is not so.
    seen: u64,
    /// `Traits::by_parts`, as it was in the last frame, and for so many it has been so
    parts: u64,
    calm: u8,
    /// The same, as it counts
    shown: u64,
    near: bool,
}
/// What comes with a part of the game's goes with it at once, and comes when nothing of it has changed for so many frames: so nothing flickers that goes by a flash.
const CALM: u8 = 8;
impl Dressed {
    /// `then`: as it was in the frame before. Its traits are drawn when it comes, and are the same ones as long as its outfit is. What comes with a rank comes when it begins to do something else, or while nobody sees it, and so does not spring onto it.
    fn next(unit: &Unit, then: Option<(&Unit, &Dressed)>, traits: &Traits, is_soldier: bool, now: &Now, is_seen: impl Fn(Vector) -> bool) -> Dressed {
        let (outfit, rank) = (unit.outfit(), unit.rank());
        let goes = then.is_some_and(|(old, _)| (0..3).any(|k| (unit.place[k] - old.place[k]).abs() > 0.01));
        let stays = then.filter(|(_, then)| outfit == then.outfit).filter(|(old, then)| {
            // For a soldier the states of the game stand there: `Unit::did`.
            let begins = goes != then.goes || unit.animation != old.animation || is_soldier && unit.reach.to_bits() != old.reach.to_bits();
            rank == then.rank || !begins && unit.marks & STANDS == 0 && is_seen(unit.place)
        });
        let (rank, worn) = stays.map_or_else(|| (rank, traits.worn(outfit, rank, unit.is_plain())), |(_, then)| (then.rank, then.worn));
        let parts = traits.by_parts(&unit.all_hidden());
        let calm = then.map_or(CALM, |(_, then)| if parts == then.parts { CALM.min(then.calm + 1) } else { 0 });
        let shown = then.filter(|_| calm < CALM).map_or(parts, |(_, then)| parts & then.shown);
        Dressed { outfit, rank, goes, worn, seen: traits.seen(worn, shown, now), parts, calm, shown, near: now.near }
    }
}

/// Dresses it, and hides the rest of what its model has. `unit` is as it came. `around` as in `Frames`
fn put_on(
    unit: &mut Unit,
    name: (u32, u32),
    then: Option<(&Unit, &Dressed)>,
    model: &Model,
    stands: &mut Stands,
    (clock, snow, eye): (u32, bool, Vector),
    is_seen: &impl Fn(Vector) -> bool,
) -> Dressed {
    let is_soldier = model.spot.is_some();
    let stood = if model.traits.ask_how_long { stands.of(name, unit, is_soldier, clock) } else { 0.0 };
    let near = is_near(eye, unit.place, then.is_some_and(|(_, then)| then.near));
    let now = Dressed::next(unit, then, &model.traits, is_soldier, &Now { answers: unit.answers(), stood, snow, near, clock }, is_seen);
    let mut hidden = unit.all_hidden();
    model.traits.hide(now.seen, &mut hidden);
    unit.set_hidden(hidden);
    now
}

#[derive(Default)]
struct Place {
    frame: u32,
    /// As they go to the card: with `Hidden` in the places of `id` and `slot`, which are in `names`
    units: Vec<Unit>,
    /// Slot and id of each unit
    names: Vec<(u32, u32)>,
    /// `Unit::shine` of each as it came: outfit, rank and answers
    asked: Vec<[u32; 2]>,
    bones: Vec<Pose>,
    /// The first one of each unit, or NONE
    bones_of: Vec<u32>,
    dressed: Vec<Dressed>,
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
    /// Those of the frame before
    lights_before: Vec<Light>,
    /// Snow on whoever stands: enhance_lain.rs says it where a unit has its `controls`, before it goes to the card.
    pub lain: Lain,
    /// Since when those have stood who wait for that
    stands: Stands,
    /// One of the models has some.
    have_traits: bool,
    /// When and in what the newest frame was: the clock, whether the map has snow, and the eye
    around: (u32, bool, Vector),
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
            units: Table::new((UNITS_A_ROW * size_of::<Unit>() / 16) as u32, gl::RGBA32UI),
            bones: Table::new(BONES_A_ROW as u32 * 2, gl::RGBA32UI),
            unit_rows: 0,
            bone_rows: 0,
            groups: Vec::new(),
            instances: Vec::new(),
            spheres: Vec::new(),
            casts: Vec::new(),
            lights: Vec::new(),
            lights_before: Vec::new(),
            lain: Lain::default(),
            stands: Stands::default(),
            have_traits: false,
            around: Default::default(),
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

    /// Where the rows of this frame begin in the tables, in rows of these, and how many a table has
    pub fn rows(&self) -> (u32, u32) {
        ((self.now * self.unit_rows) as u32, (PLACES * self.unit_rows) as u32)
    }
    /// What the unit of one of `instances` does not show
    pub fn hidden(&self, instance: &Instance) -> Hidden {
        self.places[self.now].units[(instance.now as usize) - self.now * self.unit_rows * UNITS_A_ROW].all_hidden()
    }
    /// The number of its thing that came with its row
    pub fn id(&self, at: usize) -> u32 {
        self.places[self.now].names[self.row(at)].1
    }
    /// Whether this frame has such a thing. Rows stand in the order of their numbers.
    pub fn has(&self, id: u32) -> bool {
        self.places[self.now].names.binary_search_by_key(&id, |&(_, id)| id).is_ok()
    }
    /// Which one of this frame it is
    pub fn row(&self, at: usize) -> usize {
        self.order[at] as usize
    }
    /// The row that `instances` has at this place
    pub fn unit(&self, at: usize) -> &Unit {
        &self.places[self.now].units[self.order[at] as usize]
    }

    /// Where a bone with a light on it is, for one of `instances`: see `Model::light`.
    pub fn light<'a>(&'a self, at: usize, models: &'a [Model], bone: u16) -> &'a Pose {
        let (place, row) = (&self.places[self.now], self.order[at] as usize);
        let unit = &place.units[row];
        let model = &models[unit.look as usize];
        if model.is_controlled { &place.bones[place.bones_of[row] as usize + bone as usize] } else { model.light(bone, unit.animation, unit.frame) }
    }

    /// These lights of this frame, each on its way from what it was in the frame before. What was not there before grows, and behind them stand those that are gone, as much as is left of them.
    pub fn on_their_way(&self, lights: &[Light], phase: f32) -> Vec<Light> {
        if phase >= 1.0 {
            return lights.to_vec();
        }
        let mix = |was: f32, is: f32| was + (is - was) * phase;
        let is_same = |a: &Light, b: &Light| a.number != 0.0 && a.number == b.number && (0..3).all(|k| (a.place[k] - b.place[k]).abs() <= LEAP);
        let dimmed = |light: &Light, part: f32| Light { diffuse: light.diffuse.map(|k| k * part), ambient: light.ambient.map(|k| k * part), ..*light };
        let now = lights.iter().map(|light| match self.lights_before.iter().find(|was| is_same(was, light)) {
            Some(was) => Light {
                place: std::array::from_fn(|k| mix(was.place[k], light.place[k])),
                outer: mix(was.outer, light.outer),
                diffuse: std::array::from_fn(|k| mix(was.diffuse[k], light.diffuse[k])),
                inner: mix(was.inner, light.inner),
                ambient: std::array::from_fn(|k| mix(was.ambient[k], light.ambient[k])),
                number: light.number,
            },
            None if light.number != 0.0 => dimmed(light, phase),
            None => *light,
        });
        let gone =
            self.lights_before.iter().filter(|was| was.number != 0.0 && !lights.iter().any(|light| is_same(was, light))).map(|was| dimmed(was, 1.0 - phase));
        now.chain(gone).collect()
    }

    /// By what the logic knows it: its place in the list, and which one there
    pub fn name(&self, at: usize) -> (u32, u32) {
        self.places[self.now].names[self.order[at] as usize]
    }

    /// `left`: what lies about that the logic does not know, behind all others (`Plays::left`). `suns` as `Weather` has them. `at`: what the ground says of a place, and whether a house stands there (`Ground::here`), none where nothing lies on a whole map. `is_seen`: this place is in the picture, as it was last. `around`: whether the map has snow, where the camera stood in that picture, and the tangent of the height of the map's own sun where ours stands lower, else 0.
    pub fn take(
        &mut self,
        frame: &Frame,
        left: &[Unit],
        models: &[Model],
        suns: &[[f32; 4]; SETS * SET_SIZE],
        at: Option<impl Fn(Vector, bool) -> Here>,
        is_seen: impl Fn(Vector) -> bool,
        around: (bool, Vector, f32),
    ) {
        let clock = frame.head.logic.wrapping_mul(33);
        let old = self.now;
        let new = (old + 1) % PLACES;
        self.now = new;
        self.places[new].frame = frame.head.frame;
        self.places[new].units.clear();
        self.places[new].units.extend_from_slice(frame.units);
        self.places[new].units.extend_from_slice(left);
        self.places[new].names.clear();
        self.places[new].names.extend(frame.units.iter().chain(left).map(|unit| (unit.slot, unit.id)));
        self.places[new].asked.clear();
        self.places[new].asked.extend(frame.units.iter().chain(left).map(|unit| unit.shine));
        self.around = (clock, around.0, around.1);
        std::mem::swap(&mut self.lights, &mut self.lights_before);
        self.lights.clear();
        // LightEnvironmentClass::Add_Light does not take those that are almost black.
        self.lights.extend(frame.lights.iter().filter(|light| light.diffuse.iter().any(|&part| part >= 0.05)));
        if self.lights.len() > LIGHTS {
            let size = |light: &Light| light.outer * dot(light.diffuse, light.diffuse);
            self.lights.sort_by(|a, b| size(b).total_cmp(&size(a)));
            self.lights.truncate(LIGHTS);
        }

        self.find_before(old, new);
        self.set_bones(new, frame, left, models);
        self.dress(old, new, models, is_seen);
        let mut units = std::mem::take(&mut self.places[new].units);
        let (was, is) = (&self.places[old], &self.places[new]);
        let at = at.map(|at| {
            move |unit: &Unit| {
                let model = models.get(unit.look as usize);
                // In the films of the missions an aeroplane stands somewhere on the ground as a house does, and its movement takes it through the air.
                let is_carried = model.and_then(|model| model.animations.get(unit.animation as usize)).is_some_and(|animation| animation.carries);
                let here = at(unit.place, unit.marks & STANDS != 0);
                Here { flies: here.flies || is_carried, sand: if model.is_some_and(Model::is_flat) { 0.0 } else { here.sand }, ..here }
            }
        });
        if let Some(at) = at.as_ref().filter(|_| around.2 > 0.0) {
            shadow::as_on_the_map(&mut units, around.2, |unit| at(unit).flies);
        }
        self.lain.go_on(clock, (&mut units, &is.names), (&was.units, &was.names), &self.before, at);
        self.places[new].units = units;
        self.shine(new, models, suns);
        self.sort(new, models);
        self.make_instances(old, new, models);
        self.upload(old, new);
    }

    /// Both lists stand in the order of their slots.
    fn find_before(&mut self, old: usize, new: usize) {
        let (was, is) = (&self.places[old], &self.places[new]);
        let mut row = 0;
        self.before.clear();
        self.before.extend(is.units.iter().zip(&is.names).map(|(unit, name)| {
            while was.names.get(row).is_some_and(|old| old < name) {
                row += 1;
            }
            let is_near = |old: &Unit| (0..3).all(|k| (old.place[k] - unit.place[k]).abs() <= LEAP);
            if was.names.get(row) == Some(name) && is_near(&was.units[row]) { row as u32 } else { NONE }
        }));
    }

    fn set_bones(&mut self, new: usize, frame: &Frame, left: &[Unit], models: &[Model]) {
        let place = &mut self.places[new];
        place.bones.clear();
        place.bones_of.clear();
        for (unit, own) in frame.units.iter().chain(left).zip(&mut place.units) {
            let first = (unit.controls >> 8) as usize;
            let controls = frame.controls.get(first..first + (unit.controls & 255) as usize).unwrap_or_default();
            let (controls, meshes) = controls.split_at(controls.iter().position(|control| control.kind == HIDE_MESH).unwrap_or(controls.len()));
            let mut hidden = [unit.hidden, 0, 0];
            for control in meshes {
                if let Some(word) = hidden.get_mut(control.bone as usize / 32) {
                    *word |= 1 << (control.bone % 32);
                }
            }
            own.set_hidden(hidden);
            let model = models.get(unit.look as usize).filter(|model| model.is_controlled);
            place.bones_of.push(if model.is_some() { place.bones.len() as u32 } else { NONE });
            let Some(model) = model else { continue };
            let pose = model.pose(unit.animation, unit.frame);
            if controls.is_empty() {
                place.bones.extend(model.seen.iter().map(|&bone| pose[bone as usize]));
            } else {
                model.skeleton.control(pose, controls, &mut self.scratch, &mut self.moved);
                place.bones.extend(model.seen.iter().map(|&bone| self.scratch[bone as usize]));
            }
        }
    }

    /// What each has of the traits of our model hides the rest of them.
    fn dress(&mut self, old: usize, new: usize, models: &[Model], is_seen: impl Fn(Vector) -> bool) {
        if !self.have_traits {
            return;
        }
        let was = std::mem::take(&mut self.places[old]);
        let Place { units, names, dressed, .. } = &mut self.places[new];
        let (stands, around) = (&mut self.stands, self.around);
        dressed.clear();
        dressed.extend(units.iter_mut().zip(names.iter()).zip(&self.before).map(|((unit, &name), &before)| {
            let Some(model) = models.get(unit.look as usize).filter(|model| !model.traits.is_empty()) else { return Dressed::default() };
            let then = was.units.get(before as usize).zip(was.dressed.get(before as usize)).filter(|(old, _)| old.look == unit.look);
            put_on(unit, name, then, model, stands, around, &is_seen)
        }));
        self.places[old] = was;
    }
    /// Another model of ours stands there for those with this one since the newest frame came, or none: before the next one is there they are drawn once or twice, and would wear all that any of them may have. `before`: the traits of the one
    /// that stood there.
    pub fn dress_anew(&mut self, number: usize, model: &Model, before: &Traits) {
        if model.traits.is_empty() && before.is_empty() {
            return;
        }
        self.have_traits = true;
        let (stands, around) = (&mut self.stands, self.around);
        let Place { units, names, asked, dressed, .. } = &mut self.places[self.now];
        dressed.resize(units.len(), Dressed::default());
        for (row, unit) in units.iter_mut().enumerate().filter(|(_, unit)| unit.look as usize == number) {
            let mut as_it_came = Unit { shine: asked[row], ..*unit };
            let mut hidden = unit.all_hidden();
            before.show(&mut hidden);
            as_it_came.set_hidden(hidden);
            dressed[row] = put_on(&mut as_it_came, names[row], None, model, stands, around, &|_| true);
            unit.set_hidden(as_it_came.all_hidden());
        }
        self.put_units(self.now);
    }
    /// The traits that are seen on it: `Traits::seen`
    pub fn worn(&self, at: usize) -> u64 {
        self.places[self.now].dressed.get(self.row(at)).map_or(0, |dressed| dressed.seen)
    }

    /// Which lights fall on which unit: the numbers of the four strongest, a byte for each, 1 to 3 for the suns and from 4 on those of shots. Those of shots also add to what comes from everywhere, for all of the unit
    /// as much as at its middle: `LightEnvironmentClass`.
    fn shine(&mut self, new: usize, models: &[Model], suns: &[[f32; 4]; SETS * SET_SIZE]) {
        let ways: [&[[f32; 4]]; SETS] = std::array::from_fn(|set| &suns[set * SET_SIZE..]);
        // A tint comes on top of each sun, also of one that is black without it.
        let has_sun = |set: usize, sun: usize, tint: Vector| {
            let ([x, y, z, _], [r, g, b, _]) = (ways[set][sun], ways[set][3 + sun]);
            [x, y, z] != [0.0; 3] && add([r, g, b], tint).iter().any(|&part| part >= 0.05)
        };
        let all_suns = |set: usize, tint: Vector| (0..3).filter(|&sun| has_sun(set, sun, tint)).fold(0, |list, sun| list << 8 | (sun as u32 + 1));
        let of_suns: [u32; SETS] = std::array::from_fn(|set| all_suns(set, [0.0; 3]));
        // Those that reach a unit, each with how strong it is there
        let mut near: Vec<(f32, u32)> = Vec::new();
        for unit in &mut self.places[new].units {
            let set = (unit.lights as usize).min(SETS - 1);
            let tint: Vector = unit.tint.map(|k| k as f32 / 8192.0);
            unit.shine = [if unit.tint == [0; 3] { of_suns[set] } else { all_suns(set, tint) }, 0];
            if self.lights.is_empty() || unit.marks & LIT == 0 {
                continue;
            }
            let Some(&[x, y, z, radius]) = models.get(unit.look as usize).map(|model| &model.ball) else { continue };
            let middle = add(unit.place, rotate(unit.turn.map(|k| k as f32 / 32767.0), [x, y, z].map(|k| k * unit.scale)));
            let mut ambient = [0.0; 3];
            near.clear();
            for (number, light) in self.lights.iter().enumerate() {
                let way = [light.place[0] - middle[0], light.place[1] - middle[1], light.place[2] - middle[2]];
                let (far, reach) = (dot(way, way), light.outer + radius * unit.scale);
                if far >= reach * reach {
                    continue;
                }
                let (far, range) = (far.sqrt(), light.outer - light.inner);
                let part = if range.abs() < 1e-4 { (far <= light.inner) as u32 as f32 } else { 1.0 - (far - light.inner) / range };
                let part = if part < 0.0 {
                    0.0
                } else if part > 1.0 {
                    1.0
                } else {
                    part
                };
                ambient = add(ambient, light.ambient.map(|k| k * part));
                near.push((dot(light.diffuse, light.diffuse) * part * part, number as u32 + 4));
            }
            if near.is_empty() {
                continue;
            }
            for sun in (0..3).filter(|&sun| has_sun(set, sun, tint)) {
                let [r, g, b, _] = ways[set][3 + sun];
                let colour = add([r, g, b], tint);
                near.push((dot(colour, colour), sun as u32 + 1));
            }
            near.sort_by(|a, b| b.0.total_cmp(&a.0));
            let ten = |k: f32| (if k < 1.0 { k * 1023.0 } else { 1023.0 }) as u32;
            unit.shine =
                [near.iter().take(4).fold(0, |list, &(_, number)| list << 8 | number), ten(ambient[0]) | ten(ambient[1]) << 10 | ten(ambient[2]) << 20];
        }
    }

    /// By model, and in each one by how they are seen. Whoever has no model is left out.
    fn sort(&mut self, new: usize, models: &[Model]) {
        let units = &self.places[new].units;
        let key = |unit: &Unit| SEEN.len() * unit.look as usize + Seen::of(unit) as usize;
        self.starts.clear();
        self.starts.resize(SEEN.len() * models.len() + 1, 0);
        for unit in units.iter().filter(|unit| (unit.look as usize) < models.len()) {
            self.starts[key(unit) + 1] += 1;
        }
        for i in 1..self.starts.len() {
            self.starts[i] += self.starts[i - 1];
        }
        self.groups.clear();
        for (model, starts) in self.starts.windows(SEEN.len() + 1).step_by(SEEN.len()).enumerate().filter(|(_, starts)| starts[0] < starts[SEEN.len()]) {
            self.groups.push(Group { model, starts: std::array::from_fn(|k| starts[k] as usize), marks: 0 });
        }
        self.order.clear();
        self.order.resize(*self.starts.last().unwrap() as usize, 0);
        for (row, unit) in units.iter().enumerate().filter(|(_, unit)| (unit.look as usize) < models.len()) {
            let to = &mut self.starts[key(unit)];
            self.order[*to as usize] = row as u32;
            *to += 1;
        }
        for group in &mut self.groups {
            group.marks = self.order[group.all()].iter().fold(0, |marks, &row| marks | units[row as usize].marks) & (HIDES | SHINES_THROUGH | STANDS);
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
                instance.more = model.seen.len() as u32 | if animation.is_whole { IS_WHOLE } else { 0 } | animation.frames << 16;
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

    fn put_units(&mut self, place: usize) {
        let units = &mut self.places[place].units;
        let count = units.len();
        round_up(units, UNITS_A_ROW);
        self.units.put((place * self.unit_rows) as u32, units);
        units.truncate(count);
    }
    fn upload(&mut self, old: usize, new: usize) {
        let is_new = [self.units.grow((PLACES * self.unit_rows) as u32), self.bones.grow((PLACES * self.bone_rows) as u32)];
        for place in [old, new] {
            if place == new || is_new[0] {
                self.put_units(place);
            }
            let Place { bones, .. } = &mut self.places[place];
            if place == new || is_new[1] {
                let count = bones.len();
                round_up(bones, BONES_A_ROW);
                self.bones.put((place * self.bone_rows) as u32, bones);
                bones.truncate(count);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Geometry, ModelParts};
    use crate::traits::FORM;
    use crate::waits;

    const NOW: Now = Now { answers: 0, stood: 0.0, snow: false, near: false, clock: 0 };

    // The light of explosions and shots changed by the frame of the logic, 30 times a second, on a screen with 120 pictures.
    #[test]
    fn a_light_ends_a_frame_as_it_begins_the_next_one() {
        let light = |number: f32, x: f32, bright: f32| Light { place: [x, 0.0, 0.0], outer: 50.0, diffuse: [bright; 3], number, ..Light::default() };
        let told = [vec![light(1.0, 0.0, 0.8)], vec![light(1.0, 4.0, 0.4), light(2.0, 9.0, 1.0)], vec![light(2.0, 500.0, 1.0)], vec![]];
        let (mut frames, mut ended) = (Frames::default(), Vec::new());
        let bright = |lights: &[Light]| {
            let mut all: Vec<_> = lights.iter().filter(|light| light.diffuse[0] > 0.0).map(|light| (light.place[0], light.diffuse[0], light.number)).collect();
            all.sort_by(|a, b| a.2.total_cmp(&b.2));
            all
        };
        for lights in told {
            (frames.lights_before, frames.lights) = (std::mem::take(&mut frames.lights), lights);
            assert_eq!(bright(&frames.on_their_way(&frames.lights, 0.0)), ended);
            ended = bright(&frames.on_their_way(&frames.lights, 1.0));
        }
    }

    #[test]
    fn what_comes_with_a_rank_comes_when_he_begins_to_go_or_while_nobody_looks() {
        // One trait, which nobody has before he is heroic, and then everybody
        let words = [&[FORM + 1, b'a' as u32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 << 31][..], &[0; waits::WORDS], &[40 | 255 << 8, 0]].concat();
        let traits = Traits::read(&words).unwrap();
        let unit = |x: f32, rank: u32| Unit { place: [x, 0.0, 0.0], shine: [5 | rank << 20, 0], ..Unit::default() };
        let (recruit, heroic) = (unit(0.0, 0), unit(0.0, 3));
        let first = Dressed::next(&recruit, None, &traits, false, &NOW, |_| true);
        assert_eq!((first.worn, Dressed::next(&heroic, None, &traits, false, &NOW, |_| true).worn), (0, 1), "who comes as one has it");
        let still = Dressed::next(&heroic, Some((&recruit, &first)), &traits, false, &NOW, |_| true);
        let still = Dressed::next(&heroic, Some((&heroic, &still)), &traits, false, &NOW, |_| true);
        assert_eq!(still, first);
        assert_eq!(Dressed::next(&heroic, Some((&heroic, &still)), &traits, false, &NOW, |_| false).worn, 1);
        let gone = Dressed::next(&unit(0.5, 3), Some((&heroic, &still)), &traits, false, &NOW, |_| true);
        assert_eq!((gone.worn, gone.goes), (1, true));
        assert_eq!(Dressed::next(&unit(1.0, 3), Some((&unit(0.5, 3), &gone)), &traits, false, &NOW, |_| true), gone);
        // Of a soldier it says what he does.
        let shoots = Unit { reach: f32::from_bits(64), ..heroic };
        assert_eq!([false, true].map(|is_soldier| Dressed::next(&shoots, Some((&heroic, &still)), &traits, is_soldier, &NOW, |_| true).worn), [0, 1]);
    }

    #[test]
    fn what_waits_for_something_goes_with_it_at_once_and_comes_back() {
        // Everybody has both: a shade while the row says 1 and part 4 is not shown, and something that needs the shade
        let one = |letter: u8, needs: u32, when: [u32; waits::WORDS]| [vec![letter as u32, 0, needs, 0, 0, 0, 0], vec![1 << 31; 4], when.to_vec()].concat();
        let traits = Traits::read(&[vec![FORM + 2], one(b'a', 0, [1, 1, 0, 0, 0, 1 << 4, 0, 0, 0, 0, 0]), one(b'b', 1, [0; waits::WORDS])].concat()).unwrap();
        let unit = |answers: u32, hidden: u32| Unit { shine: [5, answers], hidden, ..Unit::default() };
        let mut last: Option<(Unit, Dressed)> = None;
        let mut next = |unit: Unit| {
            let answers = Now { answers: unit.answers(), ..NOW };
            let now = Dressed::next(&unit, last.as_ref().map(|(unit, dressed)| (unit, dressed)), &traits, false, &answers, |_| true);
            last = Some((unit, now));
            assert_eq!(now.worn, 3, "it is theirs all the same");
            now.seen
        };
        let (parked, ordered, burns) = (unit(1, 1 << 4), unit(0, 1 << 4), unit(1, 0));
        assert_eq!([parked, ordered, parked, burns, parked].map(&mut next), [3, 0, 3, 0, 0]);
        // A part that comes and goes brings nothing until it has stayed away for a while.
        assert_eq!((1..=CALM).map(|_| next(parked)).collect::<Vec<_>>(), [vec![0; CALM as usize - 1], vec![3]].concat());
    }

    // A tank that was hit had a parasol, a cat and every other thing that any of its kind may have, for a picture or two: ours came behind the frame.
    #[test]
    fn who_gets_a_model_of_ours_between_two_frames_wears_his_own_at_once_and_what_the_game_hides_stays_hidden() {
        let traits = |first: u32| {
            let usual = [&[b'a' as u32, 1][..], &[0; 9 + waits::WORDS]].concat();
            Traits::read(&[&[FORM + 2][..], &usual, &usual, &[first | 255 << 8, 0, (first + 1) | 255 << 8 | 1 << 16, 0]].concat()).unwrap()
        };
        let (mut frames, mut model) = (Frames::default(), Model::build(&ModelParts::default(), &mut Geometry::default()));
        let (now, outfit) = (frames.now, 7);
        // By now its row says in `shine` what shines on it.
        frames.places[now].units = vec![Unit { look: 1, hidden: 4, id: 0, slot: 0, ..Unit::default() }, Unit { look: 2, ..Unit::default() }];
        frames.places[now].names = vec![(1, 1), (2, 2)];
        frames.places[now].asked = vec![[outfit, 0]; 2];
        for (first, before) in [(40, Traits::default()), (50, traits(40))] {
            model.traits = traits(first);
            frames.dress_anew(1, &model, &before);
            let one = model.traits.worn(outfit, 0, false).trailing_zeros();
            assert_eq!(frames.places[now].units[0].all_hidden(), [4, 1 << (first + 1 - one - 32), 0]);
            assert_eq!(frames.places[now].units[1].all_hidden(), [0; 3]);
        }
    }

    /// Behind a line that was lost a guest's twin may stand for the man beside him, and who pretends to be another one of his kind is told as such a one.
    #[test]
    fn who_is_another_one_from_now_on_wears_what_that_one_does() {
        let usual = [&[b'a' as u32, 1][..], &[0; 9 + waits::WORDS]].concat();
        let words = [&[FORM + 2][..], &usual, &usual, &[40 | 255 << 8, 0, 41 | 255 << 8 | 1 << 16, 0]].concat();
        let traits = Traits::read(&words).unwrap();
        let unit = |outfit: u32| Unit { shine: [outfit, 0], ..Unit::default() };
        let other = (1..).find(|outfit| traits.worn(*outfit, 0, false) != traits.worn(0, 0, false)).unwrap();
        let first = Dressed::next(&unit(0), None, &traits, true, &NOW, |_| true);
        let then = Dressed::next(&unit(other), Some((&unit(0), &first)), &traits, true, &NOW, |_| true);
        assert_eq!([first.worn, then.worn], [0, other].map(|outfit| traits.worn(outfit, 0, false)));
    }
}
