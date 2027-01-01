//! The tracks and tyres of vehicles that we have modelled ourselves (docs/own-models.md): the picture on a mesh whose name ends in `_left` or `_right` goes on as far as that side of the vehicle does over the ground, so what touches the
//! ground stands still on it, in a turn as well. How long the picture is there and how far the sides lie apart is read out of the mesh.

use std::collections::BTreeMap;

use crate::pose::{Vector, cross, dot};

/// In the highest byte of `Corner::choice`
pub const LEFT: u32 = 1;

/// Who is farther away than this from where he was has not driven there. `LEAP` of framepacer.ts
const LEAP: f32 = 50.0;
/// This part of a track or a wheel, from below, lies on the ground.
const GROUND: f32 = 0.2;

fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

/// What the meshes of a vehicle say of its two sides
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Sides {
    /// Half of how far they lie apart
    pub half: f32,
    /// How much of the width of its picture comes to a step ahead on the lower side, which lies on the ground: of the left one and of the right one
    pub along: [f32; 2],
}

/// None if nothing of it is the side of a vehicle. `side_of` says for each corner 0 or which one it is.
pub fn sides(places: &[Vector], normals: &[Vector], coordinates: &[[f32; 2]], corners: &[u32], side_of: impl Fn(usize) -> u32) -> Option<Sides> {
    let (mut sum, mut weight) = ([0.0; 2], [0.0; 2]);
    let (mut apart, mut count) = (0.0, 0.0);
    let faces = || corners.chunks_exact(3).map(|t| [0, 1, 2].map(|k| t[k] as usize)).filter(|t| (LEFT..=LEFT + 1).contains(&side_of(t[0])));
    // The inner side of a track's upper run looks down too, and its picture goes the other way: only what lies on the ground counts.
    let (least, most) = faces().flatten().fold((f32::MAX, f32::MIN), |(least, most), corner| (least.min(places[corner][2]), most.max(places[corner][2])));
    let ground = least + GROUND * (most - least);
    for [a, b, c] in faces() {
        let side = side_of(a);
        let (one, other) = (minus(places[b], places[a]), minus(places[c], places[a]));
        let normal = cross(one, other);
        let twice = dot(normal, normal);
        apart += places[a][1].abs();
        count += 1.0;
        // Where it looks say its directions, and not the order of its corners: a track may be a thin band that is seen from both sides.
        let down = -[a, b, c].iter().map(|&corner| normals[corner][2]).sum::<f32>() * twice.sqrt();
        if down <= 0.0 || twice <= 0.0 || [a, b, c].iter().any(|&corner| places[corner][2] > ground) {
            continue;
        }
        let (du, dv) = (coordinates[b][0] - coordinates[a][0], coordinates[c][0] - coordinates[a][0]);
        // How much the picture's width goes on for a step ahead along this face, which may bend upwards
        let level = (1.0 - normal[0] * normal[0] / twice).max(1e-3).sqrt();
        let ahead = (du * cross(other, normal)[0] + dv * cross(normal, one)[0]) / twice / level;
        let at = (side - LEFT) as usize;
        sum[at] += ahead * down;
        weight[at] += down;
    }
    (count > 0.0).then(|| Sides { half: apart / count, along: [0, 1].map(|k| if weight[k] > 0.0 { sum[k] / weight[k] } else { 0.0 }) })
}

struct Driven {
    place: Vector,
    /// Where it looks, along the ground
    ahead: [f32; 2],
    /// How far each side has gone
    ways: [f32; 2],
}

/// How far the sides of each vehicle have gone
#[derive(Default)]
pub struct Drives(BTreeMap<u32, Driven>);

impl Drives {
    /// The row for the card: how far the left and the right side have gone, and how far since the frame before.
    pub fn go_on(&mut self, number: u32, place: Vector, ahead: Vector, half: f32) -> [f32; 4] {
        let length = (ahead[0] * ahead[0] + ahead[1] * ahead[1]).sqrt();
        let ahead = if length > 1e-6 { [ahead[0] / length, ahead[1] / length] } else { [1.0, 0.0] };
        let driven = self.0.entry(number).or_insert(Driven { place, ahead, ways: [0.0; 2] });
        let way = minus(place, driven.place);
        let middle = way[0] * ahead[0] + way[1] * ahead[1];
        let turn = (driven.ahead[0] * ahead[1] - driven.ahead[1] * ahead[0]).atan2(driven.ahead[0] * ahead[0] + driven.ahead[1] * ahead[1]);
        let steps = if dot(way, way) > LEAP * LEAP { [0.0; 2] } else { [middle - turn * half, middle + turn * half] };
        let ways = [0, 1].map(|k| driven.ways[k] + steps[k]);
        *driven = Driven { place, ahead, ways };
        [ways[0], ways[1], steps[0], steps[1]]
    }
    /// Those that are no longer there
    pub fn forget(&mut self, is_there: impl Fn(u32) -> bool) {
        self.0.retain(|&number, _| is_there(number));
    }
}

/// In `UNIT` of shader.rs: what touches the ground stays where it is.
pub const DRIVEN: &str = "
  uint side = choice >> 24;
  if (side != 0u) {
    uvec4 ways = texelFetch(men, ivec2((unit.x & 255u) * 3u, unit.x >> 8), 0);
    coordinate.x += coordinates.z * (uintBitsToFloat(ways[side - 1u]) - (1. - eye.w) * uintBitsToFloat(ways[side + 1u]));
  }
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_lies_on_the_ground_stands_still_on_it() {
        // The lower side of a track on the left, 4 long, with its picture once along it from the front to the back
        let places = [[2.0, 3.0, 0.0], [-2.0, 3.0, 0.0], [2.0, 4.0, 0.0]];
        let coordinates = [[0.0, 0.0], [1.0, 0.0], [0.0, 1.0]];
        let Sides { half, along } = sides(&places, &[[0.0, 0.0, -1.0]; 3], &coordinates, &[0, 1, 2], |_| LEFT).unwrap();
        assert!(half == 3.0 && (along[0] + 0.25).abs() < 1e-6, "{half} {along:?}");
        // It goes 1 ahead: what was under 0.5 ahead of its middle is now under 0.5 behind it, with the same point of the picture.
        let mut drives = Drives::default();
        drives.go_on(7, [10.0, 0.0, 0.0], [1.0, 0.0, 0.0], half);
        let [left, right, ..] = drives.go_on(7, [11.0, 0.0, 0.0], [1.0, 0.0, 0.0], half);
        assert_eq!([left, right], [1.0, 1.0]);
        let point = |x: f32, way: f32| 0.5 - x / 4.0 + along[0] * way;
        assert!((point(0.5, 0.0) - point(-0.5, left)).abs() < 1e-6);
    }

    #[test]
    fn a_track_with_an_inner_side_runs_as_well() {
        // The lower run as above, its front end that bends upwards, and over it the inner side of the upper one, where the picture comes back
        let places = [
            [2.0, 3.0, 0.0],
            [-2.0, 3.0, 0.0],
            [2.0, 4.0, 0.0],
            [2.0, 3.0, 2.0],
            [-2.0, 3.0, 2.0],
            [2.0, 4.0, 2.0],
            [2.4, 3.0, 0.3],
            [2.0, 3.0, 0.0],
            [2.4, 4.0, 0.3],
        ];
        let coordinates = [[0.0, 0.0], [1.0, 0.0], [0.0, 1.0], [1.0, 0.0], [0.0, 0.0], [1.0, 1.0], [-0.125, 0.0], [0.0, 0.0], [-0.125, 1.0]];
        let Sides { along, .. } = sides(&places, &[[0.0, 0.0, -1.0]; 9], &coordinates, &[0, 1, 2, 3, 4, 5, 6, 7, 8], |_| LEFT).unwrap();
        assert!((along[0] + 0.25).abs() < 1e-6, "{along:?}");
    }

    #[test]
    fn on_the_spot_both_sides_go_against_each_other() {
        let mut drives = Drives::default();
        drives.go_on(7, [0.0; 3], [1.0, 0.0, 0.0], 5.0);
        let [left, right, ..] = drives.go_on(7, [0.0; 3], [0.0, 1.0, 0.0], 5.0);
        let quarter = 5.0 * std::f32::consts::FRAC_PI_2;
        assert!((left + quarter).abs() < 1e-4 && (right - quarter).abs() < 1e-4, "{left} {right}");
    }
}
