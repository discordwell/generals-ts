//! What burns, smokes, sparks and shines: pictures around points, and bands along lines of points, thousands of them in one call.
//!
//! Whoever has the effects hands over a row for each point (`Puff`, `Joint`) and frame of the logic. For each picture of the screen all that is in sight is put where it is on its way, sorted from the back to the
//! front, and goes to the card as quads. One call can draw all of them: their pictures are layers of one texture, and what shines (ONE, ONE) and what covers (SRC_ALPHA, ONE_MINUS_SRC_ALPHA) become the same way of
//! blending once a colour comes multiplied by its opacity, and with an opacity of 0 if it only shines.

use std::collections::BTreeMap;

use crate::band::{Bands, Point, Strip};
use crate::enhance_effects::{self, Blaze, LUMP, Puffs};
use crate::enhance_light::{FAR_AT, Light};
use crate::enhance_powder::Powder;
use crate::format::{Plain, rows};
use crate::gl;
use crate::ground::Ground;
use crate::particle::{Particle, Particles};
use crate::pose::{Vector, add, cross, dot};
use crate::scene::{Item, View, cover};
use crate::shader::{self, GLOWS, OWN, Program, Traits};
use crate::store::Skin;

/// "burn", and the number of this format.
pub const MAGIC: u32 = 0x6275_7202;

/// The rows follow it: first the pictures that are new, then the puffs, the joints, the snow, the particles that are born (`Particle`), and numbers of those that are gone before their time.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct EffectsHead {
    pub magic: u32,
    /// Of the logic
    pub frame: u32,
    pub puffs: u32,
    pub joints: u32,
    pub pictures: u32,
    /// 0 or 1
    pub snows: u32,
    pub born: u32,
    pub gone: u32,
    /// So many frames of the logic have moved the particles since the block before.
    pub steps: u32,
    /// A box around all that is in sight. No trail goes through points beside it: they are left out, as in the original.
    pub middle: Vector,
    pub extent: Vector,
    pub spare: u32,
}
impl Plain for EffectsHead {}

/// A picture for `Puff::picture`, taken from a flat skin, which may go afterwards.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Picture {
    /// From 1 on, close together
    pub number: u32,
    pub skin: u32,
    /// Both sides, the width in the lower half
    pub size: u32,
    pub levels: u32,
}
impl Plain for Picture {}

/// A picture that turns to the camera or lies on the ground: a particle.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Puff {
    pub place: Vector,
    pub size: f32,
    /// How far it has gone since the frame before, and how much it has grown
    pub step: Vector,
    pub growth: f32,
    /// Red, green, blue and opacity
    pub colour: [u8; 4],
    /// 256 for each step of the original, which has 256 of them in a circle for what turns to the camera and 255 for what lies on the ground (`PointGroupClass::Update_Arrays`)
    pub turn: u16,
    /// So much of it since the frame before
    pub turned: i16,
    /// Its number, 0 is plain white
    pub picture: u16,
    /// How it is blended: `ADD` and those behind it, the numbers of ParticleShaderType
    pub way: u8,
    /// `FLAT`, `DEEP`
    pub marks: u8,
    /// Of `HEAT`: how far away it takes what it shows, as a part of its size, another number in each frame of the logic. Of the others the particle's number, or 0: by it one is told from the other.
    pub tremble: f32,
    /// The colour in the frame before
    pub was: [u8; 4],
}
impl Plain for Puff {}

/// A point of a band that turns its broad side to the camera: a laser, a stream, the trail of a rocket. Those of a band follow each other.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Joint {
    pub place: Vector,
    pub width: f32,
    pub step: Vector,
    /// Which place of the picture is here
    pub along: f32,
    pub colour: [u8; 4],
    /// How far the picture has moved along the band since the frame before
    pub flow: f32,
    pub picture: u16,
    pub way: u8,
    /// `BEGINS`, `BOX`
    pub marks: u8,
    /// The colour in the frame before, and how much broader it has become since
    pub was: [u8; 4],
    pub growth: f32,
}
impl Plain for Joint {}

/// Snow falls through a box around the camera, in numbers of `SnowManager`. Where each flake is follows from them, so there are no rows of flakes.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Snow {
    /// Seconds, and so many since the frame before
    pub time: f32,
    pub passed: f32,
    pub velocity: f32,
    pub side: f32,
    /// From flake to flake
    pub spacing: f32,
    /// How far they sway, and how fast in both ways
    pub amplitude: f32,
    pub waves: [f32; 2],
    /// As Direct3D 8 has it for a point sprite, or 0: then `quad_size` counts. And its least and largest size in points
    pub point_size: f32,
    pub least: f32,
    pub most: f32,
    pub quad_size: f32,
    pub picture: f32,
    pub spare: [f32; 3],
}
impl Plain for Snow {}

pub const ADD: u8 = 1;
pub const ALPHA: u8 = 2;
/// All or nothing in each point. It is drawn first, and what is behind it is hidden.
pub const ALPHA_TEST: u8 = 3;
pub const MULTIPLY: u8 = 4;
/// Hot air: what is behind it trembles. It has no picture.
pub const HEAT: u8 = 5;

/// It lies on the ground, and is twice as large as its size then.
pub const FLAT: u8 = 1;
/// Is drawn several times, each time a little nearer to the camera: smoke seems to have a volume.
pub const DEEP: u8 = 2;
/// Of a `Particle`: it is a point of a band.
pub const BAND: u8 = 4;
/// A sign for the player, as the glint of a mine close above the ground. It is as bright there as anywhere, and not softened as smoke is where it comes out of the ground.
pub const SIGN: u8 = 8;
/// Its colour says something, such as whose beacon smokes there or that it is poison: no dust or snow of the ground colours it.
pub const MEANT: u8 = 16;
/// The first point of a band
pub const BEGINS: u8 = 1;
/// The whole band is a box of this width and no band: a rope, or what a bullet draws behind it. (`Line3DClass`)
pub const BOX: u8 = 2;

/// `OPTIMUM_VOLUME_PARTICLE_DEPTH`
const DEPTH: usize = 6;
/// What flies up from sand where somebody starts is so large, beside a clod of earth.
const GRAINS: f32 = 0.45;
/// Each run costs some calls.
const MOST_RUNS: usize = 32;
/// Steps of a whole circle
const TURNS: usize = 1024;
/// Of a `Puff` that lies on the ground, 255 steps of the original
const FLAT_CIRCLE: f32 = 255.0 * 256.0;

/// What the card gets: a quad between two edges.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
struct Quad {
    /// The middles of both edges
    from: Vector,
    to: Vector,
    /// From there to their right corner
    from_half: Vector,
    to_half: Vector,
    /// Which place of the picture is at each edge. For hot air how far away it takes what one sees, in points.
    along: [f32; 2],
    colours: [[u8; 4]; 2],
    /// The layer of its picture, then from bit 16 on what `levels_of` says of it, between which there are `COVERS` and `LIES`
    look: u32,
}
const COVERS: u32 = 1 << 24;
/// It lies on the ground, or is a `SIGN`: it does not fade where it comes near to something.
const LIES: u32 = 1 << 25;
/// It burns: what adds light and is neither a `SIGN` nor a beam. By night that is orange. Between this bit and `LIES`: what enhance_effects.rs says.
const BURNS: u32 = 1 << 31;

/// Pictures of the game in one texture, small ones in the levels where they have their own size.
struct Pictures {
    texture: u32,
    /// Room for so many
    layers: u32,
    /// Of each one its levels, as in `Quad::look`
    levels: Vec<u32>,
    /// The program that copies them, and where it is told of level and size
    copying: Option<(u32, i32)>,
}
/// Larger ones lose their first level.
const SIZE: u32 = 256;
const LEVELS: u32 = 9;

impl Pictures {
    fn prepare(&mut self) -> (u32, i32) {
        *self.copying.get_or_insert_with(|| {
            let program = gl::program(COPY_VERTEX, COPY_PIXEL);
            (program, gl::uniform(program, "spot"))
        })
    }

    fn grow(&mut self, layers: u32) {
        let old = std::mem::replace(&mut self.texture, gl::create_texture());
        gl::active_texture(gl::TEXTURE0 + shader::SKIN);
        gl::bind_texture(gl::TEXTURE_2D_ARRAY, self.texture);
        gl::tex_storage_3d(gl::TEXTURE_2D_ARRAY, LEVELS, gl::RGBA8, SIZE, SIZE, layers);
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, gl::LINEAR_MIPMAP_NEAREST),
            (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
            (gl::TEXTURE_WRAP_S, gl::REPEAT),
            (gl::TEXTURE_WRAP_T, gl::REPEAT),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D_ARRAY, name, value);
        }
        for layer in 0..self.layers {
            for level in 0..LEVELS {
                gl::target_layer(old, level, layer);
                gl::copy_tex_sub_image_3d(gl::TEXTURE_2D_ARRAY, level, 0, 0, layer, 0, 0, SIZE >> level, SIZE >> level);
            }
        }
        if self.layers == 0 {
            gl::target_layer(self.texture, LEVELS - 1, 0);
            gl::clear_color(1.0, 1.0, 1.0, 1.0);
            gl::clear(gl::COLOR_BUFFER_BIT);
            self.levels.push((LEVELS - 1) * 0x11);
        }
        gl::delete_texture(old);
        self.layers = layers;
    }

    /// `texture` is a flat one that somebody else has on the card.
    fn add(&mut self, number: u32, texture: u32, width: u32, height: u32, levels: u32) {
        gl::begin_target();
        if number >= self.layers {
            self.grow((number + 1).next_multiple_of(32));
        }
        let (skipped, look) = levels_of(width, height, levels);
        let (first, last) = (look & 15, look >> 4 & 15);
        let (program, spot) = self.prepare();
        gl::use_program(program);
        gl::bind_vertex_array(0);
        gl::active_texture(gl::TEXTURE0);
        gl::bind_texture(gl::TEXTURE_2D, texture);
        for level in first..=last {
            gl::target_layer(self.texture, level, number);
            gl::viewport(0, 0, (SIZE >> level) as i32, (SIZE >> level) as i32);
            gl::uniform4f(spot, (SIZE >> level) as f32, (level - first + skipped) as f32, 0.0, 0.0);
            gl::draw_arrays(gl::TRIANGLES, 0, 3);
        }
        gl::end_target();
        if self.levels.len() <= number as usize {
            self.levels.resize(number as usize + 1, (LEVELS - 1) * 0x11);
        }
        self.levels[number as usize] = look;
    }
}

/// How many levels of a picture are left out, and then its first and its last one as in `Quad::look`, from bit 10 on how often it was doubled to be square, and in bit 13 whether upwards.
fn levels_of(width: u32, height: u32, levels: u32) -> (u32, u32) {
    let (side, other) = if width > height { (width, height) } else { (height, width) };
    let skipped = (side / SIZE).checked_ilog2().unwrap_or(0).min(levels - 1);
    let first = (SIZE / side.clamp(1, SIZE)).ilog2();
    let last = (first + levels - 1 - skipped).min(LEVELS - 1);
    let doubled = (side / other.max(1)).checked_ilog2().unwrap_or(0).min(7);
    (skipped, first | last << 4 | doubled << 10 | ((width > height) as u32) << 13)
}

const COPY_VERTEX: &str = "#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }";
/// Point by point, but for a picture that is not square: that is stretched. It reads from texture unit 0.
const COPY_PIXEL: &str = "#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D source;
uniform vec4 spot; // size of the target, level of the source
out vec4 pixel;
void main() {
  int level = int(spot.y);
  ivec2 size = textureSize(source, level);
  vec2 from = gl_FragCoord.xy / spot.x * vec2(size) - .5;
  ivec2 a = ivec2(floor(from + .001));
  vec2 part = max(from - vec2(a), 0.);
#define AT(x, y) texelFetch(source, (a + ivec2(x, y) + size) % size, level)
  pixel = mix(mix(AT(0, 0), AT(1, 0), part.x), mix(AT(0, 1), AT(1, 1), part.x), part.y);
}
";

const VERTEX: &str = "
layout(location=0) in vec3 from;
layout(location=1) in vec3 to;
layout(location=2) in vec3 fromHalf;
layout(location=3) in vec3 toHalf;
layout(location=4) in vec2 along;
layout(location=5) in vec4 first;
layout(location=6) in vec4 last;
layout(location=7) in uint look;
out vec2 at;
out vec4 colour;
flat out vec4 which; // layer, first and last level, does it cover
flat out vec2 shift;
flat out vec2 points; // of the picture, each way
flat out float depth;
OWN_HEAD
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  float side = float(corner & 1), end = float(corner >> 1);
  vec3 place = mix(from, to, end) + mix(fromHalf, toHalf, end) * (2. * side - 1.);
  at = vec2(side, HEAT ? end : mix(along.x, along.y, end));
OWN_WIDE
  colour = mix(first, last, end);
  which = vec4(float(look & 65535u), float((look >> 16) & 15u), float((look >> 20) & 15u), float((look >> 24) & 1u));
  shift = along;
  float doubled = exp2(float((look >> 26) & 7u));
  points = 256. / (((look >> 29) & 1u) != 0u ? vec2(1., doubled) : vec2(doubled, 1.));
  float half_ = length(fromHalf);
  // What lies flat has 0, and a sign that shines less than that.
  depth = ((look >> 25) & 1u) != 0u ? (which.w == 0. && (from.z != to.z || fromHalf.z != 0.) ? -1. : 0.) : clamp(.6 * half_, .5, 8. + (LONG ? mix(.25, .1, smoothstep(30., 60., half_)) : 0.) * half_);
#ifdef GLOWS
  // Poison and what shines lie on the ground at its own height, and each wave of it would cut stripes out of them.
  if (((look >> 25) & 1u) != 0u) place += 1.5 * normalize(eye.xyz - place);
  // Dust lies on the ground with its middle. It stands before that by most of the way on which it gets softer: so there is as much of it as with the hard edge of the original, and one sees from afar that somebody comes.
  // And so do clouds as large as a house or an avalanche, which would else be thin all over. Those between do not: they are the smoke of a battle, and whoever stands before them is to be seen.
  if (which.w > 0. && !TEST) place += normalize(eye.xyz - place) * .8 * depth * (1. - smoothstep(20., 40., half_) * (1. - smoothstep(50., 80., half_)));
#endif
  gl_Position = seen(place);
OWN_LINES
}
";
const PIXEL: &str = "
in vec2 at;
in vec4 colour;
flat in vec4 which;
flat in vec2 shift;
flat in vec2 points;
flat in float depth;
uniform sampler2DArray skin;
PIXELS
FAR_AWAY
float hollow = 0.; // So much earlier it ends before a wall here, as a part of `depth`
OWN_HEAD
void main() {
  // Magnified or not, it is seen in its own levels.
  vec2 across = dFdx(at * points), down = dFdy(at * points);
  float level = .5 * log2(max(max(dot(across, across), dot(down, down)), 1e-6));
  vec4 theirs = textureLod(skin, vec3(at, which.x), clamp(level, which.y, which.z)), c = theirs * colour;
OWN_LINES
  if (TEST && c.a * 255. < 96.) discard;
  pixel = vec4(c.rgb * mix(1., c.a, which.w), c.a * which.w);
OWN_END
#ifdef GLOWS
  // Smoke and fire have no edge where they come out of the ground or a wall, and a large cloud does not end there in a straight line. By day fire is as bright down there as higher up.
  if (depth > 0. && !TEST) {
    float near = clamp(((farAt(gl_FragCoord.xy) - 1. / gl_FragCoord.w) / depth - hollow) / (1. - hollow), 0., 1.);
    pixel *= LONG ? near * near * (3. - 2. * near) : near;
  }
  // On snow there is no room for more light: a sign takes away some of what is behind it, so that one sees its colour there too.
  if (depth < 0. && !TEST) pixel.a = max(pixel.a, .45 * max(pixel.r, max(pixel.g, pixel.b)));
  shed = vec4(pixel.rgb * (1. - which.w), TEST ? 1. : pixel.a);
#endif
}
";
/// Its middle shows what lies beside it, its edge nothing. `W3DSmudgeManager::render`
const HEAT_PIXEL: &str = "
in vec2 at;
in vec4 colour;
flat in vec4 which;
flat in vec2 shift;
uniform highp sampler2D detail;
out vec4 pixel;
void main() {
  vec2 from = abs(2. * at - 1.);
  float middle = 1. - max(from.x, from.y);
  pixel = vec4(texture(detail, (gl_FragCoord.xy + middle * shift) / vec2(textureSize(detail, 0))).rgb * colour.rgb, colour.a * middle);
}
";

/// Flakes of a block of the snow, one way and the other
const FLAKES: u32 = 32;
/// `W3DSnowManager::Set_Center` and `Sway`. There are no vertices, only their numbers.
const SNOW_VERTEX: &str = "
layout(location=0) in vec2 block;
uniform vec4 snow[4];
out vec2 at;
out vec4 colour;
flat out vec4 which;
flat out vec2 shift;
flat out vec2 points;
void main() {
  int flake = gl_VertexID / 6, corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID % 6];
  vec2 cell = block + vec2(flake % FLAKES, flake / FLAKES);
  // Where it begins repeats after 64 of them. It is by chance, here as in the original.
  uvec2 one = uvec2(ivec2(cell) & 63);
  uint chance = (one.x + one.y * 64u + 1u) * 0x9e3779b1u;
  chance = (chance ^ (chance >> 15)) * 0x85ebca77u;
  float start = float((chance >> 8) & 65535u) / 65536. * snow[0].y;
  float height = snow[0].w - mod(snow[0].z + start, snow[0].y);
  vec3 middle = vec3(cell * snow[0].x + snow[1].x * sin(height * snow[1].yz + cell), height);
  // A point sprite has its size by its distance and not by its depth: it is smaller at the edges of the picture. Below 0 it is one.
  float far = dot(camera[3], vec4(middle, 1.)), size = snow[1].w < 0. ? -snow[1].w * far / max(length(middle - eye.xyz), .001) : snow[1].w;
  float half_ = clamp(size, snow[2].x * far, snow[2].y * far);
  at = vec2(corner & 1, corner >> 1);
  bool isInside = all(lessThan(cell - snow[3].zw, vec2(snow[2].w)));
  gl_Position = !isInside ? vec4(0., 0., 2., 1.) : seen(middle + half_ * ((2. * at.x - 1.) * right.xyz + (1. - 2. * at.y) * up.xyz));
  colour = vec4(1.);
  which = vec4(snow[2].z, snow[3].xy, 1.);
  shift = vec2(0.);
  points = vec2(256.);
}
";

fn program(pixel: &str, traits: u32, is_heat: bool, is_test: bool) -> Program {
    let word = |source: &str| {
        source
            .replace("LONG", "(which.w > 0. || suns[6].w > 0.)")
            .replace("HEAT", &is_heat.to_string())
            .replace("TEST", &is_test.to_string())
            .replace("FAR_AWAY", if traits & GLOWS == 0 { "" } else { FAR_AT })
    };
    let own = |source: &str, head: &str, lines: &str| {
        source
            .replace("OWN_HEAD", head)
            .replace("OWN_WIDE", enhance_effects::VERTEX_WIDE)
            .replace("OWN_LINES", lines)
            .replace("OWN_END", &enhance_effects::pixel_end())
    };
    let vertex = own(VERTEX, enhance_effects::VERTEX_HEAD, enhance_effects::VERTEX);
    shader::build(Traits(traits), &word(&vertex), &word(&own(pixel, &enhance_effects::pixel_head(), enhance_effects::PIXEL)))
}

/// How the quads of a run are drawn. In this order, but for what covers and what multiplies: those are among each other from the back to the front.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Way {
    Test,
    Blend,
    Multiply,
    Heat,
}

pub struct Effects {
    pictures: Pictures,
    pub puffs: Vec<Puff>,
    pub joints: Vec<Joint>,
    pub snow: Option<Snow>,
    pub particles: Particles,
    /// What the crate itself throws up: enhance_powder.rs
    pub powder: Powder,
    /// Sine and cosine
    turns: Vec<[f32; 2]>,
    /// Without puffs of our own and with them
    programs: [Option<[Program; 5]>; 2],
    pub own: Puffs,
    pub blaze: Blaze,
    array: u32,
    buffer: u32,
    /// The picture without its hot air
    behind: u32,
    behind_size: [i32; 2],
    /// The program of the snow, where its numbers go, an array and a buffer
    snow_card: Option<(u32, i32, u32, u32)>,
    // Of one picture
    points: Vec<Point>,
    bands: Bands,
    quads: Vec<(Way, Quad)>,
    /// How far each one is from the camera, then its number
    order: Vec<u64>,
    sorted: Vec<Quad>,
    /// Where each run ends. Behind each there is glass, or none.
    runs: Vec<usize>,
}

impl Default for Effects {
    fn default() -> Effects {
        let turns = (0..TURNS).map(|i| (i as f32 * std::f32::consts::TAU / TURNS as f32).sin_cos()).map(|(sine, cosine)| [sine, cosine]).collect();
        Effects {
            pictures: Pictures { texture: 0, layers: 0, levels: Vec::new(), copying: None },
            puffs: Vec::new(),
            joints: Vec::new(),
            snow: None,
            particles: Particles::default(),
            powder: Powder::default(),
            turns,
            programs: Default::default(),
            own: Puffs::default(),
            blaze: Blaze::default(),
            array: 0,
            buffer: 0,
            behind: 0,
            behind_size: [0; 2],
            snow_card: None,
            points: Vec::new(),
            bands: Bands::default(),
            quads: Vec::new(),
            order: Vec::new(),
            sorted: Vec::new(),
            runs: Vec::new(),
        }
    }
}

fn times(a: Vector, k: f32) -> Vector {
    a.map(|value| value * k)
}
fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
/// Of length 1, or 0 for what has no direction
fn unit(a: Vector) -> Vector {
    let length = dot(a, a).sqrt();
    if length > 1e-9 { times(a, 1.0 / length) } else { [0.0; 3] }
}

/// What the picture is seen with, and where its quads go.
struct Sight<'a> {
    view: &'a View,
    planes: &'a [[f32; 4]; 6],
    levels: &'a [u32],
    own: &'a Puffs,
    blaze: &'a Blaze,
    /// That of our own, if it is seen
    ground: Option<&'a Ground>,
    quads: &'a mut Vec<(Way, Quad)>,
    order: &'a mut Vec<u64>,
}

impl Sight<'_> {
    fn has(&self, place: Vector, reach: f32) -> bool {
        self.planes.iter().all(|plane| plane[0] * place[0] + plane[1] * place[1] + plane[2] * place[2] + plane[3] > -reach)
    }
    fn depth(&self, place: Vector) -> f32 {
        let row = self.view.camera[3];
        row[0] * place[0] + row[1] * place[1] + row[2] * place[2] + row[3]
    }
    fn look(&self, picture: u16, way: u8) -> (Way, u32) {
        let levels = self.levels.get(picture as usize).copied().unwrap_or((LEVELS - 1) * 0x11);
        let look = picture as u32 | levels << 16;
        match way {
            ALPHA => (Way::Blend, look | COVERS),
            ALPHA_TEST => (Way::Test, look),
            MULTIPLY => (Way::Multiply, look),
            HEAT => (Way::Heat, look),
            _ => (Way::Blend, look),
        }
    }
    /// What is drawn first has the smallest number: what is tested, then the farthest, at last hot air.
    fn push(&mut self, way: Way, depth: f32, quad: Quad) {
        let first = match way {
            Way::Test => 0,
            Way::Heat => u32::MAX,
            // A number above 0 has bits in its own order.
            _ => !(if depth > 0.0 { depth } else { 0.0 }).to_bits() & 0x7fff_ffff | 1,
        };
        self.order.push((first as u64) << 32 | self.quads.len() as u64);
        self.quads.push((way, quad));
    }
}

impl Effects {
    /// None if the block is none of these.
    pub fn take(&mut self, block: &[u32], skins: &BTreeMap<u32, Skin>) -> Option<()> {
        let (head, rest) = rows::<EffectsHead>(block, 1)?;
        let head = head.first().filter(|head| head.magic == MAGIC)?;
        let (pictures, rest) = rows::<Picture>(rest, head.pictures as usize)?;
        for &Picture { number, skin, size, levels } in pictures {
            let skin = skins.get(&skin).filter(|skin| skin.is_flat && levels > 0)?;
            self.pictures.add(number, skin.texture, size & 0xffff, size >> 16, levels);
        }
        let (puffs, rest) = rows::<Puff>(rest, head.puffs as usize)?;
        let (joints, rest) = rows::<Joint>(rest, head.joints as usize)?;
        let (snows, rest) = rows::<Snow>(rest, head.snows as usize)?;
        let (born, rest) = rows::<Particle>(rest, head.born as usize)?;
        self.snow = snows.first().copied();
        self.particles.go_on(head.steps, rest.get(..head.gone as usize)?, born);
        self.puffs.clear();
        self.puffs.extend_from_slice(puffs);
        self.joints.clear();
        self.joints.extend_from_slice(joints);
        self.particles.show(head.steps, [head.middle, head.extent], &mut self.puffs, &mut self.joints);
        Some(())
    }

    pub fn is_empty(&self) -> bool {
        self.puffs.is_empty() && self.joints.is_empty() && self.snow.is_none() && self.powder.puffs.is_empty()
    }

    /// All that is in sight goes where it is in this picture, and into the order from the back to the front. `glass` stands in this order already; what of it has to be drawn between two runs of effects gets the number of the first one.
    pub fn choose(&mut self, view: &View, planes: &[[f32; 4]; 6], wide: f32, ground: Option<&Ground>, lumps: &[(Vector, f32, u32)], glass: &mut [Item]) {
        self.quads.clear();
        self.order.clear();
        let left = view.phase - 1.0;
        let flames = self.puffs.iter().filter_map(|puff| {
            let light = self.own.flame(puff, on_its_way(puff.was, puff.colour, left));
            (light > 0.0).then(|| (on_picture(view, add(puff.place, times(puff.step, left)), 0.5 * (puff.size + puff.growth * left)), light))
        });
        self.blaze.lay(flames.filter(|(place, _)| place[2] > 0.0));
        let lights = self.puffs.iter().filter(|puff| puff.way == ADD && puff.size > enhance_effects::FLASH[0] && self.own.is_on);
        self.blaze.flash(lights.map(|puff| (on_picture(view, puff.place, 0.0), puff)).map(|([x, y, _], puff)| ([x, y], puff.size, puff.colour)));
        let mut sight =
            Sight { view, planes, levels: &self.pictures.levels, own: &self.own, blaze: &self.blaze, ground, quads: &mut self.quads, order: &mut self.order };
        let powder = if self.own.is_on { &self.powder.puffs[..] } else { &[] };
        for puff in self.puffs.iter().chain(powder) {
            if puff.way == HEAT { heat(&mut sight, puff) } else { picture(&mut sight, puff, &self.turns) }
        }
        for &(place, size, number) in lumps.iter().filter(|_| self.own.is_on) {
            let Some(dust) = ground.and_then(|ground| ground.dust_at(place)) else { continue };
            if (number >> 4 & 255) as f32 > 255.0 * dust.lumps {
                continue;
            }
            // Sand flies in grains that look as the ground does in this light: as large and pale as clods of earth they were tufts of wool.
            let (size, colour) = match ground.map(Ground::light) {
                Some(light) if dust.hangs >= 1.0 => (GRAINS * size, std::array::from_fn(|k| dust.colour[k] * light[k].min(1.0))),
                _ => (size, dust.colour),
            };
            let [r, g, b] = colour.map(|k| (k * 170.0) as u8);
            let puff = Puff {
                place,
                size,
                colour: [r, g, b, 235],
                was: [r, g, b, 235],
                picture: LUMP,
                way: ALPHA,
                tremble: (number & 0xffff) as f32,
                ..Puff::default()
            };
            picture(&mut sight, &puff, &self.turns);
        }
        for band in self.joints.chunk_by(|_, next| next.marks & BEGINS == 0).filter(|band| band.len() > 1) {
            strip(&mut sight, band, &mut self.points, &mut self.bands);
        }
        self.order.sort_unstable();
        self.sorted.clear();
        self.sorted.extend(self.order.iter().map(|&at| self.quads[at as u32 as usize].1));
        self.weave(view, wide, glass);
    }

    /// Effects stay in one run until one of them lies over glass that comes behind the run.
    fn weave(&mut self, view: &View, wide: f32, glass: &mut [Item]) {
        self.runs.clear();
        let mut next = 0;
        // The first piece of glass behind the run at hand
        let mut waits = 0;
        for (at, &key) in self.order.iter().enumerate() {
            let first = (key >> 32) as u32;
            if first == 0 {
                continue; // It writes depth, and comes before all glass.
            }
            let depth = f32::from_bits(!first & 0x7fff_ffff);
            while next < glass.len() && (first == u32::MAX || glass[next].depth >= depth) {
                glass[next].run = self.runs.len() as u32;
                next += 1;
            }
            if waits < next {
                let [x, y, radius] = circle(&self.sorted[at], view, wide);
                if glass[waits..next].iter().any(|item| (item.place[0] - x).abs().max((item.place[1] - y).abs()) < item.place[2] + radius) {
                    self.runs.push(at);
                    waits = next;
                }
            }
        }
        glass[next..].iter_mut().for_each(|item| item.run = self.runs.len() as u32);
        self.runs.push(self.order.len());
        // In a crowd by night hundreds of lamps and clouds lie through each other, and nobody sees which of two neighbours is before the other.
        let together = self.runs.len().div_ceil(MOST_RUNS);
        if together > 1 {
            glass.iter_mut().for_each(|item| item.run /= together as u32);
            let last = self.runs.len() - 1;
            self.runs = (0..=last).filter(|&run| run % together == together - 1 || run == last).map(|run| self.runs[run]).collect();
        }
    }

    /// Behind all else of the world: what one sees through writes no depth. So many runs there are, each with the glass behind it.
    pub fn begin(&mut self, view: &View, planes: &[[f32; 4]; 6]) -> usize {
        if self.pictures.layers == 0 {
            gl::begin_target();
            self.pictures.grow(32);
            gl::end_target();
        }
        gl::disable(gl::CULL_FACE);
        gl::active_texture(gl::TEXTURE0 + shader::SKIN);
        gl::bind_texture(gl::TEXTURE_2D_ARRAY, self.pictures.texture);
        if let Some(snow) = self.snow {
            self.draw_snow(&snow, view, planes);
        }
        if self.array == 0 {
            self.array = gl::create_vertex_array();
            self.buffer = gl::create_buffer();
            gl::bind_vertex_array(self.array);
            for index in 0..8 {
                gl::enable_vertex_attrib_array(index);
                gl::vertex_attrib_divisor(index, 1);
            }
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.sorted[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.sorted);
        self.runs.len()
    }

    /// `W3DSnowManager::render`: all blocks of flakes that the camera may see, in one call.
    fn draw_snow(&mut self, snow: &Snow, view: &View, planes: &[[f32; 4]; 6]) {
        let [x, y, z] = view.eye;
        let half = (snow.side / snow.spacing * 0.5).floor();
        let reach = snow.amplitude + snow.spacing;
        let extent = [0.5 * FLAKES as f32 * snow.spacing + reach, 0.5 * FLAKES as f32 * snow.spacing + reach, 0.5 * snow.side + reach];
        let mut blocks: Vec<[f32; 2]> = Vec::new();
        let across = (2.0 * half / FLAKES as f32).ceil() as u32;
        for number in 0..across * across {
            let block = [(x, number % across), (y, number / across)].map(|(at, step)| (at / snow.spacing).floor() - half + (step * FLAKES) as f32);
            let middle = [(block[0] + 0.5 * FLAKES as f32) * snow.spacing, (block[1] + 0.5 * FLAKES as f32) * snow.spacing, z];
            if planes.iter().all(|p| dot([p[0], p[1], p[2]], middle) + p[3] > -(p[0].abs() * extent[0] + p[1].abs() * extent[1] + p[2].abs() * extent[2])) {
                blocks.push(block);
            }
        }
        let (program, numbers, array, buffer) = *self.snow_card.get_or_insert_with(|| {
            let program = shader::build(
                Traits(0),
                &SNOW_VERTEX.replace("FLAKES", &FLAKES.to_string()),
                &PIXEL.replace("TEST", "false").replace("FAR_AWAY", "").replace("OWN_HEAD", "").replace("OWN_LINES", "").replace("OWN_END", ""),
            )
            .number;
            let (array, buffer) = (gl::create_vertex_array(), gl::create_buffer());
            gl::bind_vertex_array(array);
            gl::bind_buffer(gl::ARRAY_BUFFER, buffer);
            gl::enable_vertex_attrib_array(0);
            gl::vertex_attrib_pointer(0, 2, gl::FLOAT, 0, 8, 0);
            gl::vertex_attrib_divisor(0, 1);
            (program, gl::uniform(program, "snow"), array, buffer)
        });
        let row = view.camera[1];
        // One over how many points high something of size 1 at distance 1 is, half of it
        let point = 1.0 / (dot([row[0], row[1], row[2]], [row[0], row[1], row[2]]).sqrt() * view.viewport[3] as f32);
        let half_size = if snow.point_size > 0.0 { -snow.point_size * point * view.viewport[3] as f32 } else { 0.5 * snow.quad_size };
        let (least, most) = if snow.point_size > 0.0 { (snow.least * point, snow.most * point) } else { (0.0, 1.0) };
        let levels = self.pictures.levels.get(snow.picture as usize).copied().unwrap_or((LEVELS - 1) * 0x11);
        let fallen = (snow.time + snow.passed * (view.phase - 1.0)) * snow.velocity;
        gl::use_program(program);
        gl::uniform4fv(
            numbers,
            &[
                [snow.spacing, snow.side, fallen + z % snow.side, z + 0.5 * snow.side],
                [snow.amplitude, snow.waves[0], snow.waves[1], half_size],
                [least, most, snow.picture, 2.0 * half],
                [(levels & 15) as f32, (levels >> 4 & 15) as f32, (x / snow.spacing).floor() - half, (y / snow.spacing).floor() - half],
            ],
        );
        gl::mix(gl::ONE, gl::ONE_MINUS_SRC_ALPHA);
        gl::depth_mask(0);
        gl::bind_vertex_array(array);
        gl::bind_buffer(gl::ARRAY_BUFFER, buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&blocks[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &blocks);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6 * FLAKES * FLAKES, blocks.len() as u32);
        gl::depth_mask(1);
    }

    /// Has the programs built that draw them, and those with puffs of our own if `has_own`. Both kinds are made before a step can come or go.
    pub fn prepare(&mut self, has_own: bool) {
        self.pictures.prepare();
        for number in 0..=has_own as usize {
            self.programs[number].get_or_insert_with(|| {
                [(PIXEL, 0, false, false), (PIXEL, 0, false, true), (PIXEL, GLOWS, false, false), (PIXEL, GLOWS, false, true), (HEAT_PIXEL, 0, true, false)]
                    .map(|(pixel, traits, is_heat, is_test)| program(pixel, traits | (number as u32 * OWN), is_heat, is_test))
            });
        }
    }

    /// `is_rich`: what glows goes into a picture of its own too.
    pub fn draw_run(&mut self, run: usize, is_rich: bool, view: &View, light: &Light) {
        let range = if run == 0 { 0 } else { self.runs[run - 1] }..self.runs[run];
        if range.is_empty() {
            return;
        }
        gl::bind_vertex_array(self.array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.buffer);
        gl::active_texture(gl::TEXTURE0 + shader::SKIN);
        gl::bind_texture(gl::TEXTURE_2D_ARRAY, self.pictures.texture);
        gl::disable(gl::CULL_FACE);
        gl::depth_func(gl::LEQUAL);
        self.prepare(self.own.is_on);
        let Some(programs) = &self.programs[self.own.is_on as usize] else { return };
        let rich = if is_rich { 2 } else { 0 };
        let mut first = range.start as u32;
        for same in self.order[range].chunk_by(|&a, &b| self.quads[a as u32 as usize].0 == self.quads[b as u32 as usize].0) {
            let way = self.quads[same[0] as u32 as usize].0;
            gl::depth_mask((way == Way::Test) as u32);
            let (program, [source, target]) = match way {
                Way::Test => (&programs[1 + rich], [gl::ONE, gl::ZERO]),
                Way::Blend => (&programs[rich], [gl::ONE, gl::ONE_MINUS_SRC_ALPHA]),
                Way::Multiply => (&programs[rich], [gl::ZERO, gl::SRC_COLOR]),
                // The last of all, behind the last run and its glass
                Way::Heat => {
                    light.shed(0);
                    light.read(|| keep_behind(&mut self.behind, &mut self.behind_size, view));
                    (&programs[4], [gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA])
                }
            };
            gl::use_program(program.number);
            if self.own.is_on && way != Way::Heat {
                self.own.bind(program.number);
            }
            gl::mix(source, target);
            point_to(first);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, same.len() as u32);
            first += same.len() as u32;
        }
        gl::depth_mask(1);
    }
}

/// What a quad covers of the picture, as `Item::place`
fn circle(quad: &Quad, view: &View, wide: f32) -> [f32; 3] {
    let middle = times(add(quad.from, quad.to), 0.5);
    let seen = view.camera.map(|row| dot([row[0], row[1], row[2]], middle) + row[3]);
    let length = |a: Vector| dot(a, a).sqrt();
    let (from, to) = (length(quad.from_half), length(quad.to_half));
    cover(seen, 0.5 * length(minus(quad.to, quad.from)) + if from > to { from } else { to }, wide)
}

/// Points the attributes to the quads from this one on.
fn point_to(first: u32) {
    let size = size_of::<Quad>() as u32;
    let start = first * size;
    for (index, count, kind, offset) in [
        (0, 3, gl::FLOAT, 0),
        (1, 3, gl::FLOAT, 12),
        (2, 3, gl::FLOAT, 24),
        (3, 3, gl::FLOAT, 36),
        (4, 2, gl::FLOAT, 48),
        (5, 4, gl::UNSIGNED_BYTE, 56),
        (6, 4, gl::UNSIGNED_BYTE, 60),
    ] {
        gl::vertex_attrib_pointer(index, count, kind, (kind != gl::FLOAT) as u32, size, start + offset);
    }
    gl::vertex_attrib_i_pointer(7, 1, gl::UNSIGNED_INT, size, start + 64);
}

/// Copies what is drawn so far, for hot air to show it beside its place.
fn keep_behind(texture: &mut u32, size: &mut [i32; 2], view: &View) {
    let [x, y, width, height] = view.viewport;
    gl::active_texture(gl::TEXTURE0 + shader::DETAIL);
    if *size != [x + width, y + height] {
        *size = [x + width, y + height];
        gl::delete_texture(*texture);
        *texture = gl::create_texture();
        gl::bind_texture(gl::TEXTURE_2D, *texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGB8, size[0] as u32, size[1] as u32);
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, gl::LINEAR),
            (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
            (gl::TEXTURE_WRAP_S, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_WRAP_T, gl::CLAMP_TO_EDGE),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D, name, value);
        }
    }
    gl::bind_texture(gl::TEXTURE_2D, *texture);
    gl::copy_tex_sub_image_2d(gl::TEXTURE_2D, 0, x, y, x, y, width, height);
}

/// A colour on its way from what it was in the frame before. `left`: so much of the way is left, below 0. Beyond the last frame it stays.
fn on_its_way(was: [u8; 4], now: [u8; 4], left: f32) -> [u8; 4] {
    if left >= 0.0 || was == now {
        return now;
    }
    std::array::from_fn(|k| (now[k] as f32 + (now[k] as f32 - was[k] as f32) * left + 0.5) as u8)
}

/// Where something is in the picture, from -1 to 1, and how large half a side of it is, 0 for what is behind the camera
fn on_picture(view: &View, place: Vector, half: f32) -> [f32; 3] {
    let [across, up, _, away] = view.camera;
    let at = |row: [f32; 4]| row[0] * place[0] + row[1] * place[1] + row[2] * place[2] + row[3];
    let long = |row: [f32; 4]| dot([row[0], row[1], row[2]], [row[0], row[1], row[2]]);
    let depth = at(away);
    if depth <= 0.0 { [0.0; 3] } else { [at(across) / depth, at(up) / depth, half * (long(across) * long(up)).sqrt().sqrt() / depth] }
}

/// The foam of a ship begins a little below the water, which stands at `level` there. In the original one sees it all the same, for its water hides nothing. Ours has a depth, for what it mirrors.
fn afloat([x, y, z]: Vector, level: Option<f32>) -> Vector {
    match level {
        Some(level) if (level - SHALLOW..level + ABOVE).contains(&z) => [x, y, level + ABOVE],
        _ => [x, y, z],
    }
}
/// So far below the water it still comes up, and lies so far above it then: the crate knows the height of water to a third of a unit.
const SHALLOW: f32 = 6.0;
const ABOVE: f32 = 0.5;

/// `PointGroupClass::Update_Arrays`
fn picture(sight: &mut Sight, puff: &Puff, turns: &[[f32; 2]]) {
    let left = sight.view.phase - 1.0;
    let colour = on_its_way(puff.was, puff.colour, left);
    // What has just come or is as good as gone
    let is_unseen = match puff.way {
        ADD => colour[..3] == [0; 3],
        MULTIPLY => false, // It darkens however thin it is.
        _ => colour[3] == 0,
    };
    if is_unseen && puff.was != puff.colour {
        return;
    }
    let puff = &Puff { colour, ..*puff };
    let size = puff.size + puff.growth * left;
    let is_flat = puff.marks & FLAT != 0;
    let place = add(puff.place, times(puff.step, left));
    let place = afloat(place, sight.ground.filter(|_| sight.own.is_chosen).and_then(|ground| ground.water_at([place[0], place[1]])));
    let half = if is_flat { size } else { 0.5 * size };
    if !sight.has(place, half.abs() * std::f32::consts::SQRT_2) {
        return;
    }
    // The original has whole steps only. Who has chosen larger pictures sees it turn smoothly.
    let steps = |turn: i32| if sight.own.is_chosen { turn } else { turn & !255 } as f32;
    let now = steps(puff.turn as i32);
    let turn = now + (now - steps(puff.turn as i32 - puff.turned as i32)) * left;
    let [sine, cosine] = if is_flat {
        (turn * (std::f32::consts::TAU / FLAT_CIRCLE)).sin_cos().into()
    } else {
        turns[(turn * (TURNS as f32 / 65536.0)) as i32 as usize % TURNS]
    };
    let (right, up) = if is_flat {
        // They turn the other way, and are seen from above.
        ([-cosine * half, sine * half, 0.0], [sine * half, cosine * half, 0.0])
    } else {
        let View { right, up, .. } = sight.view;
        ([0, 1, 2].map(|k| (cosine * right[k] + sine * up[k]) * half), [0, 1, 2].map(|k| (cosine * up[k] - sine * right[k]) * half))
    };
    let (way, look) = sight.look(puff.picture, puff.way);
    let look = sight.own.look(look, puff);
    let is_sign = puff.marks & SIGN != 0;
    let look = if is_flat || is_sign { look | LIES } else { look };
    let look = if puff.way == ADD && !is_sign { look | BURNS } else { look };
    let colour = match puff.way {
        ALPHA if puff.marks & MEANT == 0 => sight.own.dusty(puff, sight.ground),
        ADD if sight.own.is_on => {
            let [x, y, _] = on_picture(sight.view, place, half);
            let [r, g, b, _] = puff.colour;
            [r, g, b, sight.blaze.told([x, y])]
        }
        _ => puff.colour,
    };
    let quad =
        |place: Vector| Quad { from: add(place, up), to: minus(place, up), from_half: right, to_half: right, along: [0.0, 1.0], colours: [colour; 2], look };
    if is_flat && !sight.own.is_chosen && way != Way::Test {
        // `SortingRendererClass` sorts triangles, and of what lies on the ground one half is nearer than the other. Each half is a quad too, of which one edge has no length.
        let (above, below, colours) = (add(place, up), minus(place, up), [colour; 2]);
        let along = [1.0, 0.0];
        for (edge, tip) in [(below, minus(above, right)), (above, add(below, right))] {
            let depth = sight.depth(add(edge, times(minus(tip, edge), 1.0 / 3.0)));
            let half = if edge == below {
                Quad { from: edge, to: tip, from_half: right, to_half: [0.0; 3], along, colours, look }
            } else {
                Quad { from: tip, to: edge, from_half: [0.0; 3], to_half: right, along, colours, look }
            };
            sight.push(way, depth, half);
        }
        return;
    }
    if puff.marks & DEEP == 0 {
        return sight.push(way, sight.depth(place), quad(place));
    }
    let nearer = times(unit(minus(sight.view.eye, place)), size * 0.1 / DEPTH as f32);
    for number in 0..DEPTH {
        let place = add(place, times(nearer, number as f32));
        sight.push(way, sight.depth(place), quad(place));
    }
}

/// `W3DSmudgeManager::render`
fn heat(sight: &mut Sight, puff: &Puff) {
    let left = sight.view.phase - 1.0;
    let half = 0.5 * (puff.size + puff.growth * left);
    let place = add(puff.place, times(puff.step, left));
    if !sight.has(place, half.abs() * std::f32::consts::SQRT_2) {
        return;
    }
    let View { camera, right, up, viewport, .. } = sight.view;
    let (right, up) = (times(*right, half), times(*up, half));
    let depth = sight.depth(place);
    let on_screen = |row: &[f32; 4], way: Vector| {
        [row[0] * place[0] + row[1] * place[1] + row[2] * place[2] + row[3], row[0] * way[0] + row[1] * way[1] + row[2] * way[2]].map(|k| k / depth)
    };
    let ([x, wide], [_, high]) = (on_screen(&camera[0], right), on_screen(&camera[1], up));
    // Not where it would show what is to the left or the right of the picture. Both ways take the same number, as in the original, and so what is above or below counts for nothing.
    let tremble = if x.abs() + wide.abs() > 1.0 { 0.0 } else { puff.tremble };
    let along = [tremble * wide * viewport[2] as f32, -tremble * high * viewport[3] as f32];
    let colour = [0xff, 0xee, 0xdd, on_its_way(puff.was, puff.colour, left)[3]];
    sight.push(Way::Heat, depth, Quad { from: add(place, up), to: minus(place, up), from_half: right, to_half: right, along, colours: [colour; 2], look: 0 });
}

/// `SegLineRendererClass::Render` and `StreakRendererClass::RenderStreak`
fn strip(sight: &mut Sight, band: &[Joint], points: &mut Vec<Point>, bands: &mut Bands) {
    let left = sight.view.phase - 1.0;
    let eye = sight.view.eye;
    let is_box = band[0].marks & BOX != 0;
    points.clear();
    points.extend(band.iter().map(|joint| Point {
        place: minus(add(joint.place, times(joint.step, left)), eye),
        radius: 0.5 * (joint.width + joint.growth * left),
        along: joint.along + joint.flow * left,
    }));
    if let ([from, to], true) = (&mut points[..], is_box) {
        let broad = breadth(from.place, to.place);
        (from.radius, to.radius) = (from.radius * broad, to.radius * broad);
    }
    let (way, look) = sight.look(band[0].picture, band[0].way);
    bands.lay(points, sight.view.right, |Strip { from, to, along, colours }| {
        let [(from, from_half), (to, to_half)] = [from, to].map(|[left, right]| (add(times(add(left, right), 0.5), eye), times(minus(right, left), 0.5)));
        let middle = times(add(from, to), 0.5);
        let reach = [minus(to, from), from_half, to_half].map(|way| dot(way, way).sqrt());
        if sight.has(middle, 0.5 * reach[0] + reach[1] + reach[2]) {
            let colours = colours.map(|number| on_its_way(band[number].was, band[number].colour, left));
            // Boxes have a level of their own (`Set_Sort_Level`), and come before all that is sorted.
            let depth = if is_box { f32::INFINITY } else { sight.depth(middle) };
            sight.push(way, depth, Quad { from, to, from_half, to_half, along, colours, look });
        }
    });
}

/// How much broader than one of its sides a box from here to there is seen, of which two sides stand upright (`Obj_Look_At`). Both ends as the eye sees them
fn breadth(from: Vector, to: Vector) -> f32 {
    let along = unit(minus(to, from));
    let level = unit([-along[1], along[0], 0.0]);
    let level = if level == [0.0; 3] { [0.0, 1.0, 0.0] } else { level };
    let across = unit(cross(times(add(from, to), 0.5), along));
    dot(level, across).abs() + dot(cross(along, level), across).abs()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::format::words;

    /// From above, 200 wide
    fn view(phase: f32) -> (View, [[f32; 4]; 6]) {
        let view = View {
            camera: [[0.01, 0.0, 0.0, 0.0], [0.0, 0.01, 0.0, 0.0], [0.0, 0.0, -0.01, 0.0], [0.0, 0.0, -1.0, 100.0]],
            eye: [0.0, 0.0, 100.0],
            right: [1.0, 0.0, 0.0],
            up: [0.0, 1.0, 0.0],
            phase,
            ..View::default()
        };
        (
            view,
            [[1.0, 0.0, 0.0, 100.0], [-1.0, 0.0, 0.0, 100.0], [0.0, 1.0, 0.0, 100.0], [0.0, -1.0, 0.0, 100.0], [0.0, 0.0, -1.0, 90.0], [0.0, 0.0, 1.0, 10.0]],
        )
    }

    fn effects(puffs: &[Puff], joints: &[Joint]) -> Effects {
        let mut effects = Effects::default();
        let head = EffectsHead { magic: MAGIC, frame: 7, puffs: puffs.len() as u32, joints: joints.len() as u32, ..EffectsHead::default() };
        effects.take(&[words(&[head]), words(puffs), words(joints)].concat(), &BTreeMap::new()).unwrap();
        effects
    }

    /// With glass at these places and depths. Behind which run each one comes.
    fn draw(effects: &mut Effects, phase: f32, glass: &[(f32, f32)]) -> Vec<u32> {
        let (view, planes) = view(phase);
        let mut items: Vec<Item> = glass
            .iter()
            .map(|&(x, depth)| {
                let mut item = Item::default();
                (item.place, item.depth) = ([0.01 * x / depth, 0.0, 0.01 * 5.0 / depth], depth);
                item
            })
            .collect();
        effects.choose(&view, &planes, 0.01, None, &[], &mut items);
        for run in 0..effects.begin(&view, &planes) {
            effects.draw_run(run, false, &view, &Light::default());
        }
        items.iter().map(|item| item.run).collect()
    }

    #[test]
    fn from_the_back_to_the_front_and_on_their_way() {
        let puff = |x: f32, z: f32, way: u8| Puff { place: [x, 0.0, z], step: [2.0, 0.0, 0.0], size: 10.0, way, ..Puff::default() };
        let mut effects = effects(
            &[puff(1.0, 50.0, ADD), puff(2.0, 10.0, ALPHA), puff(3.0, 30.0, ADD), puff(500.0, 0.0, ADD), puff(4.0, 80.0, ALPHA_TEST), puff(5.0, 0.0, HEAT)],
            &[],
        );
        draw(&mut effects, 0.5, &[]);
        // What is tested first, then the farthest; the one outside stays away; each half a step before its place.
        let places: Vec<f32> = effects.sorted.iter().map(|quad| 0.5 * (quad.from[0] + quad.to[0])).collect();
        assert_eq!(places, [3.0, 1.0, 2.0, 0.0, 4.0]);
        #[cfg(not(target_arch = "wasm32"))]
        assert_eq!(gl::counts().draws, 3);
    }

    #[test]
    fn glass_lies_over_what_is_behind_it_and_under_what_is_before_it() {
        let puff = |x: f32, z: f32| Puff { place: [x, 0.0, z], size: 10.0, way: ALPHA, ..Puff::default() };
        let mut effects = effects(&[puff(0.0, 10.0), puff(1.0, 30.0), puff(50.0, 40.0)], &[]);
        // The first one lies between the first two puffs, the second one beside all of them, the last one before them.
        assert_eq!(draw(&mut effects, 1.0, &[(0.0, 80.0), (-50.0, 65.0), (50.0, 50.0)]), [0, 1, 1]);
        assert_eq!(effects.runs, [1, 3]);
        // Nothing lies over it: one call for all.
        assert_eq!(draw(&mut effects, 1.0, &[(-50.0, 95.0), (-30.0, 80.0)]), [0, 0]);
        assert_eq!(effects.runs, [3]);
    }

    #[test]
    fn the_halves_of_what_lies_on_the_ground_are_sorted_alone() {
        let flat = Puff { size: 10.0, way: ALPHA, marks: FLAT, ..Puff::default() };
        let mut effects = effects(&[flat], &[]);
        // Seen from the side and above, so that one half is nearer.
        let (mut view, planes) = view(1.0);
        view.camera[3] = [0.1, 0.5, -0.5, 100.0];
        effects.choose(&view, &planes, 0.01, None, &[], &mut []);
        let corners = |quad: &Quad| {
            let ends = [(quad.from, quad.from_half), (quad.to, quad.to_half)];
            let mut all: Vec<[i32; 2]> = ends.iter().flat_map(|&(at, half)| [minus(at, half), add(at, half)]).map(|[x, y, _]| [x as i32, y as i32]).collect();
            all.sort_unstable();
            all.dedup();
            all
        };
        let halves: Vec<_> = effects.sorted.iter().map(corners).collect();
        // Cut from its first corner to its third, as the indices of PointGroupClass say: 0, 1, 2 and 2, 3, 0
        assert_eq!(halves, [vec![[-10, -10], [-10, 10], [10, 10]], vec![[-10, -10], [10, -10], [10, 10]]]);
    }

    #[test]
    fn the_glint_of_a_mine_does_not_fade_at_the_ground() {
        let glint = Puff { size: 10.0, way: ADD, ..Puff::default() };
        let mut effects = effects(&[glint, Puff { marks: SIGN, ..glint }], &[]);
        draw(&mut effects, 1.0, &[]);
        assert_eq!(effects.sorted.iter().map(|quad| quad.look & LIES).sum::<u32>(), LIES);
    }

    #[test]
    fn by_night_fire_is_orange_but_no_sign_and_no_beam() {
        let fire = Puff { size: 10.0, way: ADD, ..Puff::default() };
        let beam = |x: f32, marks: u8| Joint { place: [x, 0.0, 0.0], width: 2.0, way: ADD, marks, ..Joint::default() };
        let mut effects = effects(&[fire, Puff { marks: SIGN, ..fire }, Puff { way: MULTIPLY, ..fire }], &[beam(0.0, BEGINS), beam(10.0, 0)]);
        draw(&mut effects, 1.0, &[]);
        assert_eq!((effects.sorted.len(), effects.sorted.iter().filter(|quad| quad.look & BURNS != 0).count()), (4, 1));
    }

    #[test]
    fn the_smoke_of_an_orange_beacon_is_orange_on_snow_too() {
        let smoke = Puff { size: 10.0, way: ALPHA, colour: [230, 150, 30, 255], ..Puff::default() };
        let mut effects = effects(&[smoke, Puff { marks: MEANT, ..smoke }], &[]);
        effects.own.is_chosen = true;
        effects.own.set_winter(true);
        draw(&mut effects, 1.0, &[]);
        let [dust, beacon] = [0, 1].map(|at| effects.quads[at].1.colours[0]);
        assert!(beacon == smoke.colour && dust[2] > dust[0], "{dust:?} {beacon:?}");
    }

    #[test]
    fn foam_floats_and_what_is_deep_or_high_stays() {
        let at = |z: f32, level: Option<f32>| afloat([1.0, 2.0, z], level)[2];
        assert!(at(18.5, Some(20.0)) > 20.0 && at(20.1, Some(20.0)) > 20.1);
        assert_eq!([at(5.0, Some(20.0)), at(30.0, Some(20.0)), at(18.5, None)], [5.0, 30.0, 18.5]);
    }

    #[test]
    fn a_long_picture_is_seen_by_its_own_points() {
        // Its rows were doubled twice to make it square. Counted like that it was seen two levels too coarse, and a stream of drops was a grey line.
        let (skipped, look) = levels_of(128, 32, 8);
        assert_eq!((skipped, look & 15, look >> 4 & 15, look >> 10 & 7, look >> 13), (0, 1, 8, 2, 1));
        let (skipped, look) = levels_of(64, 512, 10);
        assert_eq!((skipped, look & 15, look >> 4 & 15, look >> 10 & 7, look >> 13), (1, 0, 8, 3, 0));
        // It touches neither of the two bits between, and no length makes it one of ours: a hacker's stream of numbers, 256 by 32, was a cloud of smoke.
        for length in 0..8 {
            assert_eq!(levels_of(256 >> length, 256, 9).1 << 16 & (COVERS | LIES | BURNS | enhance_effects::OWN), 0);
            assert_eq!(levels_of(256, 256 >> length, 9).1 << 16 & (COVERS | LIES | BURNS | enhance_effects::OWN), 0);
        }
    }

    #[test]
    fn a_band_has_no_gaps() {
        let joint = |x: f32, y: f32, marks: u8| Joint { place: [x, y, 0.0], width: 2.0, way: ADD, marks, ..Joint::default() };
        let mut effects = effects(&[], &[joint(0.0, 0.0, BEGINS), joint(10.0, 0.0, 0), joint(20.0, 10.0, 0), joint(50.0, 0.0, BEGINS), joint(60.0, 0.0, 0)]);
        draw(&mut effects, 1.0, &[]);
        assert_eq!(effects.quads.len(), 3);
        let (first, second) = (effects.quads[0].1, effects.quads[1].1);
        assert_eq!((first.to, first.to_half), (second.from, second.from_half));
        // Each edge is one away from the line, so its corner is a little farther.
        let length = dot(first.to_half, first.to_half).sqrt();
        assert!((length - 1.0 / (std::f32::consts::PI / 8.0).cos()).abs() < 1e-3, "{length}");
    }

    #[test]
    fn a_box_is_as_broad_as_its_sides_that_are_seen() {
        let broad = |eye: Vector| breadth(minus([-5.0, 0.0, 0.0], eye), minus([5.0, 0.0, 0.0], eye));
        assert!((broad([0.0, 0.0, 100.0]) - 1.0).abs() < 1e-4);
        assert!((broad([0.0, 100.0, 100.0]) - std::f32::consts::SQRT_2).abs() < 1e-4);
        // One that hangs down
        assert!((breadth([-100.0, 0.0, 5.0], [-100.0, 0.0, -5.0]) - 1.0).abs() < 1e-4);
    }

    /// How long it takes say the words --nocapture.
    #[test]
    fn a_battle_by_night() {
        let chance =
            |i: u32, k: u32| (((i + 1).wrapping_mul(0x9e37_79b1) ^ k.wrapping_mul(0x85eb_ca77)).wrapping_mul(0xc2b2_ae3d) >> 12) as f32 / (1 << 20) as f32;
        let puffs: Vec<Puff> = (0..3000)
            .map(|i| Puff {
                place: [chance(i, 1) * 180.0 - 90.0, chance(i, 2) * 180.0 - 90.0, chance(i, 3) * 50.0],
                size: 4.0 + 20.0 * chance(i, 4),
                way: ALPHA,
                ..Puff::default()
            })
            .collect();
        let mut glass: Vec<(f32, f32)> = (0..900).map(|i| (chance(i, 5) * 180.0 - 90.0, 50.0 + 50.0 * chance(i, 6))).collect();
        glass.sort_by(|a, b| b.1.total_cmp(&a.1));
        let mut effects = effects(&puffs, &[]);
        let begun = std::time::Instant::now();
        for _ in 0..100 {
            draw(&mut effects, 1.0, &glass);
        }
        println!("{:?} a picture, {} runs", begun.elapsed() / 100, effects.runs.len());
        assert!(effects.runs.len() <= MOST_RUNS && effects.runs.last() == Some(&effects.order.len()));
    }
}
