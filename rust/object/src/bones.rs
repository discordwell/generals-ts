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

//! Translated to Rust and changed: of Object.cpp and Drawable.cpp where the bones of a thing are: doors, windows, muzzles, docks. They are asked of the rules (`rust/rules/src/bones.rs`): of the model that stands for the
//! thing's condition, and never of its picture.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use math::vector3::Vector3;

fn place(mtx: &Matrix3D) -> Coord3D {
    let at = mtx.Get_Translation();
    Coord3D { x: at.X, y: at.Y, z: at.Z }
}

/// Where a bone is in the world. If the model does not have it, it is where the thing itself is.
#[derive(Clone, Copy)]
pub struct LogicalBone {
    pub found: bool,
    pub pos: Coord3D,
    pub mtx: Matrix3D,
}

impl Object {
    /// Drawable::getPristineBonePositions: the bones called boneNamePrefix01, 02 and so on from `startIndex`, or with 0 the one of this name without a number, seen from the thing: as if it stood at 0, 0, 0 and looked along X.
    pub fn getPristineBonePositions(w: &W, this: Obj, boneNamePrefix: &[u8], startIndex: i32, maxBones: usize) -> Vec<Matrix3D> {
        // While its modules are made it has no drawable, and so no bones.
        if !w[this].m_modulesReady {
            return Vec::new();
        }
        rules(w).getPristineBonePositions(Self::getTemplate(w, this), &w[this].m_modelCondition, boneNamePrefix, startIndex, maxBones)
    }
    /// The same bone by its whole name, as a place
    pub fn getPristineBonePosition(w: &W, this: Obj, boneName: &[u8]) -> Option<Coord3D> {
        Self::getPristineBonePositions(w, this, boneName, 0, 1).first().map(place)
    }
    pub fn getSingleLogicalBonePosition(w: &W, this: Obj, boneName: &[u8]) -> LogicalBone {
        Self::inWorld(w, this, Self::getPristineBonePositions(w, this, boneName, 0, 1).first())
    }
    /// Where it is drawn when the thing has just come into its condition. For what is only seen.
    pub fn getSingleBonePositionAtStart(w: &W, this: Obj, boneName: &[u8]) -> LogicalBone {
        Self::inWorld(w, this, rules(w).getBonePositionAtStart(Self::getTemplate(w, this), &w[this].m_modelCondition, boneName).as_ref())
    }
    fn inWorld(w: &W, this: Obj, bone: Option<&Matrix3D>) -> LogicalBone {
        let own = *w[this].getTransformMatrix();
        match bone {
            Some(bone) => {
                let (mtx, at) = (Matrix3D::Multiply(&own, bone), Matrix3D::Transform_Vector(&own, &bone.Get_Translation()));
                LogicalBone { found: true, pos: Coord3D { x: at.X, y: at.Y, z: at.Z }, mtx }
            }
            None => LogicalBone { found: false, pos: *w[this].getPosition(), mtx: own },
        }
    }
    /// All bones prefix01, prefix02 and so on. `convertToWorld`, or seen from the thing.
    pub fn getMultiLogicalBonePosition(w: &W, this: Obj, boneNamePrefix: &[u8], maxBones: usize, convertToWorld: bool) -> Vec<Matrix3D> {
        let mut bones = Self::getPristineBonePositions(w, this, boneNamePrefix, 1, maxBones);
        if convertToWorld {
            let own = w[this].getTransformMatrix();
            bones.iter_mut().for_each(|bone| *bone = Matrix3D::Multiply(own, bone))
        }
        bones
    }
    /// A bone that turns with the turret: with the turn that the logic has of it. None where there is none, or no turret. Only its owner knows how a turret stands, so a deed asks for it.
    pub fn getSingleLogicalBonePositionOnTurret(w: &Now, this: Obj, whichTurret: WhichTurretType, boneName: &[u8]) -> Option<Matrix3D> {
        let ai = w[this].m_ai?;
        // We need to find the TurretBone's pristine position, and the required bone's pristine position
        let (thing, condition) = (Self::getTemplate(w, this), &w[this].m_modelCondition);
        let turret = rules(w)
            .getProjectileLaunchOffset(thing, condition, WeaponSlotType::PRIMARY_WEAPON, 1, Some(whichTurret))
            .map_or(Vector3::default(), |it| it.turretRotPos);
        let bonePosition = Self::getPristineBonePosition(w, this, boneName)?;
        // Then we mojo the Logic position of the required bone like Missile firing does.  Using the logic twist of the turret
        let turretRotation = w[ai].m_turretAI.get(whichTurret.0 as usize).copied().flatten().map_or(0.0, |turret| w[turret].m_angle);

        let mut boneOffset = Matrix3D::Identity; // This will be from the turret to the requested bone
        boneOffset.Translate(bonePosition.x, bonePosition.y, bonePosition.z);
        let mut turnAdjustment = Matrix3D::Identity; // this is the turret twist to be applied to the final answer
        turnAdjustment.Translate(turret.X, turret.Y, turret.Z);
        turnAdjustment.In_Place_Pre_Rotate_Z(turretRotation);
        turnAdjustment.Translate(-turret.X, -turret.Y, -turret.Z);
        Some(Matrix3D::Multiply(w[this].getTransformMatrix(), &Matrix3D::Multiply(&turnAdjustment, &boneOffset)))
    }
}

/// Drawable::getBarrelCount: how many muzzles the weapon has in the model
pub fn Drawable_getBarrelCount(w: &W, this: Obj, wslot: WeaponSlotType) -> i32 {
    rules(w).getBarrelCount(Object::getTemplate(w, this), &w[this].m_modelCondition, wslot)
}
/// Drawable::getProjectileLaunchOffset. None where no model is seen for its condition, or none with a muzzle for this weapon.
pub fn Drawable_getProjectileLaunchOffset(
    w: &W,
    this: Obj,
    wslot: WeaponSlotType,
    specificBarrelToUse: i32,
    tur: Option<WhichTurretType>,
) -> Option<LaunchOffset> {
    let it = rules(w).getProjectileLaunchOffset(Object::getTemplate(w, this), &w[this].m_modelCondition, wslot, specificBarrelToUse, tur)?;
    let at = |v: Vector3| Coord3D { x: v.X, y: v.Y, z: v.Z };
    Some(LaunchOffset { launchPos: it.launchPos?, turretRotPos: at(it.turretRotPos), turretPitchPos: at(it.turretPitchPos) })
}
