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

//! Trees, bushes and high grass, which sway in the wind and make room for who drives through, and the dark spots below them.
//!
//! Translated to Rust and changed: how a tree is lit, from W3DTreeBuffer.cpp, and how it sways, from its shader. The rest is new.
//!
//! With the better graphics a kind may have a tree of our own in place of the game's (`Own`; docs/own-models.md, "Trees"): another mesh with another picture, and a simpler one for afar. Where it stands, how large it is, how it turns,
//! sways, falls and makes room is the same.
//!
//! The page says once which kinds there are and where all of them stand, and then only which of them move. A picture draws those in sight, one call for each kind.

use std::collections::BTreeSet;

use crate::enhance_green;
use crate::enhance_snow;
use crate::format::Plain;
use crate::gl;
use crate::ground::{Ground, Turn, sides};
use crate::model::Words;
use crate::pose::Vector;

/// What a page says of them, in blocks of any number of these. The word comes first, behind it what stands here.
const KINDS: u32 = 0; // how many. For each a Head, its corners, and the numbers of three of them for each triangle. All trees are gone.
const LIGHT: u32 = 1; // a Light
const ROWS: u32 = 2; // the first one, how many; a Tree for each. Behind the last one there may be new ones.

/// Ways to sway, and the first one that stands still
pub const SWAYS: usize = 11;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Head {
    corners: u32,
    triangles: u32,
    /// Shines by itself
    emissive: Vector,
    /// How wide the dark spot below it is. 0: none
    spot: f32,
}
impl Plain for Head {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Corner {
    place: Vector,
    normal: Vector,
    picture: [f32; 2],
    colour: [u8; 4],
}
impl Plain for Corner {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Light {
    ambient: Vector,
    /// Towards the light, and its colour
    suns: [[Vector; 2]; 3],
}
impl Plain for Light {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Tree {
    /// Rows of the matrix that takes a corner of its kind to the world, lying down or pushed aside as it is
    rows: [[f32; 4]; 3],
    /// Where it grows out of the ground
    place: Vector,
    /// How bright it is
    shade: f32,
    /// All of it, for whether it is in sight
    ball: [f32; 4],
    /// Its turn on the ground, as cosine and sine, 32767 for 1
    turn: [i16; 2],
    /// Which way it sways
    sway: u8,
    has_spot: u8,
    /// `NONE` where one was
    kind: u16,
}
impl Plain for Tree {}
const NONE: u16 = u16::MAX;

/// Near by and for afar
const FORMS: usize = 2;
/// Each tree of ours changes to its simpler form at a size of its own, by up to so much beside `OwnHead::afar`,
const ASTRAY: f32 = 0.16;
/// and bit by bit, from so much above that size to so much below.
const FADE: f32 = 0.1;
/// So many smaller forms of its picture have a border of their own between leaf and hole.
const CUTS: usize = 12;

/// What the page says of a tree of ours. Its corners and triangles stand behind it, first those of the one for near by.
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct OwnHead {
    skin: u32,
    /// How many corners and triangles
    forms: [[u32; 2]; FORMS],
    /// How far the colour of one may be from that of the next: red, green and blue
    hue: Vector,
    /// How much its boughs sway by themselves
    loose: f32,
    /// So many points of its picture lie along a unit of length.
    fine: f32,
    /// Below so many points of the screen for a unit of length it has its simpler form.
    afar: f32,
    /// Below so much alpha is a hole, for each smaller form of the picture: trees would grow thicker or thinner with distance.
    cuts: [f32; CUTS],
}
impl Plain for OwnHead {}

struct Own {
    head: OwnHead,
    /// Its triangles in `own_buffers`
    runs: [[u32; 2]; FORMS],
    /// Of `skin`, as it is now. 0: it is not on the card.
    texture: u32,
}

struct Kind {
    first: u32,
    count: u32,
    /// One of ours, which takes its place
    own: Option<Own>,
    emissive: Vector,
    spot: f32,
    /// How high it reaches, and how far to the side
    high: f32,
    wide: f32,
}
impl Kind {
    /// It throws a shadow, and leaves fall from it: no bush and no grass.
    fn is_wood(&self) -> bool {
        self.spot > 0.0 && self.high > enhance_green::LOWEST
    }
    fn own(&self, shows_ours: bool) -> Option<&Own> {
        self.own.as_ref().filter(|own| shows_ours && own.texture != 0)
    }
}

/// Trees in sight, kind by kind: which part of the list each kind has
#[derive(Default)]
pub struct Seen {
    list: Vec<Tree>,
    runs: Vec<[[u32; 2]; FORMS]>,
    /// Kind, form, whether it has no spot, and how far away it is: in this order they come. Then its number, and how much of it has this form
    keyed: Vec<((u16, usize, bool, u32), u32, f32)>,
    /// The list on the card
    buffer: u32,
}

struct Program {
    number: u32,
    /// Of what is said for each picture, for each kind
    said: i32,
    own: i32,
    ours: i32,
}

/// For each picture: camera, half a point, where the shroud lies on them, the light, and the ways to sway, before and now
const SAID: usize = 4 + 1 + 2 + 7 + 1 + 2 * SWAYS;

pub struct Trees {
    kinds: Vec<Kind>,
    trees: Vec<Tree>,
    light: Light,
    /// Corners and triangles
    buffers: [u32; 2],
    /// For the trees, and for the spots
    arrays: [u32; 2],
    /// The camera that saw them, and how large half a point was for it
    seen_by: Option<([[f32; 4]; 4], [f32; 4])>,
    /// So many points of the picture a unit of length has for this camera, one unit away
    points: f32,
    seen: Seen,
    /// The picture of all of them, as soon as they have been drawn with it. 0: nobody knows it yet.
    pub skin: u32,
    /// How often somebody has said something of them
    pub changes: u32,
    /// For the game's and for ours, with and without `is_sampled`
    programs: [[Option<Program>; 2]; 2],
    /// Those of our own stand in the place of the game's: the better graphics are on, and the card has their pictures.
    shows_ours: bool,
    own_corners: Vec<Corner>,
    own_triangles: Vec<u32>,
    own_buffers: [u32; 2],
    own_array: u32,
    /// How much of a point a leaf covers goes to its samples: enhance_light.rs
    pub is_sampled: bool,
    /// Snow lies on them, and the light falls through clear air: enhance_snow.rs
    pub is_cold: bool,
    pub is_clear: bool,
    /// Those that a blast has shaken: there is no snow on them any more.
    bare: BTreeSet<u32>,
    spot_program: Option<Program>,
}

impl Default for Trees {
    fn default() -> Trees {
        let [corners, triangles] = [gl::create_buffer(), gl::create_buffer()];
        let arrays = [array_over(corners, triangles), gl::create_vertex_array()];
        gl::bind_vertex_array(arrays[1]);
        gl::enable_vertex_attrib_array(0);
        gl::vertex_attrib_divisor(0, 1);
        gl::bind_vertex_array(0);
        Trees {
            kinds: Vec::new(),
            trees: Vec::new(),
            light: Light::default(),
            buffers: [corners, triangles],
            arrays,
            seen_by: None,
            points: 1.0,
            seen: Seen::default(),
            skin: 0,
            changes: 0,
            programs: Default::default(),
            shows_ours: false,
            own_corners: Vec::new(),
            own_triangles: Vec::new(),
            own_buffers: [0; 2],
            own_array: 0,
            is_sampled: false,
            is_cold: false,
            is_clear: false,
            bare: BTreeSet::new(),
            spot_program: None,
        }
    }
}

/// What `draw_elements` needs to find the corners of trees in these buffers
fn array_over(corners: u32, triangles: u32) -> u32 {
    let array = gl::create_vertex_array();
    gl::bind_vertex_array(array);
    gl::bind_buffer(gl::ELEMENT_ARRAY_BUFFER, triangles);
    gl::bind_buffer(gl::ARRAY_BUFFER, corners);
    let size = size_of::<Corner>() as u32;
    for (index, count, kind, offset) in [(0, 3, gl::FLOAT, 0), (1, 3, gl::FLOAT, 12), (2, 2, gl::FLOAT, 24), (3, 4, gl::UNSIGNED_BYTE, 32)] {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_pointer(index, count, kind, (kind != gl::FLOAT) as u32, size, offset);
    }
    for index in 4..10 {
        gl::enable_vertex_attrib_array(index);
        gl::vertex_attrib_divisor(index, 1);
    }
    array
}

/// All of it into these buffers
fn fill(buffers: [u32; 2], corners: &[Corner], triangles: &[u32]) {
    gl::bind_vertex_array(0);
    for (target, buffer, size) in [(gl::ARRAY_BUFFER, buffers[0], size_of_val(corners)), (gl::ELEMENT_ARRAY_BUFFER, buffers[1], size_of_val(triangles))] {
        gl::bind_buffer(target, buffer);
        gl::buffer_size(target, size as u32, gl::STATIC_DRAW);
    }
    gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, corners);
    gl::buffer_sub_data(gl::ELEMENT_ARRAY_BUFFER, 0, triangles);
}

/// Numbers from 0 to 1 of each tree's own, by where it stands
fn chances([x, y, _]: Vector) -> [f32; 4] {
    [(12.9898, 78.233), (39.346, 11.135), (73.156, 52.235), (26.651, 91.187)].map(|(a, b)| {
        let k = (x * a + y * b) * 0.137;
        k - k.floor()
    })
}

/// A tree of ours as it has grown there: turned, every second one its own mirror image, a little slimmer and lower than the others, never larger, and leaning. So a kind has as many crowns as it has trees, for the price of one.
/// Its light goes by its rows, and in the place of its turn stand how far its colour is from that of the others, from -1 to 1, and `part`: how much of it has the form that is drawn, 0 if that is all.
fn grown(tree: Tree, part: f32) -> Tree {
    let [a, b, c, d] = chances(tree.place);
    let rest = |k: f32| k - k.floor();
    let (sin, cos) = (a * std::f32::consts::TAU).sin_cos();
    let (side, wide, high) = (if b < 0.5 { -1.0 } else { 1.0 }, 1.0 - 0.05 * rest(7.0 * b), 1.0 - 0.09 * rest(5.0 * c));
    let (lean_x, lean_y) = (0.05 * (rest(11.0 * d) - 0.5), 0.05 * (rest(13.0 * a) - 0.5));
    let rows = tree.rows.map(|[x, y, z, w]| [side * wide * (x * cos + y * sin), wide * (y * cos - x * sin), x * lean_x + y * lean_y + z * high, w]);
    Tree { rows, turn: [((2.0 * d - 1.0) * 32767.0) as i16, (part * 32767.0) as i16], ..tree }
}

impl Trees {
    /// Takes in a block of a page. None if it is none.
    pub fn tell(&mut self, block: &[u32]) -> Option<()> {
        self.seen_by = None;
        self.changes += 1;
        let mut from = Words(block);
        while let Some(what) = from.word() {
            match what {
                KINDS => self.take_kinds(&mut from)?,
                LIGHT => self.light = from.rows::<Light>(1)?[0],
                ROWS => {
                    let [first, count] = [from.word()? as usize, from.word()? as usize];
                    let rows = from.rows::<Tree>(count)?;
                    if first > self.trees.len() || rows.iter().any(|tree| tree.kind != NONE && tree.kind as usize >= self.kinds.len()) {
                        return None;
                    }
                    self.trees.resize(self.trees.len().max(first + count), Tree::default());
                    self.trees[first..first + count].copy_from_slice(rows);
                }
                _ => return None,
            }
        }
        Some(())
    }

    fn take_kinds(&mut self, from: &mut Words) -> Option<()> {
        self.trees.clear();
        self.kinds.clear();
        self.bare.clear();
        self.own_corners.clear();
        self.own_triangles.clear();
        self.skin = 0;
        let (mut corners, mut triangles) = (Vec::<Corner>::new(), Vec::<u32>::new());
        for _ in 0..from.word()? {
            let head = from.rows::<Head>(1)?[0];
            let start = corners.len() as u32;
            corners.extend(from.rows::<Corner>(head.corners as usize)?);
            let own = &corners[start as usize..];
            let [high, wide] = [|[_, _, z]: Vector| z, |[x, y, _]: Vector| x.hypot(y)]
                .map(|far: fn(Vector) -> f32| own.iter().map(|corner| far(corner.place)).fold(0.0, f32::max));
            let first = triangles.len() as u32;
            triangles.extend(from.words(head.triangles as usize * 3)?.iter().map(|corner| start + corner));
            self.kinds.push(Kind { first, count: head.triangles * 3, own: None, emissive: head.emissive, spot: head.spot, high, wide });
        }
        fill(self.buffers, &corners, &triangles);
        Some(())
    }

    /// One of our own in the place of the game's. None if the block is none or there is no such kind.
    pub fn take_own(&mut self, kind: usize, block: &[u32]) -> Option<()> {
        let mut from = Words(block);
        let head = from.rows::<OwnHead>(1)?[0];
        let one = self.kinds.get_mut(kind)?;
        let (was_corners, was_triangles) = (self.own_corners.len(), self.own_triangles.len());
        let mut runs = [[0; 2]; FORMS];
        for (run, [corners, triangles]) in runs.iter_mut().zip(head.forms) {
            let start = self.own_corners.len() as u32;
            let (Some(places), Some(numbers)) = (from.rows::<Corner>(corners as usize), from.words(triangles as usize * 3)) else {
                self.own_corners.truncate(was_corners);
                self.own_triangles.truncate(was_triangles);
                return None;
            };
            *run = [self.own_triangles.len() as u32, triangles * 3];
            self.own_corners.extend(places);
            self.own_triangles.extend(numbers.iter().map(|corner| start + corner.min(&corners.saturating_sub(1))));
        }
        one.own = Some(Own { head, runs, texture: 0 });
        if self.own_array == 0 {
            self.own_buffers = [gl::create_buffer(), gl::create_buffer()];
            self.own_array = array_over(self.own_buffers[0], self.own_buffers[1]);
        }
        fill(self.own_buffers, &self.own_corners, &self.own_triangles);
        self.seen_by = None;
        self.changes += 1;
        Some(())
    }

    /// Before they are drawn: whether ours are wanted, and the texture that each of their pictures is in now
    pub fn dress(&mut self, wants_ours: bool, texture: impl Fn(u32) -> u32) {
        let mut is_new = self.shows_ours != wants_ours;
        self.shows_ours = wants_ours;
        for own in self.kinds.iter_mut().filter_map(|kind| kind.own.as_mut()) {
            let now = texture(own.head.skin);
            is_new |= own.texture != now;
            own.texture = now;
        }
        if is_new {
            self.seen_by = None;
            self.changes += 1;
        }
    }

    /// A blast shakes the snow off the trees that stand so near. Where their crowns are, some of them
    pub fn shake(&mut self, place: Vector, reach: f32) -> Vec<Vector> {
        let mut crowns = Vec::new();
        for (number, tree) in self.trees.iter().enumerate().filter(|(_, tree)| tree.kind != NONE) {
            let way = [tree.place[0] - place[0], tree.place[1] - place[1]];
            if way[0] * way[0] + way[1] * way[1] < reach * reach && self.bare.insert(number as u32) {
                crowns.push([tree.ball[0], tree.ball[1], tree.ball[2]]);
            }
        }
        if !crowns.is_empty() {
            self.seen_by = None;
        }
        crowns.truncate(16);
        crowns
    }

    /// Finds those in sight, kind by kind.
    fn look(&mut self, camera: &[[f32; 4]; 4], half: [f32; 4]) {
        let now = Some((*camera, half));
        if self.seen_by == now {
            return;
        }
        self.seen_by = now;
        let mut seen = std::mem::take(&mut self.seen);
        // So many points a unit of length has, one unit away. Half a point is one part of `half` of the height, which goes from -1 to 1.
        self.points = 0.5 * (camera[1][0] * camera[1][0] + camera[1][1] * camera[1][1] + camera[1][2] * camera[1][2]).sqrt() / half[1].abs().max(1e-6);
        self.gather(camera, |_| 0.0, |_| true, Some(self.points), &mut seen);
        self.seen = seen;
    }

    /// Those of which `wants` the kind and that come so near to what this camera sees: `reach`. `points`: how many points of the picture a unit of length has, one unit away. None: ours have their simpler form.
    fn gather(&self, camera: &[[f32; 4]; 4], reach: impl Fn(&Kind) -> f32, wants: impl Fn(&Kind) -> bool, points: Option<f32>, seen: &mut Seen) {
        let planes = sides(camera).map(|plane| {
            let length = (plane[0] * plane[0] + plane[1] * plane[1] + plane[2] * plane[2]).sqrt();
            plane.map(|k| k / length)
        });
        let Seen { list, runs, keyed, buffer } = seen;
        list.clear();
        let reaches: Vec<Option<f32>> = self.kinds.iter().map(|kind| wants(kind).then(|| reach(kind))).collect();
        let is_seen =
            |[x, y, z, radius]: [f32; 4], more: f32| planes.iter().all(|plane| plane[0] * x + plane[1] * y + plane[2] * z + plane[3] > -radius - more);
        // A felled tree sinks into the ground and is there for a while after that: then it throws no shade.
        let is_sunk = |tree: &Tree| tree.place[2] - tree.rows[2][3] > self.kinds[tree.kind as usize].wide;
        let is_there = |tree: &Tree| tree.kind != NONE && reaches[tree.kind as usize].is_some_and(|more| is_seen(tree.ball, more)) && (points.is_some() || !is_sunk(tree));
        keyed.clear();
        for (number, tree) in self.trees.iter().enumerate().filter(|(_, tree)| is_there(tree)) {
            let mut take =
                |form: usize, far: f32, part: f32| keyed.push(((tree.kind, form, tree.has_spot == 0 || part < 0.0, (far * 0.25) as u32), number as u32, part));
            let (Some(points), Some(own)) = (points, self.kinds[tree.kind as usize].own(self.shows_ours)) else {
                take(points.is_none() as usize, 0.0, 0.0);
                continue;
            };
            // Of ours those in front come first, so what stands behind them is not worked out.
            let [x, y, z, _] = tree.ball;
            let far = (camera[3][0] * x + camera[3][1] * y + camera[3][2] * z + camera[3][3]).max(1.0);
            // While one changes its form it has both, each in the points that the other leaves free. Below 0: what the form for afar has of them
            let border = own.head.afar * (1.0 + ASTRAY * (2.0 * chances(tree.place)[1] - 1.0));
            let near = 0.5 + 0.5 * (points / (far * border) - 1.0) / FADE;
            if near >= 1.0 || near <= 0.0 {
                take((near <= 0.0) as usize, far, 0.0);
            } else {
                take(0, far, near);
                take(1, far, near - 1.0);
            }
        }
        keyed.sort_by_key(|(key, ..)| *key);
        runs.clear();
        runs.resize(self.kinds.len(), Default::default());
        for (at, ((kind, form, ..), ..)) in keyed.iter().enumerate().rev() {
            let run = &mut runs[*kind as usize][*form];
            *run = [at as u32, run[1] + 1];
        }
        list.extend(keyed.iter().map(|&(_, number, part)| {
            let tree = self.trees[number as usize];
            // Below 0: it has lost its snow.
            let tree =
                Tree { shade: if self.bare.contains(&number) { -tree.shade } else { tree.shade }, has_spot: tree.has_spot * (part >= 0.0) as u8, ..tree };
            if self.kinds[tree.kind as usize].own(self.shows_ours).is_some() { grown(tree, part) } else { tree }
        }));
        if *buffer == 0 {
            *buffer = gl::create_buffer();
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, *buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&list[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, list);
    }

    /// For enhance_green.rs: whether anything here throws a shadow
    pub fn has_wood(&self) -> bool {
        self.kinds.iter().any(Kind::is_wood)
    }
    /// The trees whose shade or leaves may lie in the picture of this camera
    pub fn look_around(&self, camera: &[[f32; 4]; 4], seen: &mut Seen) {
        self.gather(camera, |kind| kind.high + kind.wide, Kind::is_wood, None, seen);
    }
    /// The kinds of wood by their numbers, and how wide they are
    pub fn wood(&self) -> impl Iterator<Item = (usize, f32)> {
        self.kinds.iter().enumerate().filter(|(_, kind)| kind.is_wood()).map(|(number, kind)| (number, kind.wide))
    }
    /// Where each of them stands, how high it is and how wide. What has fallen throws no more than what lies there.
    pub fn stands(&self, seen: &Seen) -> impl Iterator<Item = (Vector, f32, f32)> {
        seen.list.iter().map(|tree| {
            let Kind { high, wide, .. } = self.kinds[tree.kind as usize];
            let [x, y, z, radius] = tree.ball;
            (tree.place, high.min(z + radius - tree.place[2]).max(0.0), wide.max((x - tree.place[0]).hypot(y - tree.place[1]) + radius))
        })
    }
    /// All of them, by the program that is set, with the corners of their kind, its picture and their own rows as `VERTEX` takes them
    pub fn draw_wood(&self, seen: &Seen) {
        for (kind, runs) in self.kinds.iter().zip(&seen.runs) {
            self.draw_kind(kind, runs, seen.buffer, |_| ());
        }
        gl::bind_vertex_array(0);
    }
    /// Trees of a kind in all their forms, with its picture. `say` hears before the first of them which of ours it is.
    fn draw_kind(&self, kind: &Kind, runs: &[[u32; 2]; FORMS], list: u32, say: impl Fn(Option<&Own>)) {
        if runs.iter().all(|run| run[1] == 0) {
            return;
        }
        let own = kind.own(self.shows_ours);
        say(own);
        gl::bind_texture(gl::TEXTURE_2D, own.map_or(self.skin, |own| own.texture));
        gl::bind_vertex_array(if own.is_some() { self.own_array } else { self.arrays[0] });
        gl::bind_buffer(gl::ARRAY_BUFFER, list);
        for (form, &run) in runs.iter().enumerate().filter(|(_, run)| run[1] > 0) {
            draw_run(own.map_or([kind.first, kind.count], |own| own.runs[form]), run);
        }
    }
    /// So many corners at the foot of each of this kind
    pub fn draw_feet(&self, seen: &Seen, kind: usize, corners: u32) {
        for [first, count] in seen.runs[kind].into_iter().filter(|run| run[1] > 0) {
            gl::bind_vertex_array(self.arrays[1]);
            gl::bind_buffer(gl::ARRAY_BUFFER, seen.buffer);
            let size = size_of::<Tree>() as u32;
            gl::vertex_attrib_pointer(0, 3, gl::FLOAT, 0, size, first * size + 48);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, corners, count);
            gl::bind_vertex_array(0);
        }
    }

    /// Has the programs built that draw them so, and their spots. `is_better`: those for ours too, before anybody knows whether a file comes, so the first picture with it waits for nothing.
    pub fn prepare(&mut self, is_sampled: bool, is_better: bool) {
        self.spot_program.get_or_insert_with(|| build(SPOT, SPOT_PIXEL));
        let sampled = if is_sampled { "#define SAMPLED\n" } else { "" };
        for (programs, ours) in self.programs.iter_mut().zip(["", "#define OURS\n"]).take(1 + is_better as usize) {
            programs[is_sampled as usize].get_or_insert_with(|| {
                build(&format!("{ours}{}", VERTEX.replace("SAID", &SAID.to_string()).replace("SWAYS", &SWAYS.to_string())), &format!("{ours}{sampled}{PIXEL}"))
            });
        }
    }

    /// The trees, with textures and states as they are set: their picture, and the shroud thrown on it. `sways` are the ways to sway, three numbers for each, first as they were in the last picture of the page and then as they are now.
    pub fn draw(&mut self, turn: &Turn, sways: &[f32]) {
        self.look(&turn.camera, turn.half);
        if self.seen.list.is_empty() || sways.len() < 6 * SWAYS {
            return;
        }
        let is_sampled = self.is_sampled;
        self.prepare(is_sampled, self.shows_ours);
        let programs = self.programs.each_ref().map(|programs| programs[is_sampled as usize].as_ref());
        if is_sampled {
            gl::enable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        let four = |[x, y, z]: Vector, w: f32| [x, y, z, w];
        let mut said = Vec::with_capacity(SAID);
        said.extend(turn.camera);
        said.push(turn.half);
        said.extend(&turn.thrown[..2]);
        let air = |light: Vector| if self.is_clear { enhance_snow::clear(light) } else { light };
        said.push(four(air(self.light.ambient), 0.0));
        said.extend(self.light.suns.iter().flat_map(|&[way, colour]| [four(way, 0.0), four(air(colour), 0.0)]));
        said.push([turn.phase, self.is_cold as u32 as f32, 0.0, 0.0]);
        said.extend(sways[..6 * SWAYS].chunks_exact(3).map(|sway| [sway[0], sway[1], sway[2], 0.0]));
        gl::active_texture(gl::TEXTURE0);
        // The game's first, and then those of ours: what is said for all of them is said to each program once.
        for (program, is_ours) in programs.into_iter().zip([false, true]).filter_map(|(program, is_ours)| Some((program?, is_ours))) {
            let mut is_first = true;
            for (kind, runs) in self
                .kinds
                .iter()
                .zip(&self.seen.runs)
                .filter(|(kind, runs)| kind.own(self.shows_ours).is_some() == is_ours && runs.iter().any(|run| run[1] > 0))
            {
                if std::mem::take(&mut is_first) {
                    gl::use_program(program.number);
                    gl::uniform4fv(program.said, &said);
                }
                self.draw_kind(kind, runs, self.seen.buffer, |own| {
                    gl::uniform4f(program.own, kind.emissive[0], kind.emissive[1], kind.emissive[2], 0.0);
                    if let Some(Own { head: OwnHead { hue, loose, fine, cuts, .. }, .. }) = own {
                        let cut = |k: usize| [cuts[k], cuts[k + 1], cuts[k + 2], cuts[k + 3]];
                        gl::uniform4fv(program.ours, &[four(*hue, *loose), cut(0), cut(4), cut(8), [fine / self.points, 0.0, 0.0, 0.0]]);
                    }
                });
            }
        }
        gl::bind_texture(gl::TEXTURE_2D, self.skin);
        if is_sampled {
            gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        gl::bind_vertex_array(0);
    }

    /// The dark spots below them, cell by cell on the ground. Their picture is bound.
    pub fn draw_spots(&mut self, turn: &Turn, ground: &Ground) {
        self.look(&turn.camera, turn.half);
        if self.seen.list.is_empty() {
            return;
        }
        self.prepare(self.is_sampled, self.shows_ours);
        let Some(program) = &self.spot_program else { return };
        gl::use_program(program.number);
        let head = &ground.head;
        let mut said = turn.camera.to_vec();
        said.push(turn.half);
        said.push([head.border as f32, head.cell, head.step, 0.0]);
        gl::uniform4fv(program.said, &said);
        ground.bind_tables();
        gl::bind_vertex_array(self.arrays[1]);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.seen.buffer);
        for (number, kind) in self.kinds.iter().enumerate().filter(|(_, kind)| kind.spot > 0.0) {
            let across = (kind.spot / head.cell).ceil() + 1.0;
            for [first, count] in self.seen.runs[number] {
                let count = self.seen.list[first as usize..(first + count) as usize].iter().take_while(|tree| tree.has_spot != 0).count() as u32;
                if count == 0 {
                    continue;
                }
                let size = size_of::<Tree>() as u32;
                gl::vertex_attrib_pointer(0, 3, gl::FLOAT, 0, size, first * size + 48);
                gl::uniform4f(program.own, kind.spot, across, 0.0, 0.0);
                gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6 * (across * across) as u32, count);
            }
        }
        gl::bind_vertex_array(0);
    }
}

/// These triangles of the array that is bound for a part of the list that is bound
fn draw_run([start, corners]: [u32; 2], [first, count]: [u32; 2]) {
    let size = size_of::<Tree>() as u32;
    for (index, offset) in [(4, 0), (5, 16), (6, 32), (7, 48)] {
        gl::vertex_attrib_pointer(index, 4, gl::FLOAT, 0, size, first * size + offset);
    }
    gl::vertex_attrib_pointer(8, 2, gl::SHORT, 1, size, first * size + 80);
    gl::vertex_attrib_i_pointer(9, 1, gl::UNSIGNED_BYTE, size, first * size + 84);
    gl::draw_elements_instanced(gl::TRIANGLES, corners, gl::UNSIGNED_INT, start * 4, count);
}

fn build(vertex: &str, pixel: &str) -> Program {
    const HEAD: &str = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n";
    let number = gl::program(&format!("{HEAD}invariant gl_Position;\n{vertex}"), &format!("{HEAD}{pixel}"));
    gl::use_program(number);
    for (name, unit) in [("skin", 0), ("shroud", 1), ("corners", crate::ground::CORNERS), ("cells", crate::ground::CELLS_UNIT)] {
        let place = gl::uniform(number, name);
        if place >= 0 {
            gl::uniform1i(place, unit as i32);
        }
    }
    Program { number, said: gl::uniform(number, "said"), own: gl::uniform(number, "own"), ours: gl::uniform(number, "ours") }
}

const VERTEX: &str = "
layout(location=0) in vec3 place;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 picture;
layout(location=3) in vec4 colour;
layout(location=4) in vec4 rowX; // of the tree: Tree
layout(location=5) in vec4 rowY;
layout(location=6) in vec4 rowZ;
layout(location=7) in vec4 foot;
layout(location=8) in vec2 turn;
layout(location=9) in uint sway;
uniform vec4 said[SAID];
uniform vec4 own; // of its kind: what shines by itself
out vec2 at;
out vec2 under;
out vec4 shine;
#ifdef OURS
uniform vec4 ours[5]; // how far the colour of one is from the next, how much its boughs sway by themselves; `cuts`; points of its picture for a point of the screen, one unit away
flat out vec2 cut; // what has less alpha is a hole, and how much of it has this form, 0: all
#endif
void main() {
  vec4 o = vec4(place, 1.);
  vec3 world = vec3(dot(rowX, o), dot(rowY, o), dot(rowZ, o));
  under = vec2(dot(said[5], vec4(world, 1.)), dot(said[6], vec4(world, 1.)));
  // W3DTreeBuffer::doLighting
#ifdef OURS
  vec3 n = normalize(vec3(dot(rowX.xyz, normal), dot(rowY.xyz, normal), dot(rowZ.xyz, normal))), light = said[7].rgb + own.rgb;
#else
  vec3 n = vec3(normal.x * turn.x - normal.y * turn.y, normal.y * turn.x + normal.x * turn.y, normal.z), light = said[7].rgb + own.rgb;
#endif
  for (int i = 0; i < 3; i++) light += clamp(dot(said[8 + 2 * i].xyz, n), 0., 1.) * said[9 + 2 * i].rgb;
  shine = vec4(clamp(light, 0., 1.) * colour.rgb * abs(foot.w), foot.w < 0. ? said[14].y : 0.);
  at = picture;
  int way = 15 + int(sway);
#ifdef OURS
  shine.rgb *= 1. + ours[0].rgb * turn.x;
  // Each bough goes its own way a little, by the way of another tree.
  int other = 15 + (int(sway) + 1 + int(colour.a * 255. + .5)) % SWAYS;
  vec3 swing = mix(mix(said[way].xyz, said[way + SWAYS].xyz, said[14].x), mix(said[other].xyz, said[other + SWAYS].xyz, said[14].x), colour.a < 1. ? ours[0].w : 0.);
  o = vec4(world + (world.z - foot.z) * swing, 1.);
#else
  o = vec4(world + (world.z - foot.z) * mix(said[way].xyz, said[way + SWAYS].xyz, said[14].x), 1.);
#endif
  vec4 P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
#ifdef OURS
  // Of the forms of its picture the card takes the one whose points are as large as those of the screen: about the same one for all of a tree.
  float level = clamp(log2(max(ours[4].x * P.w, 1.)), 0., 11.);
  int low = int(level), high = min(low + 1, 11);
  cut = vec2(mix(ours[1 + low / 4][low % 4], ours[1 + high / 4][high % 4], fract(level)), turn.y);
#endif
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
}
";

const PIXEL: &str = "
uniform sampler2D skin;
uniform sampler2D shroud;
#ifdef OURS
flat in vec2 cut;
#endif
in vec2 at;
in vec2 under;
in vec4 shine;
out vec4 pixel;
void main() {
  vec4 c = texture(skin, at);
  // What is white on it is snow, until a blast has shaken it.
  if (shine.a > 0.) c.rgb *= mix(vec3(1.), vec3(.24, .28, .17), smoothstep(.34, .6, min(c.r, min(c.g, c.b))));
  c.rgb *= shine.rgb;
#ifdef SAMPLED
#ifdef OURS
  c.a = clamp((c.a - cut.x) / max(fwidth(c.a), .004) + .5, 0., 1.);
#else
  c.a = clamp((c.a - 96. / 255.) / max(fwidth(c.a), .004) + .5, 0., 1.);
#endif
  if (c.a == 0.) discard;
#else
#ifdef OURS
  if (c.a < cut.x) discard;
#else
  if (floor(c.a * 255. + .5) < 96.) discard;
#endif
#endif
#ifdef OURS
  if (cut.y != 0.) {
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
    if (cut.y > 0. ? grain >= cut.y : grain < 1. + cut.y) discard;
  }
#endif
  c.rgb *= texture(shroud, under).rgb;
  pixel = c;
}
";

/// `W3DProjectedShadowManager::queueDecal`. There are no vertices, only their numbers.
const SPOT: &str = "
layout(location=0) in vec3 foot;
uniform vec4 said[6];
uniform vec4 own; // how wide it is, and how many cells across at most
uniform sampler2D corners;
uniform usampler2D cells;
out vec2 at;
void main() {
  vec4 land = said[5];
  int across = int(own.y), number = gl_VertexID / 6, corner = gl_VertexID % 6;
  vec2 first = floor((foot.xy - .5 * own.x) / land.y), last = ceil((foot.xy + .5 * own.x) / land.y);
  ivec2 cell = ivec2(first + land.x) + ivec2(number % across, number / across), size = textureSize(cells, 0);
  if (any(greaterThanEqual(cell, ivec2(last + land.x))) || any(lessThan(cell, ivec2(0))) || any(greaterThanEqual(cell, size))) { gl_Position = vec4(0., 0., 2., 1.); return; }
  corner = (texelFetch(cells, cell, 0).w & 1u) != 0u ? int[6](1, 3, 0, 1, 2, 3)[corner] : int[6](0, 2, 3, 0, 1, 2)[corner];
  cell += ivec2(corner == 1 || corner == 2, corner >= 2);
  vec3 world = vec3((vec2(cell) - land.x) * land.y, floor(texelFetch(corners, cell, 0).a * 255. + .5) * land.z + .01 * land.y);
  at = (world.xy - foot.xy) / own.x + .5;
  vec4 o = vec4(world, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
}
";
const SPOT_PIXEL: &str = "uniform sampler2D skin; in vec2 at; out vec4 pixel; void main() { pixel = texture(skin, at); }";

#[cfg(test)]
mod tests {
    use super::*;

    fn words<T: Plain>(rows: &[T]) -> Vec<u32> {
        // SAFETY: what is `Plain` is made of words.
        unsafe { std::slice::from_raw_parts(rows.as_ptr().cast::<u32>(), size_of_val(rows) / 4) }.to_vec()
    }
    fn tree(at: f32, kind: u16) -> Tree {
        Tree {
            rows: [[1.0, 0.0, 0.0, at], [0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 1.0, 0.0]],
            place: [at, 0.0, 0.0],
            shade: 1.0,
            ball: [at, 0.0, 20.0, 25.0],
            turn: [32767, 0],
            sway: 1,
            has_spot: 1,
            kind,
        }
    }
    /// Two kinds with a triangle each, and ten trees of both that stand farther and farther away along X
    fn wood() -> Trees {
        let mut trees = Trees::default();
        let head = Head { corners: 3, triangles: 1, emissive: [0.0; 3], spot: 20.0 };
        let kind = [words(&[head]), words(&[Corner { place: [5.0, 0.0, 40.0], ..Corner::default() }; 3]), vec![0, 1, 2]].concat();
        trees.tell(&[vec![KINDS, 2], kind.clone(), kind].concat()).unwrap();
        let rows: Vec<Tree> = (0..20).map(|i| tree(100.0 * (1 + i / 2) as f32, (i % 2) as u16)).collect();
        trees.tell(&[vec![ROWS, 0, 20], words(&rows)].concat()).unwrap();
        trees.skin = 5;
        trees
    }
    /// It looks along X. A unit of length has one point of the picture when it is 1,000 away.
    const CAMERA: [[f32; 4]; 4] = [[0.0, -2.0, 0.0, 0.0], [0.0, 0.0, 2.0, 0.0], [0.99, 0.0, 0.0, -1.0], [1.0, 0.0, 0.0, 0.0]];
    const HALF: [f32; 4] = [0.001, 0.001, 0.0, 1.0];
    fn own(near: u32, far: u32) -> Vec<u32> {
        let head = OwnHead { skin: 9, forms: [[3, near], [3, far]], fine: 20.0, afar: 2.0, cuts: [0.4; CUTS], ..OwnHead::default() };
        let form = |triangles: u32| [words(&[Corner::default(); 3]), [0, 1, 2].repeat(triangles as usize)].concat();
        [words(&[head]), form(near), form(far)].concat()
    }
    fn drawn(trees: &mut Trees) -> (u32, u64) {
        gl::counts();
        trees.seen_by = None;
        trees.draw(&Turn { camera: CAMERA, half: HALF, ..Turn::default() }, &[0.0; 6 * SWAYS]);
        let counts = gl::counts();
        (counts.draws, counts.triangles)
    }

    #[test]
    fn a_tree_of_ours_is_drawn_near_by_and_for_afar_and_the_games_own_is_back_without_the_better_graphics() {
        let mut trees = wood();
        assert_eq!(drawn(&mut trees), (2, 20));
        trees.take_own(1, &own(100, 30)).unwrap();
        // Its picture is not on the card yet.
        trees.dress(true, |_| 0);
        assert_eq!(drawn(&mut trees), (2, 20));
        trees.dress(true, |_| 7);
        // Ten have the form for near by or the one for afar, or, one or two of them, both for a while.
        let (draws, triangles) = drawn(&mut trees);
        assert_eq!(draws, 3);
        let [near, far] = trees.seen.runs[1].map(|run| run[1] as u64);
        assert_eq!(triangles, 10 + 100 * near + 30 * far);
        assert!((10..=12).contains(&(near + far)) && (4..=7).contains(&far), "{near} {far}");
        trees.dress(false, |_| 7);
        assert_eq!(drawn(&mut trees), (2, 20));
    }

    #[test]
    fn a_tree_of_ours_changes_its_form_bit_by_bit_and_no_two_at_once() {
        let mut trees = wood();
        trees.take_own(1, &own(100, 30)).unwrap();
        trees.dress(true, |_| 7);
        let (mut was, mut changing) = (vec![None; 20], Vec::new());
        for step in 0..1000 {
            // It flies away from them: each is a little farther in each picture.
            let mut camera = CAMERA;
            camera[3][3] = step as f32;
            trees.look(&camera, HALF);
            let mut near = [[0.0; FORMS]; 20];
            for (form, [first, count]) in trees.seen.runs[1].into_iter().enumerate() {
                for tree in &trees.seen.list[first as usize..(first + count) as usize] {
                    let part = tree.turn[1] as f32 / 32767.0;
                    near[(tree.place[0] / 50.0) as usize - 2][form] = if part == 0.0 { 1.0 } else { part.abs() };
                }
            }
            for (now, was) in near.iter().zip(&mut was).step_by(2) {
                assert!((now[0] + now[1] - 1.0).abs() < 0.001, "the two forms have {now:?} of a tree");
                assert!(was.is_none_or(|was: f32| now[0] <= was && was - now[0] < 0.06), "{was:?} > {now:?}");
                *was = Some(now[0]);
            }
            changing.push(near.iter().step_by(2).filter(|part| part[0] > 0.0 && part[1] > 0.0).count());
        }
        assert!(was.iter().step_by(2).all(|near| *near < Some(1.0)) && changing.iter().all(|&count| count < 5), "{changing:?}");
    }

    #[test]
    fn a_felled_tree_throws_shade_until_it_has_sunk_into_the_ground() {
        let mut trees = wood();
        let thrown = |trees: &Trees| {
            let mut seen = Seen::default();
            trees.look_around(&CAMERA, &mut seen);
            trees.stands(&seen).count()
        };
        let before = thrown(&trees);
        // It lies along Y, and its crown is 5 wide.
        let mut lies = |deep: f32| {
            let felled = Tree { rows: [[1.0, 0.0, 0.0, 100.0], [0.0, 0.0, 1.0, 0.0], [0.0, -1.0, 0.0, -deep]], has_spot: 0, ..tree(100.0, 0) };
            trees.tell(&[vec![ROWS, 0, 1], words(&[felled])].concat()).unwrap();
            thrown(&trees)
        };
        assert_eq!([lies(0.0), lies(4.0), lies(6.0)], [before, before, before - 1]);
    }

    #[test]
    fn the_rows_of_the_games_own_trees_stay_as_they_were_told() {
        let mut trees = wood();
        trees.take_own(1, &own(100, 30)).unwrap();
        trees.dress(true, |_| 7);
        assert_eq!(drawn(&mut trees).0, 3);
        let (theirs, ours): (Vec<&Tree>, Vec<&Tree>) = trees.seen.list.iter().partition(|tree| tree.kind == 0);
        assert!(theirs.iter().all(|one| one.rows == tree(one.place[0], 0).rows && one.turn == [32767, 0]));
        // Those of ours have all grown in another way, none is larger than it was made, and each stands where the game has it.
        for (i, one) in ours.iter().enumerate() {
            assert!(ours[..i].iter().all(|other| other.place == one.place || other.rows[0][..3] != one.rows[0][..3]));
            let [x, y, z] = [0, 1, 2].map(|k| one.rows.iter().map(|row| row[k] * row[k]).sum::<f32>().sqrt());
            assert!(x <= 1.0001 && y <= 1.0001 && z <= 1.001, "{x} {y} {z}");
            assert_eq!([one.rows[0][3], one.rows[1][3], one.rows[2][3]], [one.place[0], 0.0, 0.0]);
        }
    }

    #[test]
    fn a_block_that_breaks_off_leaves_the_games_own_tree() {
        let mut trees = wood();
        let whole = own(100, 30);
        assert_eq!(trees.take_own(1, &whole[..whole.len() - 1]), None);
        assert_eq!(trees.take_own(2, &whole), None);
        trees.dress(true, |_| 7);
        assert_eq!(drawn(&mut trees), (2, 20));
        trees.take_own(0, &whole).unwrap();
        assert_eq!(trees.own_triangles.len(), 390);
    }
}
