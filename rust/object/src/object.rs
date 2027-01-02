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
use math::basetype::{Coord2D, Coord3D, ICoord3D, RTS};
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin, normalizeAngle};
use math::vector3::Vector3;
use std::sync::Arc;
use text::AsciiString;
use world::{BehaviorModule, Idx, Now, W};
use xfer::State;

const VALID_DIRVECTOR: i32 = 1;
/// m_cachedAngle is that of m_transform, and not the one that somebody has set.
const ANGLE_OF_TRANSFORM: i32 = 2;
/// m_cachedAltitudeAboveTerrain counts.
const VALID_ALTITUDE_TERRAIN: i32 = 4;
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
        /// How high it stands, as it was worked out when it came here
        m_cachedAltitudeAboveTerrain: Real, state;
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
    pub fn getUnitDirectionVector3D(&self) -> Coord3D {
        let mut vdir = self.m_transform.Get_X_Vector();
        vdir.Normalize();
        Coord3D { x: vdir.X, y: vdir.Y, z: vdir.Z }
    }
    /// Of setTransformMatrix what the thing knows of itself. `Object::setTransformMatrix` does the rest.
    pub fn keepTransform(&mut self, mx: &Matrix3D) {
        // A 0 has a sign, which counts for the angle.
        let isSame = mx[0][0] == self.m_transform[0][0] && mx[1][0] == self.m_transform[1][0] && mx[1][0] != 0.0;
        self.m_transform = *mx;
        let at = mx.Get_Translation();
        self.m_cachedPos = Coord3D { x: at.X, y: at.Y, z: at.Z };
        if !isSame || self.m_cacheFlags & ANGLE_OF_TRANSFORM == 0 {
            self.m_cachedAngle = mx.Get_Z_Rotation();
            self.m_cacheFlags = 0
        }
        self.m_cachedDirVector = self.getUnitDirectionVector2D();
        self.m_cacheFlags = VALID_DIRVECTOR | ANGLE_OF_TRANSFORM
    }
    /// It stands elsewhere, and looks as before.
    pub fn keepPosition(&mut self, pos: &Coord3D) {
        self.m_transform.Set_Translation(&vector(pos));
        self.m_cachedPos = *pos;
        self.m_cacheFlags &= !VALID_ALTITUDE_TERRAIN
    }
    /// The same of setOrientation. `aligned`: the matrix of one that lies on the slope of the ground.
    pub fn keepOrientation(&mut self, angle: Real, aligned: Option<&Matrix3D>) {
        let at = self.m_transform.Get_Translation();
        let pos = Coord3D { x: at.X, y: at.Y, z: at.Z };
        self.m_transform = aligned.copied().unwrap_or_else(|| {
            let z = Coord3D { x: 0.0, y: 0.0, z: 1.0 };
            let u = Coord3D { x: Cos(angle), y: Sin(angle), z: 0.0 };
            let y = Coord3D::crossProduct(&z, &u);
            let x = Coord3D::crossProduct(&y, &z);
            Matrix3D::new(x.x, y.x, z.x, pos.x, x.y, y.y, z.y, pos.y, x.z, y.z, z.z, pos.z)
        });
        self.m_cachedAngle = normalizeAngle(angle);
        self.m_cachedPos = pos;
        // but don't clear the altitude flags.
        let altitude = self.m_cacheFlags & VALID_ALTITUDE_TERRAIN;
        self.m_cacheFlags = 0;
        self.m_cachedDirVector = self.getUnitDirectionVector2D();
        self.m_cacheFlags = VALID_DIRVECTOR | altitude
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
        m_forWhom: Players, save;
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
        m_visionSpiedBy: PerPlayer, state;
        m_visionSpiedMask: Players, state;
        m_healthBoxOffset: Coord3D, state;
        m_numTriggerAreasActive: i8, state;
        m_triggerInfo: [TTriggerInfo; MAX_TRIGGER_AREA_INFOS], state;
        m_enteredOrExitedFrame: u32, state;
        /// The cell in which it was when the areas were asked last
        m_iPos: ICoord3D, state;
        m_formationOffset: Coord2D, state;
        /// PhysicsBehavior::m_bounceSound: of debris, when it hits the ground
        m_bounceSound: AsciiString, state;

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

// ObjectPrivateStatusBits
const EFFECTIVELY_DEAD: u8 = 1;
const UNDETECTED_DEFECTOR: u8 = 2;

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
    pub fn isDisabled(&self) -> bool {
        self.m_disabledMask.any()
    }
    pub fn isDestroyed(&self) -> bool {
        self.testStatus(ObjectStatusTypes::OBJECT_STATUS_DESTROYED)
    }
    pub fn isEffectivelyDead(&self) -> bool {
        self.m_privateStatus & EFFECTIVELY_DEAD != 0
    }
    pub fn isOffMap(&self) -> bool {
        self.m_privateStatus & Object_ObjectPrivateStatusBits::OFF_MAP.0 as u8 != 0
    }
    /// Only the bit: `Object::setEffectivelyDead(w, ..)` tells whoever counts.
    pub fn noteEffectivelyDead(&mut self, dead: bool) {
        if dead { self.m_privateStatus |= EFFECTIVELY_DEAD } else { self.m_privateStatus &= !EFFECTIVELY_DEAD }
    }
    /// He has just changed sides, or got out of a wreck: nobody attacks him, until he does something himself.
    pub fn isUndetectedDefector(&self) -> bool {
        self.m_privateStatus & UNDETECTED_DEFECTOR != 0
    }
    pub fn setUndetectedDefector(&mut self, status: bool) {
        if status { self.m_privateStatus |= UNDETECTED_DEFECTOR } else { self.m_privateStatus &= !UNDETECTED_DEFECTOR }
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
    /// KINDOFMASK_FS: what a side builds itself
    pub fn isFactionStructure(w: &W, this: Obj) -> bool {
        use KindOfType as K;
        let kinds: &[KindOfType] = if RTS::GENERALS() {
            &[K::KINDOF_FS_POWER, K::KINDOF_FS_FACTORY, K::KINDOF_FS_BASE_DEFENSE, K::KINDOF_FS_TECHNOLOGY]
        } else {
            &[
                K::KINDOF_FS_FACTORY,
                K::KINDOF_FS_BASE_DEFENSE,
                K::KINDOF_FS_TECHNOLOGY,
                K::KINDOF_FS_SUPPLY_DROPZONE,
                K::KINDOF_FS_SUPERWEAPON,
                K::KINDOF_FS_BLACK_MARKET,
                K::KINDOF_FS_SUPPLY_CENTER,
                K::KINDOF_FS_STRATEGY_CENTER,
                K::KINDOF_FS_FAKE,
                K::KINDOF_FS_INTERNET_CENTER,
                K::KINDOF_FS_ADVANCED_TECH,
                K::KINDOF_FS_BARRACKS,
                K::KINDOF_FS_WARFACTORY,
                K::KINDOF_FS_AIRFIELD,
            ]
        };
        Self::isAnyKindOf(w, this, KindOfMaskType::of(kinds.iter().copied()))
    }
    /// Does it go over the other one, if it drives on? `testType`: over things, over people, or both.
    pub fn canCrushOrSquish(w: &W, this: Obj, other: Obj, testType: CrushSquishTestType) -> bool {
        // Unmanned vehicles cannot crush troops. This was happening when Jarmen Kell sniped
        // the vehicle and booted the guys out while still moving, as the vehicle is now on a different team.
        let crusherLevel = Self::getTemplate(w, this).m_crusherLevel;
        // order matters: we want to know if I consider it to be an ally, not vice versa. Friends don't let friends crush friends.
        if crusherLevel == 0 || w[this].isDisabledByType(DisabledType::DISABLED_UNMANNED) || Self::getRelationship(w, this, other) == Relationship::ALLIES {
            return false;
        }
        let isSquishable = || w[other].m_behaviors.iter().any(|module| module.class() == classes::SQUISH_COLLIDE);
        testType != CrushSquishTestType::TEST_CRUSH_ONLY && isSquishable()
            || testType != CrushSquishTestType::TEST_SQUISH_ONLY && crusherLevel > Self::getTemplate(w, other).m_crushableLevel
    }
    pub fn isSelectable(w: &W, this: Obj) -> bool {
        Self::isKindOf(w, this, KindOfType::KINDOF_ALWAYS_SELECTABLE)
            || !(RTS::GENERALS() && Self::isKindOf(w, this, KindOfType::KINDOF_DRONE))
                && w[this].m_isSelectable
                && !w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE)
                && !w[this].isEffectivelyDead()
    }
    pub fn isMassSelectable(w: &W, this: Obj) -> bool {
        Self::isSelectable(w, this) && !Self::isKindOf(w, this, KindOfType::KINDOF_STRUCTURE)
    }
    pub fn isMobile(w: &W, this: Obj) -> bool {
        !Self::isKindOf(w, this, KindOfType::KINDOF_IMMOBILE) && !w[this].m_disabledMask.any()
    }
    // ---- in which areas of the map's scripts it is

    /// Since the scripts have looked last: in this frame or in the one before, in which things moved after they had looked.
    pub fn didEnterOrExit(w: &Now, this: Obj) -> bool {
        let when = w[this].m_more.map_or(0, |more| w[more].m_enteredOrExitedFrame);
        !Self::isKindOf(w, this, KindOfType::KINDOF_INERT) && when + ScriptTurns::of(w).longest() >= w.getFrame() && when <= w.getFrame()
    }
    fn hasArea(w: &Now, this: Obj, pTrigger: PolygonTriggerRef, is: impl Fn(&TTriggerInfo) -> bool) -> bool {
        let Some(more) = w[this].m_more.map(|more| &w[more]) else { return false };
        more.m_triggerInfo[..more.m_numTriggerAreasActive as usize].iter().any(|info| info.pTrigger == pTrigger && is(info))
    }
    pub fn didEnter(w: &Now, this: Obj, pTrigger: PolygonTriggerRef) -> bool {
        Self::didEnterOrExit(w, this) && Self::hasArea(w, this, pTrigger, |info| info.entered != 0)
    }
    pub fn didExit(w: &Now, this: Obj, pTrigger: PolygonTriggerRef) -> bool {
        Self::didEnterOrExit(w, this) && Self::hasArea(w, this, pTrigger, |info| info.exited != 0)
    }
    pub fn isInside(w: &Now, this: Obj, pTrigger: PolygonTriggerRef) -> bool {
        Self::hasArea(w, this, pTrigger, |info| info.isInside != 0)
    }
    /// The answer of the ground is a question to a crate above: see calls.rs.
    pub fn getHeightAboveTerrain(w: &W, this: Obj) -> Real {
        if w[this].m_cacheFlags & VALID_ALTITUDE_TERRAIN != 0 {
            return w[this].m_cachedAltitudeAboveTerrain;
        }
        let pos = w[this].getPosition();
        pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[this].m_layer)
    }
    /// At the end of each step of its physics and of its locomotor. A fault of the original, which works out the altitude once for each place: who comes off a bridge stands above the ground as high as he
    /// stood above the bridge, until he has moved, and so does a tank below which the ground is made flat for a building.
    pub fn keepAltitude(w: &mut W) {
        let me = w.me();
        if !w.isOptimized() {
            w[me].m_cachedAltitudeAboveTerrain = Self::getHeightAboveTerrain(w, me.idx());
            w[me].m_cacheFlags |= VALID_ALTITUDE_TERRAIN
        }
    }
    pub fn isAboveTerrain(w: &W, this: Obj) -> bool {
        Self::getHeightAboveTerrain(w, this) > 0.0
    }
    /// If it's high enough that it will take more than 3 frames to return to the ground, then it's significantly airborne.  jba
    pub fn isSignificantlyAboveTerrain(w: &W, this: Obj) -> bool {
        Self::getHeightAboveTerrain(w, this) > -(3.0 * 3.0) * gravityPerFrame(w)
    }
}
