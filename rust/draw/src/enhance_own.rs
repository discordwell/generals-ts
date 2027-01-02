//! Models of our own in the place of the game's (docs/own-models.md), from step 1 of the shapes on. Ours hangs on the same bones, so it does all that the game's model does; what the crate has of that one stays as it is, and is drawn
//! where ours is not there.
//!
//! Ours are levels of their own behind those of enhance_shapes.rs: all faces of the file, and then fewer and fewer of them (enhance_fewer.rs). A unit gets the one with the fewest that is off by less than one sees.

use std::collections::BTreeMap;

use crate::enhance_aerial::{AERIAL, Aerial, aerial};
use crate::enhance_curves::{Span, on_bone, turned_back};
use crate::enhance_drive::{KIND, LEFT, Moved, Sides, sides};
use crate::enhance_fewer::{self, Fewer, Mixed, Surface, fewer};
use crate::enhance_men::{Hung, Man, Men};
use crate::enhance_shapes::LEVELS;
use crate::enhance_windows::{Face, Wall, walls};
use crate::enhance_worn::Piece;
use crate::format::{Hidden, Plain, rows};
use crate::gl;
use crate::model::{FADES, GLOWS, Geometry, HANGS, Model, TREADS, Vertex};
use crate::pose::{NO_BONE, Vector, add, rotate};
use crate::shadow::{Edge, edges_of, same_places};
use crate::store::Growing;
use crate::traits::Traits;

/// The first level that is ours, how many there are of them, and how many of all
pub const OURS: usize = LEVELS;
const FEWER: usize = 5;
pub const ALL: usize = OURS + FEWER;
/// How far off each of our levels behind the first one may be, in steps of the world, and how far the one that a unit gets, in points of the picture: from where one plays nobody can tell it from the full one.
const ERRORS: [f32; FEWER - 1] = [0.05, 0.1, 0.2, 0.4];
const OFF: f32 = 0.8;

/// `Material::marks`: its picture says where the colour of the army lies.
pub const ARMY: u32 = 1;
pub const TWO_SIDED: u32 = 2;
/// The red of its third picture says where snow, dust and mud stay on it, 1 all and 0 none.
pub const LIES: u32 = 4;
/// Nobody sees it: it throws the shadow in place of all others. It is the last one.
pub const SHADOW: u32 = 8;
/// From this bit of the marks on: how much of what shines by night does so by day too, 255 for all
const ALWAYS: u32 = 24;
/// The alpha of its picture says how much of a point covers what was drawn before it, as at the end of a bridge, whose earth runs out on that of the bank.
pub const SOFT: u32 = 16;
/// What belongs to a trait, a card on a helmet, and is smaller than so many times what a level may be off, nobody sees from there: it would be a point or two.
const SPECK: f32 = 2.0;
/// How far off what throws the shadow may be, in steps of the world, and in points of the picture. A shadow has no paint and a soft edge, and the card works out each wall of it: three for two triangles.
const SHADES: [f32; 4] = [0.1, 0.2, 0.4, 0.8];
const SHADE_OFF: f32 = 2.5;
/// It is made out of this one of the simpler forms, which is off by no more than the first of `SHADES`.
const LEAN: usize = 1;
/// Nobody misses the shadow of a handle on a hull: what hangs together and is smaller than so many times as much throws none.
const SHADE_SPECK: f32 = 5.0;

#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Material {
    /// Numbers of skins, which are flat: colour, normals, shade, roughness and metal, and what shines by night. 0 for none
    pub pictures: [u32; 4],
    pub marks: u32,
    /// So many triangles have it, behind those of the materials before it.
    pub count: u32,
    pub colour: Vector,
    pub metal: f32,
    pub rough: f32,
    /// How much the shade of the picture counts, and how much its normals
    pub shade: f32,
    pub bend: f32,
    /// Below this alpha is a hole. 0: there are none.
    pub holes: f32,
    /// How bright what shines by night is
    pub glow: Vector,
}
impl Plain for Material {}

impl Material {
    /// `matter` of `MADE`
    pub fn numbers(&self) -> [[f32; 4]; 4] {
        let ([r, g, b], [x, y, z]) = (self.colour, self.glow);
        [
            [r, g, b, if self.marks & ARMY != 0 { 1.0 } else { 0.0 }],
            [self.metal, self.rough, self.shade, self.bend],
            // The programs of the game's units let through what has less than 96 of 255.
            [
                if self.marks & SOFT != 0 {
                    1.0
                } else if self.holes > 0.0 {
                    96.0 / 255.0 / self.holes
                } else {
                    0.0
                },
                if self.marks & LIES != 0 { 1.0 } else { 0.0 },
                0.0,
                0.0,
            ],
            [x, y, z, (self.marks >> ALWAYS) as f32 / 255.0],
        ]
    }
}

/// What src/formats/ownmodel.ts makes of a file, laid on a model of the player's
struct Words<'a> {
    /// The parts of the game's model in whose place it stands
    gone: Hidden,
    traits: Traits,
    materials: &'a [Material],
    /// In the model at rest
    places: &'a [Vector],
    normals: &'a [Vector],
    coordinates: &'a [[f32; 2]],
    /// Of the player's skeleton, and how much each of them holds the corner: together 255
    bones: &'a [[u8; 4]],
    weights: &'a [[u8; 4]],
    /// With which part of the game's model it comes and goes, or its own number in `traits`
    parts: &'a [u32],
    /// `Corner::side`. Of what is no side of a vehicle and no aerial it is the colour of the corner above its lowest eight bits, red first. 0: it has none of its own.
    sides: &'a [u32],
    corners: &'a [u32],
    /// Of one of our men: `Man::read`
    man: Option<&'a [u32]>,
    /// What `less_of` has made of all this, if somebody has asked it before
    less: &'a [u32],
}

impl<'a> Words<'a> {
    fn read(words: &'a [u32]) -> Option<Words<'a>> {
        let (&[count, triangles, materials, a, b, c, man, traits], rest) = words.split_first_chunk()?;
        let (count, triangles) = (count as usize, triangles as usize);
        let (traits, rest) = rest.split_at_checked(traits as usize)?;
        let traits = Traits::read(traits)?;
        let (materials, rest) = rows(rest, materials as usize)?;
        let (places, rest) = rows(rest, count)?;
        let (normals, rest) = rows(rest, count)?;
        let (coordinates, rest) = rows(rest, count)?;
        let (bones, rest) = rows(rest, count)?;
        let (weights, rest) = rows(rest, count)?;
        let (parts, rest) = rest.split_at_checked(count)?;
        let (sides, rest) = rest.split_at_checked(count)?;
        let (corners, rest) = rest.split_at_checked(3 * triangles)?;
        let (him, less) = rest.split_at_checked(man as usize)?;
        let man = (man > 0).then_some(him);
        let own = Words { gone: [a, b, c], traits, materials, places, normals, coordinates, bones, weights, parts, sides, corners, man, less };
        let is_whole =
            corners.iter().all(|&corner| (corner as usize) < count) && own.materials.iter().map(|material| material.count as usize).sum::<usize>() == triangles;
        is_whole.then_some(own)
    }
}

/// The levels behind the first one, and the corners that they have beside those of the file
struct Simpler {
    levels: Vec<Fewer>,
    mixed: Vec<Mixed>,
    /// What throws the shadow: `Words::shades`
    shades: Vec<Fewer>,
}

impl Words<'_> {
    /// The longest side of the box around a part, at rest
    fn size_of(&self, part: u32) -> f32 {
        let places = || self.places.iter().zip(self.parts).filter(|(_, of)| **of == part).map(|(place, _)| place);
        let end = |k: usize, sign: f32| places().map(|place| sign * place[k]).fold(f32::MIN, |most, at| if at > most { at } else { most });
        (0..3).map(|k| end(k, 1.0) + end(k, -1.0)).fold(0.0, |most, side| if side > most { side } else { most })
    }
    /// What is seen, and behind it what only throws the shadow
    fn split(&self) -> (&[u32], &[u32]) {
        let seen: u32 = self.materials.iter().filter(|material| material.marks & SHADOW == 0).map(|material| material.count).sum();
        self.corners.split_at(3 * seen as usize)
    }
    /// The faces whose picture says what shines on them by night. What belongs to a trait lights no ground: that is worked out once for all of a kind.
    fn shining(&self) -> Vec<Face> {
        let mut triangles = self.corners.as_chunks::<3>().0.iter();
        let mut faces = Vec::new();
        for material in self.materials {
            let own = triangles.by_ref().take(material.count as usize);
            if material.pictures[3] == 0 || material.glow == [0.0; 3] || material.marks & SHADOW != 0 {
                own.for_each(drop);
                continue;
            }
            let is_everybody_s = |corners: &&[u32; 3]| self.traits.parts.iter().all(|part| part.number != self.parts[corners[0] as usize]);
            faces.extend(own.filter(is_everybody_s).map(|corners| {
                let corners = corners.map(|corner| corner as usize);
                let normal = corners.map(|k| self.normals[k]).into_iter().fold([0.0; 3], add);
                Face { places: corners.map(|k| self.places[k]), normal, coordinates: corners.map(|k| self.coordinates[k]), skin: material.pictures[3] }
            }));
        }
        faces
    }
    /// Fewer and fewer faces, without the first level, which has all
    fn fewer(&self) -> Simpler {
        let (seen, _) = self.split();
        let apart = |a: u32, b: u32| {
            let (a, b) = (a as usize, b as usize);
            let hold = |v: usize, bone: u8| (0..4).filter(|&k| self.bones[v][k] == bone).map(|k| self.weights[v][k] as u32).sum::<u32>();
            let both: u32 = (0..4).map(|k| (self.weights[a][k] as u32).min(hold(b, self.bones[a][k]))).sum();
            1.0 - both as f32 / 255.0
        };
        let meet = |a: u32, b: u32| a == b || self.traits.meet(a, b);
        let surface = Surface {
            places: self.places,
            normals: self.normals,
            coordinates: self.coordinates,
            parts: self.parts,
            meet: Some(&meet),
            apart: &apart,
            speck: enhance_fewer::SPECK,
        };
        let (levels, mixed) = fewer(&surface, seen, &ERRORS);
        let shades = self.shades(&levels[LEAN], &mixed);
        Simpler { levels, mixed, shades }
    }
    /// What throws the shadow, one for each of `SHADES`: the body that the file brings for it, or else what is seen. Each part by itself for each bone, as the game's meshes do. What hangs on several bones throws none, as there, and an aerial none either: its shadow would stand straight beside it.
    fn shades(&self, lean: &Fewer, mixed: &[Mixed]) -> Vec<Fewer> {
        let lies = |corner: u32| (corner as usize).checked_sub(self.places.len()).map_or(corner, |at| mixed[at].lies);
        let seen: Vec<u32> = lean.triangles.iter().flat_map(|(_, t)| t.map(lies)).collect();
        let (_, body) = self.split();
        let (same, of) = (same_places(self.places), |corner: u32| (self.parts[corner as usize], self.bones[corner as usize][0]));
        let is_stiff = |t: &&[u32; 3]| t.iter().all(|&corner| self.weights[corner as usize][0] == 255 && of(corner) == of(t[0]));
        let bends = |t: &&[u32; 3]| self.sides[t[0] as usize] & KIND == AERIAL;
        // Of all corners with one place the first one stands for all: there is no light and no paint, so there are no seams either.
        let mut first = BTreeMap::new();
        let stiff = if body.is_empty() { &seen[..] } else { body }.as_chunks().0.iter().filter(|t| is_stiff(t) && !bends(t)).flatten();
        let corners: Vec<u32> = stiff.map(|&corner| *first.entry((of(corner), same[corner as usize])).or_insert(corner)).collect();
        let parts: Vec<u32> = (0..self.places.len() as u32).map(|corner| of(corner).0 << 8 | of(corner).1 as u32).collect();
        let surface = Surface {
            places: self.places,
            normals: self.normals,
            coordinates: &vec![[0.0; 2]; self.places.len()],
            parts: &parts,
            meet: None,
            apart: &|_, _| 0.0,
            speck: SHADE_SPECK,
        };
        let (mut shades, mixed) = fewer(&surface, &corners, &SHADES);
        for corner in shades.iter_mut().flat_map(|shade| &mut shade.triangles).flat_map(|(_, t)| t) {
            *corner = (*corner as usize).checked_sub(self.places.len()).map_or(*corner, |at| mixed[at].lies);
        }
        shades
    }
    /// The same out of `less`. None if it is not there or not of this file.
    fn known(&self) -> Option<Simpler> {
        let (&count, rest) = self.less.split_first()?;
        let (mixed, mut rest) = rows::<Mixed>(rest, count as usize)?;
        let own = self.places.len() as u32;
        let count = own + count;
        let mut all = (1..FEWER + SHADES.len()).map(|_| {
            let (&[error, triangles], next) = rest.split_first_chunk()?;
            let (from, next) = next.split_at_checked((triangles as usize).checked_mul(4)?)?;
            rest = next;
            let triangles: Vec<_> = from.as_chunks().0.iter().map(|&[number, a, b, c]| (number, [a, b, c])).collect();
            let fits = triangles.iter().all(|&(number, t)| (number as usize) < self.corners.len() / 3 && t.iter().all(|&corner| corner < count));
            fits.then_some(Fewer { triangles, error: f32::from_bits(error) })
        });
        let levels = all.by_ref().take(FEWER - 1).collect::<Option<_>>()?;
        let shades = all.collect::<Option<_>>()?;
        mixed.iter().all(|mixed| mixed.lies.max(mixed.normal_of).max(mixed.painted_as) < own).then(|| Simpler { levels, mixed: mixed.to_vec(), shades })
    }
    /// The walls that these triangles of `shades` throw, part by part
    fn walls(&self, triangles: &[(u32, [u32; 3])], corners: &[Corner]) -> BTreeMap<u32, Vec<Edge>> {
        let mut stiff: BTreeMap<(u32, u16), Vec<u32>> = BTreeMap::new();
        for (_, t) in triangles {
            stiff.entry((self.parts[t[0] as usize], corners[t[0] as usize].vertex.bone)).or_default().extend(t);
        }
        let (places, same): (Vec<Vector>, Vec<u32>) = corners.iter().map(|corner| corner.vertex.place).zip(0..).unzip();
        let mut all: BTreeMap<u32, Vec<Edge>> = BTreeMap::new();
        for ((part, bone), triangles) in stiff {
            let top = triangles.iter().map(|&corner| self.places[corner as usize][2]).fold(f32::MIN, |top, z| if z > top { z } else { top });
            all.entry(part).or_default().extend(edges_of(&places, &same, &triangles, bone as u32 | part << 16, top));
        }
        all
    }
}

/// What takes longest of all that a new model needs, its simpler forms, for whoever works it out beside the one who draws (rust/drawpage/src/larger.rs): words that come behind those of the model.
pub fn less_of(words: &[u32]) -> Option<Vec<u32>> {
    let Simpler { levels, mixed, shades } = Words::read(words)?.fewer();
    let mut all = vec![mixed.len() as u32];
    all.extend(crate::format::words(&mixed));
    for Fewer { triangles, error } in levels.into_iter().chain(shades) {
        all.extend([error.to_bits(), triangles.len() as u32]);
        all.extend(triangles.iter().flat_map(|&(number, [a, b, c])| [number, a, b, c]));
    }
    Some(all)
}

/// A corner that goes with up to four bones, and lies on each of them
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Corner {
    /// As the bone has it that holds it most
    pub vertex: Vertex,
    /// As the three others have it
    pub places: [Vector; 3],
    /// A normal, 127 for 1, and above it how much this bone holds: 255 for 1
    pub holds: [u32; 3],
    /// Their numbers, a byte each
    pub bones: u32,
    /// `enhance_drive::LEFT` or the right one, for a track or a tyre whose picture goes on as its side of the vehicle does, and `enhance_aerial::AERIAL` for what bends. 0 for all else
    pub side: u32,
}

impl Plain for Corner {}

/// One that hangs on a single bone, as all of a vehicle and a house do: half as many bytes
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Stiff {
    pub vertex: Vertex,
    /// As in `Corner`
    pub side: u32,
}

/// Corners of one kind and the triangles between them. What the card has is there alone.
struct Heap<T> {
    corners: Vec<T>,
    indices: Vec<u32>,
    /// So many of both are gone to the card.
    gone: [u32; 2],
    buffers: [Growing; 2],
    array: u32,
}

impl<T: Copy> Heap<T> {
    fn new() -> Heap<T> {
        Heap {
            corners: Vec::new(),
            indices: Vec::new(),
            gone: [0; 2],
            buffers: [gl::ARRAY_BUFFER, gl::ELEMENT_ARRAY_BUFFER].map(Growing::new),
            array: gl::create_vertex_array(),
        }
    }
    /// For each level, by the materials and their parts and then of all: where its triangles lie among these. `is_speck` says of a part whether it is left out of a level that is so far off.
    fn lay(
        &mut self,
        corners: impl Iterator<Item = T>,
        materials: &[Material],
        levels: &[&Fewer],
        part_of: impl Fn(u32) -> u32,
        is_speck: impl Fn(u32, f32) -> bool,
    ) -> ([Vec<Vec<Piece>>; FEWER], [Span; FEWER]) {
        let first = self.gone[0] + self.corners.len() as u32;
        self.corners.extend(corners);
        let (mut pieces, mut whole): ([Vec<Vec<Piece>>; FEWER], [Span; FEWER]) = Default::default();
        for (level, Fewer { triangles, error }) in levels.iter().enumerate() {
            let here = |indices: &Vec<u32>| self.gone[1] + indices.len() as u32;
            let begin = here(&self.indices);
            let (mut at, mut until) = (0, 0);
            for material in materials {
                until += material.count;
                let (from, mut own): (usize, Vec<Piece>) = (at, Vec::new());
                at += triangles[from..].partition_point(|&(number, _)| number < until);
                // The parts as they come in the file, so those of a letter lie behind one another.
                let mut parts: Vec<u32> = Vec::new();
                triangles[from..at].iter().map(|(_, corners)| part_of(corners[0])).for_each(|part| {
                    if !parts.contains(&part) {
                        parts.push(part)
                    }
                });
                for part in parts.into_iter().filter(|&part| !is_speck(part, *error)) {
                    let (start, before) = (here(&self.indices), self.indices.len());
                    let its = triangles[from..at].iter().filter(|(_, corners)| part_of(corners[0]) == part);
                    self.indices.extend(its.flat_map(|(_, corners)| corners.map(|corner| corner + first)));
                    let mut corners = self.indices[before..].to_vec();
                    corners.sort_unstable();
                    corners.dedup();
                    own.push(Piece { part, span: (start, here(&self.indices) - start), corners: corners.len() as u32 });
                }
                pieces[level].push(own);
            }
            whole[level] = (begin, here(&self.indices) - begin);
        }
        (pieces, whole)
    }
    fn send(&mut self, lay: impl FnOnce()) {
        if self.corners.is_empty() {
            return;
        }
        gl::bind_vertex_array(self.array);
        self.buffers[1].append(&self.indices);
        self.buffers[0].append(&self.corners);
        lay();
        gl::bind_vertex_array(0);
        self.gone = [self.gone[0] + self.corners.len() as u32, self.gone[1] + self.indices.len() as u32];
        (self.corners, self.indices) = Default::default();
    }
}

/// What a file has become on the card. One stands for several models: the game's with and without somebody who holds its bones, or a man with a flag.
#[derive(Clone)]
struct Laid {
    /// Something of it hangs on several bones: it lies among the corners of these.
    bends: bool,
    /// For each level, by the materials and their parts, and then of all
    pieces: [Vec<Vec<Piece>>; FEWER],
    whole: [Span; FEWER],
    /// The walls of each of its shadows, part by part, if somebody has asked for them
    walls: Option<[Vec<Piece>; SHADES.len()]>,
}

struct Own {
    materials: Vec<Material>,
    laid: Laid,
    /// The walls of its shadow among those of all models, behind what is left of the game's
    walls: [Vec<Piece>; SHADES.len()],
    errors: [f32; FEWER],
    /// What is left of each batch of the game's model, among the corners of all models
    kept: Vec<Span>,
    /// He has our skeleton and our movements, and these parts of each batch hang at the end of his barrel.
    man: Option<Man>,
    hung: Vec<Span>,
    /// His movement is on the card.
    is_moving: bool,
    /// The programs that draw it are there: `Scene::show_ours`.
    is_ready: bool,
    /// It has tracks or tyres whose picture goes on with the ground.
    sides: Option<Sides>,
    aerial: Option<Aerial>,
    /// Its walls with windows that are lit by night
    lit: Vec<Wall>,
    /// Out of a pack (docs/pack-brand.md): its author wants it seen with the original's graphics too.
    is_always: bool,
}

pub struct Ours {
    known: BTreeMap<usize, Own>,
    /// What `fewer` has made of a file, by `sum_of` its corners. It takes longest, and one file stands for several models: the game's with and without somebody who holds its bones, or a man with a flag.
    fewer: BTreeMap<u64, Simpler>,
    /// By `sum_of` their corners
    laid: BTreeMap<u64, Laid>,
    bending: Heap<Corner>,
    stiff: Heap<Stiff>,
    /// The card does not have their pictures now, so the game's own stand there.
    pub is_away: bool,
    /// For whoever has no picture: one white point, and one that is even
    pub plain: [u32; 2],
}

/// FNV-1a by words
fn sum_of(lists: &[&[u32]]) -> u64 {
    lists.iter().copied().flatten().fold(0xcbf2_9ce4_8422_2325, |sum, &word| (sum ^ word as u64).wrapping_mul(0x0100_0000_01b3))
}

fn point(colour: [u8; 4]) -> u32 {
    let texture = gl::create_texture();
    gl::bind_texture(gl::TEXTURE_2D, texture);
    gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGBA8, 1, 1);
    gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST);
    gl::fill_texture(gl::TEXTURE_2D, 0, 0, 0, 0, 1, 1, gl::RGBA, gl::UNSIGNED_BYTE, colour.as_ptr(), 4);
    texture
}

impl Default for Ours {
    fn default() -> Ours {
        Ours {
            known: BTreeMap::new(),
            fewer: BTreeMap::new(),
            laid: BTreeMap::new(),
            bending: Heap::new(),
            stiff: Heap::new(),
            is_away: false,
            plain: [point([255; 4]), point([128, 128, 255, 255])],
        }
    }
}

impl Ours {
    /// Puts one in the place of this model, and says by what one of them differs from another. None if the words are none, or if it hangs on what the model does not have.
    pub fn add(&mut self, number: usize, model: &Model, geometry: &mut Geometry, men: Option<&Men>, words: &[u32], is_always: bool) -> Option<Traits> {
        let own = Words::read(words)?;
        let mut man = match own.man {
            Some(words) => Some(Man::read(words, men?)?),
            None => None,
        };
        let rest = man.as_ref().map_or(&model.poses[..model.skeleton.parents.len()], |man| &man.rest);
        let mut seen = [NO_BONE; 256];
        if man.is_some() {
            seen.iter_mut().take(rest.len()).enumerate().for_each(|(bone, seen)| *seen = bone as u16);
        } else {
            for (at, &bone) in model.seen.iter().enumerate().filter(|(at, _)| *at < 256) {
                if let Some(seen) = seen.get_mut(bone as usize) {
                    *seen = at as u16;
                }
            }
        }
        // What takes the place of a track moves as one, and what takes that of a skin has the light of one.
        let mut marks = [0; 256];
        for batch in &model.batches {
            for &corner in &geometry.indices[batch.first as usize..(batch.first + batch.count) as usize] {
                let Vertex { mesh, marks: theirs, .. } = geometry.vertices[corner as usize];
                marks[mesh as usize] |= theirs & (HANGS | TREADS[0] | TREADS[1]);
            }
        }
        own.traits.parts.iter().for_each(|part| marks[part.number as usize] = marks[part.of as usize]);
        let side_of = |v: usize| if own.sides[v] & KIND == 0 { 0 } else { own.sides[v] };
        // What the colour of a corner takes away from that of the picture: nothing where it has none of its own
        let taken = |v: usize| if own.sides[v] & KIND == 0 && own.sides[v] != 0 { [8, 16, 24].map(|bits| 255 - (own.sides[v] >> bits) as u8) } else { [0; 3] };
        let sides = sides(own.places, own.normals, own.coordinates, own.corners, side_of);
        let along = |v: usize| sides.and_then(|sides| sides.along.get((side_of(v) & KIND).wrapping_sub(LEFT) as usize).copied()).unwrap_or(0.0);
        let simpler = self
            .fewer
            .entry(sum_of(&[crate::format::words(own.places), crate::format::words(own.normals), own.parts, own.corners]))
            .or_insert_with(|| own.known().unwrap_or_else(|| own.fewer()));
        let mut corners = Vec::with_capacity(own.places.len() + simpler.mixed.len());
        let file = (0..own.places.len()).map(|v| [v; 3]);
        for [v, normal_of, painted_as] in file.chain(simpler.mixed.iter().map(|mixed| [mixed.lies, mixed.normal_of, mixed.painted_as].map(|v| v as usize))) {
            let [one, others @ ..] = std::array::from_fn::<_, 4, _>(|k| {
                let (bone, weight) = (own.bones[v][k], own.weights[v][k]);
                let pose = rest.get(bone as usize).filter(|_| weight > 0 || k == 0)?;
                let normal = turned_back(pose, own.normals[normal_of]);
                Some((on_bone(pose, own.places[v]), normal, seen[bone as usize], weight))
            });
            let (place, normal, bone, _) = one.filter(|one| one.2 != NO_BONE)?;
            let mut corner = Corner {
                vertex: Vertex {
                    place,
                    normal: normal.map(|k| (k * 32767.0) as i16),
                    bone,
                    coordinates: own.coordinates[painted_as],
                    detail: [along(v), own.traits.shifted(own.parts[v]) as f32],
                    diffuse: [255; 4],
                    ambient: [255; 3],
                    emissive: taken(v),
                    mesh: own.parts[v] as u8,
                    marks: FADES | GLOWS | marks[own.parts[v] as u8 as usize],
                    ..Vertex::default()
                },
                side: side_of(v),
                ..Corner::default()
            };
            for (k, other) in others.into_iter().enumerate() {
                let Some((place, normal, bone, weight)) = other else { continue };
                if bone == NO_BONE {
                    return None;
                }
                let [x, y, z] = normal.map(|k| (k * 127.0) as i8 as u8);
                corner.places[k] = place;
                corner.holds[k] = u32::from_le_bytes([x, y, z, weight]);
                corner.bones |= (bone as u32) << (8 * k);
            }
            corners.push(corner);
        }

        // Fewer and fewer faces, by the materials
        let all = Fewer { triangles: (0..).zip(own.split().0.as_chunks().0.iter().copied()).collect(), error: 0.0 };
        let levels: Vec<&Fewer> = std::iter::once(&all).chain(&simpler.levels).collect();
        let counts: Vec<u32> = own.materials.iter().map(|material| material.count).collect();
        let sizes: Vec<(u32, f32)> = own.traits.parts.iter().map(|part| (part.number, own.size_of(part.number))).collect();
        let is_speck = |part: u32, error: f32| sizes.iter().any(|&(number, size)| number == part && size < SPECK * error);
        let part_of = |corner: u32| corners[corner as usize].vertex.mesh as u32;
        let small: Vec<u32> = sizes.iter().flat_map(|&(number, size)| [number, size.to_bits()]).collect();
        let sum = sum_of(&[crate::format::words(&corners), own.corners, &counts, &small]);
        let bends = corners.iter().any(|corner| corner.holds != [0; 3]);
        let laid = self.laid.get(&sum).cloned().unwrap_or_else(|| {
            let (pieces, whole) = if bends {
                self.bending.lay(corners.iter().copied(), own.materials, &levels, part_of, is_speck)
            } else {
                self.stiff.lay(corners.iter().map(|&Corner { vertex, side, .. }| Stiff { vertex, side }), own.materials, &levels, part_of, is_speck)
            };
            Laid { bends, pieces, whole, walls: None }
        });
        let mut made = Own {
            materials: own.materials.to_vec(),
            laid,
            walls: Default::default(),
            errors: [0.0; FEWER],
            kept: Vec::new(),
            man: None,
            hung: Vec::new(),
            is_moving: false,
            is_ready: false,
            sides,
            aerial: aerial(own.places, side_of),
            lit: walls(&own.shining()),
            is_always,
        };
        let hung: &[Hung] = man.as_ref().map_or(&[], |man| &man.hung);
        let hung_of = |part: u8| hung.iter().position(|hung| hung.part == part as u32);
        let mut bones = vec![0; hung.len()];
        let is_gone = |part: u8| own.gone.get(part as usize / 32).is_some_and(|bits| bits >> (part % 32) & 1 != 0);
        let range = |(first, count): Span| first as usize..(first + count) as usize;
        levels.iter().zip(&mut made.errors).for_each(|(level, error)| *error = level.error);
        if model.walls.1 > 0 {
            let piece = |part: u32, span: Span| Piece { part, span, corners: 4 * span.1 };
            let ours = made.laid.walls.get_or_insert_with(|| {
                std::array::from_fn(|shade| {
                    own.walls(&simpler.shades[shade].triangles, &corners).into_iter().map(|(part, edges)| piece(part, geometry.walls.add(edges))).collect()
                })
            });
            let kept = model.casts.iter().filter(|cast| !is_gone((cast.bone >> 16) as u8)).map(|cast| piece(cast.bone >> 16, cast.walls));
            let kept: Vec<Piece> = kept.collect();
            made.walls = std::array::from_fn(|shade| kept.iter().chain(&ours[shade]).filter(|piece| piece.span.1 > 0).copied().collect());
        }

        // What of the game's model stays beside ours
        for batch in &model.batches {
            let begin = geometry.indices.len();
            let left: Vec<u32> = geometry.indices[range((batch.first, batch.count))]
                .chunks_exact(3)
                .filter(|t| !is_gone(geometry.vertices[t[0] as usize].mesh) && hung_of(geometry.vertices[t[0] as usize].mesh).is_none())
                .flatten()
                .copied()
                .collect();
            made.kept.push(if left.len() == batch.count as usize { (batch.first, batch.count) } else { (begin as u32, left.len() as u32) });
            if left.len() < batch.count as usize {
                geometry.indices.extend(left);
            }
            // At the end of his barrel, and no longer on the bone that it has in the game
            let begin = geometry.indices.len();
            for at in range((batch.first, batch.count)) {
                let vertex = geometry.vertices[geometry.indices[at] as usize];
                let Some(at) = hung_of(vertex.mesh) else { continue };
                let pose = &hung[at].pose;
                bones[at] = vertex.bone;
                // And which one of them it is: `hang` of enhance_men.rs
                let muzzle = man.as_ref().map_or(0, |man| man.muzzle as u16) | (at as u16 + 1) << 8;
                let place = add(pose.place, rotate(pose.turn, vertex.place));
                let normal = rotate(pose.turn, vertex.normal.map(|k| k as f32)).map(|k| k as i16);
                geometry.indices.push(geometry.vertices.len() as u32);
                geometry.vertices.push(Vertex { place, normal, bone: muzzle, ..vertex });
            }
            made.hung.push((begin as u32, (geometry.indices.len() - begin) as u32));
        }
        if let Some(man) = &mut man {
            man.hung.iter_mut().zip(bones).for_each(|(hung, bone)| hung.bone = bone);
        }
        made.man = man;
        self.laid.insert(sum, made.laid.clone());
        self.known.insert(number, made);
        Some(own.traits)
    }

    /// Ours stands there, and not the game's.
    pub fn is_shown(&self, model: usize, step: u32) -> bool {
        self.level(model, 1.0, step).is_some()
    }
    pub fn lit(&self, model: usize) -> &[Wall] {
        self.known.get(&model).map_or(&[], |own| &own.lit)
    }
    /// Which of ours a unit gets, or None: then it is the game's own. `points` is how many points of the picture a step of the world is where it stands, `step` that of the shapes.
    pub fn level(&self, model: usize, points: f32, step: u32) -> Option<usize> {
        let own = self.known.get(&model).filter(|own| own.is_ready && (own.is_always || step > 0 && !self.is_away) && (own.man.is_none() || own.is_moving))?;
        Some(OURS + (0..FEWER).rev().find(|&level| own.errors[level] * points <= OFF).unwrap_or(0))
    }

    /// Which of its shadows, among the levels that are ours: `points` as above
    pub fn shade(points: f32) -> usize {
        OURS + (0..SHADES.len()).rev().find(|&shade| SHADES[shade] * points <= SHADE_OFF).unwrap_or(0)
    }

    /// The numbers of the models that have one of ours
    pub fn models(&self) -> Vec<usize> {
        self.known.keys().copied().collect()
    }
    pub fn has(&self, model: usize) -> bool {
        self.known.contains_key(&model)
    }
    /// What is seen of it
    pub fn materials(&self, model: usize) -> Vec<Material> {
        self.known.get(&model).map_or(Vec::new(), |own| own.materials.iter().filter(|material| material.marks & SHADOW == 0).copied().collect())
    }
    /// Its programs are those of others that are drawn already.
    pub fn is_drawn(&mut self, model: usize) {
        self.known.get_mut(&model).into_iter().for_each(|own| own.is_ready = true);
    }
    pub fn drop(&mut self, model: usize) {
        self.known.remove(&model);
    }
    /// Some stand here whose programs are still being built.
    pub fn waits(&self) -> bool {
        self.known.values().any(|own| !own.is_ready)
    }
    pub fn are_ready(&mut self) {
        self.known.values_mut().for_each(|own| own.is_ready = true);
    }

    /// What is left of a batch of the game's model
    pub fn kept(&self, model: usize, batch: usize) -> Span {
        self.known.get(&model).map_or((0, 0), |own| own.kept[batch])
    }
    /// What hangs at the end of his barrel, of one of our men
    pub fn hung(&self, model: usize, batch: usize) -> Span {
        self.known.get(&model).and_then(|own| own.hung.get(batch)).copied().unwrap_or_default()
    }
    /// None if nothing of it goes with the way of its vehicle
    pub fn moved(&self, model: usize) -> Option<Moved> {
        self.known.get(&model).map(|own| Moved { sides: own.sides, aerial: own.aerial }).filter(|moved| moved.sides.is_some() || moved.aerial.is_some())
    }
    pub fn is_man(&self, model: usize) -> bool {
        self.known.get(&model).is_some_and(|own| own.man.is_some())
    }
    /// For whoever says to the card how he moves now
    pub fn man(&mut self, model: usize) -> Option<&mut Man> {
        let own = self.known.get_mut(&model)?;
        own.is_moving = own.man.is_some();
        own.man.as_mut()
    }
    /// The walls of its shadow, part by part, for a level by `shade`
    pub fn walls(&self, model: usize, level: usize) -> &[Piece] {
        self.known.get(&model).and_then(|own| own.walls.get(level - OURS)).map_or(&[], Vec::as_slice)
    }
    /// The pieces of each material
    pub fn pieces(&self, model: usize, level: usize) -> &[Vec<Piece>] {
        self.known.get(&model).map_or(&[], |own| &own.laid.pieces[level - OURS])
    }
    pub fn material(&self, model: usize, number: usize) -> Material {
        self.known[&model].materials[number]
    }
    /// All of it in one colour
    pub fn whole(&self, model: usize, level: usize) -> Span {
        self.known.get(&model).map_or((0, 0), |own| own.laid.whole[level - OURS])
    }

    /// The array in which the corners of this one lie
    pub fn array(&self, model: usize) -> u32 {
        if self.known.get(&model).is_some_and(|own| own.laid.bends) { self.bending.array } else { self.stiff.array }
    }
    /// The card gets what is new. These say what lies where in a corner of both kinds, for the array and the buffer that are bound.
    pub fn send(&mut self, lay_bending: impl FnOnce(), lay_stiff: impl FnOnce()) {
        self.bending.send(lay_bending);
        self.stiff.send(lay_stiff);
    }
}

/// `find` of shader.rs for a corner that hangs on several bones
pub const HUNG: &str = "
layout(location=10) in vec3 firstThere;
layout(location=11) in uvec4 holds; // `Corner::holds` and `Corner::bones`
layout(location=12) in vec3 secondThere;
layout(location=13) in vec3 thirdThere;
layout(location=14) in uint side; // `Corner::side`
bool hangOnAll(uint bone, uvec4 now0, uvec4 old0, inout vec3 spot, inout vec3 normal) {
  bool isSeen = hang(bone, now0, old0, spot, normal);
  uvec3 parts = holds.xyz >> 24;
  if (parts == uvec3(0u)) return isSeen;
  vec3 there[3] = vec3[3](firstThere, secondThere, thirdThere);
  float part = float(255u - parts.x - parts.y - parts.z) / 255.;
  spot *= part;
  normal *= part;
  for (int i = 0; i < 3; i++) {
    if (parts[i] == 0u) continue;
    vec3 other = there[i], up = normalize(vec3(ivec3(holds[i] << 24, holds[i] << 16, holds[i] << 8) >> 24));
    hang((holds.w >> (8 * i)) & 255u, now0, old0, other, up);
    part = float(parts[i]) / 255.;
    spot += other * part;
    normal += up * part;
  }
  normal = normalize(normal);
  return isSeen;
}
";

/// What a point of ours looks like in its light, behind `LIT` of enhance_light.rs
pub const MADE: &str = "
uniform sampler2D ownColour;
uniform sampler2D ownTurns;
uniform sampler2D ownMatter;
uniform sampler2D ownGlow;
uniform vec4 matter[4]; // `Material::numbers`
/// Where the picture says that the surface looks, by its own directions on the screen (Schueler, 2006). Green is up, and the picture begins above.
vec3 turnedBy(vec3 n, vec2 at) {
  vec3 across = dFdx(world), up = dFdy(world), one = cross(up, n), other = cross(n, across);
  vec2 wayX = dFdx(at), wayY = dFdy(at);
  vec3 right = one * wayX.x + other * wayY.x, above = -(one * wayX.y + other * wayY.y);
  float size = sign(dot(across, one)) / sqrt(max(max(dot(right, right), dot(above, above)), 1e-20));
  vec3 turn = texture(ownTurns, at).xyz * 2. - 1.;
  return normalize(size * (right * turn.x + above * turn.y) * matter[1].w + n * max(turn.z, .05));
}
vec4 madeOf(out vec3 mirrored) {
  vec2 at = coordinate.xy;
  vec3 kept = 1. - own; // Nothing of ours shines by its corners: there stands what the colour of a corner takes away.
  vec4 own = texture(ownColour, at);
  own.rgb *= kept;
#ifdef PLAIN
  mirrored = vec3(0.);
  return vec4(own.rgb * matter[0].rgb, 1.);
#endif
  vec3 base = own.rgb * matter[0].rgb, facts = texture(ownMatter, at).rgb, sight = normalize(world - eye.xyz), n = normalize(turned);
  if (layer > 0.) base = mix(base, base * houses[int(layer)].rgb, matter[0].a * own.a);
  n *= dot(n, sight) > .3 ? -1. : 1.; // The other side of a thin thing
  float shade = mix(1., facts.r, matter[1].z), rough = clamp(facts.g * matter[1].y, .12, 1.), metal = facts.b * matter[1].x;
#ifdef LESS
  vec3 uneven = n;
#else
  vec3 uneven = turnedBy(n, at);
#endif
  float his = layer > 0. ? matter[0].a * own.a : 0., cover = coverAt(n, his, matter[2].y > 0. ? facts.r : -1., base); // enhance_lain.rs
  metal *= 1. - cover;
  // What is as rough as cloth and soot has no gloss in the sun, which would lie on black as a grey veil. What lies on it is as bright as ever.
  float gloss = .04 * mix(1. - smoothstep(.5, .9, rough), 1., cover);
  rough = mix(rough, 1., cover);
  facing = 1.;
  sharp = clamp(2. / (rough * rough * rough * rough) - 2., 2., 180.);
  vec3 light = litAt(n, uneven, mirrored), back = mix(vec3(.04), base, metal), way = reflect(sight, uneven);
  // There is no picture of what stands around: bright above, dark below.
  vec3 sky = (under + suns[int(lamps.x & 65535u) + 3].rgb * .5) * mix(vec3(.26, .24, .21), vec3(.9, .96, 1.05), smoothstep(-.4, .6, way.z));
  float edge = .5 * (1. - rough) * pow(1. - max(dot(uneven, -sight), 0.), 5.);
  // Where all suns of the game fall together there is no light and no shade left: some of its form it gets by where it looks, up or down, and towards the eye or away.
  shade *= (.7 + .53 * (.5 + .5 * uneven.z)) * (.72 + .36 * max(dot(uneven, -sight), 0.));
  light *= shade;
  // In the original nothing is brighter than its paint. Here it ends softly a little above it, or what faces the sky gets pale.
  float most = max(light.r, max(light.g, light.b));
  if (most > .8) light *= (.8 + .28 * (1. - exp((.8 - most) / .28))) / most;
  vec3 c = base * light * (1. - metal * (1. - .4 * rough)) + (back + edge) * sky * (1. - .6 * rough) * shade;
  if (cover > 0.) c = mix(c, snowIn(light), cover);
#ifndef MEN
  if (his > 0.) c += shownBy(his, houses[int(layer)].rgb, base, c) * shade * (1. - cover);
#endif
  mirrored *= shade * min(mix(vec3(gloss), base, metal) * (sharp + 8.) / 8., 1.5);
  // Windows and lamps when it is night on the map, and by day too what its maker wants to see then
  float shines = suns[int(lamps.x & 65535u) + 6].w > 0. ? 1. : matter[3].a;
  if (shines > 0. && matter[3].rgb != vec3(0.)) c += texture(ownGlow, at).rgb * matter[3].rgb * shines * (1. - cover);
  return vec4(c, matter[2].x > 0. ? own.a * matter[2].x : 1.);
}
";

#[cfg(test)]
mod tests {
    use super::*;
    use crate::format::words;

    #[test]
    fn words_that_break_off_or_name_what_is_not_there_are_none() {
        let material = Material { pictures: [0; 4], count: 1, colour: [1.0; 3], rough: 1.0, bend: 1.0, ..Material::default() };
        let made = |corner: u32, count: u32| {
            let mut all = vec![3, 1, 1, 0, 0, 0, 0, 0];
            all.extend_from_slice(words(&[Material { count, ..material }]));
            all.extend([0; 3 * (8 + 4)]);
            all.extend([0, 1, corner]);
            all
        };
        let good = made(2, 1);
        assert!(Words::read(&good).is_some());
        assert!((0..good.len()).all(|end| Words::read(&good[..end]).is_none()));
        // Its simpler forms come behind it, and those of another file are none.
        let less = less_of(&good).unwrap();
        let with = |less: &[u32]| [good.as_slice(), less].concat();
        assert_eq!(Words::read(&with(&less)).unwrap().known().unwrap().levels.len(), FEWER - 1);
        assert!(Words::read(&good).unwrap().known().is_none() && Words::read(&with(&less[..less.len() - 1])).unwrap().known().is_none());
        assert!(Words::read(&with(&[0, 0, 1, 0, 0, 1, 3, 0, 0, 0, 0])).unwrap().known().is_none());
        assert!(Words::read(&made(3, 1)).is_none() && Words::read(&made(2, 2)).is_none());
        assert!(Words::read(&[u32::MAX; 40]).is_none());
    }
    #[test]
    fn an_aerial_throws_no_shadow_since_that_would_stand_straight_beside_it() {
        // A pole with three sides, 5 long, and how many triangles of it throw a shadow in each form
        let thrown = |side: u32| {
            let places: Vec<Vector> = (0..12)
                .map(|at| {
                    let (sine, cosine) = (at as f32 % 3.0 * std::f32::consts::TAU / 3.0).sin_cos();
                    let (ring, thick) = ((at / 3) as f32, [0.13, 0.1, 0.07, 0.05][at / 3]);
                    [thick * cosine, thick * sine, 8.0 + ring * 5.0 / 3.0]
                })
                .collect();
            let corners: Vec<u32> = (0..3)
                .flat_map(|ring| {
                    (0..3).flat_map(move |k| [[k, (k + 1) % 3, k + 3], [(k + 1) % 3, (k + 1) % 3 + 3, k + 3]].map(|t| t.map(|corner| 3 * ring + corner)))
                })
                .chain([[0, 2, 1], [9, 10, 11]])
                .flatten()
                .collect();
            let mut all = vec![12, corners.len() as u32 / 3, 1, 0, 0, 0, 0, 0];
            all.extend_from_slice(words(&[Material { count: corners.len() as u32 / 3, ..Material::default() }]));
            all.extend_from_slice(words(&places));
            all.extend_from_slice(words(&places.iter().map(|&[x, y, _]| [x / x.hypot(y), y / x.hypot(y), 0.0]).collect::<Vec<Vector>>()));
            all.extend([0; 2 * 12 + 12]);
            all.extend([u32::from_le_bytes([255, 0, 0, 0]); 12]);
            all.extend([0; 12]);
            all.extend([side; 12]);
            all.extend(corners);
            Words::read(&all).unwrap().fewer().shades.iter().map(|shade| shade.triangles.len()).collect::<Vec<_>>()
        };
        assert!(thrown(0)[0] > 0);
        assert_eq!(thrown(AERIAL), [0; SHADES.len()]);
    }
}
