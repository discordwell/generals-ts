//! "Upscaled", light from step 1 on: what the ground throws up. What looks down has its light from there, in the colour of what lies below: sand, grass, snow, water. Without it aircraft were black from below, and a film, or whoever
//! sees one bank, shows them from there. It is one more sun for our own models (`LIT` in enhance_light.rs), which are darker below than the original's: so it is right for bridges, arches and roofs too. A wall, and whatever looks up,
//! has none of it.

use crate::gl;
use crate::ground::Head;
use crate::pose::Vector;

/// Of a texel of `Below` in cells: about as much of the ground as somebody sees who flies low
const STEP: usize = 8;
/// What water throws up is the sky's.
pub const WATER: Vector = [0.34, 0.42, 0.46];
/// Ground of which nobody says what it is
const UNKNOWN: Vector = [0.5, 0.45, 0.38];
/// How strong it is: so aircraft are on average as bright from below as in the original.
const STRENGTH: f32 = 1.3;
/// How much of its colour is lost on the way
const GREY: f32 = 0.3;
/// Air and sky shine from the sides too: so dark ground throws up more than it has, and snow less. So bright is what comes from there, and so much of all it is.
const AIR: [f32; 2] = [0.55, 0.5];

/// Texture units of their own, behind those of all others
pub const COLOURS: u32 = 17;
pub const HEIGHTS: u32 = 18;

/// The colours of a map's ground, seen from above and very soft
#[derive(Default)]
pub struct Below {
    pub texture: u32,
    /// How much of it each step of the world is, and where the world's middle lies in it
    pub place: [f32; 4],
}

impl Below {
    /// `colour`: of the cell with this number, none where nobody knows it
    pub fn of(colour: impl Fn(usize) -> Option<Vector>, head: &Head) -> Below {
        let (size, points) = softly(colour, [head.columns as usize - 1, head.rows as usize - 1]);
        let ([wide, high], border) = (size.map(|size| 1.0 / (STEP * size) as f32), head.border as f32);
        Below { texture: gl::soft(size.map(|size| size as u32), &points), place: [wide / head.cell, high / head.cell, border * wide, border * high] }
    }
    pub fn free(&mut self) {
        gl::delete_texture(std::mem::take(&mut self.texture));
    }
}

/// How many texels there are each way, and the colour of each, which is that of all its cells together
fn softly(colour: impl Fn(usize) -> Option<Vector>, cells: [usize; 2]) -> ([usize; 2], Vec<[u8; 4]>) {
    let size = cells.map(|count| count.div_ceil(STEP));
    let texel = |at: usize| {
        let ([left, low], mut sum, mut count) = ([at % size[0] * STEP, at / size[0] * STEP], [0.0; 3], 0.0);
        for row in low..(low + STEP).min(cells[1]) {
            for column in left..(left + STEP).min(cells[0]) {
                let own = colour(row * cells[0] + column).unwrap_or(UNKNOWN);
                sum = std::array::from_fn(|k| sum[k] + own[k]);
                count += 1.0;
            }
        }
        let mean = sum.map(|k: f32| k / count);
        let bright = (0.3 * mean[0] + 0.59 * mean[1] + 0.11 * mean[2]).max(0.02);
        let shown = (bright + (AIR[0] - bright) * AIR[1]) / bright;
        let [r, g, b] = mean.map(|k| (255.0 * shown * (k + (bright - k) * GREY)) as u8);
        [r, g, b, 255]
    };
    (size, (0..size[0] * size[1]).map(texel).collect())
}

/// What level ground throws up in this light, where its colour is white
pub fn thrown([r, g, b]: Vector) -> [f32; 4] {
    [STRENGTH * r, STRENGTH * g, STRENGTH * b, 0.0]
}

/// For a corner at `spot`. Near the ground there is ever less of it: what stands there throws its own shade on it.
pub const VERTEX: &str = "
uniform sampler2D belowColours;
uniform sampler2D belowHeights;
vec3 fromBelow(vec3 spot) {
  float high = spot.z - texelFetch(belowHeights, ivec2(spot.xy / ground.y + ground.x), 0).a * 255. * ground.z;
  return textureLod(belowColours, spot.xy * belowPlace.xy + belowPlace.zw, 0.).rgb * belowLight.rgb * (high * high / (high * high + 100.));
}
";

#[cfg(test)]
mod tests {
    use super::*;

    /// Aircraft were black from below, over sand as over snow.
    #[test]
    fn what_flies_has_light_from_below_in_the_colour_of_the_ground() {
        const WIDE: usize = 41;
        let (sand, snow) = ([0.8, 0.6, 0.4], [0.9, 0.93, 1.0]);
        let ([across, up], points) = softly(|cell| (cell % WIDE < 32).then_some(if cell % WIDE < 16 { sand } else { snow }), [WIDE, 20]);
        assert_eq!((across, up, points.len()), (6, 3, 18));
        let [light, ..] = thrown([0.9; 3]);
        let over = |column: usize| points[across + column].map(|k| k as f32 / 255.0 * light);
        let ([r, _, b, _], [.., blue, _]) = (over(0), over(2));
        assert!(r > 0.5 && r > b + 0.2 && blue > 0.8, "{r} {b} {blue}");
        assert!(points.iter().all(|point| point[..3].iter().all(|&k| k > 90)));
    }
}
