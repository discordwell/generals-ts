//! Models of our own in the place of the game's (docs/own-models.md), from step 1 of the shapes on. Ours hangs on the same bones, so it does all that the game's model does; what the crate has of that one stays as it is, and is drawn
//! where ours is not there.
//!
//! Ours are levels of their own behind those of enhance_shapes.rs: all faces of the file, and then fewer and fewer of them (enhance_fewer.rs). A unit gets the one with the fewest that is off by less than one sees.

use std::cell::LazyCell;
use std::collections::BTreeMap;

use crate::enhance_curves::{Span, on_bone, turned_back};
use crate::enhance_drive::{LEFT, Sides, sides};
use crate::enhance_fewer::{Fewer, Surface, Turned, fewer};
use crate::enhance_men::{Hung, Man, Men};
use crate::enhance_shapes::{LEVELS, OFF};
use crate::enhance_windows::{Face, Wall, walls};
use crate::format::{Hidden, Plain, rows};
use crate::gl;
use crate::model::{FADES, GLOWS, Geometry, HANGS, Model, TREADS, Vertex};
use crate::pose::{NO_BONE, Vector, add, rotate};
use crate::shadow::{self, edges_of, same_places};
use crate::store::Growing;
use crate::traits::Traits;

/// The first level that is ours, how many there are of them, and how many of all
pub const OURS: usize = LEVELS;
const FEWER: usize = 4;
pub const ALL: usize = OURS + FEWER;
/// Of the triangles of the file, in each of our levels
const SHARES: [usize; FEWER] = [1, 3, 9, 27];

/// `Material::marks`: its picture says where the colour of the army lies.
pub const ARMY: u32 = 1;
pub const TWO_SIDED: u32 = 2;
/// The red of its third picture says where snow, dust and mud stay on it, 1 all and 0 none.
pub const LIES: u32 = 4;
/// Nobody sees it: it throws the shadow in place of all others. It is the last one.
pub const SHADOW: u32 = 8;
/// From this bit of the marks on: how much of what shines by night does so by day too, 255 for all
const ALWAYS: u32 = 24;
/// What belongs to a trait, a card on a helmet, and is smaller than so many times what a level may be off, nobody sees from there: it would be a point or two.
const SPECK: f32 = 2.0;
/// With more triangles than these the shadow is that of a simpler form, if the file brings none of its own.
const SHADES: usize = 8000;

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
            [if self.holes > 0.0 { 96.0 / 255.0 / self.holes } else { 0.0 }, if self.marks & LIES != 0 { 1.0 } else { 0.0 }, 0.0, 0.0],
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
    /// `Corner::side`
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
    turned: Vec<Turned>,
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
        let goals = SHARES.map(|share| seen.len() / 3 / share);
        let apart = |a: u32, b: u32| {
            let (a, b) = (a as usize, b as usize);
            let hold = |v: usize, bone: u8| (0..4).filter(|&k| self.bones[v][k] == bone).map(|k| self.weights[v][k] as u32).sum::<u32>();
            let both: u32 = (0..4).map(|k| (self.weights[a][k] as u32).min(hold(b, self.bones[a][k]))).sum();
            1.0 - both as f32 / 255.0
        };
        let (levels, turned) = fewer(&Surface { places: self.places, normals: self.normals, apart: &apart }, seen, &goals[1..]);
        Simpler { levels, turned }
    }
    /// The same out of `less`. None if it is not there or not of this file.
    fn known(&self) -> Option<Simpler> {
        let (&count, rest) = self.less.split_first()?;
        let (turned, mut rest) = rows::<Turned>(rest, count as usize)?;
        let own = self.places.len() as u32;
        let count = own + count;
        let levels = (1..FEWER).map(|_| {
            let (&[error, triangles], next) = rest.split_first_chunk()?;
            let (from, next) = next.split_at_checked((triangles as usize).checked_mul(4)?)?;
            rest = next;
            let triangles: Vec<_> = from.as_chunks().0.iter().map(|&[number, a, b, c]| (number, [a, b, c])).collect();
            let fits = triangles.iter().all(|&(number, t)| (number as usize) < self.corners.len() / 3 && t.iter().all(|&corner| corner < count));
            fits.then_some(Fewer { triangles, error: f32::from_bits(error) })
        });
        let levels = levels.collect::<Option<_>>()?;
        turned.iter().all(|turned| turned.corner.max(turned.normal_of) < own).then(|| Simpler { levels, turned: turned.to_vec() })
    }
    /// The walls that these triangles throw: each part by itself for each bone, as the game's meshes do. What hangs on several bones throws none, as there.
    fn shade(&self, triangles: &[(u32, [u32; 3])], turned: &[Turned], corners: &[Corner], (places, same): &(Vec<Vector>, Vec<u32>)) -> Vec<shadow::Edge> {
        let mut stiff: BTreeMap<(u32, u16), Vec<u32>> = BTreeMap::new();
        for (_, t) in triangles {
            let t = t.map(|corner| (corner as usize).checked_sub(self.places.len()).map_or(corner, |at| turned[at].corner));
            let of = |corner: u32| (self.parts[corner as usize], corners[corner as usize].vertex.bone);
            if t.iter().all(|&corner| self.weights[corner as usize][0] == 255 && of(corner) == of(t[0])) {
                stiff.entry(of(t[0])).or_default().extend(t);
            }
        }
        let mut all = Vec::new();
        for ((part, bone), triangles) in stiff {
            let top = triangles.iter().map(|&corner| self.places[corner as usize][2]).fold(f32::MIN, |top, z| if z > top { z } else { top });
            all.extend(edges_of(places, same, &triangles, bone as u32 | part << 16, top));
        }
        all
    }
}

/// What takes longest of all that a new model needs, its simpler forms, for whoever works it out beside the one who draws (rust/drawpage/src/larger.rs): words that come behind those of the model.
pub fn less_of(words: &[u32]) -> Option<Vec<u32>> {
    let Simpler { levels, turned } = Words::read(words)?.fewer();
    let mut all = vec![turned.len() as u32];
    all.extend(crate::format::words(&turned));
    for Fewer { triangles, error } in levels {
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
    /// `enhance_drive::LEFT` or the right one, for a track or a tyre whose picture goes on as its side of the vehicle does. 0 for all else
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
    /// For each level, by the materials and then of all: where its triangles lie among these. `is_speck` says of a corner whether its part is left out of a level that is so far off.
    fn lay(
        &mut self,
        corners: impl Iterator<Item = T>,
        materials: &[Material],
        levels: &[&Fewer],
        is_speck: impl Fn(u32, f32) -> bool,
    ) -> ([Vec<Span>; FEWER], [Span; FEWER]) {
        let first = self.gone[0] + self.corners.len() as u32;
        self.corners.extend(corners);
        let (mut spans, mut whole): ([Vec<Span>; FEWER], [Span; FEWER]) = Default::default();
        for (level, Fewer { triangles, error }) in levels.iter().enumerate() {
            let here = |indices: &Vec<u32>| self.gone[1] + indices.len() as u32;
            let begin = here(&self.indices);
            let (mut at, mut until) = (0, 0);
            for material in materials {
                until += material.count;
                let start = here(&self.indices);
                while let Some(&(_, corners)) = triangles.get(at).filter(|&&(number, _)| number < until) {
                    if !is_speck(corners[0], *error) {
                        self.indices.extend(corners.map(|corner| corner + first));
                    }
                    at += 1;
                }
                spans[level].push((start, here(&self.indices) - start));
            }
            whole[level] = (begin, here(&self.indices) - begin);
        }
        (spans, whole)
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
    /// For each level, by the materials and then of all
    spans: [Vec<Span>; FEWER],
    whole: [Span; FEWER],
    /// The walls that each level throws, as far as they are made, and behind them those of its own body for shadows
    walls: [Option<shadow::Span>; FEWER + 1],
}

struct Own {
    materials: Vec<Material>,
    laid: Laid,
    /// The walls of its shadow among those of all models, with what is left of the game's
    walls: [Vec<shadow::Span>; FEWER],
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
        let side_of = |v: usize| own.sides[v];
        let sides = sides(own.places, own.normals, own.coordinates, own.corners, side_of);
        let along = |v: usize| sides.filter(|_| side_of(v) >= LEFT).map_or(0.0, |sides| sides.along[(side_of(v) - LEFT).min(1) as usize]);
        let simpler = self
            .fewer
            .entry(sum_of(&[crate::format::words(own.places), crate::format::words(own.normals), own.corners]))
            .or_insert_with(|| own.known().unwrap_or_else(|| own.fewer()));
        let mut corners = Vec::with_capacity(own.places.len() + simpler.turned.len());
        for (v, normal_of) in
            (0..own.places.len()).map(|v| (v, v)).chain(simpler.turned.iter().map(|turned| (turned.corner as usize, turned.normal_of as usize)))
        {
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
                    coordinates: own.coordinates[v],
                    detail: [along(v), 0.0],
                    diffuse: [255; 4],
                    ambient: [255; 3],
                    mesh: own.parts[v] as u8,
                    marks: FADES | GLOWS | marks[own.parts[v] as u8 as usize],
                    ..Vertex::default()
                },
                side: own.sides[v],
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
        let (seen, shadow) = own.split();
        let [all, body] = [seen, shadow].map(|corners| Fewer { triangles: (0..).zip(corners.as_chunks().0.iter().copied()).collect(), error: 0.0 });
        let levels: Vec<&Fewer> = std::iter::once(&all).chain(&simpler.levels).collect();
        // The last level that the shadow was made of, and its walls
        let lean = levels.iter().position(|level| level.triangles.len() <= SHADES).unwrap_or(FEWER - 1);
        let mut shaded: Option<(usize, Vec<shadow::Span>)> = None;
        let counts: Vec<u32> = own.materials.iter().map(|material| material.count).collect();
        let sizes: Vec<(u32, f32)> = own.traits.parts.iter().map(|part| (part.number, own.size_of(part.number))).collect();
        let is_speck =
            |corner: u32, error: f32| sizes.iter().any(|&(number, size)| number == corners[corner as usize].vertex.mesh as u32 && size < SPECK * error);
        let small: Vec<u32> = sizes.iter().flat_map(|&(number, size)| [number, size.to_bits()]).collect();
        let sum = sum_of(&[crate::format::words(&corners), own.corners, &counts, &small]);
        let bends = corners.iter().any(|corner| corner.holds != [0; 3]);
        let laid = self.laid.get(&sum).cloned().unwrap_or_else(|| {
            let (spans, whole) = if bends {
                self.bending.lay(corners.iter().copied(), own.materials, &levels, is_speck)
            } else {
                self.stiff.lay(corners.iter().map(|&Corner { vertex, side, .. }| Stiff { vertex, side }), own.materials, &levels, is_speck)
            };
            Laid { bends, spans, whole, walls: [None; FEWER + 1] }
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
            lit: walls(&own.shining()),
            is_always,
        };
        // Each of its parts throws walls of its own, in each level, and all of them ask which corners lie in one place.
        let spots = LazyCell::new(|| {
            let places: Vec<Vector> = corners.iter().map(|corner| corner.vertex.place).collect();
            let same = same_places(&places);
            (places, same)
        });
        let hung: &[Hung] = man.as_ref().map_or(&[], |man| &man.hung);
        let hung_of = |part: u8| hung.iter().position(|hung| hung.part == part as u32);
        let mut bones = vec![0; hung.len()];
        let is_gone = |part: u8| own.gone.get(part as usize / 32).is_some_and(|bits| bits >> (part % 32) & 1 != 0);
        let range = |(first, count): Span| first as usize..(first + count) as usize;
        for (level, Fewer { error, .. }) in levels.iter().enumerate() {
            made.errors[level] = *error;

            let of = if shadow.is_empty() { level.max(lean) } else { FEWER };
            made.walls[level] = shaded.filter(|(was, _)| *was == of).map_or_else(
                || {
                    let mut spans: Vec<shadow::Span> = Vec::new();
                    let ours = (model.walls.1 > 0).then(|| {
                        *made.laid.walls[of].get_or_insert_with(|| {
                            geometry.walls.add(own.shade(&levels.get(of).unwrap_or(&&body).triangles, &simpler.turned, &corners, &spots))
                        })
                    });
                    for next in model.casts.iter().filter(|cast| !is_gone((cast.bone >> 16) as u8)).map(|cast| cast.walls).chain(ours).filter(|span| span.1 > 0)
                    {
                        match spans.last_mut().filter(|last| last.0 + last.1 == next.0) {
                            Some(last) => last.1 += next.1,
                            None => spans.push(next),
                        }
                    }
                    spans
                },
                |(_, spans)| spans,
            );
            shaded = Some((of, made.walls[level].clone()));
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
        let off = OFF[(step as usize).clamp(1, OFF.len()) - 1];
        Some(OURS + (0..FEWER).rev().find(|&level| own.errors[level] * points <= off).unwrap_or(0))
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
    pub fn sides(&self, model: usize) -> Option<Sides> {
        self.known.get(&model)?.sides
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
    /// The walls of its shadow
    pub fn walls(&self, model: usize, level: usize) -> &[shadow::Span] {
        self.known.get(&model).map_or(&[], |own| &own.walls[level - OURS])
    }
    /// Each material and its corners
    pub fn parts(&self, model: usize, level: usize) -> impl Iterator<Item = (Material, Span)> + use<> {
        let parts: Vec<_> =
            self.known.get(&model).map_or(Vec::new(), |own| own.materials.iter().copied().zip(own.laid.spans[level - OURS].iter().copied()).collect());
        parts.into_iter().filter(|(_, span)| span.1 > 0)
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
  vec4 own = texture(ownColour, at);
#ifdef PLAIN
  mirrored = vec3(0.);
  return vec4(own.rgb * matter[0].rgb, 1.);
#endif
  vec3 base = own.rgb * matter[0].rgb, facts = texture(ownMatter, at).rgb, sight = normalize(world - eye.xyz), n = normalize(turned);
  if (layer > 0.) base = mix(base, base * houses[int(layer)].rgb, matter[0].a * own.a);
  n *= dot(n, sight) > .3 ? -1. : 1.; // The other side of a thin thing
  float shade = mix(1., facts.r, matter[1].z), rough = clamp(facts.g * matter[1].y, .12, 1.), metal = facts.b * matter[1].x;
  vec3 uneven = turnedBy(n, at);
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
  vec3 c = mix(base * light * (1. - metal * (1. - .4 * rough)) + (back + edge) * sky * (1. - .6 * rough) * shade, snowIn(light), cover);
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
}
