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

//! Translated to Rust and changed: Thing.h and Object.h, Geometry.h, Team.h, as far as they are asked for yet: who it is, where it stands, and what of it others look at. What an object does stands in the crates of the areas.

use crate::*;
use bitflags::{DisabledMaskType, KindOfMaskType, ModelConditionFlags, ObjectStatusMaskType, WeaponSetFlags};
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use math::vector3::Vector3;
use world::{BehaviorModule, Idx, W};

fields! {
    #[derive(Clone)]
    pub struct GeometryInfo, state {
        m_height: Real, state;
        m_majorRadius: Real, state;
        m_minorRadius: Real, state;
        m_boundingCircleRadius: Real, state;
        m_boundingSphereRadius: Real, state;
    }
}
impl GeometryInfo {
    pub fn getCenterPosition(&self, pos: &Coord3D) -> Coord3D {
        Coord3D { x: pos.x, y: pos.y, z: pos.z + self.m_height * 0.5 }
    }
}

const VALID_DIRVECTOR: i32 = 1;
fields! {
    /// The base class of Object and Drawable: its template and where it is.
    #[derive(Clone)]
    pub struct Thing, state {
        m_template: ThingTemplateRef, state;
        m_transform: Matrix3D = identity(), state;
        m_cachedPos: Coord3D, state;
        m_cachedAngle: Real, state;
        m_cachedDirVector: Coord3D, state;
        m_cacheFlags: i32, state;
    }
}
pub fn identity() -> Matrix3D {
    let mut m = Matrix3D::default();
    m.Make_Identity();
    m
}
impl Thing {
    pub fn getPosition(&self) -> &Coord3D {
        &self.m_cachedPos
    }
    pub fn getOrientation(&self) -> Real {
        self.m_cachedAngle
    }
    pub fn getTransformMatrix(&self) -> &Matrix3D {
        &self.m_transform
    }
    /// The original keeps it until the thing turns. It is the same number whether it is kept or worked out, so only its owner keeps it.
    pub fn getUnitDirectionVector2D(&self) -> Coord3D {
        if self.m_cacheFlags & VALID_DIRVECTOR != 0 {
            return self.m_cachedDirVector;
        }
        Coord3D { x: Cos(self.m_cachedAngle), y: Sin(self.m_cachedAngle), z: 0.0 }
    }
    /// Of setTransformMatrix what the thing knows of itself. `Object::setTransformMatrix` does the rest.
    pub fn keepTransform(&mut self, mx: &Matrix3D) {
        let hasTurned = mx[0][0] != self.m_transform[0][0] || mx[1][0] != self.m_transform[1][0];
        self.m_transform = *mx;
        let at = mx.Get_Translation();
        self.m_cachedPos = Coord3D { x: at.X, y: at.Y, z: at.Z };
        if hasTurned {
            self.m_cachedAngle = mx.Get_Z_Rotation();
            self.m_cacheFlags = 0
        }
        self.m_cachedDirVector = self.getUnitDirectionVector2D();
        self.m_cacheFlags = VALID_DIRVECTOR
    }
}
pub fn vector(c: &Coord3D) -> Vector3 {
    Vector3 { X: c.x, Y: c.y, Z: c.z }
}

fields! {
    /// The most basic thing of the game: whoever has turns. Its own `xfer` comes with the piece that makes it whole.
    #[derive(Clone)]
    pub struct Object : Thing, state {
        m_producerID: ObjectID, state;
        m_status: ObjectStatusMaskType, state;
        m_geometryInfo: GeometryInfo, state;
        m_disabledMask: DisabledMaskType, state;
        m_disabledTillFrame: [u32; 13], state;
        /// All modules, in the order of the INI file
        m_behaviors: Vec<Idx<BehaviorModule>>, state;
        m_contain: Option<Idx<OpenContain>>, state;
        m_body: Option<Idx<BodyModule>>, state;
        m_ai: Option<Idx<AIUpdateInterface>>, state;
        m_physics: Option<Idx<PhysicsBehavior>>, state;
        m_experienceTracker: ExperienceTracker, state;
        /// object that contains us
        m_containedBy: Option<Obj>, state;
        m_containedByFrame: u32, state;
        m_team: Option<Idx<Team>>, state;
        m_weaponSet: WeaponSet, state;
        m_curWeaponSetFlags: WeaponSetFlags, state;
        m_weaponBonusCondition: u32, state;
        /// WeaponSetConditionType of each slot, to only write what has changed
        m_lastWeaponCondition: [WeaponSetConditionType; WEAPONSLOT_COUNT], state;
        m_layer: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND, state;
        m_safeOcclusionFrame: u32, state;
        m_privateStatus: i32, state;
        /// What is seen of it. The logic writes it, and asks for it too.
        m_modelCondition: ModelConditionFlags, state;
    }
}
pub type Obj = Idx<Object>;
impl world::Pointed for Object {
    const POINTED: xfer::Pointed = xfer::Pointed::Object;
}
impl world::Pointed for Team {
    const POINTED: xfer::Pointed = xfer::Pointed::Team;
}

const EFFECTIVELY_DEAD: i32 = 1;

impl Object {
    pub fn testStatus(&self, bit: ObjectStatusTypes) -> bool {
        self.m_status.test(bit)
    }
    pub fn setStatus(&mut self, bit: ObjectStatusTypes, set: bool) {
        self.m_status.set(bit, set)
    }
    pub fn isDisabledByType(&self, kind: DisabledType) -> bool {
        self.m_disabledMask.test(kind)
    }
    pub fn isDestroyed(&self) -> bool {
        self.testStatus(ObjectStatusTypes::OBJECT_STATUS_DESTROYED)
    }
    pub fn isEffectivelyDead(&self) -> bool {
        self.m_privateStatus & EFFECTIVELY_DEAD != 0
    }
    pub fn setEffectivelyDead(&mut self, dead: bool) {
        if dead { self.m_privateStatus |= EFFECTIVELY_DEAD } else { self.m_privateStatus &= !EFFECTIVELY_DEAD }
    }
    pub fn getCurrentWeapon(&self) -> Option<Idx<Weapon>> {
        self.m_weaponSet.getCurWeapon()
    }
    pub fn getGeometryInfo(&self) -> &GeometryInfo {
        &self.m_geometryInfo
    }

    // ---- questions that need more than the row

    /// Its body, if it is one that can be hurt.
    pub fn getActiveBody(w: &W, this: Obj) -> Option<Idx<ActiveBody>> {
        w[this].m_body.and_then(|body| w.down(body))
    }
    pub fn getTemplate<'a>(w: &W<'a>, this: Obj) -> &'a ThingTemplate {
        &rules(w).TheThingFactory[w[this].m_template]
    }
    pub fn isKindOf(w: &W, this: Obj, kind: KindOfType) -> bool {
        Self::getTemplate(w, this).m_kindof.test(kind)
    }
    pub fn isAnyKindOf(w: &W, this: Obj, kinds: KindOfMaskType) -> bool {
        Self::getTemplate(w, this).m_kindof.testForAny(kinds)
    }
    pub fn getRelationship(w: &W, this: Obj, that: Obj) -> Relationship {
        match (w[this].m_team, w[that].m_team) {
            (Some(mine), Some(his)) => w.the::<PlayerList>().getRelationship(w[mine].m_player, w[his].m_player),
            _ => Relationship::NEUTRAL,
        }
    }
    /// The answer of the ground is a question to a crate above: see calls.rs.
    pub fn getHeightAboveTerrain(w: &W, this: Obj) -> Real {
        let pos = w[this].getPosition();
        pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[this].m_layer)
    }
    pub fn isAboveTerrain(w: &W, this: Obj) -> bool {
        Self::getHeightAboveTerrain(w, this) > 0.0
    }
    /// If it's high enough that it will take more than 3 frames to return to the ground, then it's significantly airborne.  jba
    pub fn isSignificantlyAboveTerrain(w: &W, this: Obj) -> bool {
        Self::getHeightAboveTerrain(w, this) > -(3.0 * 3.0) * rules(w).m_gravity
    }
}

fields! {
    #[derive(Clone)]
    pub struct Team, state {
        m_id: u32, state;
        m_player: u8, state;
        m_teamTargetObject: ObjectID, state;
    }
}

/// ThePlayerList, as far as it is asked for yet.
#[derive(Default)]
pub struct PlayerList {
    /// For each pair what the first thinks of the second
    pub relationships: Vec<Vec<Relationship>>,
    /// Each object that a player has lost, and that he has destroyed
    pub lost: Vec<u32>,
    pub destroyed: Vec<u32>,
}
impl PlayerList {
    pub fn getRelationship(&self, this: u8, that: u8) -> Relationship {
        self.relationships[this as usize][that as usize]
    }
}
impl world::One for PlayerList {
    const NUMBER: usize = ones::PLAYERS;
}
impl xfer::State for PlayerList {
    fn put(&self, to: &mut Vec<u8>) {
        self.lost.put(to);
        self.destroyed.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.lost.take(from)?;
        self.destroyed.take(from)
    }
}
