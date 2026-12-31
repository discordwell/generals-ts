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

//! Models, bones, animations and the pictures on them, by their names, out of the player's files, in the form in which the crate `draw` takes them. Translated to Rust and changed: assetmgr.cpp,
//! W3DAssetManager.cpp, hlod.cpp, htree.cpp and hanimmgr.cpp, as far as they load.
//!
//! The program of the same name says a checksum of each model, animation and picture. tools/draw/models.ts holds them against those of the TypeScript engine.
#![allow(non_snake_case)]
#![allow(clippy::disallowed_methods)] // It is only seen.

mod material;
mod motion;
mod picture;

pub use picture::Picture;

use draw::model::{MeshParts, ModelParts};
use draw::pose::Pose;
use files::FileSystem;
use formats::chunkio::Chunks;
use formats::hanim::{W3dCompressedAnim, W3dHTree, W3dPivot, W3dRawAnim};
use formats::w3d::{W3dPrototype, W3dTexture};
use formats::w3d_file::*;
use math::matrix3d::Matrix3D;
use math::quat::Build_Quaternion;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;
use text::{AsciiString, equalNoCase};

/// Upper and lower case are the same in names.
type Name = Vec<u8>;
fn key(name: &[u8]) -> Name {
    name.to_ascii_lowercase()
}
/// `x.y` belongs to the file `x.w3d`, and so does `x`.
fn file_of(name: &[u8]) -> Name {
    [name.split(|&c| c == b'.').next().unwrap(), b".w3d"].concat()
}

enum Animation {
    Raw(W3dRawAnim),
    Compressed(W3dCompressedAnim),
}

/// What whoever wants a model knows of it, and the file does not.
#[derive(Clone, Copy, Default)]
pub struct Wanted {
    /// Some of its bones will not follow an animation: turrets, barrels, wheels.
    pub is_controlled: bool,
    /// Its tracks move as it drives, and not by themselves.
    pub has_treads: bool,
    /// The tangent of the least height of the sun for its shadow
    pub slope: f32,
}

pub struct Loaded {
    pub parts: ModelParts,
    /// A bit for each mesh that the file hides
    pub hidden: u32,
}

/// Everything that was loaded once stays.
pub struct Assets {
    files: Arc<FileSystem>,
    /// `Data/LANGUAGE/Art/` comes before `Art/`.
    language: Name,
    trees: BTreeMap<Name, W3dHTree>,
    animations: BTreeMap<Name, Animation>,
    objects: BTreeMap<Name, W3dPrototype>,
    tried: BTreeSet<Name>,
    skins: BTreeMap<Name, u32>,
    /// Those that nobody has asked for yet
    new_skins: Vec<(u32, Name)>,
    /// What meshes say of each picture: `W3DTEXTURE_...` of the first one that has it, and of the last one that says anything
    manners: BTreeMap<Name, [u32; 2]>,
}

impl Assets {
    pub fn new(files: Arc<FileSystem>, language: &str) -> Assets {
        Assets {
            files,
            language: language.into(),
            trees: BTreeMap::new(),
            animations: BTreeMap::new(),
            objects: BTreeMap::new(),
            tried: BTreeSet::new(),
            skins: BTreeMap::new(),
            new_skins: Vec::new(),
            manners: BTreeMap::new(),
        }
    }

    /// `GameFileClass::Set_Name`
    fn read(&self, folder: &str, name: &[u8]) -> Option<Vec<u8>> {
        let own = [b"Data/", &self.language[..], b"/Art/", folder.as_bytes(), name].concat();
        self.files.readFile(&own).or_else(|| self.files.readFile(&[b"Art/", folder.as_bytes(), name].concat()))
    }

    /// `Load_3D_Assets`: everything in the file that has no namesake yet.
    fn load(&mut self, file: Name) {
        if !self.tried.insert(key(&file)) {
            return;
        }
        let Some(bytes) = self.read("W3D/", &file) else { return };
        for chunk in Chunks(&bytes) {
            match chunk.id {
                W3D_CHUNK_HIERARCHY => {
                    if let Some(tree) = W3dHTree::Load_W3D(&chunk) {
                        self.trees.entry(key(&tree.Name)).or_insert(tree);
                    }
                }
                W3D_CHUNK_ANIMATION | W3D_CHUNK_COMPRESSED_ANIMATION => {
                    // Its bones can lie in another file.
                    let head = chunk.chunks().next().and_then(|head| head.one::<W3dAnimHeaderStruct>());
                    let Some(head) = head else { continue };
                    self.tree(&head.HierarchyName);
                    let bones = |name: &AsciiString| self.trees.get(&key(name)).map(|tree| tree.Pivot.len());
                    let animation = if chunk.id == W3D_CHUNK_ANIMATION {
                        W3dRawAnim::Load_W3D(&chunk, &bones).map(|raw| (key(&raw.Name), Animation::Raw(raw)))
                    } else {
                        W3dCompressedAnim::Load_W3D(&chunk, &bones).map(|packed| (key(&packed.Name), Animation::Compressed(packed)))
                    };
                    if let Some((name, animation)) = animation {
                        self.animations.entry(name).or_insert(animation);
                    }
                }
                _ => {
                    // Models, meshes and other objects share their names.
                    let Some(object) = W3dPrototype::Load_W3D(&chunk) else { continue };
                    let name = match &object {
                        W3dPrototype::Mesh(mesh) => &mesh.Name,
                        W3dPrototype::HLod(model) => &model.Name,
                        W3dPrototype::HModel(model) => &model.Name,
                        W3dPrototype::Collection(collection) => &collection.Name,
                        W3dPrototype::Box(own) => &own.Name,
                        W3dPrototype::DistLOD(levels) => &levels.Name,
                        W3dPrototype::Aggregate(aggregate) => &aggregate.Name,
                        W3dPrototype::Null(own) => &own.Name,
                        // The game has no loader for these.
                        _ => continue,
                    };
                    let name = key(name);
                    if let W3dPrototype::Mesh(mesh) = &object {
                        for W3dTexture { Name, Info } in &mesh.Textures {
                            let says = Info.as_ref().map(|info| info.Attributes as u32);
                            let manner = self.manners.entry(key(Name)).or_insert([says.unwrap_or(0); 2]);
                            manner[1] = says.unwrap_or(manner[1]);
                        }
                    }
                    self.objects.entry(name).or_insert(object);
                }
            }
        }
    }

    fn tree(&mut self, name: &[u8]) -> Option<&W3dHTree> {
        if !self.trees.contains_key(&key(name)) {
            self.load([name, b".w3d"].concat());
        }
        self.trees.get(&key(name))
    }

    fn find(&mut self, name: &[u8]) {
        if !self.objects.contains_key(&key(name)) {
            self.load(file_of(name));
        }
    }

    /// The pictures on it have the numbers of `take_skins`. None if there is no such model.
    pub fn model(&mut self, name: &[u8], wanted: Wanted) -> Option<Loaded> {
        self.find(name);
        let mut hung: Vec<(Name, u32)> = vec![(key(name), 0)];
        let mut tree = W3dHTree { Pivot: vec![W3dPivot { Rotation: [0.0, 0.0, 0.0, 1.0], ..Default::default() }], ..Default::default() };
        match self.objects.get(&key(name))? {
            W3dPrototype::Mesh(_) => {}
            W3dPrototype::HLod(model) => {
                // The finest of its levels, which is the only one in the game's files
                let level = model.Lod.last()?;
                hung = level.ModelName.iter().zip(&level.BoneIndex).map(|(name, &bone)| (key(name), bone as u32)).collect();
                let own = model.HierarchyTreeName.clone();
                tree = self.tree(&own)?.clone();
            }
            _ => return None,
        }
        let rest = poses(&motion::at_rest(&tree));
        let mut hidden = 0;
        let mut meshes = Vec::with_capacity(hung.len());
        for (name, bone) in hung {
            self.find(&name);
            // What no file has gets no number either.
            let Some(object) = self.objects.remove(&name) else { continue };
            let mut parts = MeshParts::default();
            if let W3dPrototype::Mesh(mesh) = &object {
                if mesh.Header.Attributes & W3D_MESH_FLAG_HIDDEN != 0 && meshes.len() < 32 {
                    hidden |= 1 << meshes.len();
                }
                parts = material::parts(mesh, bone.min(rest.len() as u32 - 1), wanted.has_treads, &mut |texture| self.skin(texture));
            }
            meshes.push(parts);
            self.objects.insert(name, object);
        }
        let parents = tree.Pivot.iter().map(|pivot| pivot.Parent.map_or(draw::pose::NO_BONE, |parent| parent as u16)).collect();
        Some(Loaded { parts: ModelParts { parents, is_controlled: wanted.is_controlled, slope: wanted.slope, spot: None, rest, meshes }, hidden })
    }

    /// All bones of the model in each frame of the animation TREE.NAME, one behind the other, and how many frames a second it has. None if there is no such animation.
    pub fn animation(&mut self, model: &[u8], name: &[u8]) -> Option<(Vec<Pose>, f32)> {
        let W3dPrototype::HLod(model) = self.objects.get(&key(model))? else { return None };
        self.animation_of(&model.HierarchyTreeName.clone(), name)
    }

    /// The same for the bones of this name
    pub fn animation_of(&mut self, tree: &[u8], name: &[u8]) -> Option<(Vec<Pose>, f32)> {
        if !self.animations.contains_key(&key(name)) {
            let own = &name[name.iter().position(|&c| c == b'.')? + 1..];
            self.load([own, b".w3d"].concat());
        }
        self.tree(tree)?;
        let tree = &self.trees[&key(tree)];
        let animation = self.animations.get(&key(name))?;
        let (frames, rate) = match animation {
            Animation::Raw(raw) => (raw.NumFrames, raw.FrameRate),
            Animation::Compressed(packed) => (packed.NumFrames, packed.FrameRate),
        };
        let frame = |frame: i32| match animation {
            Animation::Raw(raw) => motion::in_raw(tree, raw, frame),
            Animation::Compressed(packed) => motion::in_compressed(tree, packed, frame),
        };
        Some(((0..frames).flat_map(|at| poses(&frame(at))).collect(), rate))
    }

    fn skin(&mut self, texture: &W3dTexture) -> u32 {
        let next = self.skins.len() as u32 + 1;
        *self.skins.entry(key(&texture.Name)).or_insert_with(|| {
            self.new_skins.push((next, key(&texture.Name)));
            next
        })
    }

    /// Which picture has this number
    pub fn skin_name(&self, number: u32) -> &[u8] {
        self.skins.iter().find(|(_, own)| **own == number).map_or(b"", |(name, _)| name)
    }

    /// The names of all animations that are loaded, and of their bones
    pub fn animations(&self) -> impl Iterator<Item = (&[u8], &[u8])> {
        self.animations.iter().map(|(name, animation)| {
            let bones = match animation {
                Animation::Raw(raw) => &raw.HierarchyName,
                Animation::Compressed(packed) => &packed.HierarchyName,
            };
            (&name[..], bones.as_bytes())
        })
    }

    /// The pictures on the models since the last time, by their numbers. The palette has the colours of the players: a picture that takes their colour comes once for each of them. Its first one stands for none.
    pub fn take_skins(&mut self, palette: &[u32], is_trilinear: bool) -> Vec<(u32, Picture)> {
        let wanted = std::mem::take(&mut self.new_skins);
        let read = |name: &[u8]| self.read("Textures/", name);
        wanted.iter().filter_map(|(number, name)| Some((*number, Picture::load(name, self.manners[name], palette, is_trilinear, &read)?))).collect()
    }
}

/// A bone and whether it is seen
type Bone = (Matrix3D, bool);

fn poses(bones: &[Bone]) -> Vec<Pose> {
    let pose = |(place, is_seen): &Bone| {
        let turn = Build_Quaternion(place);
        let at = place.Get_Translation();
        Pose { turn: [turn.X, turn.Y, turn.Z, turn.W], place: [at.X, at.Y, at.Z], seen: *is_seen as u8 as f32 }
    };
    bones.iter().map(pose).collect()
}

/// Whether the part of a name behind the first point begins so.
fn own_name_begins(name: &[u8], with: &[u8]) -> bool {
    let own = &name[name.iter().position(|&c| c == b'.').map_or(0, |at| at + 1)..];
    own.get(..with.len()).is_some_and(|begin| equalNoCase(begin, with))
}
