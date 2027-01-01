//! "Upscaled", pictures from step 2 on: green land. Trees throw the shade of their own branches, with the light that falls through, and under them lie needles and leaves in place of the meadow.
//!
//! Both are drawn before the picture into one of their own, as the tracks are (enhance_tracks.rs): each tree lies there flat along the light, and a round place where its leaves come down. The pixel of the ground reads what lies under
//! the trees, and the shade is laid over ground and roads in the place of the original's dark spots, each cell of the map once, however many trees stand there.

use paint::ground::Kind;

use crate::enhance_ground::Own;
use crate::enhance_light::Sheet;
use crate::gl;
use crate::ground::{Ground, Turn};
use crate::scene::View;
use crate::trees::{Seen, Trees};

/// Behind all that the ground reads else
pub const UNIT: u32 = 16;
/// A shadow is so many times as long as its tree is high at most.
const LONGEST: f32 = 1.3;
/// What is lower than that is a bush or grass, and throws nothing.
pub const LOWEST: f32 = 14.0;

/// How much of all this there is in each of the three ways of enhance_ground.rs. Which of them players get: 1, 2 or 3
const MUCH: [f32; 3] = [0.55, 0.85, 1.0];
const USUAL: usize = 2;
/// For the shader, the last row of `green`. `asked` is `Enhance::lively`.
pub fn said(own: &Own, asked: u32) -> [f32; 4] {
    [own.layer(Kind::Litter).map_or(-1.0, |layer| layer as f32), MUCH[if asked == 0 { USUAL } else { asked as usize } - 1], 0.0, 0.0]
}

#[derive(Default)]
pub struct Green {
    sheet: Option<Sheet>,
    /// The camera, the light and the trees with which it was drawn
    drawn: Option<([[f32; 4]; 4], [f32; 2], u32)>,
    /// How the sheet is found from a place of the map: `enhance_tracks::flattened`
    way: [[f32; 4]; 3],
    /// How far a shadow reaches for each unit of height
    thrown: [f32; 2],
    seen: Seen,
    programs: Option<Programs>,
    cells: Vec<[u16; 2]>,
    marked: Vec<u64>,
    list: u32,
    array: u32,
}

struct Programs {
    shade: Program,
    litter: Program,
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
    /// Before anything of a picture is drawn into the world: what the trees in sight throw. 0 if there are none. Whoever has bound a framebuffer binds it again.
    pub fn draw(&mut self, trees: &mut Trees, ground: &Ground, view: &View, way: [[f32; 4]; 3], sun: [f32; 4]) -> u32 {
        let thrown = thrown(sun);
        if trees.skin == 0 || !trees.has_wood() {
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
        let now = Some((view.camera, thrown, trees.changes));
        if !is_new && self.drawn == now {
            return sheet.texture;
        }
        (self.drawn, self.way, self.thrown) = (now, way, thrown);
        trees.look_around(&view.camera, &mut self.seen);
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
        let said = [way[0], way[1], way[2], [thrown[0], thrown[1], 0.0, 0.0]];
        gl::use_program(programs.shade.number);
        gl::uniform4fv(programs.shade.said, &said);
        gl::active_texture(gl::TEXTURE0);
        gl::bind_texture(gl::TEXTURE_2D, trees.skin);
        trees.draw_wood(&self.seen);
        gl::use_program(programs.litter.number);
        for (kind, wide) in trees.wood() {
            gl::uniform4fv(programs.litter.said, &[way[0], way[1], way[2], [wide, 0.0, 0.0, 0.0]]);
            trees.draw_feet(&self.seen, kind, 6);
        }
        gl::color_mask(gl::COLOUR);
        gl::disable(gl::BLEND);
        let texture = sheet.texture;
        self.mark(trees, ground);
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
        let (Some(sheet), Some(programs), true) = (&self.sheet, &self.programs, self.drawn.is_some()) else { return false };
        if self.cells.is_empty() {
            return true;
        }
        let head = &ground.head;
        let [r, g, b] = shade;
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
    Programs { shade: program(SHADE, SHADE_PIXEL), litter: program(LITTER, LITTER_PIXEL), lay: program(&format!("invariant gl_Position;\n{LAY}"), LAY_PIXEL) }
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

/// For enhance_ground.rs. `strew` lays needles and leaves on ground that grows something, before vehicles press it.
pub const PIXEL: &str = "
uniform sampler2D grown; // the shade of trees, how much lies under them
uniform vec4 green[4]; // the way into it, and whether there is any; the layer of litter, how much of all this is wanted

vec4 grownAt(vec2 place) {
  if (green[2].w == 0.) return vec4(0.);
  vec3 o = vec3(place, 1.);
  return texture(grown, .5 + .5 * vec2(dot(o, green[0].xyz), dot(o, green[1].xyz)) / dot(o, green[2].xyz));
}

void strew(inout Soil soil, float whose, float much) {
  if (whose < 0. || green[3].x < 0.) return;
  much = smoothstep(.16, .62, much + .3 * ragged + .25 * (.5 - soil.height)) * green[3].y * texelFetch(classes, ivec2(6, int(whose)), 0).x * (1. - soil.snow);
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
  float there = .94 * smoothstep(.0, .4, much * 1.3 - .5 * (1. - look.z));
  soil.colour = mix(soil.colour, floor2, there);
  soil.lean = mix(soil.lean, vec3(-.55 * vec2(.8 * slope.x + .6 * slope.y, .8 * slope.y - .6 * slope.x), 0.), there);
  soil.height = mix(soil.height, look.z, there);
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
}
