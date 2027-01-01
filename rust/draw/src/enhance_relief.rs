//! Real faces for what a model only has painted on it: hatches, vents, doors, pipes, track links, roof edges.
//!
//! A relief belongs to a picture and not to a model: outlines in the picture, and how high the surface goes inside of each. So it stands on every model that has the picture, as often as the picture is on it, turned and
//! mirrored like it, and no name of a model is needed anywhere. Each outline is laid onto the sides that show it, raised or sunk along them, and keeps the painting. The outline of the whole stays as it was but for these few
//! tenths of a step.
//!
//! It works on the rounder shape (enhance_curves.rs), or on that of the file where nothing is round, and is the last of the levels of enhance_shapes.rs.

use std::collections::BTreeMap;

use crate::enhance_curves::{Bent, RELIEF, Round};
use crate::model::{Batch, Blend, Words};
use crate::pose::{Vector, add, cross, dot};

/// A part of a picture that stands out of it
#[derive(Clone, Debug, PartialEq)]
pub struct Raised {
    /// In parts of the picture. Nowhere bent inwards.
    outline: Vec<[f32; 2]>,
    /// From the outline inwards: how far inside of it, and how high above the side, in steps of the world. The last one has a lid.
    rings: Vec<[f32; 2]>,
    /// The outline is meant to be a curve, and so is the way from ring to ring: they get the light of one.
    is_round: bool,
    is_soft: bool,
    /// Too low for a shadow that anybody sees
    is_low: bool,
}
impl Raised {
    /// It goes down into the side, which has to make room for it.
    fn is_hole(&self) -> bool {
        self.rings[0][1] >= 0.0 && self.rings.iter().any(|ring| ring[1] < 0.0)
    }
    /// It stands on the floor of a hole: where that hole is not, it is not either.
    fn is_within(&self) -> bool {
        self.rings[0][1] < 0.0
    }
}

/// `Raised` of each picture, by the number of its skin
pub type Reliefs = BTreeMap<u32, Vec<Raised>>;

/// How many there are; then of each one its marks (1: `is_round`, 2: `is_soft`, 4: `is_low`), how many corners and rings it has, and these. None if the words break off.
pub fn read(words: &[u32]) -> Option<Vec<Raised>> {
    let mut from = Words(words);
    let count = from.word()?;
    (0..count)
        .map(|_| {
            let (marks, corners, rings) = (from.word()?, from.word()?, from.word()?);
            let mut pairs = |count| (0..count).map(|_| Some([from.number()?, from.number()?])).collect::<Option<Vec<_>>>();
            Some(Raised { outline: pairs(corners)?, rings: pairs(rings)?, is_round: marks & 1 != 0, is_soft: marks & 2 != 0, is_low: marks & 4 != 0 })
        })
        .collect::<Option<Vec<_>>>()
        .map(|all| all.into_iter().filter(|raised| raised.outline.len() > 2 && !raised.rings.is_empty()).collect())
}

fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn times(a: Vector, k: f32) -> Vector {
    a.map(|value| value * k)
}
fn unit(a: Vector) -> Vector {
    let length = dot(a, a).sqrt();
    if length > 1e-12 { times(a, 1.0 / length) } else { [0.0; 3] }
}
fn off(a: [f32; 2], b: [f32; 2]) -> [f32; 2] {
    [a[0] - b[0], a[1] - b[1]]
}
fn turned(a: [f32; 2], b: [f32; 2]) -> f32 {
    a[0] * b[1] - a[1] * b[0]
}
/// Twice the area, above 0 if it goes round to the left
fn area(outline: &[[f32; 2]]) -> f32 {
    (0..outline.len()).map(|i| turned(outline[i], outline[(i + 1) % outline.len()])).sum()
}
fn has(outline: &[[f32; 2]], at: [f32; 2]) -> bool {
    let sign = area(outline).signum();
    (0..outline.len()).all(|i| sign * turned(off(outline[(i + 1) % outline.len()], outline[i]), off(at, outline[i])) > 0.0)
}
fn mean<const N: usize>(all: &[[f32; N]]) -> [f32; N] {
    std::array::from_fn(|k| all.iter().map(|one| one[k]).sum::<f32>() / all.len() as f32)
}

/// Sides that go on beside each other, in the picture as on the model
struct Chart {
    /// Corners of sides, each of which bends inwards nowhere: three, until something is cut out
    sides: Vec<Vec<u32>>,
    least: [f32; 2],
    most: [f32; 2],
}

/// So near each other two places are one.
const SAME: f32 = 2e-3;

fn key(bent: &Bent) -> ([i32; 3], [i32; 2], u32) {
    let Bent { vertex, .. } = bent;
    (vertex.place.map(|k| (k / SAME).round() as i32), vertex.coordinates.map(|k| (k * 4096.0).round() as i32), vertex.bone as u32 | (vertex.mesh as u32) << 16)
}

fn charts(vertices: &[Bent], sides: &[u32]) -> Vec<Chart> {
    let mut numbers = BTreeMap::new();
    let mut parents: Vec<usize> = Vec::new();
    let mut corners = Vec::with_capacity(sides.len());
    for &corner in sides {
        let next = parents.len();
        let number = *numbers.entry(key(&vertices[corner as usize])).or_insert(next);
        if number == next {
            parents.push(next);
        }
        corners.push(number);
    }
    fn of(parents: &mut [usize], mut at: usize) -> usize {
        while parents[at] != at {
            parents[at] = parents[parents[at]];
            at = parents[at];
        }
        at
    }
    for side in corners.chunks_exact(3) {
        for pair in [[side[0], side[1]], [side[0], side[2]]] {
            let [a, b] = pair.map(|corner| of(&mut parents, corner));
            parents[a.max(b)] = a.min(b);
        }
    }
    let mut charts: BTreeMap<usize, Chart> = BTreeMap::new();
    for (side, numbers) in sides.chunks_exact(3).zip(corners.chunks_exact(3)) {
        let chart = charts.entry(of(&mut parents, numbers[0])).or_insert_with(|| Chart { sides: Vec::new(), least: [f32::MAX; 2], most: [f32::MIN; 2] });
        for &corner in side {
            let at = vertices[corner as usize].vertex.coordinates;
            chart.least = [0, 1].map(|k| chart.least[k].min(at[k]));
            chart.most = [0, 1].map(|k| chart.most[k].max(at[k]));
        }
        chart.sides.push(side.to_vec());
    }
    charts.into_values().collect()
}

/// A side with what its picture says about places on it
struct Side {
    corners: [u32; 3],
    at: [[f32; 2]; 3],
    whole: f32,
    normal: Vector,
}

/// The sides of a chart as they were before anything was cut out of them
struct Surface(Vec<Side>);

impl Surface {
    fn of(vertices: &[Bent], chart: &Chart) -> Surface {
        let side = |corners: &Vec<u32>| {
            let corners = [corners[0], corners[1], corners[2]];
            let at = corners.map(|corner| vertices[corner as usize].vertex.coordinates);
            let [a, b, c] = corners.map(|corner| vertices[corner as usize].vertex.place);
            Side { corners, at, whole: turned(off(at[1], at[0]), off(at[2], at[0])), normal: unit(cross(minus(b, a), minus(c, a))) }
        };
        Surface(chart.sides.iter().map(side).filter(|side| side.whole.abs() > 1e-9).collect())
    }

    /// Which side shows this place of the picture, and how much of it each corner has
    fn find(&self, at: [f32; 2]) -> Option<(&Side, [f32; 3])> {
        let parts = |side: &Side| {
            let part = |k: usize| turned(off(side.at[(k + 1) % 3], at), off(side.at[(k + 2) % 3], at)) / side.whole;
            [part(0), part(1), part(2)]
        };
        let least = |parts: &[f32; 3]| parts.iter().copied().fold(f32::MAX, f32::min);
        let best = self.0.iter().map(|side| (side, parts(side))).max_by(|a, b| least(&a.1).total_cmp(&least(&b.1)))?;
        Some(best).filter(|(_, parts)| least(parts) > -0.02)
    }
}

/// The picture as it lies on a side
struct Frame {
    middle: [f32; 2],
    /// Two ways along the side
    ways: [Vector; 2],
    /// From places of the picture, counted from the middle, to steps along these ways, by rows
    there: [[f32; 2]; 2],
}

impl Frame {
    fn of(vertices: &[Bent], side: &Side, middle: [f32; 2], up: Vector) -> Option<Frame> {
        let [a, b, c] = side.corners.map(|corner| vertices[corner as usize].vertex.place);
        let (p, q) = (off(side.at[1], side.at[0]), off(side.at[2], side.at[0]));
        let (e, f) = (minus(b, a), minus(c, a));
        let u = times(minus(times(e, q[1]), times(f, p[1])), 1.0 / side.whole);
        let v = times(minus(times(f, p[0]), times(e, q[0])), 1.0 / side.whole);
        let first = unit(minus(u, times(up, dot(u, up))));
        let second = cross(up, first);
        let there = [[dot(u, first), dot(v, first)], [dot(u, second), dot(v, second)]];
        let is_even = turned([there[0][0], there[1][0]], [there[0][1], there[1][1]]).abs() > 1e-9;
        is_even.then_some(Frame { middle, ways: [first, second], there })
    }
    fn lay(&self, at: [f32; 2]) -> [f32; 2] {
        let [u, v] = off(at, self.middle);
        self.there.map(|row| row[0] * u + row[1] * v)
    }
    fn back(&self, [x, y]: [f32; 2]) -> [f32; 2] {
        let [[a, b], [c, d]] = self.there;
        let whole = a * d - b * c;
        [self.middle[0] + (d * x - b * y) / whole, self.middle[1] + (a * y - c * x) / whole]
    }
    fn way(&self, [x, y]: [f32; 2]) -> Vector {
        add(times(self.ways[0], x), times(self.ways[1], y))
    }
}

/// The same outline, so far inside of itself. It goes round to the left.
fn inside(outline: &[[f32; 2]], outwards: &[[f32; 2]], far: f32) -> Vec<[f32; 2]> {
    let middle = mean(outline);
    let room = outline.iter().zip(outwards).map(|(&corner, &out)| off(corner, middle)[0] * out[0] + off(corner, middle)[1] * out[1]).fold(f32::MAX, f32::min);
    let far = far.min(room * 0.98);
    let count = outline.len();
    (0..count)
        .map(|i| {
            let (one, other) = (outwards[(i + count - 1) % count], outwards[i]);
            let k = far / (1.0 + one[0] * other[0] + one[1] * other[1]).max(0.2);
            [outline[i][0] - (one[0] + other[0]) * k, outline[i][1] - (one[1] + other[1]) * k]
        })
        .collect()
}

/// Within so many steps of the world something hides a wall from those who look down at it: the hull does so with the inner sides of the tracks.
const HIDES: f32 = 6.0;

/// How far it is from a place on this way to a side, in lengths of the way. None if it goes past.
fn way_to(from: Vector, way: Vector, [a, b, c]: [Vector; 3]) -> Option<f32> {
    let (one, other) = (minus(b, a), minus(c, a));
    let across = cross(way, other);
    let whole = dot(one, across);
    if whole.abs() < 1e-9 {
        return None;
    }
    let to = minus(from, a);
    let u = dot(to, across) / whole;
    let along = cross(to, one);
    let v = dot(way, along) / whole;
    (u >= 0.0 && v >= 0.0 && u + v <= 1.0).then(|| dot(other, along) / whole)
}

/// A model that grows
struct Builder<'a> {
    vertices: &'a mut Vec<Bent>,
    /// The sides that it had before
    sides: &'a [u32],
    /// The way up, for each bone as it hangs at rest
    ups: &'a [Vector],
    to: Vec<u32>,
}

impl Builder<'_> {
    fn place(&self, side: &Side, parts: [f32; 3]) -> Vector {
        (0..3).fold([0.0; 3], |sum, k| add(sum, times(self.vertices[side.corners[k] as usize].vertex.place, parts[k])))
    }

    /// Puts one of these onto the sides that show it. False if they do not show all of it.
    fn raise(&mut self, raised: &Raised, outline: &[[f32; 2]], surface: &Surface) -> bool {
        let Some(found) = outline.iter().map(|&at| surface.find(at)).collect::<Option<Vec<_>>>() else { return false };
        let middle = mean(outline);
        let Some((side, parts)) = surface.find(middle) else { return false };
        let up = unit(found.iter().fold(side.normal, |sum, (side, _)| add(sum, side.normal)));
        // Around a corner nothing can be laid.
        if found.iter().any(|(side, _)| dot(side.normal, up) < 0.7) {
            return false;
        }
        let (from, like) = (self.place(side, parts), self.vertices[side.corners[0] as usize]);
        // The camera looks down. From there nobody sees what looks down itself, or what has something above it close by.
        let (bone, upwards) = (like.vertex.bone, self.ups[like.vertex.bone as usize]);
        let (high, sight) = (dot(up, upwards), unit(add(up, upwards)));
        let hides = |corners: &[u32]| {
            let corners = [0, 1, 2].map(|k| self.vertices[corners[k] as usize].vertex);
            corners[0].bone == bone && way_to(from, sight, corners.map(|corner| corner.place)).is_some_and(|far| far > 0.02 && far < HIDES)
        };
        if high < -0.3 || high < 0.7 && self.sides.chunks_exact(3).any(hides) {
            return false;
        }
        let Some(frame) = Frame::of(self.vertices, side, middle, up) else { return false };
        let mut flat: Vec<[f32; 2]> = outline.iter().map(|&at| frame.lay(at)).collect();
        if area(&flat) < 0.0 {
            flat.reverse();
        }
        let count = flat.len();
        let outwards: Vec<[f32; 2]> = (0..count)
            .map(|i| {
                let [x, y] = off(flat[(i + 1) % count], flat[i]);
                let long = (x * x + y * y).sqrt().max(1e-9);
                [y / long, -x / long]
            })
            .collect();
        let rings: Vec<Vec<(Vector, [f32; 2])>> = raised
            .rings
            .iter()
            .map(|&[far, high]| {
                let place = |spot: [f32; 2]| {
                    let at = frame.back(spot);
                    let below = surface.find(at).map_or(from, |(side, parts)| self.place(side, parts));
                    (add(below, times(up, high)), at)
                };
                inside(&flat, &outwards, far).into_iter().map(place).collect()
            })
            .collect();
        // The light from ring to ring, for each part of the way
        let slopes: Vec<[f32; 2]> = raised.rings.windows(2).map(|pair| [pair[1][1] - pair[0][1], pair[1][0] - pair[0][0]]).collect();
        let normal = |part: usize, ring: usize, i: usize, corner: usize| {
            let slope = |part: usize| {
                let [x, y] = slopes[part];
                let long = (x * x + y * y).sqrt().max(1e-9);
                [x / long, y / long]
            };
            let mut slant = slope(part);
            if raised.is_soft {
                let beside = if ring == part { part.checked_sub(1) } else { Some(part + 1).filter(|&next| next < slopes.len()) };
                slant = beside.map_or(slant, |beside| [slant[0] + slope(beside)[0], slant[1] + slope(beside)[1]]);
            }
            let mut out = frame.way(outwards[i]);
            if raised.is_round {
                let beside = if corner == i { (i + count - 1) % count } else { corner };
                out = unit(add(out, frame.way(outwards[beside])));
            }
            unit(add(times(out, slant[0]), times(up, slant[1])))
        };
        let mut put = |(place, at): (Vector, [f32; 2]), normal: Vector| {
            let mut bent = like;
            bent.vertex.place = place;
            bent.vertex.coordinates = at;
            bent.vertex.normal = normal.map(|k| (k * 32767.0) as i16);
            self.vertices.push(bent);
            self.vertices.len() as u32 - 1
        };
        for part in 0..slopes.len() {
            for i in 0..count {
                let next = (i + 1) % count;
                let corners =
                    [(part, i), (part, next), (part + 1, next), (part + 1, i)].map(|(ring, corner)| put(rings[ring][corner], normal(part, ring, i, corner)));
                self.to.extend([0, 1, 2, 0, 2, 3].map(|k| corners[k]));
            }
        }
        let lid: Vec<u32> = rings[rings.len() - 1].iter().map(|&corner| put(corner, up)).collect();
        self.to.extend((1..count as u32 - 1).flat_map(|i| [lid[0], lid[i as usize], lid[i as usize + 1]]));
        true
    }

    fn between(&mut self, a: u32, b: u32, part: f32) -> u32 {
        let [one, other] = [a, b].map(|at| self.vertices[at as usize]);
        let mut bent = one;
        let mix = |a: f32, b: f32| a + (b - a) * part;
        bent.vertex.place = std::array::from_fn(|k| mix(one.vertex.place[k], other.vertex.place[k]));
        bent.vertex.normal = std::array::from_fn(|k| mix(one.vertex.normal[k] as f32, other.vertex.normal[k] as f32) as i16);
        bent.vertex.coordinates = std::array::from_fn(|k| mix(one.vertex.coordinates[k], other.vertex.coordinates[k]));
        bent.vertex.detail = std::array::from_fn(|k| mix(one.vertex.detail[k], other.vertex.detail[k]));
        self.vertices.push(bent);
        self.vertices.len() as u32 - 1
    }

    /// Takes what lies in an outline out of the sides.
    fn cut(&mut self, chart: &mut Chart, outline: &[[f32; 2]]) {
        let sign = if area(outline) < 0.0 { -1.0 } else { 1.0 };
        let mut sides = Vec::with_capacity(chart.sides.len());
        for side in std::mem::take(&mut chart.sides) {
            let (mut rest, mut outside) = (side.clone(), Vec::new());
            for i in 0..outline.len() {
                let (a, b) = (outline[i], outline[(i + 1) % outline.len()]);
                let way = off(b, a);
                let long = (way[0] * way[0] + way[1] * way[1]).sqrt().max(1e-9);
                // How far inside of this edge, in parts of the picture
                let far: Vec<f32> = rest.iter().map(|&corner| sign * turned(way, off(self.vertices[corner as usize].vertex.coordinates, a)) / long).collect();
                let (mut within, mut beyond) = (Vec::new(), Vec::new());
                for k in 0..rest.len() {
                    let next = (k + 1) % rest.len();
                    if far[k] >= -1e-6 {
                        within.push(rest[k]);
                    }
                    if far[k] <= 1e-6 {
                        beyond.push(rest[k]);
                    }
                    if far[k].abs() > 1e-6 && far[next].abs() > 1e-6 && far[k] * far[next] < 0.0 {
                        let crossing = self.between(rest[k], rest[next], far[k] / (far[k] - far[next]));
                        within.push(crossing);
                        beyond.push(crossing);
                    }
                }
                if beyond.len() > 2 {
                    outside.push(beyond);
                }
                rest = within;
                if rest.len() < 3 {
                    break;
                }
            }
            if rest.len() < 3 { sides.push(side) } else { sides.extend(outside) }
        }
        chart.sides = sides;
    }

    /// The sides that are left, in threes. Where a corner of one lies on the edge of another, that one gets it too, or there would be gaps.
    fn close(&mut self, chart: &Chart) {
        if chart.sides.iter().all(|side| side.len() == 3) {
            return self.to.extend(chart.sides.iter().flatten());
        }
        let mut all: Vec<u32> = chart.sides.iter().flatten().copied().collect();
        all.sort_by_key(|&corner| key(&self.vertices[corner as usize]));
        all.dedup_by_key(|corner| key(&self.vertices[*corner as usize]));
        let place = |vertices: &[Bent], corner: u32| vertices[corner as usize].vertex.place;
        for side in &chart.sides {
            let mut rim: Vec<u32> = Vec::with_capacity(2 * side.len());
            for k in 0..side.len() {
                let [a, b] = [side[k], side[(k + 1) % side.len()]];
                let from = place(self.vertices, a);
                let way = minus(place(self.vertices, b), from);
                let long = dot(way, way);
                rim.push(a);
                if long < SAME * SAME {
                    rim.pop();
                    continue;
                }
                let mut on: Vec<(f32, u32)> = all
                    .iter()
                    .filter_map(|&corner| {
                        let to = minus(place(self.vertices, corner), from);
                        let part = dot(to, way) / long;
                        let beside = minus(to, times(way, part));
                        let margin = 2.0 * SAME / long.sqrt();
                        (part > margin && part < 1.0 - margin && dot(beside, beside) < SAME * SAME).then_some((part, corner))
                    })
                    .collect();
                on.sort_by(|a, b| a.0.total_cmp(&b.0));
                for (part, _) in on {
                    let corner = self.between(a, b, part);
                    rim.push(corner);
                }
            }
            if rim.len() == 3 {
                self.to.extend(rim);
            } else if rim.len() > 3 {
                let half = rim.len() / 2;
                let middle = self.between(rim[0], rim[half], 0.5);
                let corners: Vec<Bent> = rim.iter().map(|&corner| self.vertices[corner as usize]).collect();
                let bent = &mut self.vertices[middle as usize].vertex;
                bent.place = mean(&corners.iter().map(|corner| corner.vertex.place).collect::<Vec<_>>());
                bent.coordinates = mean(&corners.iter().map(|corner| corner.vertex.coordinates).collect::<Vec<_>>());
                for k in 0..rim.len() {
                    self.to.extend([middle, rim[k], rim[(k + 1) % rim.len()]]);
                }
            }
        }
    }
}

/// Lays the reliefs onto what the last level has, and makes the level `RELIEF` of it. Of each vertex whether it throws a shadow. None if the model has nothing that has one.
pub fn raise(round: &mut Round, batches: &[Batch], reliefs: &Reliefs, ups: &[Vector]) -> Option<Vec<bool>> {
    let mut casts = vec![true; round.vertices.len()];
    let mut has_any = false;
    for (number, batch) in batches.iter().enumerate().take(round.spans.len()) {
        let (first, count) = round.spans[number][RELIEF - 1];
        round.spans[number][RELIEF] = (first, count);
        let relief = reliefs.get(&batch.look.texture).filter(|_| batch.look.blend == Blend::None && !round.is_soft);
        let Some(relief) = relief else { continue };
        let sides = round.indices[first as usize..(first + count) as usize].to_vec();
        let mut builder = Builder { vertices: &mut round.vertices, sides: &sides, ups, to: Vec::new() };
        for mut chart in charts(builder.vertices, &sides) {
            let surface = Surface::of(builder.vertices, &chart);
            let mut holes: Vec<Vec<[f32; 2]>> = Vec::new();
            for raised in relief {
                let least = [0, 1].map(|k| raised.outline.iter().map(|at| at[k]).fold(f32::MAX, f32::min));
                let most = [0, 1].map(|k| raised.outline.iter().map(|at| at[k]).fold(f32::MIN, f32::max));
                // A picture may lie on them several times.
                let times = [0, 1].map(|k| ((chart.least[k] - least[k] - 0.01).ceil() as i32, (chart.most[k] - most[k] + 0.01).floor() as i32));
                for across in times[0].0..=times[0].1 {
                    for along in times[1].0..=times[1].1 {
                        let outline: Vec<[f32; 2]> = raised.outline.iter().map(|at| [at[0] + across as f32, at[1] + along as f32]).collect();
                        if raised.is_within() && !holes.iter().any(|hole| has(hole, mean(&outline)) || outline.iter().any(|&at| has(hole, at))) {
                            continue;
                        }
                        if builder.raise(raised, &outline, &surface) {
                            has_any = true;
                            casts.resize(builder.vertices.len(), !raised.is_low);
                            if raised.is_hole() {
                                builder.cut(&mut chart, &outline);
                                casts.resize(builder.vertices.len(), true);
                                holes.push(outline);
                            }
                        }
                    }
                }
            }
            builder.close(&chart);
            casts.resize(builder.vertices.len(), true);
        }
        let to = builder.to;
        round.spans[number][RELIEF] = (round.indices.len() as u32, to.len() as u32);
        round.indices.extend(to);
    }
    has_any.then_some(casts)
}
