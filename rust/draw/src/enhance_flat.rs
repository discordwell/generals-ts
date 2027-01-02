//! "Upscaled", pictures from step 2 on: the way of a place of the map into the pictures that are drawn before each picture of what lies on the ground: tracks (enhance_tracks.rs), holes (enhance_holes.rs), the shade of trees and trodden
//! places (enhance_green.rs).
//!
//! It is the camera's own way, for places that all lie equally high: so each of them has about as many points there as on the screen. Ground that lies higher or lower lands a little beside, and the flatter one looks the farther. So the
//! height is the middle one of all ground in the lower half of the screen, and the picture grows by what of the ground that one sees would else lie beyond its rim.

use crate::enhance_light::Sheet;
use crate::gl;
use crate::ground::Ground;
use crate::pose::{Vector, cross, dot};
use crate::scene::View;

/// The picture shows so much more than the camera does, for ground that lies higher or lower than where somebody has looked.
const WIDER: f32 = 1.16;
/// So many looks each way are followed until they meet the ground.
const LOOKS: usize = 5;
/// It grows by so much at most, or all in it would get coarse for one cliff that stands beside the camera. What lies farther out is not there.
const MOST: f32 = 2.0;
/// The ground is hardly ever steeper than this.
const STEEP: f32 = 1.5;
/// Farther away nobody sees what lies on the ground.
const FAR: f32 = 12_000.0;
/// So high the camera is above that height at least.
const ABOVE: f32 = 5.0;

/// The rows that lead from a place of the map into the picture: x, y and by what both are divided, for its column, its row and 1
pub(crate) fn flattened(view: &View, ground: &Ground) -> [[f32; 4]; 3] {
    way(view, |x, y| ground.height_at(x, y))
}

/// Before something is drawn into one of them: it is empty. Its outermost points stay so, since whoever asks for a place beyond its rim gets what is there: a mark would be drawn out from it all over the screen.
pub(crate) fn begin(sheet: &Sheet) {
    let [width, height] = sheet.size;
    gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
    gl::viewport(0, 0, width, height);
    gl::color_mask(gl::COLOUR | gl::ALPHA);
    gl::clear_color(0.0, 0.0, 0.0, 0.0);
    gl::clear(gl::COLOR_BUFFER_BIT);
    gl::scissor(1, 1, (width - 2).max(0), (height - 2).max(0));
    gl::enable(gl::SCISSOR_TEST);
    gl::disable(gl::DEPTH_TEST);
    gl::disable(gl::CULL_FACE);
    gl::enable(gl::BLEND);
}
pub(crate) fn end() {
    gl::color_mask(gl::COLOUR);
    gl::disable(gl::BLEND);
    gl::disable(gl::SCISSOR_TEST);
}

fn way(view: &View, height: impl Fn(f32, f32) -> f32) -> [[f32; 4]; 3] {
    let (eye, [across, up, _, away]) = (view.eye, view.camera);
    let axis = |row: [f32; 4]| [row[0], row[1], row[2]];
    // The ground that is seen at this place of the screen, from its lower left corner on
    let seen = |at: usize| {
        let [x, y] = [at % LOOKS, at / LOOKS].map(|k| 2.0 * k as f32 / (LOOKS - 1) as f32 - 1.0);
        let [a, b] = [(across, x), (up, y)].map(|(row, k)| std::array::from_fn(|i| row[i] - k * away[i]));
        let look: Vector = cross(a, b);
        meets(eye, look.map(|k| k / dot(look, axis(away))), &height)
    };
    let seen: [Option<Vector>; LOOKS * LOOKS] = std::array::from_fn(seen);
    let mut heights: Vec<f32> = seen[..LOOKS * LOOKS.div_ceil(2)].iter().flatten().map(|place| place[2]).filter(|&high| high < eye[2] - ABOVE).collect();
    heights.sort_by(f32::total_cmp);
    let level = heights.get(heights.len() / 2).copied().unwrap_or_else(|| height(eye[0], eye[1]).min(eye[2] - ABOVE));
    // Who looks upwards would have ground before him behind him, if it lay that low. So the picture is the one of somebody who looks straight ahead.
    let (up, away) = if away[2] > 0.0 {
        let (far, tall) = (away[0].hypot(away[1]).max(0.001), dot(axis(up), axis(up)).sqrt());
        let [x, y] = [away[0] / far, away[1] / far];
        ([0.0, 0.0, tall, -tall * eye[2]], [x, y, 0.0, -x * eye[0] - y * eye[1]])
    } else {
        (up, away)
    };
    let [across, up, away] = [across, up, away].map(|row| [row[0], row[1], row[2] * level + row[3], 0.0]);
    let mut rims = [[-1.0f32, 1.0]; 2];
    for [x, y, _] in seen.into_iter().flatten() {
        let [x, y, far] = [across, up, away].map(|row| dot(axis(row), [x, y, 1.0]));
        for (rim, at) in rims.iter_mut().zip([x / far, y / far]).filter(|_| far > 0.0) {
            *rim = [rim[0].min(at).max(-MOST), rim[1].max(at).min(MOST)];
        }
    }
    let fitted = |row: [f32; 4], [low, high]: [f32; 2]| std::array::from_fn(|i| (row[i] - 0.5 * (low + high) * away[i]) / (0.5 * (high - low) * WIDER));
    [fitted(across, rims[0]), fitted(up, rims[1]), away]
}

/// Where somebody who looks this way first meets the ground, from above: a camera of a film may stand in a hill.
fn meets(eye: Vector, look: Vector, height: &impl Fn(f32, f32) -> f32) -> Option<Vector> {
    let at = |far: f32| -> Vector { std::array::from_fn(|k| eye[k] + far * look[k]) };
    let above = |far: f32| at(far)[2] - height(at(far)[0], at(far)[1]);
    let falls = STEEP * look[0].hypot(look[1]) - look[2];
    let (mut far, mut high) = (0.0, above(0.0));
    while falls > 0.0 && far < FAR {
        let next = far + (high / falls).max(1.0 + 0.01 * far);
        let there = above(next);
        if high > 0.0 && there <= 0.0 {
            return Some(at(far + (next - far) * high / (high - there)));
        }
        (far, high) = (next, there);
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A plain, and behind it a mountain with a valley beside it
    fn land(x: f32, y: f32) -> f32 {
        20.0 + ((y - 900.0) * 0.8).clamp(0.0, 400.0) * if x < 600.0 { 1.0 } else { -0.05 }
    }

    /// Of the ground that one sees, in looks that lie close together, where each place lies in the picture
    fn all(view: &View, height: fn(f32, f32) -> f32) -> Vec<([f32; 2], [f32; 2])> {
        let way = way(view, height);
        let forward = [0, 1, 2].map(|k| view.camera[3][k]);
        let wide = [0, 1].map(|k| dot([0, 1, 2].map(|i| view.camera[k][i]), [0, 1, 2].map(|i| view.camera[k][i])).sqrt());
        let mut all = Vec::new();
        for at in 0..41 * 41 {
            let [x, y] = [at % 41, at / 41].map(|k| k as f32 / 20.0 - 1.0);
            let look = std::array::from_fn(|k| forward[k] + view.right[k] * x / wide[0] + view.up[k] * y / wide[1]);
            if let Some([a, b, _]) = meets(view.eye, look, &height) {
                let [u, v, far] = way.map(|row| dot([row[0], row[1], row[2]], [a, b, 1.0]));
                assert!(far > 0.0);
                all.push(([x, y], [u / far, v / far]));
            }
        }
        all
    }

    #[test]
    fn what_lies_on_level_ground_has_its_place_on_the_screen() {
        let view = View::look([500.0, 0.0, 300.0], [500.0, 300.0, 20.0], [1600, 900], 1.0, 0.0);
        let all = all(&view, |_, _| 20.0);
        assert_eq!(all.len(), 41 * 41);
        let beside = all.iter().flat_map(|(screen, picture)| [0, 1].map(|k| (screen[k] - WIDER * picture[k]).abs())).fold(0.0, f32::max);
        assert!(beside < 0.01, "{beside}");
    }

    /// A mark on the snow ran down the screen as stripes, one picture had it and the next one not: the middle of a flat look had met the mountain, and the plain lay as if it were as high as that.
    #[test]
    fn all_ground_that_is_seen_lies_in_the_picture_however_flat_one_looks() {
        for aims in [-120.0, -40.0, -20.0, -5.0, 0.0, 5.0, 30.0, 60.0] {
            for turn in [-0.6f32, 0.0, 0.4] {
                let view = View::look([500.0, 0.0, 60.0], [500.0 + 200.0 * turn.sin(), 200.0 * turn.cos(), 60.0 + aims], [1600, 900], 1.0, 0.0);
                let all = all(&view, land);
                assert!(all.len() > 50, "{aims} {turn} {}", all.len());
                assert!(all.iter().all(|(_, picture)| picture.iter().all(|k| k.abs() < 1.0)), "{aims} {turn}");
            }
        }
    }
}
