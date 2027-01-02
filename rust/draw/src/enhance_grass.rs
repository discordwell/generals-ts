//! "Upscaled", pictures from step 2 on: a meadow, the `Kind::Grass` of rust/paint. It has the middle colour of the player's own tile, and what is ours in it is form: tufts that lie with the wind, long and short ones, dry places, worn trails,
//! and earth where the grass is thin. Green tanks, tracks and the colours of the armies have to stand out on it at a glance: so no blade is white and no gap is black. How lively
//! it is says `LIVELY` in enhance_ground.rs.

use paint::ground::{TRAIL, TURF, turf};

use crate::gl;

const POINTS: usize = 512;
/// On the card. It repeats.
pub fn on_card() -> u32 {
    gl::fields(POINTS, &turf(POINTS))
}

/// The colour of all meadows of a map, each with how much of it there is. None where there are none.
pub fn middle(meadows: impl Iterator<Item = ([f32; 3], f32)>) -> Option<[f32; 3]> {
    let (sum, all) = meadows.fold(([0.0; 3], 0.0), |(sum, all), (colour, much)| (std::array::from_fn(|k| sum[k] + much * colour[k]), all + much));
    (all > 0.0).then(|| sum.map(|k| k / all))
}

/// By night the eye tells no green from another, and under a blue moon each kind of meadow would be a patch of its own, teal or violet, with an edge. So they keep little of what is between them. A bright one gets darker by it and no dark one brighter, for units are found on dark ground.
pub fn by_night(colour: [f32; 3], middle: [f32; 3]) -> [f32; 3] {
    let bright = |[r, g, b]: [f32; 3]| 0.3 * r + 0.59 * g + 0.11 * b;
    let part = bright(colour) / bright(middle).max(0.01);
    let dim = part.min(0.5 + 0.5 * part);
    std::array::from_fn(|k| (dim * middle[k] + APART * (colour[k] - dim * middle[k])) * GREEN[k])
}
const APART: f32 = 0.45;

/// The tone of a meadow by night for what has stones, flowers or earth in it: its colour at the brightness 1, a little darker, and how far it goes there
pub fn nightly(middle: [f32; 3], much: f32) -> [f32; 4] {
    let [r, g, b] = std::array::from_fn(|k| middle[k] * GREEN[k]);
    let part = 0.92 / (0.3 * r + 0.59 * g + 0.11 * b).max(0.01);
    [r * part, g * part, b * part, much]
}
/// `toned` in enhance_ground.rs
pub fn toned(colour: [f32; 3], [r, g, b, much]: [f32; 4]) -> [f32; 3] {
    let bright = 0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2];
    std::array::from_fn(|k| colour[k] + much * ([r, g, b][k] * bright - colour[k]))
}
/// By night units are blue, and are told from a meadow by its colour more than by how bright it is. (tools/draw/outline.ts)
const GREEN: [f32; 3] = [0.95, 0.97, 0.86];

/// The colour of a class of grass is as of the others, its third row ends with the layer of the earth below it, as -1 - layer.
pub fn pixel() -> String {
    PIXEL.replace("MOONLIT", MOONLIT).replace("TURF", &format!("{TURF:.1}")).replace("TRAIL", &format!("{TRAIL:.1}"))
}

/// How much brighter by night a tuft is than the gap beside it
const MOONLIT: &str = ".13";

const PIXEL: &str = "
uniform sampler2D turf; // how near a trail is, how long the grass, how thin, how the wind has laid it

Soil grassOf(vec4 kind[4], vec4 live, vec2 at, vec2 dx, vec2 dy, vec4 look, vec2 slope) {
  vec4 here = texture(turf, world.xy / TURF);
  float away = (1. - here.x) * TRAIL, lie = 2. * here.w - 1., tall = 2. * here.y - 1.;
  float worn = (1. - .55 * smoothstep(0., 2.6, away) - .45 * smoothstep(1., 9., away)) * (.6 + .8 * here.w), thin = smoothstep(.48, 1.05, here.z);
  float bare = min(max(worn, thin) + .3 * worn * thin, 1.);

  float value = 2.9 * (live.x * (1. + .35 * tall) * kind[0].w * (look.x * 2. - 1.) + .5 * kind[1].w * (look.w * 2. - 1.)) + .1 * (wideFar.y + wideNear.y - 1.) + .05 * lie;
  float dry = 2.2 * (look.y * 2. - 1.) + 1.8 * (wideFar.z + wideNear.z - 1.) - .5 * tall + 1.2 * bare - .25;
  // By night there is form in place of colour: the moon shines on the tips of the blades and on the side of a tuft that looks towards it, and the gaps are dark.
  float night = lively[MOODS - 1].z;
  value += night * (MOONLIT * (look.w * 2. - 1. + .5 * (look.z * 2. - 1.)) - .35 * dot(slope, sun.xy));
  dry *= 1. - .7 * night;
  // What is not dry has less red, and not more blue.
  vec3 colour = kind[1].rgb + live.y * dry * (dry > 0. ? kind[2].rgb : kind[2].rgb * vec3(.7, 0., -.25));
  colour = mix(vec3(dot(colour, vec3(.3, .59, .11))), colour, .82 + .22 * live.y) * max(.15, 1. + value) * live.z;
  slope *= live.w * kind[3].y * (1. + .3 * tall);
  // Blades that the wind bows show more of their light side.
  float bow = lively[MOODS - 1].y * bowAt() * (.5 + .5 * look.z) * (.7 + .5 * tall);
  colour *= 1. + .05 * bow;
  slope -= .05 * bow * vec2(.894, .447);

  // The thinner it is, the higher have tufts to be that still stand.
  float earth = smoothstep(0., .22 + .6 * night, 1.05 * bare - look.z - .1) * (1. - .4 * night);
  if (earth > 0.) {
    vec4 ground; vec2 lean;
    lay(vec3(1.3 * at + .37, -1. - kind[2].w), 1.3 * dx, 1.3 * dy, ground, lean);
    vec3 brown = mix(kind[1].rgb, dot(kind[1].rgb, vec3(.3, .59, .11)) * vec3(1.11, .98, .74), .6) * 1.02;
    brown *= 1. + kind[0].w * (ground.x * 2. - 1.) + .12 * (ground.w * 2. - 1.);
    brown = mix(brown, colour, .5 * night);
    colour = mix(colour, brown, earth);
    slope = mix(slope, .5 * lean, earth);
  }
  return Soil(max(colour, 0.), vec3(-slope, 0.), look.z, 0.);
}
";
