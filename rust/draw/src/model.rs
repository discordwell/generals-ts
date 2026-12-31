//! A model of the game as it is drawn in thousands: the triangles of all its meshes that need the same texture and the same states are one batch, and each vertex knows its bone.

use crate::format::{Plain, rows, words};
use crate::pose::{NO_BONE, Pose, Skeleton, Vector, add, dot, rotate};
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

/// `MeshParts::flags`
pub const SKIN: u32 = 1;
pub const SORT: u32 = 2;
pub const CASTS: u32 = 4;
pub const HOUSE_COLOUR: u32 = 8;
pub const TREAD_LEFT: u32 = 16;
pub const TREAD_RIGHT: u32 = 32;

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
    /// The walls of its shadow among those of all models: the first one and how many corners
    pub walls: (u32, u32),
    /// How far from its place anything of it can be. An animation may reach out further, so there is some room.
    pub radius: f32,
    /// Around all of it in its pose of rest: middle and radius. The light of a shot counts from here.
    pub ball: [f32; 4],
    /// Some of its bones do not follow an animation: its poses are worked out anew for each frame of the logic.
    pub is_controlled: bool,
    pub spot: Option<Spot>,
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
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Shader(pub u32);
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

/// `VertexMaterialClass`, as far as it is seen
#[derive(Clone, Debug, PartialEq)]
pub struct Material {
    pub diffuse: [f32; 4],
    pub ambient: Vector,
    pub emissive: Vector,
    pub is_lit: bool,
    /// Where diffuse, ambient and emissive come from: `ColorSourceType`
    pub sources: [u32; 3],
    /// `MAPPER_...`, or something that is not drawn yet
    pub mapper: u32,
    /// How far the texture goes in a millisecond, if the mapper moves it
    pub scroll: [f32; 2],
}
/// `TextureMapperClass_MAPPER_ID_...`
pub const MAPPER_ENVIRONMENT: u32 = 3;
pub const MAPPER_LINEAR_OFFSET: u32 = 1;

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

/// A shader and textures, by the numbers of their skins
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Part {
    pub shader: Shader,
    pub texture: u32,
    pub detail: u32,
}

#[derive(Clone, Default)]
pub struct PassParts {
    pub coordinates: Vec<[f32; 2]>,
    pub detail: Vec<[f32; 2]>,
    pub materials: Vec<Material>,
    /// Of each vertex
    pub material_of: Vec<u32>,
    /// Alpha, red, green and blue of each vertex
    pub colours: Vec<u32>,
    pub parts: Vec<Part>,
    /// Of each triangle
    pub part_of: Vec<u32>,
}

#[derive(Clone, Default)]
pub struct MeshParts {
    pub bone: u32,
    /// `SKIN` and the like
    pub flags: u32,
    pub level: u32,
    pub places: Vec<Vector>,
    pub normals: Vec<Vector>,
    /// The bone of each vertex of a skin
    pub links: Vec<u32>,
    /// Three for each triangle
    pub corners: Vec<u32>,
    pub passes: Vec<PassParts>,
}

/// A dark spot below it, in place of a shadow: `W3DProjectedShadow`
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Spot {
    /// The number of its skin
    pub texture: u32,
    /// Along the unit and across it
    pub size: [f32; 2],
    pub offset: [f32; 2],
}
impl Plain for Spot {}

/// A model as it lies in the files, with its materials made ready: what `Model` is built from.
#[derive(Clone, Default)]
pub struct ModelParts {
    pub parents: Vec<u16>,
    pub is_controlled: bool,
    pub spot: Option<Spot>,
    /// The bones at rest, where they are in the model
    pub rest: Vec<Pose>,
    /// By their numbers. One that is no mesh has no triangles.
    pub meshes: Vec<MeshParts>,
}

impl ModelParts {
    /// From what tools/draw/intake.ts writes. None if the words break off.
    pub fn read(from: &mut Words) -> Option<ModelParts> {
        let bones = from.word()? as usize;
        let parents = from.words(bones)?.iter().map(|&parent| parent as u16).collect();
        let is_controlled = from.word()? != 0;
        let spot = from.rows::<Spot>(1)?.first().copied().filter(|spot| spot.texture != 0);
        let rest = from.rows::<Pose>(bones)?.to_vec();
        let meshes = (0..from.word()?).map(|_| MeshParts::read(from)).collect::<Option<_>>()?;
        Some(ModelParts { parents, is_controlled, spot, rest, meshes })
    }
}

impl ModelParts {
    /// The words that `read` takes, for whoever compares two of them
    pub fn write(&self) -> Vec<u32> {
        let mut to: Vec<u32> = vec![self.parents.len() as u32];
        to.extend(self.parents.iter().map(|&parent| if parent == NO_BONE { u32::MAX } else { parent as u32 }));
        to.push(self.is_controlled as u32);
        to.extend_from_slice(words(&[self.spot.unwrap_or_default()]));
        to.extend_from_slice(words(&self.rest));
        to.push(self.meshes.len() as u32);
        for mesh in &self.meshes {
            to.extend([mesh.bone, mesh.flags, mesh.level, mesh.places.len() as u32, mesh.corners.len() as u32 / 3, mesh.passes.len() as u32]);
            to.extend_from_slice(words(&mesh.places));
            to.extend_from_slice(words(&mesh.normals));
            to.extend_from_slice(&mesh.links);
            to.extend_from_slice(&mesh.corners);
            for pass in &mesh.passes {
                to.extend_from_slice(words(&pass.coordinates));
                to.extend_from_slice(words(&pass.detail));
                to.push(pass.materials.len() as u32);
                for Material { diffuse, ambient, emissive, is_lit, sources, mapper, scroll } in &pass.materials {
                    to.extend(diffuse.iter().chain(ambient).chain(emissive).map(|part| part.to_bits()));
                    to.push(*is_lit as u32);
                    to.extend(sources);
                    to.push(*mapper);
                    to.extend(scroll.map(f32::to_bits));
                }
                to.extend_from_slice(&pass.material_of);
                to.extend_from_slice(&pass.colours);
                to.push(pass.parts.len() as u32);
                to.extend(pass.parts.iter().flat_map(|part| [part.shader.0, part.texture, part.detail]));
                to.extend_from_slice(&pass.part_of);
            }
        }
        to
    }
}

impl MeshParts {
    fn read(from: &mut Words) -> Option<MeshParts> {
        let [bone, flags, level, vertices, triangles, passes] = *from.words(6)? else { return None };
        let (count, triangles) = (vertices as usize, triangles as usize);
        Some(MeshParts {
            bone,
            flags,
            level,
            places: from.rows(count)?.to_vec(),
            normals: from.rows(count)?.to_vec(),
            links: if flags & SKIN != 0 { from.words(count)?.to_vec() } else { Vec::new() },
            corners: from.words(3 * triangles)?.to_vec(),
            passes: (0..passes).map(|_| PassParts::read(from, count, triangles)).collect::<Option<_>>()?,
        })
    }
}

impl PassParts {
    fn read(from: &mut Words, vertices: usize, triangles: usize) -> Option<PassParts> {
        Some(PassParts {
            coordinates: from.rows(vertices)?.to_vec(),
            detail: from.rows(vertices)?.to_vec(),
            materials: (0..from.word()?).map(|_| Material::read(from)).collect::<Option<_>>()?,
            material_of: from.words(vertices)?.to_vec(),
            colours: from.words(vertices)?.to_vec(),
            parts: (0..from.word()?)
                .map(|_| Some(Part { shader: Shader(from.word()?), texture: from.word()?, detail: from.word()? }))
                .collect::<Option<_>>()?,
            part_of: from.words(triangles)?.to_vec(),
        })
    }
}

/// The triangles of a batch that is being made
struct Heap {
    look: Look,
    indices: Vec<u32>,
    /// None if one of its meshes has no bit
    meshes: Option<u32>,
    bounds: [Vector; 2],
}

/// The least and the greatest of each coordinate, when there is no point yet
const NOTHING: [Vector; 2] = [[f32::MAX; 3], [f32::MIN; 3]];

fn widen(bounds: &mut [Vector; 2], place: Vector) {
    for (k, &value) in place.iter().enumerate() {
        bounds[0][k] = if value < bounds[0][k] { value } else { bounds[0][k] };
        bounds[1][k] = if value > bounds[1][k] { value } else { bounds[1][k] };
    }
}

fn ball_around([least, most]: &[Vector; 2]) -> [f32; 4] {
    let half: Vector = std::array::from_fn(|k| (most[k] - least[k]) * 0.5);
    [least[0] + half[0], least[1] + half[1], least[2] + half[2], dot(half, half).sqrt()]
}

impl Model {
    pub fn build(parts: &ModelParts, geometry: &mut Geometry) -> Model {
        let mut model = Model {
            skeleton: Skeleton { parents: parts.parents.clone() },
            seen: Vec::new(),
            poses: Vec::new(),
            animations: Vec::new(),
            batches: Vec::new(),
            walls: (geometry.rims.1.len() as u32, 0),
            radius: 0.0,
            ball: [0.0; 4],
            is_controlled: parts.is_controlled,
            spot: parts.spot,
        };
        model.add_animation(&parts.rest);
        let mut heaps: Vec<Heap> = Vec::new();
        for (number, mesh) in parts.meshes.iter().enumerate().filter(|(_, mesh)| !mesh.corners.is_empty()) {
            model.add_mesh(mesh, number, &parts.rest, geometry, &mut heaps);
        }
        let mut place = |indices: &[u32]| {
            let first = geometry.indices.len() as u32;
            geometry.indices.extend_from_slice(indices);
            (first, indices.len() as u32)
        };
        let mut all = NOTHING;
        for Heap { look, indices, meshes, bounds } in heaps {
            let (first, count) = place(&indices);
            model.batches.push(Batch { look, first, count, meshes: meshes.unwrap_or(0), ball: ball_around(&bounds) });
            bounds.iter().for_each(|&corner| widen(&mut all, corner));
        }
        if !model.batches.is_empty() {
            model.ball = ball_around(&all);
        }
        model.walls.1 = geometry.rims.1.len() as u32 - model.walls.0;
        model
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

    fn add_mesh(&mut self, parts: &MeshParts, number: usize, rest: &[Pose], geometry: &mut Geometry, heaps: &mut Vec<Heap>) {
        let MeshParts { bone, flags, level, places, normals, links, corners, passes } = parts;
        let has = |flag: u32| flags & flag != 0;
        let marks =
            [(HOUSE_COLOUR, HOUSE), (TREAD_LEFT, TREADS[0]), (TREAD_RIGHT, TREADS[1])].iter().map(|&(flag, mark)| if has(flag) { mark } else { 0 }).sum::<u8>();
        let mesh = if number < 32 { number as u8 } else { NO_MESH };
        let own = self.bone(*bone);
        for (pass, PassParts { coordinates, detail, materials, material_of, colours, parts, part_of }) in passes.iter().enumerate() {
            let first = geometry.vertices.len() as u32;
            // Materials do not know the gradient, which is the shader's. Meshes whose shaders differ in it do not differ in anything else that is seen.
            let has_gradient = parts.iter().any(|part| part.shader.has_gradient());
            let mut resting: Vec<Vector> = Vec::with_capacity(places.len());
            for v in 0..places.len() {
                let material = &materials[material_of[v] as usize];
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
                    _ if *level != 0 => Stage::Levels,
                    _ if has(SORT) => Stage::Sorted,
                    Blend::None => Stage::Solid,
                    _ => Stage::Edges,
                };
                let heap_of = |heaps: &mut Vec<Heap>, scroll| {
                    let look = Look {
                        stage,
                        level: if stage == Stage::Levels { *level as u8 } else { 0 },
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
                        heaps.push(Heap { look, indices: Vec::new(), meshes: Some(0), bounds: NOTHING });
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
                        widen(&mut heap.bounds, resting[*corner as usize]);
                    }
                }
            }
            // A skin throws no such shadow, as in the original: a soldier has a dark spot below him.
            if pass == 0 && has(CASTS) && !has(SKIN) {
                let top = resting.iter().fold(f32::MIN, |top, place| if place[2] > top { place[2] } else { top });
                rims(places, corners, own as u32 | (mesh as u32) << 16, top, &mut geometry.rims);
            }
        }
    }
}
