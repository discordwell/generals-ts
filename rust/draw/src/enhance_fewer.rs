//! The same surface with fewer and fewer faces, for what is far away (Garland and Heckbert, 1997, with the rules of their followers for seams). Edges are folded up into one of their ends, those first that lie flattest, so each corner
//! that is left is one of the old ones, and all levels share their corners. Where such a one would bring a face the light of another, as a wall that of the roof when the bevel between them is gone, the face keeps the normal that it had.

use std::collections::BTreeMap;

use crate::format::Plain;
use crate::pose::{Vector, cross, dot};

/// What a fold may turn a face by: a third of a right angle is the cosine of 60 degrees.
const TURNS: f32 = 0.5;
/// So much farther than in the file, in radians, the light of a corner may look away from its face: some 30 degrees. With less a ball gets edges.
const ASIDE: f32 = 0.5;
/// Of those that could be folded up in a round, the cheapest of so many
const AT_ONCE: usize = 3;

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
        let d = -(a * place[0] as f64 + b * place[1] as f64 + c * place[2] as f64);
        let w = weight as f64;
        Planes { squares: [a * a, b * b, c * c, a * b, a * c, b * c, a * d, b * d, c * d].map(|k| k * w), rest: d * d * w, weight: w }
    }
    fn add(&mut self, other: &Planes) {
        self.squares.iter_mut().zip(other.squares).for_each(|(to, from)| *to += from);
        self.rest += other.rest;
        self.weight += other.weight;
    }
    /// The square of the distance, on average
    fn at(&self, place: Vector) -> f32 {
        let [x, y, z] = place.map(f64::from);
        let [aa, bb, cc, ab, ac, bc, ad, bd, cd] = self.squares;
        let sum = aa * x * x + bb * y * y + cc * z * z + 2.0 * (ab * x * y + ac * x * z + bc * y * z + ad * x + bd * y + cd * z) + self.rest;
        if sum > 0.0 && self.weight > 0.0 { (sum / self.weight) as f32 } else { 0.0 }
    }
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
    pub places: &'a [Vector],
    /// Corners with the same number here belong together, whatever else differs in them: `same_places`, or each by itself.
    pub points: &'a [u32],
    pub normals: &'a [Vector],
    /// How differently two corners go with their bones, from 0 to 1: an elbow is not flat, though it is at rest.
    pub apart: &'a dyn Fn(u32, u32) -> f32,
}

/// How far to go: to so many triangles, or as far as the surface is off by no more than this, whichever comes first. What hangs together and is nowhere as long as `speck` falls away.
#[derive(Clone, Copy)]
pub struct Goal {
    pub triangles: usize,
    pub error: f32,
    pub speck: f32,
}

/// What is left of the triangles, and how far it is from where all of them were. Each keeps its number.
pub struct Fewer {
    pub triangles: Vec<(u32, [u32; 3])>,
    pub error: f32,
}

/// A corner behind those of the surface: it lies where this one does and has all that it has, but the normal is that of the other.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Turned {
    pub corner: u32,
    pub normal_of: u32,
}
impl Plain for Turned {}

/// Gives a face whose corners now have the light of another one corners of its own, if the normals that it had in the file fit it better. What is aside there already its maker wants so.
fn turned(surface: &Surface, corners: &[u32], levels: &mut [Fewer]) -> Vec<Turned> {
    let Surface { places, normals, .. } = *surface;
    let aside = |t: [u32; 3], corner: u32| {
        let [a, b, c] = t.map(|corner| places[corner as usize]);
        let (face, normal) = (cross(minus(b, a), minus(c, a)), normals[corner as usize]);
        (dot(face, normal) / (length(face) * length(normal)).max(f32::MIN_POSITIVE)).clamp(-1.0, 1.0).acos()
    };
    let mut all = Vec::new();
    // Neighbours on the same wall share theirs.
    let mut known = BTreeMap::new();
    for (number, t) in levels.iter_mut().flat_map(|level| &mut level.triangles) {
        let (now, before) = (*t, corners.as_chunks().0[*number as usize]);
        let most = ASIDE + before.map(|corner| aside(before, corner)).into_iter().fold(0.0, |most, k| if k > most { k } else { most });
        for (corner, own) in t.iter_mut().zip(before) {
            let off = aside(now, *corner);
            if off > most && aside(now, own) < off {
                *corner = *known.entry((*corner, normals[own as usize].map(|k| (k * 64.0) as i8))).or_insert_with(|| {
                    all.push(Turned { corner: *corner, normal_of: own });
                    (places.len() + all.len() - 1) as u32
                });
            }
        }
    }
    all
}

/// One after the other for each goal, or as few as it goes without tearing anything.
pub fn fewer(surface: &Surface, corners: &[u32], goals: &[Goal]) -> (Vec<Fewer>, Vec<Turned>) {
    let Surface { places, points: point_of, apart, .. } = *surface;
    let points = point_of.iter().max().map_or(0, |&most| most as usize + 1);
    let mut place_of = vec![[0.0; 3]; points];
    places.iter().zip(point_of).for_each(|(&place, &point)| place_of[point as usize] = place);
    let point = |corner: u32| point_of[corner as usize];
    let normal_of = |[a, b, c]: [u32; 3]| cross(minus(places[b as usize], places[a as usize]), minus(places[c as usize], places[a as usize]));
    let mut triangles: Vec<(u32, [u32; 3])> = corners.chunks_exact(3).enumerate().map(|(number, t)| (number as u32, [t[0], t[1], t[2]])).collect();
    triangles.retain(|&(_, t)| point(t[0]) != point(t[1]) && point(t[1]) != point(t[2]) && point(t[2]) != point(t[0]));

    let mut planes = vec![Planes::default(); points];
    let edges_of = |triangles: &[(u32, [u32; 3])]| {
        let mut edges: Vec<Edge> = Vec::with_capacity(3 * triangles.len());
        for (_, t) in triangles {
            for k in 0..3 {
                let (a, b) = (t[k], t[(k + 1) % 3]);
                let ends = if point(a) < point(b) { [a, b] } else { [b, a] };
                edges.push(Edge { points: ends.map(point), ends, sides: 1 });
            }
        }
        edges.sort_unstable_by_key(|edge| (edge.points, edge.ends));
        edges.dedup_by(|next, edge| {
            let is_same = next.points == edge.points;
            edge.sides += is_same as u32;
            is_same
        });
        edges
    };
    let edges = edges_of(&triangles);
    let is_open = |a: u32, b: u32| edges.binary_search_by_key(&[a.min(b), a.max(b)], |edge| edge.points).is_ok_and(|at| edges[at].sides == 1);
    for (_, t) in &triangles {
        let normal = normal_of(*t);
        let twice = length(normal);
        if twice <= 0.0 {
            continue;
        }
        let normal = normal.map(|k| k / twice);
        for corner in *t {
            planes[point(corner) as usize].add(&Planes::of(normal, places[t[0] as usize], twice));
        }
        // A wall on each open border keeps it where it is.
        for k in 0..3 {
            let (a, b) = (point(t[k]), point(t[(k + 1) % 3]));
            if is_open(a, b) {
                let along = minus(place_of[b as usize], place_of[a as usize]);
                let wall = cross(along, normal);
                let size = length(wall);
                let wall = Planes::of(wall.map(|k| k / size), place_of[a as usize], size * size);
                planes[a as usize].add(&wall);
                planes[b as usize].add(&wall);
            }
        }
    }

    let mut error = 0.0_f32;
    let mut done = Vec::new();
    for &Goal { triangles: goal, error: most, speck } in goals {
        leave_specks(&mut triangles, point_of, places, speck);
        while triangles.len() > goal {
            let before = triangles.len();
            let edges = edges_of(&triangles);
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
            for &Edge { points, ends, sides } in &edges {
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
                        (all.at(place_of[to as usize]) + bent * bent, from, to)
                    })
                    .min_by(|a, b| a.0.total_cmp(&b.0));
                folds.extend(cheaper);
            }
            folds.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
            let count = folds.len().div_ceil(AT_ONCE);
            let mut is_touched = vec![false; points];
            let mut left = triangles.len();
            for &(cost, from, to) in &folds[..count] {
                if left <= goal || cost.sqrt() > most {
                    break;
                }
                if is_touched[from as usize] || is_touched[to as usize] {
                    continue;
                }
                let Some((renamed, between)) = can_fold(&triangles, &around, &point, places, from, to) else { continue };
                for &at in around.of(from) {
                    for corner in &mut triangles[at as usize].1 {
                        is_touched[point(*corner) as usize] = true;
                        if point(*corner) == from {
                            *corner = name_in(&renamed, *corner).unwrap_or(*corner);
                        }
                    }
                }
                is_touched[to as usize] = true;
                left -= between;
                let moved = planes[from as usize];
                planes[to as usize].add(&moved);
                error = if cost.sqrt() > error { cost.sqrt() } else { error };
            }
            triangles.retain(|&(_, t)| point(t[0]) != point(t[1]) && point(t[1]) != point(t[2]) && point(t[2]) != point(t[0]));
            if triangles.len() == before {
                break;
            }
        }
        done.push(Fewer { triangles: triangles.clone(), error });
    }
    let turned = turned(surface, corners, &mut done);
    (done, turned)
}

/// Takes away what hangs together and is nowhere as long as this.
fn leave_specks(triangles: &mut Vec<(u32, [u32; 3])>, point_of: &[u32], places: &[Vector], size: f32) {
    if size <= 0.0 {
        return;
    }
    fn first_of(first: &mut [u32], mut point: u32) -> u32 {
        while first[point as usize] != point {
            first[point as usize] = first[first[point as usize] as usize];
            point = first[point as usize];
        }
        point
    }
    let points = point_of.iter().max().map_or(0, |&most| most + 1);
    let mut first: Vec<u32> = (0..points).collect();
    for (_, t) in &*triangles {
        let [a, b, c] = t.map(|corner| first_of(&mut first, point_of[corner as usize]));
        (first[b as usize], first[c as usize]) = (a, a);
    }
    let mut ends = vec![[[f32::MAX; 3], [f32::MIN; 3]]; points as usize];
    for &corner in triangles.iter().flat_map(|(_, t)| t) {
        let place = places[corner as usize];
        let [least, most] = &mut ends[first_of(&mut first, point_of[corner as usize]) as usize];
        for k in 0..3 {
            least[k] = if place[k] < least[k] { place[k] } else { least[k] };
            most[k] = if place[k] > most[k] { place[k] } else { most[k] };
        }
    }
    triangles.retain(|(_, t)| {
        let [least, most] = ends[first_of(&mut first, point_of[t[0] as usize]) as usize];
        (0..3).any(|k| most[k] - least[k] >= size)
    });
}

/// Which corner takes the place of which when the edge goes up into `to`. None if it would tear a seam, turn a face over or leave two faces lying on each other.
fn can_fold(
    triangles: &[(u32, [u32; 3])],
    around: &Around,
    point: &impl Fn(u32) -> u32,
    places: &[Vector],
    from: u32,
    to: u32,
) -> Option<(Vec<[u32; 2]>, usize)> {
    let mut renamed: Vec<[u32; 2]> = Vec::new();
    let (mut between, mut beside) = (0, Vec::new());
    for &at in around.of(from) {
        let t = triangles[at as usize].1;
        let corner_at = |wanted: u32| t.into_iter().find(|&corner| point(corner) == wanted);
        beside.extend(t.map(point));
        if let (Some(old), Some(new)) = (corner_at(from), corner_at(to)) {
            between += 1;
            match name_in(&renamed, old) {
                None => renamed.push([old, new]),
                Some(one) if one != new => return None,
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
    for &at in around.of(from) {
        let t = triangles[at as usize].1;
        if t.iter().any(|&corner| point(corner) == to) {
            continue;
        }
        let normal = |t: [u32; 3]| cross(minus(places[t[1] as usize], places[t[0] as usize]), minus(places[t[2] as usize], places[t[0] as usize]));
        let mut moved = t;
        for corner in &mut moved {
            if point(*corner) == from {
                *corner = name_in(&renamed, *corner)?;
            }
        }
        let (old, new) = (normal(t), normal(moved));
        if dot(old, new) <= TURNS * length(old) * length(new) {
            return None;
        }
    }
    Some((renamed, between))
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;
    use crate::shadow::same_places;

    fn to(triangles: usize) -> Goal {
        Goal { triangles, error: f32::MAX, speck: 0.0 }
    }

    #[test]
    fn it_is_off_by_no_more_than_it_may_and_a_speck_falls_away() {
        let (mut places, mut corners) = ball(24);
        let (many, speck) = (places.len() as u32, ball(4));
        places.extend(speck.0.iter().map(|place| [0.05 * place[0] + 3.0, 0.05 * place[1], 0.05 * place[2]]));
        corners.extend(speck.1.iter().map(|corner| corner + many));
        let goals = [0.01, 0.1].map(|error| Goal { triangles: 0, error, speck: 2.0 * error });
        let (levels, _) = fewer(&Surface { places: &places, points: &same_places(&places), normals: &places, apart: &|_, _| 0.0 }, &corners, &goals);
        let specks = levels.iter().map(|level| level.triangles.iter().filter(|(_, t)| places[t[0] as usize % places.len()][0] > 2.0).count());
        assert_eq!(specks.map(|count| count > 0).collect::<Vec<_>>(), [true, false]);
        assert!(levels.iter().zip(goals).all(|(level, goal)| level.error <= goal.error && level.error > 0.5 * goal.error));
        assert!(levels[1].triangles.len() > 30 && levels[1].triangles.len() < 200, "{}", levels[1].triangles.len());
    }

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
        let (levels, turned) =
            fewer(&Surface { places: &places, points: &same_places(&places), normals: &places, apart: &|_, _| 0.0 }, &corners, &[700, 250, 80].map(to));
        // A normal of a ball is the place where it stands.
        assert!(turned.iter().all(|turned| dot(places[turned.corner as usize], places[turned.normal_of as usize]) > 0.8), "its light has edges");
        let place_of = |corner: u32| turned.get((corner as usize).wrapping_sub(places.len())).map_or(corner, |turned| turned.corner) as usize;
        let point_of = same_places(&places);
        for (level, most) in levels.iter().zip([700, 250, 80]) {
            assert!(level.triangles.len() <= most, "{} of {most}", level.triangles.len());
            assert!(level.error < 0.2, "{}", level.error);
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
        let (levels, turned) = fewer(&Surface { places: &places, points: &same_places(&places), normals: &normals, apart: &|_, _| 0.0 }, &corners, &[to(8)]);
        assert_eq!(levels[0].triangles.len(), 8);
        for (_, t) in &levels[0].triangles {
            let lies =
                |corner: u32| corner.checked_sub(16).map_or([corner; 2], |at| [turned[at as usize].corner, turned[at as usize].normal_of]).map(|k| k as usize);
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
        let stiff = &fewer(&Surface { places: &places, points: &same_places(&places), normals: &normals, apart: &|_, _| 0.0 }, &corners, &[to(2)]).0[0];
        let bent = &fewer(&Surface { places: &places, points: &same_places(&places), normals: &normals, apart: &bend }, &corners, &[to(2)]).0[0];
        assert!(stiff.triangles.len() == 2 && stiff.error < 1e-3, "{}", stiff.error);
        assert!(bent.triangles.len() > 2 || bent.error > 0.3, "{} {}", bent.triangles.len(), bent.error);
    }
}
