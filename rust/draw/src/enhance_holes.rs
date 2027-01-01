//! "Upscaled", pictures from step 2 on: what a blast leaves in the ground. In the original it is a dark picture laid upon it (BaseHeightMapRenderObjClass::addScorch, at most 500); here, where snow lies, a hole that it has melted down
//! to the black earth, with a rim that it has thrown up and rays of soot and of snow; and in sand and bare earth a hollow with a rim, on which the original's dark picture lies.
//!
//! For each picture those in sight are drawn into one of their own, as enhance_tracks.rs does it with the tracks: how high the ground lies there, how much of it is melted, how much soot lies on it. The pixel of the ground reads it.

use std::collections::VecDeque;

use crate::enhance_light::Sheet;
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
}
impl Plain for Hole {}

#[derive(Default)]
pub struct Holes {
    /// The newest last
    all: VecDeque<Hole>,
    program: Option<(u32, i32)>,
    array: u32,
    list: u32,
    sheet: Option<Sheet>,
    drawn: Option<[[f32; 4]; 3]>,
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

    /// Before anything of a picture is drawn into the world. `way` leads from a place of the map into it, as for the tracks. The texture, or 0 if there is no hole. Whoever has bound a framebuffer binds it again.
    pub fn draw(&mut self, way: [[f32; 4]; 3], [width, height]: [i32; 2]) -> u32 {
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
        if !is_new && self.drawn == Some(way) {
            return sheet.texture;
        }
        self.drawn = Some(way);
        if self.array == 0 {
            self.array = gl::create_vertex_array();
            self.list = gl::create_buffer();
            gl::bind_vertex_array(self.array);
            gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
            gl::enable_vertex_attrib_array(0);
            gl::vertex_attrib_pointer(0, 4, gl::FLOAT, 0, size_of::<Hole>() as u32, 0);
            gl::vertex_attrib_divisor(0, 1);
        }
        let list: Vec<Hole> = self.all.iter().copied().collect();
        gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
        gl::viewport(0, 0, size[0], size[1]);
        gl::color_mask(gl::COLOUR | gl::ALPHA);
        gl::clear_color(0.0, 0.0, 0.0, 0.0);
        gl::clear(gl::COLOR_BUFFER_BIT);
        gl::disable(gl::DEPTH_TEST);
        gl::disable(gl::CULL_FACE);
        gl::enable(gl::BLEND);
        gl::blend_func(gl::ONE, gl::ONE_MINUS_SRC_ALPHA);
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
layout(location=0) in vec4 hole; // Hole
uniform vec4 way[3];
out vec2 at; // 1 is how far the original's picture reaches
flat out float chance;
flat out float size;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = (vec2(corner & 1, corner >> 1) * 2. - 1.) * 1.7;
  size = hole.w;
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
out vec4 pixel; // how high, .5 is level; melted; soot; all of it multiplied by the last one, how much the hole counts here
float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 whole = floor(p), part = p - whole;
  part *= part * (3. - 2. * part);
  return mix(mix(random(whole), random(whole + vec2(1., 0.)), part.x), mix(random(whole + vec2(0., 1.)), random(whole + 1.), part.x), part.y);
}
void main() {
  float far = length(at);
  vec2 way = far > 0. ? at / far : vec2(1., 0.);
  vec2 from = at * size * .35 + chance * 91.;
  float lumps = noise(from) * .6 + noise(from * 2.3) * .4;
  // Rays go out from it, each as long as it likes.
  float rays = noise(way * 3.1 + chance * 37.) * .55 + noise(way * 8.3 + chance * 53.) * .45;
  float r = far / (.52 + .22 * rays + .16 * (lumps - .5));
  float melted = smoothstep(1.02, .74, r);
  float bed = -smoothstep(1.05, .45, r), rim = exp(-pow((r - 1.18) * 4.2, 2.)) * (.45 + .9 * lumps);
  float ray = smoothstep(.52, .8, rays + .25 * (lumps - .5)) * smoothstep(3.1, 1., r);
  float soot = clamp(.95 * smoothstep(1.25, .5, r) + .55 * ray * smoothstep(.9, 1.2, r) + .3 * smoothstep(1.9, 1., r) * lumps, 0., 1.);
  float counts = smoothstep(1.7, 1.25, far) * clamp(max(max(melted, rim * 1.6), max(soot * 1.3, ray)), 0., 1.);
  pixel = vec4(.5 + .5 * clamp(.85 * bed + .55 * rim, -1., 1.), melted, soot, 1.) * counts;
}
";

/// For enhance_ground.rs, before the light falls on a point of the ground
pub const READ: &str = "
uniform sampler2D holes;
uniform vec4 holesWay[3]; // in its last number whether there are any
/// 2.4 is how deep a hole goes, in units
vec4 holeAt(vec2 place) {
  vec3 o = vec3(place, 1.);
  return texture(holes, .5 + .5 * vec2(dot(o, holesWay[0].xyz), dot(o, holesWay[1].xyz)) / dot(o, holesWay[2].xyz));
}
/// `loose`: how much of the ground is sand or earth
void burn(inout Soil soil, float loose) {
  vec4 here = holeAt(world.xy);
  if (here.a < .01) return;
  const float STEP = .7;
  vec4 right2 = holeAt(world.xy + vec2(STEP, 0.)), up2 = holeAt(world.xy + vec2(0., STEP));
  float high = here.r - .5 * here.a;
  soil.lean.xy -= 4.8 / STEP * vec2(right2.r - .5 * right2.a - high, up2.r - .5 * up2.a - high) * max(soil.snow, .8 * loose);
  float was = soil.snow, grain = .55 + .9 * fract(soil.height * 3.) + 1.4 * ragged;
  // Wet earth, and less soot on it than on the snow around
  soil.colour = mix(soil.colour, vec3(.24, .20, .17) * grain, here.g * was);
  // Damp sand from below, and dry one on the rim
  soil.colour *= 1. - loose * (.16 * here.g - .1 * clamp(2. * high, 0., 1.));
  soil.colour *= 1. - here.b * mix(mix(.4, .15, loose), mix(.8, .55, here.g), was);
  soil.snow = was * (1. - .9 * here.g) * (1. - .5 * here.b);
}
";
