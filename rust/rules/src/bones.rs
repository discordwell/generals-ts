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

//! Translated to Rust and changed: of W3DModelDraw.cpp, W3DAssetManager.cpp, htree.cpp and hlod.cpp where the bones of a thing are for the logic: doors, windows from which one shoots, muzzles, docks, runways. They are those of
//! the model that stands for the thing's condition, in the first frame of the first animation of that condition, whatever the picture shows just now.
//!
//! They are read from the player's files when somebody asks for the first time, and depend on nothing but the files: so it makes no difference who asks first, nor in which thread.
//!
//! What is different: the original works the bones of a condition out once, with the scale of the first thing that asks, also for others that share the data of this module. Here each scale has its own.

use crate::*;
use bitflags::ModelConditionFlags;
use enums::{WeaponSlotType, WhichTurretType};
use files::FileSystem;
use formats::chunkio::Chunks;
use formats::hanim::W3dHTree;
use formats::pose::{PoseCache, W3dAnim};
use formats::w3d::{W3dHLod, W3dPrototype};
use formats::w3d_file::*;
use math::matrix3d::Matrix3D;
use math::quat::Build_Matrix3D;
use math::vector3::Vector3;
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex, RwLock};

const scale_epsilon: Real = 0.01;
const WEAPONSLOT_COUNT: usize = WeaponSlotType::WEAPONSLOT_COUNT.0 as usize;
/// MAX_BONE_GET
const MAX_BONES: usize = 64;

/// The models of the player's files as far as the logic has asked for them
#[derive(Default)]
pub struct Bones {
    files: Option<Arc<FileSystem>>,
    models: Mutex<Models>,
    /// By the data of a module, the number of the state in it and the scale
    states: RwLock<BTreeMap<(u32, usize, u32), Arc<StateBones>>>,
}

/// Where the bones of a model are in one condition: ModelConditionInfo's m_pristineBones, m_weaponBarrelInfoVec and the bones of its turrets
#[derive(Default)]
struct StateBones {
    m_pristineBones: BTreeMap<AsciiString, (Matrix3D, i32)>,
    /// For each slot, for each muzzle: where the projectile leaves it
    m_weaponBarrelInfoVec: [Vec<Matrix3D>; WEAPONSLOT_COUNT],
    /// What was asked for: a name and the number of the first, and all of them
    named: RwLock<Vec<(AsciiString, i32, Arc<[Matrix3D]>)>>,
}

/// From where a projectile goes: getProjectileLaunchOffset
#[derive(Clone, Copy, Default)]
pub struct MuzzleAndTurret {
    /// None where the model has no muzzle for this weapon
    pub launchPos: Option<Matrix3D>,
    pub turretRotPos: Vector3,
    pub turretPitchPos: Vector3,
}

fn numbered(name: &[u8], i: i32) -> AsciiString {
    [name, format!("{i:02}").as_bytes()].concat()[..].into()
}

impl Rules {
    /// What the rules say has changed, and the numbers of the modules' data with it.
    pub(crate) fn forgetBones(&mut self) {
        self.theBones.states = Default::default()
    }

    /// Of each module that shows a model for this condition: its data, the number of the state and the bones
    fn models<'a>(
        &'a self,
        thing: &'a ThingTemplate,
        condition: &'a ModelConditionFlags,
    ) -> impl Iterator<Item = (&'a W3DModelDrawModuleData, &'a ModelConditionInfo, Arc<StateBones>)> {
        thing.m_drawModuleInfo.iter().filter_map(move |module| {
            let draw = self.moduleDatas.find::<W3DModelDrawModuleData>(module.data)?;
            let state = draw.findBestInfo(condition)?;
            Some((draw, &draw.m_conditionStates[state], self.bonesOf(module.data, draw, state, thing.m_assetScale)))
        })
    }
    fn bonesOf(&self, data: u32, draw: &W3DModelDrawModuleData, state: usize, scale: Real) -> Arc<StateBones> {
        let key = (data, state, scale.to_bits());
        if let Some(bones) = self.theBones.states.read().unwrap().get(&key) {
            return bones.clone();
        }
        let bones = Arc::new(self.theBones.validateStuff(draw, &draw.m_conditionStates[state], scale, &self.TheGlobalData.m_standardPublicBones));
        self.theBones.states.write().unwrap().entry(key).or_insert(bones).clone()
    }

    /// Drawable::getPristineBonePositions: the bones called boneNamePrefix01, 02 and so on, from `startIndex`, as long as there is one after the other, or with 0 the one that is called like this without a number. Seen from the
    /// thing itself.
    pub fn getPristineBonePositions(
        &self,
        thing: &ThingTemplate,
        condition: &ModelConditionFlags,
        boneNamePrefix: &[u8],
        startIndex: i32,
        maxBones: usize,
    ) -> Vec<Matrix3D> {
        let mut all = Vec::new();
        for (_, _, bones) in self.models(thing, condition) {
            let found = bones.named(boneNamePrefix, startIndex);
            all.extend_from_slice(&found[..found.len().min(maxBones - all.len()).min(MAX_BONES)]);
            if all.len() >= maxBones {
                break;
            }
        }
        all
    }
    /// One of them as it is drawn when its state has just begun: some states begin at the end of their animation, as a mast that stands.
    pub fn getBonePositionAtStart(&self, thing: &ThingTemplate, condition: &ModelConditionFlags, boneName: &[u8]) -> Option<Matrix3D> {
        self.models(thing, condition).find_map(|(draw, state, bones)| {
            if state.m_flags & START_FRAME_LAST == 0 {
                return bones.named(boneName, 0).first().copied();
            }
            let last = ModelConditionInfo { m_flags: state.m_flags | PRISTINE_BONE_POS_IN_FINAL_FRAME, ..state.clone() };
            self.theBones.validateStuff(draw, &last, thing.m_assetScale, &self.TheGlobalData.m_standardPublicBones).named(boneName, 0).first().copied()
        })
    }
    /// Drawable::getBarrelCount
    pub fn getBarrelCount(&self, thing: &ThingTemplate, condition: &ModelConditionFlags, wslot: WeaponSlotType) -> i32 {
        self.models(thing, condition).map(|(_, _, bones)| bones.m_weaponBarrelInfoVec[wslot.0 as usize].len() as i32).find(|&count| count != 0).unwrap_or(0)
    }
    /// Drawable::getProjectileLaunchOffset. None where the thing shows no model. Of several modules the first one that has a muzzle counts, and otherwise the last one.
    pub fn getProjectileLaunchOffset(
        &self,
        thing: &ThingTemplate,
        condition: &ModelConditionFlags,
        wslot: WeaponSlotType,
        specificBarrelToUse: i32,
        tur: Option<WhichTurretType>,
    ) -> Option<MuzzleAndTurret> {
        let mut result = None;
        for (draw, state, bones) in self.models(thing, condition) {
            let mut it = MuzzleAndTurret::default();
            let barrels = &bones.m_weaponBarrelInfoVec[wslot.0 as usize];
            it.launchPos = usize::try_from(specificBarrelToUse).ok().and_then(|barrel| barrels.get(barrel)).or(barrels.first()).copied();
            if let Some(tur) = tur {
                let turret = &state.m_turrets[tur.0 as usize];
                if let Some(launchPos) = &mut it.launchPos {
                    launchPos.Pre_Rotate_Z(turret.m_turretArtAngle);
                    launchPos.Pre_Rotate_Y(-turret.m_turretArtPitch)
                }
                let place = |bone: &AsciiString| bones.m_pristineBones.get(bone).map_or(Vector3::default(), |(mtx, _)| mtx.Get_Translation());
                let offset = self.getAttachToDrawableBoneOffset(thing, condition, draw);
                (it.turretRotPos, it.turretPitchPos) = (place(&turret.m_turretAngleName) + offset, place(&turret.m_turretPitchName) + offset)
            }
            let isWhole = it.launchPos.is_some();
            result = Some(it);
            if isWhole {
                break;
            }
        }
        result
    }
    /// The original asks once and keeps it for all of this kind, in whatever condition the first one was.
    fn getAttachToDrawableBoneOffset(&self, thing: &ThingTemplate, condition: &ModelConditionFlags, draw: &W3DModelDrawModuleData) -> Vector3 {
        if draw.m_attachToDrawableBone.is_empty() {
            return Vector3::default();
        }
        self.getPristineBonePositions(thing, condition, &draw.m_attachToDrawableBone, 0, 1).first().map_or(Vector3::default(), |mtx| mtx.Get_Translation())
    }
    /// All of it, for who compares: module, state, name of the bone, its number and its place, and the muzzles of each slot
    pub fn eachBone(&self, thing: &ThingTemplate, mut each: impl FnMut(usize, usize, &str, i32, &Matrix3D)) {
        for (i, module) in thing.m_drawModuleInfo.iter().enumerate() {
            let Some(draw) = self.moduleDatas.find::<W3DModelDrawModuleData>(module.data) else { continue };
            for state in 0..draw.m_conditionStates.len() {
                let bones = self.bonesOf(module.data, draw, state, thing.m_assetScale);
                bones.m_pristineBones.iter().for_each(|(name, (mtx, index))| each(i, state, &text::shown(name), *index, mtx));
                for (slot, barrels) in bones.m_weaponBarrelInfoVec.iter().enumerate() {
                    barrels.iter().enumerate().for_each(|(at, mtx)| each(i, state, &format!("muzzle {slot}"), at as i32, mtx))
                }
            }
        }
    }
}

impl StateBones {
    fn named(&self, prefix: &[u8], startIndex: i32) -> Arc<[Matrix3D]> {
        if let Some((_, _, found)) = self.named.read().unwrap().iter().find(|(name, start, _)| *start == startIndex && name.as_bytes() == prefix) {
            return found.clone();
        }
        // convert to all-lowercase since that's how we filled in the map
        let name = prefix.to_ascii_lowercase();
        let one = |name: &[u8]| self.m_pristineBones.get(&AsciiString::from(name)).map(|(mtx, _)| *mtx);
        let found: Arc<[Matrix3D]> =
            if startIndex == 0 { one(&name).into_iter().collect() } else { (startIndex..=99).map_while(|i| one(&numbered(&name, i))).collect() };
        self.named.write().unwrap().push((prefix.into(), startIndex, found.clone()));
        found
    }
}

impl Bones {
    pub(crate) fn of(files: &Arc<FileSystem>) -> Self {
        Bones { files: Some(files.clone()), ..Default::default() }
    }
    /// The parts of a model, each with its place in it, and the file with all of it
    pub(crate) fn partsOf(&self, model: &[u8]) -> Option<(Vec<(AsciiString, Matrix3D)>, Vec<u8>)> {
        let files = self.files.as_ref()?;
        let mut models = self.models.lock().unwrap();
        let it = models.pose(files, model, b"", false, 1.0)?;
        let parts = it.parts.into_iter().map(|(name, bone)| (name, it.bones[bone])).collect();
        Some((parts, readModel(files, &[&model.to_ascii_lowercase()[..], b".w3d"].concat())?))
    }
    fn validateStuff(&self, draw: &W3DModelDrawModuleData, info: &ModelConditionInfo, scale: Real, standardPublicBones: &[AsciiString]) -> StateBones {
        let mut bones = StateBones::default();
        let Some(files) = &self.files else { return bones };
        let mut models = self.models.lock().unwrap();
        let Some(model) = models.pose(files, &info.m_modelName, &info.m_animation, info.m_flags & PRISTINE_BONE_POS_IN_FINAL_FRAME != 0, scale) else {
            return bones;
        };

        // some of them won't be present in most models, since these are catch-all global bones
        let mut info = info.clone();
        draw.m_extraPublicBones.iter().for_each(|bone| info.addPublicBone(bone));
        standardPublicBones.iter().chain(&info.m_publicBones).for_each(|name| model.doSingleBoneName(name, &mut bones.m_pristineBones));
        for wslot in 0..WEAPONSLOT_COUNT {
            bones.m_weaponBarrelInfoVec[wslot] = bones.barrels(&info, wslot)
        }
        bones
    }
}
impl StateBones {
    /// validateWeaponBarrelInfo
    fn barrels(&self, info: &ModelConditionInfo, wslot: usize) -> Vec<Matrix3D> {
        let (fxBoneName, recoilBoneName) = (&info.m_weaponFireFXBoneName[wslot], &info.m_weaponRecoilBoneName[wslot]);
        let (mfName, plbName) = (&info.m_weaponMuzzleFlashName[wslot], &info.m_weaponProjectileLaunchBoneName[wslot]);
        let index = |name: &AsciiString, i: i32| if name.is_empty() { 0 } else { self.m_pristineBones.get(&numbered(name, i)).map_or(0, |it| it.1) };
        let mut barrels = Vec::new();
        for i in 1..=99 {
            let launch = if plbName.is_empty() { None } else { self.m_pristineBones.get(&numbered(plbName, i)) };
            if index(recoilBoneName, i) == 0 && index(mfName, i) == 0 && index(fxBoneName, i) == 0 && launch.is_none_or(|it| it.1 == 0) {
                break;
            }
            barrels.push(launch.map_or(Matrix3D::Identity, |it| it.0))
        }
        if barrels.is_empty() {
            // try the unadorned names
            let bone = |name: &AsciiString| if name.is_empty() { None } else { self.m_pristineBones.get(name) };
            let launch = bone(plbName);
            if launch.is_some() || [fxBoneName, recoilBoneName, mfName].iter().any(|name| bone(name).is_some_and(|it| it.1 != 0)) {
                barrels.push(launch.map_or(Matrix3D::Identity, |it| it.0))
            }
        }
        barrels
    }
}

/// A model in its place: each of its bones, and on which one its parts hang
struct Model {
    tree: W3dHTree,
    bones: Vec<Matrix3D>,
    /// Each part that is there, with its bone
    parts: Vec<(AsciiString, usize)>,
}
impl Model {
    fn findSingleBone(&self, name: &[u8]) -> Option<(Matrix3D, i32)> {
        let index = self.tree.Pivot.iter().position(|pivot| equalNoCase(&pivot.Name, name)).filter(|&index| index != 0)?;
        Some((self.bones[index], index as i32))
    }
    /// Get_Sub_Object_By_Name: first by the whole name, then by what stands behind the first point
    fn findSingleSubObj(&self, name: &[u8]) -> Option<(Matrix3D, i32)> {
        let own = |part: &AsciiString| part[part.iter().position(|&c| c == b'.').map_or(0, |at| at + 1)..].to_vec();
        let part = self.parts.iter().find(|(part, _)| equalNoCase(part, name)).or_else(|| self.parts.iter().find(|(part, _)| equalNoCase(&own(part), name)))?;
        Some((self.bones[part.1], part.1 as i32))
    }
    fn doSingleBoneName(&self, name: &[u8], map: &mut BTreeMap<AsciiString, (Matrix3D, i32)>) {
        let name = name.to_ascii_lowercase();
        if name.is_empty() || isNone(&name) {
            return;
        }
        let mut all = |find: &dyn Fn(&[u8]) -> Option<(Matrix3D, i32)>| {
            let numbers = (1..=99).map(|i| numbered(&name, i)).map_while(|name| find(&name).map(|it| (name, it)));
            let found: Vec<_> = find(&name).map(|it| (AsciiString::from(&name[..]), it)).into_iter().chain(numbers).collect();
            let any = !found.is_empty();
            map.extend(found);
            any
        };
        if !all(&|name| self.findSingleBone(name)) {
            all(&|name| self.findSingleSubObj(name));
        }
    }
}

fn readModel(files: &FileSystem, file: &[u8]) -> Option<Vec<u8>> {
    let own = [b"Data/", files.GetRegistryLanguage(), b"/Art/W3D/"].concat();
    [&own[..], b"Art/W3D/"].iter().find_map(|folder| files.readFile(&[folder, file].concat()))
}

/// What the files of models have for it, by their names: all that was read stays.
///
/// What is different: the original puts everything under its name into one list, and of two skeletons, parts or animations with one name the first one counts that anybody has loaded. Two files of a mod, or of the game for a
/// building by day and in snow, can have such, and then it hangs on who has asked first, which threads do in any order. Here a model takes what its own file has, and otherwise what lies in the file of that name.
#[derive(Default)]
struct Models {
    trees: BTreeMap<Vec<u8>, BTreeMap<Vec<u8>, W3dHTree>>,
    others: BTreeMap<Vec<u8>, Others>,
}
#[derive(Default)]
struct Others {
    animations: BTreeMap<Vec<u8>, W3dAnim>,
    /// A model of parts, or None for a part, which has no bones itself
    objects: BTreeMap<Vec<u8>, Option<W3dHLod>>,
}
/// `x.y` belongs to the file `x.w3d`, and so does `x`.
fn fileOf(name: &[u8]) -> Vec<u8> {
    name.split(|&c| c == b'.').next().unwrap_or(name).to_ascii_lowercase()
}
impl Models {
    /// The skeletons in the file, each of which is the first with its name there
    fn readTrees(&mut self, files: &FileSystem, file: &[u8]) {
        if self.trees.contains_key(file) {
            return;
        }
        let bytes = readModel(files, &[file, b".w3d"].concat()).unwrap_or_default();
        let mut trees = BTreeMap::new();
        for tree in Chunks(&bytes).filter(|chunk| chunk.id == W3D_CHUNK_HIERARCHY).filter_map(|chunk| W3dHTree::Load_W3D(&chunk)) {
            trees.entry(tree.Name.to_ascii_lowercase()).or_insert(tree);
        }
        self.trees.insert(file.into(), trees);
    }
    /// That of a model or an animation in this file
    fn tree(&mut self, files: &FileSystem, file: &[u8], name: &[u8]) -> Option<&W3dHTree> {
        let name = name.to_ascii_lowercase();
        self.readTrees(files, file);
        self.readTrees(files, &name);
        self.trees[file].get(&name).or_else(|| self.trees[&name].get(&name))
    }
    /// WW3DAssetManager::Load_3D_Assets: everything else in the file that has no namesake before it
    fn others(&mut self, files: &FileSystem, file: &[u8]) -> &Others {
        if !self.others.contains_key(file) {
            let bytes = readModel(files, &[file, b".w3d"].concat()).unwrap_or_default();
            let mut all = Others::default();
            for chunk in Chunks(&bytes) {
                match chunk.id {
                    W3D_CHUNK_HIERARCHY => {}
                    W3D_CHUNK_ANIMATION | W3D_CHUNK_COMPRESSED_ANIMATION => {
                        // Its bones can lie in another file.
                        let Some(head) = chunk.chunks().next().and_then(|head| head.one::<W3dAnimHeaderStruct>()) else { continue };
                        let bones = self.tree(files, file, &head.HierarchyName).map(|tree| tree.Pivot.len());
                        if let Some(animation) = W3dAnim::Load_W3D(&chunk, &|_| bones) {
                            all.animations.entry(animation.Get_Name().to_ascii_lowercase()).or_insert(animation);
                        }
                    }
                    W3D_CHUNK_HLOD => {
                        if let Some(model) = W3dHLod::Load_W3D(&chunk) {
                            all.objects.entry(model.Name.to_ascii_lowercase()).or_insert(Some(model));
                        }
                    }
                    _ => {
                        // A mesh, a box, an emitter: it has no bones of its own.
                        if let Some(part) = W3dPrototype::Load_W3D(&chunk) {
                            all.objects.entry(part.Get_Name().to_ascii_lowercase()).or_insert(None);
                        }
                    }
                }
            }
            self.others.insert(file.into(), all);
        }
        &self.others[file]
    }

    fn pose(&mut self, files: &FileSystem, name: &[u8], animation: &[u8], isInFinalFrame: bool, scale: Real) -> Option<Model> {
        let (name, file) = (name.to_ascii_lowercase(), fileOf(name));
        let model = self.others(files, &file).objects.get(&name)?.clone()?;
        let tree = self.tree(files, &file, &model.HierarchyTreeName)?.clone();
        // if we have any animations in this state, always choose the first, since the animations vary on a per-client basis.
        let ownFile = animation.iter().position(|&c| c == b'.').map(|at| animation[at + 1..].to_ascii_lowercase());
        let isHere = self.others(files, &file).animations.contains_key(animation);
        let from = if isHere { Some(file.clone()) } else { ownFile };
        let motion = from.and_then(|from| self.others(files, &from).animations.get(animation));
        let bones = Self::update(&tree, motion, isInFinalFrame, scale);
        let mut parts = Vec::new();
        for (part, bone) in model.Lod.into_iter().flat_map(|lod| lod.ModelName.into_iter().zip(lod.BoneIndex)) {
            let key = part.to_ascii_lowercase();
            if self.others(files, &file).objects.contains_key(&key) || self.others(files, &fileOf(&part)).objects.contains_key(&key) {
                parts.push((part, (bone as usize).min(bones.len() - 1)))
            }
        }
        Some(Model { tree, bones, parts })
    }
    /// HTreeClass::Anim_Update, or Base_Update without an animation
    fn update(tree: &W3dHTree, motion: Option<&W3dAnim>, isInFinalFrame: bool, scale: Real) -> Vec<Matrix3D> {
        // A fault of the C++: the asset manager has scaled the bones already, so those of a template with a Scale are scaled twice, and the logic fires from there.
        let ScaleFactor = if (scale - 1.0).abs() > scale_epsilon { scale } else { 1.0 };
        let mut root = Matrix3D::Identity;
        root.Scale(scale);
        let mut bones = vec![root];
        let mut cache = PoseCache::default();
        let frame = motion.filter(|_| isInFinalFrame).map_or(0, |motion| motion.Get_Num_Frames() - 1) as Real;
        for (piv_idx, pivot) in tree.Pivot.iter().enumerate().skip(1) {
            let mut base = pivot.BaseTransform();
            if ScaleFactor != 1.0 {
                base.Set_Translation(&(base.Get_Translation() * ScaleFactor))
            }
            let parent = bones[pivot.Parent.map_or(0, |parent| parent as usize).min(bones.len() - 1)];
            let mut transform = Matrix3D::Multiply(&parent, &base);
            if let Some(motion) = motion.filter(|motion| piv_idx < motion.Get_Num_Pivots()) {
                transform.Translate_Vector3(&(motion.Get_Translation(piv_idx, frame, &mut cache) * ScaleFactor));
                transform.postMul(&Build_Matrix3D(&motion.Get_Orientation(piv_idx, frame, &mut cache)))
            }
            bones.push(transform)
        }
        bones
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use files::{Disk, DiskEntry};
    use formats::chunkio::ChunkSave;

    struct Shelf(Vec<(&'static str, Vec<u8>)>);
    impl Disk for Shelf {
        fn list(&self, path: &str) -> Vec<DiskEntry> {
            let all = self.0.iter().map(|(name, bytes)| DiskEntry { name: name.to_string(), isDirectory: false, size: bytes.len() as u64, time: 0.0 });
            if path.is_empty() { all.collect() } else { Vec::new() }
        }
        fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
            let bytes = &self.0.iter().find(|(name, _)| *name == path).unwrap().1[offset as usize..];
            buffer.copy_from_slice(&bytes[..buffer.len()]);
            buffer.len()
        }
    }
    fn name(text: &str, length: usize) -> Vec<u8> {
        let mut name = text.as_bytes().to_vec();
        name.resize(length, 0);
        name
    }
    /// A box on the second bone, which lies so far out. The skeleton has the same name in both files.
    fn model(own: &str, x: f32) -> Vec<u8> {
        let mut save = ChunkSave::default();
        let ints = |save: &mut ChunkSave, all: &[u32]| all.iter().for_each(|it| save.data.extend(it.to_le_bytes()));
        save.chunk(W3D_CHUNK_HIERARCHY, true, |save| {
            save.chunk(W3D_CHUNK_HIERARCHY_HEADER, false, |save| {
                ints(save, &[0x40001]);
                save.data.extend(name("SKL", 16));
                ints(save, &[2, 0, 0, 0])
            });
            save.chunk(W3D_CHUNK_PIVOTS, false, |save| {
                for (bone, parent, x) in [("ROOT", u32::MAX, 0.0f32), ("ARM", 0, x)] {
                    save.data.extend(name(bone, 16));
                    ints(save, &[parent, x.to_bits(), 0, 0, 0, 0, 0, 0, 0, 0, 1f32.to_bits()])
                }
            })
        });
        save.chunk(W3D_CHUNK_BOX, false, |save| {
            ints(save, &[0x10000, 0]);
            save.data.extend(name(&format!("{own}.BOX"), 32));
            save.data.extend([0; 28])
        });
        save.chunk(W3D_CHUNK_HLOD, true, |save| {
            save.chunk(W3D_CHUNK_HLOD_HEADER, false, |save| {
                ints(save, &[0x10000, 1]);
                save.data.extend([name(own, 16), name("SKL", 16)].concat())
            });
            save.chunk(W3D_CHUNK_HLOD_LOD_ARRAY, true, |save| {
                save.chunk(W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER, false, |save| ints(save, &[1, 0]));
                save.chunk(W3D_CHUNK_HLOD_SUB_OBJECT, false, |save| {
                    ints(save, &[1]);
                    save.data.extend(name(&format!("{own}.BOX"), 32))
                })
            })
        });
        save.data
    }

    #[test]
    fn where_the_bones_are_does_not_hang_on_who_asks_first() {
        let out = |order: [&str; 2]| {
            let mut files = FileSystem::default();
            files.mount(b"Art\\W3D", Arc::new(Shelf(vec![("day.w3d", model("DAY", 3.0)), ("snow.w3d", model("SNOW", 5.0))])));
            let bones = Bones::of(&Arc::new(files));
            let mut all = order.map(|model| (model.to_string(), bones.partsOf(model.as_bytes()).unwrap().0[0].1.Get_Translation().X));
            all.sort_by(|a, b| a.0.cmp(&b.0));
            all
        };
        let both = [("day".to_string(), 3.0), ("snow".to_string(), 5.0)];
        assert_eq!((out(["day", "snow"]), out(["snow", "day"])), (both.clone(), both))
    }
}
