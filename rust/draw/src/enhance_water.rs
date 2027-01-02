//! "Upscaled", light from step 4 on: how water leans at each point of the picture, and how the sun glints in it. The pass that asks for it is `MIRRORED` in enhance_light.rs.
//!
//! A glint lies on a crest of the waves that one sees: where the game's own water is brighter than around it, or a small wave of ours leans to the sun. How high a crest has to be grows with the way from where smooth water would
//! show the sun, and ever more slowly, so the glints get fewer to all sides and end nowhere: a border would be a round patch. From high up our waves are smaller than a 400th of the picture and are left out. Worked out for each
//! point they would be a grid there, and a shine in place of them a grey veil.

/// Written once, for the shader as `$text`, and for a test
macro_rules! in_both {
    ($text:ident: $name:ident($first:ident, $second:ident) $value:expr) => {
        #[cfg(test)]
        fn $name($first: f32, $second: f32) -> f32 {
            $value
        }
        const $text: &str =
            concat!("float ", stringify!($name), "(float ", stringify!($first), ", float ", stringify!($second), ") { return ", stringify!($value), "; }\n");
    };
}
// How much is seen of waves of which `number` lie on a unit of the ground. `wide` is how large a 400th of the picture is there, squared.
in_both!(VISIBLE: visible(wide, number) exp(-0.7 * wide * number * number));
// How high a crest has to be to glint there
in_both!(NEEDED: needed(toward, across) 2.1 * log(1.0 + sqrt(toward * toward + across * across)));
#[cfg(test)]
fn exp(power: f32) -> f32 {
    power.exp()
}
#[cfg(test)]
fn log(number: f32) -> f32 {
    number.ln()
}
#[cfg(test)]
fn sqrt(number: f32) -> f32 {
    number.sqrt()
}

pub fn waves() -> String {
    format!("{VISIBLE}{NEEDED}{WAVES}")
}
const WAVES: &str = "
float scattered(ivec2 cell) {
  uvec2 k = uvec2(cell) * uvec2(1597334677u, 3812015801u);
  uint mixed = (k.x ^ k.y) * 1597334677u;
  return float(mixed ^ mixed >> 16) / 4294967296.;
}
/// The slope of hills one high at most, one for each cell. It differs by one from place to place, along both axes.
vec2 hills(vec2 p) {
  ivec2 cell = ivec2(floor(p));
  vec2 part = fract(p), soft = part * part * part * (part * (part * 6. - 15.) + 10.), steep = 30. * part * part * (part * (part - 2.) + 1.);
  float a = scattered(cell), b = scattered(cell + ivec2(1, 0)), c = scattered(cell + ivec2(0, 1)), twist = a - b - c + scattered(cell + 1);
  return 2.32 * steep * vec2(b - a + twist * soft.y, c - a + twist * soft.x);
}
/// How much the water leans to the sun and across, `at` being told along the same two ways. Its waves are longer across, and turned a little: else they lie in rows, as the rungs of a ladder.
vec2 leanAt(vec2 at, float time, float wide) {
  vec2 large = mat2(.94, -.34, .34, .94) * (vec2(.4, .26) * at), small = mat2(.8, .6, -.6, .8) * (vec2(.88, .57) * at);
  return visible(wide, .4) * hills(large + time * vec2(.5, .1)) + visible(wide, .88) * hills(small + vec2(.65, .13) * time + vec2(0., 3.7));
}
float brightAt(ivec2 at) { return dot(texelFetch(first, at, 0).rgb, vec3(1.)); }
/// How bright the sun is at a point of the picture, `low` and `high` being its corners. `half_way` lies between the sun and the eye and is told as `lean` is.
float glintOf(ivec2 at, ivec2 low, ivec2 high, vec2 half_way, float lean) {
  ivec2 by = ivec2(vec2(.016, .0096) * float(high.y - low.y));
  vec4 others = vec4(brightAt(max(at - by, low)), brightAt(min(at + by, high)), brightAt(clamp(at + ivec2(by.x, -by.y), low, high)), brightAt(clamp(at + ivec2(-by.x, by.y), low, high)));
  // Of two that lie across from each other the brighter one: beside a dark bank one of them is water, and all water is brighter than the bank.
  float around = .5 * (max(others.x, others.y) + max(others.z, others.w));
  float crest = .8 * lean + clamp(7. * (brightAt(at) - around) / (around + .3), -2., 5.), least = needed(half_way.x, half_way.y);
  return .8 * smoothstep(least - .5, least + 2.7, crest) * exp(-.25 * length(half_way));
}
";

#[cfg(test)]
mod tests {
    use super::*;

    /// In the films that look at the sea from high up a third of the picture was white, in a grid of scales.
    #[test]
    fn from_high_up_only_the_waves_of_the_game_glint() {
        // The highest of our waves
        let crest = |away: f32| {
            let point = away * 2.0 * 25f32.to_radians().tan() / 400.0;
            2.2 * (visible(point * point * 3.0, 0.4) + visible(point * point * 3.0, 0.88))
        };
        assert!(crest(250.0) > 2.0, "{}", crest(250.0));
        assert!(crest(1000.0) < 0.5, "{}", crest(1000.0));
    }

    /// From near by the moon was a round patch in dead water.
    #[test]
    fn glints_get_fewer_to_the_sides_and_end_nowhere() {
        let more: Vec<f32> = (0..20).map(|k| needed(0.0, k as f32 + 1.0) - needed(0.0, k as f32)).collect();
        assert!(more.windows(2).all(|two| two[1] < two[0] && two[1] > 0.0), "{more:?}");
        // The brightest crests of the game's own water, 5, still glint at the sides of the picture, 4 to 5 away.
        assert!(needed(0.0, 5.0) < 4.0);
    }
}
