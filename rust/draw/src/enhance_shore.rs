//! "Upscaled", pictures from step 2 on: along all water the ground is wet. It gets dark and smooth there, sand a little, earth becomes mud, and the edge of it is ragged; concrete and roads stay as they are. How wet it is at a corner
//! of the map follows from how far the water is and how high the corner lies above it, so a steep bank is dry. No rule of the game knows of it.

use crate::gl;

pub const UNIT: u32 = 12;
/// So many halves of a cell from the water it is dry, and so many steps of the map's heights above it. And so many below it: one sees the bed of a river through the water, which is as dark as its maker wanted without that.
const AWAY: u32 = 5;
const ABOVE: f32 = 7.0;
const BELOW: f32 = 8.0;

/// How wet each corner is, of 255. `level` has for each the height of the water above it, in steps of the map, and 0 where there is none. None if there is no water at all.
fn wetness(level: &[u8], heights: &[u8], columns: usize) -> Option<Vec<u8>> {
    if level.iter().all(|&level| level == 0) {
        return None;
    }
    // How far the nearest water is, and how high: first from the left and from below, then from the right and from above.
    let mut near: Vec<(u32, u8)> = level.iter().map(|&level| if level > 0 { (0, level) } else { (2 * AWAY, 0) }).collect();
    let rows = near.len() / columns;
    let mut pass = |at: usize, others: [(isize, bool, u32); 4]| {
        for (by, is_there, far) in others {
            if is_there {
                let (distance, level) = near[at.wrapping_add_signed(by)];
                if distance + far < near[at].0 {
                    near[at] = (distance + far, level);
                }
            }
        }
    };
    let across = columns as isize;
    for row in 0..rows {
        for column in 0..columns {
            let (left, right, below) = (column > 0, column + 1 < columns, row > 0);
            pass(row * columns + column, [(-1, left, 2), (-across, below, 2), (-across - 1, left && below, 3), (1 - across, right && below, 3)]);
        }
    }
    for row in (0..rows).rev() {
        for column in (0..columns).rev() {
            let (left, right, above) = (column > 0, column + 1 < columns, row + 1 < rows);
            pass(row * columns + column, [(1, right, 2), (across, above, 2), (across + 1, right && above, 3), (across - 1, left && above, 3)]);
        }
    }
    let wet = |(&(far, level), &height): (&(u32, u8), &u8)| {
        let rise = height as f32 - level as f32;
        (255.0 * (1.0 - far as f32 / AWAY as f32).max(0.0) * (1.0 - (rise / ABOVE).max(-rise / BELOW)).max(0.0)) as u8
    };
    Some(near.iter().zip(heights).map(wet).collect())
}

/// Onto the card, four corners beside each other in a texel.
pub fn on_card(level: &[u8], heights: &[u8], [columns, rows]: [u32; 2]) -> u32 {
    let Some(wet) = wetness(level, heights, columns as usize) else { return dry() };
    let points: Vec<[u8; 4]> =
        wet.chunks_exact(columns as usize).flat_map(|row| row.chunks(4).map(|four| std::array::from_fn(|k| *four.get(k).unwrap_or(&0)))).collect();
    texture(&points, [columns.div_ceil(4), rows])
}

/// For a map without water. Beside a texture there is nothing, which is 0; but where there is no texture at all a card may answer (0, 0, 0, 1), and each fourth corner would be wet.
pub fn dry() -> u32 {
    texture(&[[0; 4]], [1, 1])
}

fn texture(points: &[[u8; 4]], [wide, high]: [u32; 2]) -> u32 {
    let texture = gl::create_texture();
    gl::bind_texture(gl::TEXTURE_2D, texture);
    gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGBA8, wide, high);
    gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST);
    gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::NEAREST);
    gl::fill_texture(gl::TEXTURE_2D, 0, 0, 0, 0, wide, high, gl::RGBA, gl::UNSIGNED_BYTE, points.as_ptr().cast(), size_of_val(points));
    texture
}

pub const VERTEX_HEAD: &str = "
uniform sampler2D shore;
float wetAt(ivec2 at) { return texelFetch(shore, ivec2(at.x >> 2, at.y), 0)[at.x & 3]; }
";

/// `wet` as it was told. What gives way under a track drinks water too, and gets as dark as its bed: `pressed` in enhance_ground.rs.
pub const PIXEL: &str = "
void soak(inout Soil soil, float whose, float wet) {
  vec4 how = whose < 0. ? vec4(1., 1., 1., 0.) : texelFetch(classes, ivec2(4, int(whose)), 0);
  float much = min(1.7 * how.a, 1.) * (1. - soil.snow) * smoothstep(.05, .95, wet + .45 * ragged + .2 * (.5 - soil.height));
  soil.colour *= mix(vec3(1.), how.rgb * sqrt(how.rgb), much);
  soil.lean *= 1. - .6 * much;
}
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_flat_shore_is_wet_and_a_steep_bank_or_a_deep_bed_is_not() {
        // Water at a height of 20 in the first column of both rows, over ground as high as it and over deep ground: the lower one rises by a step for each cell, the upper one by thirty.
        let level = [20, 0, 0, 0, 20, 0, 0, 0];
        let heights = [20, 20, 21, 22, 5, 50, 80, 110];
        let wet = wetness(&level, &heights, 4).unwrap();
        assert_eq!(wet[0], 255);
        assert!(wet[1] > wet[2] && wet[2] > 0 && wet[3] == 0, "{wet:?}");
        assert_eq!(wet[4..], [0; 4]);
        assert_eq!(wetness(&[0; 8], &heights, 4), None);
    }
}
