//! All that is drawn, and the drawing of one picture.

use std::collections::{BTreeMap, BTreeSet};

use paint::puff::Kind;

use crate::effects::Effects;
use crate::enhance::{Enhance, Without};
use crate::enhance_below;
use crate::enhance_curves::{Bent, Span};
use crate::enhance_desert;
use crate::enhance_feet;
use crate::enhance_flat::flattened;
use crate::enhance_green::{Green, Hour};
use crate::enhance_holes::Hole;
use crate::enhance_lain;
use crate::enhance_light::{self, Light, Reached};
use crate::enhance_matter;
use crate::enhance_men::{LEFT_SLOT, Men, Plays};
use crate::enhance_own::{self, ALL, Corner, OURS, Ours, Stiff};
use crate::enhance_powder::{self, Breath, Mover, Shot};
use crate::enhance_relief;
use crate::enhance_shapes::Shapes;
use crate::enhance_snow::{self, Foot, Winter};
use crate::enhance_tracks::{Pressed, Tracks};
use crate::enhance_windows;
use crate::enhance_worn::{Piece, calls};
use crate::format::{Frame, HIDES, Hidden, MOVE, SHINES_THROUGH, STANDS, TURN, Unit};
use crate::frame::{Frames, Group, Instance, SEEN, Seen};
use crate::gl;
use crate::ground::{self, Ground, Loose};
use crate::model::{Batch, Blend, Geometry, Look, Model, ModelParts, Spot, Stage, TRIANGLES, Vertex};
use crate::pose::{Pose, Vector, add, cross, dot, rotate};
use crate::poses::Poses;
use crate::shader::{
    self, ALPHA_TEST, BARE, BRIGHT, CONTROLLED, DETAIL_ADD, DETAIL_ALPHA, DETAIL_SCALE, DRIVES, FINE, GLARES, GLOWS, LESS, LIGHTS, MATTER, MEN, PLAIN, Picture,
    Program, SAMPLED, SETS, SHINES, SILHOUETTE, SOFT, TAKES_COLOUR, Traits, VEILED, WHOLE,
};
use crate::shadow::{self, Shadows};
use crate::store::{Growing, Skin, SkinHead};
use crate::trees::Trees;

/// Whoever is so far beyond the rim of the picture is not in it, however large he is.
const NEAR_RIM: f32 = 60.0;
/// From where one sees a soldier's breath, and how high his mouth is above the bone of his head
const NEAR_BY: f32 = 230.0;
const MOUTH: f32 = 0.5;
/// Walls that wait for the next picture: a megabyte of them
const WALLS_AT_ONCE: usize = 1 << 14;
/// The number of the shroud among the skins. It is the flat one.
pub const SHROUD: u32 = u32::MAX;
/// And of the kinds of ground, the clouds and the unevenness, where nobody else draws them. All of these are flat, and white until they come.
pub const TILES: u32 = u32::MAX - 1;
pub const CLOUDS: u32 = u32::MAX - 2;
pub const NOISE: u32 = u32::MAX - 3;

/// What the page says of the camera for each picture.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct View {
    /// Rows of the matrix that takes a place of the world to where Direct3D 8 clips it: its depth goes from 0 to 1. The tape that this engine's own drawing leaves behind has the same one, so both have the same depth to the last bit
    pub camera: [[f32; 4]; 4],
    pub eye: Vector,
    /// From the last but one frame of the logic, 0, to the last one, 1
    pub phase: f32,
    pub right: Vector,
    /// Milliseconds, for what moves by itself
    pub time: f32,
    pub up: Vector,
    pub spare: f32,
    /// One over the width and the height, since Direct3D 8 has the middle of a point in its corner, or 0; nothing; and -1 for a picture that is upside down, or 1
    pub place: [f32; 4],
    /// Left, below, width and height in points, as WebGL counts them
    pub viewport: [i32; 4],
}
impl crate::format::Plain for View {}

impl View {
    /// From `eye` to `target`, 50 degrees wide as the game's own, for a canvas of this size.
    pub fn look(eye: Vector, target: Vector, [width, height]: [i32; 2], phase: f32, time: f32) -> View {
        const WIDE: f32 = 2.144_507; // one over the tangent of half of that
        const NEAR: f32 = 10.0;
        const FAR: f32 = 12000.0;
        let unit = |a: Vector| a.map(|k| k / dot(a, a).sqrt());
        let forward = unit([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
        let right = unit(cross(forward, [0.0, 0.0, 1.0]));
        let up = cross(right, forward);
        let row = |axis: Vector, k: f32| [axis[0] * k, axis[1] * k, axis[2] * k, -dot(axis, eye) * k];
        let mut depth = row(forward, FAR / (FAR - NEAR));
        depth[3] -= FAR * NEAR / (FAR - NEAR);
        let camera = [row(right, WIDE), row(up, WIDE * width as f32 / height as f32), depth, row(forward, 1.0)];
        View { camera, eye, phase, right, time, up, spare: 0.0, place: [0.0, 0.0, 0.0, 1.0], viewport: [0, 0, width, height] }
    }
    /// How many points of the picture a step of the world is at a distance of 1, across or up, whichever is more
    fn points(&self) -> f32 {
        let [across, up] = [0, 1].map(|k| {
            let [x, y, z, _] = self.camera[k];
            dot([x, y, z], [x, y, z]).sqrt() * self.viewport[2 + k] as f32 * 0.5
        });
        if across > up { across } else { up }
    }
}

/// What the map and the hour say, the same for many pictures. All in fours, as `Picture` has them.
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Weather {
    /// In the fourth place of the way to the first one: the map calls its weather snowy.
    pub suns: [[f32; 4]; SETS * shader::SET_SIZE],
    pub houses: [[f32; 4]; shader::HOUSES],
    pub shade: [f32; 4],
    /// Where the sun stands that throws the shadows, and how bright somebody is who is seen behind a building
    pub sun: [f32; 4],
    pub shroud: [f32; 4],
}
impl crate::format::Plain for Weather {}
impl Weather {
    fn is_night(&self) -> bool {
        self.suns[6][3] > 0.0
    }
    /// By the word of the map itself
    fn is_snowy(&self) -> bool {
        self.suns[0][3] > 0.0
    }
    /// By its number in the game
    fn hour(&self) -> Hour {
        match self.suns[13][3] as u32 {
            1 => Hour::Morning,
            3 => Hour::Evening,
            4 => Hour::Night,
            _ => Hour::Noon,
        }
    }
}
impl Default for Weather {
    fn default() -> Weather {
        Weather {
            suns: [[0.0; 4]; SETS * shader::SET_SIZE],
            houses: [[1.0; 4]; shader::HOUSES],
            shade: [1.0; 4],
            sun: [0.0, 0.0, 10000.0, 1.0],
            shroud: [0.0; 4],
        }
    }
}

/// One batch of one model, in the order in which all are drawn.
struct Turn {
    look: Look,
    model: usize,
    batch: usize,
}

/// A part of the list of instances of this picture
#[derive(Clone, Copy, Default)]
struct Run {
    first: u32,
    count: u32,
}

/// Units of a kind in the list of instances, by the level of their shape: enhance_shapes.rs, and behind those enhance_own.rs
#[derive(Clone, Copy, Default)]
struct Runs {
    first: u32,
    counts: [u32; ALL],
}
impl Runs {
    fn all(&self) -> Run {
        Run { first: self.first, count: self.counts.iter().sum() }
    }
    fn of(&self, level: usize) -> Run {
        Run { first: self.first + self.counts[..level].iter().sum::<u32>(), count: self.counts[level] }
    }
    /// Those with the game's own shape, however round
    fn theirs(&self) -> Run {
        Run { first: self.first, count: self.counts[..OURS].iter().sum() }
    }
}

/// What of one of our models is drawn with one call, and for whom: enhance_worn.rs
#[derive(Clone, Copy)]
struct Call {
    material: usize,
    span: Span,
    run: Run,
    /// They stand in `Scene::worn`, and come into the list of instances behind all others.
    is_chosen: bool,
}

/// Something that has to be drawn after what stands behind it.
#[derive(Clone, Copy, Default)]
pub struct Item {
    /// Middle and radius of what it covers of the picture, whose sides are at -1 and 1; then how far it is from the camera
    pub place: [f32; 3],
    pub depth: f32,
    /// Behind which run of the effects it comes: `Effects::weave`
    pub run: u32,
    turn: u32,
    level: u32,
    /// How many others have to be there before: `layers`
    layer: u32,
    /// `Scene::draws_twice`
    is_twice: bool,
    /// Only this triangle of it, counted from 1, or 0 for all
    triangle: u32,
    instance: Instance,
}

/// What a ball covers of the picture, as `Item::place`. The camera may stand in it, and its middle behind the camera: the far lamp of a car that drives by from near.
pub fn cover([x, y, _, depth]: [f32; 4], radius: f32, wide: f32) -> [f32; 3] {
    let near = if depth > radius { depth } else { radius };
    [x / near, y / near, radius * wide / near]
}

/// With the original's graphics, what one sees through and is larger in the picture than this (`Item::place`), and has no more than so many triangles, has each of them in its own place among smoke and glass, as
/// `SortingRendererClass` has it for all. Of a lamp nobody sees it, but the light of a helicopter covers half of the picture by night.
const LARGE: f32 = 0.06;

/// Rows and columns of a board that is laid over the picture, to find what lies over what
const BOARD: [usize; 2] = [192, 128];

/// The fields of the board that a circle of the picture touches, row by row
fn fields([x, y, radius]: [f32; 3]) -> impl Iterator<Item = std::ops::Range<usize>> + Clone {
    let span = |middle: f32, cells: usize| {
        let cell = |at: f32| (((at + 1.0) * 0.5 * cells as f32) as i32).clamp(0, cells as i32 - 1) as usize;
        cell(middle - radius)..cell(middle + radius) + 1
    };
    let (columns, rows) = (span(x, BOARD[0]), span(y, BOARD[1]));
    rows.map(move |row| row * BOARD[0] + columns.start..row * BOARD[0] + columns.end)
}

/// Things that one sees through, from the back to the front, get the number of a layer: all of one layer can be drawn in any order, since they lie beside each other or are of one kind and in the right order.
/// So a thousand lamps on a thousand vehicles take a few calls and not a thousand.
fn layers(items: &mut [Item], board: &mut Vec<(u32, u32)>) {
    board.clear();
    board.resize(BOARD[0] * BOARD[1], (0, u32::MAX));
    for item in items {
        let (rows, own) = (fields(item.place), item.turn | item.triangle << 24);
        let mut layer = 0;
        for row in rows.clone() {
            for &(below, of) in &board[row] {
                layer = layer.max(if of == own || of == u32::MAX { below } else { below + 1 });
            }
        }
        for row in rows {
            board[row].fill((layer, own));
        }
        item.layer = layer;
    }
}

/// What WebGL is set to. Only what differs is said again.
#[derive(Default)]
struct State {
    /// Whether the array of the rounder shapes is bound
    is_round: Option<bool>,
    blend: Option<(u32, u32)>,
    writes_depth: Option<bool>,
    is_in_front: Option<bool>,
    two_sided: Option<bool>,
    /// The holes of a texture go to the samples of a point.
    is_sampled: Option<bool>,
    program: u32,
    skin: Option<u32>,
    detail: Option<u32>,
    scroll: Option<[f32; 4]>,
    marks: Option<bool>,
}

/// Bits of the stencil: here somebody is seen whose silhouette shines through buildings, and here a building stands before what was seen until then. (`RTS3DScene::flushOccludedObjectsIntoStencil`)
const BEHIND: u32 = 0x80;
const SOMEBODY: u32 = 0x40;
/// Here his silhouette is seen already.
const SHOWN: u32 = 0x20;
const MARKS: u32 = BEHIND | SOMEBODY | SHOWN;

pub struct Scene {
    pub models: Vec<Model>,
    pub frames: Frames,
    pub weather: Weather,
    pub ground: Option<Ground>,
    pub tracks: Tracks,
    pub trees: Option<Trees>,
    /// What they throw onto the ground
    green: Green,
    pub shadows: Shadows,
    pub enhance: Enhance,
    pub effects: Effects,
    shapes: Shapes,
    ours: Ours,
    men: Option<Men>,
    plays: Plays,
    pub light: Light,
    /// What is drawn now sheds its glow: `Light::begin_glow`.
    is_glowing: bool,
    /// The same for `Light::begin_glare`
    is_glaring: bool,
    /// What is drawn now belongs to somebody whom one can see through, and is drawn as if one could not.
    is_opaque: bool,
    /// `Item::triangle` of what is drawn now
    triangle: u32,
    geometry: Geometry,
    /// Vertices and triangles that the card has not got yet
    is_new: bool,
    buffers: [Growing; 2],
    array: u32,
    /// For `lay_stiff`
    nothing: u32,
    /// For the walls of shadows, which lie in tables
    wall_array: u32,
    list: u32,
    block: u32,
    /// Of the animations of all models, and of what our men do
    poses: Poses,
    skins: BTreeMap<u32, Skin>,
    programs: BTreeMap<Traits, Program>,
    wall_programs: BTreeMap<Traits, Program>,
    shape_programs: BTreeMap<Traits, Program>,
    /// Those of `programs` and of `shape_programs` that had been built when nothing else was being built any more: `show_ours`.
    built: [BTreeSet<Traits>; 2],
    cover: Option<Program>,
    /// On snow it is another one.
    spot_programs: [Option<Program>; 2],
    /// Without vertices
    spot_array: u32,
    turns: Vec<Turn>,
    /// Models for which nobody has asked for programs yet
    unprepared: Vec<usize>,
    /// So many of the models have been prepared for when one sees through them, and with what
    veiled: (Enhance, usize),
    /// Of each model those of `Stage::Sorted`
    last_turns: Vec<Vec<u32>>,
    // Of one picture
    instances: Vec<Instance>,
    /// Of each group, by how they are seen
    runs: Vec<[Runs; SEEN.len()]>,
    /// Of each group who may stand behind a building, by how they are seen. Empty if nobody does.
    behind: Vec<[Runs; SEEN.len()]>,
    /// There are buildings in the picture, and somebody who would be seen behind one.
    has_both: bool,
    /// The level of each unit in the picture, beside `Frames::instances`
    levels: Vec<u8>,
    /// How near a building comes in each field of the board
    nearest: Vec<f32>,
    /// Whether anyone in the picture has this level
    has_level: [bool; ALL],
    items: Vec<Item>,
    board: Vec<(u32, u32)>,
    casters: Vec<Runs>,
    /// What is drawn of our models, and where the calls begin and end of each group, by how they are seen and by the level
    calls: Vec<Call>,
    calls_of: Vec<[[(u32, u32); ALL - OURS]; SEEN.len()]>,
    /// The same for the walls of their shadows
    casts_of: Vec<[(u32, u32); ALL - OURS]>,
    /// Who shows something that not all of his kind show
    worn: Vec<Instance>,
    /// Between which X and Y all units in the picture are
    seen: [[f32; 2]; 2],
    /// Room for `choose`: the instances of the higher levels, until those of the lower ones are all there
    later: [Vec<Instance>; ALL - 1],
    pub visible: usize,
    view: View,
    planes: [[f32; 4]; 6],
}

/// A picture in pieces, for whoever has something of his own to draw between them. In this order.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Part {
    Ground,
    /// What nobody sees through, over the dark spots below soldiers
    Solid,
    /// The volumes of shadows, into the stencil buffer. Whoever draws the picture darkens what is inside of them.
    Shadows,
    /// The levels that a file asks for, units that can be seen through, and at last glass, lamps and flames from the back to the front
    Glass,
    /// What burns, smokes and shines
    Effects,
    /// Bridges that a map lays like roads, of which only ours are drawn here: behind the ground, and before the dust and the dark spots that lie on them
    Laid,
}

impl Scene {
    pub fn new() -> Scene {
        let mut skins = BTreeMap::new();
        let head = SkinHead {
            width: 1,
            height: 1,
            levels: 1,
            layers: 1,
            internal: gl::RGBA8,
            format: gl::RGBA,
            kind: gl::UNSIGNED_BYTE,
            min_filter: gl::NEAREST,
            mag_filter: gl::NEAREST,
            wrap: [gl::REPEAT; 2],
        };
        skins.insert(0, Skin::new(&head, &[255; 4], false));
        for number in NOISE..=SHROUD {
            skins.insert(number, Skin::new(&head, &[255; 4], true));
        }
        let block = gl::create_buffer();
        gl::bind_buffer(gl::UNIFORM_BUFFER, block);
        gl::buffer_size(gl::UNIFORM_BUFFER, size_of::<Picture>() as u32, gl::STREAM_DRAW);
        Scene {
            models: Vec::new(),
            frames: Frames::default(),
            weather: Weather::default(),
            ground: None,
            tracks: Tracks::default(),
            trees: None,
            green: Green::default(),
            shadows: Shadows::None,
            enhance: Enhance::default(),
            effects: Effects::default(),
            shapes: Shapes::default(),
            ours: Ours::default(),
            men: None,
            plays: Plays::default(),
            light: Light::default(),
            is_glowing: false,
            is_glaring: false,
            is_opaque: false,
            triangle: 0,
            geometry: Geometry::default(),
            is_new: false,
            buffers: [gl::ARRAY_BUFFER, gl::ELEMENT_ARRAY_BUFFER].map(Growing::new),
            array: gl::create_vertex_array(),
            wall_array: 0,
            nothing: 0,
            list: gl::create_buffer(),
            block,
            poses: Poses::default(),
            skins,
            programs: BTreeMap::new(),
            wall_programs: BTreeMap::new(),
            shape_programs: BTreeMap::new(),
            built: Default::default(),
            cover: None,
            spot_programs: [None, None],
            spot_array: gl::create_vertex_array(),
            turns: Vec::new(),
            unprepared: Vec::new(),
            veiled: Default::default(),
            last_turns: Vec::new(),
            instances: Vec::new(),
            runs: Vec::new(),
            behind: Vec::new(),
            has_both: false,
            levels: Vec::new(),
            nearest: Vec::new(),
            has_level: [false; ALL],
            items: Vec::new(),
            board: Vec::new(),
            casters: Vec::new(),
            calls: Vec::new(),
            calls_of: Vec::new(),
            casts_of: Vec::new(),
            worn: Vec::new(),
            seen: [[0.0; 2]; 2],
            later: Default::default(),
            visible: 0,
            view: View::default(),
            planes: [[0.0; 4]; 6],
        }
    }

    /// The number it gets is that of `Unit::look`.
    pub fn add_model(&mut self, parts: &ModelParts) -> u32 {
        let mut model = Model::build(parts, &mut self.geometry);
        let number = self.models.len();
        model.add_animation(&parts.rest, &mut self.poses);
        for (batch, Batch { look, .. }) in model.batches.iter().enumerate() {
            self.turns.push(Turn { look: *look, model: number, batch });
        }
        self.models.push(model);
        self.unprepared.push(number);
        let place = |look: &Look| (look.stage, u8::MAX - look.level, look.blend, look.alpha_test, look.detail_kind, look.two_sided, look.texture, look.detail);
        self.turns.sort_by_key(|turn| (place(&turn.look), turn.model, turn.batch));
        self.last_turns = vec![Vec::new(); self.models.len()];
        for (at, turn) in self.turns.iter().enumerate().filter(|(_, turn)| turn.look.stage == Stage::Sorted) {
            self.last_turns[turn.model].push(at as u32);
        }
        self.is_new = true;
        if self.geometry.walls.waiting() > WALLS_AT_ONCE {
            self.send_new();
        }
        number as u32
    }

    /// All bones of each frame, where they are in the model. The number it gets is that of `Unit::animation`.
    pub fn add_animation(&mut self, model: u32, poses: &[Pose], is_whole: bool) -> Option<u32> {
        let model = self.models.get_mut(model as usize)?;
        let number = model.add_animation(poses, &mut self.poses);
        model.animations[number as usize].is_whole = is_whole;
        Some(number)
    }

    /// A model of our own in the place of this one: enhance_own.rs. None if it does not fit, and then the game's own stays.
    pub fn set_own(&mut self, model: u32, words: &[u32], is_always: bool) -> Option<()> {
        let mut traits = self.ours.add(model as usize, self.models.get(model as usize)?, &mut self.geometry, self.men.as_ref(), words, is_always)?;
        traits.shifts_at = self.poses.add_words(traits.shift_table());
        let before = std::mem::replace(&mut self.models[model as usize].traits, traits);
        self.frames.dress_anew(model as usize, &self.models[model as usize], &before);
        self.is_new = true;
        self.prepare_ours(model as usize, &self.enhance.clone(), false);
        // Others of ours are drawn with the same programs. Whoever is hit would be the game's own for as long as anything at all is still being built.
        let (units, shape) = self.programs_of_ours(model as usize, &self.enhance, false);
        if units.iter().all(|traits| self.built[0].contains(traits)) && self.built[1].contains(&shape) {
            self.ours.is_drawn(model as usize);
        }
        self.veiled.1 = self.veiled.1.min(model as usize);
        Some(())
    }
    /// The game's own stands there again.
    pub fn drop_own(&mut self, model: usize) {
        self.ours.drop(model);
        let before = std::mem::take(&mut self.models[model].traits);
        self.frames.dress_anew(model, &self.models[model], &before);
        self.is_new = true;
    }
    /// Those of ours are seen from now on whose programs have been built by now, and the game's own do not stand there any more. False if there are none. It asks as long as any program at all is not there: a browser that builds them one after
    /// the other begins with the next one when somebody asks.
    pub fn show_ours(&mut self) -> bool {
        let waits = self.ours.waits();
        let are_built = [&self.programs, &self.shape_programs].iter().zip(&self.built).all(|(programs, built)| programs.len() == built.len());
        if are_built && !waits || gl::programs_to_come() > 0 {
            return false;
        }
        self.built = [&self.programs, &self.shape_programs].map(|programs| programs.keys().copied().collect());
        if waits {
            self.ours.are_ready();
        }
        waits
    }
    /// Ours stands in its place, and not the game's.
    pub fn shows(&self, model: usize) -> bool {
        self.ours.is_shown(model, self.enhance.shapes)
    }
    pub fn is_there(&self, model: usize) -> bool {
        self.frames.groups.iter().any(|group| group.model == model)
    }
    /// The skeleton and the movements of our men, before the first of them comes: enhance_men.rs. None if the words are none.
    pub fn set_men(&mut self, words: &[u32]) -> Option<()> {
        self.men = Some(Men::read(words)?);
        Some(())
    }
    /// What each of our men does in this frame
    fn play(&mut self, clock: u32, logic: u32, units: &[Unit]) {
        self.plays.begin(clock, self.frames.number(), logic);
        for group in &self.frames.groups {
            if let Some(moved) = self.ours.moved(group.model) {
                group.all().for_each(|at| self.plays.drive(self.frames.id(at), self.frames.unit(at), self.frames.row(at), &moved));
            }
            let (Some(men), Some(man)) = (&self.men, self.ours.man(group.model)) else { continue };
            for at in group.all() {
                let (slot, id) = self.frames.name(at);
                let paint = self.models[group.model].traits.paint(self.frames.worn(at));
                if slot == LEFT_SLOT {
                    self.plays.lie(men, man, id, self.frames.row(at), &mut self.poses);
                    self.plays.paint(self.frames.row(at), paint);
                    continue;
                }
                let [was, is] = self.frames.spheres[at];
                let way = ((is[0] - was[0]) * (is[0] - was[0]) + (is[1] - was[1]) * (is[1] - was[1])).sqrt();
                // As it came: what he throws away has his outfit.
                let unit = &units[self.frames.row(at)];
                let away = self.models[group.model].away(unit.animation, unit.frame);
                self.plays.go_on(men, man, unit, self.frames.row(at), way, self.frames.worn(at), away, &mut self.poses);
                self.plays.paint(self.frames.row(at), paint);
            }
        }
        self.plays.forget(|id| self.frames.has(id));
        let (first, room) = self.frames.rows();
        self.plays.send(first, room);
    }

    pub fn add_skin(&mut self, number: u32, head: &SkinHead, bytes: &[u8]) {
        self.add_texture(number, Skin::new(head, bytes, number >= NOISE));
    }

    /// The same for one that is on the card already.
    pub fn add_texture(&mut self, number: u32, skin: Skin) {
        if let Some(old) = self.skins.insert(number, skin).filter(|old| !old.is_flat) {
            gl::delete_texture(old.texture);
        }
    }

    /// What stands out of this picture: enhance_relief.rs. None if the words break off.
    pub fn set_relief(&mut self, number: u32, words: &[u32]) -> Option<()> {
        self.shapes.set_relief(number, enhance_relief::read(words)?, &self.models);
        Some(())
    }

    /// The original's picture has been chosen: what only the better graphics need, and can be made anew, goes from the card.
    pub fn give_back(&mut self) {
        self.light.give_back();
        self.shapes.give_back();
        self.tracks.give_back();
        self.green.give_back();
        if let Some(ground) = &mut self.ground {
            ground.holes.give_back();
            (ground.own.pressed, ground.hollow, ground.grown) = Default::default();
        }
        self.ours.is_away = true;
    }
    pub fn own_back(&mut self) {
        self.ours.is_away = false;
    }

    /// None if the block is none of effects.rs.
    pub fn take_effects(&mut self, block: &[u32]) -> Option<()> {
        self.effects.take(block, &self.skins)
    }

    /// None if the words break off.
    pub fn set_ground(&mut self, words: &[u32]) -> Option<()> {
        Ground::tell(&mut self.ground, words)
    }

    pub fn take_frame(&mut self, block: &[u32]) -> Option<()> {
        let mut frame = Frame::read(block)?;
        let mut settled = Vec::new();
        if let Some(ground) = self.ground.as_ref().filter(|ground| ground.is_smooth) {
            settled.extend(frame.units.iter().map(|unit| Unit { place: [unit.place[0], unit.place[1], ground.settle(unit.place)], ..*unit }));
            frame.units = &settled;
        }
        let clock = frame.head.clock;
        let left = self.plays.left(self.men.as_ref());
        let ground = self.ground.as_ref().filter(|ground| self.enhance.has(0, Without::Snow) && ground.has_lying());
        let at = ground.map(|ground| |place, stands| ground.here(place, stands, clock as f32));
        let planes = &self.planes;
        let is_seen = |place: Vector| planes.iter().all(|plane| dot([plane[0], plane[1], plane[2]], place) + plane[3] > -NEAR_RIM);
        let is_winter = self.ground.as_ref().is_some_and(|ground| ground.winter.is_cold());
        let ([x, y, z, _], is_lower) = (self.weather.sun, self.is_clear());
        let high = if is_lower { z / x.hypot(y).max(1e-3) } else { 0.0 };
        self.frames.take(&frame, &left, &self.models, &self.weather.suns, at, is_seen, (is_winter, self.view.eye, high));
        self.play(clock, frame.head.logic, frame.units);
        self.look_at_houses();
        self.throw_powder(&frame);
        Some(())
    }

    fn body(&self, look: &Look, model: usize, is_round: bool, is_hung: bool) -> u32 {
        [
            (self.models[model].is_controlled && !is_hung, CONTROLLED),
            (is_hung, MEN),
            (is_round && self.shapes.is_soft(model), SOFT),
            (self.skins.get(&look.texture).is_some_and(|skin| skin.takes_colour), TAKES_COLOUR),
        ]
        .into_iter()
        .filter(|&(is_so, _)| is_so)
        .map(|(_, bit)| bit)
        .sum()
    }

    /// Has all programs built with which the things that are known now are drawn when this is on, beside whoever draws: a step that comes up in the middle of a fight must not wait for them. How many are still to come.
    pub fn prepare(&mut self, enhance: &Enhance) -> u32 {
        (0..self.models.len()).for_each(|model| self.prepare_model(model, enhance, false));
        let (is_apart, is_sampled) = (enhance.light >= enhance_light::EDGES, enhance.has(enhance_light::EDGES, Without::Samples));
        if enhance.shapes > 0 {
            for model in self.ours.models() {
                self.prepare_ours(model, enhance, false);
            }
        }
        if is_apart {
            self.light.prepare();
        }
        if let Some(ground) = &mut self.ground {
            ground.prepare(*enhance);
        }
        if let Some(trees) = &mut self.trees {
            trees.prepare(is_sampled, enhance.shapes > 0);
        }
        self.effects.prepare(enhance.pictures >= 1);
        if enhance.pictures >= 2 {
            self.tracks.prepare();
            self.green.prepare();
        }
        gl::programs_to_come()
    }

    /// The same for one model, its shadow, and how it is seen behind a building
    fn prepare_model(&mut self, model: usize, enhance: &Enhance, is_veiled: bool) {
        let bones = if self.models[model].is_controlled { CONTROLLED } else { 0 };
        self.wall_programs.entry(Traits(bones)).or_insert_with(|| shader::wall_program(Traits(bones)));
        let traits = Traits(if is_veiled { bones } else { SILHOUETTE | bones });
        self.shape_programs.entry(traits).or_insert_with(|| shader::shape_program(traits));
        if self.models[model].spot.is_some() {
            let is_cold = self.is_cold();
            self.spot_programs[is_cold as usize].get_or_insert_with(|| shader::spot_program(is_cold));
        }
        for batch in 0..self.models[model].batches.len() {
            let look = self.models[model].batches[batch].look;
            // Whom one sees through is drawn behind the shadows, with glass and lamps.
            let is_first = look.stage <= Stage::Edges && !is_veiled;
            let lit = Lit {
                is_fine: enhance.has(enhance_light::FINE, Without::Units),
                has_matter: enhance.has(enhance_matter::MATTER, Without::Units),
                is_sampled: enhance.has(enhance_light::EDGES, Without::Samples),
                glows: !is_first && enhance.has(enhance_light::TOUCH, Without::Glow),
                glares: is_first && enhance.has(enhance_light::EDGES, Without::Glare),
                is_opaque: false,
            };
            for is_round in [false, true].into_iter().take(1 + (enhance.shapes > 0) as usize) {
                // A soldier is a skin, and is soft as soon as he is round.
                let soft = if is_round && self.models[model].spot.is_some() { SOFT } else { 0 };
                let traits = traits_of(&look, self.body(&look, model, is_round, false) | soft, is_veiled, lit);
                self.programs.entry(traits).or_insert_with(|| shader::unit_program(traits));
            }
        }
    }

    /// Behind a picture that somebody sees: the programs of one model more for when one sees through it, as through the building that a player is about to place. They are for later, so loading does not wait for them.
    pub fn prepare_more(&mut self) {
        /// Most models ask for nothing that another one has not asked for.
        const AT_ONCE: usize = 64;
        let enhance = Enhance { strength: 1.0, ..self.enhance };
        if self.veiled.0 != enhance {
            self.veiled = (enhance, 0);
        }
        for model in (self.veiled.1..self.models.len()).take(AT_ONCE) {
            let before = self.programs.len() + self.shape_programs.len();
            self.prepare_model(model, &enhance, true);
            self.prepare_ours(model, &enhance, true);
            self.veiled.1 = model + 1;
            if self.programs.len() + self.shape_programs.len() > before {
                break;
            }
        }
    }

    /// And for those that have come since the last picture. The engine reads them before somebody has the first of them, so their programs are there by then. What they ask for hangs on their pictures too.
    fn prepare_new(&mut self) {
        let enhance = self.enhance;
        for model in std::mem::take(&mut self.unprepared) {
            if self.models[model].batches.iter().all(|batch| self.skins.contains_key(&batch.look.texture)) {
                self.prepare_model(model, &enhance, false);
            } else {
                self.unprepared.push(model);
            }
        }
    }

    /// The same for a model of our own, as it is drawn most of the time
    fn prepare_ours(&mut self, model: usize, enhance: &Enhance, is_veiled: bool) {
        if !self.ours.has(model) {
            return;
        }
        let (units, shape) = self.programs_of_ours(model, enhance, is_veiled);
        for traits in units {
            self.programs.entry(traits).or_insert_with(|| shader::unit_program(traits));
        }
        self.shape_programs.entry(shape).or_insert_with(|| shader::shape_program(shape));
    }
    /// Which these are: one for each material, and that of its outline
    fn programs_of_ours(&self, model: usize, enhance: &Enhance, is_veiled: bool) -> (Vec<Traits>, Traits) {
        let (is_sampled, glares) = (enhance.has(enhance_light::EDGES, Without::Samples), enhance.has(enhance_light::EDGES, Without::Glare));
        let glows = is_veiled && enhance.has(enhance_light::TOUCH, Without::Glow);
        let units = self
            .ours
            .materials(model)
            .iter()
            .map(|material| self.traits_of_ours(model, material, is_sampled, glows, glares && !is_veiled, is_veiled))
            .collect();
        (units, Traits(SILHOUETTE | self.bones_of(model) | shader::OURS))
    }

    /// What those who drive and shoot throw up where snow or dust lies, and the smoke of tanks that start: enhance_powder.rs
    fn throw_powder(&mut self, frame: &Frame) {
        let Some(ground) = self.ground.as_mut().filter(|_| self.enhance.pictures >= 1 && self.enhance.has(0, Without::Snow)) else { return };
        self.effects.own.add(enhance_powder::PICTURE, Kind::Dust, [0.94, 0.96, 1.0], [0.42, 0.62]);
        if !ground.winter.is_there() {
            // On grass nothing lies that one could throw up. Only engines smoke.
            self.effects.powder.go_on(frame.head.logic, Vec::new(), &[], &[], &self.plays.exhausts, ground.light());
            return;
        }
        let (mut movers, mut breaths) = (Vec::new(), Vec::new());
        self.tracks.feet.begin(frame.head.logic, self.view.time);
        for group in &self.frames.groups {
            let model = &self.models[group.model];
            if model.spot.is_some() && ground.winter.is_cold() {
                // His highest bone is that of his head.
                let head = model.seen.iter().filter_map(|&bone| model.poses.get(bone as usize)).fold(0.0f32, |most, pose| most.max(pose.place[2]));
                // Near enough for one to see it
                let is_near = |place: Vector, near: f32| (0..3).map(|k| (place[k] - self.view.eye[k]).powi(2)).sum::<f32>() < near * near;
                for (id, unit) in group
                    .all()
                    .map(|at| (self.frames.id(at), self.frames.unit(at)))
                    .filter(|(_, unit)| is_near(unit.place, enhance_feet::NEAR) && unit.opacity == u16::MAX && ground.snow_at(unit.place) > 0.0)
                {
                    let [x, y, z] = unit.place;
                    if z - ground.height_at(x, y) < 1.5 && ground.loose([x, y]) == Loose::Snow {
                        self.tracks.feet.stand(id, [x, y], self.view.time);
                    }
                    if !is_near(unit.place, NEAR_BY) {
                        continue;
                    }
                    let way = rotate(unit.turn.map(|k| k as f32 / 32767.0), [1.0, 0.0, 0.0]);
                    breaths.push(Breath { place: [unit.place[0], unit.place[1], unit.place[2] + (head + MOUTH) * unit.scale], way: [way[0], way[1]] });
                }
            }
            if group.marks & STANDS != 0 || model.spot.is_some() {
                continue;
            }
            for at in group.all() {
                let (unit, [was, is]) = (self.frames.unit(at), self.frames.spheres[at]);
                let step: Vector = std::array::from_fn(|k| is[k] - was[k]);
                let place = unit.place;
                if step == [0.0; 3] || unit.opacity < u16::MAX || place[2] - ground.height_at(place[0], place[1]) > 3.0 {
                    continue;
                }
                let Some(dust) = ground.hangs(place) else { continue };
                let Some([left, low, right, top, high, _]) = ground.winter.foot(unit.look, model, &self.geometry) else { continue };
                let [long, wide, high] = [0.5 * (right - left), 0.5 * (top - low), high].map(|k| k * unit.scale);
                movers.push(Mover { name: self.frames.name(at), place, step, long, wide, high, snow: enhance_lain::much(unit.controls), dust });
            }
        }
        let mut shots = Vec::new();
        for unit in frame.units.iter().filter(|unit| unit.controls & 255 != 0) {
            let controls = frame.controls.get((unit.controls >> 8) as usize..).unwrap_or_default();
            let controls = &controls[..controls.len().min((unit.controls & 255) as usize)];
            // The barrel goes back along its own length.
            let back = controls.iter().filter(|control| control.kind == MOVE).fold(0.0f32, |most, control| most.max(-control.amount));
            if !ground.winter.fires((unit.slot, unit.id), back) {
                continue;
            }
            let Some(dust) = ground.hangs(unit.place) else { continue };
            let Some([left, _, right, .., tube]) = self.models.get(unit.look as usize).and_then(|model| ground.winter.foot(unit.look, model, &self.geometry))
            else {
                continue;
            };
            let size = 0.5 * (right - left) * unit.scale;
            let turned: f32 = controls.iter().filter(|control| control.kind == TURN + 2).map(|control| control.amount).sum();
            let way = rotate(unit.turn.map(|k| k as f32 / 32767.0), [turned.cos(), turned.sin(), 0.0]);
            let [x, y] = [0, 1].map(|k| unit.place[k] + way[k] * (tube * unit.scale).max(size * 1.35));
            shots.push(Shot { place: [x, y, ground.height_at(x, y)], way: [way[0], way[1]], size, dust });
        }
        for Hole { place, size, .. } in std::mem::take(&mut ground.blasts) {
            match ground.hangs(place) {
                Some(None) => self.effects.powder.burst(place, size),
                Some(Some(dust)) => self.effects.powder.whirl(place, size, dust),
                None => {}
            }
            if let Some(trees) = self.trees.as_mut().filter(|_| ground.winter.is_cold()) {
                trees.shake(place, 2.5 * size + 12.0).into_iter().for_each(|crown| self.effects.powder.fall(crown));
            }
        }
        self.effects.own.set_winter(ground.winter.is_cold());
        self.effects.powder.go_on(frame.head.logic, movers, &shots, &breaths, &self.plays.exhausts, ground.winter.clear(ground.light()));
    }

    /// The house with this row, on the ground
    fn foot(winter: &mut Winter, unit: &Unit, model: &Model, geometry: &Geometry) -> Option<Foot> {
        let [left, low, right, top, high, _] = winter.foot(unit.look, model, geometry)?;
        let turn = unit.turn.map(|k| k as f32 / 32767.0);
        let middle = add(unit.place, rotate(turn, [0.5 * (left + right) * unit.scale, 0.5 * (low + top) * unit.scale, 0.0]));
        let along = rotate(turn, [1.0, 0.0, 0.0]);
        Some(Foot {
            middle: [middle[0], middle[1]],
            ground: unit.place[2],
            along: [along[0], along[1]],
            half: [0.5 * (right - left) * unit.scale, 0.5 * (top - low) * unit.scale],
            high: high * unit.scale,
        })
    }

    /// Where the wind heaps the snow: enhance_snow.rs
    fn look_at_houses(&mut self) {
        let Some(Ground { winter, head, .. }) = self.ground.as_mut().filter(|ground| ground.winter.is_there()) else { return };
        let mut seen = BTreeSet::new();
        for group in self.frames.groups.iter().filter(|group| group.marks & STANDS != 0) {
            for at in group.all() {
                let Some(foot) = Self::foot(winter, self.frames.unit(at), &self.models[group.model], &self.geometry) else { continue };
                seen.insert(self.frames.name(at));
                winter.stands(head, self.frames.name(at), Some(foot));
            }
        }
        let planes = self.planes;
        winter.forget(head, &seen, |place| planes.iter().all(|plane| dot([plane[0], plane[1], plane[2]], place) + plane[3] > 60.0));
    }

    /// Snow lies on the map, and is our own.
    fn winter(&self) -> Option<&Winter> {
        self.ground.as_ref().filter(|ground| ground.winter.is_cold() && ground.own.is_on(self.enhance)).map(|ground| &ground.winter)
    }

    pub fn is_cold(&self) -> bool {
        self.winter().is_some()
    }

    /// The light of the map is as in clear air.
    pub fn is_clear(&self) -> bool {
        self.winter().is_some_and(Winter::is_clear)
    }

    /// Where the sun stands that throws the shadows, and the last number of `Weather::sun`. In winter it stands lower.
    fn sun_place(&self) -> [f32; 4] {
        let [x, y, z, bright] = self.weather.sun;
        [x, y, if self.is_clear() { z * enhance_snow::LOW } else { z }, bright]
    }

    /// What clear air leaves of the light on roads, and rain of their colour, or 0 where the map's own is right
    pub fn air(&self) -> Vector {
        match &self.ground {
            Some(ground) if self.is_clear() => ground.winter.air(ground.light()),
            Some(ground) if ground.own.is_on(self.enhance) && self.enhance.has(0, Without::Green) => ground.land.on_roads(),
            _ => [0.0; 3],
        }
    }

    /// What the dark edge of a white ring for the player has of its colour, or 0 where it needs none: white on white snow nobody sees.
    pub fn pale_sign(&self) -> Vector {
        if self.is_clear() { enhance_snow::PALE_SIGN } else { [0.0; 3] }
    }

    /// The colour of shadows: what the map says, and bluer where snow lies
    pub fn shade(&self, shade: Vector) -> Vector {
        match &self.ground {
            Some(ground) if self.enhance.pictures >= 2 => ground.winter.shade(shade),
            _ => shade,
        }
    }

    /// For tools: so many bytes each of the large parts has taken of this memory, and so many of them it needs.
    pub fn weigh(&self) -> Vec<(&'static str, usize, usize)> {
        fn of<T>(name: &'static str, all: &Vec<T>) -> (&'static str, usize, usize) {
            (name, all.capacity() * size_of::<T>(), size_of_val(&all[..]))
        }
        let Geometry { vertices, indices, walls } = &self.geometry;
        let [room, size] = self.poses.bytes();
        let [wall_room, wall_size] = walls.bytes();
        let poses = self.models.iter().map(|model| of("", &model.poses)).fold((0, 0), |sum, (_, room, size)| (sum.0 + room, sum.1 + size));
        let lights = self.models.iter().map(Model::light_bytes).fold([0; 2], |sum, [room, size]| [sum[0] + room, sum[1] + size]);
        vec![
            of("vertices", vertices),
            of("corners", indices),
            ("walls of shadows that the card has not got yet", wall_room, wall_size),
            ("movements that it has not got yet", room, size),
            ("movements in models", poses.0, poses.1),
            ("movements of large lights", lights[0], lights[1]),
        ]
    }

    /// For tools: what the card works out for the last picture, a row for each pass, 0 the picture and 1 the shadows, each kind and each level: the number of the model, the pass, the level, units, calls, corners, triangles, and triangles
    /// of these that anybody shows. Silhouettes, heat, glass and lamps are left out.
    pub fn account(&self) -> Vec<[u32; 8]> {
        let mut all = Vec::new();
        for (number, group) in self.frames.groups.iter().enumerate() {
            let model = group.model;
            let batches = || self.models[model].batches.iter().enumerate().filter(|(_, batch)| batch.look.stage < Stage::Sorted);
            for (seen, level) in SEEN.into_iter().filter(|seen| *seen != Seen::Glowing).flat_map(|seen| (0..ALL).map(move |level| (seen, level))) {
                let run = self.runs[number][seen as usize].of(level);
                if run.count == 0 {
                    continue;
                }
                let spans = batches().map(|(at, batch)| match level {
                    0 => (batch.first, batch.count),
                    OURS.. => self.ours.kept(model, at),
                    _ => self.shapes.span(model, at, level),
                });
                let theirs: Vec<u32> = spans.map(|span| span.1).filter(|&count| count > 0).collect();
                let count = theirs.iter().sum::<u32>() * run.count;
                // Of a corner of theirs two and a half triangles have some, as of ours.
                let mut row = [model as u32, 0, level as u32, run.count, theirs.len() as u32, count / 4, count / 3, count / 3];
                if level >= OURS {
                    let (from, to) = self.calls_of[number][seen as usize][level - OURS];
                    self.calls[from as usize..to as usize]
                        .iter()
                        .for_each(|call| self.account_for(call, &self.ours.pieces(model, level)[call.material], 1, &mut row));
                }
                all.push(row);
            }
            for level in (0..ALL).filter(|_| number < self.casters.len()) {
                let run = self.casters[number].of(level);
                let walls = match level {
                    0 => self.models[model].walls.1,
                    OURS.. => 0,
                    _ => self.shapes.walls(model, level).1,
                };
                let mut row = [model as u32, 1, level as u32, run.count, 1, 4 * walls * run.count, 2 * walls * run.count, 2 * walls * run.count];
                if level >= OURS {
                    row[4] = 0;
                    let (from, to) = self.casts_of[number][level - OURS];
                    // A wall has two triangles, and six numbers of corners.
                    self.calls[from as usize..to as usize].iter().for_each(|call| self.account_for(call, self.ours.walls(model, level), 6, &mut row));
                }
                if row[5] > 0 {
                    all.push(row);
                }
            }
        }
        all
    }

    /// What one of `calls` adds to a row of `account`, whose spans are `by` corners long for each of their numbers
    fn account_for(&self, call: &Call, pieces: &[Piece], by: u32, row: &mut [u32; 8]) {
        row[4] += 1;
        for &Piece { part, span, corners } in pieces.iter().filter(|piece| (call.span.0..call.span.0 + call.span.1).contains(&piece.span.0)) {
            let units = &self.instances[call.run.first as usize..(call.run.first + call.run.count) as usize];
            let shows = |instance: &&Instance| self.frames.hidden(instance).get(part as usize / 32).is_none_or(|bits| bits >> (part % 32) & 1 == 0);
            row[5] += corners * call.run.count;
            row[6] += by * span.1 / 3 * call.run.count;
            row[7] += by * span.1 / 3 * units.iter().filter(shows).count() as u32;
        }
    }

    /// The card gets what has been added since the last picture.
    fn send_new(&mut self) {
        self.poses.send();
        if !std::mem::take(&mut self.is_new) {
            return;
        }
        let Geometry { vertices, indices, walls } = &mut self.geometry;
        // The array of vertices that is bound keeps both buffers. What lies where in them has to be said once, but costs nothing beside the rest.
        gl::bind_vertex_array(self.array);
        self.buffers[1].put(indices);
        self.buffers[0].put(vertices);
        lay_vertices(size_of::<Vertex>());
        lay_instances();
        walls.send();
    }

    /// Draws the ground, all units and the effects into the canvas, which is clear.
    pub fn draw(&mut self, view: &View) {
        self.begin(view);
        let [left, low, width, height] = view.viewport;
        let is_apart = self.light.open([left + width, low + height]).is_some();
        if is_apart {
            gl::clear(gl::COLOR_BUFFER_BIT | gl::DEPTH_BUFFER_BIT | gl::STENCIL_BUFFER_BIT);
        }
        self.draw_part(Part::Ground, 0);
        self.draw_part(Part::Solid, 0);
        if self.shadows == Shadows::Volumes {
            if self.behind.is_empty() {
                shadow::begin_volumes();
            }
            self.draw_part(Part::Shadows, 0);
            if !is_apart {
                shadow::end_volumes(self.cover.get_or_insert_with(shadow::cover));
            }
        }
        if is_apart {
            let [r, g, b, _] = self.weather.shade;
            self.light.darken(view, self.shade([r, g, b]), if self.shadows == Shadows::Volumes { 255 } else { 0 });
        }
        self.draw_part(Part::Glass, 0);
        self.draw_part(Part::Effects, 0);
        if is_apart {
            self.light.close(0);
        }
    }

    /// Who is in this picture, and all that its parts need. Nothing is drawn yet.
    pub fn begin(&mut self, view: &View) {
        self.send_new();
        self.ours.send(lay_bending, || lay_stiff(&mut self.nothing));
        self.show_ours();
        self.prepare_new();
        self.light.set(&self.enhance);
        self.light.is_night = self.weather.is_night();
        if self.enhance.shapes > 0 {
            self.shapes.work(&self.models, &self.geometry, self.frames.groups.iter().map(|group| group.model), lay_round);
        }
        let (hour, falls) = (self.weather.hour(), self.effects.snow.map_or(0.0, |snow| snow.velocity));
        if let Some(ground) = &mut self.ground {
            ground.land.go_on(view.time, falls, hour);
            ground.is_smooth = self.enhance.shapes > 1;
            ground.winter.clock = view.time;
            ground.winter.is_night = self.weather.is_night();
            ground.own.set_night(self.weather.is_night());
            ground.set_winter(self.weather.is_snowy());
            let is_hot = ground.own.is_on(self.enhance) && !ground.winter.is_night;
            let heat = if is_hot { ground.desert * enhance_desert::heat(ground.towards_sun()[2], self.enhance.lively) } else { 0.0 };
            self.light.heat = [heat * view.viewport[3] as f32 / 1080.0, view.time * 0.001 % 1000.0];
        }
        self.view = *view;
        self.planes = planes(&view.camera);
        self.choose();
        self.fill_block();
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.instances[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.instances);
    }

    /// Somebody else may draw between two parts, and leave the states of the card as he likes, but for: which side is the front one, what a colour is mixed by (added), all of the depth, and no samplers.
    /// `kept`: the bits of the stencil buffer that say whose units stand behind something. Shadows leave those points alone.
    pub fn draw_part(&mut self, part: Part, kept: u32) {
        if part == Part::Effects && self.effects.is_empty() {
            return;
        }
        let [x, y, width, height] = self.view.viewport;
        gl::viewport(x, y, width, height);
        gl::enable(gl::DEPTH_TEST);
        gl::depth_func(gl::LEQUAL);
        gl::enable(gl::BLEND);
        self.light.shed(0);
        self.bind_tables();
        match part {
            Part::Ground => self.draw_ground(),
            Part::Solid => {
                self.draw_spots();
                self.draw_solid();
            }
            Part::Laid => self.draw_laid(),
            Part::Shadows => {
                let marks = if self.behind.is_empty() { 0 } else { MARKS };
                if self.casters.iter().any(|runs| runs.all().count > 0) {
                    let cover = self.cover.take().unwrap_or_else(shadow::cover);
                    shadow::count_volumes(kept | marks, &cover, || self.draw_casters());
                    self.light.shed(0);
                    self.cover = Some(cover);
                } else if marks != 0 {
                    // What is left is the number of shadows.
                    gl::stencil_mask(marks & !kept);
                    gl::clear(gl::STENCIL_BUFFER_BIT);
                    gl::stencil_mask(255);
                }
            }
            Part::Glass => {
                self.is_glowing = self.light.begin_glow();
                self.draw_stages(&[Stage::Levels], |_| true, false);
                self.draw_veiled();
                if !self.enhance.is_original() {
                    self.draw_glowing();
                }
                if self.effects.is_empty() {
                    self.draw_sorted(0);
                }
                self.is_glowing = false;
                self.light.shed(0);
            }
            Part::Effects => {
                let runs = self.effects.begin(&self.view, &self.planes);
                self.is_glowing = self.light.begin_glow();
                for run in 0..runs {
                    self.effects.draw_run(run, self.is_glowing, &self.view, &self.light);
                    self.draw_sorted(run as u32);
                }
                self.is_glowing = false;
                self.light.shed(0);
            }
        }
        gl::depth_mask(1);
        gl::disable(gl::BLEND);
        if self.light.is_open {
            gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        gl::bind_vertex_array(0);
    }

    /// Before a picture begins: what vehicles have pressed into the ground that this camera sees
    pub fn press_tracks(&mut self, view: &View) {
        self.dress_trees();
        let sun = self.sun_place();
        let Some(ground) = self.ground.as_mut().filter(|ground| ground.own.is_on(self.enhance)) else { return };
        let way = flattened(view, ground);
        ground.own.pressed = self.tracks.press(view, way, self.view.time, ground, self.enhance.lively == 3);
        ground.hollow = Pressed { texture: ground.holes.draw(way, [view.viewport[2], view.viewport[3]], self.view.time), way };
        if !self.enhance.has(0, Without::Green) {
            ground.grown = Pressed::default();
            return;
        }
        let hour = self.weather.hour();
        self.green.lit.clear();
        for group in self.frames.groups.iter().filter(|group| hour == Hour::Night && group.marks & STANDS != 0) {
            let (model, geometry, ours) = (&self.models[group.model], &self.geometry, &self.ours);
            let is_ours = ours.is_shown(group.model, self.enhance.shapes);
            let walls = || if is_ours { ours.lit(group.model).to_vec() } else { enhance_windows::walls(&enhance_windows::lit(model, geometry)) };
            let Green { windows, lit, .. } = &mut self.green;
            windows.of((group.model, is_ours), group.all().map(|at| self.frames.unit(at)), walls, &self.skins, lit);
        }
        ground.grown = Pressed { texture: self.green.draw(self.trees.as_ref(), &mut self.tracks, ground, view, way, sun), way };
    }

    /// The trees as `turn` sees them, with those of our own where the better graphics have them.
    pub fn draw_trees(&mut self, turn: &ground::Turn, sways: &[f32]) {
        self.dress_trees();
        let (is_cold, is_clear) = (self.is_cold(), self.is_clear());
        let Some(trees) = &mut self.trees else { return };
        trees.is_sampled = self.light.is_sampled();
        (trees.is_cold, trees.is_clear) = (is_cold, is_clear);
        trees.draw(turn, sways);
    }
    /// Those of our own where they are wanted and the card has their pictures
    fn dress_trees(&mut self) {
        let wants_ours = self.enhance.shapes > 0 && !self.ours.is_away && self.enhance.has(0, Without::Ours);
        if let Some(trees) = &mut self.trees {
            trees.dress(wants_ours, |number| self.skins.get(&number).map_or(0, |skin| skin.texture));
        }
    }

    /// The shade of trees, over the ground and its roads
    pub fn shade_trees(&mut self, turn: &ground::Turn) {
        self.dress_trees(); // Their spots come before they do.
        let [r, g, b, _] = self.weather.shade;
        let shade = self.shade([r, g, b]);
        let (Some(ground), Some(trees)) = (&self.ground, &mut self.trees) else { return };
        if !ground.own.is_on(self.enhance) || ground.grown.texture == 0 || !self.green.lay(turn, ground, shade) {
            trees.draw_spots(turn, ground);
        }
    }

    /// What lies on roads, which are drawn already: sand from beside them, and the light of windows. The marks of blasts come over it.
    pub fn lay_on_roads(&mut self, view: &View) {
        let Some(ground) = self.ground.as_mut().filter(|ground| ground.own.is_on(self.enhance)) else { return };
        self.light.shed(0);
        if let Some(sand) = ground.sand {
            let mut roads = std::mem::take(&mut ground.roads);
            let much = ground.desert * enhance_desert::strength(self.enhance.lively);
            roads.lay(view, ground, [sand, ground.light()], much, (self.skins[&SHROUD].texture, self.weather.shroud));
            ground.roads = roads;
        }
        if !self.green.lit.is_empty() && ground.grown.texture != 0 && self.enhance.has(0, Without::Rich) {
            let mut roads = std::mem::take(&mut ground.roads);
            roads.light(view, ground, &self.green.lit, &ground.grown);
            ground.roads = roads;
        }
    }

    /// And what vehicles leave on roads and bridges. False if the ground is the game's own: then its tracks are too.
    pub fn draw_tracks(&mut self, view: &View) -> bool {
        let Some(ground) = self.ground.as_ref().filter(|ground| ground.own.is_on(self.enhance)) else { return false };
        self.light.shed(0);
        self.tracks.lay_dust(view, ground);
        true
    }

    /// Over the water that is drawn and marked: `Light::mirror`
    pub fn mirror(&mut self, view: &View) {
        let Weather { suns, shroud, .. } = self.weather;
        self.light.mirror(view, [suns[0], suns[3], shroud], self.skins[&SHROUD].texture);
    }

    fn draw_ground(&mut self) {
        let pictures = [TILES, CLOUDS, NOISE, SHROUD].map(|number| self.skins[&number].texture);
        let View { camera, place, time, .. } = self.view;
        if let Some(ground) = &mut self.ground {
            ground.draw_alone(camera, place, self.weather.shroud, time * 0.001 % 100.0, pictures, &self.frames.lights, self.enhance);
        }
    }

    fn bind_tables(&self) {
        for (unit, texture) in [(shader::UNITS, self.frames.units.texture), (shader::BONES, self.frames.bones.texture), (shader::POSES, self.poses.texture())] {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
        // Also before there is one: the shore leaves colours on this unit, and the card draws nobody who looks for numbers there.
        gl::active_texture(gl::TEXTURE0 + shader::PLAYS);
        gl::bind_texture(gl::TEXTURE_2D, self.plays.table.as_ref().map_or(0, |table| table.texture));
        let ground = self.ground.as_ref().map_or([0; 2], |ground| [ground.below.texture, ground.corners]);
        for (unit, texture) in [enhance_below::COLOURS, enhance_below::HEIGHTS].into_iter().zip(ground) {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
        self.bind_skin(shader::SHROUD, SHROUD);
    }

    fn bind_skin(&self, unit: u32, number: u32) {
        gl::active_texture(gl::TEXTURE0 + unit);
        let skin = self.skins.get(&number).unwrap_or(&self.skins[&0]);
        gl::bind_texture(skin.target(), skin.texture);
    }

    /// Points the attribute of the instances to this part of the list, for the array that is bound.
    fn point_to(&self, run: Run) {
        gl::vertex_attrib_i_pointer(8, 4, gl::UNSIGNED_INT, size_of::<Instance>() as u32, run.first * size_of::<Instance>() as u32);
    }

    /// The walls of all shadows, one call for each kind
    fn draw_casters(&mut self) {
        if self.wall_array == 0 {
            self.wall_array = gl::create_vertex_array();
            gl::bind_vertex_array(self.wall_array);
            shadow::corners();
            lay_instances();
        }
        gl::bind_vertex_array(self.wall_array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        for level in 0..ALL {
            self.leave_points(level);
            let is_round = level > 0 && level < OURS;
            gl::active_texture(gl::TEXTURE0 + shader::WALLS);
            gl::bind_texture(gl::TEXTURE_2D, if is_round { self.shapes.wall_table() } else { self.geometry.walls.texture() });
            for number in 0..self.casters.len() {
                let (run, kind) = (self.casters[number].of(level), self.frames.groups[number].model);
                let model = &self.models[kind];
                let one = [match level {
                    0 => model.walls,
                    OURS.. => (0, 0),
                    _ => self.shapes.walls(kind, level),
                }]
                .map(|span| Call { material: 0, span, run, is_chosen: false });
                let calls = match level {
                    OURS.. => &self.calls[self.casts_of[number][level - OURS].0 as usize..self.casts_of[number][level - OURS].1 as usize],
                    _ => &one,
                };
                if run.count == 0 || calls.iter().all(|call| call.span.1 == 0) {
                    continue;
                }
                let traits = Traits(if model.is_controlled { CONTROLLED } else { 0 });
                let program = self.wall_programs.entry(traits).or_insert_with(|| shader::wall_program(traits));
                gl::use_program(program.number);
                for call in calls {
                    gl::vertex_attrib_i_pointer(8, 4, gl::UNSIGNED_INT, size_of::<Instance>() as u32, call.run.first * size_of::<Instance>() as u32);
                    shadow::draw(program, call.span, call.run.count);
                }
            }
        }
        self.leave_points(0);
    }
    /// `Without::Points`, for what is drawn from now on
    fn leave_points(&self, level: usize) {
        if !self.enhance.has(0, Without::Points) {
            if level >= OURS { gl::enable(gl::RASTERIZER_DISCARD) } else { gl::disable(gl::RASTERIZER_DISCARD) }
        }
    }

    /// The dark spots below soldiers. They lie on the ground and under all units.
    fn draw_spots(&mut self) {
        let Some(ground) = self.ground.as_ref().filter(|_| self.shadows != Shadows::None) else { return };
        let (mut is_ready, is_cold) = (false, self.is_cold());
        for (number, group) in self.frames.groups.iter().enumerate() {
            let Some(Spot { texture, size, offset }) = self.models[group.model].spot else { continue };
            self.bind_skin(shader::SKIN, texture);
            let program = self.spot_programs[is_cold as usize].get_or_insert_with(|| shader::spot_program(is_cold));
            if !std::mem::replace(&mut is_ready, true) {
                gl::use_program(program.number);
                gl::bind_vertex_array(self.spot_array);
                gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
                // Nobody reads the first one, but without it Firefox does extra work for each call.
                for index in [0, 8] {
                    gl::enable_vertex_attrib_array(index);
                    gl::vertex_attrib_divisor(index, 1);
                    gl::vertex_attrib_i_pointer(index, 4, gl::UNSIGNED_INT, size_of::<Instance>() as u32, 0);
                }
                for (unit, texture) in [(shader::CORNERS, ground.corners), (shader::CELLS, ground.cells)] {
                    gl::active_texture(gl::TEXTURE0 + unit);
                    gl::bind_texture(gl::TEXTURE_2D, texture);
                }
                gl::depth_mask(0);
                gl::mix(gl::ZERO, gl::SRC_COLOR);
            }
            gl::uniform4f(program.spot, 1.0 / size[0], 1.0 / size[1], 0.5 - offset[0] / size[0], 0.5 + offset[1] / size[1]);
            let runs = self.runs[number].map(|runs| runs.all());
            self.point_to(runs[0]);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6 * shader::SPOT_ACROSS * shader::SPOT_ACROSS, runs.iter().map(|run| run.count).sum());
        }
    }

    /// Whom one can see through is drawn later, but where a building is in the picture the original draws him here too, without a colour, for the marks in the stencil buffer (`flushOccludedObjectsIntoStencil`). What of him
    /// has a level or is sorted only goes into a list then, and comes out of it with its colour and whole: so the lamp of a hidden motorcycle is twice as bright beside a building.
    fn draws_twice(&self, group: &Group) -> bool {
        self.has_both && self.enhance.is_original() && group.marks & SHINES_THROUGH != 0
    }

    /// What nobody sees through. If somebody may stand behind a building, then the buildings come last, and the stencil buffer knows where they cover him: there his silhouette is laid over them.
    ///
    /// Of an enemy who hides and was found only the heat is seen, and that writes no depth. In the original it has its turn here, so that shadows, trees and buildings lie over it, also those behind him.
    fn draw_solid(&mut self) {
        const STAGES: [Stage; 2] = [Stage::Solid, Stage::Edges];
        let heat_is_first = self.enhance.is_original() && self.runs.iter().any(|runs| runs[Seen::Glowing as usize].all().count > 0);
        if self.behind.is_empty() {
            let has_both = self.has_both;
            self.draw_stages(&STAGES, |group| !heat_is_first || !has_both || group.marks & HIDES == 0, false);
            if heat_is_first {
                self.draw_glowing();
                if has_both {
                    self.draw_stages(&STAGES, |group| group.marks & HIDES != 0, false);
                }
            }
            return;
        }
        gl::enable(gl::STENCIL_TEST);
        gl::stencil_mask(255);
        gl::clear(gl::STENCIL_BUFFER_BIT);
        let on_pass = |compare: u32, reference: u32, fail: u32, pass: u32| {
            gl::stencil_func(compare, reference as i32, 255);
            gl::stencil_op_separate(gl::FRONT_AND_BACK, fail, gl::KEEP, pass);
        };
        on_pass(gl::ALWAYS, SOMEBODY, gl::KEEP, gl::REPLACE);
        self.draw_stages(&STAGES, |group| group.marks & HIDES == 0, true);
        if heat_is_first {
            gl::stencil_mask(0);
            self.draw_glowing();
        }
        gl::stencil_mask(255);
        gl::color_mask(0);
        gl::depth_mask(0);
        self.draw_shapes(0, |scene, number| scene.behind[number][Seen::Glowing as usize]);
        gl::color_mask(gl::COLOUR);
        self.light.shed(0);
        gl::depth_mask(1);
        // Whom one sees through is drawn later. The original marks him here, wherever he stands.
        on_pass(gl::NEVER, SOMEBODY, gl::REPLACE, gl::KEEP);
        self.draw_shapes(0, |scene, number| scene.behind[number][Seen::Veiled as usize]);
        gl::stencil_mask(BEHIND);
        on_pass(gl::ALWAYS, BEHIND, gl::KEEP, gl::REPLACE);
        self.draw_stages(&STAGES, |group| group.marks & HIDES != 0, false);
        // Each point once, whatever lies over each other there. The marks stay, since no shadow falls on a silhouette.
        gl::stencil_mask(SHOWN);
        on_pass(gl::EQUAL, SOMEBODY | BEHIND, gl::KEEP, gl::INVERT);
        gl::depth_mask(0);
        gl::mix(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
        for seen in SEEN {
            // Before a building the heat is seen, unless it is under it.
            gl::depth_func(if seen == Seen::Glowing && !heat_is_first { gl::GREATER } else { gl::ALWAYS });
            self.draw_shapes(SILHOUETTE, |scene, number| scene.behind[number][seen as usize]);
        }
        gl::depth_func(gl::LEQUAL);
        gl::stencil_mask(255);
        gl::disable(gl::STENCIL_TEST);
    }

    /// Nobody stands behind them for whom they would have marks: they are a part of the ground.
    fn draw_laid(&mut self) {
        self.is_glaring = self.light.begin_glare();
        for number in 0..self.frames.groups.len() {
            let model = self.frames.groups[number].model;
            if self.models[model].is_laid {
                let runs = self.runs[number][Seen::Whole as usize];
                (OURS..ALL).filter(|&level| runs.counts[level] > 0).for_each(|level| self.draw_ours(number, level, Seen::Whole));
            }
        }
        if std::mem::take(&mut self.is_glaring) {
            self.light.shed(0);
        }
    }

    /// `marks`: with a stencil buffer that notes where somebody is seen who shines through buildings
    fn draw_stages(&mut self, stages: &[Stage], wants: impl Fn(&Group) -> bool, marks: bool) {
        if stages.contains(&Stage::Solid) && !self.enhance.has(0, Without::Hidden) {
            self.draw_depths(&wants);
        }
        self.is_glaring = stages.contains(&Stage::Solid) && self.light.begin_glare();
        let group_of = self.group_of();
        let mut state = State::default();
        let runs = std::mem::take(&mut self.runs);
        for &stage in stages {
            for (level, _) in self.has_level.into_iter().enumerate().filter(|&(_, has)| has) {
                for at in 0..self.turns.len() {
                    let Turn { look, model, batch } = self.turns[at];
                    let Some(number) = group_of[model].filter(|&number| look.stage == stage && wants(&self.frames.groups[number])) else { continue };
                    let shines = self.frames.groups[number].marks & SHINES_THROUGH != 0;
                    if marks && state.marks != Some(shines) {
                        state.marks = Some(shines);
                        gl::stencil_mask(if shines { 255 } else { 0 });
                    }
                    self.draw_run(&mut state, &look, model, batch, level, false, runs[number][Seen::Whole as usize].of(level));
                    if stage == Stage::Levels {
                        // The original draws them later, when it no longer knows that only the heat is wanted.
                        self.draw_run(&mut state, &look, model, batch, level, false, runs[number][Seen::Glowing as usize].of(level));
                        if self.draws_twice(&self.frames.groups[number]) {
                            self.is_opaque = true;
                            self.draw_run(&mut state, &look, model, batch, level, false, runs[number][Seen::Veiled as usize].of(level));
                            self.is_opaque = false;
                        }
                    }
                }
                if level < OURS || stage != Stage::Solid {
                    continue;
                }
                for (number, runs) in runs.iter().enumerate() {
                    let group = self.frames.groups[number];
                    if wants(&group) && !self.models[group.model].is_laid && runs[Seen::Whole as usize].counts[level] > 0 {
                        if marks {
                            gl::stencil_mask(if group.marks & SHINES_THROUGH != 0 { 255 } else { 0 });
                        }
                        self.draw_ours(number, level, Seen::Whole);
                        state = State::default();
                    }
                }
            }
        }
        self.runs = runs;
        if std::mem::take(&mut self.is_glaring) {
            self.light.shed(0);
        }
    }

    /// `Without::Hidden`: only how near all of ours is that has no holes
    fn draw_depths(&mut self, wants: &impl Fn(&Group) -> bool) {
        self.light.shed(0);
        gl::color_mask(0);
        gl::depth_mask(1);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        if self.light.is_open {
            gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        for number in 0..self.frames.groups.len() {
            let group = self.frames.groups[number];
            if !wants(&group) {
                continue;
            }
            let traits = Traits(SILHOUETTE | self.bones_of(group.model) | shader::OURS);
            for level in OURS..ALL {
                let (from, to) = self.calls_of[number][Seen::Whole as usize][level - OURS];
                for at in from..to {
                    let Call { material, span: (first, count), run, .. } = self.calls[at as usize];
                    let material = self.ours.material(group.model, material);
                    if material.holes > 0.0 || material.marks & enhance_own::SOFT != 0 {
                        continue;
                    }
                    gl::use_program(self.shape_programs.entry(traits).or_insert_with(|| shader::shape_program(traits)).number);
                    gl::bind_vertex_array(self.ours.array(group.model));
                    gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
                    self.point_to(run);
                    if material.marks & enhance_own::TWO_SIDED != 0 {
                        gl::disable(gl::CULL_FACE)
                    } else {
                        gl::enable(gl::CULL_FACE)
                    }
                    gl::draw_elements_instanced(gl::TRIANGLES, count, gl::UNSIGNED_INT, first * 4, run.count);
                }
            }
        }
        gl::color_mask(gl::COLOUR);
        self.light.shed(0);
    }

    /// Units in one colour, a call for each group. Where that is their heat, each has the game's shape: its faces add up, and more of them would be brighter.
    fn draw_shapes(&mut self, traits: u32, run_of: impl Fn(&Scene, usize) -> Runs) {
        gl::enable(gl::CULL_FACE);
        if self.light.is_open {
            gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        for number in 0..self.frames.groups.len() {
            let runs = run_of(self, number);
            let kind = self.frames.groups[number].model;
            let model = &self.models[kind];
            let traits = traits | if model.is_controlled { CONTROLLED } else { 0 } | if self.is_glowing { GLOWS } else { 0 };
            let (theirs, first) = if traits & SILHOUETTE != 0 { (runs.theirs(), OURS) } else { (runs.all(), ALL) };
            if theirs.count > 0 {
                self.draw_shape(traits, self.array, model.shape, theirs);
            }
            for level in (first..ALL).filter(|&level| runs.counts[level] > 0) {
                let men = if self.ours.is_man(kind) { MEN } else { 0 };
                self.draw_shape(traits | shader::OURS | men, self.ours.array(kind), self.ours.whole(kind, level), runs.of(level));
                for batch in 0..self.models[kind].batches.len() {
                    if self.models[kind].batches[batch].look.is_shape {
                        self.draw_shape(traits, self.array, self.ours.kept(kind, batch), runs.of(level));
                    }
                }
            }
        }
    }
    fn draw_shape(&mut self, traits: u32, array: u32, (first, count): (u32, u32), run: Run) {
        if count == 0 {
            return;
        }
        gl::bind_vertex_array(array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::use_program(self.shape_programs.entry(Traits(traits)).or_insert_with(|| shader::shape_program(Traits(traits))).number);
        self.point_to(run);
        gl::draw_elements_instanced(gl::TRIANGLES, count, gl::UNSIGNED_INT, first * 4, run.count);
    }

    /// What the programs of a model of our own have to know of its bones
    fn bones_of(&self, model: usize) -> u32 {
        (if self.models[model].is_controlled { CONTROLLED } else { 0 }) | if self.ours.is_man(model) { MEN } else { 0 }
    }
    fn traits_of_ours(&self, model: usize, material: &enhance_own::Material, is_sampled: bool, glows: bool, glares: bool, is_veiled: bool) -> Traits {
        let (has_holes, is_veiled) = (material.holes > 0.0, is_veiled || material.marks & enhance_own::SOFT != 0);
        let traits = [
            (self.ours.moved(model).is_some(), DRIVES),
            (is_veiled, VEILED),
            (has_holes, ALPHA_TEST),
            (is_sampled && has_holes && !is_veiled, SAMPLED),
            (glows, GLOWS),
            (glares, GLARES),
            (!self.enhance.has(0, Without::Lit), PLAIN),
            (!self.enhance.has(0, Without::Gloss), LESS),
        ];
        Traits(shader::OURS | FINE | self.bones_of(model) | traits.into_iter().filter(|&(is_so, _)| is_so).map(|(_, bit)| bit).sum::<u32>())
    }

    /// Those of this group whose model is our own, by its materials and by what they show
    fn draw_ours(&mut self, group: usize, level: usize, seen: Seen) {
        let (model, is_veiled, (from, to)) = (self.frames.groups[group].model, seen == Seen::Veiled, self.calls_of[group][seen as usize][level - OURS]);
        gl::bind_vertex_array(self.ours.array(model));
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::depth_mask(1);
        gl::depth_func(gl::LEQUAL);
        self.leave_points(level);
        let mut last = None;
        for at in from..to {
            let Call { material, span: (first, count), run, .. } = self.calls[at as usize];
            if last.replace(material) != Some(material) {
                self.take_material(model, &self.ours.material(model, material), is_veiled);
            }
            self.point_to(run);
            gl::draw_elements_instanced(gl::TRIANGLES, count, gl::UNSIGNED_INT, first * 4, run.count);
        }
        self.leave_points(0);
    }

    fn take_material(&mut self, model: usize, material: &enhance_own::Material, is_veiled: bool) {
        let is_soft = material.marks & enhance_own::SOFT != 0;
        gl::mix(gl::ONE, if is_veiled || is_soft { gl::ONE_MINUS_SRC_ALPHA } else { gl::ZERO });
        let mut numbers = material.numbers();
        numbers[2][2] = (is_soft && self.models[model].is_laid) as u32 as f32;
        let is_sampled = self.light.is_sampled() && material.holes > 0.0 && !is_veiled;
        let traits = self.traits_of_ours(model, material, is_sampled, self.is_glowing, self.is_glaring, is_veiled);
        let program = self.programs.entry(traits).or_insert_with(|| shader::unit_program(traits));
        gl::use_program(program.number);
        gl::uniform4fv(program.matter, &numbers);
        gl::uniform4f(program.scroll, 0.0, 0.0, 0.0, 0.0);
        if self.light.is_open {
            if is_sampled { gl::enable(gl::SAMPLE_ALPHA_TO_COVERAGE) } else { gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE) }
        }
        if material.marks & enhance_own::TWO_SIDED != 0 {
            gl::disable(gl::CULL_FACE)
        } else {
            gl::enable(gl::CULL_FACE)
        }
        let units = [shader::OWN_PICTURES, shader::OWN_PICTURES + 1, shader::OWN_PICTURES + 2, shader::OWN_GLOW];
        for (unit, (number, none)) in units.into_iter().zip(material.pictures.into_iter().zip([0, 1, 0, 0])) {
            gl::active_texture(gl::TEXTURE0 + unit);
            let skin = self.skins.get(&number).filter(|skin| number > 0 && skin.is_flat);
            gl::bind_texture(gl::TEXTURE_2D, skin.map_or(self.ours.plain[none], |skin| skin.texture));
        }
    }

    /// Enemies who hide and were detected
    fn draw_glowing(&mut self) {
        gl::depth_mask(0);
        gl::mix(gl::ONE, gl::ONE);
        self.draw_shapes(0, |scene, number| scene.runs[number][Seen::Glowing as usize]);
    }

    /// Those that one can see through, whole: they write depth, so what stands in front hides the rest of them.
    fn draw_veiled(&mut self) {
        let mut state = State::default();
        for number in 0..self.runs.len() {
            let runs = self.runs[number][Seen::Veiled as usize];
            let model = self.frames.groups[number].model;
            for level in (0..ALL).filter(|&level| runs.counts[level] > 0) {
                // What is left of the game's comes behind ours: the light of a lamp that hangs in an entrance would lie below our walls.
                if level >= OURS {
                    self.draw_ours(number, level, Seen::Veiled);
                    state = State::default();
                }
                for at in 0..self.models[model].order.len() {
                    let batch = self.models[model].order[at];
                    let look = self.models[model].batches[batch].look;
                    if look.stage < Stage::Sorted {
                        self.draw_run(&mut state, &look, model, batch, level, true, runs.of(level));
                    }
                }
            }
        }
    }

    /// Glass, lamps and flames that come behind this run of the effects
    fn draw_sorted(&mut self, run: u32) {
        let mut state = State::default();
        let items = std::mem::take(&mut self.items);
        let range = items.partition_point(|item| item.run < run)..items.partition_point(|item| item.run <= run);
        let mut first = self.visible + range.start;
        for same in items[range].chunk_by(|a, b| (a.layer, a.turn, a.level, a.triangle) == (b.layer, b.turn, b.level, b.triangle)) {
            let Turn { look, model, batch } = self.turns[same[0].turn as usize];
            self.triangle = same[0].triangle;
            self.draw_run(&mut state, &look, model, batch, same[0].level as usize, false, Run { first: first as u32, count: same.len() as u32 });
            first += same.len();
        }
        self.triangle = 0;
        self.items = items;
    }

    fn group_of(&self) -> Vec<Option<usize>> {
        let mut group_of = vec![None; self.models.len()];
        for (number, group) in self.frames.groups.iter().enumerate() {
            group_of[group.model] = Some(number);
        }
        group_of
    }

    /// Who is in the picture, what of it has to be drawn from the back to the front, and whose shadow falls into it. In this order they lie in the list.
    fn choose(&mut self) {
        let (view, planes) = (&self.view, &self.planes);
        self.instances.clear();
        self.runs.clear();
        self.items.clear();
        let models = &self.models;
        // How much larger something is in the picture than its size over its distance
        let wide =
            view.camera[0..2].iter().map(|row| dot([row[0], row[1], row[2]], [row[0], row[1], row[2]]).sqrt()).fold(0.0, |a, b| if b > a { b } else { a });
        let points = view.points();
        let [x, y, z, _] = self.sun_place();
        let (shapes, ours) = (&mut self.shapes, &self.ours);
        let (enhance, step) = (self.enhance, self.enhance.shapes);
        let is_original = self.enhance.is_original();
        let forward = view.camera[3];
        let points_at = |ball: &[f32; 4], scale: f32| {
            let depth = dot([forward[0], forward[1], forward[2]], [ball[0], ball[1], ball[2]]) + forward[3];
            points * scale / if depth > 1.0 { depth } else { 1.0 }
        };
        let mut level_of = |model: usize, ball: &[f32; 4], scale: f32| {
            let points = points_at(ball, scale);
            let own = ours.level(model, points, step).filter(|_| enhance.has(0, Without::Ours));
            own.unwrap_or_else(|| shapes.level(model, ball[3] / scale, points, step))
        };
        self.seen = [[f32::MAX; 2], [f32::MIN; 2]];
        self.has_level = [false; ALL];
        self.calls.clear();
        self.calls_of.clear();
        self.casts_of.clear();
        self.levels.clear();
        self.levels.resize(self.frames.instances.len(), 0);
        for group in &self.frames.groups {
            let model = group.model;
            let runs = SEEN.map(|seen| {
                let sorted = if seen == Seen::Glowing { &[][..] } else { &self.last_turns[model] };
                let is_twice = seen == Seen::Veiled && group.marks & SHINES_THROUGH != 0;
                let first = self.instances.len();
                for at in group.range(seen) {
                    let sphere = between(&self.frames.spheres[at], view.phase);
                    if !planes.iter().all(|plane| plane[0] * sphere[0] + plane[1] * sphere[1] + plane[2] * sphere[2] + plane[3] > -sphere[3]) {
                        continue;
                    }
                    let unit = self.frames.unit(at);
                    let instance = self.frames.instances[at];
                    for k in 0..2 {
                        self.seen[0][k] = self.seen[0][k].min(sphere[k] - sphere[3]);
                        self.seen[1][k] = self.seen[1][k].max(sphere[k] + sphere[3]);
                    }
                    let level = level_of(model, &sphere, unit.scale);
                    self.levels[at] = level as u8;
                    if level == 0 {
                        self.instances.push(instance)
                    } else {
                        self.later[level - 1].push(instance)
                    }
                    let hidden = unit.all_hidden();
                    for &turn in sorted {
                        let Batch { meshes, ball, .. } = models[model].batches[self.turns[turn as usize].batch];
                        if meshes != Hidden::default() && (0..meshes.len()).all(|k| hidden[k] & meshes[k] == meshes[k]) {
                            continue;
                        }
                        let middle = add(
                            [sphere[0], sphere[1], sphere[2]],
                            rotate(unit.turn.map(|k| k as f32 / 32767.0), [ball[0], ball[1], ball[2]].map(|k| k * unit.scale)),
                        );
                        let seen = view.camera.map(|row| dot([row[0], row[1], row[2]], middle) + row[3]);
                        let place = cover(seen, ball[3] * unit.scale, wide);
                        let item = Item { place, depth: seen[3], turn, level: level as u32, run: 0, layer: 0, is_twice, triangle: 0, instance };
                        let Batch { first, count, .. } = models[model].batches[self.turns[turn as usize].batch];
                        if !is_original || level >= OURS || place[2] < LARGE || count > 3 * TRIANGLES {
                            self.items.push(item);
                            continue;
                        }
                        let turn = unit.turn.map(|k| k as f32 / 32767.0);
                        for (number, corners) in self.geometry.indices[first as usize..(first + count) as usize].chunks_exact(3).enumerate() {
                            let seen = [0, 1, 2].map(|k| {
                                let vertex = &self.geometry.vertices[corners[k] as usize];
                                let bone = self.frames.light(at, models, vertex.bone);
                                let spot = add(bone.place, rotate(bone.turn, vertex.place)).map(|k| k * unit.scale);
                                let spot = add([sphere[0], sphere[1], sphere[2]], rotate(turn, spot));
                                view.camera.map(|row| dot([row[0], row[1], row[2]], spot) + row[3])
                            });
                            let middle: [f32; 4] = std::array::from_fn(|k| (seen[0][k] + seen[1][k] + seen[2][k]) / 3.0);
                            let reach = seen.iter().map(|corner| (0..2).map(|k| (corner[k] - middle[k]).powi(2)).sum::<f32>().sqrt()).fold(0.0, f32::max);
                            let depth = middle[3];
                            self.items.push(Item { place: cover(middle, reach / wide, wide), depth, triangle: number as u32 + 1, ..item });
                        }
                    }
                }
                let runs = in_levels(first, &mut self.instances, &mut self.later);
                (0..ALL).for_each(|level| self.has_level[level] |= runs.counts[level] > 0);
                runs
            });
            let mut of_group = [[(0, 0); ALL - OURS]; SEEN.len()];
            for (seen, level) in [Seen::Whole, Seen::Veiled].into_iter().flat_map(|seen| (OURS..ALL).map(move |level| (seen, level))) {
                let run = runs[seen as usize].of(level);
                if run.count == 0 {
                    continue;
                }
                let from = self.calls.len() as u32;
                for (material, pieces) in ours.pieces(model, level).iter().enumerate() {
                    gather(pieces, material, run, &self.instances, &self.frames, &mut self.calls, &mut self.worn);
                }
                of_group[seen as usize][level - OURS] = (from, self.calls.len() as u32);
            }
            self.calls_of.push(of_group);
            self.runs.push(runs);
        }
        self.visible = self.instances.len();
        let has =
            |mark: u8| self.frames.groups.iter().zip(&self.runs).any(|(group, runs)| group.marks & mark != 0 && runs.iter().any(|runs| runs.all().count > 0));
        self.has_both = has(HIDES) && has(SHINES_THROUGH);
        if self.has_both && self.enhance.is_original() {
            let twice: Vec<Item> = self.items.iter().filter(|item| item.is_twice).copied().collect();
            self.items.extend(twice);
        }
        self.items.sort_by(|a, b| b.depth.total_cmp(&a.depth).then(a.turn.cmp(&b.turn)));
        layers(&mut self.items, &mut self.board);
        self.effects.own.is_chosen = self.enhance.pictures >= 1;
        self.effects.own.is_on = self.effects.own.is_chosen && self.effects.own.is_there();
        let ground = self.ground.as_ref().filter(|ground| ground.own.is_on(self.enhance));
        let lumps = if ground.is_some() { self.tracks.lumps(view.time) } else { Vec::new() };
        self.effects.choose(view, planes, wide, ground, &lumps, &mut self.items);
        self.light.blinds = self.effects.blaze.blinds;
        self.items.sort_by_key(|item| (item.run, item.layer, item.turn, item.level, item.triangle));
        self.instances.extend(self.items.iter().map(|item| item.instance));

        self.casters.clear();
        let groups = if self.shadows == Shadows::None { &[][..] } else { &self.frames.groups[..] };
        for group in groups {
            let model = group.model;
            let start = self.instances.len();
            for at in group.all().filter(|&at| self.frames.casts[at] && models[model].walls.1 > 0) {
                let ball = between(&self.frames.spheres[at], view.phase);
                let unit = self.frames.unit(at);
                let end = shadow::end_of(&ball, shadow::own_sun([x, y, z], unit.sun), ball[2] - unit.reach);
                let is_near = |plane: &[f32; 4], place: Vector| dot([plane[0], plane[1], plane[2]], place) + plane[3] > -ball[3];
                if planes.iter().all(|plane| is_near(plane, [ball[0], ball[1], ball[2]]) || is_near(plane, end)) {
                    let level = match level_of(model, &ball, unit.scale) {
                        OURS.. => Ours::shade(points_at(&ball, unit.scale)),
                        level => level,
                    };
                    if level == 0 { &mut self.instances } else { &mut self.later[level - 1] }.push(self.frames.instances[at]);
                }
            }
            let runs = in_levels(start, &mut self.instances, &mut self.later);
            self.casts_of.push(std::array::from_fn(|at| {
                let (level, from) = (OURS + at, self.calls.len() as u32);
                gather(ours.walls(model, level), 0, runs.of(level), &self.instances, &self.frames, &mut self.calls, &mut self.worn);
                (from, self.calls.len() as u32)
            }));
            self.casters.push(runs);
        }
        self.choose_behind(wide);
        let first = self.instances.len() as u32;
        self.instances.append(&mut self.worn);
        self.calls.iter_mut().filter(|call| call.is_chosen).for_each(|call| call.run.first += first);
    }

    /// Who may stand behind a building. Most of the time nobody does, and then no more is done about it.
    fn choose_behind(&mut self, wide: f32) {
        self.behind.clear();
        let groups = &self.frames.groups;
        if !self.has_both {
            return;
        }
        // What it covers of the picture, and how far off its middle is
        let circle = |at: usize| {
            let sphere = between(&self.frames.spheres[at], self.view.phase);
            let seen = self.view.camera.map(|row| dot([row[0], row[1], row[2]], [sphere[0], sphere[1], sphere[2]]) + row[3]);
            (cover(seen, sphere[3], wide), seen[3], sphere[3])
        };
        self.nearest.clear();
        self.nearest.resize(BOARD[0] * BOARD[1], f32::MAX);
        for at in groups.iter().filter(|group| group.marks & HIDES != 0).flat_map(|group| group.range(Seen::Whole)) {
            let (place, depth, radius) = circle(at);
            for field in fields(place).flatten() {
                self.nearest[field] = self.nearest[field].min(depth - radius);
            }
        }
        let mut found = false;
        for group in groups {
            let runs = SEEN.map(|seen| {
                let first = self.instances.len();
                if group.marks & SHINES_THROUGH != 0 {
                    for at in group.range(seen).filter(|&at| self.frames.unit(at).marks & SHINES_THROUGH != 0) {
                        let (place, depth, radius) = circle(at);
                        // A building covers the heat also where it is farther away: `draw_solid`.
                        let reach = if seen == Seen::Glowing { f32::MAX } else { depth + radius };
                        if fields(place).flatten().any(|field| self.nearest[field] < reach) {
                            let level = self.levels[at] as usize;
                            if level == 0 { &mut self.instances } else { &mut self.later[level - 1] }.push(self.frames.instances[at]);
                        }
                    }
                }
                in_levels(first, &mut self.instances, &mut self.later)
            });
            found |= runs.iter().any(|runs| runs.all().count > 0);
            self.behind.push(runs);
        }
        if !found {
            self.behind.clear();
        }
    }

    fn fill_block(&self) {
        let view = &self.view;
        let Weather { suns, houses, shade, shroud, .. } = self.weather;
        let four = |[x, y, z]: Vector, w: f32| [x, y, z, w];
        let lights = enhance_light::fires(&self.frames.on_their_way(&self.frames.lights, view.phase), self.weather.is_night() && !self.enhance.is_original());
        let Reached { cells, way: cell_way } = Reached::of(&lights, self.seen);
        let mut picture = Picture {
            camera: view.camera,
            place: [view.place[0], view.place[1], self.enhance.is_original() as u32 as f32, view.place[3]],
            eye: four(view.eye, view.phase),
            right: four(view.right, view.time * 0.001 % 100.0),
            up: four(view.up, if self.light.has(enhance_light::TOUCH, Without::Lamps) { lights.len().min(LIGHTS) as f32 } else { 0.0 }),
            suns,
            houses,
            lights: [[0.0; 4]; 3 * LIGHTS],
            shade,
            sun_place: self.sun_place(),
            shroud,
            ground: self.ground.as_ref().map_or([0.0; 4], |ground| [ground.head.border as f32, ground.head.cell, ground.head.step, 0.0]),
            lying: enhance_lain::colour(self.ground.as_ref().and_then(|ground| ground.sand)),
            below_place: self.ground.as_ref().map_or([0.0; 4], |ground| ground.below.place),
            below_light: self.ground.as_ref().map_or([0.0; 4], |ground| enhance_below::thrown(ground.winter.clear(ground.light()))),
            cell_way,
            cells,
        };
        for (light, to) in lights.iter().zip(picture.lights.chunks_exact_mut(3)) {
            // DX8Wrapper::Set_Light_Environment
            let linear = if (light.inner - light.outer).abs() < 1e-5 { 0.0 } else { 0.1 / light.inner };
            to.copy_from_slice(&[four(light.place, light.outer), four(light.diffuse, linear), four(light.ambient, light.inner)]);
        }
        if self.is_clear() {
            for colour in picture.suns.chunks_exact_mut(shader::SET_SIZE).flat_map(|set| &mut set[3..]) {
                let [r, g, b] = enhance_snow::clear([colour[0], colour[1], colour[2]]);
                *colour = [r, g, b, colour[3]];
            }
        }
        gl::bind_buffer(gl::UNIFORM_BUFFER, self.block);
        gl::buffer_sub_data(gl::UNIFORM_BUFFER, 0, &[picture]);
        gl::bind_buffer_base(gl::UNIFORM_BUFFER, 0, self.block);
    }

    fn draw_run(&mut self, state: &mut State, look: &Look, model: usize, batch: usize, level: usize, is_veiled: bool, run: Run) {
        if level >= OURS {
            self.draw_batch(state, look, model, batch, level, is_veiled, true, run);
        }
        self.draw_batch(state, look, model, batch, level, is_veiled, false, run);
    }
    /// `is_hung`: what of it hangs at the end of the barrel of one of our men
    #[allow(clippy::too_many_arguments)]
    fn draw_batch(&mut self, state: &mut State, look: &Look, model: usize, batch: usize, level: usize, is_veiled: bool, is_hung: bool, run: Run) {
        let Batch { first, count, .. } = self.models[model].batches[batch];
        let is_round = level > 0 && level < OURS;
        let (first, count) = match level {
            0 if self.triangle > 0 => (first + 3 * (self.triangle - 1), 3),
            0 => (first, count),
            OURS.. if is_hung => self.ours.hung(model, batch),
            OURS.. => self.ours.kept(model, batch),
            _ => self.shapes.span(model, batch, level),
        };
        if run.count == 0 || count == 0 {
            return;
        }
        if state.is_round != Some(is_round) {
            state.is_round = Some(is_round);
            gl::bind_vertex_array(if is_round { self.shapes.array } else { self.array });
            gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        }
        let is_sampled = self.light.is_sampled() && look.alpha_test && look.blend == Blend::None && !is_veiled;
        let lit = Lit {
            is_fine: self.light.has(enhance_light::FINE, Without::Units),
            has_matter: self.light.has(enhance_matter::MATTER, Without::Units),
            is_sampled: self.light.is_sampled(),
            glows: self.is_glowing,
            glares: self.is_glaring,
            is_opaque: self.is_opaque,
        };
        let traits = traits_of(look, self.body(look, model, is_round, is_hung), is_veiled, lit);
        let program = self.programs.entry(traits).or_insert_with(|| {
            state.program = 0;
            shader::unit_program(traits)
        });
        let scroll_place = program.scroll;
        if state.program != program.number {
            state.program = program.number;
            state.scroll = None;
            gl::use_program(program.number);
        }
        // An additive mesh does not change to alpha: it would get a black edge. (`Render_Override`)
        let blend = match look.blend {
            _ if traits.0 & VEILED != 0 => (gl::ONE, gl::ONE_MINUS_SRC_ALPHA),
            Blend::None => (gl::ONE, gl::ZERO),
            Blend::Add => (gl::ONE, gl::ONE),
            Blend::Alpha => (gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA),
            Blend::Screen => (gl::ONE, gl::ONE_MINUS_SRC_COLOR),
            Blend::Multiply => (gl::ZERO, gl::SRC_COLOR),
        };
        if state.blend != Some(blend) {
            state.blend = Some(blend);
            gl::mix(blend.0, blend.1);
        }
        if state.writes_depth != Some(look.writes_depth) {
            state.writes_depth = Some(look.writes_depth);
            gl::depth_mask(look.writes_depth as u32);
        }
        if self.light.is_open && state.is_sampled != Some(is_sampled) {
            state.is_sampled = Some(is_sampled);
            if is_sampled { gl::enable(gl::SAMPLE_ALPHA_TO_COVERAGE) } else { gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE) }
        }
        if state.is_in_front != Some(look.is_in_front) {
            state.is_in_front = Some(look.is_in_front);
            gl::depth_func(if look.is_in_front { gl::ALWAYS } else { gl::LEQUAL });
        }
        if state.two_sided != Some(look.two_sided) {
            state.two_sided = Some(look.two_sided);
            if look.two_sided { gl::disable(gl::CULL_FACE) } else { gl::enable(gl::CULL_FACE) }
        }
        if state.skin != Some(look.texture) {
            state.skin = Some(look.texture);
            self.bind_skin(shader::SKIN, look.texture);
        }
        if state.detail != Some(look.detail) && (look.detail_kind != 0 || look.detail_alpha) {
            state.detail = Some(look.detail);
            self.bind_skin(shader::DETAIL, look.detail);
        }
        let [first_way, second_way] = look.motion.map(|motion| motion.at(self.view.time));
        let scroll = [first_way[0], first_way[1], second_way[0], second_way[1]];
        if state.scroll != Some(scroll) {
            state.scroll = Some(scroll);
            gl::uniform4f(scroll_place, scroll[0], scroll[1], scroll[2], scroll[3]);
        }
        self.point_to(run);
        gl::draw_elements_instanced(gl::TRIANGLES, count, gl::UNSIGNED_INT, first * 4, run.count);
    }
}

impl Default for Scene {
    fn default() -> Scene {
        Scene::new()
    }
}

/// What of the better light there is for something that is drawn: `FINE`, `MATTER`, several samples for a point, and whether it says how it shines and what of the sun it throws back
#[derive(Clone, Copy)]
struct Lit {
    is_fine: bool,
    has_matter: bool,
    is_sampled: bool,
    glows: bool,
    glares: bool,
    is_opaque: bool,
}

/// What the program of a part of a unit has to do. `body`: what its model and its skin ask for, `Scene::body`
fn traits_of(look: &Look, body: u32, is_veiled: bool, Lit { is_fine, has_matter, is_sampled, glows, glares, is_opaque }: Lit) -> Traits {
    let traits = [
        (look.alpha_test, ALPHA_TEST),
        (look.detail_kind == 2, DETAIL_SCALE),
        (look.detail_kind == 4, DETAIL_ADD),
        (look.detail_alpha, DETAIL_ALPHA),
        (look.stays_bright, BRIGHT),
        (is_opaque, WHOLE),
        (is_veiled && !look.adds, VEILED),
        (is_fine, FINE),
        (is_fine && !look.is_solid(), BARE),
        // What takes the player's colour point by point is a soldier, in cloth.
        (has_matter && !is_veiled && body & TAKES_COLOUR == 0 && look.blend == Blend::None, MATTER),
        (is_sampled && look.alpha_test && look.blend == Blend::None && !is_veiled, SAMPLED),
        (glows, GLOWS),
        (glares, GLARES),
        (glows && !is_veiled && matches!(look.blend, Blend::Add | Blend::Screen | Blend::Multiply), SHINES),
    ];
    Traits(body | traits.into_iter().filter(|&(is_so, _)| is_so).map(|(_, bit)| bit).sum::<u32>())
}

/// Puts those of the higher levels behind the others, which begin at `first`.
fn in_levels(first: usize, instances: &mut Vec<Instance>, later: &mut [Vec<Instance>; ALL - 1]) -> Runs {
    let mut runs = Runs { first: first as u32, counts: [0; ALL] };
    runs.counts[0] = (instances.len() - first) as u32;
    for (count, later) in runs.counts[1..].iter_mut().zip(later) {
        *count = later.len() as u32;
        instances.append(later);
    }
    runs
}

/// The calls that draw these pieces for the units of this run. `worn` gets those of each call that not all of them need.
fn gather(pieces: &[Piece], material: usize, run: Run, instances: &[Instance], frames: &Frames, all: &mut Vec<Call>, worn: &mut Vec<Instance>) {
    if run.count == 0 || pieces.is_empty() {
        return;
    }
    let its = &instances[run.first as usize..(run.first + run.count) as usize];
    let hidden: Vec<Hidden> = its.iter().map(|instance| frames.hidden(instance)).collect();
    calls(pieces, &hidden, |(span, who)| {
        let first = worn.len();
        if let Some(who) = who {
            worn.extend(its.iter().enumerate().filter(|(at, _)| who[at / 64] >> (at % 64) & 1 != 0).map(|(_, instance)| *instance));
        }
        let chosen = Run { first: first as u32, count: (worn.len() - first) as u32 };
        all.push(Call { material, span, run: if who.is_some() { chosen } else { run }, is_chosen: who.is_some() });
    });
}

/// What lies where in a vertex of the buffer that is bound, for the array that is
fn lay_vertices(size: usize) {
    let size = size as u32;
    let floats = [
        (0, 3, gl::FLOAT, 0),
        (1, 3, gl::SHORT, 12),
        (3, 4, gl::FLOAT, 20),
        (4, 4, gl::UNSIGNED_BYTE, 36),
        (5, 3, gl::UNSIGNED_BYTE, 40),
        (6, 3, gl::UNSIGNED_BYTE, 44),
    ];
    for (index, count, kind, offset) in floats {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_pointer(index, count, kind, (kind != gl::FLOAT) as u32, size, offset);
    }
    // The number of the mesh and the marks lie apart, each behind a colour of three bytes.
    for (index, kind, offset) in [(2, gl::UNSIGNED_SHORT, 18), (7, gl::UNSIGNED_INT, 40), (9, gl::UNSIGNED_INT, 44)] {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_i_pointer(index, 1, kind, size, offset);
    }
}

/// The one attribute that goes on with each unit and not with each vertex: `Instance`
fn lay_instances() {
    gl::enable_vertex_attrib_array(8);
    gl::vertex_attrib_divisor(8, 1);
}

/// The same for the rounder shapes, whose vertices have more
fn lay_round(shapes: &Shapes) {
    shapes.bind();
    let size = size_of::<Bent>();
    lay_vertices(size);
    gl::enable_vertex_attrib_array(10);
    gl::vertex_attrib_pointer(10, 3, gl::FLOAT, 0, size as u32, 48);
    gl::enable_vertex_attrib_array(11);
    gl::vertex_attrib_i_pointer(11, 1, gl::UNSIGNED_INT, size as u32, 60);
    lay_instances();
}

/// The same for those of our own models that hang on one bone: `Stiff`. What only the others have is nothing for all of them, out of a buffer that has nothing in it and goes on with no corner and no unit.
fn lay_stiff(nothing: &mut u32) {
    let size = size_of::<Stiff>() as u32;
    lay_vertices(size as usize);
    gl::enable_vertex_attrib_array(14);
    gl::vertex_attrib_i_pointer(14, 1, gl::UNSIGNED_INT, size, 48);
    if *nothing == 0 {
        *nothing = gl::create_buffer();
        gl::bind_buffer(gl::ARRAY_BUFFER, *nothing);
        gl::buffer_size(gl::ARRAY_BUFFER, 16, gl::STATIC_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &[0u32; 4]);
    }
    gl::bind_buffer(gl::ARRAY_BUFFER, *nothing);
    for index in 10..14 {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_divisor(index, 1 << 30);
        if index == 11 { gl::vertex_attrib_i_pointer(index, 4, gl::UNSIGNED_INT, 16, 0) } else { gl::vertex_attrib_pointer(index, 3, gl::FLOAT, 0, 16, 0) }
    }
    lay_instances();
}

/// The same for those that bend, whose vertices have more still: `Corner`
fn lay_bending() {
    let size = size_of::<Corner>();
    lay_vertices(size);
    gl::enable_vertex_attrib_array(14);
    gl::vertex_attrib_i_pointer(14, 1, gl::UNSIGNED_INT, size as u32, 100);
    for (index, offset) in [(10, 48), (12, 60), (13, 72)] {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_pointer(index, 3, gl::FLOAT, 0, size as u32, offset);
    }
    gl::enable_vertex_attrib_array(11);
    gl::vertex_attrib_i_pointer(11, 4, gl::UNSIGNED_INT, size as u32, 84);
    lay_instances();
}

fn between(sphere: &[[f32; 4]; 2], phase: f32) -> [f32; 4] {
    std::array::from_fn(|k| sphere[0][k] + (sphere[1][k] - sphere[0][k]) * phase)
}

/// The six sides of what the camera sees, each with a normal of length 1 that points inwards.
fn planes(camera: &[[f32; 4]; 4]) -> [[f32; 4]; 6] {
    std::array::from_fn(|side| {
        let sign = if side % 2 == 0 { 1.0 } else { -1.0 };
        let plane: [f32; 4] = if side == 4 { camera[2] } else { std::array::from_fn(|k| camera[3][k] + sign * camera[side / 2][k]) };
        let normal = [plane[0], plane[1], plane[2]];
        let length = dot(normal, normal).sqrt();
        plane.map(|k| k / length)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Motion;

    #[test]
    fn a_lamp_whose_middle_is_behind_the_camera_lies_over_what_is_in_front_of_it() {
        let item = |seen: [f32; 4], turn| Item { place: cover(seen, 2.0, 1.5), depth: seen[3], turn, ..Item::default() };
        let mut items = [item([10.0, 0.0, 0.0, 40.0], 1), item([3.0, 0.5, 0.0, -1.0], 2)];
        layers(&mut items, &mut Vec::new());
        assert_eq!(items.map(|item| item.layer), [0, 1]);
        // Two triangles of one thing that lie over each other are drawn one after the other.
        let mut items = [1, 2, 2].map(|triangle| Item { place: [0.0, 0.0, 0.5], turn: 7, triangle, ..Item::default() });
        layers(&mut items, &mut Vec::new());
        assert_eq!(items.map(|item| item.layer), [0, 1, 1]);
    }

    /// By it a unit gets its form, and on a wide screen it was nearly twice what it is.
    #[test]
    fn a_step_of_the_world_is_as_many_points_as_it_covers() {
        let at = |seen: [f32; 4], k: usize, size: i32| (seen[k] / seen[3] + 1.0) * 0.5 * size as f32;
        for size in [[1920, 1080], [900, 1440]] {
            let view = View::look([0.0, -100.0, 0.0], [0.0; 3], size, 1.0, 0.0);
            let seen = |place: Vector| view.camera.map(|row| dot([row[0], row[1], row[2]], place) + row[3]);
            for (place, k) in [([1.0, 0.0, 0.0], 0), ([0.0, 0.0, 1.0], 1)] {
                let covers = at(seen(place), k, size[k]) - at(seen([0.0; 3]), k, size[k]);
                assert!((covers - view.points() / 100.0).abs() < 1e-3, "{covers} and {}", view.points() / 100.0);
            }
        }
    }

    /// The view for which tracks are pressed, before a picture, has no time.
    #[test]
    fn the_land_dries_when_the_rain_has_ended() {
        let mut scene = Scene::default();
        scene.set_ground(&[0, 9, 9, 0, 10f32.to_bits(), 1f32.to_bits(), 0, 0]).unwrap();
        let mut time = 0.0;
        let mut pass = |scene: &mut Scene, seconds: u32, velocity: f32| {
            scene.effects.snow = Some(crate::effects::Snow { velocity, ..Default::default() });
            for _ in 0..10 * seconds {
                time += 100.0;
                let view = |time: f32| View::look([0.0, 0.0, 300.0], [40.0, 40.0, 0.0], [64, 64], 1.0, time);
                scene.press_tracks(&view(0.0));
                scene.begin(&view(time));
            }
            1.0 - scene.ground.as_ref().unwrap().land.on_roads()[0]
        };
        let wet = pass(&mut scene, 5, 25.0);
        assert!(wet > 0.2);
        assert!((0.3..0.7).contains(&(pass(&mut scene, 120, 0.0) / wet)));
        pass(&mut scene, 200, 0.0);
        assert_eq!(scene.ground.as_ref().unwrap().land.on_roads(), [0.0; 3]);
    }

    #[test]
    fn snow_lies_on_what_is_solid_and_not_on_a_flash_a_pane_or_the_light_on_a_wall() {
        let holds_snow = |(stage, blend)| {
            let look = Look {
                stage,
                level: 0,
                blend,
                alpha_test: stage == Stage::Edges,
                writes_depth: stage != Stage::Sorted,
                is_in_front: false,
                two_sided: false,
                detail_kind: 0,
                detail_alpha: false,
                texture: 1,
                detail: 0,
                motion: [Motion::None; 2],
                adds: blend == Blend::Add,
                is_shape: true,
                stays_bright: stage == Stage::Sorted,
            };
            let lit = Lit { is_fine: true, has_matter: false, is_sampled: true, glows: false, glares: true, is_opaque: false };
            traits_of(&look, 0, false, lit).0 & BARE == 0
        };
        let (hull, fence, straw) = ((Stage::Solid, Blend::None), (Stage::Edges, Blend::None), (Stage::Edges, Blend::Alpha));
        let (flash, pane, light) = ((Stage::Sorted, Blend::Add), (Stage::Sorted, Blend::Alpha), (Stage::Edges, Blend::Add));
        assert_eq!([hull, fence, straw, flash, pane, light].map(holds_snow), [true, true, true, false, false, false]);
    }
}
