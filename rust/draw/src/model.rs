//! A model of the game as it is drawn in thousands: the triangles of all its meshes that need the same texture and the same states are one batch, and each vertex knows its bone.

use crate::format::{Hidden, Plain, rows, words};
use crate::pose::{NO_BONE, Pose, Skeleton, Vector, add, dot, rotate};
use crate::poses::Poses;
use crate::shadow::{self, Cast, Walls, edges};
use crate::traits::Traits;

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
pub const TREADS: [u8; 2] = [2, 4];
/// The texture is what the surface mirrors.
const MIRRORS: u8 = 8;
/// How far one sees through it is what its unit says, if that can be seen through, and else what the material says. (`DX8TextureCategoryClass::Render_Override`)
pub const FADES: u8 = 16;
/// It shines, so it gets darker in place of clearer.
const DIMS: u8 = 32;
/// The heat of its unit is seen on it.
pub const GLOWS: u8 = 64;
/// Its points hang on several bones. The light falls on it otherwise when its unit has another size.
pub const HANGS: u8 = 128;
/// More meshes than bits: this one is always seen, unless its bone is hidden.
const NO_MESH: u8 = 255;
const HIDEABLE: usize = 8 * size_of::<Hidden>();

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
    /// Nothing stands in front of it.
    pub is_in_front: bool,
    pub two_sided: bool,
    /// What the second texture does: `DetailColorFuncType`
    pub detail_kind: u8,
    /// One sees through it as the second texture says and not the first. (`DETAILALPHA_DETAIL`)
    pub detail_alpha: bool,
    pub texture: u32,
    pub detail: u32,
    /// How both textures move
    pub motion: [Motion; 2],
    /// Its mesh is additive, and stays so when its unit can be seen through.
    pub adds: bool,
    /// Of its mesh each triangle once, whatever comes on top of it: what a pass of one colour over the unit needs. Those of a level have no part in it.
    pub is_shape: bool,
    /// It does not get darker under the shroud. That is a pass of its own over what has written its depth until then, and lamps and glass write none, or come later.
    pub stays_bright: bool,
}

impl Look {
    /// What falls from the sky can lie on it. On a flash, a beam, a pane and what a lamp throws on a wall it cannot, however flat they lie. Where a roof of straw has soft edges, or something is painted over a wall, as much of it is seen as
    /// of the picture itself.
    pub fn is_solid(&self) -> bool {
        self.stage != Stage::Sorted && (self.blend == Blend::None || (self.blend == Blend::Alpha && self.level == 0))
    }
}

/// A texture that moves by itself
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Motion {
    None,
    /// So far in a millisecond, and where it is at the time 0
    Slides([f32; 2], [f32; 2]),
    /// It has several pictures in it, so many in a row and in a column, and each stands for so many milliseconds. The first one comes at `from`.
    Steps {
        time: f32,
        across: f32,
        from: f32,
    },
}

impl Motion {
    fn of(mapper: u32, numbers: [f32; 2], start: [f32; 2]) -> Motion {
        match mapper {
            MAPPER_LINEAR_OFFSET if numbers != [0.0; 2] => Motion::Slides(numbers, start),
            MAPPER_GRID => Motion::Steps { time: numbers[0], across: numbers[1], from: start[0] },
            _ => Motion::None,
        }
    }

    /// Where it is after so many milliseconds
    pub fn at(self, time: f32) -> [f32; 2] {
        match self {
            Motion::None => [0.0; 2],
            Motion::Slides(speed, start) => [0, 1].map(|i| {
                let way = speed[i] as f64 * time as f64 + start[i] as f64;
                (way - way.floor()) as f32
            }),
            Motion::Steps { time: each, across, from } => {
                let picture = ((time - from) / each).floor().rem_euclid(across * across);
                [picture % across / across, (picture / across).floor() / across]
            }
        }
    }
}

pub struct Batch {
    pub look: Look,
    /// In the triangles of all models
    pub first: u32,
    pub count: u32,
    /// The bits of its meshes among those that can be hidden. None if one of them has no bit.
    pub meshes: Hidden,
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
    pub walls: Walls,
}

pub struct Model {
    pub skeleton: Skeleton,
    /// The bones that something hangs on. A vertex counts among these.
    pub seen: Vec<u16>,
    /// What hangs on each of them
    hung: Vec<Hung>,
    /// All bones of each frame of each animation, one behind the other
    pub poses: Vec<Pose>,
    pub animations: Vec<Animation>,
    pub batches: Vec<Batch>,
    /// All batches as the original draws a single unit, for one that can be seen through: there it shows what comes first. (`DX8MeshRendererClass::Flush`)
    pub order: Vec<usize>,
    /// Those of all batches with `is_shape`, for what shows a unit in one colour: the first one of all models and how many corners
    pub shape: (u32, u32),
    /// The walls of its shadow among those of all models
    pub walls: shadow::Span,
    /// The same mesh by mesh
    pub casts: Vec<Cast>,
    /// How far from its place anything of it can be. An animation may reach out further, so there is some room.
    pub radius: f32,
    /// Around all of it in its pose of rest: middle and radius. The light of a shot counts from here.
    pub ball: [f32; 4],
    /// Some of its bones do not follow an animation: its poses are worked out anew for each frame of the logic.
    pub is_controlled: bool,
    /// It lies on the map as roads do, and has its turn with them: `Part::Laid`.
    pub is_laid: bool,
    pub spot: Option<Spot>,
    /// Of our model in its place: by what one of its kind differs from another
    pub traits: Traits,
    /// Bones with a light that can cover much of the picture, counted as in `seen`. Their movements are here too: with the original's graphics its triangles are sorted among the smoke.
    lights: Vec<u16>,
    light_poses: Vec<Pose>,
    /// For each frame of the animations in which that is so for some: on which of the first 64 bones of `seen` nothing is to be seen
    away: Vec<u64>,
}
/// Movements lay what nobody is to see below the ground or far away, as the weapon that somebody has put away and its flash: 30 down, 2,000 down, or as far to the side.
const DEEP: f32 = -20.0;
const FAR: f32 = 1000.0;

/// What one sees through, with no more than so many triangles, is a light that is sorted by them if it reaches so far in the world.
pub const TRIANGLES: u32 = 32;
const LIGHT: f32 = 8.0;

#[derive(Clone, Copy, Debug)]
pub struct Animation {
    /// In `Model::poses`
    pub first: usize,
    pub frames: u32,
    /// The original shows only whole frames of it. Few others are packed in their file, and go from one to the next.
    pub is_whole: bool,
    /// In the pose texture, counted in poses of a bone
    pub base: u32,
    /// Most of the model is not where its unit is: it is taken far away, or hangs in the air.
    pub carries: bool,
    /// In `Model::light_poses`
    lights: usize,
    /// In `Model::away`, if it has anything there
    away: Option<usize>,
}

/// What hangs on a bone: how many vertices, and from where to where they reach above the place of the unit when the model is at rest
#[derive(Clone, Copy)]
struct Hung {
    many: u32,
    low: f32,
    high: f32,
}

/// `Animation::carries`. `rest` is where the bones are without a movement, and `seen` are those on which something hangs. What shall not be seen for a while is often thrown far away, but that is never half of a thing.
fn carries(rest: &[Pose], poses: &[Pose], seen: &[u16], hung: &[Hung]) -> bool {
    /// In steps of the world. Doors, cranes and pumps stay below it.
    const FAR: f32 = 100.0;
    /// So much air is between a thing and what it stands on at most, and between two of its parts.
    const GAP: f32 = 30.0;
    let all: u32 = hung.iter().map(|hung| hung.many).sum();
    let mut parts: Vec<(f32, f32, u32)> = Vec::with_capacity(seen.len());
    poses.chunks_exact(rest.len()).any(|frame| {
        parts.clear();
        parts.extend(seen.iter().zip(hung).filter(|(_, hung)| hung.many > 0).filter_map(|(&bone, hung)| {
            let [x, y, z]: Vector = std::array::from_fn(|k| frame[bone as usize].place[k] - rest[bone as usize].place[k]);
            (x.hypot(y) < FAR).then_some((hung.low + z, hung.high + z, hung.many))
        }));
        // From the ground up, as long as one stands on the other
        parts.sort_by(|a, b| a.0.total_cmp(&b.0));
        let (mut reach, mut stand) = (0.0, 0);
        for &(low, high, many) in &parts {
            if low < reach + GAP {
                (reach, stand) = (f32::max(reach, high), stand + many);
            }
        }
        2 * stand < all
    })
}

/// `ShaderClass`: the bits of its word
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Shader(pub u32);
impl Shader {
    fn bits(&self, shift: u32, count: u32) -> u32 {
        (self.0 >> shift) & ((1 << count) - 1)
    }
    fn is_in_front(&self) -> bool {
        self.bits(0, 3) == 7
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
    fn detail_alpha(&self) -> bool {
        self.bits(24, 3) == 1
    }
    /// `MeshClass::Is_Additive`
    fn adds(&self) -> bool {
        (self.source(), self.target()) == (1, 1)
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
    /// `MAPPER_...` of both textures. The files of the game have no others.
    pub mappers: [u32; 2],
    /// Of one that is `MAPPER_LINEAR_OFFSET` how far the texture goes in a millisecond, of a `MAPPER_GRID` how long each picture stands and how many are in a row
    pub motions: [[f32; 2]; 2],
    /// Where the first one is at the time 0, and when the first picture of the other one comes: each runs since the game has made the model.
    pub starts: [[f32; 2]; 2],
}
/// `TextureMapperClass_MAPPER_ID_...`
pub const MAPPER_LINEAR_OFFSET: u32 = 1;
pub const MAPPER_ENVIRONMENT: u32 = 3;
pub const MAPPER_GRID: u32 = 9;

fn byte(value: f32) -> u8 {
    (value * 255.0 + 0.5) as u8
}

impl Material {
    fn read(from: &mut Words) -> Option<Material> {
        let mut numbers = |count| from.rows::<f32>(count);
        let (diffuse, ambient, emissive) = (numbers(4)?.try_into().ok()?, numbers(3)?.try_into().ok()?, numbers(3)?.try_into().ok()?);
        let [is_lit, a, b, c, first, second] = *from.words(6)? else { return None };
        Some(Material {
            diffuse,
            ambient,
            emissive,
            is_lit: is_lit != 0,
            sources: [a, b, c],
            mappers: [first, second],
            motions: from.rows::<[f32; 2]>(2)?.try_into().ok()?,
            starts: from.rows::<[f32; 2]>(2)?.try_into().ok()?,
        })
    }

    /// What the fixed functions make of the material and the colour of the vertex, so that one formula is enough for all. `colour` is alpha, red, green, blue. `adds` is that of the mesh.
    fn colour(&self, has_gradient: bool, adds: bool, colour: u32, vertex: &mut Vertex) {
        let [b, g, r, a] = colour.to_le_bytes();
        let of = |source: usize, material: Vector| if self.sources[source] == 0 { material.map(byte) } else { [r, g, b] };
        let [dr, dg, db, da] = self.diffuse;
        let diffuse = of(0, [dr, dg, db]);
        let alpha = if self.sources[0] == 0 { byte(da) } else { a };
        // The colour of a player goes into the material (`Recolor_Vertex_Material`), and who does not ask that for his own has none of it.
        if !has_gradient || !self.is_lit || self.sources[0] != 0 || self.sources[1] != 0 {
            vertex.marks &= !HOUSE;
        }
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
            if self.sources[0] == 0 {
                vertex.marks |= FADES | if adds { DIMS } else { 0 };
            }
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
    /// All its bones come to the card, and not only those that something hangs on: a model of our own may want others (enhance_own.rs).
    pub is_whole: bool,
    /// `Model::is_laid`
    pub is_laid: bool,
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
        let how = from.word()?;
        let spot = from.rows::<Spot>(1)?.first().copied().filter(|spot| spot.texture != 0);
        let rest = from.rows::<Pose>(bones)?.to_vec();
        let meshes = (0..from.word()?).map(|_| MeshParts::read(from)).collect::<Option<_>>()?;
        Some(ModelParts { parents, is_controlled: how & 1 != 0, is_whole: how & 2 != 0, is_laid: how & 4 != 0, spot, rest, meshes })
    }
}

impl ModelParts {
    /// The words that `read` takes, for whoever compares two of them
    pub fn write(&self) -> Vec<u32> {
        let mut to: Vec<u32> = vec![self.parents.len() as u32];
        to.extend(self.parents.iter().map(|&parent| if parent == NO_BONE { u32::MAX } else { parent as u32 }));
        to.push(self.is_controlled as u32 | (self.is_whole as u32) << 1 | (self.is_laid as u32) << 2);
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
                for Material { diffuse, ambient, emissive, is_lit, sources, mappers, motions, starts } in &pass.materials {
                    to.extend(diffuse.iter().chain(ambient).chain(emissive).map(|part| part.to_bits()));
                    to.push(*is_lit as u32);
                    to.extend(sources);
                    to.extend(mappers);
                    to.extend_from_slice(words(motions));
                    to.extend_from_slice(words(starts));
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

/// Whether it is a skin, its pass, and the first mesh that it has triangles of, and which part of that
type Rank = (bool, usize, usize, usize);

/// The triangles of a batch that is being made
struct Heap {
    look: Look,
    rank: Rank,
    indices: Vec<u32>,
    /// None if one of its meshes has no bit
    meshes: Option<Hidden>,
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

/// `Anim_Update_Without_Interpolation`. A frame of the logic lasts a hair less than one of an animation: whoever cuts off stays on one now and then and leaves out the next.
fn nearest(frame: f32, frames: u32) -> u32 {
    let near = frame.round_ties_even() as u32;
    if near < frames { near } else { 0 }
}

impl Model {
    pub fn build(parts: &ModelParts, geometry: &mut Geometry) -> Model {
        let mut model = Model {
            skeleton: Skeleton { parents: parts.parents.clone() },
            seen: Vec::new(),
            hung: Vec::new(),
            poses: Vec::new(),
            animations: Vec::new(),
            batches: Vec::new(),
            order: Vec::new(),
            shape: (geometry.indices.len() as u32, 0),
            walls: (geometry.walls.count(), 0),
            casts: Vec::new(),
            radius: 0.0,
            ball: [0.0; 4],
            is_controlled: parts.is_controlled,
            is_laid: parts.is_laid,
            spot: parts.spot,
            traits: Traits::default(),
            lights: Vec::new(),
            away: Vec::new(),
            light_poses: Vec::new(),
        };
        let mut heaps: Vec<Heap> = Vec::new();
        // From behind: in the original too the last mesh of a batch is drawn first.
        for (number, mesh) in parts.meshes.iter().enumerate().rev().filter(|(_, mesh)| !mesh.corners.is_empty()) {
            model.add_mesh(mesh, number, &parts.rest, geometry, &mut heaps);
        }
        if parts.is_whole {
            (0..parts.parents.len()).for_each(|bone| _ = model.bone(bone as u32));
        }
        heaps.sort_by_key(|heap| (!heap.look.is_shape, heap.rank));
        model.order = (0..heaps.len()).collect();
        model.order.sort_by_key(|&heap| (heaps[heap].look.stage, heaps[heap].rank));
        let mut place = |indices: &[u32]| {
            let first = geometry.indices.len() as u32;
            geometry.indices.extend_from_slice(indices);
            (first, indices.len() as u32)
        };
        let mut all = NOTHING;
        for Heap { look, indices, meshes, bounds, .. } in heaps {
            let (first, count) = place(&indices);
            if look.is_shape {
                model.shape.1 += count;
            }
            model.batches.push(Batch { look, first, count, meshes: meshes.unwrap_or_default(), ball: ball_around(&bounds) });
            bounds.iter().for_each(|&corner| widen(&mut all, corner));
        }
        if !model.batches.is_empty() {
            model.ball = ball_around(&all);
        }
        model.walls.1 = geometry.walls.count() - model.walls.0;
        if !model.is_controlled {
            let lights = model.batches.iter().filter(|batch| batch.look.stage == Stage::Sorted && batch.count <= 3 * TRIANGLES && batch.ball[3] >= LIGHT);
            let corners = lights.flat_map(|batch| &geometry.indices[batch.first as usize..(batch.first + batch.count) as usize]);
            model.lights = corners.map(|&corner| geometry.vertices[corner as usize].bone).collect();
            model.lights.sort_unstable();
            model.lights.dedup();
            model.lights.shrink_to_fit();
        }
        model
    }

    /// Frames of all bones. The number it gets is that of `Unit::animation`. Those of the bones that something hangs on go to the card, unless they come with each frame, and then all stay here.
    pub fn add_animation(&mut self, poses: &[Pose], card: &mut Poses) -> u32 {
        let bones = self.skeleton.parents.len();
        let (first, frames) = (self.poses.len(), (poses.len() / bones) as u32);
        let base =
            if self.is_controlled { 0 } else { card.add(poses.chunks_exact(bones).flat_map(|frame| self.seen.iter().map(move |&bone| &frame[bone as usize]))) };
        let is_away = |pose: &Pose| pose.seen == 0.0 || pose.place[2] < DEEP || dot(pose.place, pose.place) > FAR * FAR;
        let away =
            poses.chunks_exact(bones).map(|frame| self.seen.iter().take(64).enumerate().map(|(at, &bone)| (is_away(&frame[bone as usize]) as u64) << at).sum());
        let away: Vec<u64> = Some(away.collect()).filter(|away: &Vec<u64>| away.iter().any(|&bones| bones != 0)).unwrap_or_default();
        let from = (!away.is_empty()).then_some(self.away.len());
        self.away.extend(away);
        let carries = carries(self.poses.get(..bones).unwrap_or(&poses[..bones]), poses, &self.seen, &self.hung);
        self.animations.push(Animation { first, frames, is_whole: false, base, carries, lights: self.light_poses.len(), away: from });
        self.light_poses.reserve_exact(frames as usize * self.lights.len());
        self.light_poses.extend(poses.chunks_exact(bones).flat_map(|frame| self.lights.iter().map(|&bone| frame[self.seen[bone as usize] as usize])));
        // How it stands at first is asked for again when it becomes round.
        let stays = if self.is_controlled {
            poses.len()
        } else if first == 0 {
            bones
        } else {
            0
        };
        self.poses.reserve_exact(stays);
        self.poses.extend_from_slice(&poses[..stays]);
        self.animations.len() as u32 - 1
    }

    /// It lies on the ground as the lawn and the ways around a house do. Sand would take its colours.
    pub fn is_flat(&self) -> bool {
        self.hung.iter().all(|hung| hung.high < 4.0)
    }

    /// All bones in a frame of an animation. The original does not mix two frames of a file either.
    pub fn pose(&self, animation: u16, frame: f32) -> &[Pose] {
        let bones = self.skeleton.parents.len();
        let Animation { first, frames, .. } = self.animations.get(animation as usize).unwrap_or(&self.animations[0]);
        let from = first + nearest(frame, *frames) as usize * bones;
        &self.poses[from..from + bones]
    }

    /// The bones of `seen` on which the original shows nothing in a frame of an animation, a bit for each
    pub fn away(&self, animation: u16, frame: f32) -> u64 {
        let Animation { away, frames, .. } = self.animations.get(animation as usize).unwrap_or(&self.animations[0]);
        away.map_or(0, |from| self.away[from + nearest(frame, *frames) as usize])
    }

    /// Where a bone of `seen` is in a frame of an animation, if it has a large light. Of the others only the card knows it, and this is where it is at rest.
    pub fn light(&self, bone: u16, animation: u16, frame: f32) -> &Pose {
        let Ok(at) = self.lights.binary_search(&bone) else { return &self.poses[self.seen[bone as usize] as usize] };
        let Animation { lights, frames, .. } = self.animations.get(animation as usize).unwrap_or(&self.animations[0]);
        &self.light_poses[lights + nearest(frame, *frames) as usize * self.lights.len() + at]
    }
    /// So many bytes of this memory its movements have taken.
    pub fn light_bytes(&self) -> [usize; 2] {
        [self.light_poses.capacity(), self.light_poses.len()].map(|count| count * size_of::<Pose>())
    }

    fn bone(&mut self, bone: u32) -> u16 {
        let bone = bone as u16;
        match self.seen.iter().position(|&seen| seen == bone) {
            Some(at) => at as u16,
            None => {
                self.seen.push(bone);
                self.hung.push(Hung { many: 0, low: f32::MAX, high: f32::MIN });
                self.seen.len() as u16 - 1
            }
        }
    }

    fn add_mesh(&mut self, parts: &MeshParts, number: usize, rest: &[Pose], geometry: &mut Geometry, heaps: &mut Vec<Heap>) {
        let MeshParts { bone, flags, level, places, normals, links, corners, passes } = parts;
        let has = |flag: u32| flags & flag != 0;
        let marks = [(HOUSE_COLOUR, HOUSE), (TREAD_LEFT, TREADS[0]), (TREAD_RIGHT, TREADS[1]), (SKIN, HANGS)]
            .iter()
            .map(|&(flag, mark)| if has(flag) { mark } else { 0 })
            .sum::<u8>();
        let mesh = if number < HIDEABLE { number as u8 } else { NO_MESH };
        let adds = passes.first().is_some_and(|pass| pass.parts.iter().any(|part| part.shader.adds()));
        let stays_bright = *level != 0 || has(SORT) || !passes.iter().flat_map(|pass| &pass.parts).any(|part| part.shader.writes_depth());
        let own = self.bone(*bone);
        for (pass, PassParts { coordinates, detail, materials, material_of, colours, parts, part_of }) in passes.iter().enumerate() {
            let first = geometry.vertices.len() as u32;
            // Materials do not know the gradient, which is the shader's. Meshes whose shaders differ in it do not differ in anything else that is seen.
            let has_gradient = parts.iter().any(|part| part.shader.has_gradient());
            // The heat lies once over all passes: what covers an earlier one brings its share of it along. It does not come to those of a level.
            let glows = *level == 0 && parts.iter().any(|part| part.shader.writes_depth() || (pass > 0 && part.shader.blend() == Blend::Alpha));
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
                material.colour(has_gradient, adds, colours[v], &mut vertex);
                vertex.marks |= if glows { GLOWS } else { 0 };
                if has(SORT) {
                    // What is sorted looks the same however its unit is seen.
                    vertex.marks &= !(FADES | DIMS | GLOWS);
                }
                if material.mappers[0] == MAPPER_ENVIRONMENT {
                    vertex.marks |= MIRRORS;
                }
                let hung = rest[self.seen[bone as usize] as usize];
                let place = add(hung.place, rotate(hung.turn, vertex.place));
                resting.push(place);
                let Hung { many, low, high } = &mut self.hung[bone as usize];
                (*many, *low, *high) = (*many + 1, low.min(place[2]), high.max(place[2]));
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
                let heap_of = |heaps: &mut Vec<Heap>, motion| {
                    let look = Look {
                        stage,
                        level: if stage == Stage::Levels { *level as u8 } else { 0 },
                        blend,
                        alpha_test: shader.alpha_test(),
                        writes_depth: shader.writes_depth(),
                        is_in_front: shader.is_in_front(),
                        two_sided: shader.is_two_sided(),
                        detail_kind: shader.detail() as u8,
                        detail_alpha: shader.detail_alpha(),
                        texture: if shader.has_texture() { *texture } else { 0 },
                        detail: *detail,
                        motion,
                        adds,
                        is_shape: pass == 0 && *level == 0,
                        stays_bright,
                    };
                    heaps.iter().position(|heap| heap.look == look).unwrap_or_else(|| {
                        heaps.push(Heap { look, rank: Rank::default(), indices: Vec::new(), meshes: Some(Hidden::default()), bounds: NOTHING });
                        heaps.len() - 1
                    })
                };
                for (triangle, _) in part_of.iter().enumerate().filter(|&(_, &of)| of as usize == part) {
                    let corners = &corners[3 * triangle..3 * triangle + 3];
                    let material = &materials[material_of[corners[0] as usize] as usize];
                    let mut motion = [0, 1].map(|stage| Motion::of(material.mappers[stage], material.motions[stage], material.starts[stage]));
                    if marks & (TREADS[0] | TREADS[1]) != 0 {
                        motion[0] = Motion::None;
                    }
                    let heap = heap_of(heaps, motion);
                    let heap = &mut heaps[heap];
                    heap.rank = (has(SKIN), pass, number, part);
                    heap.indices.extend(corners.iter().map(|corner| first + corner));
                    heap.meshes = heap.meshes.filter(|_| mesh != NO_MESH);
                    if let Some(meshes) = &mut heap.meshes {
                        meshes[mesh as usize / 32] |= 1 << (mesh % 32);
                    }
                    for corner in corners {
                        widen(&mut heap.bounds, resting[*corner as usize]);
                    }
                }
            }
            // A skin throws no such shadow, as in the original: a soldier has a dark spot below him, and so what he holds throws none either.
            if pass == 0 && has(CASTS) && !has(SKIN) && self.spot.is_none() {
                let top = resting.iter().fold(f32::MIN, |top, place| if place[2] > top { place[2] } else { top });
                let bone = own as u32 | (mesh as u32) << 16;
                self.casts.push(Cast { bone, top, walls: geometry.walls.add(edges(places, corners, bone, top)) });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_animation_that_is_a_hair_late_leaves_no_frame_out() {
        assert_eq!([0.0, 0.999, 1.998, 2.997, 3.996].map(|frame| nearest(frame, 4)), [0, 1, 2, 3, 0]);
    }

    #[test]
    fn what_a_movement_lays_below_the_ground_or_far_away_or_does_not_show_is_away() {
        let parts = ModelParts { parents: vec![NO_BONE, 0, 1], rest: vec![Pose::default(); 3], is_whole: true, ..ModelParts::default() };
        let mut model = Model::build(&parts, &mut Geometry::default());
        let at = |z: f32, seen: f32| Pose { place: [1.0, 0.0, z], seen, ..Pose::default() };
        let stands = [[at(0.0, 1.0), at(9.0, 1.0), at(-3.0, 1.0)]; 2].concat();
        let aside = Pose { place: [-595.0, -1891.0, 269.0], ..Pose::default() };
        let runs = [[at(0.0, 1.0), at(-33.0, 1.0), at(8.0, 1.0)], [at(0.0, 1.0), at(9.0, 1.0), at(8.0, 0.0)], [at(0.0, 1.0), aside, at(-34.0, 1.0)]].concat();
        let numbers = [&parts.rest, &stands, &runs].map(|poses| model.add_animation(poses, &mut Poses::default()) as u16);
        assert_eq!(numbers, [0, 1, 2]);
        assert_eq!([model.away(1, 0.0), model.away(1, 1.0)], [0, 0]);
        assert_eq!([0.0, 0.9, 2.0].map(|frame| model.away(2, frame)), [1 << 1, 1 << 2, 1 << 1 | 1 << 2]);
        assert_eq!(model.away.len(), 3, "only for who has any");
    }

    /// The wreck of a bike was as yellow as its player, which in the original it is not.
    #[test]
    fn a_mesh_with_colours_of_its_own_has_not_that_of_its_player() {
        let material = |is_lit: bool, sources: [u32; 3]| Material {
            diffuse: [1.0; 4],
            ambient: [1.0; 3],
            emissive: [0.0; 3],
            is_lit,
            sources,
            mappers: [0; 2],
            motions: [[0.0; 2]; 2],
            starts: [[0.0; 2]; 2],
        };
        let is_house = |material: Material| {
            let mut vertex = Vertex { marks: HOUSE, ..Vertex::default() };
            material.colour(true, false, 0xff80_4020, &mut vertex);
            vertex.marks & HOUSE != 0
        };
        assert_eq!([material(true, [0; 3]), material(true, [1, 1, 0]), material(false, [0; 3])].map(is_house), [true, false, false]);
    }

    /// The bombers of a film stand on the ground as houses do, and had snow on them above the clouds.
    #[test]
    fn a_movement_through_the_air_carries_and_that_of_a_door_does_not() {
        let at = |x: f32| Pose { place: [x, 0.0, 10.0], ..Pose::default() };
        let part = |many: u32, low: f32, high: f32| Hung { many, low, high };
        let (small, large) = (part(10, 0.0, 20.0), part(90, 0.0, 20.0));
        let moves = |far: f32, hung: [Hung; 2]| carries(&[at(0.0), at(5.0)], &[at(0.0), at(5.0), at(0.0), at(5.0 + far)], &[0, 1], &hung);
        assert!(moves(3000.0, [small, large]) && !moves(30.0, [small, large]));
        // A part that is hidden far away for a while
        assert!(!moves(3000.0, [large, small]));
        // One of them hangs still, above clouds that pass. A cabin on its mast does not.
        assert!(moves(0.0, [small, part(90, 180.0, 200.0)]) && !moves(0.0, [part(10, 0.0, 170.0), part(90, 180.0, 200.0)]));
    }
}
