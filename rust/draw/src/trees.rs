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

struct Kind {
    first: u32,
    count: u32,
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
}

/// Trees in sight, kind by kind: which part of the list each kind has
#[derive(Default)]
pub struct Seen {
    list: Vec<Tree>,
    runs: Vec<[u32; 2]>,
    /// The list on the card
    buffer: u32,
}

struct Program {
    number: u32,
    /// Of what is said for each picture, for each kind
    said: i32,
    own: i32,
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
    seen_by: Option<[[f32; 4]; 4]>,
    seen: Seen,
    /// The picture of all of them, as soon as they have been drawn with it. 0: nobody knows it yet.
    pub skin: u32,
    /// How often somebody has said something of them
    pub changes: u32,
    /// With and without `is_sampled`
    programs: [Option<Program>; 2],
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
        let arrays = [gl::create_vertex_array(), gl::create_vertex_array()];
        gl::bind_vertex_array(arrays[0]);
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
            seen: Seen::default(),
            skin: 0,
            changes: 0,
            programs: [None, None],
            is_sampled: false,
            is_cold: false,
            is_clear: false,
            bare: BTreeSet::new(),
            spot_program: None,
        }
    }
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
            self.kinds.push(Kind { first, count: head.triangles * 3, emissive: head.emissive, spot: head.spot, high, wide });
        }
        gl::bind_vertex_array(0);
        for (target, buffer, size) in
            [(gl::ARRAY_BUFFER, self.buffers[0], size_of_val(&corners[..])), (gl::ELEMENT_ARRAY_BUFFER, self.buffers[1], size_of_val(&triangles[..]))]
        {
            gl::bind_buffer(target, buffer);
            gl::buffer_size(target, size as u32, gl::STATIC_DRAW);
        }
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &corners);
        gl::buffer_sub_data(gl::ELEMENT_ARRAY_BUFFER, 0, &triangles);
        Some(())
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
    fn look(&mut self, camera: &[[f32; 4]; 4]) {
        if self.seen_by.as_ref() == Some(camera) {
            return;
        }
        self.seen_by = Some(*camera);
        let mut seen = std::mem::take(&mut self.seen);
        self.gather(camera, |_| 0.0, |_| true, &mut seen);
        self.seen = seen;
    }

    /// Those of which `wants` the kind and that come so near to what this camera sees: `reach`
    fn gather(&self, camera: &[[f32; 4]; 4], reach: impl Fn(&Kind) -> f32, wants: impl Fn(&Kind) -> bool, seen: &mut Seen) {
        let planes = sides(camera).map(|plane| {
            let length = (plane[0] * plane[0] + plane[1] * plane[1] + plane[2] * plane[2]).sqrt();
            plane.map(|k| k / length)
        });
        let Seen { list, runs, buffer } = seen;
        list.clear();
        let reaches: Vec<Option<f32>> = self.kinds.iter().map(|kind| wants(kind).then(|| reach(kind))).collect();
        let is_seen =
            |[x, y, z, radius]: [f32; 4], more: f32| planes.iter().all(|plane| plane[0] * x + plane[1] * y + plane[2] * z + plane[3] > -radius - more);
        let is_there = |tree: &Tree| tree.kind != NONE && reaches[tree.kind as usize].is_some_and(|more| is_seen(tree.ball, more));
        list.extend(self.trees.iter().enumerate().filter(|(_, tree)| is_there(tree)).map(|(number, tree)| {
            // Below 0: it has lost its snow.
            Tree { shade: if self.bare.contains(&(number as u32)) { -tree.shade } else { tree.shade }, ..*tree }
        }));
        list.sort_by_key(|tree| (tree.kind, tree.has_spot == 0));
        runs.clear();
        runs.resize(self.kinds.len(), [0; 2]);
        for (at, tree) in list.iter().enumerate().rev() {
            let run = &mut runs[tree.kind as usize];
            *run = [at as u32, run[1] + 1];
        }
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
        self.gather(camera, |kind| kind.high + kind.wide, Kind::is_wood, seen);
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
    /// All of them, by the program that is set, with the corners of their kind and their own rows as `VERTEX` takes them
    pub fn draw_wood(&self, seen: &Seen) {
        gl::bind_vertex_array(self.arrays[0]);
        gl::bind_buffer(gl::ARRAY_BUFFER, seen.buffer);
        for (kind, &run) in self.kinds.iter().zip(&seen.runs).filter(|(_, run)| run[1] > 0) {
            draw_run(kind, run);
        }
        gl::bind_vertex_array(0);
    }
    /// So many corners at the foot of each of this kind
    pub fn draw_feet(&self, seen: &Seen, kind: usize, corners: u32) {
        let [first, count] = seen.runs[kind];
        if count > 0 {
            gl::bind_vertex_array(self.arrays[1]);
            gl::bind_buffer(gl::ARRAY_BUFFER, seen.buffer);
            let size = size_of::<Tree>() as u32;
            gl::vertex_attrib_pointer(0, 3, gl::FLOAT, 0, size, first * size + 48);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, corners, count);
            gl::bind_vertex_array(0);
        }
    }

    /// Has the programs built that draw them so, and their spots.
    pub fn prepare(&mut self, is_sampled: bool) {
        self.spot_program.get_or_insert_with(|| build(SPOT, SPOT_PIXEL));
        self.programs[is_sampled as usize].get_or_insert_with(|| {
            let head = if is_sampled { "#define SAMPLED\n" } else { "" };
            build(&VERTEX.replace("SAID", &SAID.to_string()).replace("SWAYS", &SWAYS.to_string()), &format!("{head}{PIXEL}"))
        });
    }

    /// The trees, with textures and states as they are set: their picture, and the shroud thrown on it. `sways` are the ways to sway, three numbers for each, first as they were in the last picture of the page and then as they are now.
    pub fn draw(&mut self, turn: &Turn, sways: &[f32]) {
        self.look(&turn.camera);
        if self.seen.list.is_empty() || sways.len() < 6 * SWAYS {
            return;
        }
        let is_sampled = self.is_sampled;
        self.prepare(is_sampled);
        let Some(program) = &self.programs[is_sampled as usize] else { return };
        gl::use_program(program.number);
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
        gl::uniform4fv(program.said, &said);
        gl::bind_vertex_array(self.arrays[0]);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.seen.buffer);
        for (kind, &run) in self.kinds.iter().zip(&self.seen.runs).filter(|(_, run)| run[1] > 0) {
            gl::uniform4f(program.own, kind.emissive[0], kind.emissive[1], kind.emissive[2], 0.0);
            draw_run(kind, run);
        }
        if is_sampled {
            gl::disable(gl::SAMPLE_ALPHA_TO_COVERAGE);
        }
        gl::bind_vertex_array(0);
    }

    /// The dark spots below them, cell by cell on the ground. Their picture is bound.
    pub fn draw_spots(&mut self, turn: &Turn, ground: &Ground) {
        self.look(&turn.camera);
        if self.seen.list.is_empty() {
            return;
        }
        self.prepare(self.is_sampled);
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
            let [first, count] = self.seen.runs[number];
            let count = self.seen.list[first as usize..(first + count) as usize].iter().take_while(|tree| tree.has_spot != 0).count() as u32;
            if count == 0 {
                continue;
            }
            let across = (kind.spot / head.cell).ceil() + 1.0;
            let size = size_of::<Tree>() as u32;
            gl::vertex_attrib_pointer(0, 3, gl::FLOAT, 0, size, first * size + 48);
            gl::uniform4f(program.own, kind.spot, across, 0.0, 0.0);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6 * (across * across) as u32, count);
        }
        gl::bind_vertex_array(0);
    }
}

/// Trees of a kind, a part of the list that is bound
fn draw_run(kind: &Kind, [first, count]: [u32; 2]) {
    let size = size_of::<Tree>() as u32;
    for (index, offset) in [(4, 0), (5, 16), (6, 32), (7, 48)] {
        gl::vertex_attrib_pointer(index, 4, gl::FLOAT, 0, size, first * size + offset);
    }
    gl::vertex_attrib_pointer(8, 2, gl::SHORT, 1, size, first * size + 80);
    gl::vertex_attrib_i_pointer(9, 1, gl::UNSIGNED_BYTE, size, first * size + 84);
    gl::draw_elements_instanced(gl::TRIANGLES, kind.count, gl::UNSIGNED_INT, kind.first * 4, count);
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
    Program { number, said: gl::uniform(number, "said"), own: gl::uniform(number, "own") }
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
void main() {
  vec4 o = vec4(place, 1.);
  vec3 world = vec3(dot(rowX, o), dot(rowY, o), dot(rowZ, o));
  under = vec2(dot(said[5], vec4(world, 1.)), dot(said[6], vec4(world, 1.)));
  // W3DTreeBuffer::doLighting
  vec3 n = vec3(normal.x * turn.x - normal.y * turn.y, normal.y * turn.x + normal.x * turn.y, normal.z), light = said[7].rgb + own.rgb;
  for (int i = 0; i < 3; i++) light += clamp(dot(said[8 + 2 * i].xyz, n), 0., 1.) * said[9 + 2 * i].rgb;
  shine = vec4(clamp(light, 0., 1.) * colour.rgb * abs(foot.w), foot.w < 0. ? said[14].y : 0.);
  at = picture;
  int way = 15 + int(sway);
  o = vec4(world + (world.z - foot.z) * mix(said[way].xyz, said[way + SWAYS].xyz, said[14].x), 1.);
  vec4 P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
}
";

const PIXEL: &str = "
uniform sampler2D skin;
uniform sampler2D shroud;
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
  c.a = clamp((c.a - 96. / 255.) / max(fwidth(c.a), .004) + .5, 0., 1.);
  if (c.a == 0.) discard;
#else
  if (floor(c.a * 255. + .5) < 96.) discard;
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
