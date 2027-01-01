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

//! Translated to Rust and changed: ParachuteContain.cpp: a parachute with somebody on it, from the plane to the ground.

use crate::opencontain::{order, owner};
use crate::others::*;
use crate::*;
use ai::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS};
use math::matrix3d::Matrix3D;
use moving::*;
use object::*;

use ContainModuleInterface as Contain;

/// Where it was when it began to fall: not yet known
const NO_START_Z: Real = 1e10;
/// Slower than this in a step nobody sees it move.
const SEEN_TO_SWAY: Real = 0.0005;
/// So near to the ground it sways less, to land upright.
const ALTITUDE_DAMP_START: Real = 20.0;

fields! {
    #[derive(Clone)]
    pub struct ParachuteContain : OpenContain, version 1 {
        m_pitch: Real, save;
        m_roll: Real, save;
        m_pitchRate: Real, save;
        m_rollRate: Real, save;
        m_startZ: Real = NO_START_Z, save;
        m_isLandingOverrideSet: bool, save;
        m_landingOverride: Coord3D, save;
        m_riderAttachBone: Coord3D, save;
        m_riderSwayBone: Coord3D, save;
        m_paraAttachBone: Coord3D, save;
        m_paraSwayBone: Coord3D, save;
        m_riderAttachOffset: Coord3D, save;
        m_riderSwayOffset: Coord3D, save;
        m_paraAttachOffset: Coord3D, save;
        m_paraSwayOffset: Coord3D, save;
        m_needToUpdateRiderBones: bool = true, save;
        m_needToUpdateParaBones: bool = true, save;
        m_opened: bool, save;
    }
}
class!(ParachuteContain = classes::PARACHUTE_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

/// From the thing itself to this place of its model, in the world
fn offsetOf(w: &W, it: Obj, bone: &Coord3D) -> Coord3D {
    let at = Matrix3D::Transform_Vector(w[it].getTransformMatrix(), &vector(bone));
    Coord3D { x: at.X, y: at.Y, z: at.Z } - *w[it].getPosition()
}

impl ParachuteContain {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<ParachuteContainModuleData>(w, this);
            let me = own::<Self>(this);
            let (pitchRate, rollRate) = (w.real(-data.m_pitchRateMax, data.m_pitchRateMax), w.real(-data.m_rollRateMax, data.m_rollRateMax));
            (w[me].m_pitchRate, w[me].m_rollRate) = (pitchRate, rollRate);
            let object = w.me();
            w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING, true)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| Self::onDie(w, own(this), damageInfo)),
        onCollide: Some(|w, this, other, _, _| Self::onCollide(w, this.cast(), other)),
        contain: Some(&Self::CONTAIN),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isEnclosingContainerFor: |_, _, _| false,
        isSpecialZeroSlotContainer: |_, _| true,
        isValidContainerFor: |w, this, rider, _| {
            // if 0, this object isn't transportable. (exception: infantry are always transportable by parachutes, regardless of this.... this allows us to paradrop pilots, but not transport them by other means)
            let mayHang = |kind| Object::isKindOf(w, rider, kind);
            OpenContain::isValidContainerFor(w, this, rider)
                && (Object::getTransportSlotCount(w, rider) != 0 || mayHang(KindOfType::KINDOF_INFANTRY) || mayHang(KindOfType::KINDOF_PARACHUTABLE))
                // we can only "hold" one item at a time.
                && w[this].getContainCount() == 0
        },
        // Only whether it is seen depends on it.
        containReactToTransformChange: |_, _| {},
        onContaining: |w, this, rider| Self::onContaining(w, this.cast(), rider),
        onRemoving: |w, this, rider| Self::onRemoving(w, this.cast(), rider),
        // Instead of trying to float straight down, I am going to nail this spot.
        setOverrideDestination: |w, this, pos| {
            let it = &mut w[this.cast::<Self>()];
            (it.m_landingOverride, it.m_isLandingOverrideSet) = (*pos, true)
        },
        ..OpenContain::CONTAIN
    };

    fn riderOf(w: &W, this: Idx<ParachuteContain>) -> Option<Obj> {
        w[this].m_containList.first().copied()
    }

    // ---- where the one hangs on the other

    fn updateBonePositions(w: &mut Now, this: Idx<ParachuteContain>) {
        let me = owner(w, this.up());
        if std::mem::take(&mut w[this].m_needToUpdateParaBones) {
            let bone = |name: &[u8]| Object::getPristineBonePosition(w, me, name).unwrap_or_default();
            (w[this].m_paraSwayBone, w[this].m_paraAttachBone) = (bone(b"PARA_COG"), bone(b"PARA_ATTCH"))
        }
        // yeah, even if not found.
        if std::mem::take(&mut w[this].m_needToUpdateRiderBones)
            && let Some(rider) = Self::riderOf(w, this)
        {
            let top = Coord3D { z: w[rider].m_geometryInfo.getMaxHeightAbovePosition(), ..Default::default() };
            w[this].m_riderAttachBone = Object::getPristineBonePosition(w, rider, b"PARA_MAN").unwrap_or(top)
        }
    }
    fn updateOffsetsFromBones(w: &mut Now, this: Idx<ParachuteContain>) {
        let me = owner(w, this.up());
        let (sway, attach) = (offsetOf(w, me, &w[this].m_paraSwayBone), offsetOf(w, me, &w[this].m_paraAttachBone));
        (w[this].m_paraSwayOffset, w[this].m_paraAttachOffset) = (sway, attach);
        if let Some(rider) = Self::riderOf(w, this) {
            let his = attach - offsetOf(w, rider, &w[this].m_riderAttachBone);
            (w[this].m_riderAttachOffset, w[this].m_riderSwayOffset) = (his, sway - his)
        }
    }
    fn positionRider(w: &mut Now, this: Idx<ParachuteContain>, rider: Obj) {
        Self::updateBonePositions(w, this);
        Self::updateOffsetsFromBones(w, this);
        let me = owner(w, this.up());
        let mut pos = *w[me].getPosition() + w[this].m_riderAttachOffset;
        let (angle, mut w) = (w[me].getOrientation(), w.be(rider));
        setPosition(&mut w, &pos);
        let alt = Object::getHeightAboveTerrain(&w, rider);
        if alt < 0.0 {
            // don't let him go below ground.
            pos.z -= alt;
            setPosition(&mut w, &pos)
        }
        setOrientation(&mut w, angle)
    }

    // ---- on its way

    /// The two of them are one: a deed
    fn update(w: &mut W, this: Mine<ParachuteContain>) -> SleepTime {
        OpenContain::update(w, this.up());
        let me = w.me().idx();
        if !w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
            w.then(rank::CONTAIN, me, move |w| Self::fall(w, this.idx()))
        }
        UPDATE_SLEEP_NONE
    }
    fn fall(w: &mut Now, this: Idx<ParachuteContain>) {
        let (parachute, d, rider) = (owner(w, this.up()), data::<ParachuteContainModuleData>(w, this), Self::riderOf(w, this));
        let pos = *w[parachute].getPosition();
        if w[this].m_startZ == NO_START_Z {
            let groundHeight = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
            let isTooLow = pos.z - groundHeight < 2.0 * d.m_paraOpenDist;
            // Oh dear - we ejected too close to the ground, and there isn't enough room to open the chute.  Well, since it's only a game, we'll fudge a little so that the pilot doesn't slam into the ground & stick.
            w[this].m_startZ = if isTooLow { groundHeight + 2.0 * d.m_paraOpenDist } else { pos.z }
        }
        let wears = |w: &mut Now, it: Obj, clear, set| {
            let shown = &mut w[it].m_modelCondition;
            shown.set(clear, false);
            shown.set(set, true)
        };
        let (freefall, parachuting) = (ModelConditionFlagType::MODELCONDITION_FREEFALL, ModelConditionFlagType::MODELCONDITION_PARACHUTING);
        if !w[this].m_opened {
            // see if we need to open.
            if (w[this].m_startZ - pos.z).abs() >= d.m_paraOpenDist {
                w[this].m_opened = true;
                wears(w, parachute, freefall, parachuting);
                w[this].m_needToUpdateParaBones = true;
                if let Some(rider) = rider {
                    wears(w, rider, freefall, parachuting);
                    w[this].m_needToUpdateRiderBones = true;
                    soundOf(w, rider, &d.m_parachuteOpenSound)
                }
                Self::findPlaceToLand(w, this)
            } else if let Some(rider) = rider.filter(|_| !RTS::GENERALS()) {
                wears(w, rider, parachuting, freefall)
            }
        }
        // unopened, or empty, chutes, don't collide with anything, to simplify ejections, paradrops, landings, etc... opened/nonempty chutes DO collide...
        let isFree = !w[this].m_opened || rider.is_none();
        for it in [Some(parachute), rider].into_iter().flatten() {
            w[it].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, isFree)
        }
        if !w[parachute].isEffectivelyDead() {
            Self::sway(w, this)
        }

        // allow us to land on bridges!
        let paraPos = *w[parachute].getPosition();
        let newLayer = TerrainLogic_getHighestLayerForDestination(w, &paraPos);
        for it in [Some(parachute), rider].into_iter().flatten() {
            Object_setLayer(&mut w.be(it), newLayer)
        }
        // If we have lost our passenger for whatever reason, die early.  Otherwise we just sit around forever.
        if w[this].getContainCount() == 0 {
            Object_kill(w, parachute)
        }
        // the collide system doesn't always collide us with the ground if we fall into water. so force the issue.
        let isInWater = TerrainLogic_isUnderwater(w, paraPos.x, paraPos.y).is_some_and(|water| paraPos.z - water < d.m_killWhenLandingInWaterSlop);
        if !w[parachute].isEffectivelyDead() && newLayer == PathfindLayerEnum::LAYER_GROUND && isInWater {
            Object_kill(w, parachute)
        }
    }
    /// When a parachute opens, it should look for a good place to land.  This could be explicitly set by a DeliverPayload, otherwise any place clear is good.
    fn findPlaceToLand(w: &mut Now, this: Idx<ParachuteContain>) {
        let parachute = owner(w, this.up());
        let landingOverride = w[this].m_isLandingOverrideSet.then_some(w[this].m_landingOverride);
        order(w, parachute, |w, ai| {
            let target = match landingOverride {
                Some(there) => {
                    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, true));
                    there
                }
                None => {
                    let here = *w[parachute].getPosition();
                    let options = FindPositionOptions { minRadius: 0.0, maxRadius: 100.0, ..Default::default() };
                    PartitionManager_findPositionAround(w, &here, &options).unwrap_or(here)
                }
            };
            AIUpdateInterface::aiMoveToPosition(w, ai, &target, CommandSourceType::CMD_FROM_AI)
        })
    }
    fn sway(w: &mut Now, this: Idx<ParachuteContain>) {
        let (parachute, d, rider) = (owner(w, this.up()), data::<ParachuteContainModuleData>(w, this), Self::riderOf(w, this));
        let (isOpen, hasPlace) = (w[this].m_opened, w[this].m_isLandingOverrideSet);
        let mut springs = None;
        order(w, parachute, |w, ai| {
            AIUpdateInterface::chooseLocomotorSet(w, ai, if isOpen { LocomotorSetType::LOCOMOTORSET_NORMAL } else { LocomotorSetType::LOCOMOTORSET_FREEFALL });
            springs = AIUpdateInterface::getCurLocomotor(w, ai).map(|loco| {
                let t = &rules(w).TheLocomotorStore[loco.m_template];
                [(t.m_pitchStiffness, t.m_pitchDamping), (t.m_rollStiffness, t.m_rollDamping)]
            });
            if isOpen && hasPlace {
                // Need to wait until after opening to do this, or else we are sending the message to the Freefall locomotor.
                AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
                    loco.m_closeEnoughDist = 10.0;
                    loco.setFlag(Locomotor_LocoFlag::IS_CLOSE_ENOUGH_DIST_3D, false)
                });
            }
        });
        let Some([pitch, roll]) = springs else { return };
        if isOpen {
            // damp the swaying a bunch when we get close, so that things land vertically (or nearly so)
            let isLow = rider.is_some_and(|rider| Object::getHeightAboveTerrain(w, rider) <= ALTITUDE_DAMP_START);
            let altitudeDamping = if isLow { d.m_lowAltitudeDamping } else { 0.0 };
            // spring/damper, for each of the original's frames: in one step of this game the spring pulls by the square of what the step is of a frame.
            let step = 30.0 / w.steps() as Real;
            let swing = |angle: &mut Real, rate: &mut Real, (stiffness, damping): (Real, Real)| {
                *rate += -(stiffness * step * step) * *angle + -((damping + altitudeDamping) * step) * *rate;
                *angle += *rate
            };
            let it = &mut w[this];
            swing(&mut it.m_pitch, &mut it.m_pitchRate, pitch);
            swing(&mut it.m_roll, &mut it.m_rollRate, roll);
            let (pitch, roll) = (it.m_pitch, it.m_roll);
            if it.m_pitchRate.abs() + it.m_rollRate.abs() > SEEN_TO_SWAY {
                let who = w.getID(parachute);
                show(&mut w.be(parachute), Audience::Thing, Seen::Sway { who, pitch, roll })
            }
        }
        Self::updateBonePositions(w, this);
        Self::updateOffsetsFromBones(w, this);
        if let Some(rider) = rider {
            Self::positionRider(w, this, rider)
        }
    }

    // ---- on and off

    fn onContaining(w: &mut Now, this: Idx<ParachuteContain>, rider: Obj) {
        OpenContain::onContaining(w, this.up(), rider);
        // objects inside a transport are held
        hold(w, rider);
        let it = &mut w[rider];
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING, true);
        it.m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PARACHUTING, false);
        it.m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FREEFALL, true);
        w[this].m_needToUpdateRiderBones = true;
        // position him correctly.
        Self::positionRider(w, this, rider)
    }
    fn onRemoving(w: &mut Now, this: Idx<ParachuteContain>, rider: Obj) {
        OpenContain::onRemoving(w, this.up(), rider);
        let (me, d) = (owner(w, this.up()), data::<ParachuteContainModuleData>(w, this));
        // object is no longer held inside a transport
        Object_clearDisabled(w, rider, DisabledType::DISABLED_HELD);
        w[rider].setStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING, false);
        // mark parachute as "no-collisions"... it is just ephemeral at this point, and having the chute collide with the soldier (and both bounce apart) is just dumb-lookin'...
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, true);
        // position him correctly.
        Self::positionRider(w, this, rider);
        let it = &mut w[rider];
        it.m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FREEFALL, false);
        it.m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PARACHUTING, false);
        w[this].m_needToUpdateRiderBones = true;
        // temporarily mark the guy as being allowed to fall (overriding his locomotor's stick-to-ground attribute). this will be reset (by PhysicsBehavior) when he touches the ground.
        letFall(w, rider, false);
        if w[rider].m_ai.is_some() {
            if Object::getControllingPlayer(w, rider).is_some_and(|player| w[player].m_isSkirmishAI) {
                aiHunt(w, rider) // hunt, as per Dustin's request.
            } else if !Self::toRallyPoint(w, rider) {
                order(w, rider, |w, ai| AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)) // become idle.
            }
        }

        // if we land in the water, we die. alas.
        let riderPos = *w[rider].getPosition();
        let water = TerrainLogic_isUnderwater(w, riderPos.x, riderPos.y);
        if water.is_some_and(|water| riderPos.z <= water + d.m_killWhenLandingInWaterSlop) && w[rider].m_layer == PathfindLayerEnum::LAYER_GROUND {
            // don't call kill(); do it manually, so we can specify DEATH_FLOODED. use this instead of UNRESISTABLE so we don't get a dusty damage effect
            let in_ = DamageInfoInput {
                m_damageType: DamageType::DAMAGE_WATER,
                m_deathType: DeathType::DEATH_FLOODED,
                m_amount: HUGE_DAMAGE_AMOUNT,
                ..Default::default()
            };
            Object_attemptDamage(w, rider, &mut DamageInfo { in_, ..Default::default() })
        }
        if RTS::GENERALS() {
            return;
        }
        // Kill if we landed on impassable ground. If we land outside the map from a faulty parachute, we die too. Otherwise we exist outside the PartitionManger like a cheater.
        let cellType = Pathfinder_getCellType(w, w[rider].m_layer, &cellBelow(w, rider));
        let deadly = [PathfindCell_CellType::CELL_CLIFF, PathfindCell_CellType::CELL_WATER, PathfindCell_CellType::CELL_IMPASSABLE];
        if w[rider].isOffMap() || cellType.is_none_or(|cell| deadly.contains(&cell)) {
            // The Paradrop command was legal, the parachute destination was legal, but the parachute can still fail to adjust back on the map.  SO this is the place to cap the cheater.
            Object_kill(w, rider)
        }
    }
    /// Of who comes with a plane that a building has called: on to the building's rally point
    fn toRallyPoint(w: &mut Now, rider: Obj) -> bool {
        if RTS::GENERALS() {
            return false;
        }
        // Get the transport of the rider, and the building that produced the transport
        let producer = |w: &Now, it: Obj| w.findObjectByID(w[it].m_producerID);
        let building = producer(w, rider).and_then(|transport| producer(w, transport));
        // See if we need to set a rally point for the object being parachuted
        let Some(exit) = building.and_then(|building| Object::getObjectExitInterface(w, building)).filter(|exit| useSpawnRallyPoint(w, *exit)) else {
            return false;
        };
        ExitInterface::exitObjectViaDoor(w, exit, rider, ExitDoorType::DOOR_1);
        true
    }

    fn onDie(w: &mut Now, this: Idx<ParachuteContain>, damageInfo: &DamageInfo) {
        let me = owner(w, this.up());
        // if we are airborne when killed, the guy falls screaming to his death...
        if Object::isSignificantlyAboveTerrain(w, me)
            && let Some(rider) = Self::riderOf(w, this)
        {
            Contain::removeAllContained(w, this.up(), false);
            let percent = data::<ParachuteContainModuleData>(w, this).m_freeFallDamagePercent;
            if percent > 0.0
                && let Some(body) = Object::getActiveBody(w, rider)
            {
                // do some damage just for losing your parachute. not very realistic, but practical to help ensure that you really do die from going "splat" on the ground.
                let in_ = DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_FALLING,
                    m_deathType: DeathType::DEATH_SPLATTED,
                    m_sourceID: damageInfo.in_.m_sourceID,
                    m_amount: w[body].m_maxHealth * percent,
                    ..Default::default()
                };
                Object_attemptDamage(w, rider, &mut DamageInfo { in_, ..Default::default() })
            }
            letFall(w, rider, true) // bwah ha ha
        }
        OpenContain::onDie(w, this.up(), damageInfo)
    }
    /// Note that other == None means "collide with ground"
    fn onCollide(w: &mut W, this: Mine<ParachuteContain>, other: Option<Obj>) {
        let me = w.me().idx();
        // if we're in a container (eg, a transport plane), just ignore this...
        if other.is_none() && w[me].m_containedBy.is_none() {
            w.then(rank::CONTAIN, me, move |w| {
                Contain::removeAllContained(w, this.up().idx(), false);
                // kill it, so that the chute's SlowDeath will trigger!
                Object_kill(w, me)
            })
        }
    }
}

/// He is allowed to fall, and his physics wake up.
fn letFall(w: &mut Now, rider: Obj, isInFreeFall: bool) {
    let mut w = w.be(rider);
    if let Some(physics) = w[rider].m_physics.map(|physics| w.mine(physics)) {
        w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true);
        if isInFreeFall {
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::IS_IN_FREEFALL, true)
        }
        // force its physics to wake up... should be done when DISABLED_HELD is cleared, but it not, and scared to do it now.
        PhysicsBehavior::applyForce(&mut w, physics, &Coord3D::default())
    }
}
