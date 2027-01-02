//! "Upscaled", pictures from step 2 on: what a blast leaves in the ground. In the original it is a dark picture laid upon it (BaseHeightMapRenderObjClass::addScorch, at most 500); here, where snow lies, a hole that it has melted down
//! to the earth, with soot around it, no two alike; and in sand and bare earth a shallow hollow, in which the original's dark picture lies. Snow falls into the one and wind fills the other: after some minutes hardly more than a
//! grey dent is left, and where there are many each of them is quieter.
//!
//! For each picture those in sight are drawn into one of their own, as enhance_tracks.rs does it with the tracks: how high the ground lies there, how much of it is melted, how much soot lies on it. The pixel of the ground reads it.

use std::collections::VecDeque;

use crate::enhance_light::Sheet;
use crate::enhance_tracks::left;
use crate::format::Plain;
use crate::gl;
use crate::pose::Vector;

const MOST: usize = 500;
/// Of the texture: between those of enhance_ground.rs, which has 7 to 10 and 14, and that of enhance_snow.rs
pub const UNIT: u32 = 11;

/// `GroundTeller.burn` of src/browser/ground.ts says it.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Hole {
    pub place: Vector,
    /// How far the original's picture reaches
    pub size: f32,
    /// When it came, in milliseconds of the game's clock. Nobody knows it of one that a saved game has: far below 0
    pub time: f32,
}
impl Plain for Hole {}

/// Milliseconds: until when one is new, when half of that is left, and when nothing
const FILLS: [f32; 3] = [15_000.0, 75_000.0, 300_000.0];
/// The same of the bare earth in it. In what has burnt just now no snow lies, however much its form and its soot have lost.
const MELTS: [f32; 3] = [BARE, 240_000.0, 420_000.0];
/// For so many neither snow nor sand comes to rest on what has burnt, nor on what stands there.
pub const BARE: f32 = 150_000.0;
/// It is looked at again after so many.
const EACH: f32 = 1000.0;

#[derive(Default)]
pub struct Holes {
    /// The newest last
    all: VecDeque<Hole>,
    program: Option<(u32, i32)>,
    array: u32,
    list: u32,
    sheet: Option<Sheet>,
    drawn: Option<([[f32; 4]; 3], f32)>,
}

impl Holes {
    pub fn add(&mut self, hole: Hole) {
        if self.all.len() == MOST {
            self.all.pop_front();
        }
        self.all.push_back(hole);
        self.drawn = None;
    }
    pub fn clear(&mut self) {
        self.all.clear();
    }
    /// The program and where it is told the way
    pub fn prepare(&mut self) -> (u32, i32) {
        *self.program.get_or_insert_with(|| {
            let program = gl::program(VERTEX, PIXEL);
            (program, gl::uniform(program, "way"))
        })
    }
    /// The card has the room of their picture again. The holes stay.
    pub fn give_back(&mut self) {
        self.sheet.take().into_iter().for_each(Sheet::free);
    }

    /// For the card: where each is, how large, how new, and how much of the earth in it is bare. The more newer ones lie around it the older it looks.
    fn list(&self, now: f32) -> Vec<[f32; 5]> {
        let near = |a: &Hole, b: &Hole| (a.place[0] - b.place[0]).hypot(a.place[1] - b.place[1]) < 2.0 * (a.size + b.size);
        let of = |(at, hole): (usize, &Hole)| {
            let newer = self.all.range(at + 1..).filter(|other| near(hole, other)).count();
            [hole.place[0], hole.place[1], hole.size, left(now - hole.time, FILLS) / (1.0 + 0.12 * newer as f32), left(now - hole.time, MELTS)]
        };
        self.all.iter().enumerate().map(of).collect()
    }

    /// Before anything of a picture is drawn into the world. `way` leads from a place of the map into it, as for the tracks. The texture, or 0 if there is no hole. Whoever has bound a framebuffer binds it again.
    pub fn draw(&mut self, way: [[f32; 4]; 3], [width, height]: [i32; 2], now: f32) -> u32 {
        if self.all.is_empty() {
            return 0;
        }
        let (program, place) = self.prepare();
        // Half as fine as the picture: nothing in it is as sharp as that.
        let size = [(width + 1) / 2, (height + 1) / 2];
        let is_new = self.sheet.as_ref().is_none_or(|sheet| sheet.size != size);
        if is_new {
            gl::active_texture(gl::TEXTURE0);
            if let Some(old) = self.sheet.replace(Sheet::new(gl::RGBA8, gl::COLOR_ATTACHMENT0, size)) {
                old.free();
            }
        }
        let Some(sheet) = &self.sheet else { return 0 };
        if !is_new && self.drawn.is_some_and(|(was, time)| was == way && (now - time).abs() < EACH) {
            return sheet.texture;
        }
        self.drawn = Some((way, now));
        if self.array == 0 {
            self.array = gl::create_vertex_array();
            self.list = gl::create_buffer();
            gl::bind_vertex_array(self.array);
            gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
            for (place, count, from) in [(0, 4, 0), (1, 1, 16)] {
                gl::enable_vertex_attrib_array(place);
                gl::vertex_attrib_pointer(place, count, gl::FLOAT, 0, size_of::<[f32; 5]>() as u32, from);
                gl::vertex_attrib_divisor(place, 1);
            }
        }
        let list = self.list(now);
        gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
        gl::viewport(0, 0, size[0], size[1]);
        gl::color_mask(gl::COLOUR | gl::ALPHA);
        gl::clear_color(0.0, 0.0, 0.0, 0.0);
        gl::clear(gl::COLOR_BUFFER_BIT);
        gl::disable(gl::DEPTH_TEST);
        gl::disable(gl::CULL_FACE);
        gl::enable(gl::BLEND);
        // What one has melted or blackened stays so below all others: laid over it, the rim of the next one would bring the snow back in the middle of the black.
        gl::blend_func(gl::ONE, gl::ONE_MINUS_SRC_COLOR);
        gl::use_program(program);
        gl::uniform4fv(place, &way);
        gl::bind_vertex_array(self.array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&list[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &list);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, list.len() as u32);
        gl::bind_vertex_array(0);
        gl::color_mask(gl::COLOUR);
        gl::disable(gl::BLEND);
        sheet.texture
    }
}

const VERTEX: &str = "#version 300 es
precision highp float;
layout(location=0) in vec4 hole; // Holes::list
layout(location=1) in float earth;
uniform vec4 way[3];
out vec2 at; // 1 is how far the original's picture reaches
flat out float chance;
flat out float size;
flat out float fresh;
flat out float bare;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = (vec2(corner & 1, corner >> 1) * 2. - 1.) * 1.7;
  size = hole.z;
  fresh = hole.w;
  bare = earth;
  chance = fract(sin(dot(hole.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 o = vec3(hole.xy + at * size, 1.);
  gl_Position = vec4(dot(o, way[0].xyz), dot(o, way[1].xyz), 0., dot(o, way[2].xyz));
}
";

const PIXEL: &str = "#version 300 es
precision highp float;
in vec2 at;
flat in float chance;
flat in float size;
flat in float fresh;
flat in float bare;
out vec4 pixel; // how high its rim is, how much is melted, how much soot there is, and how deep it is
float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 whole = floor(p), part = p - whole;
  part *= part * (3. - 2. * part);
  return mix(mix(random(whole), random(whole + vec2(1., 0.)), part.x), mix(random(whole + vec2(0., 1.)), random(whole + 1.), part.x), part.y);
}
void main() {
  // Long or round, large or small, deep or hardly so
  float turn = chance * 6.2832, slim = fract(chance * 7.31), small = fract(chance * 13.7), deep = .55 + .6 * fract(chance * 23.3);
  vec2 to = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * at * vec2(1., 1. + .5 * slim) * (.95 + .5 * small);
  float far = length(to);
  vec2 way = far > 0. ? to / far : vec2(1., 0.);
  vec2 from = at * size * .35 + chance * 91.;
  float lumps = noise(from) * .6 + noise(from * 2.3) * .4;
  // Rays go out from it, each as long as it likes.
  float rays = noise(way * 2.3 + chance * 37.) * .6 + noise(way * 6.1 + chance * 53.) * .4;
  float r = far / (.44 + .3 * rays + .34 * (lumps - .5));
  // Snow falls into it by and by, here sooner than there.
  // A large fire burns all that the original's picture of it blackens, and leaves more soot than a shell.
  float fire = smoothstep(25., 60., size), burnt = r / mix(1., 2., fire);
  float bed = smoothstep(1.2, .3, r), old = 1.15 * (1. - bare), melted = smoothstep(1.1, .45, burnt) * smoothstep(old - .3, old + .3, .25 + .6 * noise(from * 1.7 + 5.) + .3 * noise(from * 4.1));
  float rim = exp(-pow((r - 1.25) * 2.6, 2.)) * (.3 + .9 * lumps);
  float ray = smoothstep(.5, .85, rays + .3 * (lumps - .5)) * smoothstep(2.8, 1., r);
  float soot = clamp(.8 * smoothstep(1.3, .4, burnt) + .4 * ray * smoothstep(.8, 1.2, r) + .3 * smoothstep(2., .9, burnt) * lumps, 0., 1.) * mix(.2, 1., mix(fresh, bare, fire)) * mix(.7, 1., fire);
  float counts = smoothstep(1.7, 1.1, length(at)) * clamp(max(max(bed, melted), max(rim * 1.3, max(soot * 1.3, ray))), 0., 1.), form = deep * mix(.3, 1., fresh);
  pixel = clamp(vec4(.25 * rim * form, melted, soot, .8 * bed * form), 0., 1.) * counts;
}
";

/// For enhance_ground.rs, before the light falls on a point of the ground
pub const READ: &str = "
uniform sampler2D holes;
uniform vec4 holesWay[3]; // in its last number whether there are any, and 2 where the original's pictures of them are only a veil (SOOT in d3d8play.ts)
vec4 holeAt(vec2 place) {
  vec3 o = vec3(place, 1.);
  return texture(holes, .5 + .5 * vec2(dot(o, holesWay[0].xyz), dot(o, holesWay[1].xyz)) / dot(o, holesWay[2].xyz));
}
/// Where one is dug into the rim of another that is gone.
float highAt(vec4 here) { return .5 * (here.r * (1. - here.g) - here.a); }
/// `loose`: how much of the ground is sand or earth
void burn(inout Soil soil, float loose) {
  vec4 here = holeAt(world.xy);
  if (max(max(here.r, here.g), max(here.b, here.a)) < .01) return;
  const float STEP = .9;
  vec2 lean = -3.6 / STEP * vec2(highAt(holeAt(world.xy + vec2(STEP, 0.))) - highAt(here), highAt(holeAt(world.xy + vec2(0., STEP))) - highAt(here)) * max(soil.snow, .5 * loose);
  // The side that looks to the sun has no light of its own: from where one plays it would be a ring of gold around each.
  soil.lean.xy += lean * (dot(lean, sun.xy) > 0. ? mix(.2, .6, soil.snow) : 1.);
  float was = soil.snow, grain = .7 + .6 * fract(soil.height * 3.) + .9 * ragged;
  // Wet earth, and less soot on it than on the snow around
  soil.colour = mix(soil.colour, vec3(.37, .34, .315) * grain, .85 * here.g * was);
  soil.colour *= 1. - here.b * mix(holesWay[2].w > 1. ? .6 : .17 * loose, mix(.71, .43, here.g), was);
  soil.snow = was * (1. - .85 * here.g) * (1. - .4 * here.b);
}
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_hole_grows_old_and_sooner_where_there_are_many() {
        let mut holes = Holes::default();
        let hole = |x: f32, time: f32| Hole { place: [x, 0.0, 0.0], size: 10.0, time };
        [hole(0.0, 0.0), hole(500.0, -1e9), hole(1000.0, 0.0), hole(1010.0, 0.0), hole(1020.0, 0.0)].into_iter().for_each(|hole| holes.add(hole));
        let fresh = |now: f32| holes.list(now).iter().map(|row| row[3]).collect::<Vec<_>>();
        let new = fresh(1000.0);
        assert_eq!(new[..2], [1.0, 0.0]);
        assert!(new[2] < new[3] && new[3] < new[4] && new[4] == 1.0);
        assert_eq!(fresh(FILLS[1])[0], 0.5);
        assert!(fresh(FILLS[2]).iter().all(|&fresh| fresh == 0.0));
        // But no snow lies in any of them for two and a half minutes, however many newer ones there are.
        assert!(holes.list(0.99 * BARE).iter().enumerate().all(|(at, row)| row[4] == (at != 1) as u32 as f32));
    }
}
