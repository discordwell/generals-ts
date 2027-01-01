//! Rounder shapes: what was meant to be round, a wheel, a barrel, a dome, a helmet, gets more faces, which lie on the curve that the normals tell of (curved PN triangles, Vlachos and others, 2001).
//!
//! - **What is hard stays hard:** two sides belong to one curve only if the file has the same normals on both and if the angle between them is not too large. An edge between two curves goes along both of them, so the
//!   rim of a wheel becomes a circle and stays a rim.
//! - **What is flat stays as it is**, and gets no more faces. The normals that bend are made anew with a weight for how large each side is, or a wide plate would swell beside its narrow bevel.
//! - **Nothing gets larger:** the old corners go inwards as far as the middles of the sides come out, so that each side is on average where it was.
//! - **No cracks:** an edge is one curve, whoever meets there: other sides, other pictures, other meshes. One on which corners of others lie stays straight.
//!
//! It works on a model as it is drawn, and only when somebody wants it: enhance_shapes.rs.

use std::collections::{BTreeMap, BTreeSet};

use crate::enhance_relief::{Reliefs, raise};
use crate::model::{Batch, Geometry, Model, Vertex};
use crate::pose::{Pose, Vector, add, cross, dot, rotate};
use crate::shadow::{Rim, rims_of, same_places};

/// How far a model of each fineness may be from its curves, in steps of the world. A vehicle is about 20 long, and a step is 4 points of the picture where one usually plays.
pub const FINE: [f32; 2] = [0.08, 0.02];

/// The cosine of the largest angle between two sides of one curve: a wheel of six sides is meant to be round, a box is not.
const HARD: f32 = 0.42;
/// Of the largest angle between the normals of the file that count as the same
const SAME: f32 = 0.985;
/// Of the largest angle between a side and the curve at its corner. A cone has a point.
const POINTED: f32 = 0.64;
/// Of the largest angle by which the rim of a curve may turn at a corner of it: a wheel of five sides, and not a square
const TURNING: f32 = 0.26;
/// The tangents of the least angle at which an edge begins to bend, and of the largest one towards a point
const LEANING: [f32; 2] = [0.035, 0.47];
/// An edge that is so many times as long as the one that goes on behind its end bends less at this end, and from the second one on not at all: a wall beside its bevel.
const LONGER: [f32; 2] = [1.7, 3.0];
/// It bends at one end by so many times as much as at the other one at most.
const UNEVEN: f32 = 2.2;
/// A direction in which nobody builds: whoever is near is near along it too, and few others are.
const NOBODYS: Vector = [0.577, 0.613, 0.539];
/// Corners that lie so near are one.
const NEAR: f32 = 0.003;
/// A curve that leaves its chord by less than this part of its length, or by less than this, is straight.
const STRAIGHT: [f32; 2] = [0.004, 0.012];
/// Nothing reaches further out of the box around the model than by this part of its longest side, or this.
pub const OUTSIDE: [f32; 2] = [0.01, 0.25];
/// A side is cut into 4 at most so many times.
const MOST_CUTS: u8 = 3;
/// Places on a side are counted in these: the three of a place add up to it.
const WHOLE: u32 = 64;

/// A vertex with what one of a skin between two bones needs: it goes with both. `Vertex::bone` has the second one in its upper half if `Round::is_soft`.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Bent {
    pub vertex: Vertex,
    /// As the second bone has it
    pub place: Vector,
    /// 127 for 1
    pub normal: [i8; 3],
    /// How much the second one holds it: 255 for 1
    pub hold: u8,
}

/// First and count among the indices
pub type Span = (u32, u32);

/// The last of the levels of `Round` has the reliefs of enhance_relief.rs on it.
pub const RELIEF: usize = FINE.len();

/// A model in all its finenesses
pub struct Round {
    pub vertices: Vec<Bent>,
    pub indices: Vec<u32>,
    /// Of each batch, for each fineness, and then with its reliefs
    pub spans: Vec<[Span; RELIEF + 1]>,
    pub rims: (Vec<Rim>, Vec<u32>),
    pub walls: [Span; RELIEF + 1],
    /// How far the plain model is from its curves, and then that of each fineness
    pub errors: [f32; 1 + FINE.len()],
    /// Some of its vertices go with two bones.
    pub is_soft: bool,
}

fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn times(a: Vector, k: f32) -> Vector {
    a.map(|value| value * k)
}
fn length(a: Vector) -> f32 {
    dot(a, a).sqrt()
}
/// None for what has no direction
fn unit(a: Vector) -> Option<Vector> {
    let length = length(a);
    if length > 1e-12 { Some(times(a, 1.0 / length)) } else { None }
}
fn middle(a: Vector, b: Vector) -> Vector {
    times(add(a, b), 0.5)
}
fn least(a: f32, b: f32) -> f32 {
    if b < a { b } else { a }
}
fn most(a: f32, b: f32) -> f32 {
    if b > a { b } else { a }
}

/// Where a point of the model lies as this bone has it
pub fn on_bone(bone: &Pose, place: Vector) -> Vector {
    turned_back(bone, minus(place, bone.place))
}
pub fn turned_back(bone: &Pose, way: Vector) -> Vector {
    let [x, y, z, w] = bone.turn;
    rotate([-x, -y, -z, w], way)
}

/// Which ones belong together
struct Union(Vec<usize>);
impl Union {
    fn new(count: usize) -> Union {
        Union((0..count).collect())
    }
    fn of(&mut self, mut at: usize) -> usize {
        while self.0[at] != at {
            self.0[at] = self.0[self.0[at]];
            at = self.0[at];
        }
        at
    }
    fn join(&mut self, a: usize, b: usize) {
        let (a, b) = (self.of(a), self.of(b));
        self.0[a.max(b)] = a.min(b);
    }
}

struct Side {
    batch: usize,
    /// Among the vertices of the model
    corners: [usize; 3],
    normal: Vector,
    /// 0 for one that is no more than a line
    area: f32,
    /// Whatever bends about it bends in its plane.
    is_flat: bool,
}

struct Edge {
    /// The lower one first: whoever draws it, it is the same to the last bit.
    ends: [usize; 2],
    /// How it leaves each end beside the straight way, for a way of length 1
    by: [Vector; 2],
    controls: [Vector; 2],
    is_straight: bool,
    /// How far its middle is from the middle of its chord
    bulge: f32,
}

impl Edge {
    fn at(&self, points: &[Vector], part: u32) -> Vector {
        let [a, b] = self.ends.map(|end| points[end]);
        let t = part as f32 / WHOLE as f32;
        let s = 1.0 - t;
        if self.is_straight {
            return add(times(a, s), times(b, t));
        }
        let [c, d] = self.controls;
        add(add(times(a, s * s * s), times(c, 3.0 * s * s * t)), add(times(d, 3.0 * s * t * t), times(b, t * t * t)))
    }
    /// Leaves its ends beside the straight way by these.
    fn lean(&mut self, by: [Vector; 2], points: &[Vector]) {
        self.by = by;
        let [a, b] = self.ends.map(|end| points[end]);
        let long = length(minus(b, a));
        let control = |from: Vector, way: Vector, by: Vector| {
            // As far as a circle wants it
            let cosine = 1.0 / (1.0 + dot(by, by)).sqrt();
            add(from, times(add(times(way, 1.0 / long), by), long * cosine * 2.0 / (3.0 * (1.0 + cosine))))
        };
        self.controls = [control(a, minus(b, a), by[0]), control(b, minus(a, b), by[1])];
        self.bulge = length(minus(self.at(points, WHOLE / 2), middle(a, b)));
        if !(self.bulge >= most(STRAIGHT[0] * long, STRAIGHT[1])) {
            self.is_straight = true;
            self.bulge = 0.0;
        }
    }
    /// How many times it has to be halved until nothing of it is farther from the curve than this
    fn cuts(&self, tolerance: f32) -> u8 {
        let mut far = if self.is_straight { 0.0 } else { self.bulge };
        let mut cuts = 0;
        while far > tolerance && cuts < MOST_CUTS {
            far *= 0.25;
            cuts += 1;
        }
        cuts
    }
}

/// How a curve stands at one of its corners
#[derive(Clone, Copy, PartialEq, Debug)]
enum Stand {
    /// Its direction outwards
    Round(Vector),
    /// Only one flat side of it is there, so it says nothing of how the curve ends.
    Free(Vector),
    /// It has a point, and no direction.
    Point,
    /// Its rim turns sharply.
    Corner,
}
impl Stand {
    fn up(&self) -> Option<Vector> {
        match *self {
            Stand::Round(up) | Stand::Free(up) => Some(up),
            _ => None,
        }
    }
}

/// How an edge leaves one of its ends: away from the straight way by this, for a way of length 1
#[derive(Clone, Copy, PartialEq)]
enum Lean {
    By(Vector),
    Flat,
    Free,
    Point,
}

/// Three edges meet at a side: which edge, and from which of its corners it goes
type Meeting = ([usize; 2], usize, usize);

/// The curves of a model, whatever fineness is wanted.
pub struct Curves<'a> {
    vertices: &'a [Vertex],
    /// At rest, the bones that vertices count among
    bones: Vec<Pose>,
    /// Of each vertex, at rest, in the model
    normals: Vec<Vector>,
    point_of: Vec<usize>,
    /// Vertices that lie in one place are one point. They have gone inwards by now.
    points: Vec<Vector>,
    /// Where they were
    old_points: Vec<Vector>,
    has_moved: Vec<bool>,
    sides: Vec<Side>,
    edges: Vec<Edge>,
    /// Of each side the edge from each corner to the next
    edges_of: Vec<[usize; 3]>,
    /// The bone and the mesh of those that throw shadows, and how high they are, as in `Rim`
    casters: BTreeMap<u32, f32>,
}

impl<'a> Curves<'a> {
    pub fn of(model: &Model, geometry: &'a Geometry) -> Curves<'a> {
        let indices = |batch: &crate::model::Batch| &geometry.indices[batch.first as usize..(batch.first + batch.count) as usize];
        let all = || model.batches.iter().flat_map(indices).copied();
        let start = all().min().unwrap_or(0) as usize;
        let vertices = &geometry.vertices[start..all().max().map_or(start, |last| last as usize + 1)];
        let rest = model.pose(0, 0.0);
        let bones: Vec<Pose> = model.seen.iter().map(|&bone| rest[bone as usize]).collect();
        let places: Vec<Vector> =
            vertices.iter().map(|vertex| add(bones[vertex.bone as usize].place, rotate(bones[vertex.bone as usize].turn, vertex.place))).collect();
        let normals =
            vertices.iter().map(|vertex| unit(rotate(bones[vertex.bone as usize].turn, vertex.normal.map(|k| k as f32))).unwrap_or_default()).collect();
        let mut sides: Vec<Side> = Vec::with_capacity(all().count() / 3);
        for (batch, own) in model.batches.iter().enumerate() {
            sides.extend(indices(own).chunks_exact(3).map(|corners| Side {
                batch,
                corners: [0, 1, 2].map(|k| corners[k] as usize - start),
                normal: [0.0; 3],
                area: 0.0,
                is_flat: false,
            }));
        }
        let (first, count) = model.walls;
        let casters = geometry.rims.1[first as usize..(first + count) as usize]
            .iter()
            .map(|&rim| &geometry.rims.0[rim as usize])
            .map(|rim| (rim.bone, rim.top))
            .collect();
        let (point_of, points) = weld(&places);
        for side in &mut sides {
            let [a, b, c] = side.corners.map(|corner| points[point_of[corner]]);
            let across = cross(minus(b, a), minus(c, a));
            let longest = [minus(b, a), minus(c, b), minus(a, c)].map(|way| dot(way, way)).into_iter().fold(0.0, most);
            if length(across) > 1e-4 * longest && longest > 0.0 {
                side.normal = times(across, 1.0 / length(across));
                side.area = 0.5 * length(across);
            }
        }
        let has_moved = vec![false; points.len()];
        let mut curves = Curves {
            vertices,
            bones,
            normals,
            point_of,
            old_points: points.clone(),
            points,
            has_moved,
            sides,
            edges: Vec::new(),
            edges_of: Vec::new(),
            casters,
        };
        curves.find_edges();
        curves
    }

    fn point(&self, side: usize, corner: usize) -> usize {
        self.point_of[self.sides[side].corners[corner % 3]]
    }

    fn find_edges(&mut self) {
        // Each edge with the sides that meet there: which one, and from which of its corners it goes.
        let mut all: Vec<Meeting> = Vec::with_capacity(3 * self.sides.len());
        for side in 0..self.sides.len() {
            for k in 0..3 {
                let (a, b) = (self.point(side, k), self.point(side, k + 1));
                all.push(([a.min(b), a.max(b)], side, k));
            }
        }
        all.sort_unstable();
        self.edges_of = vec![[0; 3]; self.sides.len()];
        let meetings: Vec<&[Meeting]> = all.chunk_by(|a, b| a.0 == b.0).collect();

        // Corners of sides that belong to one curve
        let mut fans = Union::new(3 * self.sides.len());
        for meeting in &meetings {
            self.join_curves(meeting, &mut fans);
        }
        let fan_of: Vec<usize> = (0..3 * self.sides.len()).map(|corner| fans.of(corner)).collect();
        let weight: Vec<f32> = (0..fan_of.len()).map(|corner| self.weight(corner / 3, corner % 3)).collect();
        let stands = self.stand(&fan_of, &weight);
        for (side, fans) in self.sides.iter_mut().zip(fan_of.chunks_exact(3)) {
            side.is_flat = fans.iter().all(|&fan| stands[fan].up().is_some_and(|up| dot(up, side.normal) > 0.9994));
        }

        for (number, meeting) in meetings.iter().enumerate() {
            for &(_, side, k) in *meeting {
                self.edges_of[side][k] = number;
            }
            let is_line = meeting.iter().any(|&(_, side, _)| self.sides[side].area == 0.0);
            self.edges.push(Edge {
                ends: meeting[0].0,
                by: [[0.0; 3]; 2],
                controls: [[0.0; 3]; 2],
                is_straight: is_line || meeting[0].0[0] == meeting[0].0[1],
                bulge: 0.0,
            });
        }
        // At both ends the curves that meet there. The same one can be there twice, with another picture.
        let standing: Vec<[Vec<usize>; 2]> = meetings
            .iter()
            .map(|meeting| {
                [0, 1].map(|end| {
                    let corner = |&(ends, side, k): &Meeting| if self.point(side, k) == ends[end] { 3 * side + k } else { 3 * side + (k + 1) % 3 };
                    let mut all: Vec<usize> = Vec::new();
                    for fan in meeting.iter().map(|one| fan_of[corner(one)]) {
                        let is_same =
                            |other: &usize| stands[*other] == stands[fan] || stands[*other].up().zip(stands[fan].up()).is_some_and(|(a, b)| dot(a, b) > SAME);
                        if !all.iter().any(is_same) {
                            all.push(fan);
                        }
                    }
                    all
                })
            })
            .collect();
        let is_fixed = self.find_loose_ends(&meetings);
        self.bend(&meetings, &standing, &stands);
        let ups: Vec<Option<Vector>> = stands.iter().map(Stand::up).collect();
        self.go_inwards(&fan_of, &ups, &weight, &is_fixed);
        self.bend(&meetings, &standing, &stands);
        self.stay_inside();
        for _ in 0..8 {
            if !self.unfold() {
                break;
            }
        }
    }

    /// How each curve stands at each of its corners, by the number of the fan of sides there
    fn stand(&self, fan_of: &[usize], weight: &[f32]) -> Vec<Stand> {
        let mut ups = vec![[0.0; 3]; fan_of.len()];
        for (corner, &fan) in fan_of.iter().enumerate() {
            ups[fan] = add(ups[fan], times(self.sides[corner / 3].normal, weight[corner]));
        }
        let ups: Vec<Option<Vector>> = ups.into_iter().map(unit).collect();
        // The least cosine between the curve and one of its sides, and the ways along which its rim goes on: edges with one of its sides only
        let mut steepest = vec![1.0f32; fan_of.len()];
        let mut rims: Vec<Vec<usize>> = vec![Vec::new(); fan_of.len()];
        for (corner, &fan) in fan_of.iter().enumerate() {
            let side = &self.sides[corner / 3];
            if side.area > 0.0 {
                steepest[fan] = least(steepest[fan], ups[fan].map_or(-1.0, |up| dot(up, side.normal)));
            }
            for other in [self.point(corner / 3, corner % 3 + 1), self.point(corner / 3, corner % 3 + 2)] {
                match rims[fan].iter().position(|&there| there == other) {
                    Some(at) => _ = rims[fan].swap_remove(at),
                    None => rims[fan].push(other),
                }
            }
        }
        (0..fan_of.len())
            .map(|fan| {
                let Some(up) = ups[fan] else { return Stand::Point };
                let from = self.points[self.point_of[self.sides[fan / 3].corners[fan % 3]]];
                match (steepest[fan], &rims[fan][..]) {
                    (steepest, _) if steepest < POINTED => Stand::Point,
                    (steepest, [_, ..]) if steepest > 0.9994 => Stand::Free(up),
                    (_, &[one, other]) => {
                        let [one, other] = [one, other].map(|end| unit(minus(self.points[end], from)).unwrap_or_default());
                        if -dot(one, other) < TURNING { Stand::Corner } else { Stand::Round(up) }
                    }
                    _ => Stand::Round(up),
                }
            })
            .collect()
    }

    /// How much a side says about the direction of a curve at its corner
    fn weight(&self, side: usize, corner: usize) -> f32 {
        let [a, b, c] = [0, 1, 2].map(|k| self.points[self.point(side, corner + k)]);
        match (unit(minus(b, a)), unit(minus(c, a))) {
            (Some(one), Some(other)) if self.sides[side].area > 0.0 => {
                let cosine = most(-1.0, least(1.0, dot(one, other)));
                cosine.acos() * self.sides[side].area
            }
            _ => 0.0,
        }
    }

    /// Two sides that meet at this edge belong to one curve if nothing says that it is a hard one. Where more than two meet, those that go on straightest.
    fn join_curves(&self, meeting: &[Meeting], fans: &mut Union) {
        let mut pairs: Vec<(f32, usize, usize)> = Vec::new();
        for (i, &(_, one, k)) in meeting.iter().enumerate() {
            for (j, &(_, other, l)) in meeting.iter().enumerate().skip(i + 1) {
                let (first, second) = (&self.sides[one], &self.sides[other]);
                let straight = dot(first.normal, second.normal);
                // Neighbours go along their edge in opposite directions.
                if first.area == 0.0 || second.area == 0.0 || straight < HARD || self.point(one, k) != self.point(other, l + 1) {
                    continue;
                }
                let is_same = |a: usize, b: usize| dot(self.normals[self.sides[one].corners[a % 3]], self.normals[self.sides[other].corners[b % 3]]) > SAME;
                if is_same(k, l + 1) && is_same(k + 1, l) {
                    pairs.push((straight, i, j));
                }
            }
        }
        pairs.sort_by(|a, b| b.0.total_cmp(&a.0));
        let mut is_taken = vec![false; meeting.len()];
        for (_, i, j) in pairs {
            if is_taken[i] || is_taken[j] {
                continue;
            }
            (is_taken[i], is_taken[j]) = (true, true);
            let ((_, one, k), (_, other, l)) = (meeting[i], meeting[j]);
            fans.join(3 * one + k, 3 * other + (l + 1) % 3);
            fans.join(3 * one + (k + 1) % 3, 3 * other + l);
        }
    }

    /// Edges with one side only, on which corners of others lie, stay straight, and so do those of the others. True for each point that has to stay where it is.
    fn find_loose_ends(&mut self, meetings: &[&[Meeting]]) -> Vec<bool> {
        let mut is_fixed = vec![false; self.points.len()];
        // The same side can be there twice, with another picture.
        let is_open = |meeting: &[Meeting]| meeting.iter().all(|&(_, side, k)| self.point(side, k) == self.point(meeting[0].1, meeting[0].2));
        let open: Vec<usize> = (0..meetings.len()).filter(|&edge| self.edges[edge].ends[0] != self.edges[edge].ends[1] && is_open(meetings[edge])).collect();
        let mut corners: Vec<usize> = open.iter().flat_map(|&edge| self.edges[edge].ends).collect();
        corners.sort_unstable();
        corners.dedup();
        // In the order along a direction, so that each edge only looks at those beside it
        let along = |point: usize| dot(self.points[point], NOBODYS);
        corners.sort_by(|&a, &b| along(a).total_cmp(&along(b)));
        let mut straight: Vec<usize> = Vec::new();
        for &edge in &open {
            let [a, b] = self.edges[edge].ends.map(|end| self.points[end]);
            let [low, high] = self.edges[edge].ends.map(along);
            let [low, high] = [least(low, high) - 0.05, most(low, high) + 0.05];
            let way = minus(b, a);
            let long = length(way);
            // From 0 to 1 if it lies on it
            let on = |point: usize| {
                let from = minus(self.points[point], a);
                let part = dot(from, way) / (long * long);
                let off = minus(from, times(way, part));
                (dot(off, off) < 0.02 * 0.02 && part > -1e-3 && part < 1.001).then_some(part)
            };
            let beside = &corners[corners.partition_point(|&point| along(point) < low)..corners.partition_point(|&point| along(point) <= high)];
            let there: Vec<usize> = beside.iter().copied().filter(|&point| on(point).is_some()).collect();
            if !there.iter().any(|point| !self.edges[edge].ends.contains(point)) {
                continue;
            }
            straight.push(edge);
            for &point in &there {
                is_fixed[point] = true;
            }
            straight.extend(open.iter().filter(|&&other| self.edges[other].ends.iter().all(|end| there.contains(end))));
        }
        for edge in straight {
            self.edges[edge].is_straight = true;
        }
        is_fixed
    }

    /// Finds the curve of each edge.
    fn bend(&mut self, meetings: &[&[Meeting]], standing: &[[Vec<usize>; 2]], stands: &[Stand]) {
        let mut there: Vec<Vec<(usize, usize)>> = vec![Vec::new(); self.points.len()];
        let ways: Vec<Vector> = self.edges.iter().map(|edge| minus(self.points[edge.ends[1]], self.points[edge.ends[0]])).collect();
        for (number, edge) in self.edges.iter().enumerate().filter(|(_, edge)| edge.ends[0] != edge.ends[1]) {
            (0..2).for_each(|end| there[edge.ends[end]].push((number, end)));
        }
        let from = |edge: usize, end: usize| if end == 0 { ways[edge] } else { times(ways[edge], -1.0) };
        let leans: Vec<[Lean; 2]> = (0..self.edges.len())
            .map(|edge| {
                if self.edges[edge].is_straight {
                    [Lean::Flat; 2]
                } else {
                    [0, 1].map(|end| lean(from(edge, end), standing[edge][end].iter().map(|&fan| stands[fan])))
                }
            })
            .collect();
        // The edge that goes on behind this end on the same curve, and how many times as long as it this one is
        let next = |edge: usize, end: usize| {
            let way = from(edge, end);
            let on_same = |other: usize, at: usize| standing[other][at].iter().any(|fan| standing[edge][end].contains(fan));
            let straight = |other: usize, at: usize| -dot(way, from(other, at)) / (length(way) * length(from(other, at)));
            let all = there[self.edges[edge].ends[end]].iter().copied().filter(|&(other, at)| other != edge && on_same(other, at));
            let best = all.map(|(other, at)| (straight(other, at), other)).max_by(|a, b| a.0.total_cmp(&b.0)).filter(|best| best.0 > TURNING)?;
            Some((best.1, length(way) / length(ways[best.1])))
        };
        let share = |edge: usize, end: usize| next(edge, end).map_or(1.0, |(_, longer)| most(0.0, least(1.0, (LONGER[1] - longer) / (LONGER[1] - LONGER[0]))));
        let is_curve = |edge: usize| matches!(leans[edge], [Lean::By(a), Lean::By(b)] if dot(a, b) > 0.0);
        let bent: Vec<[Vector; 2]> = (0..self.edges.len())
            .map(|edge| {
                let even = |own: Vector, other: Vector| least(1.0, UNEVEN * length(other) / length(own));
                let on_free = |end: usize, by: Vector| {
                    let goes_on = next(edge, end).is_some_and(|(next, _)| is_curve(next));
                    [times(by, if goes_on { share(edge, end) } else { 0.0 }); 2]
                };
                match leans[edge] {
                    [Lean::By(a), Lean::By(b)] if dot(a, b) > 0.0 => [times(a, even(a, b) * share(edge, 0)), times(b, even(b, a) * share(edge, 1))],
                    [Lean::By(a), Lean::Free] => on_free(0, a),
                    [Lean::Free, Lean::By(b)] => on_free(1, b),
                    [Lean::By(a), Lean::Point] => [times(a, least(1.0, LEANING[1] / length(a)) * share(edge, 0)), [0.0; 3]],
                    [Lean::Point, Lean::By(b)] => [[0.0; 3], times(b, least(1.0, LEANING[1] / length(b)) * share(edge, 1))],
                    _ => [[0.0; 3]; 2],
                }
            })
            .collect();
        for (number, edge) in self.edges.iter_mut().enumerate().filter(|(_, edge)| !edge.is_straight) {
            edge.lean(bent[number], &self.points);
        }
        // A line across a flat part comes out no further than the rims of that part.
        let is_across = |meeting: &[Meeting]| {
            let normal = self.sides[meeting[0].1].normal;
            meeting.iter().all(|&(_, side, _)| dot(self.sides[side].normal, normal) > 0.9988)
                && meeting.iter().any(|&(_, side, k)| self.point(side, k) != self.point(meeting[0].1, meeting[0].2))
        };
        let across: Vec<bool> = meetings.iter().map(|meeting| is_across(meeting)).collect();
        let lines: Vec<usize> = (0..self.edges.len()).filter(|&number| across[number] && !self.edges[number].is_straight).collect();
        for number in lines {
            let rims = meetings[number].iter().flat_map(|&(_, side, _)| self.edges_of[side]).filter(|&edge| !across[edge]);
            let furthest = rims.map(|edge| self.edges[edge].bulge).fold(0.0, most);
            let part = furthest / self.edges[number].bulge;
            if part < 1.0 {
                let by = self.edges[number].by.map(|by| times(by, part));
                self.edges[number].lean(by, &self.points);
            }
        }
    }

    /// Whatever reaches too far out of the box of the model bends less.
    fn stay_inside(&mut self) {
        let mut bounds = [[f32::MAX; 3], [f32::MIN; 3]];
        for point in &self.old_points {
            bounds = [std::array::from_fn(|k| least(bounds[0][k], point[k])), std::array::from_fn(|k| most(bounds[1][k], point[k]))];
        }
        let size = (0..3).map(|k| bounds[1][k] - bounds[0][k]).fold(0.0, most);
        let room = most(OUTSIDE[0] * size, OUTSIDE[1]);
        for edge in self.edges.iter_mut().filter(|edge| !edge.is_straight) {
            let from = middle(self.points[edge.ends[0]], self.points[edge.ends[1]]);
            let way = minus(edge.at(&self.points, WHOLE / 2), from);
            let part = (0..3).fold(1.0, |part, k| {
                let end = if way[k] > 0.0 { bounds[1][k] + room } else { bounds[0][k] - room };
                least(part, if way[k].abs() > 1e-6 { most(0.0, (end - from[k]) / way[k]) } else { 1.0 })
            });
            if part < 1.0 {
                edge.lean(edge.by.map(|by| times(by, part)), &self.points);
            }
        }
    }

    /// How much each corner of the file's side has of a place in its plane. It may lie beside the side.
    fn parts_at(&self, side: usize, place: Vector) -> [f32; 3] {
        let Side { corners, normal, area, .. } = &self.sides[side];
        let [a, b, c] = corners.map(|corner| self.old_points[self.point_of[corner]]);
        let of = |one: Vector, other: Vector| dot(cross(minus(one, place), minus(other, place)), *normal) / (2.0 * area);
        [of(b, c), of(c, a), of(a, b)]
    }

    /// The ten points that say how a side is bent: its corners, two for each edge, and one in the middle
    fn controls(&self, side: usize) -> ([Vector; 3], [[Vector; 2]; 3], Vector) {
        let corners = [0, 1, 2].map(|k| self.points[self.point(side, k)]);
        let edges = [0, 1, 2].map(|k| {
            let edge = &self.edges[self.edges_of[side][k]];
            let (a, b) = (corners[k], corners[(k + 1) % 3]);
            if edge.is_straight {
                [add(a, times(minus(b, a), 1.0 / 3.0)), add(b, times(minus(a, b), 1.0 / 3.0))]
            } else if edge.ends[0] == self.point(side, k) {
                edge.controls
            } else {
                [edge.controls[1], edge.controls[0]]
            }
        });
        let sum = edges.iter().flatten().fold([0.0; 3], |sum, &point| add(sum, point));
        let flat = times(add(add(corners[0], corners[1]), corners[2]), 1.0 / 3.0);
        let round = times(sum, 1.0 / 6.0);
        (corners, edges, add(round, times(minus(round, flat), 0.5)))
    }

    /// Each side stays on average where it was: the corners go inwards by as much as the rest comes out.
    fn go_inwards(&mut self, fan_of: &[usize], ups: &[Option<Vector>], weight: &[f32], is_fixed: &[bool]) {
        // Of each curve at a corner: how far its sides come out, and their weight
        let mut out = vec![[0.0f32; 2]; fan_of.len()];
        for side in 0..self.sides.len() {
            let (corners, edges, inner) = self.controls(side);
            let sum = corners.iter().chain(edges.iter().flatten()).fold(inner, |sum, &point| add(sum, point));
            let flat = times(add(add(corners[0], corners[1]), corners[2]), 1.0 / 3.0);
            let far = dot(minus(times(sum, 0.1), flat), self.sides[side].normal);
            for corner in 3 * side..3 * side + 3 {
                let [sum, whole] = &mut out[fan_of[corner]];
                let leans = ups[fan_of[corner]].map_or(1.0, |up| dot(up, self.sides[side].normal));
                *sum += weight[corner] * far;
                *whole += weight[corner] * leans;
            }
        }
        // The way of a point that goes inwards by that for each of its curves
        let mut wanted: Vec<([[f32; 3]; 3], Vector, bool)> = vec![([[0.0; 3]; 3], [0.0; 3], false); self.points.len()];
        for (fan, &[sum, whole]) in out.iter().enumerate().filter(|(_, out)| out[1] > 0.0) {
            let (matrix, right, is_pointed) = &mut wanted[self.point_of[self.sides[fan / 3].corners[fan % 3]]];
            let Some(up) = ups[fan] else {
                *is_pointed = true;
                continue;
            };
            for row in 0..3 {
                for column in 0..3 {
                    matrix[row][column] += up[row] * up[column];
                }
                right[row] -= up[row] * sum / whole;
            }
        }
        let mut shortest = vec![f32::MAX; self.points.len()];
        for edge in self.edges.iter().filter(|edge| edge.ends[0] != edge.ends[1]) {
            let long = length(minus(self.points[edge.ends[0]], self.points[edge.ends[1]]));
            for end in edge.ends {
                shortest[end] = least(shortest[end], long);
            }
        }
        for (point, (mut matrix, right, is_pointed)) in wanted.into_iter().enumerate() {
            if is_pointed || is_fixed[point] || length(right) < 1e-3 {
                continue;
            }
            for (k, row) in matrix.iter_mut().enumerate() {
                row[k] += 0.03;
            }
            // Cramer
            let [a, b, c] = matrix;
            let whole = dot(a, cross(b, c));
            let way = add(add(times(cross(b, c), right[0] / whole), times(cross(c, a), right[1] / whole)), times(cross(a, b), right[2] / whole));
            let far = length(way);
            let most_far = 0.2 * shortest[point];
            if far > 1e-3 {
                self.points[point] = add(self.points[point], times(way, if far > most_far { most_far / far } else { 1.0 }));
                self.has_moved[point] = true;
            }
        }
    }

    /// Makes straight what would fold over itself. Whether there was any.
    fn unfold(&mut self) -> bool {
        let mut is_new = false;
        for side in 0..self.sides.len() {
            if self.sides[side].area == 0.0 || self.edges_of[side].iter().all(|&edge| self.edges[edge].is_straight) {
                continue;
            }
            let normal = self.sides[side].normal;
            let steps = 4;
            let step = WHOLE / steps;
            let mut is_folded = false;
            for i in 0..steps {
                for j in 0..steps - i {
                    let [a, b, c] = [[i, j], [i + 1, j], [i, j + 1]].map(|[i, j]| self.at(side, [WHOLE - (i + j) * step, i * step, j * step]));
                    is_folded |= dot(cross(minus(b, a), minus(c, a)), normal) <= 0.02 * self.sides[side].area * 2.0 / (steps * steps) as f32;
                }
            }
            if is_folded {
                is_new = true;
                for edge in self.edges_of[side] {
                    self.edges[edge].is_straight = true;
                }
            }
        }
        is_new
    }

    /// A place on a side, by how much of `WHOLE` each corner has
    fn at(&self, side: usize, parts: [u32; 3]) -> Vector {
        for k in 0..3 {
            if parts[k] == WHOLE {
                return self.points[self.point(side, k)];
            }
            if parts[(k + 2) % 3] == 0 {
                let edge = &self.edges[self.edges_of[side][k]];
                return edge.at(&self.points, if edge.ends[1] == self.point(side, k) { parts[k] } else { parts[(k + 1) % 3] });
            }
        }
        let (corners, edges, inner) = self.controls(side);
        let parts = parts.map(|part| part as f32 / WHOLE as f32);
        let mut sum = times(inner, 6.0 * parts[0] * parts[1] * parts[2]);
        for k in 0..3 {
            let (u, v) = (parts[k], parts[(k + 1) % 3]);
            sum = add(sum, times(corners[k], u * u * u));
            sum = add(sum, add(times(edges[k][0], 3.0 * u * u * v), times(edges[k][1], 3.0 * u * v * v)));
        }
        sum
    }

    /// None if there is nothing round about it.
    pub fn round(&self) -> Option<Round> {
        if self.edges.iter().all(|edge| edge.cuts(FINE[FINE.len() - 1]) == 0) { None } else { Some(self.cut()) }
    }

    /// The same with reliefs, and for a model that has nothing round too. None if it has none.
    pub fn with_reliefs(&self, batches: &[Batch], reliefs: &Reliefs) -> Option<Round> {
        let mut round = self.cut();
        let ups: Vec<Vector> = self.bones.iter().map(|bone| turned_back(bone, [0.0, 0.0, 1.0])).collect();
        let casts = raise(&mut round, batches, reliefs, &ups)?;
        self.throw_shadow(&mut round, RELIEF, |index| casts[index as usize]);
        Some(round)
    }

    fn cut(&self) -> Round {
        let is_soft = self.bones.len() <= 256
            && self.sides.iter().any(|side| side.corners.iter().any(|&corner| self.vertices[corner].bone != self.vertices[side.corners[0]].bone));
        let batches = self.sides.last().map_or(0, |side| side.batch + 1);
        let mut round = Round {
            vertices: Vec::new(),
            indices: Vec::new(),
            spans: vec![[(0, 0); RELIEF + 1]; batches],
            rims: Default::default(),
            walls: [(0, 0); RELIEF + 1],
            errors: [0.0; 1 + FINE.len()],
            is_soft,
        };
        for (v, vertex) in self.vertices.iter().enumerate() {
            let point = self.point_of[v];
            let mut bent = Bent { vertex: *vertex, ..Bent::default() };
            if self.has_moved[point] {
                bent.vertex.place = on_bone(&self.bones[vertex.bone as usize], self.points[point]);
            }
            if is_soft {
                bent.vertex.bone |= vertex.bone << 8;
            }
            round.vertices.push(bent);
        }
        // A picture on a flat part stays where it is, though the corners of that part have gone inwards: the hub of a wheel stays round.
        for (number, side) in
            self.sides.iter().enumerate().filter(|(_, side)| side.is_flat && side.corners.iter().any(|&corner| self.has_moved[self.point_of[corner]]))
        {
            for corner in side.corners {
                let part = self.parts_at(number, self.points[self.point_of[corner]]);
                round.vertices[corner].vertex.lay(side.corners.map(|corner| &self.vertices[corner]), part);
            }
        }
        let mut made = BTreeMap::new();
        for (level, &fine) in FINE.iter().enumerate() {
            let mut start = round.indices.len();
            for sides in self.sides.chunk_by(|a, b| a.batch == b.batch) {
                let batch = sides[0].batch;
                let first = self.sides.partition_point(|side| side.batch < batch);
                for side in first..first + sides.len() {
                    let cuts = self.edges_of[side].map(|edge| self.edges[edge].cuts(fine));
                    Cutter { curves: self, side, round: &mut round, made: &mut made }.cut([[WHOLE, 0, 0], [0, WHOLE, 0], [0, 0, WHOLE]], cuts);
                }
                round.spans[batch][level] = (start as u32, (round.indices.len() - start) as u32);
                start = round.indices.len();
            }
        }
        (0..FINE.len()).for_each(|level| self.throw_shadow(&mut round, level, |_| true));
        for (error, fine) in round.errors.iter_mut().zip([f32::MAX].into_iter().chain(FINE)) {
            let far = |edge: &Edge| edge.bulge * [1.0, 0.25, 0.0625, 0.015_625][edge.cuts(fine) as usize];
            *error = self.edges.iter().filter(|edge| !edge.is_straight).map(far).fold(0.0, most);
        }
        round
    }

    /// The walls of the shadows of a level, of the same meshes as before
    fn throw_shadow(&self, round: &mut Round, level: usize, casts: impl Fn(u32) -> bool) {
        if self.casters.is_empty() {
            return;
        }
        let places: Vec<Vector> = round.vertices.iter().map(|bent| bent.vertex.place).collect();
        let same = same_places(&places);
        let word = |index: u32| {
            let Vertex { bone, mesh, .. } = round.vertices[index as usize].vertex;
            (bone as u32 & if round.is_soft { 255 } else { 0xffff }) | (mesh as u32) << 16
        };
        let first = round.rims.1.len() as u32;
        for (&caster, &top) in &self.casters {
            let mut corners: Vec<u32> = Vec::new();
            // A mesh with two pictures on it is there twice.
            let mut seen = BTreeSet::new();
            for &(first, count) in round.spans.iter().map(|spans| &spans[level]) {
                for side in round.indices[first as usize..(first + count) as usize].chunks_exact(3).filter(|side| word(side[0]) == caster && casts(side[0])) {
                    if seen.insert([0, 1, 2].map(|k| same[side[k] as usize])) {
                        corners.extend(side);
                    }
                }
            }
            rims_of(&places, &same, &corners, caster, top, &mut round.rims);
        }
        round.walls[level] = (first, round.rims.1.len() as u32 - first);
    }
}

/// How an edge that goes this way leaves an end where these curves stand
fn lean(way: Vector, mut stands: impl Iterator<Item = Stand>) -> Lean {
    let all = [stands.next(), stands.next(), stands.next()];
    let on_one = |up: Vector| minus(way, times(up, dot(way, up)));
    let on = match all {
        [None, ..] | [_, _, Some(_)] => return Lean::Flat,
        [Some(Stand::Corner), ..] | [_, Some(Stand::Corner), _] => return Lean::Flat,
        [Some(Stand::Point), ..] | [_, Some(Stand::Point), _] => return Lean::Point,
        [Some(Stand::Round(up) | Stand::Free(up)), None, _] => on_one(up),
        [Some(Stand::Round(one) | Stand::Free(one)), Some(Stand::Round(other) | Stand::Free(other)), _] => {
            match unit(cross(one, other)).filter(|_| length(cross(one, other)) > 0.17) {
                Some(rim) => times(rim, dot(rim, way)),
                None => middle(on_one(one), on_one(other)),
            }
        }
    };
    let cosine = length(on) / length(way);
    if cosine < POINTED {
        return Lean::Flat;
    }
    let by = minus(times(on, 1.0 / (length(on) * cosine)), times(way, 1.0 / length(way)));
    match all {
        _ if length(by) > LEANING[0] => Lean::By(by),
        [Some(Stand::Free(_)), ..] | [_, Some(Stand::Free(_)), _] => Lean::Free,
        _ => Lean::Flat,
    }
}

/// Which places are one, and where each of these is
fn weld(places: &[Vector]) -> (Vec<usize>, Vec<Vector>) {
    let along: Vec<f32> = places.iter().map(|&place| dot(place, NOBODYS)).collect();
    let mut order: Vec<usize> = (0..places.len()).collect();
    order.sort_by(|&a, &b| along[a].total_cmp(&along[b]).then(a.cmp(&b)));
    let mut same = Union::new(places.len());
    for (i, &a) in order.iter().enumerate() {
        for &b in order[i + 1..].iter().take_while(|&&b| along[b] - along[a] <= NEAR) {
            let way = minus(places[a], places[b]);
            if dot(way, way) < NEAR * NEAR {
                same.join(a, b);
            }
        }
    }
    let mut points = Vec::new();
    let mut number = vec![0; places.len()];
    let point_of = (0..places.len())
        .map(|v| {
            let first = same.of(v);
            if first == v {
                number[v] = points.len();
                points.push(places[v]);
            }
            number[first]
        })
        .collect();
    (point_of, points)
}

/// A place on a side: how much of `WHOLE` each of its corners has
type On = [u32; 3];

struct Cutter<'a, 'b> {
    curves: &'a Curves<'b>,
    side: usize,
    round: &'a mut Round,
    /// New vertices by where they are: between which two of the file, or on which side, and how much each one has
    made: &'a mut BTreeMap<[u32; 4], u32>,
}

impl Cutter<'_, '_> {
    /// Cuts a side until each of its edges has been halved as often as it wants. A new edge is halved as often as the one beside which it runs, so that both of its sides agree.
    fn cut(&mut self, [a, b, c]: [On; 3], [ab, bc, ca]: [u8; 3]) {
        let half = |one: On, other: On| [0, 1, 2].map(|k| (one[k] + other[k]) / 2);
        match [ab > 0, bc > 0, ca > 0] {
            [false, false, false] => self.face([a, b, c]),
            [true, true, true] => {
                let (d, e, f) = (half(a, b), half(b, c), half(c, a));
                self.cut([a, d, f], [ab - 1, bc - 1, ca - 1]);
                self.cut([d, b, e], [ab - 1, bc - 1, ca - 1]);
                self.cut([f, e, c], [ab - 1, bc - 1, ca - 1]);
                self.cut([d, e, f], [ca - 1, ab - 1, bc - 1]);
            }
            // The one that is cut comes first, or the two behind each other.
            [false, true, _] => self.cut([b, c, a], [bc, ca, ab]),
            [false, false, true] | [true, false, true] => self.cut([c, a, b], [ca, ab, bc]),
            [true, false, false] => {
                let d = half(a, b);
                self.cut([a, d, c], [ab - 1, ab - 1, 0]);
                self.cut([d, b, c], [ab - 1, 0, ab - 1]);
            }
            [true, true, false] => {
                let (d, e) = (half(a, b), half(b, c));
                self.cut([d, b, e], [ab - 1, bc - 1, 0]);
                // Of the two ways across what is left, the shorter one
                let [pa, pd, pe, pc] = [a, d, e, c].map(|at| self.curves.at(self.side, at));
                let across = ab.max(bc) - 1;
                if length(minus(pa, pe)) < length(minus(pd, pc)) {
                    self.cut([a, d, e], [ab - 1, 0, across]);
                    self.cut([a, e, c], [across, bc - 1, 0]);
                } else {
                    self.cut([a, d, c], [ab - 1, across, 0]);
                    self.cut([d, e, c], [0, bc - 1, across]);
                }
            }
        }
    }

    fn face(&mut self, corners: [On; 3]) {
        let corners = corners.map(|on| self.vertex(on));
        self.round.indices.extend(corners);
    }

    fn vertex(&mut self, on: On) -> u32 {
        let Curves { vertices, bones, sides, normals, .. } = self.curves;
        let own = sides[self.side].corners;
        if let Some(k) = on.iter().position(|&part| part == WHOLE) {
            return own[k] as u32;
        }
        let key = match on.iter().position(|&part| part == 0) {
            Some(k) => {
                let (i, j) = ((k + 1) % 3, (k + 2) % 3);
                let (i, j) = if own[i] < own[j] { (i, j) } else { (j, i) };
                [own[i] as u32, own[j] as u32, on[i], 0]
            }
            None => [u32::MAX, self.side as u32, on[0], on[1]],
        };
        if let Some(&made) = self.made.get(&key) {
            return made;
        }
        let place = self.curves.at(self.side, on);
        let part = on.map(|part| part as f32 / WHOLE as f32);
        let normal = (0..3).fold([0.0; 3], |sum, k| add(sum, times(normals[own[k]], part[k])));
        let normal = unit(normal).unwrap_or(sides[self.side].normal);
        // The bones that hold it, and how much each one does: the first two count.
        let mut holds: Vec<(u16, u32)> = Vec::with_capacity(3);
        for k in 0..3 {
            let bone = vertices[own[k]].bone;
            match holds.iter_mut().find(|(other, _)| *other == bone) {
                Some((_, whole)) => *whole += on[k],
                None => holds.push((bone, on[k])),
            }
        }
        holds.sort_by_key(|&(bone, part)| (u32::MAX - part, bone));
        let nearest = (0..3).fold(0, |best, k| if on[k] > on[best] { k } else { best });
        let mut bent = Bent { vertex: Vertex::between(own.map(|corner| &vertices[corner]), nearest, on), ..Bent::default() };
        bent.vertex.lay(own.map(|corner| &vertices[corner]), if sides[self.side].is_flat { self.curves.parts_at(self.side, place) } else { part });
        let bone = &bones[holds[0].0 as usize];
        bent.vertex.place = on_bone(bone, place);
        bent.vertex.normal = turned_back(bone, normal).map(|k| (k * 32767.0) as i16);
        bent.vertex.bone = holds[0].0;
        if self.round.is_soft {
            let (second, part) = holds.get(1).copied().unwrap_or((holds[0].0, 0));
            bent.vertex.bone |= second << 8;
            bent.place = on_bone(&bones[second as usize], place);
            bent.normal = turned_back(&bones[second as usize], normal).map(|k| (k * 127.0) as i8);
            bent.hold = (part * 255 / (part + holds[0].1)) as u8;
        }
        self.round.vertices.push(bent);
        let number = self.round.vertices.len() as u32 - 1;
        self.made.insert(key, number);
        number
    }
}

impl Vertex {
    /// Its place on the pictures, by how much it has of each of three others
    fn lay(&mut self, corners: [&Vertex; 3], part: [f32; 3]) {
        let mixed = |of: &dyn Fn(&Vertex) -> [f32; 2]| [0, 1].map(|axis| (0..3).map(|k| of(corners[k])[axis] * part[k]).sum());
        self.coordinates = mixed(&|vertex| vertex.coordinates);
        self.detail = mixed(&|vertex| vertex.detail);
    }

    /// The colours of what lies between three others. The rest is that of the nearest one.
    fn between(corners: [&Vertex; 3], nearest: usize, on: On) -> Vertex {
        let mean = |of: &dyn Fn(&Vertex) -> u8| (((0..3).map(|k| of(corners[k]) as u32 * on[k]).sum::<u32>() + WHOLE / 2) / WHOLE) as u8;
        Vertex {
            diffuse: [0, 1, 2, 3].map(|k| mean(&|vertex| vertex.diffuse[k])),
            ambient: [0, 1, 2].map(|k| mean(&|vertex| vertex.ambient[k])),
            emissive: [0, 1, 2].map(|k| mean(&|vertex| vertex.emissive[k])),
            ..*corners[nearest]
        }
    }
}
