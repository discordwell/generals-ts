//! Shadows, cut out in the stencil buffer as in the original: each mesh throws a volume, and wherever the picture lies inside of one it gets darker. The original makes the walls of a volume anew whenever a unit
//! turns. Here each edge of a mesh has a wall that lies folded, and the vertex shader pulls it out where light meets dark.

use crate::format::{CASTS, Unit};
use crate::gl;
use crate::pose::{Vector, add, cross, dot};
use crate::shader::{self, Program, Traits};
use crate::store::List;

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

/// In winter our sun stands lower than the map's (`enhance_snow::LOW`), but not for who flies: in a film the shadow of a bomber lay on the sky, which is a model too. `high`: the tangent of the height where the map has it.
pub fn as_on_the_map(units: &mut [Unit], high: f32, flies: impl Fn(&Unit) -> bool) {
    units.iter_mut().filter(|unit| unit.marks & CASTS != 0 && flies(unit)).for_each(|unit| unit.sun = unit.sun.max(high));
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

/// An edge and the two sides that meet there: a side that turns away from the sun takes it down to the ground, and so the edge between light and dark becomes a wall. Three texels, out of which the shader makes the wall's corners.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Edge {
    pub from: Vector,
    /// Of the mesh, above the place of the unit, in halves of a step, rounded up: all of a mesh goes as far as this has to until it is on the ground (`vectorScaleMax`).
    pub top: i32,
    pub to: Vector,
    /// The same once more, since a corner reads only its own end
    pub top_there: i32,
    /// Of both sides, 32767 for 1. None where nothing meets the other side of the edge, and that counts as dark.
    pub normals: [[i16; 3]; 2],
    /// The bone in the lower half, the number of the mesh in the upper one
    pub bone: u32,
}

/// The walls of all models
pub struct Walls(List<Edge>);

/// So many edges has a row of their table.
pub const A_ROW: usize = 682;

impl Default for Walls {
    fn default() -> Walls {
        Walls(List::new(A_ROW))
    }
}

impl Walls {
    pub fn count(&self) -> u32 {
        self.0.count() as u32
    }
    /// So many wait for the card.
    pub fn waiting(&self) -> usize {
        self.0.waiting()
    }
    pub fn add(&mut self, edges: Vec<Edge>) -> Span {
        let walls = edges.len() as u32;
        (self.0.add(edges) as u32, walls)
    }
    pub fn send(&mut self) {
        self.0.send();
    }
    pub fn give_back(&mut self) {
        self.0.give_back();
    }
    pub fn texture(&self) -> u32 {
        self.0.texture()
    }
    pub fn bytes(&self) -> [usize; 2] {
        self.0.bytes()
    }
}

/// The first wall among those of all models, and how many there are
pub type Span = (u32, u32);

/// So many walls are drawn at once. Their corners have the same numbers each time, so there is one short list of these.
const AT_ONCE: u32 = 16_000;

/// That list, for the array that is bound
pub fn corners() -> u32 {
    let list: Vec<u16> = (0..AT_ONCE).flat_map(|wall| [0, 3, 2, 0, 2, 1].map(|k| (4 * wall + k) as u16)).collect();
    let buffer = gl::create_buffer();
    gl::bind_buffer(gl::ELEMENT_ARRAY_BUFFER, buffer);
    gl::buffer_size(gl::ELEMENT_ARRAY_BUFFER, size_of_val(&list[..]) as u32, gl::STATIC_DRAW);
    gl::buffer_sub_data(gl::ELEMENT_ARRAY_BUFFER, 0, &list);
    buffer
}

/// Draws these walls for so many units.
pub fn draw(program: &Program, (first, walls): Span, units: u32) {
    for at in (0..walls).step_by(AT_ONCE as usize) {
        gl::uniform1i(program.first, (first + at) as i32);
        gl::draw_elements_instanced(gl::TRIANGLES, 6 * AT_ONCE.min(walls - at), gl::UNSIGNED_SHORT, 0, units);
    }
}

/// A mesh of a model that throws a shadow
#[derive(Clone, Copy, Debug)]
pub struct Cast {
    /// As in `Edge`
    pub bone: u32,
    pub top: f32,
    pub walls: Span,
}

/// The walls that a mesh may throw, for all directions of the sun. `buildSilhouette` and `constructVolume` of the original do it anew whenever a unit turns.
pub fn edges(places: &[Vector], corners: &[u32], bone: u32, top: f32) -> Vec<Edge> {
    edges_of(places, &same_places(places), corners, bone, top)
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

/// `MAX_POLYGON_NEIGHBORS`
const SIDES: usize = 3;

/// A triangle of a mesh. Its corners are numbers of places.
struct Side {
    corners: [u32; 3],
    places: [Vector; 3],
    /// None if it has no size
    normal: Vector,
    /// The number of each neighbour, and along which edge it lies: the one that begins at this corner
    neighbours: [Option<(usize, usize)>; SIDES],
}

/// Along which edge of the one the other lies, if they are neighbours: two that share two corners, go along their edge in opposite ways and do not lie back to back. (`W3DShadowGeometryMesh::buildPolygonNeighbors`)
fn shared_edge(one: &Side, other: &Side) -> Option<usize> {
    // Whether it goes on from one corner to the other, or back
    let goes_back = |from: usize, to: usize| (to < from) != (to.abs_diff(from) == 2);
    let (mut first, mut second): (Option<[usize; 2]>, Option<usize>) = (None, None);
    for a in 0..3 {
        for b in (0..3).filter(|&b| one.corners[a] == other.corners[b]) {
            match (first, second) {
                (None, _) => first = Some([a, b]),
                (Some([from, there]), None) => {
                    if goes_back(from, a) != goes_back(there, b) && (dot(one.normal, other.normal) + 1.0).abs() > 0.01 {
                        second = Some(a);
                    }
                }
                _ => (first, second) = (None, None), // the same triangle from behind
            }
        }
    }
    let ([from, _], to) = (first?, second?);
    Some(if to == from + 1 { from } else { to })
}

/// The same for whoever has these numbers already. Which triangle is whose neighbour is settled as in the original, also where more than two meet at an edge: each has three at most, the first ones of the mesh, and only who has
/// fewer looks for edges at which nobody is. So such a mesh throws the same shadow, with the same holes in it.
pub fn edges_of(places: &[Vector], same: &[u32], corners: &[u32], bone: u32, top: f32) -> Vec<Edge> {
    let mut sides: Vec<Side> = corners
        .chunks_exact(3)
        .map(|triangle| {
            let points = [0, 1, 2].map(|k| places[triangle[k] as usize]);
            let normal = cross(minus(points[1], points[0]), minus(points[2], points[0]));
            Side {
                corners: [0, 1, 2].map(|k| same[triangle[k] as usize]),
                places: points,
                normal: if dot(normal, normal) > 0.0 { unit(normal) } else { [0.0; 3] },
                neighbours: [None; SIDES],
            }
        })
        .collect();
    // The triangles at each place, in their order
    let mut meeting: Vec<(u32, usize)> = sides.iter().enumerate().flat_map(|(number, side)| side.corners.map(|corner| (corner, number))).collect();
    meeting.sort_unstable();
    meeting.dedup();
    let mut others: Vec<usize> = Vec::new();
    for number in 0..sides.len() {
        others.clear();
        for corner in sides[number].corners {
            let first = meeting.partition_point(|&(at, _)| at < corner);
            others.extend(meeting[first..].iter().take_while(|&&(at, _)| at == corner).map(|&(_, other)| other).filter(|&other| other != number));
        }
        others.sort_unstable();
        others.dedup();
        let mut neighbours = [None; SIDES];
        let found = others.iter().filter_map(|&other| Some((other, shared_edge(&sides[number], &sides[other])?)));
        neighbours.iter_mut().zip(found).for_each(|(place, one)| *place = Some(one));
        sides[number].neighbours = neighbours;
    }

    // Only what lies in one plane needs no wall. Light can also part between two faces that are bent by a tenth of a degree, and without that wall a bright slit runs through the shadow, a long one where somebody flies.
    let is_flat = |one: Vector, other: Vector| {
        let bend = cross(one, other);
        dot(one, other) > 0.0 && dot(bend, bend) < 1e-10
    };
    let (mut all, top) = (Vec::new(), (top * 2.0).ceil() as i32);
    let mut wall = |side: &Side, edge: usize, other: Vector| {
        let (a, b, one) = (side.places[edge], side.places[(edge + 1) % 3], side.normal);
        if is_flat(one, other) {
            return;
        }
        let normals = [one, other].map(|normal| normal.map(|k| (k * 32767.0) as i16));
        all.push(Edge { from: a, top, to: b, top_there: top, normals, bone });
    };
    for (number, side) in sides.iter().enumerate() {
        // `buildSilhouette`: the one that comes first looks at both.
        for &(other, edge) in side.neighbours.iter().flatten().filter(|&&(other, _)| other > number) {
            wall(side, edge, sides[other].normal);
        }
        if side.neighbours.contains(&None) {
            for edge in (0..3).filter(|edge| !side.neighbours.iter().flatten().any(|(_, at)| at == edge)) {
                wall(side, edge, [0.0; 3]);
            }
        }
    }
    all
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

    fn is_open(edge: &Edge) -> bool {
        edge.normals.contains(&[0; 3])
    }

    #[test]
    fn who_flies_throws_his_shadow_where_the_map_has_it() {
        let unit = |x: f32, marks: u8| Unit { place: [x, 0.0, 0.0], marks, sun: 0.1, ..Unit::default() };
        // A house, a bomber, and a man below a parachute, whose row has another number there
        let mut units = [unit(0.0, CASTS), unit(1.0, CASTS), unit(1.0, 0)];
        as_on_the_map(&mut units, 0.9, |unit| unit.place[0] > 0.0);
        assert_eq!(units.map(|unit| unit.sun), [0.1, 0.9, 0.1]);
    }

    #[test]
    fn a_box_has_a_wall_for_each_edge() {
        let places: Vec<Vector> = (0..8).map(|corner| [0, 1, 2].map(|k| (corner >> k & 1) as f32)).collect();
        let quads = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
        let corners: Vec<u32> = quads.iter().flat_map(|q| [q[0], q[1], q[2], q[0], q[2], q[3]]).collect();
        let walls = edges(&places, &corners, 0, 1.0);
        // Not for the one across each of its sides, where light never meets dark.
        assert_eq!(walls.len(), 12);
        assert!(!walls.iter().any(is_open));
        // A single triangle has nothing on the other side of its edges.
        assert_eq!(edges(&places, &corners[..3], 0, 1.0).iter().filter(|edge| is_open(edge)).count(), 3);
    }

    /// A wall that does not know how high its mesh is ends above the ground. With a limit of 2,048 what hangs thousands away in the scene of a mission had such walls.
    #[test]
    fn a_wall_knows_its_mesh_however_high_it_is() {
        for top in [0.0, -5.3, 20.1, 2100.2, 13_000.3] {
            let walls = edges(&[[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]], &[0, 1, 2], 0, top);
            assert!(!walls.is_empty() && walls.iter().all(|edge| edge.top == edge.top_there && (0.0..=0.5).contains(&(edge.top as f32 / 2.0 - top))), "{top}");
        }
    }

    #[test]
    fn who_has_three_neighbours_has_no_open_edge() {
        // Four triangles stand on one edge, and the first one goes along it the other way than the others: it has all of them for neighbours, and nobody asks any more who is at its two other edges.
        let places: Vec<Vector> = vec![[0.0; 3], [1.0, 0.0, 0.0], [0.5, 1.0, 0.0], [0.5, 0.0, 1.0], [0.5, -1.0, 0.5], [0.5, -1.0, -1.0]];
        let walls = edges(&places, &[0, 1, 2, 1, 0, 3, 1, 0, 4, 1, 0, 5], 0, 1.0);
        // Three walls between it and the others, and two open edges of each of these
        assert_eq!((walls.len(), walls.iter().filter(|edge| is_open(edge)).count()), (3 + 6, 6));
        // Two that lie back to back are none, so each has its own three edges.
        assert_eq!(edges(&places, &[0, 1, 2, 0, 2, 1], 0, 1.0).len(), 6);
    }

    #[test]
    fn what_the_card_has_is_counted_and_not_kept_here() {
        let places: Vec<Vector> = (0..3).map(|corner| [(corner & 1) as f32, (corner >> 1) as f32, 0.0]).collect();
        let (mut all, three) = (Walls::default(), edges(&places, &[0, 1, 2], 7, 1.0));
        for at in 0..400 {
            assert_eq!(all.add(three.clone()), (3 * at, 3));
        }
        all.send();
        assert!(all.waiting() < A_ROW);
        assert_eq!(all.add(three), (1200, 3));
    }

    #[test]
    fn a_slight_bend_has_a_wall() {
        // A roof of two sides, so flat that the cosine between them is above 0.99999
        let places = [[0.0, 0.0, 0.0], [0.0, 1.0, 0.0], [-1.0, 0.0, -0.002], [1.0, 0.0, -0.002]];
        let walls = edges(&places, &[0, 1, 2, 1, 0, 3], 0, 1.0);
        // Four at its outer edges, and one along its ridge, which both sides know
        assert_eq!((walls.len(), walls.iter().filter(|edge| is_open(edge)).count()), (5, 4));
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
