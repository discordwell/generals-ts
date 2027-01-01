/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to Rust and changed: StreakRendererClass::RenderStreak of streakRender.cpp, which is SegLineRendererClass::Render of seglinerenderer.cpp with a width and a colour for each point.

//! Bands along a line of points that turn their broad side to the camera: lasers, streams, the trails of rockets. Each part of one is seen as a round one between two planes through the eye, its edges; where two parts meet their
//! edges cross, and where a band is broader than its parts are long, edges that lie across each other are merged. All places here are as the eye sees them from where it is.

use crate::pose::{Vector, add, cross, dot};

/// `parallel_factor`
const PARALLEL: f32 = 0.9;
/// `STREAK_CHUNK_SIZE`: a longer one is drawn in pieces, and each takes the colours, the widths and the picture of the first one again.
const PIECE: usize = 128;
/// `MergeAbortFactor`: edges are not merged if they would go farther away from a point than this, as a part of the width.
const FARTHEST: f32 = 1.5;

/// A point of a band: where it is, seen from the eye, how far the part before it reaches to each side, and which place of the picture is there
#[derive(Clone, Copy, Default, Debug)]
pub struct Point {
    pub place: Vector,
    pub radius: f32,
    pub along: f32,
}

/// A part between two edges across the band: both ends of each, which places of the picture are there, and whose colours among the points
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Strip {
    pub from: [Vector; 2],
    pub to: [Vector; 2],
    pub along: [f32; 2],
    pub colours: [usize; 2],
}

/// `LineSegment`. In front of the first one and behind the last one there is one more, whose planes are all that through the end of the band.
#[derive(Clone, Copy, Default)]
struct Segment {
    start: Vector,
    edges: [Vector; 2],
}

/// `LineSegmentIntersection`
#[derive(Clone, Copy, Default)]
struct Meeting {
    /// Of so many points
    points: u32,
    /// The segment behind it
    next: usize,
    direction: Vector,
    middle: Vector,
    along: f32,
    folds: bool,
    is_parallel: bool,
}

/// An end of an edge as it was written last, and the how manieth it is
#[derive(Clone, Copy, Default)]
struct Corner {
    place: Vector,
    along: f32,
    number: usize,
}

/// Room to work in
#[derive(Default)]
pub struct Bands {
    places: Vec<Vector>,
    segments: Vec<Segment>,
    /// Of each of both edges, and how many of them count
    meetings: [Vec<Meeting>; 2],
    counts: [usize; 2],
}

fn times(a: Vector, k: f32) -> Vector {
    a.map(|value| value * k)
}
fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn unit(a: Vector) -> Vector {
    let length = dot(a, a).sqrt();
    if length > 0.0 { times(a, 1.0 / length) } else { a }
}
/// The point of a plane through the eye that is nearest to this one
fn onto(place: Vector, normal: Vector) -> Vector {
    minus(place, times(normal, dot(normal, place)))
}
fn towards(way: Vector, other: Vector) -> Vector {
    if dot(way, other) > 0.0 { way } else { times(way, -1.0) }
}

/// Where the edges of two parts meet: the line through the eye in which both planes cross, or for planes that are almost the same the one on their middle that is nearest to `middle`. Then that plane and not the line comes back.
fn meet(a: Vector, b: Vector, middle: Vector) -> Result<Vector, Vector> {
    let across = dot(a, b);
    if across.abs() < PARALLEL {
        let way = unit(cross(a, b));
        return Ok(if dot(way, middle) < 0.0 { times(way, -1.0) } else { way });
    }
    Err(unit(if across > 0.0 { add(a, b) } else { minus(a, b) }))
}

impl Bands {
    /// `right` is that of the picture. `draw` gets one part after the other.
    pub fn lay(&mut self, points: &[Point], right: Vector, mut draw: impl FnMut(Strip)) {
        let mut first = 0;
        while first + 1 < points.len() {
            let count = (points.len() - first).min(PIECE + 1);
            self.places.clear();
            self.places.extend(points[first..first + count].iter().map(|point| point.place));
            let looks = &points[..count];
            self.find_edges(looks, right);
            self.find_meetings(looks, points.len() > PIECE + 1);
            self.merge(looks[count - 1].radius);
            self.cut(&mut draw);
            first += PIECE;
        }
    }

    /// `Find_Edge_Planes` of seglinerenderer.ts
    fn find_edges(&mut self, looks: &[Point], right: Vector) {
        let count = self.places.len();
        self.segments.clear();
        self.segments.resize(count + 1, Segment::default());
        self.meetings.iter_mut().for_each(|meetings| {
            meetings.clear();
            meetings.resize(count + 1, Meeting::default());
        });
        let mut is_switched = false;
        for at in 1..count {
            let (from, mut to) = (self.places[at - 1], self.places[at]);
            if (0..3).all(|k| (from[k] - to[k]).abs() < 0.0001) {
                to = add(to, times(right, 0.001));
                self.places[at] = to;
            }
            let way = unit(minus(to, from));
            let side = times(unit(cross(way, onto(from, way))), looks[at].radius);
            let (top, bottom) = (unit(cross(add(from, side), way)), unit(cross(way, minus(from, side))));
            if at > 1 {
                // It comes back towards where it was, and the edges change sides.
                let folds = dot(cross(self.places[at - 2], from), cross(from, to)) < 0.0;
                is_switched ^= folds;
                self.meetings.iter_mut().for_each(|meetings| meetings[at].folds = folds);
            }
            let edges = if is_switched { [times(bottom, -1.0), times(top, -1.0)] } else { [top, bottom] };
            self.segments[at] = Segment { start: way, edges };
        }
    }

    /// `Find_Intersections`. `in_pieces`: the picture begins anew with each of them.
    fn find_meetings(&mut self, looks: &[Point], in_pieces: bool) {
        let count = self.places.len();
        self.counts = [count; 2];
        self.meetings.iter_mut().for_each(|meetings| meetings[0].folds = true);
        for (at, next, near, beyond, from) in [(1, 1, 1, 0, 0), (count, count, count - 1, count, count - 2)] {
            let middle = self.places[at - 1];
            let along = if in_pieces { 0.0 } else { looks[at - 1].along };
            for edge in 0..2 {
                let direction = unit(onto(middle, self.segments[near].edges[edge]));
                self.meetings[edge][at] = Meeting { points: 1, next, direction, middle, along, folds: true, is_parallel: false };
            }
            let across = unit(cross(self.meetings[0][at].direction, self.meetings[1][at].direction));
            let plane = towards(across, minus(self.places[from + 1], self.places[from]));
            self.segments[beyond] = Segment { start: plane, edges: [plane; 2] };
        }
        self.segments[1].start = self.segments[0].start;
        for at in 2..count {
            let middle = self.places[at - 1];
            for edge in 0..2 {
                let met = meet(self.segments[at - 1].edges[edge], self.segments[at].edges[edge], middle);
                let direction = met.unwrap_or_else(|plane| unit(onto(middle, plane)));
                let own = &mut self.meetings[edge][at];
                *own = Meeting { points: 1, next: at, direction, middle, along: looks[at - 1].along, folds: own.folds, is_parallel: met.is_err() };
            }
            let across = unit(cross(self.meetings[0][at].direction, self.meetings[1][at].direction));
            self.segments[at].start = towards(across, self.segments[at].start);
        }
    }

    /// `Merge_Intersections`: those of an edge that lie across each other, as often as it takes
    fn merge(&mut self, radius: f32) {
        let farthest = (radius * FARTHEST) * (radius * FARTHEST);
        let mut has_merged = true;
        while std::mem::take(&mut has_merged) {
            for edge in 0..2 {
                let (meetings, segments, count) = (&mut self.meetings[edge], &self.segments, self.counts[edge]);
                let (mut read, mut write) = (1, 1);
                while read < count {
                    let mut own = meetings[read];
                    let (behind, before) = (segments[own.next], segments[meetings[write - 1].next]);
                    while read < count {
                        let next = meetings[read + 1];
                        let after = segments[next.next];
                        let lies_across = (!next.folds && dot(own.direction, after.start) > 0.0 && dot(own.direction, after.edges[edge]) > 0.0)
                            || (!own.folds && dot(next.direction, behind.start) < 0.0 && dot(next.direction, before.edges[edge]) > 0.0);
                        if !lies_across {
                            break;
                        }
                        let points = own.points + next.points;
                        // The mean of both, but for the weight of the second one, which is that of the first in the original.
                        let part = own.points as f32 / points as f32;
                        let middle = times(add(own.middle, next.middle), part);
                        let met = meet(before.edges[edge], after.edges[edge], middle);
                        let direction =
                            met.unwrap_or_else(|plane| unit(if own.is_parallel { onto(own.direction, plane) } else { cross(behind.edges[edge], plane) }));
                        let is_far = |place: Vector| {
                            let off = onto(place, direction);
                            dot(off, off) > farthest
                        };
                        if is_far(own.middle) || is_far(next.middle) {
                            break;
                        }
                        own = Meeting {
                            points,
                            next: next.next,
                            direction,
                            middle,
                            along: (own.along + next.along) * part,
                            folds: own.folds || next.folds,
                            is_parallel: met.is_err(),
                        };
                        has_merged = true;
                        self.counts[edge] -= 1;
                        read += 1;
                    }
                    meetings[write] = own;
                    read += 1;
                    write += 1;
                }
                if read == count {
                    meetings[write] = meetings[read];
                }
            }
        }
    }

    /// `Make_Triangles`. Where one edge has fewer corners than the other a part has no length on that side.
    fn cut(&self, draw: &mut impl FnMut(Strip)) {
        let mut number = 0;
        let mut corner = |edge: usize, at: usize, point: usize| {
            let Meeting { direction, along, .. } = self.meetings[edge][at];
            let own = Corner { place: times(direction, dot(self.places[point], direction)), along, number: number / 2 };
            number += 1;
            own
        };
        let mut last = [corner(0, 1, 0), corner(1, 1, 0)];
        let mut at = [1, 1];
        let mut left = [0, 1].map(|edge| self.meetings[edge][1].points);
        let mut point = 0;
        loop {
            let skipped = left[0].min(left[1]) - 1;
            left = left.map(|left| left - skipped);
            point += skipped as usize;
            if (0..2).any(|edge| at[edge] >= self.counts[edge] && left[edge] == 1) {
                return;
            }
            point += 1;
            let was = last;
            for edge in 0..2 {
                if left[edge] > 1 {
                    left[edge] -= 1;
                    continue;
                }
                at[edge] += 1;
                left[edge] = self.meetings[edge][at[edge]].points;
                last[edge] = corner(edge, at[edge], point);
            }
            let edge_of = |ends: [Corner; 2]| ends.map(|end| end.place);
            let along = |ends: [Corner; 2]| 0.5 * (ends[0].along + ends[1].along);
            draw(Strip { from: edge_of(was), to: edge_of(last), along: [along(was), along(last)], colours: [was[0].number, last[0].number] });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lay(points: &[(f32, f32, f32)]) -> Vec<Strip> {
        let points: Vec<Point> = points.iter().map(|&(x, y, radius)| Point { place: [x, y, -100.0], radius, along: 0.0 }).collect();
        let mut strips = Vec::new();
        Bands::default().lay(&points, [1.0, 0.0, 0.0], |strip| strips.push(strip));
        strips
    }
    fn wide([a, b]: [Vector; 2]) -> f32 {
        let across = minus(a, b);
        dot(across, across).sqrt()
    }

    #[test]
    fn a_part_is_as_broad_as_the_point_at_its_end() {
        let strips = lay(&[(0.0, 0.0, 9.0), (50.0, 0.0, 1.0), (100.0, 0.0, 3.0)]);
        assert_eq!(strips.len(), 2);
        // Where two parts go on in one line their edge lies in the middle.
        for (edge, size) in [(strips[0].from, 2.0), (strips[0].to, 4.0), (strips[1].from, 4.0), (strips[1].to, 6.0)] {
            assert!((wide(edge) - size).abs() < 0.01, "{edge:?}");
        }
    }

    #[test]
    fn a_band_that_turns_back_is_folded_and_has_no_gap() {
        let strips = lay(&[(0.0, 0.0, 1.0), (30.0, 0.0, 1.0), (0.0, 10.0, 1.0)]);
        assert_eq!(strips.len(), 2);
        assert_eq!(strips[0].to, strips[1].from);
        // As paper is folded: the upper side stays the upper one.
        let [first, last] = [strips[0].from, strips[1].to].map(|[a, b]| a[1] > b[1]);
        assert_eq!(first, last);
    }

    #[test]
    fn edges_that_lie_across_each_other_are_merged() {
        // Parts much shorter than the band is broad, around a corner: on its inner side there is one corner for several points.
        let strips = lay(&[(0.0, 0.0, 5.0), (20.0, 0.0, 5.0), (21.0, 0.5, 5.0), (21.5, 1.5, 5.0), (21.5, 21.5, 5.0)]);
        let inner = |strip: &Strip| (0..2).any(|edge| strip.from[edge] == strip.to[edge]);
        assert!(strips.iter().any(inner), "{strips:?}");
        assert!(strips.windows(2).all(|pair| pair[0].to == pair[1].from));
    }
}
