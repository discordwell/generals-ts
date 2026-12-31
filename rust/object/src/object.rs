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
use bitflags::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, ICoord3D};
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use math::vector3::Vector3;
use std::sync::Arc;
use text::AsciiString;
use world::{BehaviorModule, Idx, W};
use xfer::State;

fields! {
    #[derive(Clone)]
    pub struct GeometryInfo, version 1 {
        m_type: GeometryType, save;
        m_isSmall: bool, save;
        m_height: Real, save;
        m_majorRadius: Real, save;
        m_minorRadius: Real, save;
        m_boundingCircleRadius: Real, save;
        m_boundingSphereRadius: Real, save;
    }
}
// What the shape will say itself, once `rules` has it whole.
impl GeometryInfo {
    pub fn getBoundingCircleRadius(&self) -> Real {
        self.m_boundingCircleRadius
    }
    pub fn getBoundingSphereRadius(&self) -> Real {
        self.m_boundingSphereRadius
    }
    pub fn getMaxHeightAbovePosition(&self) -> Real {
        self.m_height
    }
    pub fn getZDeltaToCenterPosition(&self) -> Real {
        self.m_height * 0.5
    }
    pub fn calcPitches(&self, _: &Coord3D, _: &GeometryInfo, _: &Coord3D) -> (Real, Real) {
        (0.0, 0.0)
    }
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

/// All modules of an object, in the order of the C++'s m_behaviors. They stay the same as long as it lives, so a copy of its row shares them.
#[derive(Clone, Default, Debug)]
pub struct Behaviors(Option<Arc<Vec<Idx<BehaviorModule>>>>);
impl Behaviors {
    pub fn push(&mut self, module: Idx<BehaviorModule>) {
        Arc::make_mut(self.0.get_or_insert_default()).push(module)
    }
}
impl std::ops::Deref for Behaviors {
    type Target = [Idx<BehaviorModule>];
    #[inline]
    fn deref(&self) -> &Self::Target {
        self.0.as_deref().map_or(&[], |all| all)
    }
}
impl State for Behaviors {
    fn put(&self, to: &mut Vec<u8>) {
        self.to_vec().put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut all = Vec::new();
        all.take(from)?;
        self.0 = (!all.is_empty()).then(|| Arc::new(all));
        Ok(())
    }
}

fields! {
    /// The most basic thing of the game: whoever has turns. What others ask in their turns stands here, all else in its `ObjectMore`. `thing` has its `xfer`.
    #[derive(Clone)]
    pub struct Object : Thing, state {
        m_producerID: ObjectID, state;
        /// Who is building it
        m_builderID: ObjectID, state;
        m_status: ObjectStatusMaskType, state;
        /// Set by scripts: ObjectScriptStatusBit
        m_scriptStatus: u8, state;
        /// ObjectPrivateStatusBits
        m_privateStatus: u8, state;
        m_geometryInfo: GeometryInfo, state;
        m_visionRange: Real, state;
        /// Looks away the shroud, and is the same as the vision range if nobody says something else
        m_shroudClearingRange: Real, state;
        /// Makes it dark for others
        m_shroudRange: Real, state;
        m_disabledMask: DisabledMaskType, state;
        m_disabledTillFrame: [u32; DISABLED_COUNT], state;
        /// Until when it has a special model condition
        m_smcUntil: u32, state;
        m_behaviors: Behaviors, state;
        m_contain: Option<Idx<OpenContain>>, state;
        m_body: Option<Idx<BodyModule>>, state;
        m_stealth: Option<Idx<StealthUpdate>>, state;
        m_ai: Option<Idx<AIUpdateInterface>>, state;
        m_physics: Option<Idx<PhysicsBehavior>>, state;
        m_experienceTracker: ExperienceTracker, state;
        /// object that contains us
        m_containedBy: Option<Obj>, state;
        m_containedByFrame: u32, state;
        /// How far it is built, or CONSTRUCTION_COMPLETE
        m_constructionPercent: Real = CONSTRUCTION_COMPLETE, state;
        m_objectUpgradesCompleted: UpgradeMaskType, state;
        m_team: Option<Idx<Team>>, state;
        m_indicatorColor: i32, state;
        m_weaponSet: WeaponSet, state;
        m_curWeaponSetFlags: WeaponSetFlags, state;
        m_weaponBonusCondition: u32, state;
        /// WeaponSetConditionType of each slot, to only write what has changed
        m_lastWeaponCondition: [WeaponSetConditionType; WEAPONSLOT_COUNT], state;
        /// The special powers that it has
        m_specialPowerBits: SpecialPowerMaskType, state;
        /// Who heals it now, and until when nobody else may
        m_soleHealingBenefactorID: ObjectID, state;
        m_soleHealingBenefactorExpirationFrame: u32, state;
        /// Layer object is pathing on.
        m_layer: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND, state;
        /// Layer of current path goal.
        m_destinationLayer: PathfindLayerEnum, state;
        m_formationID: FormationID, state;
        m_safeOcclusionFrame: u32, state;
        m_isSelectable: bool, state;
        /// All modules are made.
        m_modulesReady: bool, state;
        m_singleUseCommandUsed: bool, state;
        m_isReceivingDifficultyBonus: bool, state;
        /// What is seen of it. The logic writes it, and asks for it too.
        m_modelCondition: ModelConditionFlags, state;
        m_more: Option<Idx<ObjectMore>>, state;
    }
}
class!(Object = classes::OBJECT, shared);

pub const DISABLED_COUNT: usize = DisabledType::DISABLED_COUNT.0 as usize;
pub const CONSTRUCTION_COMPLETE: Real = -1.0;
pub const MAX_TRIGGER_AREA_INFOS: usize = Object_MAX_TRIGGER_AREA_INFOS as usize;

fields! {
    /// What the partition manager has done for somebody, so that it can be undone
    #[derive(Clone, Copy)]
    pub struct SightingInfo, version 1 {
        m_where: Coord3D, save;
        m_howFar: Real, save;
        /// ask not for whom the sighting is; it sights for thee
        m_forWhom: u16, save;
        /// An amount. of threat or value, or a frame
        m_data: u32, save;
    }
}
fields! {
    /// An area of the map's scripts in which it was, and whether it has just gone in or out
    #[derive(Clone, Copy)]
    pub struct TTriggerInfo, state {
        pTrigger: PolygonTriggerRef, state;
        entered: i8, state;
        exited: i8, state;
        isInside: i8, state;
    }
}
xfer::saved_fields! { TTriggerInfo { pTrigger entered exited isInside } }
fields! {
    /// What of an object only deeds and itself ask for: `w[more]`, with `more` from `w[object].m_more`. So the row that is copied when it moves stays small.
    #[derive(Clone)]
    pub struct ObjectMore, state {
        /// The name that a map gives it, for scripts
        m_name: AsciiString, state;
        /// The team it came with
        m_originalTeamName: AsciiString, state;
        m_commandSetStringOverride: AsciiString, state;
        /// The number of what is seen of it: the picture's
        m_drawableID: DrawableID, state;
        m_partitionLastLook: SightingInfo, state;
        m_partitionRevealAllLastLook: SightingInfo, state;
        m_partitionLastShroud: SightingInfo, state;
        m_partitionLastThreat: SightingInfo, state;
        m_partitionLastValue: SightingInfo, state;
        /// How often each player spies on it, and who does
        m_visionSpiedBy: [i32; MAX_PLAYER_COUNT as usize], state;
        m_visionSpiedMask: u16, state;
        m_healthBoxOffset: Coord3D, state;
        m_numTriggerAreasActive: i8, state;
        m_triggerInfo: [TTriggerInfo; MAX_TRIGGER_AREA_INFOS], state;
        m_enteredOrExitedFrame: u32, state;
        /// The cell in which it was when the areas were asked last
        m_iPos: ICoord3D, state;
        m_formationOffset: Coord2D, state;

        // Its helpers: modules that every object has, or every one that can shoot. They stand before those of the INI file in m_behaviors.
        m_smcHelper: Option<Idx<BehaviorModule>>, state;
        m_statusDamageHelper: Option<Idx<BehaviorModule>>, state;
        m_subdualDamageHelper: Option<Idx<BehaviorModule>>, state;
        m_repulsorHelper: Option<Idx<BehaviorModule>>, state;
        m_defectionHelper: Option<Idx<BehaviorModule>>, state;
        m_wsHelper: Option<Idx<BehaviorModule>>, state;
        m_firingTracker: Option<Idx<BehaviorModule>>, state;
        m_tempWeaponBonusHelper: Option<Idx<BehaviorModule>>, state;
    }
}
class!(ObjectMore = classes::OBJECT_MORE, private);
pub type Obj = Idx<Object>;
impl world::Pointed for Object {
    const POINTED: xfer::Pointed = xfer::Pointed::Object;
}
impl world::Pointed for Team {
    const POINTED: xfer::Pointed = xfer::Pointed::Team;
}

const EFFECTIVELY_DEAD: u8 = 1;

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

    /// findModule: the first one of this class, by the class itself
    pub fn findModule<T: world::Class + world::Is<BehaviorModule>>(w: &W, this: Obj) -> Option<Idx<T>> {
        w[this].m_behaviors.iter().find_map(|module| module.down())
    }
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
