//! "Upscaled", pictures from step 2 on: sand that the wind has laid over roads. Where a road runs through sand it lies there in tongues that reach in from its edge with the wind, and as a thin film between them, so that road and desert
//! belong together. The road stays to be seen: in its middle there is hardly any. And by night the light of windows, which the ground has in its own pixels, goes on over a paved one.

use std::collections::{BTreeMap, BTreeSet};

use crate::enhance_desert::AWAY;
use crate::enhance_snow::WIND;
use crate::enhance_tracks::Pressed;
use crate::enhance_windows::{Beam, LIGHT_UP};
use crate::format::Plain;
use crate::gl;
use crate::ground::{Ground, sides, touches};
use crate::pose::Vector;
use crate::scene::View;

/// So many cells of the map lie on a side of a square that is in sight or is not
const SQUARE: u32 = 16;
/// So far beside a road the ground is looked at, in cells
const BESIDE: u32 = 6;

/// A cell of the map with some road on it
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
struct Row {
    cell: [u16; 2],
    /// How far inside of the road its corners are, from 0 to 255, in the order of a strip
    inside: [u8; 4],
    /// How much sand there is around them
    sandy: [u8; 4],
}
impl Plain for Row {}

/// One that may be lit: a bit for each of the 4 by 4 quarters in and around it that has road, row by row
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
struct Lit {
    cell: [u16; 2],
    quarters: u32,
}

struct Program {
    number: u32,
    said: i32,
}

#[derive(Default)]
pub struct Roads {
    /// As src/browser/roads.ts tells them: a cell, a bit for each quarter of it that has road, and above these a bit for each that is paved
    told: Vec<[u32; 2]>,
    /// By squares
    rows: Vec<Row>,
    squares: Vec<([u32; 2], std::ops::Range<u32>)>,
    is_new: bool,
    list: u32,
    array: u32,
    program: Option<Program>,
    /// The cells on which these beams fall
    beams: Vec<Beam>,
    lit: Vec<Lit>,
    lamps: [u32; 2],
    light: Option<Program>,
}

/// The camera, the place of the picture, the ground; then the sand, the light, the shroud, or for the light of windows the way into the picture that has it, and the light
const SAID: usize = 10;

/// For what is laid over the ground that is there
fn over(view: &View) {
    let [x, y, width, height] = view.viewport;
    gl::viewport(x, y, width, height);
    gl::disable(gl::STENCIL_TEST);
    gl::depth_mask(0);
    gl::enable(gl::DEPTH_TEST);
    gl::depth_func(gl::LEQUAL);
    gl::disable(gl::CULL_FACE);
    gl::enable(gl::BLEND);
}

/// The cells with road near these beams, each once. `cell_of` says in which column or row a place lies.
fn lit(roads: &BTreeMap<[u32; 2], u32>, beams: &[Beam], cell_of: impl Fn(f32) -> i32) -> Vec<Lit> {
    let mut cells = BTreeSet::new();
    for [low, high] in beams.iter().map(Beam::bounds) {
        for row in cell_of(low[1]).max(0)..=cell_of(high[1]) {
            let of = |x: f32| cell_of(x).max(0) as u32;
            cells.extend((of(low[0])..=of(high[0])).map(|column| [column, row as u32]).filter(|cell| roads.contains_key(cell)));
        }
    }
    let quarter = |x: u32, y: u32| roads.get(&[x / 2, y / 2]).is_some_and(|bits| bits >> (x % 2 + y % 2 * 2) & 1 != 0);
    let quarters =
        |[column, row]: [u32; 2]| (0..16).filter(|k| quarter((2 * column + k % 4).wrapping_sub(1), (2 * row + k / 4).wrapping_sub(1))).map(|k| 1 << k).sum();
    cells.into_iter().map(|cell| Lit { cell: cell.map(|k| k as u16), quarters: quarters(cell) }).collect()
}

impl Roads {
    pub fn tell(&mut self, told: &[[u32; 2]]) {
        self.told = told.to_vec();
        self.is_new = true;
        self.beams.clear();
    }
    /// Another map: what is on the card stays.
    pub fn next(self) -> Roads {
        Roads { told: Vec::new(), rows: Vec::new(), squares: Vec::new(), beams: Vec::new(), is_new: true, ..self }
    }

    /// Anew, since the kinds of ground are others
    pub fn look_again(&mut self) {
        self.is_new = true;
    }

    /// The quarters with road, or with a paved one: one sees no ground through that, and so nothing of the light that lies there.
    fn quarters(&self, is_paved: bool) -> BTreeMap<[u32; 2], u32> {
        let of = |bits: u32| if is_paved { bits >> 4 } else { bits & 15 };
        self.told.iter().map(|&[cell, bits]| ([cell & 0xffff, cell >> 16], of(bits))).filter(|&(_, bits)| bits != 0).collect()
    }

    /// Has the program built, if the map has a road.
    pub fn prepare(&mut self) {
        if !self.told.is_empty() {
            self.program.get_or_insert_with(sanded);
        }
    }

    fn look(&mut self, ground: &Ground) {
        let quarters = self.quarters(false);
        // Of the sixteen quarters around a corner so many have road.
        let inside = |[column, row]: [u32; 2]| {
            let many: u32 = (0..4)
                .map(|k| {
                    let cell = [(column + (k & 1)).wrapping_sub(1), (row + (k >> 1)).wrapping_sub(1)];
                    quarters.get(&cell).map_or(0, |bits| bits.count_ones())
                })
                .sum();
            (many * 255 / 16) as u8
        };
        let head = ground.head;
        let around = ground.sand_around(BESIDE);
        let sandy = |[column, row]: [u32; 2]| around.get((row * head.columns + column) as usize).copied().unwrap_or(0);
        let mut squares: BTreeMap<[u32; 2], Vec<Row>> = BTreeMap::new();
        for &cell in quarters.keys() {
            let corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(|[right, up]| [cell[0] + right, cell[1] + up]);
            let row = Row { cell: cell.map(|k| k as u16), inside: corners.map(inside), sandy: corners.map(sandy) };
            if row.sandy != [0; 4] {
                squares.entry(cell.map(|k| k / SQUARE)).or_default().push(row);
            }
        }
        self.rows.clear();
        self.squares.clear();
        for (square, rows) in squares {
            let first = self.rows.len() as u32;
            self.rows.extend(rows);
            self.squares.push((square, first..self.rows.len() as u32));
        }
    }

    /// Behind the roads and before whoever stands on them. `sand`: its colour and how lively it is, `light`: on level ground, `shroud`: its texture and its place
    pub fn lay(&mut self, view: &View, ground: &Ground, [sand, light]: [Vector; 2], much: f32, shroud: (u32, [f32; 4])) {
        if std::mem::take(&mut self.is_new) {
            self.look(ground);
            self.send();
        }
        let planes = sides(&view.camera);
        let head = ground.head;
        let wide = SQUARE as f32 * head.cell;
        let seen = self.squares.iter().filter(|(square, _)| {
            let low = square.map(|k| k as f32 * wide - head.border as f32 * head.cell);
            let bounds = [[low[0], low[1], -50.0], [low[0] + wide, low[1] + wide, 260.0]];
            planes.iter().all(|plane| touches(plane, &bounds))
        });
        let mut runs: Vec<std::ops::Range<u32>> = Vec::new();
        for (_, range) in seen {
            match runs.last_mut() {
                Some(last) if last.end == range.start => last.end = range.end,
                _ => runs.push(range.clone()),
            }
        }
        if runs.is_empty() {
            return;
        }
        let program = self.program.get_or_insert_with(sanded);
        over(view);
        gl::blend_func(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
        for (unit, texture) in [ground.corners, ground.own.wide(), shroud.0].into_iter().enumerate() {
            gl::active_texture(gl::TEXTURE0 + unit as u32);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
        gl::use_program(program.number);
        let mut said = [[0.0; 4]; SAID];
        said[..4].copy_from_slice(&view.camera);
        said[4] = view.place;
        said[5] = [head.border as f32, head.cell, head.step, 0.0];
        said[6] = [sand[0], sand[1], sand[2], much];
        said[7] = [light[0], light[1], light[2], 0.0];
        said[8] = shroud.1;
        gl::uniform4fv(program.said, &said);
        gl::bind_vertex_array(self.array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        for run in runs {
            let from = run.start * size_of::<Row>() as u32;
            gl::vertex_attrib_i_pointer(0, 2, gl::UNSIGNED_SHORT, size_of::<Row>() as u32, from);
            gl::vertex_attrib_pointer(1, 4, gl::UNSIGNED_BYTE, 1, size_of::<Row>() as u32, from + 4);
            gl::vertex_attrib_pointer(2, 4, gl::UNSIGNED_BYTE, 1, size_of::<Row>() as u32, from + 8);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, run.end - run.start);
        }
        gl::bind_vertex_array(0);
        gl::depth_mask(1);
        gl::disable(gl::BLEND);
    }

    /// The light that windows throw on paved roads, which are drawn already. `thrown` has it, as the ground reads it: enhance_green.rs.
    pub fn light(&mut self, view: &View, ground: &Ground, beams: &[Beam], thrown: &Pressed) {
        if self.beams != beams {
            self.beams = beams.to_vec();
            let head = ground.head;
            self.lit = lit(&self.quarters(true), beams, |place| (place / head.cell).floor() as i32 + head.border as i32);
            if self.lamps[0] == 0 {
                self.lamps = [gl::create_vertex_array(), gl::create_buffer()];
                gl::bind_vertex_array(self.lamps[0]);
                gl::bind_buffer(gl::ARRAY_BUFFER, self.lamps[1]);
                for place in 0..2 {
                    gl::enable_vertex_attrib_array(place);
                    gl::vertex_attrib_i_pointer(place, 2 - place, [gl::UNSIGNED_SHORT, gl::UNSIGNED_INT][place as usize], size_of::<Lit>() as u32, 4 * place);
                    gl::vertex_attrib_divisor(place, 1);
                }
                gl::bind_vertex_array(0);
            }
            gl::bind_buffer(gl::ARRAY_BUFFER, self.lamps[1]);
            gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.lit[..]) as u32, gl::STATIC_DRAW);
            gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.lit);
        }
        if self.lit.is_empty() {
            return;
        }
        let program = self.light.get_or_insert_with(|| build(LIT_VERTEX, LIT_PIXEL, ["corners", "thrown", ""]));
        over(view);
        // So what is bright already, the lit ground at the edge of a road, hardly gets brighter.
        gl::blend_func(gl::ONE_MINUS_DST_COLOR, gl::ONE);
        for (unit, texture) in [ground.corners, thrown.texture].into_iter().enumerate() {
            gl::active_texture(gl::TEXTURE0 + unit as u32);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
        gl::use_program(program.number);
        let mut said = [[0.0; 4]; SAID];
        said[..4].copy_from_slice(&view.camera);
        said[4] = view.place;
        let [red, green, blue] = ground.light();
        said[5] = [ground.head.border as f32, ground.head.cell, ground.head.step, 0.0];
        said[6..9].copy_from_slice(&thrown.way);
        said[9] = [red, green, blue, 0.0];
        gl::uniform4fv(program.said, &said);
        gl::bind_vertex_array(self.lamps[0]);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, self.lit.len() as u32);
        gl::bind_vertex_array(0);
        gl::depth_mask(1);
        gl::disable(gl::BLEND);
    }

    fn send(&mut self) {
        if self.array == 0 {
            self.array = gl::create_vertex_array();
            self.list = gl::create_buffer();
            gl::bind_vertex_array(self.array);
            for place in 0..3 {
                gl::enable_vertex_attrib_array(place);
                gl::vertex_attrib_divisor(place, 1);
            }
            gl::bind_vertex_array(0);
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.rows[..]) as u32, gl::STATIC_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.rows);
    }
}

fn sanded() -> Program {
    build(VERTEX, PIXEL, ["corners", "wide", "shroud"])
}

fn build(vertex: &str, pixel: &str, textures: [&str; 3]) -> Program {
    let head = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";
    let with = |text: &str| {
        format!("{head}{}", text.replace("SAID", &SAID.to_string()).replace("WIND", &format!("vec2({:.3}, {:.3})", WIND[0], WIND[1])).replace("AWAY", AWAY))
    };
    let number = gl::program(&with(&format!("{CELL}{vertex}")), &with(&format!("{LIGHT_UP}{pixel}")));
    gl::use_program(number);
    for (unit, name) in textures.into_iter().enumerate().filter(|(_, name)| !name.is_empty()) {
        gl::uniform1i(gl::uniform(number, name), unit as i32);
    }
    Program { number, said: gl::uniform(number, "said") }
}

/// The corner of a cell that this vertex is, a little above the ground
const CELL: &str = "
uniform vec4 said[SAID];
uniform sampler2D corners;
layout(location=0) in uvec2 cell;
out vec2 world;
int standsAt() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  ivec2 at = ivec2(cell) + ivec2(corner & 1, corner >> 1);
  world = (vec2(at) - said[5].x) * said[5].y;
  float height = floor(texelFetch(corners, min(at, textureSize(corners, 0) - 1), 0).a * 255. + .5) * said[5].z + .4;
  vec4 o = vec4(world, height, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w - .0004 * P.w;
  gl_Position = P;
  return corner;
}
";

const VERTEX: &str = "
layout(location=1) in vec4 inside;
layout(location=2) in vec4 sandy;
out vec2 there; // how far inside of the road, and how much sand lies around
void main() {
  int corner = standsAt();
  there = vec2(inside[corner], sandy[corner]);
}
";

const LIT_VERTEX: &str = "
layout(location=1) in uint quarters;
out vec2 at; // in quarters, from the middle of the first one
flat out uint road;
void main() {
  int corner = standsAt();
  at = vec2(corner & 1, corner >> 1) * 2. + .5;
  road = quarters;
}
";
const LIT_PIXEL: &str = "
uniform vec4 said[SAID];
uniform sampler2D thrown;
in vec2 world;
in vec2 at;
flat in uint road;
out vec4 pixel;
float isRoad(ivec2 quarter) { return float((road >> (quarter.x + 4 * quarter.y)) & 1u); }
void main() {
  vec3 o = vec3(world, 1.);
  float much = texture(thrown, .5 + .5 * vec2(dot(o, said[6].xyz), dot(o, said[7].xyz)) / dot(o, said[8].xyz)).b;
  ivec2 whole = clamp(ivec2(at), 0, 2);
  vec2 part = clamp(at - vec2(whole), 0., 1.);
  float inside = mix(mix(isRoad(whole), isRoad(whole + ivec2(1, 0)), part.x), mix(isRoad(whole + ivec2(0, 1)), isRoad(whole + 1), part.x), part.y);
  much *= smoothstep(.5, .85, inside); // No light where the cell beside has no road
  if (much < .01) discard;
  vec3 paint = vec3(.5), c = paint * said[9].rgb;
  pixel = vec4(lightUp(c, paint, much) - c, 0.);
}
";

/// The tongues are those in which sand runs out on other ground: `streaked` in enhance_desert.rs.
const PIXEL: &str = "
uniform vec4 said[SAID];
uniform sampler2D wide;
uniform sampler2D shroud;
in vec2 world;
in vec2 there;
out vec4 pixel;
void main() {
  vec2 along = vec2(dot(world, WIND), dot(world, vec2(-WIND.y, WIND.x)));
  float streak = texture(wide, along * AWAY).w - .5, crumbs = texture(wide, world * .043).w - .5, film = texture(wide, along * vec2(.0107, .047) + .4).y;
  // It runs out thinner and thinner, grain by grain.
  float grains = fract(sin(dot(floor(world * 7.), vec2(12.9898, 78.233))) * 43758.5453) - .5;
  float sand = smoothstep(-.05, .95, .62 - .85 * there.x + 1.3 * streak + .3 * crumbs + .25 * grains);
  sand = max(.8 * sand, .2 * smoothstep(.35, .7, film)) * smoothstep(.12, .45, there.x) * smoothstep(0., .3, there.y) * min(said[6].w, 1.2);
  if (sand < .01) discard;
  vec3 c = said[6].rgb * (.97 + .12 * crumbs) * min(said[7].rgb, 1.);
  pixel = vec4(c * texture(shroud, (world - said[8].xy) * said[8].zw).rgb, sand);
}
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn light_falls_on_each_cell_with_road_near_a_window_once_and_knows_the_road_around_it() {
        // A road goes from left to right through the upper half of row 3, and another one lies far away.
        let roads: BTreeMap<[u32; 2], u32> = (0..20).map(|column| ([column, 3], 0b1100)).chain([([40, 40], 15)]).collect();
        let beam = Beam::new([100.0, 20.0], [-1.0, 0.0], 10.0, 0);
        let cells = lit(&roads, &[beam, beam], |place| (place / 10.0).floor() as i32);
        assert_eq!(cells.iter().map(|lit| lit.cell).collect::<Vec<_>>(), (7..=12).map(|column| [column, 3]).collect::<Vec<_>>());
        // The first row of quarters is that of the cell below, and the third one is the upper half of this one.
        assert!(cells.iter().all(|lit| lit.quarters == 0x0f00));
        assert!(lit(&roads, &[], |_| 0).is_empty());
    }
}
