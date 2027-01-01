//! "Upscaled", pictures from step 2 on: green land. Trees throw the shade of their own branches, with the light that falls through, and under them lie needles and leaves in place of the meadow. Where many have driven it is mud. Where it
//! rains the land is wet, and water stands in its hollows and in the tracks; in the morning there is a little mist over what lies low, and dew in the grass.
//!
//! What lies somewhere is drawn before the picture into one of its own, as the tracks are (enhance_tracks.rs): each tree flat along the light, a round place where its leaves come down, and each tread that has gone over the ground. The
//! pixel of the ground reads it. The shade is laid over ground and roads in the place of the original's dark spots, each cell of the map once, however many trees stand there.

use paint::field::smooth;
use paint::ground::Kind;

use crate::enhance_ground::Own;
use crate::enhance_light::Sheet;
use crate::enhance_snow::Foot;
use crate::enhance_tracks::Tracks;
use crate::gl;
use crate::ground::{Ground, Turn};
use crate::model::{Blend, Model};
use crate::scene::View;
use crate::trees::{Seen, Trees};

/// Behind all that the ground reads else
pub const UNIT: u32 = 16;
/// A shadow is so many times as long as its tree is high at most.
const LONGEST: f32 = 1.3;
/// What is lower than that is a bush or grass, and throws nothing.
pub const LOWEST: f32 = 14.0;

/// How much of all this there is in each of the three ways of enhance_ground.rs. Which of them players get: 1, 2 or 3
const MUCH: [f32; 3] = [0.5, 0.85, 1.2];
const USUAL: usize = 2;

/// Flakes of a weather sway and fall at 3 or 4 units in a second, drops at 25.
const FALLS_AS_RAIN: f32 = 12.0;
/// Seconds until rain has wetted the land, and until it is dry again
const WETS: f32 = 50.0;
const DRIES: f32 = 240.0;
/// So old a map is at most when the rain that falls has been falling before it began.
const FIRST: f32 = 15.0;
/// Of all corners of a map so many lie as low as the mist.
const LOW: f32 = 0.35;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub enum Hour {
    Morning,
    #[default]
    Noon,
    Evening,
    Night,
}

/// What the weather and the hour do to the land
#[derive(Default)]
pub struct Land {
    /// Seconds since somebody first looked at it, and the clock of the picture before, in milliseconds
    age: f32,
    before: f32,
    wet: f32,
    rain: f32,
    hour: Hour,
    low: Option<f32>,
}

impl Land {
    /// Before each picture. `falls`: how fast what falls from the sky does.
    pub fn go_on(&mut self, clock: f32, falls: f32, hour: Hour) {
        let passed = if self.age == 0.0 { 0.001 } else { ((clock - self.before) * 0.001).clamp(0.0, 0.25) };
        self.before = clock;
        self.age += passed;
        self.hour = hour;
        let rains = falls > FALLS_AS_RAIN;
        self.rain = (self.rain + if rains { passed } else { -passed } / 4.0).clamp(0.0, 1.0);
        self.wet = if rains && self.age < FIRST { 1.0 } else { (self.wet + if rains { passed / WETS } else { -passed / DRIES }).clamp(0.0, 1.0) };
    }

    /// What rain leaves of the colour of a road, which the ground does not draw. 0 where it is dry.
    pub fn on_roads(&self) -> [f32; 3] {
        if self.wet > 0.0 { [0.30, 0.28, 0.25].map(|k| 1.0 - k * self.wet) } else { [0.0; 3] }
    }

    /// For the shader, the rows of `green` behind the way into the sheet. `asked` is `Enhance::lively`, `level` the light on level ground, `sun` how high it stands, as the sine.
    pub fn said(&mut self, heights: &[u8], step: f32, own: &Own, asked: u32, level: [f32; 3], sun: f32) -> [[f32; 4]; 3] {
        let low = *self.low.get_or_insert_with(|| {
            let mut counts = [0usize; 256];
            heights.iter().for_each(|&height| counts[height as usize] += 1);
            let (mut sum, wanted) = (0, (LOW * heights.len() as f32) as usize);
            step * counts.iter().take_while(|&&count| (sum += count, sum <= wanted).1).count() as f32
        });
        let much = MUCH[if asked == 0 { USUAL } else { asked as usize } - 1];
        let layer = |kind: Kind| own.layer(kind).map_or(-1.0, |layer| layer as f32);
        let bright = 0.3 * level[0] + 0.59 * level[1] + 0.11 * level[2];
        let sky = if self.hour == Hour::Night { [0.74, 0.84, 1.05] } else { [0.92, 0.97, 1.0] }.map(|k| k * 0.8 * bright);
        // A low sun finds the dew.
        let dew = if self.hour == Hour::Night { 0.0 } else { smooth(0.8, 0.45, sun) * if self.hour == Hour::Noon { 0.4 } else { 1.0 } };
        [
            [layer(Kind::Litter), much, self.wet * (0.3 + 0.82 * much).min(1.2), self.rain],
            // By night the land is dark enough without the rain.
            [if self.hour == Hour::Morning { much } else { 0.0 }, low, much * dew, if self.hour == Hour::Night { 0.35 } else { 1.0 }],
            [sky[0], sky[1], sky[2], layer(Kind::Earth)],
        ]
    }
}

/// A house with lit windows, by night: its middle and the way along it; half its length and width, and a number of its own
#[repr(C)]
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Home {
    place: [f32; 4],
    size: [f32; 4],
}
impl Home {
    pub fn of(Foot { middle, along, half, .. }: Foot) -> Home {
        Home { place: [middle[0], middle[1], along[0], along[1]], size: [half[0], half[1], (middle[0] * 0.37 + middle[1] * 0.71).fract(), 0.0] }
    }
    /// Whether the windows of a model are lit: something lies on its walls that only adds light.
    pub fn is_lit(model: &Model) -> bool {
        model.batches.iter().any(|batch| !batch.look.is_solid() && (batch.look.adds || matches!(batch.look.blend, Blend::Add | Blend::Screen)))
    }
}

#[derive(Default)]
pub struct Green {
    /// Houses in sight
    pub lit: Vec<Home>,
    lamps: [u32; 2],
    /// Those with which it was drawn
    was_lit: Vec<Home>,
    sheet: Option<Sheet>,
    /// The camera, the light, and which trees and tracks there were when it was drawn
    drawn: Option<([[f32; 4]; 4], [f32; 2], [u32; 2])>,
    /// How the sheet is found from a place of the map: `enhance_tracks::flattened`
    way: [[f32; 4]; 3],
    /// How far a shadow reaches for each unit of height
    thrown: [f32; 2],
    seen: Seen,
    has_shade: bool,
    programs: Option<Programs>,
    cells: Vec<[u16; 2]>,
    marked: Vec<u64>,
    list: u32,
    array: u32,
}

struct Programs {
    shade: Program,
    litter: Program,
    windows: Program,
    lay: Program,
}
struct Program {
    number: u32,
    said: i32,
}

/// Which way the shadows lie, and how long they are. `sun` is where it stands.
fn thrown(sun: [f32; 4]) -> [f32; 2] {
    let [x, y, z, _] = sun;
    let far = x.hypot(y);
    let long = far / z.max(0.01);
    let k = if far > 0.0 { -long.min(LONGEST) / far } else { 0.0 };
    [x * k, y * k]
}

impl Green {
    /// Before anything of a picture is drawn into the world: what the trees in sight throw, and where `tracks` are, which have been pressed for the same picture. 0 if there is nothing. Whoever has bound a framebuffer binds it again.
    pub fn draw(&mut self, trees: Option<&Trees>, tracks: &mut Tracks, ground: &Ground, view: &View, way: [[f32; 4]; 3], sun: [f32; 4]) -> u32 {
        let thrown = thrown(sun);
        let trees = trees.filter(|trees| trees.skin != 0 && trees.has_wood());
        self.has_shade = trees.is_some();
        if trees.is_none() && tracks.pressed() == 0 && self.lit.is_empty() {
            self.drawn = None;
            return 0;
        }
        let size = [(view.viewport[2] + 1) / 2, (view.viewport[3] + 1) / 2].map(|k| k.max(1));
        let is_new = self.sheet.as_ref().is_none_or(|sheet| sheet.size != size);
        if is_new {
            gl::active_texture(gl::TEXTURE0);
            if let Some(old) = self.sheet.replace(Sheet::new(gl::RGBA8, gl::COLOR_ATTACHMENT0, size)) {
                old.free();
            }
        }
        let Some(sheet) = &self.sheet else { return 0 };
        let now = Some((view.camera, thrown, [trees.map_or(0, |trees| trees.changes), tracks.pressed()]));
        if !is_new && self.drawn == now && self.was_lit == self.lit {
            return sheet.texture;
        }
        self.was_lit.clone_from(&self.lit);
        (self.drawn, self.way, self.thrown) = (now, way, thrown);
        let programs = self.programs.get_or_insert_with(build);
        gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
        gl::viewport(0, 0, size[0], size[1]);
        gl::color_mask(gl::COLOUR | gl::ALPHA);
        gl::clear_color(0.0, 0.0, 0.0, 0.0);
        gl::clear(gl::COLOR_BUFFER_BIT);
        gl::disable(gl::DEPTH_TEST);
        gl::disable(gl::CULL_FACE);
        gl::enable(gl::BLEND);
        gl::blend_func(gl::ONE, gl::ONE);
        if let Some(trees) = trees {
            trees.look_around(&view.camera, &mut self.seen);
            gl::use_program(programs.shade.number);
            gl::uniform4fv(programs.shade.said, &[way[0], way[1], way[2], [thrown[0], thrown[1], 0.0, 0.0]]);
            gl::active_texture(gl::TEXTURE0);
            gl::bind_texture(gl::TEXTURE_2D, trees.skin);
            trees.draw_wood(&self.seen);
            gl::use_program(programs.litter.number);
            for (kind, wide) in trees.wood() {
                gl::uniform4fv(programs.litter.said, &[way[0], way[1], way[2], [wide, 0.0, 0.0, 0.0]]);
                trees.draw_feet(&self.seen, kind, 6);
            }
        }
        if !self.lit.is_empty() {
            if self.lamps[0] == 0 {
                self.lamps = [gl::create_vertex_array(), gl::create_buffer()];
                gl::bind_vertex_array(self.lamps[0]);
                gl::bind_buffer(gl::ARRAY_BUFFER, self.lamps[1]);
                for index in 0..2 {
                    gl::enable_vertex_attrib_array(index);
                    gl::vertex_attrib_pointer(index, 4, gl::FLOAT, 0, size_of::<Home>() as u32, 16 * index);
                    gl::vertex_attrib_divisor(index, 1);
                }
            }
            gl::use_program(programs.windows.number);
            gl::uniform4fv(programs.windows.said, &[way[0], way[1], way[2], [0.0; 4]]);
            gl::bind_vertex_array(self.lamps[0]);
            gl::bind_buffer(gl::ARRAY_BUFFER, self.lamps[1]);
            gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.lit[..]) as u32, gl::STREAM_DRAW);
            gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.lit);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, self.lit.len() as u32);
            gl::bind_vertex_array(0);
        }
        tracks.count_over(way);
        gl::color_mask(gl::COLOUR);
        gl::disable(gl::BLEND);
        let texture = sheet.texture;
        if let Some(trees) = trees {
            self.mark(trees, ground);
        }
        texture
    }

    /// The cells of the map on which some shade may lie, each once
    fn mark(&mut self, trees: &Trees, ground: &Ground) {
        let head = &ground.head;
        let [columns, rows] = [head.columns as usize - 1, head.rows as usize - 1];
        self.cells.clear();
        self.marked.clear();
        self.marked.resize((columns * rows).div_ceil(64), 0);
        for (place, high, wide) in trees.stands(&self.seen) {
            let range = |k: usize, most: usize| {
                let tip = place[k] + self.thrown[k] * high;
                let cell = |at: f32| ((at / head.cell).floor() + head.border as f32).clamp(0.0, most as f32) as usize;
                cell(place[k].min(tip) - wide)..(cell(place[k].max(tip) + wide) + 1).min(most)
            };
            for row in range(1, rows) {
                for column in range(0, columns) {
                    let at = row * columns + column;
                    let (word, bit) = (&mut self.marked[at / 64], 1 << (at % 64));
                    if *word & bit == 0 {
                        *word |= bit;
                        self.cells.push([column as u16, row as u16]);
                    }
                }
            }
        }
        if self.array == 0 {
            (self.array, self.list) = (gl::create_vertex_array(), gl::create_buffer());
            gl::bind_vertex_array(self.array);
            gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
            gl::enable_vertex_attrib_array(0);
            gl::vertex_attrib_i_pointer(0, 2, gl::UNSIGNED_SHORT, 4, 0);
            gl::vertex_attrib_divisor(0, 1);
            gl::bind_vertex_array(0);
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.cells[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.cells);
    }

    /// The shade, in the place of the dark spots below the trees: what is there is multiplied by what comes out. False: none has been drawn for this picture.
    pub fn lay(&self, turn: &Turn, ground: &Ground, shade: [f32; 3]) -> bool {
        let (Some(sheet), Some(programs), true) = (&self.sheet, &self.programs, self.drawn.is_some() && self.has_shade) else { return false };
        if self.cells.is_empty() {
            return true;
        }
        let head = &ground.head;
        // What the leaves let through is nearly white, whatever colour the map gives its shadows.
        let grey = 0.3 * shade[0] + 0.59 * shade[1] + 0.11 * shade[2];
        let [r, g, b] = shade.map(|k| grey + 0.4 * (k - grey));
        let mut said = turn.camera.to_vec();
        said.extend([turn.half, [head.border as f32, head.cell, head.step, 0.0], self.way[0], self.way[1], self.way[2], [r, g, b, 0.0]]);
        gl::use_program(programs.lay.number);
        gl::uniform4fv(programs.lay.said, &said);
        ground.bind_tables();
        gl::active_texture(gl::TEXTURE0);
        gl::bind_texture(gl::TEXTURE_2D, sheet.texture);
        gl::bind_vertex_array(self.array);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, self.cells.len() as u32);
        gl::bind_vertex_array(0);
        true
    }
}

fn build() -> Programs {
    const HEAD: &str = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n";
    let program = |vertex: &str, pixel: &str| {
        let number = gl::program(&format!("{HEAD}{vertex}"), &format!("{HEAD}{pixel}"));
        gl::use_program(number);
        for (name, unit) in [("skin", 0), ("corners", crate::ground::CORNERS), ("cells", crate::ground::CELLS_UNIT)] {
            let place = gl::uniform(number, name);
            if place >= 0 {
                gl::uniform1i(place, unit as i32);
            }
        }
        Program { number, said: gl::uniform(number, "said") }
    };
    Programs {
        shade: program(SHADE, SHADE_PIXEL),
        litter: program(LITTER, LITTER_PIXEL),
        windows: program(WINDOWS, WINDOWS_PIXEL),
        lay: program(&format!("invariant gl_Position;\n{LAY}"), LAY_PIXEL),
    }
}

/// A corner of a tree, as in trees.rs, thrown onto the plain on which it stands
const SHADE: &str = "
layout(location=0) in vec3 place;
layout(location=2) in vec2 picture;
layout(location=4) in vec4 rowX; // of the tree: Tree
layout(location=5) in vec4 rowY;
layout(location=6) in vec4 rowZ;
layout(location=7) in vec4 foot;
uniform vec4 said[4]; // the way into the sheet; how far a shadow reaches
out vec2 at;
void main() {
  vec4 o = vec4(place, 1.);
  vec3 world = vec3(dot(rowX, o), dot(rowY, o), dot(rowZ, o)), P = vec3(world.xy + said[3].xy * max(world.z - foot.z, 0.), 1.);
  gl_Position = vec4(dot(P, said[0].xyz), dot(P, said[1].xyz), 0., dot(P, said[2].xyz));
  at = picture;
}
";
/// A single layer of leaves lets half of the light through.
const SHADE_PIXEL: &str = "
uniform sampler2D skin;
in vec2 at;
out vec4 pixel;
void main() { pixel = vec4(.55 * smoothstep(.2, .6, texture(skin, at).a), 0., 0., 0.); }
";

const LITTER: &str = "
layout(location=0) in vec3 foot;
uniform vec4 said[4]; // the way into the sheet; how wide the tree is
out vec2 at;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = vec2(corner & 1, corner >> 1) * 2. - 1.;
  vec3 P = vec3(foot.xy + at * (1.2 * said[3].x + 3.), 1.);
  gl_Position = vec4(dot(P, said[0].xyz), dot(P, said[1].xyz), 0., dot(P, said[2].xyz));
}
";
const LITTER_PIXEL: &str = "in vec2 at; out vec4 pixel; void main() { pixel = vec4(0., .66 * smoothstep(1., .15, length(at)), 0., 0.); }";

/// Around a house, as far as the light of its windows reaches
const WINDOWS: &str = "
layout(location=0) in vec4 house; // Home
layout(location=1) in vec4 size;
uniform vec4 said[4]; // the way into the sheet
out vec2 at;
flat out vec3 half2;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = (vec2(corner & 1, corner >> 1) * 2. - 1.) * (size.xy + 26.);
  half2 = size.xyz;
  vec3 P = vec3(house.xy + house.zw * at.x + vec2(-house.w, house.z) * at.y, 1.);
  gl_Position = vec4(dot(P, said[0].xyz), dot(P, said[1].xyz), 0., dot(P, said[2].xyz));
}
";
/// Each window throws a patch that gets wider and weaker away from the wall. Behind some of them it is dark.
const WINDOWS_PIXEL: &str = "
in vec2 at;
flat in vec3 half2;
out vec4 pixel;
float patchAt(float along, float away, float wall) {
  float k = along / 8.5 + half2.z * 9., whole = floor(k);
  float light = 0.;
  for (int i = -1; i < 2; i++) {
    float window = whole + float(i) + .5, isLit = step(.38, fract(sin(window * 12.9898 + wall * 47.3 + half2.z * 311.) * 43758.5453));
    light += isLit * smoothstep(.42 + .05 * away, .1, abs(k - window));
  }
  return min(light, 1.2) * exp(-.115 * away) * smoothstep(26., 14., away);
}
void main() {
  vec2 out2 = abs(at) - half2.xy;
  float light = patchAt(at.y, max(out2.x, 0.), at.x < 0. ? 1. : 2.) * step(0., out2.x) * smoothstep(8., 0., out2.y)
    + patchAt(at.x, max(out2.y, 0.), at.y < 0. ? 3. : 4.) * step(0., out2.y) * smoothstep(8., 0., out2.x);
  pixel = vec4(0., 0., .8 * light, 0.);
}
";

/// A cell of the ground, as `SPOT` in trees.rs has it
const LAY: &str = "
layout(location=0) in uvec2 which;
uniform vec4 said[10]; // the camera, half a point, the land, the way into the sheet, the colour of a shadow
uniform sampler2D corners;
uniform usampler2D cells;
out vec3 at;
out vec2 place;
void main() {
  vec4 land = said[5];
  ivec2 cell = ivec2(which);
  int corner = (texelFetch(cells, cell, 0).w & 1u) != 0u ? int[6](1, 3, 0, 1, 2, 3)[gl_VertexID] : int[6](0, 2, 3, 0, 1, 2)[gl_VertexID];
  cell += ivec2(corner == 1 || corner == 2, corner >= 2);
  vec3 world = vec3((vec2(cell) - land.x) * land.y, floor(texelFetch(corners, cell, 0).a * 255. + .5) * land.z + .01 * land.y);
  vec3 o3 = vec3(world.xy, 1.);
  at = vec3(dot(o3, said[6].xyz), dot(o3, said[7].xyz), dot(o3, said[8].xyz));
  place = world.xy;
  vec4 o = vec4(world, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
}
";
/// Where much of it is, some spots of light still come through: round ones, for each is a picture of the sun.
const LAY_PIXEL: &str = "
uniform sampler2D skin;
uniform vec4 said[10];
in vec3 at;
in vec2 place;
out vec4 pixel;
vec2 random2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
void main() {
  vec2 middle = at.xy / at.z * .5 + .5, wide = 1.6 / vec2(textureSize(skin, 0));
  float shade = .3 * texture(skin, middle).r;
  for (int i = 0; i < 4; i++) shade += .175 * texture(skin, middle + wide * vec2[4](vec2(1., .4), vec2(-.4, 1.), vec2(-1., -.4), vec2(.4, -1.))[i]).r;
  shade = smoothstep(.06, .8, shade);
  vec2 net = place / 3.1, whole = floor(net);
  float light = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 cell = whole + vec2(i & 1, i >> 1) - step(fract(net), vec2(.5)), seed = random2(cell);
    light = max(light, smoothstep(.34, .12, length(net - cell - .25 - .5 * seed)) * step(.5, fract(seed.x * 7.)) * (.4 + .6 * seed.y));
  }
  shade *= 1. - .5 * light;
  pixel = vec4(mix(vec3(1.), said[9].rgb, shade), 1.);
}
";

/// For enhance_ground.rs, in this order: `strew` lays needles and leaves on ground that grows something, `churn` makes mud of it where many have driven, then vehicles press it; `rainOn` wets what has come of it, and `shineOn` and
/// `mistOver` come when the light has fallen on it.
pub const PIXEL: &str = "
uniform sampler2D grown; // the shade of trees, how much lies under them, the light out of windows, how many have driven there
uniform vec4 green[6]; // the way into it, and whether there is any; then `Land::said`

/// How much litter stays on a kind of ground, how far it turns to mud, how well water stands on it, and how much it is a meadow: `likes` in enhance_ground.rs
vec4 likesOf(float whose) { return whose < 0. ? vec4(0.) : texelFetch(classes, ivec2(6, int(whose)), 0); }

vec4 grownAt(vec2 place) {
  if (green[2].w == 0.) return vec4(0.);
  vec3 o = vec3(place, 1.);
  return texture(grown, .5 + .5 * vec2(dot(o, green[0].xyz), dot(o, green[1].xyz)) / dot(o, green[2].xyz));
}

void strew(inout Soil soil, float whose, float much) {
  if (whose < 0. || green[3].x < 0.) return;
  much = smoothstep(.1, .8, much + .5 * ragged + .3 * (.5 - soil.height)) * green[3].y * likesOf(whose).x * (1. - soil.snow);
  if (much < .01) return;
  const float SCALE = 1. / EXTENT;
  vec2 turned = vec2(.8 * world.x - .6 * world.y, .6 * world.x + .8 * world.y) * SCALE;
  vec4 look; vec2 slope;
  lay(vec3(turned, green[3].x), vec2(.8 * right.x - .6 * right.y, .6 * right.x + .8 * right.y) * SCALE, vec2(.8 * down.x - .6 * down.y, .6 * down.x + .8 * down.y) * SCALE, look, slope);
  // As bright as the ground that it lies on, or a little darker, and as brown as needles are
  float bright = dot(soil.colour, vec3(.3, .59, .11)), tone = look.y * 2. - 1.;
  vec3 floor2 = mix(bright, .3, .25) * vec3(1.11, .95, .68);
  floor2 *= max(.3, .92 + .55 * (look.x * 2. - 1.) + .16 * (look.w * 2. - 1.));
  floor2 *= mix(vec3(1.), tone > 0. ? vec3(1.34, 1.1, .8) : vec3(.84, .9, .98), min(abs(tone) * 1.3, 1.));
  // Where it is thin blades stand between the leaves.
  float there = .94 * smoothstep(.0, .5, much * 1.35 - .6 * (1. - look.z));
  soil.colour = mix(soil.colour, floor2, there);
  soil.lean = mix(soil.lean, vec3(-.55 * vec2(.8 * slope.x + .6 * slope.y, .8 * slope.y - .6 * slope.x), 0.), there);
  soil.height = mix(soil.height, look.z, there);
}

void churn(inout Soil soil, float whose, float many) {
  float gives = likesOf(whose).y * (1. - soil.snow);
  float much = smoothstep(.3, .78, many + .45 * ragged + .3 * (.5 - soil.height) - .25 * (1. - green[3].z) * (1. - gives)) * min(gives * 1.5, 1.) * min(1.2 * green[3].y, 1.);
  if (much < .01 || green[5].w < 0.) return;
  vec4 look; vec2 slope;
  lay(vec3(world.yx * .0135, green[5].w), right.yx * .0135, down.yx * .0135, look, slope);
  float bright = mix(dot(soil.colour, vec3(.3, .59, .11)), .27, .6) * mix(1., .86, green[3].z);
  vec3 mud = bright * vec3(1.2, .96, .68) * max(.4, 1. + .3 * (look.x * 2. - 1.) + .3 * (look.w * 2. - 1.) + .2 * ragged);
  soil.colour = mix(soil.colour, mud, much);
  soil.lean = mix(soil.lean, vec3(-.8 * slope.yx, 0.), much);
  soil.height = mix(soil.height, .45 * look.z, much);
}

/// A few flowers in a meadow, in patches of one kind each, where nobody has driven and no tree stands
void bloom(inout Soil soil, vec4 likes, vec4 over, float pressed2) {
  float point = length(right.xy), many = smoothstep(.56, .72, .55 * wideNear.w + .45 * wideFar.w) * step(.9, likes.w) * (1. - soil.snow) * smoothstep(.55, .3, point);
  many *= (1. - min(4. * over.a, 1.)) * (1. - pressed2) * (1. - min(2. * over.g, 1.));
  if (many < .01) return;
  vec2 net = world.xy / 2.4, whole = floor(net), seed = anywhere(whole), chance = anywhere(whole + 917.);
  if (chance.x > .17 * many * green[3].y) return;
  float kind = fract(wideFar.w * 5. + .3 * chance.y);
  vec3 petals = kind < .45 ? vec3(.80, .79, .72) : kind < .8 ? vec3(.78, .64, .20) : vec3(.52, .42, .66);
  soil.colour = mix(soil.colour, petals, .9 * smoothstep(.45, .22, 2.4 * length(net - whole - .25 - .5 * seed)));
}

/// Rain falls on it: what drinks gets dark, if it is not so from the water beside it (enhance_shore.rs), and what does not shines. Comes back with how much water stands here, 1 where one no longer sees the ground's own grain.
float rainOn(inout Soil soil, vec4 likes, float bed, float many) {
  float wet = green[3].z * (1. - soil.snow);
  float low = .55 * (1. - wideNear.y) + .45 * (1. - wideFar.x) + .2 * (.5 - soil.height) + .16 * ragged + .3 * bed + .12 * min(many, 1.);
  float from = 1.06 - .42 * likes.z * wet, pool = smoothstep(from, from + .1, low) * smoothstep(.955, .99, up.z) * step(.02, wet);
  // Blades stand out of it.
  pool *= 1. - .8 * likes.w * smoothstep(.35, .7, soil.height);
  // Not as dark as wet earth is: dark tanks have to stand out on it (tools/draw/outline.ts).
  soil.colour *= mix(vec3(1.), mix(vec3(.90, .91, .93), vec3(.77, .77, .78), likes.y), wet * green[4].w * (1. - worldAndWet.w)) * (1. - .2 * wet * smoothstep(from - .12, from, low));
  soil.colour = mix(soil.colour, soil.colour * .6 + vec3(.02, .018, .014), pool);
  soil.lean *= 1. - .93 * pool;
  return pool;
}

/// Rings of drops, which come and go: how the water leans there
vec2 ringsAt(vec2 at, float seconds) {
  vec2 lean = vec2(0.);
  for (int i = 0; i < 2; i++) {
    vec2 net = at / 3.4 + float(i) * .37, whole = floor(net);
    float beat = seconds * 1.1 + fract(sin(dot(whole, vec2(12.9898, 78.233))) * 43758.5453);
    vec2 way = net - whole - .3 - .4 * anywhere(whole + 31. * floor(beat));
    float far = length(way), old = fract(beat);
    lean += way / max(far, .01) * (1. - old) * smoothstep(.07, .0, abs(far - .3 * old)) * 1.2;
  }
  return lean;
}

/// What of the sky and of the sun comes back from it
void shineOn(inout vec3 c, Soil soil, vec4 likes, float pool) {
  float wet = green[3].z * (1. - soil.snow), dew = green[4].z * likes.w * (1. - soil.snow);
  if (wet + dew < .01) return;
  vec3 sight = normalize(winter[1].xyz - world), n = normalize(up + soil.lean);
  if (pool > 0.) {
    float near2 = length(right.xy);
    if (green[3].w > 0. && near2 < .5) n = normalize(n + vec3(green[3].w * smoothstep(.5, .2, near2) * ringsAt(world.xy, winter[0].z), 0.));
    float grazes = pow(1. - max(dot(n, sight), 0.), 4.);
    c = mix(c, green[5].rgb * (.8 + .5 * wideNear.z + .9 * (n.y - up.y)), pool * min(.36 + .9 * grazes, .75));
  }
#ifdef FINE
  float turned = max(dot(n, normalize(sight + sun.xyz)), 0.);
  vec3 hue = suns[2].rgb * step(.001, sun.z);
  c += max(1. - c, 0.) * hue * (pool * .7 * pow(turned, 180.) + (1. - pool) * (wet * (.05 + .09 * likes.y) * pow(turned, 26.) + dew * .13 * pow(turned, 7.) * (.35 + soil.height)));
#endif
}

/// Mist lies over what is low, in banks that drift, and never so thick that one looks for somebody in it.
void mistOver(inout vec3 c, Soil soil, vec3 level) {
  if (green[4].x == 0.) return;
  float low = smoothstep(green[4].y + 16., green[4].y + 1., world.z), seconds = winter[0].z;
  if (low == 0.) return;
  float banks = .7 * texture(wide, world.xy * vec2(.0006, .0011) + vec2(.0008, .0003) * seconds).y + .3 * texture(wide, world.yx * vec2(.0023, .0014) - vec2(.0006, .0015) * seconds).z;
  c = mix(c, level * vec3(.80, .83, .85), .36 * green[4].x * low * smoothstep(.34, .86, banks) * (1. - .6 * soil.snow));
}
";

pub fn pixel() -> String {
    PIXEL.replace("EXTENT", &format!("{:.1}", Kind::Litter.extent()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_shadow_lies_away_from_the_sun_and_is_never_longer_than_that() {
        assert_eq!(thrown([0.0, 0.0, 10.0, 1.0]), [0.0; 2]);
        let [x, y] = thrown([-10.0, 0.0, 10.0, 1.0]);
        assert!((x - 1.0).abs() < 1e-5 && y == 0.0);
        let [x, y] = thrown([30.0, 40.0, 1.0, 1.0]);
        assert!((x.hypot(y) - LONGEST).abs() < 1e-5 && x < 0.0 && y < 0.0);
    }

    #[test]
    fn rain_wets_the_land_and_it_dries_again() {
        let (mut land, mut clock) = (Land::default(), 0.0);
        let mut pass = |land: &mut Land, seconds: u32, falls: f32| {
            for _ in 0..10 * seconds {
                clock += 100.0;
                land.go_on(clock, falls, Hour::Noon);
            }
            land.wet
        };
        // It rained before the map began; snow is no rain.
        assert_eq!(pass(&mut land, 1, 25.0), 1.0);
        assert!((0.4..0.6).contains(&pass(&mut land, 120, 4.0)));
        assert_eq!(pass(&mut land, 200, 0.0), 0.0);
        // Later it comes slowly.
        assert!((0.1..0.3).contains(&pass(&mut land, 10, 25.0)));
    }
}
