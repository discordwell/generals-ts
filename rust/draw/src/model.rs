//! A model of the game as it is drawn in thousands: the triangles of all its meshes that need the same texture and the same states are one batch, and each vertex knows its bone.

use crate::format::{Plain, rows};
use crate::pose::{Pose, Skeleton, Vector, add, dot, rotate};
use crate::shadow::{Rim, rims};

/// Reads what the page has made of a file. The crate `files` takes its place.
pub struct Words<'a>(pub &'a [u32]);

impl<'a> Words<'a> {
    pub fn word(&mut self) -> Option<u32> {
        let (first, rest) = self.0.split_first()?;
        self.0 = rest;
        Some(*first)
    }

    pub fn number(&mut self) -> Option<f32> {
        self.word().map(f32::from_bits)
    }

    pub fn words(&mut self, count: usize) -> Option<&'a [u32]> {
        let (from, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(from)
    }

    pub fn rows<T: Plain>(&mut self, count: usize) -> Option<&'a [T]> {
        let (from, rest) = rows(self.0, count)?;
        self.0 = rest;
        Some(from)
    }
}

#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Vertex {
    pub place: Vector,
    /// 32767 for 1
    pub normal: [i16; 3],
    /// Its place among the bones of the model that something hangs on
    pub bone: u16,
    pub coordinates: [f32; 2],
    pub detail: [f32; 2],
    pub diffuse: [u8; 4],
    pub ambient: [u8; 3],
    /// Which bit of `Unit::hidden` hides it
    pub mesh: u8,
    pub emissive: [u8; 3],
    /// `HOUSE` and the like
    pub marks: u8,
}
/// The light falls on the player's colour and not on that of the material.
const HOUSE: u8 = 1;
/// Its texture moves with the left or the right track.
const TREADS: [u8; 2] = [2, 4];
/// The texture is what the surface mirrors.
const MIRRORS: u8 = 8;
/// More meshes than bits: this one is always seen, unless its bone is hidden.
const NO_MESH: u8 = 255;

/// When a batch has its turn. The order is that of `RTS3DScene::Flush`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Stage {
    Solid,
    /// Writes depth, but its edges let through what stands behind it, so that has to be there already.
    Edges,
    /// Behind the shadows, in the order of the levels.
    Levels,
    /// Behind all else, from the back to the front.
    Sorted,
}

/// How the colours of a batch come upon those that are there.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Blend {
    None,
    Add,
    Alpha,
    Screen,
    Multiply,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Look {
    pub stage: Stage,
    pub level: u8,
    pub blend: Blend,
    pub alpha_test: bool,
    pub writes_depth: bool,
    pub two_sided: bool,
    /// What the second texture does: `DetailColorFuncType`
    pub detail_kind: u8,
    pub texture: u32,
    pub detail: u32,
    /// How far the texture moves in a millisecond
    pub scroll: [f32; 2],
}

pub struct Batch {
    pub look: Look,
    /// In the triangles of all models
    pub first: u32,
    pub count: u32,
    /// The bits of its meshes in `Unit::hidden`. 0 if one of them has none.
    pub meshes: u32,
    /// Around all of it in the pose of rest: middle and radius
    pub ball: [f32; 4],
}

/// `W3dMeshHeader3Struct` and more, as the page says it
const SKIN: u32 = 1;
const SORT: u32 = 2;
const CASTS: u32 = 4;
const HOUSE_COLOUR: u32 = 8;
const TREAD_LEFT: u32 = 16;
const TREAD_RIGHT: u32 = 32;

/// All vertices and triangles of all models, as they go into two buffers.
#[derive(Default)]
pub struct Geometry {
    pub vertices: Vec<Vertex>,
    pub indices: Vec<u32>,
    /// The walls of shadows, and their triangles
    pub rims: (Vec<Rim>, Vec<u32>),
}

pub struct Model {
    pub skeleton: Skeleton,
    /// The bones that something hangs on. A vertex counts among these.
    pub seen: Vec<u16>,
    /// All bones of each frame of each animation, one behind the other
    pub poses: Vec<Pose>,
    pub animations: Vec<Animation>,
    pub batches: Vec<Batch>,
    /// All triangles that throw a shadow: the first one and how many corners
    pub shadow: (u32, u32),
    /// The same of the walls that they throw
    pub walls: (u32, u32),
    /// How far from its place anything of it can be. An animation may reach out further, so there is some room.
    pub radius: f32,
    /// Some of its bones do not follow an animation: its poses are worked out anew for each frame of the logic.
    pub is_controlled: bool,
    /// The tangent of the least height of the sun for its shadow
    pub slope: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct Animation {
    /// In `Model::poses`
    pub first: usize,
    pub frames: u32,
    /// In the pose texture, counted in poses of a bone
    pub base: u32,
}

/// `ShaderClass`: the bits of its word
struct Shader(u32);
impl Shader {
    fn bits(&self, shift: u32, count: u32) -> u32 {
        (self.0 >> shift) & ((1 << count) - 1)
    }
    fn writes_depth(&self) -> bool {
        self.bits(3, 1) == 1
    }
    fn target(&self) -> u32 {
        self.bits(5, 3)
    }
    fn source(&self) -> u32 {
        self.bits(14, 2)
    }
    fn has_gradient(&self) -> bool {
        self.bits(10, 3) != 0
    }
    fn has_texture(&self) -> bool {
        self.bits(16, 1) == 1
    }
    fn alpha_test(&self) -> bool {
        self.bits(18, 1) == 1
    }
    fn is_two_sided(&self) -> bool {
        self.bits(19, 1) == 0
    }
    fn detail(&self) -> u32 {
        self.bits(20, 4)
    }
    fn blend(&self) -> Blend {
        match (self.source(), self.target()) {
            (_, 0) => Blend::None,
            (_, 1) => Blend::Add,
            (_, 3) => Blend::Screen,
            (_, 2) => Blend::Multiply,
            _ => Blend::Alpha,
        }
    }
}

struct Material {
    diffuse: [f32; 4],
    ambient: Vector,
    emissive: Vector,
    is_lit: bool,
    /// Where diffuse, ambient and emissive come from: `ColorSourceType`
    sources: [u32; 3],
    mapper: u32,
    scroll: [f32; 2],
}
/// `TextureMapperClass_MAPPER_ID_...`
const MAPPER_ENVIRONMENT: u32 = 3;
const MAPPER_LINEAR_OFFSET: u32 = 1;

fn byte(value: f32) -> u8 {
    (value * 255.0 + 0.5) as u8
}

impl Material {
    fn read(from: &mut Words) -> Option<Material> {
        let mut numbers = |count| from.rows::<f32>(count);
        let (diffuse, ambient, emissive) = (numbers(4)?.try_into().ok()?, numbers(3)?.try_into().ok()?, numbers(3)?.try_into().ok()?);
        let [is_lit, a, b, c, mapper] = from.words(5)? else { return None };
        Some(Material {
            diffuse,
            ambient,
            emissive,
            is_lit: *is_lit != 0,
            sources: [*a, *b, *c],
            mapper: *mapper,
            scroll: from.rows::<f32>(2)?.try_into().ok()?,
        })
    }

    /// What the fixed functions make of the material and the colour of the vertex, so that one formula is enough for all. `colour` is alpha, red, green, blue.
    fn colour(&self, has_gradient: bool, colour: u32, vertex: &mut Vertex) {
        let [b, g, r, a] = colour.to_le_bytes();
        let of = |source: usize, material: Vector| if self.sources[source] == 0 { material.map(byte) } else { [r, g, b] };
        let [dr, dg, db, da] = self.diffuse;
        let diffuse = of(0, [dr, dg, db]);
        let alpha = if self.sources[0] == 0 { byte(da) } else { a };
        if !has_gradient {
            vertex.emissive = [255; 3];
            vertex.diffuse = [0, 0, 0, 255];
        } else if !self.is_lit {
            // Without light the colour is that of the vertex, whatever the material says.
            vertex.emissive = [r, g, b];
            vertex.diffuse = [0, 0, 0, a];
        } else {
            vertex.diffuse = [diffuse[0], diffuse[1], diffuse[2], alpha];
            vertex.ambient = of(1, self.ambient);
            vertex.emissive = of(2, self.emissive);
        }
    }
}

struct Part {
    shader: Shader,
    texture: u32,
    detail: u32,
}

/// The triangles of a batch that is being made
struct Heap {
    look: Look,
    indices: Vec<u32>,
    /// None if one of its meshes has no bit
    meshes: Option<u32>,
    bounds: [Vector; 2],
}

impl Model {
    /// None if the words break off.
    pub fn read(from: &mut Words, geometry: &mut Geometry) -> Option<Model> {
        let bones = from.word()? as usize;
        let parents = from.words(bones)?.iter().map(|&parent| parent as u16).collect();
        let is_controlled = from.word()? != 0;
        let slope = from.number()?;
        let mut model = Model {
            skeleton: Skeleton { parents },
            seen: Vec::new(),
            poses: Vec::new(),
            animations: Vec::new(),
            batches: Vec::new(),
            shadow: (0, 0),
            walls: (geometry.rims.1.len() as u32, 0),
            radius: 0.0,
            is_controlled,
            slope,
        };
        let rest = from.rows::<Pose>(bones)?;
        model.add_animation(rest);
        let mut heaps: Vec<Heap> = Vec::new();
        let mut casting: Vec<u32> = Vec::new();
        for number in 0..from.word()? {
            model.read_mesh(from, number, rest, geometry, &mut heaps, &mut casting)?;
        }
        let mut place = |indices: &[u32]| {
            let first = geometry.indices.len() as u32;
            geometry.indices.extend_from_slice(indices);
            (first, indices.len() as u32)
        };
        for Heap { look, indices, meshes, bounds: [least, most] } in heaps {
            let (first, count) = place(&indices);
            let half: Vector = std::array::from_fn(|k| (most[k] - least[k]) * 0.5);
            let ball = [least[0] + half[0], least[1] + half[1], least[2] + half[2], dot(half, half).sqrt()];
            model.batches.push(Batch { look, first, count, meshes: meshes.unwrap_or(0), ball });
        }
        model.shadow = place(&casting);
        model.walls.1 = geometry.rims.1.len() as u32 - model.walls.0;
        Some(model)
    }

    /// Frames of all bones. The number it gets is that of `Unit::animation`.
    pub fn add_animation(&mut self, poses: &[Pose]) -> &mut Animation {
        let frames = poses.len() / self.skeleton.parents.len();
        self.animations.push(Animation { first: self.poses.len(), frames: frames as u32, base: 0 });
        self.poses.extend_from_slice(poses);
        self.animations.last_mut().unwrap()
    }

    /// All bones in a frame of an animation. The original does not mix two frames of a file either.
    pub fn pose(&self, animation: u16, frame: f32) -> &[Pose] {
        let bones = self.skeleton.parents.len();
        let Animation { first, frames, .. } = self.animations.get(animation as usize).unwrap_or(&self.animations[0]);
        let from = first + (frame as u32 % frames) as usize * bones;
        &self.poses[from..from + bones]
    }

    fn bone(&mut self, bone: u32) -> u16 {
        let bone = bone as u16;
        match self.seen.iter().position(|&seen| seen == bone) {
            Some(at) => at as u16,
            None => {
                self.seen.push(bone);
                self.seen.len() as u16 - 1
            }
        }
    }

    fn read_mesh(
        &mut self,
        from: &mut Words,
        number: u32,
        rest: &[Pose],
        geometry: &mut Geometry,
        heaps: &mut Vec<Heap>,
        casting: &mut Vec<u32>,
    ) -> Option<()> {
        let [bone, flags, level, vertices, triangles, passes] = *from.words(6)? else { return None };
        let count = vertices as usize;
        let has = |flag: u32| flags & flag != 0;
        let places = from.rows::<Vector>(count)?;
        let normals = from.rows::<Vector>(count)?;
        let links = if has(SKIN) { from.words(count)? } else { &[] };
        let corners = from.words(3 * triangles as usize)?;
        let marks =
            [(HOUSE_COLOUR, HOUSE), (TREAD_LEFT, TREADS[0]), (TREAD_RIGHT, TREADS[1])].iter().map(|&(flag, mark)| if has(flag) { mark } else { 0 }).sum::<u8>();
        let mesh = if number < 32 { number as u8 } else { NO_MESH };
        let own = self.bone(bone);
        for pass in 0..passes {
            let first = geometry.vertices.len() as u32;
            let coordinates = from.rows::<[f32; 2]>(count)?;
            let detail = from.rows::<[f32; 2]>(count)?;
            let materials = (0..from.word()?).map(|_| Material::read(from)).collect::<Option<Vec<_>>>()?;
            let material_of = from.words(count)?;
            let colours = from.words(count)?;
            let parts = (0..from.word()?)
                .map(|_| Some(Part { shader: Shader(from.word()?), texture: from.word()?, detail: from.word()? }))
                .collect::<Option<Vec<_>>>()?;
            let part_of = from.words(triangles as usize)?;
            // Materials do not know the gradient, which is the shader's. Meshes whose shaders differ in it do not differ in anything else that is seen.
            let has_gradient = parts.iter().any(|part| part.shader.has_gradient());
            let mut resting: Vec<Vector> = Vec::with_capacity(count);
            for v in 0..count {
                let material = materials.get(material_of[v] as usize)?;
                let bone = links.get(v).map_or(own, |&link| self.bone(link));
                let mut vertex = Vertex {
                    place: places[v],
                    normal: normals[v].map(|n| (n * 32767.0) as i16),
                    bone,
                    coordinates: coordinates[v],
                    detail: detail[v],
                    mesh,
                    marks,
                    ..Vertex::default()
                };
                material.colour(has_gradient, colours[v], &mut vertex);
                if material.mapper == MAPPER_ENVIRONMENT {
                    vertex.marks |= MIRRORS;
                }
                let hung = rest[self.seen[bone as usize] as usize];
                let place = add(hung.place, rotate(hung.turn, vertex.place));
                resting.push(place);
                self.radius = [self.radius, dot(place, place).sqrt() * 1.1].into_iter().fold(0.0, |a, b| if b > a { b } else { a });
                geometry.vertices.push(vertex);
            }
            for (part, Part { shader, texture, detail }) in parts.iter().enumerate() {
                let blend = shader.blend();
                let stage = match blend {
                    _ if level != 0 => Stage::Levels,
                    _ if has(SORT) => Stage::Sorted,
                    Blend::None => Stage::Solid,
                    _ => Stage::Edges,
                };
                let heap_of = |heaps: &mut Vec<Heap>, scroll| {
                    let look = Look {
                        stage,
                        level: if stage == Stage::Levels { level as u8 } else { 0 },
                        blend,
                        alpha_test: shader.alpha_test(),
                        writes_depth: shader.writes_depth(),
                        two_sided: shader.is_two_sided(),
                        detail_kind: shader.detail() as u8,
                        texture: if shader.has_texture() { *texture } else { 0 },
                        detail: *detail,
                        scroll,
                    };
                    heaps.iter().position(|heap| heap.look == look).unwrap_or_else(|| {
                        heaps.push(Heap { look, indices: Vec::new(), meshes: Some(0), bounds: [[f32::MAX; 3], [f32::MIN; 3]] });
                        heaps.len() - 1
                    })
                };
                for (triangle, _) in part_of.iter().enumerate().filter(|&(_, &of)| of as usize == part) {
                    let corners = &corners[3 * triangle..3 * triangle + 3];
                    let material = &materials[material_of[corners[0] as usize] as usize];
                    let moves = material.mapper == MAPPER_LINEAR_OFFSET && marks & (TREADS[0] | TREADS[1]) == 0;
                    let heap = heap_of(heaps, if moves { material.scroll } else { [0.0; 2] });
                    let heap = &mut heaps[heap];
                    heap.indices.extend(corners.iter().map(|corner| first + corner));
                    heap.meshes = heap.meshes.filter(|_| mesh != NO_MESH).map(|meshes| meshes | 1 << mesh);
                    for corner in corners {
                        let place = resting[*corner as usize];
                        for (k, &value) in place.iter().enumerate() {
                            heap.bounds[0][k] = if value < heap.bounds[0][k] { value } else { heap.bounds[0][k] };
                            heap.bounds[1][k] = if value > heap.bounds[1][k] { value } else { heap.bounds[1][k] };
                        }
                    }
                }
            }
            // A skin throws no such shadow, as in the original: a soldier has a dark spot below him.
            if pass == 0 && has(CASTS) && !has(SKIN) {
                casting.extend(corners.iter().map(|corner| first + corner));
                rims(places, corners, own as u32 | (mesh as u32) << 16, &mut geometry.rims);
            }
        }
        Some(())
    }
}
