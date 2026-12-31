//! The programs of the graphics card. They compute what the fixed functions of Direct3D 8 do with the states that the game sets (src/browser/d3d8shaders.ts writes the same formulas for each state), but find
//! place, turn and bones by themselves, for thousands of units in one call.

use crate::gl;

/// What a program is made for. Each combination is one of its own.
#[derive(Clone, Copy, Default, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub struct Traits(pub u32);
pub const ALPHA_TEST: u32 = 1;
/// The second texture darkens, or is added. (`DETAILCOLOR_SCALE`, `DETAILCOLOR_ADD`)
pub const DETAIL_SCALE: u32 = 2;
pub const DETAIL_ADD: u32 = 4;
/// The bones come with the frame and not from an animation.
pub const CONTROLLED: u32 = 8;
/// The whole unit can be seen through. The colours come multiplied by their opacity.
pub const VEILED: u32 = 16;
/// Nothing but the depth, as the sun sees it
pub const FROM_SUN: u32 = 32;
/// A shadow lies on it where the shadow map says so.
pub const SHADED: u32 = 64;
const NAMES: [(u32, &str); 7] = [
    (ALPHA_TEST, "ALPHA_TEST"),
    (DETAIL_SCALE, "DETAIL_SCALE"),
    (DETAIL_ADD, "DETAIL_ADD"),
    (CONTROLLED, "CONTROLLED"),
    (VEILED, "VEILED"),
    (FROM_SUN, "FROM_SUN"),
    (SHADED, "SHADED"),
];

pub const LIGHTS: usize = 64;
pub const HOUSES: usize = 16;
pub const SETS: usize = 3;
/// In each set: three directions towards the light, three colours, and what shines from everywhere
pub const SET_SIZE: usize = 7;

/// What is the same for a whole picture: a block of uniforms, all of it in fours.
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Picture {
    /// Rows. A place times these is what the card wants.
    pub camera: [[f32; 4]; 4],
    /// Place of the camera; how far the picture is on its way from one frame of the logic to the next
    pub eye: [f32; 4],
    pub right: [f32; 4],
    pub up: [f32; 4],
    pub suns: [[f32; 4]; SETS * SET_SIZE],
    pub houses: [[f32; 4]; HOUSES],
    pub lights: [[f32; 4]; 3 * LIGHTS],
    /// The colour of a shadow; the width of a point of the shadow map
    pub shade: [f32; 4],
    /// Rows, from the world into the shadow map
    pub sun: [[f32; 4]; 4],
    /// The shroud: where its first point lies, and how many points there are to one of the world
    pub shroud: [f32; 4],
    /// Of the ground: how many columns and rows, how large a cell, how high a step
    pub ground: [f32; 4],
}

macro_rules! block {
    () => {
        "layout(std140) uniform Picture {
  vec4 camera[4]; vec4 eye; vec4 right; vec4 up;
  vec4 suns[21]; vec4 houses[16]; vec4 lights[192];
  vec4 shade; vec4 sun[4]; vec4 shroudPlace; vec4 ground;
};
"
    };
}
pub const HEAD: &str = concat!(
    "#version 300 es\nprecision highp float; precision highp int; precision highp usampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;\n",
    block!()
);

/// Rows of `format::Unit` and poses of bones, both as this frame and the one before it have them.
const UNIT: &str = "
layout(location=0) in vec3 place;
layout(location=1) in vec3 normal;
layout(location=2) in uint bone;
layout(location=3) in vec4 coordinates;
layout(location=4) in vec4 diffuse;
layout(location=5) in vec3 ambient;
layout(location=6) in vec3 emissive;
layout(location=7) in uint ambientMesh; // above a colour: the number of the mesh
layout(location=8) in uvec4 unit;       // Instance
layout(location=9) in uint emissiveMarks; // above a colour: HOUSE and the like
uniform usampler2D units;
uniform usampler2D bones;
uniform highp sampler2D poses;

uvec4 row(uint at, uint part) { return texelFetch(units, ivec2(((at & 255u) << 2) + part, at >> 8), 0); }
vec4 turnOf(uvec2 packed) { return normalize(vec4(unpackSnorm2x16(packed.x), unpackSnorm2x16(packed.y))); }
vec3 rotate(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 between(vec4 a, vec4 b, float part) { return normalize(mix(dot(a, b) < 0. ? -a : a, b, part)); }
int signed16(uint word) { return int(word << 16) >> 16; }

struct Bone { vec4 turn; vec4 place; };
#ifdef CONTROLLED
Bone boneAt(uint at) {
  ivec2 texel = ivec2((at & 1023u) << 1, at >> 10);
  return Bone(uintBitsToFloat(texelFetch(bones, texel, 0)), uintBitsToFloat(texelFetch(bones, texel + ivec2(1, 0), 0)));
}
#else
Bone boneAt(uint at) {
  ivec2 texel = ivec2((at & 1023u) << 1, at >> 10);
  return Bone(texelFetch(poses, texel, 0), texelFetch(poses, texel + ivec2(1, 0), 0));
}
#endif

void main() {
  uint mesh = ambientMesh >> 24, marks = emissiveMarks >> 24;
  uint before = unit.y & 0x7fffffffu;
  uvec4 now0 = row(unit.x, 0u), now1 = row(unit.x, 1u), now3 = row(unit.x, 3u);
  uvec4 old0 = row(before, 0u), old1 = row(before, 1u);
  float phase = eye.w;
#ifdef CONTROLLED
  Bone a = boneAt(unit.w + bone), b = boneAt(unit.z + bone);
  float part = phase;
#else
  float frames = float(unit.w >> 16), last = uintBitsToFloat(before == unit.y ? old0.w : now0.w), step = uintBitsToFloat(now0.w) - last;
  step -= frames * round(step / frames); // The first frame follows the last one.
  float at = last + step * phase;
  at -= frames * floor(at / frames);
  float whole = min(floor(at), frames - 1.), part = at - whole;
  uint stride = unit.w & 65535u, next = part == 0. ? uint(whole) : uint(whole) + 1u;
  Bone a = boneAt(unit.z + uint(whole) * stride + bone), b = boneAt(unit.z + (float(next) >= frames ? 0u : next) * stride + bone);
#endif
  if ((part < 1. ? a.place.w : b.place.w) == 0. || (mesh < 32u && ((now1.w >> mesh) & 1u) != 0u)) {
    gl_Position = vec4(0., 0., 2., 1.); // in front of nothing
    return;
  }
  vec4 boneTurn = between(a.turn, b.turn, part), turn = between(turnOf(old1.xy), turnOf(now1.xy), phase);
  vec3 inModel = rotate(boneTurn, place) + mix(a.place.xyz, b.place.xyz, part);
  vec3 spot = rotate(turn, inModel) * uintBitsToFloat(now3.w) + mix(uintBitsToFloat(old0.xyz), uintBitsToFloat(now0.xyz), phase);
#ifdef FROM_SUN
  gl_Position = vec4(dot(sun[0], vec4(spot, 1.)), dot(sun[1], vec4(spot, 1.)), dot(sun[2], vec4(spot, 1.)), 1.);
#else
  uvec4 now2 = row(unit.x, 2u);
  gl_Position = vec4(dot(camera[0], vec4(spot, 1.)), dot(camera[1], vec4(spot, 1.)), dot(camera[2], vec4(spot, 1.)), dot(camera[3], vec4(spot, 1.)));

  vec3 n = rotate(turn, rotate(boneTurn, normal));
  vec3 tint = vec3(ivec3(signed16(now2.x), int(now2.x) >> 16, signed16(now2.y))) / 8192.;
  int set = int((now2.w >> 8) & 255u) * 7;
  vec3 shine = clamp(suns[set + 6].rgb + tint, 0., 1.), light = vec3(0.);
  for (int i = 0; i < 3; i++) light += (suns[set + 3 + i].rgb + tint * suns[set + 3 + i].w) * max(dot(n, suns[set + i].xyz), 0.);
  for (uint near = now3.z; near != 0u; near >>= 8) {
    int which = 3 * int((near & 255u) - 1u);
    vec4 source = lights[which], hue = lights[which + 1];
    vec3 way = source.xyz - spot;
    float distance = length(way);
    if (distance > source.w) continue;
    float strength = 1. / (1. + distance * (hue.w + distance * lights[which + 2].w));
    shine += lights[which + 2].rgb * strength;
    light += hue.rgb * strength * max(dot(n, way / distance), 0.);
  }
  uint house = now2.w & 255u;
  bool isHouse = (marks & 1u) != 0u;
  float opacity = float(now2.y >> 16) / 65535.;
  colour = clamp(vec4((isHouse ? houses[house].rgb : diffuse.rgb) * light + (isHouse ? houses[house].rgb : ambient) * shine + emissive, diffuse.a * opacity), 0., 1.);
  layer = float(house);
  least = floor(96. * opacity);
  glow = float((now2.w >> 16) & 255u) / 255.;
  isShrouded = (now2.w >> 25) & 1u;

  coordinate = coordinates + scroll;
  if ((marks & 6u) != 0u) {
    uint shift = (marks & 2u) != 0u ? 0u : 16u;
    float was = float((row(before, 2u).z >> shift) & 65535u) / 65536., is = float((now2.z >> shift) & 65535u) / 65536.;
    coordinate.x += was + (is - was - round(is - was)) * phase;
  }
  if ((marks & 8u) != 0u) {
    vec3 mirrored = reflect(normalize(spot - eye.xyz), n);
    coordinate.xy = .5 + .5 * vec2(dot(right.xyz, mirrored), dot(up.xyz, mirrored));
  }
  world = spot;
#endif
}
";

/// Between the two halves of a program that draws in colour
const BETWEEN: &str = "
VARYING vec4 colour;
VARYING vec4 coordinate;
VARYING vec3 world;
flat VARYING float layer;
flat VARYING float least;
flat VARYING float glow;
flat VARYING uint isShrouded;
";

/// Where a shadow lies, and the shroud
pub const SHADE: &str = "
uniform sampler2DShadow shadow;
uniform sampler2D shroud;
vec3 shadeAt(vec3 spot) {
#ifdef SHADED
  vec3 at = vec3(dot(sun[0], vec4(spot, 1.)), dot(sun[1], vec4(spot, 1.)), dot(sun[2], vec4(spot, 1.))) * .5 + .5;
  float lit = texture(shadow, at);
  return mix(shade.rgb, vec3(1.), lit);
#else
  return vec3(1.);
#endif
}
vec3 shroudAt(vec3 spot) { return texture(shroud, (spot.xy - shroudPlace.xy) * shroudPlace.zw).rgb; }
";

const PIXEL: &str = "
uniform sampler2DArray skin;
uniform sampler2DArray detail;
out vec4 pixel;
void main() {
#ifdef FROM_SUN
  pixel = vec4(1.);
#else
  vec4 c = texture(skin, vec3(coordinate.xy, layer)) * colour;
#ifdef DETAIL_SCALE
  c.rgb *= texture(detail, vec3(coordinate.zw, layer)).rgb;
#endif
#ifdef DETAIL_ADD
  c.rgb = min(c.rgb + texture(detail, vec3(coordinate.zw, layer)).rgb, 1.);
#endif
#ifdef ALPHA_TEST
  if (floor(c.a * 255. + .5) < least) discard;
#endif
#ifdef VEILED
  c.rgb *= c.a;
#endif
  c.rgb = min(c.rgb + vec3(.5, .2, 0.) * glow, 1.) * shadeAt(world);
  if (isShrouded != 0u) c.rgb *= shroudAt(world);
  pixel = c;
#endif
}
";

/// The texture units, by the names of the samplers
pub const SAMPLERS: [&str; 10] = ["units", "bones", "poses", "skin", "detail", "shadow", "shroud", "cells", "blendTiles", "heights"];
pub const UNITS: u32 = 0;
pub const BONES: u32 = 1;
pub const POSES: u32 = 2;
pub const SKIN: u32 = 3;
pub const DETAIL: u32 = 4;
pub const SHADOW: u32 = 5;
pub const SHROUD: u32 = 6;

pub struct Program {
    pub number: u32,
    pub scroll: i32,
}

/// Builds a program, and gives each sampler its texture unit.
pub fn build(traits: Traits, vertex: &str, pixel: &str) -> Program {
    let defines: String = NAMES.iter().filter(|(bit, _)| traits.0 & bit != 0).map(|(_, name)| format!("#define {name}\n")).collect();
    let number = gl::program(&format!("{HEAD}{defines}{vertex}"), &format!("{HEAD}{defines}{pixel}"));
    gl::use_program(number);
    for (unit, name) in SAMPLERS.iter().enumerate() {
        let place = gl::uniform(number, name);
        if place >= 0 {
            gl::uniform1i(place, unit as i32);
        }
    }
    Program { number, scroll: gl::uniform(number, "scroll") }
}

pub fn unit_program(traits: Traits) -> Program {
    let is_plain = traits.0 & FROM_SUN != 0;
    let between = |way: &str| if is_plain { String::new() } else { BETWEEN.replace("VARYING", way) };
    build(traits, &format!("uniform vec4 scroll;{}{UNIT}", between("out")), &format!("{}{SHADE}{PIXEL}", between("in")))
}
