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

/// The colour of a class of grass is as of the others, its third row ends with the layer of the earth below it, as -1 - layer.
pub fn pixel() -> String {
    PIXEL.replace("TURF", &format!("{TURF:.1}")).replace("TRAIL", &format!("{TRAIL:.1}"))
}

const PIXEL: &str = "
uniform sampler2D turf; // how near a trail is, how long the grass, how thin, how the wind has laid it

Soil grassOf(vec4 kind[4], vec4 live, vec2 at, vec2 dx, vec2 dy, vec4 look, vec2 slope) {
  vec4 here = texture(turf, world.xy / TURF);
  float away = (1. - here.x) * TRAIL, lie = 2. * here.w - 1., tall = 2. * here.y - 1.;
  float worn = (1. - .55 * smoothstep(0., 2.6, away) - .45 * smoothstep(1., 9., away)) * (.6 + .8 * here.w), thin = smoothstep(.48, 1.05, here.z);
  float bare = min(max(worn, thin) + .3 * worn * thin, 1.);

  float value = 2.9 * (live.x * (1. + .35 * tall) * kind[0].w * (look.x * 2. - 1.) + .5 * kind[1].w * (look.w * 2. - 1.)) + .1 * (wideFar.y + wideNear.y - 1.) + .05 * lie;
  float dry = 2.2 * (look.y * 2. - 1.) + 1.8 * (wideFar.z + wideNear.z - 1.) - .5 * tall + 1.2 * bare - .25;
  // What is not dry has less red, and not more blue.
  vec3 colour = kind[1].rgb + live.y * dry * (dry > 0. ? kind[2].rgb : kind[2].rgb * vec3(.7, 0., -.25));
  colour = mix(vec3(dot(colour, vec3(.3, .59, .11))), colour, .82 + .22 * live.y) * max(.15, 1. + value) * live.z;
  slope *= live.w * kind[3].y * (1. + .3 * tall);
  // Blades that the wind bows show more of their light side.
  float bow = lively[MOODS - 1].y * bowAt() * (.5 + .5 * look.z) * (.7 + .5 * tall);
  colour *= 1. + .05 * bow;
  slope -= .05 * bow * vec2(.894, .447);

  // The thinner it is, the higher have tufts to be that still stand.
  float earth = smoothstep(0., .22, 1.05 * bare - look.z - .1);
  if (earth > 0.) {
    vec4 ground; vec2 lean;
    lay(vec3(1.3 * at + .37, -1. - kind[2].w), 1.3 * dx, 1.3 * dy, ground, lean);
    vec3 brown = mix(kind[1].rgb, dot(kind[1].rgb, vec3(.3, .59, .11)) * vec3(1.11, .98, .74), .6) * 1.02;
    brown *= 1. + kind[0].w * (ground.x * 2. - 1.) + .12 * (ground.w * 2. - 1.);
    colour = mix(colour, brown, earth);
    slope = mix(slope, .5 * lean, earth);
  }
  return Soil(max(colour, 0.), vec3(-slope, 0.), look.z, 0.);
}
";
