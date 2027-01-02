//! The programs of the graphics card. They compute what the fixed functions of Direct3D 8 do with the states that the game sets (src/browser/d3d8shaders.ts writes the same formulas for each state), but find
//! place, turn and bones by themselves, for thousands of units in one call.

use crate::enhance_aerial;
use crate::enhance_below;
use crate::enhance_drive;
use crate::enhance_lain;
use crate::enhance_light;
use crate::enhance_matter;
use crate::enhance_men;
use crate::enhance_own;
use crate::enhance_snow;
use crate::gl;
use crate::poses;
use crate::shadow;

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
/// Vertices of a skin that go with two bones: enhance_curves.rs
pub const SOFT: u32 = 256;
/// Light for each point, `enhance_light::FINE`
pub const FINE: u32 = 1 << 16;
/// How much of a point an edge covers goes to its samples, `enhance_light::EDGES`.
pub const SAMPLED: u32 = 1 << 17;
/// What shines of its own goes into a second picture, out of which its glow is made: `enhance_light::TOUCH`.
pub const GLOWS: u32 = 1 << 18;
/// This one shines, and does not only hide what is behind it.
pub const SHINES: u32 = 1 << 19;
/// What of the sun it throws back goes into the second picture too: in a shadow there is none of it.
pub const GLARES: u32 = 1 << 20;
/// The second texture says how far one sees through. (`DETAILALPHA_DETAIL`)
pub const DETAIL_ALPHA: u32 = 32;
/// Of `shape_program`: in the colour of its player, or else as its heat shines
pub const SILHOUETTE: u32 = 64;
/// Puffs that we have drawn ourselves are among them: enhance_effects.rs
pub const OWN: u32 = 1 << 21;
/// Metal, paint and glass each in its own way, `enhance_matter::MATTER`
pub const MATTER: u32 = 1 << 22;
/// A model of our own, `enhance_own::Corner`
pub const OURS: u32 = 1 << 23;
/// The picture takes the colour of a player: `store::PAINTED`
pub const TAKES_COLOUR: u32 = 1 << 24;
/// The bones are those of one of our men, who moves by himself: enhance_men.rs
pub const MEN: u32 = 1 << 25;
/// Of a vehicle of ours with tracks or tyres, whose picture goes on with the ground, or with an aerial, which bends: enhance_drive.rs, enhance_aerial.rs
pub const DRIVES: u32 = 1 << 26;
/// It shines, or one sees through it: no snow stays on it. `Look::is_solid`
pub const BARE: u32 = 1 << 27;
/// The shroud does not darken it: `Look::stays_bright`
pub const BRIGHT: u32 = 1 << 28;
/// Nobody sees through its unit here: `Scene::draw_twice`
pub const WHOLE: u32 = 1 << 29;
/// Without the light: `Without::Lit`
pub const PLAIN: u32 = 1 << 30;
/// Its light without the picture of its normals and without gloss: `Without::Gloss`
pub const LESS: u32 = 1 << 31;
const NAMES: [(u32, &str); 24] = [
    (LESS, "LESS"),
    (PLAIN, "PLAIN"),
    (WHOLE, "WHOLE"),
    (BRIGHT, "BRIGHT"),
    (BARE, "BARE"),
    (DRIVES, "DRIVES"),
    (TAKES_COLOUR, "TAKES_COLOUR"),
    (SOFT, "SOFT"),
    (ALPHA_TEST, "ALPHA_TEST"),
    (DETAIL_SCALE, "DETAIL_SCALE"),
    (DETAIL_ADD, "DETAIL_ADD"),
    (CONTROLLED, "CONTROLLED"),
    (VEILED, "VEILED"),
    (FINE, "FINE"),
    (SAMPLED, "SAMPLED"),
    (GLOWS, "GLOWS"),
    (SHINES, "SHINES"),
    (GLARES, "GLARES"),
    (DETAIL_ALPHA, "DETAIL_ALPHA"),
    (SILHOUETTE, "SILHOUETTE"),
    (OWN, "OWN"),
    (MATTER, "MATTER"),
    (OURS, "OURS"),
    (MEN, "MEN"),
];

pub const LIGHTS: usize = 64;
/// As many colours as there can be players, those of a map's own among them, and the first one for nobody
pub const HOUSES: usize = 96;
pub const SETS: usize = 3;
/// In each set: three directions towards the light, three colours, and what shines from everywhere
pub const SET_SIZE: usize = 7;

/// What is the same for a whole picture: a block of uniforms, all of it in fours.
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Picture {
    /// Rows. A place times these is what the card wants.
    pub camera: [[f32; 4]; 4],
    /// `View::place`, and in its third place whether units stand as in whole frames of their animations
    pub place: [f32; 4],
    /// Place of the camera; how far the picture is on its way from one frame of the logic to the next
    pub eye: [f32; 4],
    /// In its fourth place the seconds by which the clouds have gone
    pub right: [f32; 4],
    pub up: [f32; 4],
    pub suns: [[f32; 4]; SETS * SET_SIZE],
    /// Of each player, and in its fourth place how bright a picture is that takes it. In the original a picture takes only the hue, however dark the colour is: that is 1. The first one is nobody's, and its fourth place says how
    /// much of the colour lies on all of a unit: none in the original.
    pub houses: [[f32; 4]; HOUSES],
    pub lights: [[f32; 4]; 3 * LIGHTS],
    /// The colour of a shadow
    pub shade: [f32; 4],
    /// Where the sun stands that throws the shadows, and how bright somebody is who is seen behind a building
    pub sun_place: [f32; 4],
    /// The shroud: where its picture begins in the world, and which part of it one step of the world is
    pub shroud: [f32; 4],
    /// Of the ground: its border in cells, how large a cell, how high a step
    pub ground: [f32; 4],
    /// The colour of the sand that lies on things: enhance_lain.rs
    pub lying: [f32; 4],
    /// Where the colours of the ground are, and how much light it throws up: enhance_below.rs
    pub below_place: [f32; 4],
    pub below_light: [f32; 4],
    /// Which lights reach where: `enhance_light::Reached`
    pub cell_way: [f32; 4],
    pub cells: [[u32; 2]; enhance_light::CELLS * enhance_light::CELLS],
}

macro_rules! block {
    () => {
        "layout(std140) uniform Picture {
  vec4 camera[4]; vec4 screen; vec4 eye; vec4 right; vec4 up;
  vec4 suns[21]; vec4 houses[96]; vec4 lights[192];
  vec4 shade; vec4 sunPlace; vec4 shroudPlace; vec4 ground; vec4 lying; vec4 belowPlace; vec4 belowLight;
  vec4 reachWay; uvec4 reaching[128];
};
// The same steps in the same order as in src/browser/d3d8shaders.ts, so that what lies on something that this one has drawn has the same depth.
vec4 seen(vec3 spot) {
  vec4 p = vec4(spot, 1.), at = vec4(dot(p, camera[0]), dot(p, camera[1]), dot(p, camera[2]), dot(p, camera[3]));
  at.xy = vec2(at.x + screen.x * at.w, screen.w * (at.y - screen.y * at.w));
  at.z = 2. * at.z - at.w;
  return at;
}
"
    };
}
pub const HEAD: &str =
    concat!("#version 300 es\nprecision highp float; precision highp int; precision highp usampler2D; precision highp sampler2DArray;\n", block!());

/// Where a point of a unit is now: from rows of `format::Unit` and poses of bones, both as this frame and the one before it have them.
const WHERE: &str = "
layout(location=8) in uvec4 unit; // Instance
uniform usampler2D units;
uniform usampler2D bones;

uvec4 row(uint at, uint part) { return texelFetch(units, ivec2((at & 255u) * 5u + part, at >> 8), 0); }
vec4 turnOf(uvec2 packed) { return normalize(vec4(unpackSnorm2x16(packed.x), unpackSnorm2x16(packed.y))); }
vec3 rotate(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 between(vec4 a, vec4 b, float part) { return normalize(mix(dot(a, b) < 0. ? -a : a, b, part)); }

struct Bone { vec4 turn; vec4 place; };
POSES
Bone boneAt(uint at) {
#ifdef CONTROLLED
  ivec2 texel = ivec2((at & 1023u) << 1, at >> 10);
  return Bone(uintBitsToFloat(texelFetch(bones, texel, 0)), uintBitsToFloat(texelFetch(bones, texel + ivec2(1, 0), 0)));
#else
  return poseAt(at);
#endif
}

#if defined(DRIVES) || defined(MEN)
uniform usampler2D men;
/// One of the four texels that somebody has in `enhance_men::Plays::table`
uvec4 playOf(uint part) { return texelFetch(men, ivec2((unit.x & 255u) * 4u + part, unit.x >> 8), 0); }
#endif
#ifdef MEN
MOVED
#else
/// Takes a point that hangs on a bone and a direction to where they are in the model. False if nobody sees what hangs there.
bool hang(uint bone, uvec4 now0, uvec4 old0, inout vec3 spot, inout vec3 normal) {
  float phase = eye.w;
#ifdef CONTROLLED
  Bone a = boneAt(unit.w + bone), b = boneAt(unit.z + bone);
  float part = phase;
#else
  float frames = float(unit.w >> 16), last = uintBitsToFloat((unit.y >> 31) == 0u ? old0.w : now0.w), step = uintBitsToFloat(now0.w) - last;
  step -= frames * round(step / frames); // The first frame follows the last one.
  float at = last + step * phase;
  if (screen.z > 0. && (unit.w & 32768u) != 0u) at = roundEven(at); // Anim_Update_Without_Interpolation
  at -= frames * floor(at / frames);
  float whole = min(floor(at), frames - 1.), part = at - whole;
  uint stride = unit.w & 32767u, next = part == 0. ? uint(whole) : uint(whole) + 1u;
  Bone a = boneAt(unit.z + uint(whole) * stride + bone), b = boneAt(unit.z + (float(next) >= frames ? 0u : next) * stride + bone);
#endif
  vec4 turn = between(a.turn, b.turn, part);
  spot = rotate(turn, spot) + mix(a.place.xyz, b.place.xyz, part);
  normal = rotate(turn, normal);
  return (part < .5 ? a.place.w : b.place.w) != 0.; // The original shows the nearest frame.
}
#endif

#ifdef SOFT
layout(location=10) in vec3 placeThere; // as the second bone has it, whose number is above that of the first one
layout(location=11) in uint normalThere; // and how much it holds the point
#endif
HUNG

/// Turns a point of the model and a direction into those of the world. False if nobody sees the mesh.
bool find(uint bone, uint mesh, inout vec3 spot, inout vec3 normal) {
  uint before = unit.y & 0x7fffffffu;
  uvec4 now0 = row(unit.x, 0u), now1 = row(unit.x, 1u), old0 = row(before, 0u), old1 = row(before, 1u);
#ifdef MEN
  look();
#endif
#ifdef SOFT
  bool isSeen = hang(bone & 255u, now0, old0, spot, normal);
  if ((normalThere >> 24) != 0u) {
    vec3 other = placeThere, up = vec3(ivec3(normalThere << 24, normalThere << 16, normalThere << 8) >> 24);
    hang(bone >> 8, now0, old0, other, up);
    float part = float(normalThere >> 24) / 255.;
    spot = mix(spot, other, part);
    normal = normalize(mix(normal, normalize(up), part));
  }
#elif defined(OURS)
  bool isSeen = hangOnAll(bone, now0, old0, spot, normal);
#else
  bool isSeen = hang(bone, now0, old0, spot, normal);
#endif
  if (!isSeen) return false;
  if (mesh < 96u && (((mesh < 32u ? now1.w : row(unit.x, 3u)[mesh / 32u - 1u]) >> (mesh & 31u)) & 1u) != 0u) return false; // Unit::set_hidden
  vec4 turn = between(turnOf(old1.xy), turnOf(now1.xy), eye.w);
  spot = rotate(turn, spot) * uintBitsToFloat(row(unit.x, 3u).w) + mix(uintBitsToFloat(old0.xyz), uintBitsToFloat(now0.xyz), eye.w);
  normal = rotate(turn, normal);
#ifdef DRIVES
BENT
#endif
  return true;
}
";
const IN_FRONT_OF_NOTHING: &str = "vec4(0., 0., 2., 1.)";

const UNIT: &str = "
layout(location=0) in vec3 place;
layout(location=1) in vec3 normal;
layout(location=2) in uint bone;
layout(location=3) in vec4 coordinates;
layout(location=4) in vec4 diffuse;
layout(location=5) in vec3 ambient;
layout(location=6) in vec3 emissive;
layout(location=7) in uint ambientMesh;   // above a colour: the number of the mesh
layout(location=9) in uint emissiveMarks; // above a colour: HOUSE and the like
uniform vec4 scroll;
int signed16(uint word) { return int(word << 16) >> 16; }
vec3 tintOf(uvec4 row2) { return vec3(ivec3(signed16(row2.x), int(row2.x) >> 16, signed16(row2.y))) / 8192.; }
vec3 everywhere(uint word) { return vec3(uvec3(word, word >> 10, word >> 20) & 1023u) / 1023.; }

void main() {
  vec3 spot = place, n = normal;
  if (!find(bone, ambientMesh >> 24, spot, n)) { gl_Position = NOWHERE; return; }
  gl_Position = seen(spot);
  uint before = unit.y & 0x7fffffffu;
  uvec4 now2 = row(unit.x, 2u), old2 = row(before, 2u);
  float way = min(eye.w, 1.);
  uint marks = emissiveMarks >> 24;
  // The original does not bring a normal back to its length when a unit has another size: a small one is brighter, but what hangs on several bones is darker.
  float size = uintBitsToFloat(row(unit.x, 3u).w);
  float sized = (marks & 128u) != 0u ? size : 1. / size;
  n *= sized;
  vec3 tint = mix(tintOf(old2), tintOf(now2), way);
  int set = int((now2.w >> 8) & 255u) * 7;
  uint house = now2.w & 255u;
  bool isHouse = (marks & 1u) != 0u && house != 0u; // The first one is nobody's.
#ifdef WHOLE
  float opacity = 1.;
#else
  float opacity = mix(float(old2.y >> 16), float(now2.y >> 16), way) / 65535.;
#endif
  bool isVeiled = opacity < 1.;
  vec4 base = isVeiled && (marks & 16u) != 0u ? vec4(diffuse.rgb, opacity) : diffuse;
  if (isVeiled && (marks & 32u) != 0u) base.rgb = vec3(opacity);
  uvec4 now4 = row(unit.x, 4u);
  vec3 wash = vec3(1.);
  if (house != 0u && !isHouse && houses[0].a > 0.) { // his colour, weaker and brighter than it is. What shines by itself stays as it is.
    vec3 his = houses[house].rgb;
    float most = max(max(his.r, his.g), max(his.b, .01));
    wash = mix(wash, (.4 + .6 * his / most) * (.6 + .4 * most), houses[0].a);
  }
  vec3 shine = clamp(suns[set + 6].rgb + tint + mix(everywhere(row(before, 4u).w), everywhere(now4.w), way), 0., 1.), light = vec3(0.);
#ifdef EACH_POINT
  colour = vec4(isHouse ? houses[house].rgb : base.rgb * wash, base.a);
  under = (isHouse ? houses[house].rgb : ambient * wash) * shine;
  own = emissive;
  turned = n;
  tinted = vec4(tint, sized);
  lamps = uvec2(uint(set) | ((now2.w >> 26) & 1u) << 16, now4.z); // LIT
  below = fromBelow(spot);
#else
  // Its four strongest lights: Frames::shine. The first three numbers are the suns.
  uint strongest = now4.z;
#ifdef FINE
  // Explosions light each point, and no sun gives way to one: LAMPS in enhance_light.rs
  if (up.w > 0.) strongest = (suns[set + 3].w != 0. ? 1u : 0u) | (suns[set + 4].w != 0. ? 512u : 0u) | (suns[set + 5].w != 0. ? 0x30000u : 0u);
#endif
  for (uint near = strongest; near != 0u; near >>= 8) {
    int which = int(near & 255u) - 1;
    if (which < 0) continue;
    if (which < 3) {
      vec3 hue = suns[set + 3 + which].rgb + tint;
      if (any(greaterThanEqual(hue, vec3(.05)))) light += hue * max(dot(n, suns[set + which].xyz), 0.); // LightEnvironmentClass::Add_Light takes none that is almost black.
      continue;
    }
    // DX8Wrapper::Set_Light_Environment
    which = 3 * (which - 3);
    vec4 source = lights[which], hue = lights[which + 1];
    vec3 way = source.xyz - spot;
    float distance = length(way);
    if (distance > source.w) continue;
    float strength = 1. / (1. + distance * (hue.w + distance * 8. / (source.w * source.w)));
    shine += lights[which + 2].rgb * strength;
    light += hue.rgb * strength * max(dot(n, way / distance), 0.);
  }
#ifdef FINE
  // What is turned to the sun is a little brighter than it was, what is turned away a little darker: more of it with clean edges, which take as much from the contrast.
#if defined(GLARES) || defined(GLOWS)
  const vec2 SIDES = vec2(.8, .45);
#else
  const vec2 SIDES = vec2(.88, .27);
#endif
  light *= SIDES.x + SIDES.y * max(dot(n, suns[set].xyz), 0.) / sized;
  paint = isHouse ? houses[house].rgb : base.rgb * wash;
  turned = n;
  lamps = uvec2(uint(set) | ((now2.w >> 26) & 1u) << 16, 0u);
#endif
  colour = clamp(vec4(((isHouse ? houses[house].rgb : base.rgb) * light + (isHouse ? houses[house].rgb : ambient) * shine) * wash + emissive, base.a), 0., 1.);
#endif
  layer = float(house);
#ifdef FINE
  if (isHouse && suns[6].w > 0.) { // `shownBy`, for what is painted in his colour without a picture
#ifdef EACH_POINT
    under += .5 * OF_ARMY * houses[house].rgb;
#else
    colour.rgb += OF_ARMY * (1. - max(colour.r, max(colour.g, colour.b))) * houses[house].rgb;
#endif
  }
LAIN#endif
#ifdef TAKES_COLOUR
  vec3 his = houses[house].rgb;
  float bright = max(max(his.r, his.g), max(his.b, 1. / 255.));
  hue = vec4(his / bright, bright);
  dims = houses[house].a;
#endif
  least = floor(96. * opacity);
  glow = heat(old2.w, now2.w, light) * float((marks >> 6) & 1u);
#ifdef BRIGHT
  isShrouded = 0u;
#else
  isShrouded = (now2.w >> 25) & 1u;
  if ((now2.w >> 24 & 3u) == 2u && row(unit.x, 4u).y >> 31 != 0u) isShrouded = 2u; // `Unit::sun`
#endif

  coordinate = coordinates;
  if (set != 14) coordinate += scroll; // What a player only remembers stands still.
  if ((marks & 6u) != 0u) {
    uint shift = (marks & 2u) != 0u ? 0u : 16u;
    float was = float((old2.z >> shift) & 65535u) / 65536., is = float((now2.z >> shift) & 65535u) / 65536.;
    coordinate.x += was + (is - was - round(is - was)) * eye.w;
  }
#ifdef DRIVES
DRIVEN
#endif
#ifdef MEN
  if (coordinates.w > 0.) coordinate.xy += shiftOf(uint(coordinates.w) - 1u);
#endif
  if ((marks & 8u) != 0u) {
    vec3 mirrored = reflect(normalize(spot - eye.xyz), n);
    coordinate.xy = .5 + .5 * vec2(dot(right.xyz, mirrored), dot(up.xyz, mirrored));
  }
  world = spot;
}
";

/// m_heatVisionMaterialPass of the scene: what the heat of a unit adds to its colour
const HEAT: &str = "
vec3 heat(uint before, uint now, vec3 light) {
  float glow = mix(float((before >> 16) & 255u), float((now >> 16) & 255u), min(eye.w, 1.)) / 255.;
  return glow == 0. ? vec3(0.) : clamp(vec3(.5, .2, 0.) * glow + vec3(.02, .01, 0.) * light, 0., 1.);
}
";

/// A unit in one colour
const SHAPE: &str = "
layout(location=0) in vec3 place;
layout(location=1) in vec3 normal;
layout(location=2) in uint bone;
layout(location=7) in uint ambientMesh;
flat out vec4 colour;
void main() {
  vec3 spot = place, n = normal;
  if (!find(bone, ambientMesh >> 24, spot, n)) { gl_Position = NOWHERE; return; }
  gl_Position = seen(spot);
  uint marks = row(unit.x, 2u).w;
#ifdef SILHOUETTE
  vec4 house = houses[marks & 255u];
  colour = vec4(house.rgb * sunPlace.w, .5);
#else
  vec3 light = vec3(0.);
  for (int i = 0; i < 3; i++) light += suns[3 + i].rgb * max(dot(n, suns[i].xyz), 0.);
  colour = vec4(heat(row(unit.y & 0x7fffffffu, 2u).w, marks, light), 0.);
#endif
}
";

/// The walls of a shadow: `shadow::Edge`. At the corners 0 and 1 is the first side, at 2 and 3 the other one.
const WALL: &str = "
uniform usampler2D walls;
uniform int first;
void main() {
  int wall = first + gl_VertexID / 4, corner = gl_VertexID % 4;
  ivec2 at = ivec2(wall % A_ROW * 3, wall / A_ROW);
  uvec4 edge = texelFetch(walls, at + ivec2(corner == 1 || corner == 2, 0), 0), sides = texelFetch(walls, at + ivec2(2, 0), 0);
  vec3 spot = uintBitsToFloat(edge.xyz), n = vec3(ivec3(corner < 2 ? uvec3(sides.x << 16, sides.x, sides.y << 16) : uvec3(sides.y, sides.z << 16, sides.z)) >> 16) / 32767.;
  float top = float(int(edge.w));
  uint boneMesh = sides.w;
  if (!find(boneMesh & 65535u, boneMesh >> 16, spot, n)) { gl_Position = NOWHERE; return; }
  uint before = unit.y & 0x7fffffffu;
  vec2 end = uintBitsToFloat(row(unit.x, 4u).xy); // Unit::reach and Unit::sun
  vec3 sun = vec3(sunPlace.xy, max(sunPlace.z, length(sunPlace.xy) * end.y)), way = spot - sun; // shadow::own_sun
  if (dot(n, way) >= 0.) {
    vec2 feet = mix(uintBitsToFloat(uvec2(row(before, 0u).z, row(before, 4u).x)), vec2(uintBitsToFloat(row(unit.x, 0u).z), end.x), eye.w);
    float high = max(spot.z, feet.x + top / 2. * uintBitsToFloat(row(unit.x, 3u).w));
    spot += way * max((high - feet.x + feet.y) / (sun.z - high), 0.);
  }
  gl_Position = seen(spot);
}
";

/// A dark spot that lies on the ground, cell by cell: `W3DProjectedShadowManager::queueDecal`. There are no vertices, only their numbers.
const SPOT: &str = "
uniform vec4 spot; // one over its size along the unit and across, and where the unit is on it
uniform sampler2D corners;
uniform usampler2D cells;
out vec2 at;
void main() {
  uint before = unit.y & 0x7fffffffu;
  uvec4 now0 = row(unit.x, 0u);
  vec2 place = mix(uintBitsToFloat(row(before, 0u).xy), uintBitsToFloat(now0.xy), eye.w);
  vec2 along = normalize(rotate(between(turnOf(row(before, 1u).xy), turnOf(row(unit.x, 1u).xy), eye.w), vec3(1., 0., 0.)).xy);
  ivec2 cell = ivec2(floor(place / ground.y + ground.x)) - ACROSS / 2 + ivec2(gl_VertexID / 6 % ACROSS, gl_VertexID / 6 / ACROSS);
  // Only the cells that it touches, turned as it is
  vec2 reach = .5 * (abs(along) / spot.x + abs(along.yx) / spot.y);
  bool isBelow = all(greaterThanEqual(vec2(cell), floor((place - reach) / ground.y + ground.x))) && all(lessThan(vec2(cell), ceil((place + reach) / ground.y + ground.x)));
  bool flips = (texelFetch(cells, cell, 0).w & 1u) != 0u;
  int corner = gl_VertexID % 6;
  corner = flips ? int[6](1, 3, 0, 1, 2, 3)[corner] : int[6](0, 2, 3, 0, 1, 2)[corner];
  cell += ivec2(corner == 1 || corner == 2, corner >= 2);
  vec3 world = vec3((vec2(cell) - ground.x) * ground.y, texelFetch(corners, cell, 0).a * 255. * ground.z + .01 * ground.y);
  vec2 from = world.xy - place;
  at = vec2(dot(along, from), dot(vec2(-along.y, along.x), from)) * spot.xy + spot.zw;
  gl_Position = isBelow && (row(unit.x, 2u).w & 0x1000000u) != 0u ? seen(world) : NOWHERE;
}
";
/// So many cells one way and the other: the largest spot of a soldier, lying across them
pub const SPOT_ACROSS: u32 = 5;

/// Between the two halves of a program that draws in colour
const BETWEEN: &str = "
VARYING vec4 colour;
VARYING vec4 coordinate;
VARYING vec3 world;
flat VARYING float layer;
flat VARYING float least;
VARYING vec3 glow;
flat VARYING uint isShrouded;
#ifdef TAKES_COLOUR
flat VARYING vec4 hue; // The colour of the player as bright as it can be, and how bright it is
flat VARYING float dims;
#endif
#ifdef FINE
VARYING vec3 turned;
flat VARYING uvec2 lamps;
#ifdef EACH_POINT
VARYING vec3 under;
VARYING vec3 own;
flat VARYING vec4 tinted; // and how bright its size makes it
VARYING vec3 below; // enhance_below.rs
#else
VARYING vec3 paint;
#endif
flat VARYING float lain;
VARYING vec2 lainAt;
#endif
";

/// Where a picture of the world lies under the shroud
const SHROUD_AT: &str = "
uniform sampler2D shroud;
vec3 shroudAt(vec3 spot) { return texture(shroud, (spot.xy - shroudPlace.xy) * shroudPlace.zw).rgb; }
";

const PIXEL: &str = "
uniform sampler2DArray skin;
uniform sampler2DArray detail;
PIXELS
#ifdef TAKES_COLOUR
float his = 0.;
/// `store::PAINTED`
vec4 painted(vec2 at) {
  float has = min(layer, 1.);
  vec4 most = texture(skin, vec3(at, has)), least = texture(skin, vec3(at, 2. * has));
  his = most.a * has;
  return vec4(mix(least.rgb, most.rgb, hue.rgb) * mix(1., mix(dims, hue.a, least.a), most.a * has), has == 0. ? most.a : 1.);
}
#endif
void main() {
#ifdef OURS
  vec3 mirrored;
  vec4 c = madeOf(mirrored);
  c.a *= colour.a;
#else
#ifdef TAKES_COLOUR
  vec4 c = painted(coordinate.xy);
  vec3 painting = c.rgb;
#else
  vec4 c = texture(skin, vec3(coordinate.xy, 0.));
#endif
#ifdef MATTER
  Matter matter = matterOf(textureGrad(skin, vec3(coordinate.xy, 0.), 5. * dFdx(coordinate.xy), 5. * dFdy(coordinate.xy)).rgb * min(colour.rgb, 1.));
  vec3 mirrored, even = normalize(turned), light = litAt(even, even, mirrored);
  c = vec4(shownAs(matter, c.rgb, light, even, mirrored), c.a * colour.a);
#elif defined(FINE)
  vec3 mirrored, even = normalize(turned), light = min(colour.rgb + paint * lampsAt(even, mirrored), 1.);
  float cover = coverAt(even, HIS, -1., c.rgb);
  mirrored *= glossOf(c.rgb) * (1. - cover);
  c = vec4(mix(c.rgb * light, snowIn(light), cover), c.a * colour.a);
#else
  c *= colour;
#endif
#if defined(FINE) && defined(TAKES_COLOUR)
  c.rgb += shownBy(his, hue.rgb, painting, c.rgb);
#endif
#endif
#ifdef DETAIL_SCALE
  c.rgb *= texture(detail, vec3(coordinate.zw, 0.)).rgb;
#endif
#ifdef DETAIL_ADD
  c.rgb = min(c.rgb + texture(detail, vec3(coordinate.zw, 0.)).rgb, 1.);
#endif
#ifdef DETAIL_ALPHA
  c.a = texture(detail, vec3(coordinate.zw, 0.)).a;
#endif
#ifdef FINE
  mirrored *= max(1. - c.rgb, 0.);
  c.rgb += mirrored;
#endif
#ifdef ALPHA_TEST
#ifdef SAMPLED
  c.a = clamp((c.a - least / 255.) / max(fwidth(c.a), .004) + .5, 0., 1.);
  if (c.a == 0.) discard;
#else
  if (floor(c.a * 255. + .5) < least) discard;
#endif
#endif
#ifdef VEILED
  c.rgb *= c.a;
#endif
  c.rgb = min(c.rgb + glow, 1.);
  vec3 shrouded = isShrouded != 0u ? shroudAt(world) : vec3(1.);
  if (isShrouded == 2u) shrouded *= shrouded;
  c.rgb *= shrouded;
#if defined(OURS) && defined(VEILED)
  // The ground gets its shroud behind the bridges, and below the edge of one of ours it would get none.
  if (isShrouded != 0u && matter[2].z > 0.) c.a = 1. - (1. - c.a) * shrouded.g;
#endif
  pixel = c;
#ifdef GLARES
#ifdef VEILED
  mirrored *= c.a;
#endif
  shed = vec4(mirrored * shrouded, c.a);
#elif defined(SHINES)
  shed = c;
#elif defined(GLOWS)
  shed = vec4(0., 0., 0., c.a);
#endif
}
";

/// The texture units, by the names of the samplers
const SAMPLERS: [&str; 14] =
    ["units", "bones", "poses", "skin", "detail", "shroud", "cells", "corners", "facts", "ownColour", "ownTurns", "ownMatter", "men", "ownGlow"];
pub const UNITS: u32 = 0;
pub const BONES: u32 = 1;
pub const POSES: u32 = 2;
pub const SKIN: u32 = 3;
/// Walls have no skin: `shadow::Walls`
pub const WALLS: u32 = SKIN;
pub const DETAIL: u32 = 4;
pub const SHROUD: u32 = 5;
pub const CELLS: u32 = 6;
pub const CORNERS: u32 = 7;
/// Of `enhance_light::Plate`
pub const FACTS: u32 = 8;
/// The first three of `enhance_own::Material::pictures`
pub const OWN_PICTURES: u32 = 9;
/// `enhance_men::Plays::table`
pub const PLAYS: u32 = 12;
/// The fourth of `enhance_own::Material::pictures`. The ground has a picture of its own there, and binds it anew whenever it is drawn.
pub const OWN_GLOW: u32 = 13;

/// These have all light for each point, `enhance_light::LIT`. Everything else keeps that of its corners.
const EACH_POINT: u32 = OURS | MATTER;

pub struct Program {
    pub number: u32,
    pub scroll: i32,
    pub spot: i32,
    /// `enhance_own::Material::numbers`
    pub matter: i32,
    /// The first wall that is drawn
    pub first: i32,
}

const TWO_PIXELS: &str = "layout(location=0) out vec4 pixel;\nlayout(location=1) out vec4 shed;";

/// Builds a program, and gives each sampler its texture unit.
pub fn build(traits: Traits, vertex: &str, pixel: &str) -> Program {
    let mut defines: String = NAMES.iter().filter(|(bit, _)| traits.0 & bit != 0).map(|(_, name)| format!("#define {name}\n")).collect();
    if traits.0 & EACH_POINT != 0 {
        defines += "#define EACH_POINT\n";
    }
    let number = gl::program(
        &format!(
            "{HEAD}{defines}invariant gl_Position;\n{}",
            vertex
                .replace("POSES", poses::UNPACKED)
                .replace("HUNG", if traits.0 & OURS != 0 { enhance_own::HUNG } else { "" })
                .replace("MOVED", enhance_men::MOVED)
                .replace("DRIVEN", enhance_drive::DRIVEN)
                .replace("BENT", enhance_aerial::BENT)
        ),
        &format!("{HEAD}{defines}{}", pixel.replace("PIXELS", if traits.0 & (GLOWS | GLARES) != 0 { TWO_PIXELS } else { "out vec4 pixel;" })),
    );
    gl::use_program(number);
    for (unit, name) in (0..).zip(SAMPLERS).chain([(WALLS, "walls"), (enhance_below::COLOURS, "belowColours"), (enhance_below::HEIGHTS, "belowHeights")]) {
        let place = gl::uniform(number, name);
        if place >= 0 {
            gl::uniform1i(place, unit as i32);
        }
    }
    Program {
        number,
        scroll: gl::uniform(number, "scroll"),
        spot: gl::uniform(number, "spot"),
        matter: gl::uniform(number, "matter"),
        first: gl::uniform(number, "first"),
    }
}

pub fn unit_program(traits: Traits) -> Program {
    let between = |way: &str| BETWEEN.replace("VARYING", way);
    build(
        traits,
        &format!("{}{WHERE}{HEAT}{}{UNIT}", between("out"), if traits.0 & EACH_POINT != 0 { enhance_below::VERTEX } else { "" })
            .replace("NOWHERE", IN_FRONT_OF_NOTHING)
            .replace("LAIN", enhance_lain::VERTEX)
            .replace("OF_ARMY", enhance_light::OF_ARMY),
        &format!(
            "{}{SHROUD_AT}{}{}{}{PIXEL}",
            between("in"),
            if traits.0 & FINE != 0 { enhance_light::lit(traits.0 & EACH_POINT != 0) + &enhance_lain::pixel() } else { String::new() },
            if traits.0 & MATTER != 0 { enhance_matter::MADE_OF } else { "" },
            if traits.0 & OURS != 0 { enhance_own::MADE } else { "" }
        )
        .replace("HIS", if traits.0 & TAKES_COLOUR != 0 { "his" } else { "0." }),
    )
}

pub fn shape_program(traits: Traits) -> Program {
    let vertex = format!("{WHERE}{HEAT}{SHAPE}").replace("NOWHERE", IN_FRONT_OF_NOTHING);
    let shed = if traits.0 & GLOWS != 0 { "shed = colour;" } else { "" };
    build(traits, &vertex, &format!("flat in vec4 colour; PIXELS void main() {{ pixel = colour; {shed} }}"))
}

pub fn wall_program(traits: Traits) -> Program {
    let vertex = format!("{WHERE}{WALL}").replace("NOWHERE", IN_FRONT_OF_NOTHING).replace("A_ROW", &shadow::A_ROW.to_string());
    build(traits, &vertex, "out vec4 pixel; void main() { pixel = vec4(1.); }")
}

pub fn spot_program(is_on_snow: bool) -> Program {
    let vertex = format!("{WHERE}{SPOT}").replace("NOWHERE", IN_FRONT_OF_NOTHING).replace("ACROSS", &SPOT_ACROSS.to_string());
    let pixel = "uniform sampler2DArray skin; in vec2 at; out vec4 pixel; void main() { pixel = texture(skin, vec3(at, 0.)); DEEPER }";
    build(Traits(0), &vertex, &pixel.replace("DEEPER", if is_on_snow { enhance_snow::DEEPER } else { "" }))
}
