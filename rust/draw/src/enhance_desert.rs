//! "Upscaled", pictures from step 2 on: what the wind makes of dry ground. Sand lies in long soft swells over a whole map and is heaped up behind walls, ripples run over it (rust/paint/src/dry.rs), and low over sand and baked earth
//! goes some of it with the wind. All of it is light on a form and a little of the sand's own colour: it stays calm, and whoever stands on it is seen at a glance.

use paint::dry::swells;
use paint::field::{Field, smooth};
use paint::ground::Kind;

use crate::enhance_ground::mood;
use crate::enhance_snow::{STEEPEST, WIND};
use crate::pose::Vector;

/// Points of the picture of all swells, and units of the map from one to the next: it begins again after 1,843 units.
const SIZE: usize = 512;
const POINT: f32 = 3.6;
/// From crest to crest about 85 units
const SWELLS: [f32; 2] = [14.0, -17.0];
/// From the trough of a swell to its crest, in units
const HIGH: f32 = 2.2;

/// A slope of one is so much brighter or darker than level ground.
const SHOWN: &str = ".7";

/// How often `wide` lies on a unit with the wind and across it, where sand runs out in tongues
pub const AWAY: &str = "vec2(.006, .031)";

/// How high the forms of the sand are in each of the three ways, and how far it reaches over roads
const WAYS: [f32; 3] = [0.5, 1.0, 1.6];

/// The swells of a map
pub fn form() -> Field {
    swells(SIZE, SWELLS, 401)
}

/// How high the sand lies here above what the map says, and something from -2 to 2 by which no two drifts are the same
pub fn high(form: &Field, [x, y]: [f32; 2]) -> (f32, f32) {
    let here = |far: f32| form.sample(x / POINT + far, y / POINT - far);
    (HIGH * here(0.0), 3.0 * here(0.5 * SIZE as f32))
}

/// For the shader: the colour of the sand, and one of `WAYS`, or 0 if there is no sand. `asked` is `Enhance::lively`.
pub fn say(sand: Option<Vector>, asked: u32) -> [f32; 4] {
    sand.map_or([0.0; 4], |[r, g, b]| [r, g, b, WAYS[if asked == 0 { 1 } else { asked as usize - 1 }]])
}

/// How far the air trembles over the ground when the sun stands so high, 1 for right above, in points of a picture that is 1,080 high: at noon a little, and only where the ground is far away.
pub fn heat(high: f32, asked: u32) -> f32 {
    [0.0, 0.55, 1.1][if asked == 0 { 1 } else { asked as usize - 1 }] * smooth(0.45, 0.75, high)
}

const PIXEL: &str = "
uniform vec4 desert; // `say`
/// How much sand there is, how much baked earth, and how much grass
vec3 dryOf(vec4 kind[4]) { return vec3(kind[3].x == SAND || kind[3].x == DUNES, kind[3].x == EARTH, kind[3].x == GRASS); }

/// A low sun shows each form of the sand, a high one hardly any, and neither does one that shines along the crests: so much steeper it is for the light.
float shown() { return clamp(SHOWN * sun.z / max(sun.w * max(abs(dot(sun.xy, WIND)), .35 * length(sun.xy)), .05), .8, 3.5); }

/// Where sand meets something else it runs out in tongues that lie with the wind.
float streaked(float ragged) { return .5 * ragged + 1.1 * (texture(wide, vec2(dot(world.xy, WIND), dot(world.xy, vec2(-WIND.y, WIND.x))) * AWAY).w - .5); }

/// The ground lies as the wind has left it.
void windOn(inout Soil soil, vec3 dry) {
  vec4 here = texture(lies, world.xy * winter[3].xy + winter[3].zw); // which way it goes up, how deep what was blown here is, how far it lies above its surroundings
  vec2 slope = (here.xy * 255. - 127.5) / 127.5 * STEEPEST;
  float blown = smoothstep(.15, .9, here.z + .5 * ragged) * (1. - soil.snow) * (1. - .7 * dry.z), loose = max(dry.x, blown);
  soil.lean.xy -= slope * max(loose, .25 * dry.y) * shown() * desert.w;
  // What the wind has brought is the sand of this map, whatever it lies on.
  soil.colour = mix(soil.colour, desert.rgb * (.94 + .1 * soil.height), .85 * blown * (1. - dry.x));
  // Crests are dry and pale, in the hollows lies what is coarse and dark.
  soil.colour *= 1. + .07 * (here.w - .5) * loose;
  float veil = .5 * lively[MOODS - 1].y * veilAt(2.5) * (dry.x + .7 * dry.y);
  soil.colour = mix(soil.colour, desert.rgb * 1.15, .3 * veil);
  soil.lean *= 1. - .5 * veil;
}
";
pub fn pixel() -> String {
    let number = |kind: Kind| format!("{}.", mood(kind));
    PIXEL
        .replace("SAND", &number(Kind::Sand))
        .replace("DUNES", &number(Kind::Dunes))
        .replace("EARTH", &number(Kind::Earth))
        .replace("GRASS", &number(Kind::Grass))
        .replace("AWAY", AWAY)
        .replace("SHOWN", SHOWN)
        .replace("STEEPEST", &format!("{STEEPEST:.2}"))
        .replace("WIND", &format!("vec2({:.3}, {:.3})", WIND[0], WIND[1]))
}
