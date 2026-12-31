//! Shadows, cut out in the stencil buffer as in the original: each mesh throws a volume, and wherever the picture lies inside of one it gets darker. The original makes the walls of a volume anew whenever a unit
//! turns. Here each edge of a mesh has a wall that lies folded, and the vertex shader pulls it out where light meets dark.

use crate::format::Plain;
use crate::gl;
use crate::pose::{Vector, add, cross, dot};
use crate::shader::{self, Program, Traits};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Shadows {
    None,
    Volumes,
}

fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn times(a: Vector, k: f32) -> Vector {
    a.map(|value| value * k)
}
fn unit(a: Vector) -> Vector {
    times(a, 1.0 / dot(a, a).sqrt())
}

/// getClampedLightPos: where the sun stands for a unit whose shadow must not get too long. `slope` is the tangent of its least height.
pub fn own_sun([x, y, z]: Vector, slope: f32) -> Vector {
    let least = (x * x + y * y).sqrt() * slope;
    [x, y, if z > least { z } else { least }]
}

/// How far this ball goes, away from the sun, until its highest point is on the ground. All of it goes as far.
pub fn end_of(ball: &[f32; 4], sun: Vector, ground: f32) -> Vector {
    let middle = [ball[0], ball[1], ball[2]];
    let top = ball[2] + ball[3];
    let far = (top - ground) / (sun[2] - top);
    add(middle, times(minus(middle, sun), if far > 0.0 { far } else { 0.0 }))
}

/// An end of an edge, once for each of the two sides that meet there: a side that turns away from the sun takes its end down to the ground, and so the edge between light and dark becomes a wall.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Rim {
    pub place: Vector,
    /// Of the side. None where nothing meets the other side of the edge, and that counts as dark.
    pub normal: Vector,
    /// The bone in the lower half, the number of the mesh in the upper one
    pub bone: u32,
    /// Of the mesh, above the place of the unit: all of a mesh goes as far as this has to until it is on the ground (`vectorScaleMax`).
    pub top: f32,
}
impl Plain for Rim {}

/// The walls that a mesh may throw, for all directions of the sun: four rims and two triangles for each edge. `buildSilhouette` and `constructVolume` of the original do it anew whenever a unit turns.
pub fn rims(places: &[Vector], corners: &[u32], bone: u32, top: f32, to: &mut (Vec<Rim>, Vec<u32>)) {
    rims_of(places, &same_places(places), corners, bone, top, to);
}

/// A number for each of these places. The same place can be several vertices.
pub fn same_places(places: &[Vector]) -> Vec<u32> {
    let bits = |at: u32| places[at as usize].map(|k| (k + 0.0).to_bits());
    let mut order: Vec<u32> = (0..places.len() as u32).collect();
    order.sort_unstable_by_key(|&at| bits(at));
    let mut numbers = vec![0; places.len()];
    let mut number = 0;
    for pair in order.windows(2) {
        number += (bits(pair[0]) != bits(pair[1])) as u32;
        numbers[pair[1] as usize] = number;
    }
    numbers
}

/// The same for whoever has these numbers already
pub fn rims_of(places: &[Vector], same: &[u32], corners: &[u32], bone: u32, top: f32, to: &mut (Vec<Rim>, Vec<u32>)) {
    let mut sides: Vec<(Vector, [u32; 3])> = Vec::with_capacity(corners.len() / 3);
    for triangle in corners.chunks_exact(3) {
        let points = [0, 1, 2].map(|k| places[triangle[k] as usize]);
        let normal = cross(minus(points[1], points[0]), minus(points[2], points[0]));
        if dot(normal, normal) > 0.0 {
            sides.push((unit(normal), [triangle[0], triangle[1], triangle[2]]));
        }
    }
    let key = |a: u32, b: u32| (same[a as usize] as u64) << 32 | same[b as usize] as u64;
    let mut open = std::collections::BTreeMap::new();
    let mut edges: Vec<(Vector, Vector, Vector, Vector)> = Vec::new();
    for &(normal, points) in &sides {
        for k in 0..3 {
            let (a, b) = (points[k], points[(k + 1) % 3]);
            // The neighbour goes along the edge the other way round.
            match open.remove(&key(b, a)) {
                Some(edge) => {
                    let edge: &mut (Vector, Vector, Vector, Vector) = &mut edges[edge];
                    edge.3 = normal;
                }
                None => {
                    open.insert(key(a, b), edges.len());
                    edges.push((places[a as usize], places[b as usize], normal, [0.0; 3]));
                }
            }
        }
    }
    let is_flat = |one: Vector, other: Vector| dot(one, other) > 0.99999;
    for (a, b, one, other) in edges.into_iter().filter(|&(_, _, one, other)| !is_flat(one, other)) {
        let first = to.0.len() as u32;
        to.0.extend([(a, one), (b, one), (b, other), (a, other)].map(|(place, normal)| Rim { place, normal, bone, top }));
        to.1.extend([0, 3, 2, 0, 2, 1].map(|k| first + k));
    }
}

/// Before the volumes, for whoever has nothing else in the stencil buffer
pub fn begin_volumes() {
    gl::stencil_mask(255);
    gl::clear(gl::STENCIL_BUFFER_BIT);
}

/// Counts them in the stencil buffer: front sides up, back sides down, and what is below 0 in the end becomes 0. (`setStencilPass`: the original draws the back sides behind all front ones, and stops at 0. What has no bottom, such as the
/// blades of a rotor, has rays that only come out of it.) `kept` is the mask of `W3DShadowManager`: the bits of the buffer that say whose units stand behind something, and those shine through without a shadow. Afterwards the
/// whole buffer is the number of shadows.
pub fn count_volumes(kept: u32, cover: &Program, draw: impl FnOnce()) {
    let kept = kept & 255;
    let clear = |bits: u32, compare: u32, reference: u32, mask: u32| {
        gl::stencil_mask(bits);
        gl::stencil_func(compare, reference as i32, mask);
        cover_picture(cover, gl::ZERO);
    };
    gl::enable(gl::STENCIL_TEST);
    gl::color_mask(0);
    gl::depth_mask(0);
    if kept & !HIDDEN != 0 {
        // Only where somebody is hidden the highest bit stays. (renderShadows: there it and those of a player are set.)
        clear(kept, gl::GEQUAL, HIDDEN, kept);
    }
    // A pile of vehicles throws a hundred shadows onto one point, a volume for each mesh. Few come out where none went in: so the upper quarter of the numbers is what is below 0.
    let (counts, below) = if kept == 0 { (255, 192) } else { (127, 96) };
    gl::stencil_mask(counts);
    gl::stencil_func(if kept == 0 { gl::ALWAYS } else { gl::NOTEQUAL }, HIDDEN as i32, HIDDEN);
    gl::disable(gl::CULL_FACE);
    gl::stencil_op_separate(gl::FRONT, gl::KEEP, gl::KEEP, gl::INCR_WRAP);
    gl::stencil_op_separate(gl::BACK, gl::KEEP, gl::KEEP, gl::DECR_WRAP);
    draw();
    clear(counts, gl::EQUAL, below, below);
    if kept != 0 {
        clear(255, gl::EQUAL, HIDDEN, HIDDEN);
    }
    gl::stencil_mask(255);
    gl::color_mask(gl::COLOUR);
    gl::disable(gl::STENCIL_TEST);
}
/// `PotentialOccluderBit`
const HIDDEN: u32 = 128;

/// Darkens what lies inside of one.
pub fn end_volumes(cover: &Program) {
    gl::enable(gl::STENCIL_TEST);
    gl::stencil_func(gl::NOTEQUAL, 0, 255);
    gl::enable(gl::BLEND);
    gl::blend_func(gl::DST_COLOR, gl::ZERO);
    cover_picture(cover, gl::KEEP);
    gl::disable(gl::STENCIL_TEST);
}

/// All of the picture, and what happens to the stencil buffer where its test says yes
fn cover_picture(cover: &Program, act: u32) {
    gl::stencil_op_separate(gl::FRONT_AND_BACK, gl::KEEP, gl::KEEP, act);
    gl::disable(gl::DEPTH_TEST);
    gl::disable(gl::CULL_FACE);
    gl::use_program(cover.number);
    gl::draw_arrays(gl::TRIANGLES, 0, 3);
    gl::enable(gl::DEPTH_TEST);
}

/// In the colour of a shadow
pub fn cover() -> Program {
    let vertex = "void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }";
    shader::build(Traits(0), vertex, "out vec4 pixel; void main() { pixel = vec4(shade.rgb, 1.); }")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_box_has_a_wall_for_each_edge() {
        let places: Vec<Vector> = (0..8).map(|corner| [0, 1, 2].map(|k| (corner >> k & 1) as f32)).collect();
        let quads = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
        let corners: Vec<u32> = quads.iter().flat_map(|q| [q[0], q[1], q[2], q[0], q[2], q[3]]).collect();
        let mut to = (Vec::new(), Vec::new());
        rims(&places, &corners, 0, 1.0, &mut to);
        // Not for the one across each of its sides, where light never meets dark.
        assert_eq!((to.0.len(), to.1.len()), (12 * 4, 12 * 6));
        assert!(to.0.iter().all(|rim| rim.normal != [0.0; 3]));
        // A single triangle has nothing on the other side of its edges.
        rims(&places, &corners[..3], 0, 1.0, &mut to);
        assert_eq!(to.0[12 * 4..].iter().filter(|rim| rim.normal == [0.0; 3]).count(), 6);
    }

    #[test]
    fn a_shadow_ends_on_the_ground() {
        let sun = own_sun([-10000.0, 0.0, 5000.0], 1.0);
        assert_eq!(sun, [-10000.0, 0.0, 10000.0]);
        // The top, 10 above the middle, is on the ground when the middle is 10 below it.
        let end = end_of(&[0.0, 0.0, 10.0, 10.0], sun, 0.0);
        assert!((end[0] - 20.0).abs() < 0.1 && end[1] == 0.0 && (end[2] + 10.0).abs() < 0.1, "{end:?}");
    }
}
