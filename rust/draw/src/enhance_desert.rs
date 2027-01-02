//! "Upscaled", pictures from step 2 on: what the wind makes of dry ground. Sand lies in long soft swells over a whole map and is heaped up behind walls, ripples run over it (rust/paint/src/dry.rs), and low over sand and baked earth
//! goes some of it with the wind. All of it is light on a form and a little of the sand's own colour: it stays calm, and whoever stands on it is seen at a glance.

use std::rc::Rc;

use paint::dry::swells;
use paint::field::{Field, mix, smooth};
use paint::ground::Kind;

use crate::enhance_ground::mood;
use crate::enhance_snow::{STEEPEST, WIND};
use crate::ground::Head;
use crate::pose::Vector;

/// Points of the picture of all swells, and units of the map from one to the next: it begins again after 1,843 units.
const SIZE: usize = 512;
const POINT: f32 = 3.6;
/// From crest to crest about 85 units
const SWELLS: [f32; 2] = [14.0, -17.0];
/// From the trough of a swell to its crest, in units
const HIGH: f32 = 1.8;

/// A slope of one is so much brighter or darker than level ground.
const SHOWN: &str = ".7";

/// How much of a paved place is under the sand that the wind has carried there
const FILM: &str = ".22";

/// How often `wide` lies on a unit with the wind and across it, where sand runs out in tongues
pub const AWAY: &str = "vec2(.006, .031)";

/// How high the forms of the sand are in each of the three ways, and how far it reaches over roads
const WAYS: [f32; 3] = [0.5, 1.0, 1.6];

/// So far from sand the wind still carries some of it onto other ground, in cells.
pub const BESIDE: u32 = 4;

/// How much of a desert a map is of which so much is sand, from 0 to 1. Green land with a sandy bank is none: there the sand lies where it is, and the wind carries it nowhere.
pub fn desert(sand: f32) -> f32 {
    smooth(0.12, 0.35, sand)
}

/// Whether sand lies on a thing that stands on this kind of ground, with so much sand around it, of 255: on sand, and on rock, earth and paving where there is much of it beside, but on nothing that is green.
pub fn comes_to(kind: Option<Kind>, around: u8) -> bool {
    match kind {
        Some(Kind::Sand | Kind::Dunes) => true,
        Some(Kind::Grass | Kind::Litter | Kind::Snow) => false,
        _ => around > 64,
    }
}

/// What the wind has made of a map's sand
pub struct Form {
    swells: Field,
    /// Strips that lie with the wind, for the tongues in which sand runs out
    strips: Field,
    /// How much sand lies around each corner of the map, of 255
    sandy: Rc<[u8]>,
    /// `desert`
    pub much: f32,
}

impl Form {
    pub fn new(sandy: Rc<[u8]>, much: f32) -> Form {
        Form { swells: swells(SIZE, SWELLS, 401), strips: Field::clouds(256, 8, 4, 0.55, 402).levelled(), sandy, much }
    }

    /// How high the sand lies here above what the map says; something from -2 to 2 by which no two drifts are the same; and how much of the ground is covered by what was blown here from the sand beside
    pub fn high(&self, [x, y]: [f32; 2], head: &Head) -> (f32, f32, f32) {
        let here = |far: f32| self.swells.sample(x / POINT + far, y / POINT - far);
        (HIGH * (0.3 + 0.7 * self.much) * here(0.0), 3.0 * here(0.5 * SIZE as f32), self.much * self.flown([x, y], head))
    }

    fn flown(&self, [x, y]: [f32; 2], head: &Head) -> f32 {
        let [u, v] = [(x, head.columns), (y, head.rows)].map(|(k, most)| (k / head.cell + head.border as f32).clamp(0.0, most as f32 - 1.001));
        let (column, row, right, up) = (u as usize, v as usize, u.fract(), v.fract());
        let at = |i: usize, j: usize| self.sandy[(row + j) * head.columns as usize + column + i] as f32 / 255.0;
        let sandy = mix(mix(at(0, 0), at(1, 0), right), mix(at(0, 1), at(1, 1), right), up);
        if sandy == 0.0 || self.much == 0.0 {
            return 0.0;
        }
        let (along, aside) = (x * WIND[0] + y * WIND[1], y * WIND[0] - x * WIND[1]);
        // The tongues wind a little, and everywhere there are bays and islands too: else their sides would be as straight as the cells.
        let wind = aside + 10.0 * self.strips.sample(along * 0.5 + 90.0, aside * 0.5);
        let (tongue, island) = (self.strips.sample(along * 0.22, wind * 0.8), self.strips.sample(along * 1.1 + 50.0, aside * 1.1));
        smooth(0.0, 1.0, 2.6 * sandy - 0.6 + 0.42 * tongue + 0.42 * island)
    }
}

/// So high the wind has heaped it behind a house at most, in units: `enhance_snow::heap`
pub const HEAPED: f32 = 1.3;

/// One of `WAYS`. `asked` is `Enhance::lively`.
pub fn strength(asked: u32) -> f32 {
    WAYS[if asked == 0 { 1 } else { asked as usize - 1 }]
}

/// For the shader: the colour of the sand, and how strong all of this is, 0 if there is no sand; where its picture lies, and one over its extent
pub fn say(sand: Option<Vector>, [layer, scale]: [f32; 2], asked: u32) -> [[f32; 4]; 2] {
    sand.map_or([[0.0; 4]; 2], |[r, g, b]| [[r, g, b, strength(asked)], [layer, scale, 0.0, 0.0]])
}

/// How far the air trembles over the ground when the sun stands so high, 1 for right above, in points of a picture that is 1,080 high: a little when it is hot, and only where the ground is far away. On maps of the morning the sun
/// stands at .3, at noon at .4 to .5.
pub fn heat(high: f32, asked: u32) -> f32 {
    [0.0, 0.55, 1.1][if asked == 0 { 1 } else { asked as usize - 1 }] * smooth(0.36, 0.5, high)
}

const PIXEL: &str = "
uniform vec4 desert[2]; // `say`
/// How much sand there is, how much baked earth, and how much grass
vec3 dryOf(vec4 kind[4]) { return vec3(kind[3].x == SAND || kind[3].x == DUNES, kind[3].x == EARTH, kind[3].x == GRASS); }

/// A low sun shows each form of the sand, a high one hardly any, and neither does one that shines along the crests: so much steeper it is for the light.
float shown() { return clamp(SHOWN * sun.z / max(sun.w * max(abs(dot(sun.xy, WIND)), .35 * length(sun.xy)), .05), .8, 3.5); }

/// From where one plays the small forms are softer than near by, so that nobody looks at them instead of at who stands there.
float rippled() { return shown() * mix(1., .72, smoothstep(.1, .28, length(right.xy))); }

/// Where sand meets something else it runs out in tongues that lie with the wind.
float streaked(float ragged) { return .5 * ragged + 1.1 * (texture(wide, vec2(dot(world.xy, WIND), dot(world.xy, vec2(-WIND.y, WIND.x))) * AWAY).w - .5); }

/// A crack in baked earth is the darkest that there is of its picture, and hardly leans: else the sun on its one side would make a ridge of it.
void crack(inout Soil soil, float bright) {
  float deep = smoothstep(.3, .12, bright);
  soil.colour *= 1. - .5 * deep;
  soil.lean *= 1. - .6 * deep;
}

/// The ground lies as the wind has left it. `drinks`: that number of `likes`. What men have paved drinks next to nothing, and stays paved: there is no more than a film of sand on it.
void windOn(inout Soil soil, vec3 dry, float drinks) {
  vec4 here = texture(lies, world.xy * winter[3].xy + winter[3].zw); // which way it goes up, how deep what was blown here is, how far it lies above its surroundings
  vec2 slope = (here.xy * 255. - 127.5) / 127.5 * STEEPEST;
  // What was blown here from the sand beside, or against a wall, is sand, whatever it lies on, and has its ripples. On steep ground it does not stay.
  float blown = smoothstep(.4, 2.2, here.z * 4.05 + .9 * ragged) * (1. - soil.snow) * (1. - .8 * dry.z) * (1. - dry.x) * smoothstep(.75, .92, up.z) * mix(FILM, 1., smoothstep(.26, .42, drinks)), loose = max(dry.x, blown);
  if (blown > 0. && desert[1].x >= 0.) {
    vec4 look; vec2 ripple;
    lay(vec3(world.xy * desert[1].y + shift(3.), desert[1].x), right.xy * desert[1].y, down.xy * desert[1].y, look, ripple);
    Soil sand = Soil(desert[0].rgb * (1. + .2 * (look.x * 2. - 1.)), vec3(-.4 * rippled() * ripple, 0.), look.z, 0.);
    blown *= .9;
    soil.colour = mix(soil.colour, sand.colour, blown);
    soil.lean = mix(soil.lean, sand.lean, blown);
  }
  soil.lean.xy -= slope * max(loose, .25 * dry.y) * shown() * desert[0].w;
  // Crests are dry and pale, in the hollows lies what is coarse and dark. What leans throws back less light on the whole: that is given back, for units are darker than the sand, and stand out by it. Given back as light and not as white: that
  // takes the yellow out of dark sand, by which one tells blue units from it at night (tools/draw/outline.ts).
  float bright = max(dot(soil.colour, vec3(.3, .59, .11)), .25);
  soil.colour *= 1. + loose * (.035 + .05 * (here.w - .5) + .025 * (1. / bright - 1.));
  float veil = .5 * lively[MOODS - 1].y * veilAt(2.5) * (dry.x + .7 * dry.y);
  soil.colour = mix(soil.colour, desert[0].rgb * 1.15, .3 * veil);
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
        .replace("FILM", FILM)
        .replace("STEEPEST", &format!("{STEEPEST:.2}"))
        .replace("WIND", &format!("vec2({:.3}, {:.3})", WIND[0], WIND[1]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sand_lies_on_nothing_that_stands_on_grass_beside_a_sandy_bank() {
        assert!(!comes_to(Some(Kind::Grass), 200) && comes_to(Some(Kind::Sand), 0));
        assert!(comes_to(Some(Kind::Concrete), 120) && !comes_to(Some(Kind::Concrete), 20) && !comes_to(None, 0));
        // A tenth of it is sand.
        assert_eq!((desert(0.1), desert(0.5)), (0.0, 1.0));
    }
}
