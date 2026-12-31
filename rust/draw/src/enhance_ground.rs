//! "Enhanced", pictures from step 2 on: ground that we have drawn ourselves (rust/paint) in the place of the game's tiles, for the kinds of ground that have one. The others stay what they are.
//!
//! What a cell is made of the map says, as before. Ours lies by its place in the world and not by the tile, shifted here and there, so nothing repeats before the eye. It takes the middle colour of the player's own tile, how
//! far that goes from it and to which other colour, so that a map looks as its makers meant and units stand out from it as before. Where two kinds meet, the one that lies higher comes through first.

use paint::field::Field;
use paint::ground::{KINDS, Kind};

use crate::enhance::Enhance;
use crate::format::Plain;
use crate::gl;
use crate::model::Words;
use crate::store::Table;

/// Of the texture with all tiles, in squares of 4 by 4 points: no tile begins or ends inside of one.
const SQUARE: u32 = 4;
const ACROSS: u32 = 2048 / SQUARE;
/// Texels for each class
const ROW: u32 = 4;

/// Behind those of ground.rs
const CLASSES: u32 = 7;
const LOOKS: u32 = 8;
const SLOPES: u32 = 9;
const WIDE: u32 = 10;

/// One of the map's tiles, as the page has seen it
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Class {
    /// Where it lies in the texture with all of them, and how large it is
    place: [u32; 2],
    size: u32,
    /// `Kind` by its number, or more than there are: we have none like it
    kind: u32,
    middle: [f32; 3],
    /// How far its grain usually goes from the middle, as a part of it
    fine: f32,
    /// To which other colour it goes, usually so far
    tone: [f32; 3],
    /// The same for its worlds
    broad: f32,
}
impl Plain for Class {}

/// How a kind lies on the ground
#[derive(Clone, Copy)]
enum Way {
    /// Shifted here and there
    Loose = 0,
    /// By the cells of the map
    Set = 1,
    /// Upright on what is steep, and another kind on top
    Wall = 2,
}

fn way(kind: Kind) -> (Way, Kind) {
    match kind {
        Kind::Concrete | Kind::Asphalt | Kind::Cobbles => (Way::Set, kind),
        Kind::Cliff => (Way::Wall, Kind::Rock),
        Kind::SnowyRock => (Way::Wall, Kind::Snow),
        _ => (Way::Loose, kind),
    }
}

#[derive(Default)]
pub struct Own {
    /// For each square of the texture with all tiles: 1 and more is a class
    whose: Vec<u8>,
    classes: Vec<Class>,
    table: Option<Table>,
    /// Looks and slopes of all kinds that are there, and soft hills for what goes over a whole map
    textures: [u32; 3],
    /// Where in them a kind lies
    layers: Vec<Option<u32>>,
}

impl Own {
    /// Another map: the pictures stay.
    pub fn next(self) -> Own {
        Own { whose: Vec::new(), classes: Vec::new(), ..self }
    }

    pub fn take(&mut self, from: &mut Words) -> Option<()> {
        let count = from.word()? as usize;
        self.classes = from.rows::<Class>(count.min(255))?.to_vec();
        self.whose = vec![0; (ACROSS * ACROSS * 2) as usize];
        for (number, class) in self.classes.iter().enumerate().filter(|(_, class)| (class.kind as usize) < KINDS.len()) {
            let [column, row] = class.place.map(|k| k / SQUARE);
            let size = class.size / SQUARE;
            for row in row..row + size {
                let at = (row * ACROSS + column) as usize;
                self.whose.get_mut(at..at + size as usize)?.fill(number as u8 + 1);
            }
        }
        self.fill_table();
        Some(())
    }

    /// The class of the tile that lies at this point of the texture, 0 if we have none like it
    pub fn class_at(&self, column: u32, row: u32) -> u32 {
        self.whose.get((row / SQUARE * ACROSS + column / SQUARE) as usize).map_or(0, |&class| class as u32)
    }

    /// A bit for each kind that this map has
    pub fn wanted(&self) -> u32 {
        let kinds = self.classes.iter().filter_map(|class| KINDS.get(class.kind as usize));
        kinds.fold(0, |all, &kind| all | 1 << kind as u32 | 1 << way(kind).1 as u32)
    }

    /// The kinds have come onto the card: `layers` says for each where it lies, or -1.
    pub fn set_pictures(&mut self, [looks, slopes]: [u32; 2], layers: &[u32]) {
        if self.textures[2] == 0 {
            self.textures[2] = wide();
        }
        self.textures = [looks, slopes, self.textures[2]];
        self.layers = layers.iter().map(|&layer| (layer < 256).then_some(layer)).collect();
        self.fill_table();
    }

    fn layer(&self, kind: Kind) -> Option<u32> {
        *self.layers.get(kind as usize)?
    }

    fn fill_table(&mut self) {
        if self.classes.is_empty() {
            return;
        }
        let rows: Vec<[f32; 4]> = self
            .classes
            .iter()
            .flat_map(|class| {
                let there = KINDS.get(class.kind as usize).and_then(|&kind| {
                    let (way, top) = way(kind);
                    Some((kind, way, top, self.layer(kind)?, self.layer(top)?))
                });
                let [r, g, b] = class.middle;
                let [u, v, w] = class.tone;
                // Snow with earth in it goes both ways alike. Other grounds are of one colour, and only some of it is of another.
                let back = if matches!(there, Some((Kind::Thaw | Kind::SnowyRock, ..))) { 1.0 } else { 0.35 };
                let first = match there {
                    Some((kind, way, top, layer, top_layer)) => {
                        [[layer as f32, 1.0 / kind.extent(), way as u32 as f32, class.fine], [top_layer as f32, 1.0 / top.extent(), 0.0, 0.0]]
                    }
                    None => [[-1.0, 0.0, 0.0, 0.0]; 2],
                };
                [first[0], [r, g, b, class.broad], [u, v, w, back], first[1]]
            })
            .collect();
        let table = self.table.get_or_insert_with(|| Table::new(ROW, gl::RGBA32F));
        table.grow(self.classes.len() as u32);
        table.put(0, &rows);
    }

    pub fn is_on(&self, enhance: Enhance) -> bool {
        enhance.pictures >= 2 && !self.classes.is_empty() && self.layers.iter().any(Option::is_some)
    }

    pub fn bind(&self) {
        let Some(table) = &self.table else { return };
        let [looks, slopes, wide] = self.textures;
        for (unit, target, texture) in [
            (CLASSES, gl::TEXTURE_2D, table.texture),
            (LOOKS, gl::TEXTURE_2D_ARRAY, looks),
            (SLOPES, gl::TEXTURE_2D_ARRAY, slopes),
            (WIDE, gl::TEXTURE_2D, wide),
        ] {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(target, texture);
        }
    }

    pub const UNITS: [(&str, u32); 4] = [("classes", CLASSES), ("looks", LOOKS), ("slopes", SLOPES), ("wide", WIDE)];
}

/// Four fields of soft hills, none like the other
fn wide() -> u32 {
    let size = 256;
    let fields = [201, 202, 203, 204].map(|seed| Field::clouds(size, 4, 5, 0.5, seed).levelled());
    let points: Vec<[u8; 4]> = (0..size * size).map(|at| std::array::from_fn(|k| (127.5 + 127.5 * (0.6 * fields[k].points[at]).tanh()) as u8)).collect();
    let texture = gl::create_texture();
    gl::bind_texture(gl::TEXTURE_2D, texture);
    gl::tex_storage_2d(gl::TEXTURE_2D, 9, gl::RGBA8, size as u32, size as u32);
    gl::fill_texture(gl::TEXTURE_2D, 0, 0, 0, 0, size as u32, size as u32, gl::RGBA, gl::UNSIGNED_BYTE, points.as_ptr().cast(), size_of_val(&points[..]));
    gl::generate_mipmap(gl::TEXTURE_2D);
    for (name, value) in [
        (gl::TEXTURE_MIN_FILTER, gl::LINEAR_MIPMAP_LINEAR),
        (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
        (gl::TEXTURE_WRAP_S, gl::REPEAT),
        (gl::TEXTURE_WRAP_T, gl::REPEAT),
    ] {
        gl::tex_parameteri(gl::TEXTURE_2D, name, value);
    }
    texture
}

pub const BETWEEN: &str = "
#ifdef OWN
flat VARYING vec4 firstClass[4];
flat VARYING vec4 secondClass[4];
#endif
";

pub const VERTEX_HEAD: &str = "
#ifdef OWN
uniform sampler2D classes;
#endif
";
/// `look` is the cell's row.
pub const VERTEX: &str = "
#ifdef OWN
  int one = int(look.w >> 8 & 255u) - 1, two = int(look.w >> 16 & 255u) - 1;
  for (int k = 0; k < 4; k++) {
    firstClass[k] = one < 0 ? vec4(-1.) : texelFetch(classes, ivec2(k, one), 0);
    secondClass[k] = two < 0 ? vec4(-1.) : texelFetch(classes, ivec2(k, two), 0);
  }
#endif
";

/// A class is four rows: layer, one over its extent, `Way`, grain; the middle colour and the worlds; the other one and how far it goes away from that; layer and one over the extent of what lies on top of a wall.
pub const PIXEL: &str = "
#ifdef OWN
uniform highp sampler2DArray looks; // grain, tone, height, worlds
uniform highp sampler2DArray slopes;
uniform sampler2D wide;
uniform vec4 sun; // towards it, and how much of the light on level ground is its own

struct Soil { vec3 colour; vec3 lean; float height; };
vec3 up, right, down;
vec4 tileRight, tileDown;
vec4 wideFar, wideNear;
float ragged;

void lay(vec3 at, vec2 dx, vec2 dy, out vec4 look, out vec2 slope) {
  look = textureGrad(looks, at, dx, dy);
  slope = textureGrad(slopes, at, dx, dy).xy;
}
vec2 shift(float k) { return fract(vec2(.754877, .569840) * k); }

// `theirs` stays where there is none of ours.
Soil soilOf(vec4 kind[4], vec3 theirs, vec3 theirLean) {
  if (kind[0].x < 0.) return Soil(theirs, theirLean, .5);
  vec4 look, other; vec2 slope, turn;
  vec3 lean;
  float layer = kind[0].x, scale = kind[0].y, way = kind[0].z;
  vec2 at = world.xy * scale, dx = right.xy * scale, dy = down.xy * scale;
  if (way == 0.) {
    float k = wideNear.x * 9., whole = floor(k);
    lay(vec3(at + shift(whole), layer), dx, dy, look, slope);
    lay(vec3(at + shift(whole + 1.), layer), dx, dy, other, turn);
    float k2 = smoothstep(.3, .7, k - whole + .5 * (other.z - look.z));
    look = mix(look, other, k2);
    slope = mix(slope, turn, k2);
    lean = vec3(-slope, 0.);
  } else if (way == 1.) {
    lay(vec3(at, layer), dx, dy, look, slope);
    lean = vec3(-slope, 0.);
  } else {
    vec3 share = pow(abs(up), vec3(6.));
    share /= share.x + share.y + share.z;
    float down1 = down.z * scale, right1 = right.z * scale;
    look = vec4(0.);
    lean = vec3(0.);
    if (share.x > .02) {
      lay(vec3(at.y, world.z * scale, layer), vec2(dx.y, right1), vec2(dy.y, down1), other, turn);
      look += share.x * other;
      lean -= share.x * vec3(0., turn);
    }
    if (share.y > .02) {
      lay(vec3(at.x + .37, world.z * scale, layer), vec2(dx.x, right1), vec2(dy.x, down1), other, turn);
      look += share.y * other;
      lean -= share.y * vec3(turn.x, 0., turn.y);
    }
    if (share.z > .02) {
      float ratio = kind[3].y / scale;
      lay(vec3(at * ratio, kind[3].x), dx * ratio, dy * ratio, other, turn);
      look += share.z * other;
      lean -= share.z * vec3(turn, 0.);
    }
  }
  float value = 2.9 * (kind[0].w * (look.x * 2. - 1.) + kind[1].w * (look.w * 2. - 1. + .5 * (wideFar.y + wideNear.y - 1.)));
  float tone = 2.6 * (look.y * 2. - 1.) + 1.6 * (wideFar.z + wideNear.z - 1.);
  tone = (tone > 0. ? tone : kind[2].w * tone) - .4 * (1. - kind[2].w);
  vec3 colour = kind[1].rgb * max(.15, 1. + value) + kind[2].rgb * tone;
  return Soil(max(colour, 0.), lean, look.z);
}

/// How much of the upper one there is, by the cell's own blend: at 0 and 1 as that says, and between them what lies high goes first and the edge is ragged.
float edge(float share, float below, float above) {
  float between = 4. * share * (1. - share);
  return smoothstep(.2, .8, share + between * (.45 * (above - below) + .5 * ragged));
}

float relief(vec3 lean) {
  float flatly = max(dot(up, sun.xyz), 0.), leaning = max(dot(normalize(up + lean), sun.xyz), 0.);
  return mix(1., clamp((leaning + .1) / (flatly + .1), .3, 1.8), sun.w);
}

void lookAround() {
  up = normalize(upward);
  right = dFdx(world);
  down = dFdy(world);
  tileRight = dFdx(pictures);
  tileDown = dFdy(pictures);
  wideFar = texture(wide, world.xy * .0011);
  wideNear = texture(wide, world.yx * vec2(.0043, -.0043) + .31);
  ragged = texture(wide, world.xy * .043).w - .5;
}
#endif
";

/// The colour of a point, in the place of what ground.rs does without this
pub const PIXEL_COLOUR: &str = "
  lookAround();
  vec3 lean = vec3(0.);
#ifdef FINE
  // What is not ours is as uneven as its picture is bright: enhance_light.rs
  if (min(firstClass[0].x, PICTURES == 2 ? secondClass[0].x : 0.) < 0.) {
    vec2 size = vec2(textureSize(first, 0));
    float level = softLevel(tileRight.xy * size, tileDown.xy * size);
    vec2 half2 = exp2(level - 1.) / size, x = vec2(half2.x, 0.), y = vec2(0., half2.y);
    vec2 slope = vec2(brightAt(x, level) - brightAt(-x, level), brightAt(y, level) - brightAt(-y, level)) / (2. * half2);
    lean = bent(up, world, dot(slope, tileRight.xy), dot(slope, tileDown.xy), DEEP) - up;
  }
#endif
  Soil soil = soilOf(firstClass, textureGrad(first, pictures.xy, tileRight.xy, tileDown.xy).rgb, lean);
  float share = 1.;
#if PICTURES == 2
  if (colour.a > 0.) {
    Soil upper = soilOf(secondClass, textureGrad(second, pictures.zw, tileRight.zw, tileDown.zw).rgb, lean);
    float k = firstClass[0].x < 0. && secondClass[0].x < 0. ? colour.a : edge(colour.a, soil.height, upper.height);
    soil = Soil(mix(soil.colour, upper.colour, k), mix(soil.lean, upper.lean, k), mix(soil.height, upper.height, k));
  }
#else
  share = firstClass[0].x < 0. ? colour.a : edge(colour.a, .5, soil.height);
#endif
#ifdef FINE
  vec4 c = vec4(soil.colour * lightAt(colour.rgb, up, up + soil.lean), share);
#else
  vec4 c = vec4(soil.colour * colour.rgb * relief(soil.lean), share);
#endif
";
