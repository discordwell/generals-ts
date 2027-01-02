//! The same surface with fewer and fewer faces, for what is far away (Garland and Heckbert, 1997). Edges are folded up into one of their ends, those first that lie flattest, so each corner that is left stands where one of the old ones
//! did, and all levels share their corners. Where the picture has a seam, or the light an edge, the corners on both sides of it move together and keep what they look like: the paint is drawn a little longer there, which counts as if
//! the surface lay beside itself. Where a corner would bring a face the light of another, as a wall that of the roof when the bevel between them is gone, the face keeps the normal that it had.

use std::collections::{BTreeMap, BTreeSet};

use crate::format::Plain;
use crate::pose::{Vector, cross, dot};
use crate::shadow::same_places;

/// What a fold may turn a face by: a third of a right angle is the cosine of 60 degrees.
const TURNS: f32 = 0.5;
/// So much farther than in the file, in radians, the light of a corner may look away from its face: some 30 degrees. With less a ball gets edges.
const ASIDE: f32 = 0.5;
/// Of those that could be folded up in a round, the cheapest of so many
const AT_ONCE: usize = 3;
/// Paint that lies beside its place is seen so much less than a surface that does, and a seam between two pieces of the picture.
const PAINT: f32 = 0.3;
const SEAM: f32 = 0.7;
/// What hangs together and is longer than so many times what a level may be off does not sink into what lies below it.
const LARGE: f32 = 10.0;
/// For `Surface::speck`: it would be a point.
pub const SPECK: f32 = 2.0;
/// A round that leaves out fewer than one in so many is the last one.
const ENOUGH: usize = 20;

/// How far a place is from some planes: the sum of the squares, each with its weight
#[derive(Clone, Copy, Default)]
struct Planes {
    squares: [f64; 9],
    rest: f64,
    weight: f64,
}
impl Planes {
    fn of(normal: Vector, place: Vector, weight: f32) -> Planes {
        let [a, b, c] = normal.map(f64::from);
        Planes::by([a, b, c, -(a * place[0] as f64 + b * place[1] as f64 + c * place[2] as f64)], weight as f64)
    }
    /// The square of a x + b y + c z + d
    fn by([a, b, c, d]: [f64; 4], w: f64) -> Planes {
        Planes { squares: [a * a, b * b, c * c, a * b, a * c, b * c, a * d, b * d, c * d].map(|k| k * w), rest: d * d * w, weight: w }
    }
    fn add(&mut self, other: &Planes) {
        self.squares.iter_mut().zip(other.squares).for_each(|(to, from)| *to += from);
        self.rest += other.rest;
        self.weight += other.weight;
    }
    fn sum_at(&self, place: Vector) -> f64 {
        let [x, y, z] = place.map(f64::from);
        let [aa, bb, cc, ab, ac, bc, ad, bd, cd] = self.squares;
        aa * x * x + bb * y * y + cc * z * z + 2.0 * (ab * x * y + ac * x * z + bc * y * z + ad * x + bd * y + cd * z) + self.rest
    }
    /// The square of the distance, on average
    fn at(&self, place: Vector) -> f32 {
        let sum = self.sum_at(place);
        if sum > 0.0 && self.weight > 0.0 { (sum / self.weight) as f32 } else { 0.0 }
    }
}

/// Where in the picture each place around a corner lies, and so how far beside its own the paint is that it gets, in steps of the world: a sum of squares as above (Hoppe, 1999)
#[derive(Clone, Copy, Default)]
struct Paint {
    /// For both ways of the picture: how far along it a place lies, once squared, and once by itself with its weight
    ways: [(Planes, [f64; 4]); 2],
    /// Steps of the world for one of the picture, squared, with its weight
    size: f64,
    weight: f64,
}
impl Paint {
    /// None if all of the triangle has one point of the picture.
    fn of(places: [Vector; 3], at: [[f32; 2]; 3]) -> Option<Paint> {
        let to = |a: Vector| a.map(f64::from);
        let inner = |a: [f64; 3], b: [f64; 3]| a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        let (one, other) = (to(minus(places[1], places[0])), to(minus(places[2], places[0])));
        let (aa, ab, bb) = (inner(one, one), inner(one, other), inner(other, other));
        let square = aa * bb - ab * ab;
        let along = |k: usize| [1, 2].map(|i| (at[i][k] - at[0][k]) as f64);
        let (u, v) = (along(0), along(1));
        let covers = (u[0] * v[1] - u[1] * v[0]).abs();
        if square <= 0.0 || covers < 1e-12 {
            return None;
        }
        let (weight, size) = (square.sqrt(), (square.sqrt() / covers).sqrt());
        let ways = [u, v].map(|[a, b]| [(bb * a - ab * b) / square * size, (aa * b - ab * a) / square * size]);
        let ways = std::array::from_fn(|k| {
            let [x, y, z] = std::array::from_fn(|i| ways[k][0] * one[i] + ways[k][1] * other[i]);
            let way = [x, y, z, at[0][k] as f64 * size - inner([x, y, z], to(places[0]))];
            (Planes::by(way, weight), way.map(|part| part * weight * size))
        });
        Some(Paint { ways, size: size * size * weight, weight })
    }
    fn add(&mut self, other: &Paint) {
        for ((planes, sums), (theirs, more)) in self.ways.iter_mut().zip(&other.ways) {
            planes.add(theirs);
            sums.iter_mut().zip(more).for_each(|(sum, more)| *sum += more);
        }
        self.size += other.size;
        self.weight += other.weight;
    }
    /// The square of how far beside its place the paint is when a corner with this point of the picture stands there
    fn at(&self, place: Vector, at: [f32; 2]) -> f32 {
        let [x, y, z] = place.map(f64::from);
        let sum: f64 = self
            .ways
            .iter()
            .zip(at)
            .map(|((planes, [a, b, c, d]), at)| planes.sum_at(place) - 2.0 * at as f64 * (a * x + b * y + c * z + d) + at as f64 * at as f64 * self.size)
            .sum();
        if sum > 0.0 && self.weight > 0.0 { (sum / self.weight) as f32 } else { 0.0 }
    }
}

/// The triangles that reach into each cell of the room around them, the numbers of a cell behind one another
struct Cells {
    least: Vector,
    size: f32,
    across: [usize; 3],
    first: Vec<u32>,
    all: Vec<u32>,
}
impl Cells {
    /// Not more than so many, however large the thing is
    const MOST: f32 = 40_000.0;
    fn of(corners: &[[Vector; 3]], size: f32) -> Cells {
        let end = |k: usize, pick: fn(f32, f32) -> f32, from: f32| corners.iter().flatten().fold(from, |end, place| pick(end, place[k]));
        let (least, most) = ([0, 1, 2].map(|k| end(k, f32::min, f32::MAX)), [0, 1, 2].map(|k| end(k, f32::max, f32::MIN)));
        let room: f32 = (0..3).map(|k| (most[k] - least[k]) / size + 1.0).product();
        let size = size * (room / Self::MOST).cbrt().max(1.0);
        let across = [0, 1, 2].map(|k| ((most[k] - least[k]) / size) as usize + 1);
        let mut cells = Cells { least, size, across, first: vec![0; across.iter().product::<usize>() + 1], all: Vec::new() };
        let mut pairs: Vec<(u32, u32)> = Vec::new();
        for (at, t) in corners.iter().enumerate() {
            let [from, to] = [f32::min as fn(f32, f32) -> f32, f32::max].map(|pick| cells.cell([0, 1, 2].map(|k| pick(pick(t[0][k], t[1][k]), t[2][k]))));
            for x in from[0]..=to[0] {
                for y in from[1]..=to[1] {
                    pairs.extend((from[2]..=to[2]).map(|z| (cells.number([x, y, z]), at as u32)));
                }
            }
        }
        pairs.sort_unstable();
        pairs.iter().for_each(|&(cell, _)| cells.first[cell as usize + 1] += 1);
        (1..cells.first.len()).for_each(|cell| cells.first[cell] += cells.first[cell - 1]);
        cells.all = pairs.into_iter().map(|(_, at)| at).collect();
        cells
    }
    /// Who lies outside is in the cell at the rim.
    fn cell(&self, place: Vector) -> [usize; 3] {
        [0, 1, 2].map(|k| (((place[k] - self.least[k]) / self.size) as usize).min(self.across[k] - 1))
    }
    fn number(&self, [x, y, z]: [usize; 3]) -> u32 {
        ((x * self.across[1] + y) * self.across[2] + z) as u32
    }
    fn at(&self, cell: u32) -> &[u32] {
        &self.all[self.first[cell as usize] as usize..self.first[cell as usize + 1] as usize]
    }
}

/// What lies below the faces at each point, if it looks the same way: the normal of such a face, and how far below it that is, up to `most`. A grille on a hull may not sink into it, though it is off by little.
fn depths(surface: &Surface, point_of: &[u32], triangles: &[(u32, [u32; 3])], points: usize, most: f32) -> Vec<Vec<(Vector, f32)>> {
    let mut depths = vec![Vec::new(); points];
    let Some(meet) = surface.meet else { return depths };
    let corners: Vec<[Vector; 3]> = triangles.iter().map(|(_, t)| t.map(|corner| surface.places[corner as usize])).collect();
    let normals: Vec<Vector> =
        corners.iter().map(|&[a, b, c]| cross(minus(b, a), minus(c, a))).map(|normal| normal.map(|k| k / length(normal).max(f32::MIN_POSITIVE))).collect();
    // Which parts there are, and which of them meet: asked once for each pair of parts, and not for each of triangles
    let part_of = |corner: u32| surface.parts[corner as usize];
    let mut parts: Vec<u32> = triangles.iter().map(|(_, t)| part_of(t[0])).collect();
    parts.sort_unstable();
    parts.dedup();
    let meets: Vec<bool> = parts.iter().flat_map(|&a| parts.iter().map(move |&b| meet(a, b))).collect();
    let part_at: Vec<usize> = triangles.iter().map(|(_, t)| parts.partition_point(|&part| part < part_of(t[0]))).collect();
    let cells = Cells::of(&corners, most.max(0.5));
    let mut done = BTreeSet::new();
    for (at, (_, t)) in triangles.iter().enumerate() {
        let (normal, mine) = (normals[at], &meets[part_at[at] * parts.len()..]);
        for corner in *t {
            let (point, place) = (point_of[corner as usize], surface.places[corner as usize]);
            if !done.insert((point, normal.map(|k| (k * 20.0) as i8))) {
                continue;
            }
            let mut least = most;
            let [here, below] = [0.0, most].map(|way| cells.number(cells.cell([0, 1, 2].map(|k| place[k] - normal[k] * way))));
            let middle = cells.number(cells.cell([0, 1, 2].map(|k| place[k] - normal[k] * most * 0.5)));
            for (number, cell) in [here, middle, below].into_iter().enumerate() {
                if [here, middle][..number].contains(&cell) {
                    continue;
                }
                for &other in cells.at(cell) {
                    let (up, [a, b, c]) = (normals[other as usize], corners[other as usize]);
                    let steep = dot(up, normal);
                    if steep < 0.5 || !mine[part_at[other as usize]] {
                        continue;
                    }
                    let depth = dot(minus(place, a), up) / steep;
                    if depth <= 1e-4 || depth >= least || triangles[other as usize].1.iter().any(|&corner| point_of[corner as usize] == point) {
                        continue;
                    }
                    let hit = minus(place, normal.map(|k| k * depth));
                    if [(a, b), (b, c), (c, a)]
                        .into_iter()
                        .all(|(from, to)| dot(cross(minus(to, from), minus(hit, from)), up) >= -1e-3 * length(minus(to, from)))
                    {
                        least = depth;
                    }
                }
            }
            if least < most {
                depths[point as usize].push((normal, least));
            }
        }
    }
    depths
}

fn minus(a: Vector, b: Vector) -> Vector {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn length(a: Vector) -> f32 {
    dot(a, a).sqrt()
}

struct Edge {
    points: [u32; 2],
    /// Its corners in one of the triangles that meet there
    ends: [u32; 2],
    sides: u32,
    /// The picture goes on elsewhere on its other side.
    is_seam: bool,
}

/// The triangles around each point, one behind the other
struct Around {
    first: Vec<u32>,
    all: Vec<u32>,
}
impl Around {
    fn of(&self, point: u32) -> &[u32] {
        &self.all[self.first[point as usize] as usize..self.first[point as usize + 1] as usize]
    }
}

fn name_in(renamed: &[[u32; 2]], corner: u32) -> Option<u32> {
    renamed.iter().find(|pair| pair[0] == corner).map(|pair| pair[1])
}

pub struct Surface<'a> {
    /// Corners of one part with the same place belong together, whatever else differs in them.
    pub places: &'a [Vector],
    pub normals: &'a [Vector],
    /// Where the corners lie in the picture. An edge with another place in it on each side is a seam.
    pub coordinates: &'a [[f32; 2]],
    /// Parts come and go by themselves.
    pub parts: &'a [u32],
    /// Whether both of these parts can be seen at once: nobody has two shirts. None: nobody sees any of it, so it may sink into what lies below.
    pub meet: Option<&'a dyn Fn(u32, u32) -> bool>,
    /// How differently two corners go with their bones, from 0 to 1: an elbow is not flat, though it is at rest.
    pub apart: &'a dyn Fn(u32, u32) -> f32,
    /// What hangs together and is smaller than so many times what a level may be off is left out of it.
    pub speck: f32,
}

/// What is left of the triangles, and how far it is from where all of them were. Each keeps its number.
pub struct Fewer {
    pub triangles: Vec<(u32, [u32; 3])>,
    pub error: f32,
}

/// A corner that only the simpler forms have, behind those of the surface: it lies where the first of these does and goes with its bones, has the light of the second and the paint of the third.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Mixed {
    pub lies: u32,
    pub normal_of: u32,
    pub painted_as: u32,
}
impl Plain for Mixed {}

/// The corners of a surface, and behind them those that are made of two or three of these
struct Corners<'a> {
    surface: &'a Surface<'a>,
    mixed: Vec<Mixed>,
    known: BTreeMap<Mixed, u32>,
}
impl Corners<'_> {
    fn of(&self, corner: u32) -> Mixed {
        (corner as usize).checked_sub(self.surface.places.len()).map_or(Mixed { lies: corner, normal_of: corner, painted_as: corner }, |at| self.mixed[at])
    }
    fn place(&self, corner: u32) -> Vector {
        self.surface.places[self.of(corner).lies as usize]
    }
    fn normal(&self, corner: u32) -> Vector {
        self.surface.normals[self.of(corner).normal_of as usize]
    }
    fn with(&mut self, mixed: Mixed) -> u32 {
        if mixed.lies == mixed.normal_of && mixed.lies == mixed.painted_as {
            return mixed.lies;
        }
        *self.known.entry(mixed).or_insert_with(|| {
            self.mixed.push(mixed);
            (self.surface.places.len() + self.mixed.len() - 1) as u32
        })
    }

    /// Those that one of the levels still has, since most were only on the way, and the levels get their new numbers.
    fn used(&self, levels: &mut [Fewer]) -> Vec<Mixed> {
        let first = self.surface.places.len() as u32;
        let (mut numbers, mut used) = (vec![u32::MAX; self.mixed.len()], Vec::new());
        for corner in levels.iter_mut().flat_map(|level| &mut level.triangles).flat_map(|(_, t)| t).filter(|corner| **corner >= first) {
            let number = &mut numbers[(*corner - first) as usize];
            if *number == u32::MAX {
                *number = first + used.len() as u32;
                used.push(self.mixed[(*corner - first) as usize]);
            }
            *corner = *number;
        }
        used
    }

    /// Gives a face whose corners now have the light of another one the normals that it had in the file, if they fit it better. What is aside there already its maker wants so.
    fn turn(&mut self, file: &[u32], levels: &mut [Fewer]) {
        let aside = |own: &Self, t: [u32; 3], normal: Vector| {
            let [a, b, c] = t.map(|corner| own.place(corner));
            let face = cross(minus(b, a), minus(c, a));
            (dot(face, normal) / (length(face) * length(normal)).max(f32::MIN_POSITIVE)).clamp(-1.0, 1.0).acos()
        };
        // Neighbours on the same wall share theirs.
        let mut known = BTreeMap::new();
        for (number, t) in levels.iter_mut().flat_map(|level| &mut level.triangles) {
            let (now, before) = (*t, file.as_chunks().0[*number as usize]);
            let most = ASIDE + before.map(|corner| aside(self, before, self.normal(corner))).into_iter().fold(0.0, |most, k| if k > most { k } else { most });
            for (corner, own) in t.iter_mut().zip(before) {
                let (off, normal) = (aside(self, now, self.normal(*corner)), self.normal(own));
                if off > most && aside(self, now, normal) < off {
                    let normal_of = *known.entry((*corner, normal.map(|k| (k * 64.0) as i8))).or_insert(own);
                    *corner = self.with(Mixed { normal_of, ..self.of(*corner) });
                }
            }
        }
    }
}

/// What takes the place of a corner when an edge is folded up
#[derive(Clone, Copy, PartialEq)]
enum Becomes {
    This(u32),
    /// It goes to the place of this one, and looks as it did.
    There(u32),
}

/// One after the other, each with as few triangles as it takes to be off by no more than one of these.
pub fn fewer(surface: &Surface, file: &[u32], errors: &[f32]) -> (Vec<Fewer>, Vec<Mixed>) {
    let Surface { places, parts, coordinates, apart, .. } = *surface;
    let point_of = {
        let same = same_places(places);
        let mut all: Vec<(u32, u32)> = same.iter().copied().zip(parts.iter().copied()).collect();
        all.sort_unstable();
        all.dedup();
        same.iter().zip(parts).map(|(&place, &part)| all.partition_point(|&one| one < (place, part)) as u32).collect::<Vec<u32>>()
    };
    let points = point_of.iter().max().map_or(0, |&most| most as usize + 1);
    let mut place_of = vec![[0.0; 3]; points];
    places.iter().zip(&point_of).for_each(|(&place, &point)| place_of[point as usize] = place);
    let mut corners = Corners { surface, mixed: Vec::new(), known: BTreeMap::new() };
    let mut triangles: Vec<(u32, [u32; 3])> = file.as_chunks().0.iter().enumerate().map(|(number, &t)| (number as u32, t)).collect();
    let is_there = |corners: &Corners, t: [u32; 3]| {
        let [a, b, c] = t.map(|corner| point_of[corners.of(corner).lies as usize]);
        a != b && b != c && c != a
    };
    triangles.retain(|&(_, t)| is_there(&corners, t));

    let mut planes = vec![Planes::default(); points];
    let mut paints = vec![Paint::default(); places.len()];
    for (_, t) in &triangles {
        if let Some(paint) = Paint::of(t.map(|corner| places[corner as usize]), t.map(|corner| coordinates[corner as usize])) {
            t.iter().for_each(|&corner| paints[corner as usize].add(&paint));
        }
    }
    let mut depths = depths(surface, &point_of, &triangles, points, 2.0 * errors.iter().fold(0.0, |most, &error| f32::max(most, error)));
    let edges_of = |corners: &Corners, triangles: &[(u32, [u32; 3])]| {
        let mut edges: Vec<Edge> = Vec::with_capacity(3 * triangles.len());
        for (_, t) in triangles {
            let t = t.map(|corner| corners.of(corner).lies);
            for k in 0..3 {
                let (a, b) = (t[k], t[(k + 1) % 3]);
                let ends = if point_of[a as usize] < point_of[b as usize] { [a, b] } else { [b, a] };
                edges.push(Edge { points: ends.map(|corner| point_of[corner as usize]), ends, sides: 1, is_seam: false });
            }
        }
        edges.sort_unstable_by_key(|edge| (edge.points, edge.ends));
        edges.dedup_by(|next, edge| {
            let is_same = next.points == edge.points;
            edge.sides += is_same as u32;
            edge.is_seam |= is_same && (0..2).any(|k| coordinates[next.ends[k] as usize] != coordinates[edge.ends[k] as usize]);
            is_same
        });
        edges
    };
    let edges = edges_of(&corners, &triangles);
    let edge_at = |a: u32, b: u32| edges.binary_search_by_key(&[a.min(b), a.max(b)], |edge| edge.points).ok().map(|at| &edges[at]);
    // What holds the seams of the picture where they are, apart from the surface: on a large plate a small hatch would be lost in it.
    let mut seams = vec![Planes::default(); points];
    for (_, t) in &triangles {
        let [a, b, c] = t.map(|corner| places[corner as usize]);
        let normal = cross(minus(b, a), minus(c, a));
        let twice = length(normal);
        if twice <= 0.0 {
            continue;
        }
        let normal = normal.map(|k| k / twice);
        let t = t.map(|corner| point_of[corner as usize]);
        for point in t {
            planes[point as usize].add(&Planes::of(normal, a, twice));
        }
        // A wall on each open border keeps it where it is, and one on each seam.
        for k in 0..3 {
            let (a, b) = (t[k], t[(k + 1) % 3]);
            let edge = edge_at(a, b);
            if edge.is_some_and(|edge| edge.sides == 1 || edge.is_seam) {
                let along = minus(place_of[b as usize], place_of[a as usize]);
                let wall = cross(along, normal);
                let size = length(wall);
                let wall = Planes::of(wall.map(|k| k / size), place_of[a as usize], size * size);
                let held = if edge.is_some_and(|edge| edge.sides == 1) { &mut planes } else { &mut seams };
                held[a as usize].add(&wall);
                held[b as usize].add(&wall);
            }
        }
    }

    let mut error = 0.0_f32;
    let mut done = Vec::new();
    for &most in errors {
        let whole = triangles.len();
        let sizes = sizes(&triangles, &corners, &point_of, points);
        triangles.retain(|(_, t)| sizes[point_of[corners.of(t[0]).lies as usize] as usize] >= surface.speck * most);
        error = if triangles.len() < whole { most } else { error };
        loop {
            let before = triangles.len();
            let edges = edges_of(&corners, &triangles);
            let point = |corner: u32| point_of[corners.of(corner).lies as usize];
            // The triangles of each point
            let mut around = Around { first: vec![0; points + 1], all: vec![0; 3 * triangles.len()] };
            triangles.iter().flat_map(|(_, t)| t).for_each(|&corner| around.first[point(corner) as usize] += 1);
            let mut sum = 0;
            for first in &mut around.first {
                sum += *first;
                *first = sum;
            }
            for (at, (_, t)) in triangles.iter().enumerate() {
                for &corner in t {
                    let first = &mut around.first[point(corner) as usize];
                    *first -= 1;
                    around.all[*first as usize] = at as u32;
                }
            }
            let mut is_border = vec![false; points];
            // How differently the others around a point go with their bones: without it a joint would spread as far as they are
            let mut joint = vec![0.0_f32; points];
            for &Edge { points, ends, sides, .. } in &edges {
                let apart = apart(ends[0], ends[1]);
                for point in points.map(|point| point as usize) {
                    is_border[point] |= sides != 2;
                    joint[point] = if apart > joint[point] { apart } else { joint[point] };
                }
            }
            let mut folds: Vec<(f32, u32, u32)> = Vec::with_capacity(edges.len());
            for &Edge { points: [a, b], sides, .. } in &edges {
                let way = 0.5 * length(minus(place_of[a as usize], place_of[b as usize]));
                let cheaper = [(a, b), (b, a)]
                    .into_iter()
                    .filter(|&(from, _)| !is_border[from as usize] || sides != 2)
                    .map(|(from, to)| {
                        let mut all = planes[from as usize];
                        all.add(&planes[to as usize]);
                        let bent = way * joint[from as usize];
                        let mut paint = seams[from as usize];
                        paint.add(&seams[to as usize]);
                        (all.at(place_of[to as usize]) + bent * bent + SEAM * SEAM * paint.at(place_of[to as usize]), from, to)
                    })
                    .min_by(|a, b| a.0.total_cmp(&b.0));
                folds.extend(cheaper);
            }
            folds.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
            let count = folds.len().div_ceil(AT_ONCE);
            let mut is_touched = vec![false; points];
            for &(cost, from, to) in folds[..count].iter().take_while(|fold| fold.0 <= most * most) {
                if is_touched[from as usize] || is_touched[to as usize] {
                    continue;
                }
                let Some((renamed, sinks)) = can_fold(
                    &triangles,
                    &around,
                    &corners,
                    &point_of,
                    if sizes[from as usize] < LARGE * most { &[] } else { &depths[from as usize] },
                    from,
                    to,
                ) else {
                    continue;
                };
                let beside = renamed.iter().map(|&(old, new)| {
                    let painted_as = corners.of(if let Becomes::This(new) = new { new } else { old }).painted_as;
                    paints[old as usize].at(place_of[to as usize], coordinates[painted_as as usize])
                });
                let cost = (cost + PAINT * PAINT * beside.fold(0.0, f32::max)).sqrt();
                if cost > most {
                    continue;
                }
                let renamed: Vec<[u32; 2]> = renamed
                    .into_iter()
                    .map(|(old, new)| match new {
                        Becomes::This(new) => [old, new],
                        Becomes::There(new) => [old, corners.with(Mixed { lies: corners.of(new).lies, ..corners.of(old) })],
                    })
                    .collect();
                paints.resize(places.len() + corners.mixed.len(), Paint::default());
                for &[old, new] in &renamed {
                    let moved = paints[old as usize];
                    paints[new as usize].add(&moved);
                }
                let moved: Vec<(Vector, f32)> = std::mem::take(&mut depths[from as usize]).into_iter().map(|(normal, depth)| (normal, depth - sinks)).collect();
                depths[to as usize].extend(moved);
                for &at in around.of(from) {
                    for corner in &mut triangles[at as usize].1 {
                        is_touched[point_of[corners.of(*corner).lies as usize] as usize] = true;
                        *corner = name_in(&renamed, *corner).unwrap_or(*corner);
                    }
                }
                is_touched[to as usize] = true;
                let moved = planes[from as usize];
                planes[to as usize].add(&moved);
                let moved = seams[from as usize];
                seams[to as usize].add(&moved);
                error = if cost > error { cost } else { error };
            }
            triangles.retain(|&(_, t)| is_there(&corners, t));
            if (before - triangles.len()) * ENOUGH <= before {
                break;
            }
        }
        done.push(Fewer { triangles: triangles.clone(), error });
    }
    corners.turn(file, &mut done);
    let mixed = corners.used(&mut done);
    (done, mixed)
}

/// For each point the longest side of all that hangs together with it
fn sizes(triangles: &[(u32, [u32; 3])], corners: &Corners, point_of: &[u32], points: usize) -> Vec<f32> {
    fn first_of(first: &mut [u32], mut point: u32) -> u32 {
        while first[point as usize] != point {
            first[point as usize] = first[first[point as usize] as usize];
            point = first[point as usize];
        }
        point
    }
    let point = |corner: u32| point_of[corners.of(corner).lies as usize];
    let mut first: Vec<u32> = (0..points as u32).collect();
    for (_, t) in triangles {
        let [a, b, c] = t.map(|corner| first_of(&mut first, point(corner)));
        (first[b as usize], first[c as usize]) = (a, a);
    }
    let mut ends = vec![[[f32::MAX; 3], [f32::MIN; 3]]; points];
    for &corner in triangles.iter().flat_map(|(_, t)| t) {
        let (place, [least, most]) = (corners.place(corner), &mut ends[first_of(&mut first, point(corner)) as usize]);
        for k in 0..3 {
            least[k] = if place[k] < least[k] { place[k] } else { least[k] };
            most[k] = if place[k] > most[k] { place[k] } else { most[k] };
        }
    }
    let longest = |[least, most]: [Vector; 2]| (0..3).map(|k| most[k] - least[k]).fold(0.0, f32::max);
    (0..points as u32).map(|point| longest(ends[first_of(&mut first, point) as usize])).collect()
}

/// What takes the place of which corner when the edge goes up into `to`, and how far the faces that stay go inwards there. None if it would turn a face over or leave two faces lying on each other.
fn can_fold(
    triangles: &[(u32, [u32; 3])],
    around: &Around,
    corners: &Corners,
    point_of: &[u32],
    below: &[(Vector, f32)],
    from: u32,
    to: u32,
) -> Option<(Vec<(u32, Becomes)>, f32)> {
    let point = |corner: u32| point_of[corners.of(corner).lies as usize];
    let mut renamed: Vec<(u32, Becomes)> = Vec::new();
    let (mut between, mut beside, mut there) = (0, Vec::new(), 0);
    for &at in around.of(from) {
        let t = triangles[at as usize].1;
        let corner_at = |wanted: u32| t.into_iter().find(|&corner| point(corner) == wanted);
        beside.extend(t.map(point));
        if let (Some(old), Some(new)) = (corner_at(from), corner_at(to)) {
            (between, there) = (between + 1, new);
            match renamed.iter_mut().find(|(one, _)| *one == old) {
                None => renamed.push((old, Becomes::This(new))),
                Some((_, one)) if *one != Becomes::This(new) => *one = Becomes::There(new),
                _ => {}
            }
        }
    }
    beside.sort_unstable();
    beside.dedup();
    let mut theirs: Vec<u32> = around.of(to).iter().flat_map(|&at| triangles[at as usize].1.map(point)).collect();
    theirs.sort_unstable();
    theirs.dedup();
    let shared = beside.iter().filter(|&&one| one != from && one != to && theirs.binary_search(&one).is_ok()).count();
    if shared != between {
        return None;
    }
    let mut sinks = 0.0;
    for &at in around.of(from) {
        let t = triangles[at as usize].1;
        if t.iter().any(|&corner| point(corner) == to) {
            continue;
        }
        let normal = |[a, b, c]: [Vector; 3]| cross(minus(b, a), minus(c, a));
        let (old, new) =
            (normal(t.map(|corner| corners.place(corner))), normal(t.map(|corner| corners.place(if point(corner) == from { there } else { corner }))));
        if dot(old, new) <= TURNS * length(old) * length(new) {
            return None;
        }
        let at_from = t.into_iter().find(|&corner| point(corner) == from)?;
        let normal = old.map(|k| k / length(old).max(f32::MIN_POSITIVE));
        let sink = dot(normal, minus(corners.place(at_from), corners.place(there)));
        if below.iter().any(|&(way, depth)| dot(way, normal) > 0.7 && sink > 0.5 * depth) {
            return None;
        }
        sinks = f32::max(sinks, sink);
        for corner in t.into_iter().filter(|&corner| point(corner) == from) {
            if renamed.iter().all(|(old, _)| *old != corner) {
                renamed.push((corner, Becomes::There(there)));
            }
        }
    }
    Some((renamed, sinks))
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;

    /// A ball of so many rings, with a seam from pole to pole as an unfolding has it
    fn ball(rings: u32) -> (Vec<Vector>, Vec<u32>) {
        let across = 2 * rings;
        let places = (0..=rings)
            .flat_map(|ring| {
                (0..=across).map(move |turn| {
                    let (down, round) = (ring as f32 / rings as f32 * std::f32::consts::PI, (turn % across) as f32 / across as f32 * std::f32::consts::TAU);
                    let wide = if ring % rings == 0 { 0.0 } else { down.sin() };
                    [wide * round.cos(), wide * round.sin(), down.cos()]
                })
            })
            .collect();
        let at = |ring: u32, turn: u32| ring * (across + 1) + turn;
        let corners = (0..rings)
            .flat_map(|ring| {
                (0..across).flat_map(move |turn| {
                    [[at(ring, turn), at(ring + 1, turn), at(ring + 1, turn + 1)], [at(ring, turn), at(ring + 1, turn + 1), at(ring, turn + 1)]]
                })
            })
            .flatten()
            .collect();
        (places, corners)
    }

    #[test]
    fn a_ball_stays_one_and_whole() {
        let (places, corners) = ball(24);
        let (levels, mixed) = fewer(
            &Surface {
                places: &places,
                normals: &places,
                coordinates: &vec![[0.0; 2]; places.len()],
                parts: &vec![0; places.len()],
                meet: Some(&|_, _| true),
                apart: &|_, _| 0.0,
                speck: SPECK,
            },
            &corners,
            &[0.01, 0.03, 0.1],
        );
        // A normal of a ball is the place where it stands.
        let least = mixed.iter().map(|mixed| dot(places[mixed.lies as usize], places[mixed.normal_of as usize])).fold(1.0, f32::min);
        assert!(least > 0.7, "its light has edges: {least}, {:?}", levels.iter().map(|level| (level.triangles.len(), level.error)).collect::<Vec<_>>());
        let place_of = |corner: u32| mixed.get((corner as usize).wrapping_sub(places.len())).map_or(corner, |mixed| mixed.lies) as usize;
        let point_of = same_places(&places);
        // Of its faces a third, a ninth and a 27th do for that.
        for (level, (share, error)) in levels.iter().zip([(3, 0.01), (9, 0.03), (27, 0.1)]) {
            let most = corners.len() / 3 / share;
            assert!(level.triangles.len() <= most, "{} of {most}", level.triangles.len());
            assert!(level.error <= error, "{}", level.error);
            let mut edges: BTreeMap<(u32, u32), i32> = BTreeMap::new();
            for (_, t) in &level.triangles {
                for k in 0..3 {
                    let (a, b) = (point_of[place_of(t[k])], point_of[place_of(t[(k + 1) % 3])]);
                    *edges.entry((a.min(b), a.max(b))).or_default() += if a < b { 1 } else { -1 };
                }
            }
            assert!(edges.values().all(|&both| both == 0), "it has a hole");
        }
        assert!(levels[0].error <= levels[1].error && levels[1].error <= levels[2].error);
    }

    /// A level plate of 40 by 40 in squares of 2, whose picture goes on elsewhere from its middle on, and on it a grille that is .1 high and has a picture of its own. Both look up.
    fn plate_with_grille() -> (Vec<Vector>, Vec<[f32; 2]>, Vec<u32>) {
        let (mut places, mut coordinates, mut corners) = (Vec::new(), Vec::new(), Vec::new());
        let mut sheet = |from: [f32; 2], squares: [u32; 2], size: f32, high: f32, aside: f32| {
            let first = places.len() as u32;
            for x in 0..=squares[0] {
                for y in 0..=squares[1] {
                    let at = [from[0] + x as f32 * size, from[1] + y as f32 * size];
                    places.push([at[0], at[1], high]);
                    coordinates.push([at[0] / 100.0 + aside, at[1] / 100.0]);
                }
            }
            for x in 0..squares[0] {
                for y in 0..squares[1] {
                    let at = |x: u32, y: u32| first + x * (squares[1] + 1) + y;
                    corners.extend([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y), at(x + 1, y + 1), at(x, y + 1)]);
                }
            }
        };
        sheet([0.0, 0.0], [10, 20], 2.0, 0.0, 0.0);
        sheet([20.0, 0.0], [10, 20], 2.0, 0.0, 0.5);
        sheet([5.0, 5.0], [4, 4], 2.0, 0.1, 0.25);
        (places, coordinates, corners)
    }
    /// The grille of the Battlemaster was gone in its simpler forms: it was off by less than half a point, and lay inside of the hull.
    #[test]
    fn a_seam_folds_with_the_plate_and_what_lies_on_it_does_not_sink() {
        let (places, coordinates, corners) = plate_with_grille();
        let (up, parts) = (vec![[0.0, 0.0, 1.0]; places.len()], vec![0; places.len()]);
        let surface =
            Surface { places: &places, normals: &up, coordinates: &coordinates, parts: &parts, meet: Some(&|_, _| true), apart: &|_, _| 0.0, speck: SPECK };
        let (levels, mixed) = fewer(&surface, &corners, &[0.4]);
        let triangles = &levels[0].triangles;
        assert!(triangles.len() < 20, "a flat plate with a seam needs four triangles and its grille two: {}", triangles.len());
        let lies = |corner: u32| places[(corner as usize).checked_sub(places.len()).map_or(corner, |at| mixed[at].lies) as usize];
        let painted = |corner: u32| coordinates[(corner as usize).checked_sub(places.len()).map_or(corner, |at| mixed[at].painted_as) as usize];
        // The grille has its own paint, and all of it is still above the plate.
        let grille: Vec<u32> =
            triangles.iter().flat_map(|(_, t)| *t).filter(|&corner| (0.25..0.5).contains(&(painted(corner)[0] - lies(corner)[0] / 100.0 + 1e-4))).collect();
        assert!(grille.len() >= 6 && grille.iter().all(|&corner| lies(corner)[2] == 0.1));
        for (_, t) in triangles {
            for &corner in t {
                let (at, aside) = (lies(corner), painted(corner)[0] - lies(corner)[0] / 100.0);
                assert!([0.0, 0.25, 0.5].iter().any(|own| (aside - own).abs() < 0.01), "{at:?} has the paint of another place: {aside}");
            }
        }
    }

    #[test]
    fn a_wall_keeps_its_light_without_its_bevels() {
        // A beam with four walls and a narrow bevel at each edge. Both rims of a bevel have the normals of the walls beside it.
        let (across, normals): (Vec<[f32; 2]>, Vec<Vector>) = [[1.0, 0.0], [0.0, 1.0], [-1.0, 0.0], [0.0, -1.0_f32]]
            .into_iter()
            .flat_map(|[y, z]| [-0.95, 0.95].map(|aside| ([y - aside * z, z + aside * y], [0.0, y, z])))
            .unzip();
        let places: Vec<Vector> = [0.0, 9.0].into_iter().flat_map(|x| across.iter().map(move |&[y, z]| [x, y, z])).collect();
        let normals = [normals.clone(), normals].concat();
        let corners: Vec<u32> = (0..8).flat_map(|k| [k, (k + 1) % 8, k + 8, k + 8, (k + 1) % 8, (k + 1) % 8 + 8]).collect();
        let (levels, mixed) = fewer(
            &Surface {
                places: &places,
                normals: &normals,
                coordinates: &[[0.0; 2]; 16],
                parts: &[0; 16],
                meet: Some(&|_, _| true),
                apart: &|_, _| 0.0,
                speck: SPECK,
            },
            &corners,
            &[0.1],
        );
        assert_eq!(levels[0].triangles.len(), 8);
        for (_, t) in &levels[0].triangles {
            let lies =
                |corner: u32| corner.checked_sub(16).map_or([corner; 2], |at| [mixed[at as usize].lies, mixed[at as usize].normal_of]).map(|k| k as usize);
            let [a, b, c] = t.map(|corner| places[lies(corner)[0]]);
            let face = cross(minus(b, a), minus(c, a));
            for corner in t {
                assert!(dot(face, normals[lies(*corner)[1]]) > 0.9 * length(face), "{t:?} has the light of another wall");
            }
        }
    }

    #[test]
    fn what_hangs_on_two_bones_keeps_its_joint() {
        // A flat strip of three squares: the first one and the last one hang on a bone each.
        let places: Vec<Vector> = (0..4).flat_map(|x| [[x as f32, 0.0, 0.0], [x as f32, 1.0, 0.0]]).collect();
        let corners: Vec<u32> = (0..3).flat_map(|x| [2 * x, 2 * x + 2, 2 * x + 3, 2 * x, 2 * x + 3, 2 * x + 1]).collect();
        let bend = |a: u32, b: u32| if (a / 2 < 2) == (b / 2 < 2) { 0.0 } else { 1.0 };
        let normals = vec![[0.0, 0.0, 1.0]; places.len()];
        let stiff = &fewer(
            &Surface {
                places: &places,
                normals: &normals,
                coordinates: &[[0.0; 2]; 8],
                parts: &[0; 8],
                meet: Some(&|_, _| true),
                apart: &|_, _| 0.0,
                speck: SPECK,
            },
            &corners,
            &[0.3],
        )
        .0[0];
        let bent = &fewer(
            &Surface { places: &places, normals: &normals, coordinates: &[[0.0; 2]; 8], parts: &[0; 8], meet: Some(&|_, _| true), apart: &bend, speck: SPECK },
            &corners,
            &[0.3],
        )
        .0[0];
        assert!(stiff.triangles.len() == 2 && stiff.error < 1e-3, "{} {}", stiff.triangles.len(), stiff.error);
        assert!(bent.triangles.len() > 2, "{} {}", bent.triangles.len(), bent.error);
    }
}
