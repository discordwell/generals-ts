//! How high each point of a surface lies, out of a picture of it.

use crate::kinds::Net;
use crate::larger::{RIM, cut, rimmed, smaller};
use crate::ops::T;

/// A height of 0 lies this many points below the middle, 255 as many above it.
pub const RELIEF_DEEPEST: f32 = 4.0;
/// What is wider than this is the model's own form and no relief.
const WIDEST: f32 = 12.0;

/// Half as wide and high as the picture: heights in points of itself, 128 = even. `normals` is a net that says for each point where it looks (red right, green down, blue towards us), such as 1x-PBRify_NormalV3: it
/// knows what is a seam or a rivet and what is only painted there. One height for each point is less to carry than a way, and light asks for the steps between them anyhow.
pub fn relief(width: usize, points: &[[u8; 4]], goes: [bool; 2], normals: &Net) -> Vec<u8> {
    let whole = T { w: width, h: points.len() / width, d: 3, v: points.iter().flat_map(|p| [0, 1, 2].map(|c| p[c] as f32 / 255.0)).collect() };
    let ways = cut(&normals.run(&rimmed(&smaller(&whole, 2), goes)), RIM);
    let (w, h) = (ways.w, ways.h);
    // How much it rises to the next point on the right, and to the next one below
    let rises: Vec<[f32; 2]> = ways
        .v
        .as_chunks::<3>()
        .0
        .iter()
        .map(|&[right, down, front]| {
            let front = (2.0 * front - 1.0).max(0.25);
            [-(2.0 * right - 1.0) / front, -(2.0 * down - 1.0) / front]
        })
        .collect();
    let beside = |at: usize, by: isize, size: usize, goes: bool| {
        let to = at as isize + by;
        if (0..size as isize).contains(&to) { Some(to as usize) } else { goes.then(|| to.rem_euclid(size as isize) as usize) }
    };
    // The heights that come nearest to all these steps, by going over them again and again (successive over-relaxation)
    let mut heights = vec![0.0f32; w * h];
    let even = 1.0 / (WIDEST * WIDEST);
    for _ in 0..80 {
        for y in 0..h {
            for x in 0..w {
                let at = y * w + x;
                let (mut sum, mut count) = (0.0, even);
                let mut add = |height: f32| {
                    sum += height;
                    count += 1.0;
                };
                if let Some(right) = beside(x, 1, w, goes[0]) {
                    add(heights[y * w + right] - rises[at][0]);
                }
                if let Some(left) = beside(x, -1, w, goes[0]) {
                    add(heights[y * w + left] + rises[y * w + left][0]);
                }
                if let Some(below) = beside(y, 1, h, goes[1]) {
                    add(heights[below * w + x] - rises[at][1]);
                }
                if let Some(above) = beside(y, -1, h, goes[1]) {
                    add(heights[above * w + x] + rises[above * w + x][1]);
                }
                heights[at] += 1.6 * (sum / count - heights[at]);
            }
        }
    }
    heights.iter().map(|height| (128.0 + height / RELIEF_DEEPEST * 127.0).clamp(0.0, 255.0) as u8).collect()
}
