//! Shadows, by either of two ways that look the same from above. The original cuts them out in the stencil buffer: each mesh throws a volume, and wherever the picture lies inside of one it gets darker. The other way
//! draws all that throws a shadow once more, as the sun sees it, and whatever lies farther from the sun than that is dark. docs/rust-draw.md has what both cost.

use crate::format::Plain;
use crate::gl;
use crate::pose::{Vector, add, cross, dot};
use crate::shader::{self, Program, Traits};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Shadows {
    None,
    Map,
    Volumes,
}

/// Points along one side of the map
const SIZE: u32 = 2048;
/// So high above the ground something can still throw a shadow into the picture.
const HIGHEST: f32 = 400.0;

pub struct ShadowMap {
    texture: u32,
    framebuffer: u32,
}

/// What the sun sees: rows of a matrix, and how it looks at a place
#[derive(Clone, Copy, Default)]
pub struct SunView {
    pub rows: [[f32; 4]; 4],
    axes: [Vector; 3],
    place: Vector,
    middle: [f32; 2],
    half: [f32; 2],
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

impl SunView {
    /// Holds all of the ground that the camera sees. The sun has a place, as in the original, so its rays are not quite parallel. `planes` are the sides of what the camera sees: left, right, below, above.
    pub fn of(sun: Vector, eye: Vector, right: Vector, planes: &[[f32; 4]; 6], heights: [f32; 2], far: f32) -> SunView {
        let normal = |side: usize| [planes[side][0], planes[side][1], planes[side][2]];
        let mut seen: Vec<Vector> = Vec::with_capacity(8);
        for (a, b) in [(0, 2), (2, 1), (1, 3), (3, 0)] {
            let ray = unit(cross(normal(b), normal(a)));
            for z in heights {
                // Where it meets this height, if it goes down and the camera stands above
                let way = if z >= eye[2] { 0.0 } else { (z - eye[2]) / ray[2] };
                seen.push(add(eye, times(ray, if ray[2] >= 0.0 || way > far { far } else { way })));
            }
        }
        let center = times(seen.iter().fold([0.0; 3], |sum, &point| add(sum, point)), 1.0 / seen.len() as f32);
        let forward = unit(minus(center, sun));
        // Turned as the camera is, so that the wide side of the picture takes the width of the map.
        let across = unit(cross(cross(forward, right), forward));
        let axes = [across, cross(across, forward), forward];
        let mut view = SunView { rows: [[0.0; 4]; 4], axes, place: sun, middle: [0.0; 2], half: [0.0; 2] };
        for k in 0..2 {
            let (least, most) = seen
                .iter()
                .map(|&point| view.at(point)[k])
                .fold((f32::MAX, f32::MIN), |(least, most), value| (if value < least { value } else { least }, if value > most { value } else { most }));
            // A size that changes in steps and a middle on whole points keep the edges of the shadows still while the camera moves.
            let step = 1.0 / 1024.0;
            view.half[k] = ((most - least) * 0.5 / step + 0.5).ceil() * step;
            let point = 2.0 * view.half[k] / SIZE as f32;
            view.middle[k] = ((least + most) * 0.5 / point).round_ties_even() * point;
        }
        let distance = dot(minus(center, sun), forward);
        let reach = far + 2.0 * HIGHEST;
        let (near, far) = (if distance > reach { distance - reach } else { 1.0 }, distance + reach);
        let row = |axis: Vector, k: f32, plus: Vector| {
            let axis = add(times(axis, k), plus);
            [axis[0], axis[1], axis[2], -dot(axis, sun)]
        };
        let side = |k: usize| row(axes[k], 1.0 / view.half[k], times(forward, -view.middle[k] / view.half[k]));
        view.rows = [side(0), side(1), row(forward, (far + near) / (far - near), [0.0; 3]), row(forward, 1.0, [0.0; 3])];
        view.rows[2][3] -= 2.0 * far * near / (far - near);
        view
    }

    /// Where a place is as the sun sees it, for one step forward, and how far away
    fn at(&self, point: Vector) -> [f32; 3] {
        let way = minus(point, self.place);
        let far = dot(way, self.axes[2]);
        [dot(way, self.axes[0]) / far, dot(way, self.axes[1]) / far, far]
    }

    /// Whether the shadow of what lies in this ball can fall into the picture
    pub fn sees(&self, ball: &[f32; 4]) -> bool {
        let [x, y, far] = self.at([ball[0], ball[1], ball[2]]);
        let radius = ball[3] / far;
        (x - self.middle[0]).abs() < self.half[0] + radius && (y - self.middle[1]).abs() < self.half[1] + radius
    }
}

impl ShadowMap {
    pub fn new() -> ShadowMap {
        let texture = gl::create_texture();
        gl::active_texture(gl::TEXTURE0 + shader::SHADOW);
        gl::bind_texture(gl::TEXTURE_2D, texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::DEPTH_COMPONENT24, SIZE, SIZE);
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, gl::LINEAR),
            (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
            (gl::TEXTURE_WRAP_S, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_WRAP_T, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_COMPARE_MODE, gl::COMPARE_REF_TO_TEXTURE),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D, name, value);
        }
        ShadowMap { texture, framebuffer: gl::create_depth_framebuffer(texture) }
    }

    /// What is drawn from here on goes into the map.
    pub fn begin(&self) {
        gl::active_texture(gl::TEXTURE0 + shader::SHADOW);
        gl::bind_texture(gl::TEXTURE_2D, 0);
        gl::bind_framebuffer(self.framebuffer);
        gl::viewport(0, 0, SIZE as i32, SIZE as i32);
        gl::enable(gl::DEPTH_TEST);
        gl::depth_func(gl::LEQUAL);
        gl::depth_mask(1);
        gl::clear(gl::DEPTH_BUFFER_BIT);
        gl::disable(gl::CULL_FACE);
        gl::enable(gl::POLYGON_OFFSET_FILL);
        gl::polygon_offset(1.5, 4.0);
    }

    pub fn end(&self) {
        gl::disable(gl::POLYGON_OFFSET_FILL);
        gl::bind_framebuffer(0);
        gl::active_texture(gl::TEXTURE0 + shader::SHADOW);
        gl::bind_texture(gl::TEXTURE_2D, self.texture);
    }
}

impl Default for ShadowMap {
    fn default() -> ShadowMap {
        ShadowMap::new()
    }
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
}
impl Plain for Rim {}

/// The walls that a mesh may throw, for all directions of the sun: four rims and two triangles for each edge. `buildSilhouette` and `constructVolume` of the original do it anew whenever a unit turns.
pub fn rims(places: &[Vector], corners: &[u32], bone: u32, to: &mut (Vec<Rim>, Vec<u32>)) {
    let mut sides: Vec<(Vector, [Vector; 3])> = Vec::with_capacity(corners.len() / 3);
    for triangle in corners.chunks_exact(3) {
        let points = [0, 1, 2].map(|k| places[triangle[k] as usize]);
        let normal = cross(minus(points[1], points[0]), minus(points[2], points[0]));
        if dot(normal, normal) > 0.0 {
            sides.push((unit(normal), points));
        }
    }
    // Both ends of an edge as the bits of their places: the same place can be several vertices.
    let key = |a: Vector, b: Vector| (a.map(|k| (k + 0.0).to_bits()), b.map(|k| (k + 0.0).to_bits()));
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
                    edges.push((a, b, normal, [0.0; 3]));
                }
            }
        }
    }
    for (a, b, one, other) in edges {
        let first = to.0.len() as u32;
        to.0.extend([(a, one), (b, one), (b, other), (a, other)].map(|(place, normal)| Rim { place, normal, bone }));
        to.1.extend([0, 3, 2, 0, 2, 1].map(|k| first + k));
    }
}

/// Draws the volumes into the stencil buffer: front sides count up, back sides down.
pub fn begin_volumes() {
    gl::enable(gl::STENCIL_TEST);
    gl::stencil_mask(255);
    gl::clear(gl::STENCIL_BUFFER_BIT);
    gl::color_mask(0);
    gl::depth_mask(0);
    gl::disable(gl::CULL_FACE);
    gl::stencil_func(gl::ALWAYS, 0, 255);
    gl::stencil_op_separate(gl::FRONT, gl::KEEP, gl::KEEP, gl::INCR_WRAP);
    gl::stencil_op_separate(gl::BACK, gl::KEEP, gl::KEEP, gl::DECR_WRAP);
}

/// Darkens what lies inside of one.
pub fn end_volumes(program: &Program) {
    gl::color_mask(1);
    gl::stencil_func(gl::NOTEQUAL, 0, 255);
    for side in [gl::FRONT, gl::BACK] {
        gl::stencil_op_separate(side, gl::KEEP, gl::KEEP, gl::KEEP);
    }
    gl::disable(gl::DEPTH_TEST);
    gl::use_program(program.number);
    gl::blend_func(gl::DST_COLOR, gl::ZERO);
    gl::draw_arrays(gl::TRIANGLES, 0, 3);
    gl::enable(gl::DEPTH_TEST);
    gl::disable(gl::STENCIL_TEST);
}

pub fn darkening() -> Program {
    let vertex = "void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }";
    shader::build(Traits(0), vertex, "out vec4 pixel; void main() { pixel = vec4(shade.rgb, 1.); }")
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A camera above the origin that looks straight down on a square, 100 wide where it meets the ground
    #[test]
    fn the_map_holds_what_the_camera_sees() {
        let (eye, k) = ([0.0, 0.0, 100.0], std::f32::consts::FRAC_1_SQRT_2);
        let slope = 0.5 / (0.25f32 + 1.0).sqrt();
        let down = -1.0 / (0.25f32 + 1.0).sqrt();
        let side = |x: f32, y: f32| [x * -down, y * -down, -slope, slope * eye[2]];
        let planes = [side(1.0, 0.0), side(-1.0, 0.0), side(0.0, 1.0), side(0.0, -1.0), [0.0; 4], [0.0; 4]];
        let view = SunView::of([5000.0 * k, 0.0, 9000.0], eye, [1.0, 0.0, 0.0], &planes, [0.0, 10.0], 3000.0);
        for (x, y, is_seen) in [(0.0, 0.0, true), (49.0, 49.0, true), (-49.0, 49.0, true), (120.0, 0.0, false), (0.0, -120.0, false)] {
            assert_eq!(view.sees(&[x, y, 0.0, 0.0]), is_seen, "{x} {y}");
        }
        assert!(view.sees(&[80.0, 0.0, 0.0, 40.0]));
        // The rows of the matrix say the same as `sees`.
        let clip = |row: usize, p: Vector| dot([view.rows[row][0], view.rows[row][1], view.rows[row][2]], p) + view.rows[row][3];
        let corner = [49.0, -49.0, 0.0];
        assert!((0..3).all(|row| (clip(row, corner) / clip(3, corner)).abs() < 1.0));
        assert!(clip(1, [0.0, -120.0, 0.0]).abs() > clip(3, [0.0, -120.0, 0.0]));
    }

    #[test]
    fn a_box_has_a_wall_for_each_edge() {
        let places: Vec<Vector> = (0..8).map(|corner| [0, 1, 2].map(|k| (corner >> k & 1) as f32)).collect();
        let quads = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
        let corners: Vec<u32> = quads.iter().flat_map(|q| [q[0], q[1], q[2], q[0], q[2], q[3]]).collect();
        let mut to = (Vec::new(), Vec::new());
        rims(&places, &corners, 0, &mut to);
        // 12 edges of the box and one across each of its sides
        assert_eq!((to.0.len(), to.1.len()), (18 * 4, 18 * 6));
        assert!(to.0.iter().all(|rim| rim.normal != [0.0; 3]));
        rims(&places, &corners[..3], 0, &mut to);
        assert_eq!(to.0[18 * 4..].iter().filter(|rim| rim.normal == [0.0; 3]).count(), 6);
    }
}
