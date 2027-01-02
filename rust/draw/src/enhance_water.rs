//! "Upscaled", light from step 4 on: how water leans at each point of the picture, and how the sun glints in it. The pass that asks for it is `MIRRORED` in enhance_light.rs.
//!
//! No wave is like another one, so that nobody sees them repeat. And a wave that is smaller than a 400th of the picture is not seen singly: it makes the water rough there, and rough water throws the same light to more sides, so
//! the sun is a few bright sparks from near by and a wide faint shine from high up. A glint worked out from one wave for each point would be a grid there.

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
// How bright the sun is where water leans so far from the way in which it would throw it to the eye, squared. `rough`: what of the waves is smaller than a point, squared
in_both!(SHINE: shine(off, rough) 0.0009 / (0.0009 + 0.00084 * rough) * exp(-0.5 * off / (0.0009 + 0.00084 * rough)));
#[cfg(test)]
fn exp(power: f32) -> f32 {
    power.exp()
}

pub fn waves() -> String {
    format!("{VISIBLE}{SHINE}{WAVES}")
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
/// How much the water leans, in steps of .029, of which .00084 in `shine` is the square
vec2 leanAt(vec2 at, float time, float wide, out float rough) {
  const mat2 TURN = mat2(.46, .888, -.888, .46);
  vec2 lean = vec2(0.);
  float number = .075, speed = .5;
  rough = 0.;
  mat2 turned = mat2(1.);
  for (int i = 0; i < 5; i++) {
    turned = turned * TURN;
    float much = visible(wide, number);
    lean += much * (hills(turned * at * number + vec2(time * speed, 3.7 * float(i))) * turned);
    rough += 1. - much * much;
    number *= 1.9;
    speed *= 1.3;
  }
  return lean;
}
/// How bright the sun is in water that leans so, where `half_way` lies between the sun and the eye
float glintOf(vec3 half_way, vec2 lean, float rough) {
  vec2 off = .029 * lean + half_way.xy / half_way.z;
  return shine(dot(off, off), rough);
}
";

#[cfg(test)]
mod tests {
    use super::*;

    /// In the films that look at the sea from high up a third of the picture was white, in a grid of scales.
    #[test]
    fn from_high_up_the_sun_in_the_water_is_a_faint_shine_without_small_waves() {
        let numbers: [f32; 5] = std::array::from_fn(|k| 0.075 * 1.9f32.powi(k as i32));
        let brightest = |away: f32| {
            let point = away * 2.0 * 25f32.to_radians().tan() / 400.0;
            let wide = point * point * 3.0;
            (shine(0.0, numbers.iter().map(|&number| 1.0 - visible(wide, number).powi(2)).sum()), visible(wide, numbers[3]))
        };
        let ((near, of_waves), (far, of_these)) = (brightest(250.0), brightest(900.0));
        assert!(near > 0.4 && of_waves > 0.7, "{near} {of_waves}");
        assert!(far < 0.3 && of_these < 0.1, "{far} {of_these}");
    }
}
