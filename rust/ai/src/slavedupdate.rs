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

//! Translated to Rust and changed: SlavedUpdate.cpp: slaved units remain close to their master: scout drones, battle drones, the soldiers of a Stinger Site.

use crate::*;
use enums::ModelConditionFlagType as Condition;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, REAL_TO_INT, RTS, sqr};
use math::trig::{Cos, Sin};
use moving::PathMembers;
use object::*;
use world::{Idx, Mine, Now, W};

type Ai = Mine<AIUpdateInterface>;

fields! {
    #[derive(Clone)]
    pub struct SlavedUpdate : UpdateModule, version 1 {
        /// To whom we are enslaved
        m_slaver: ObjectID = ObjectID::INVALID_ID, save;
        /// Where we should go when not busy and still enslaved
        m_guardPointOffset: Coord3D, save;
        m_framesToWait: i32, save;
        m_repairState: RepairStates = RepairStates::REPAIRSTATE_NONE, save;
        m_repairing: bool, save;
    }
}
class!(SlavedUpdate = classes::SLAVED_UPDATE, shared, is UpdateModule BehaviorModule);

/// How many times the guarding range a slave may be away from its master, whatever it is doing
const STRAY_MULTIPLIER: Real = 2.0;
/// Our moveTo commands and pathfinding can't handle people in the way, so quit trying when someone is on your spot
const CLOSE_ENOUGH_SQR: Real = 15.0 * 15.0;
/// Frames of the original's 30 a second between two looks at his master
const SLAVED_UPDATE_RATE: i32 = 7;

impl SlavedUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        onObjectCreated: Some(|w, this| {
            // If this object can repair, pack it up at init.
            if data::<SlavedUpdateModuleData>(w, this).m_repairRatePerSecond > 0.0
                && let Some(me) = w.owner::<_, Object>(this)
            {
                w[me].m_modelCondition.set(Condition::MODELCONDITION_PACKING, true)
            }
        }),
        slaved: Some(&SlavedUpdateInterface {
            onEnslave: |w, this, slaver| Self::startSlavedEffects(w, own(this), slaver),
            onSlaverDie: |w, this, _| {
                if let Some(me) = w.owner::<_, Object>(this) {
                    let mut w = w.be(me);
                    let this = w.mine(own::<Self>(this));
                    Self::stopSlavedEffects(&mut w, this)
                }
            },
            onSlaverDamage: |w, this, info| goProne(w, this, info),
            isSelfTasking: |_, _| false,
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<SlavedUpdate>) {
        let me = w.me();
        if w[this].m_framesToWait > 0 {
            w[this].m_framesToWait -= 1
        }
        if w[this].m_repairState == RepairStates::REPAIRSTATE_NONE {
            if w[this].m_framesToWait > 0 {
                return;
            }
            w[this].m_framesToWait = frames(w, SLAVED_UPDATE_RATE) as i32
        }
        let data = data::<SlavedUpdateModuleData>(w, this.idx());
        let Some(ai) =
            w[me].m_ai.map(|ai| w.mine(ai)).filter(|ai| w[this].m_slaver != ObjectID::INVALID_ID && AIUpdateInterface::getCurLocomotor(w, *ai).is_some())
        else {
            return;
        };
        let isMaster = |master: &Obj| !w[*master].isEffectivelyDead() && !w[*master].isDisabledByType(DisabledType::DISABLED_UNMANNED);
        let Some(master) = w.findObjectByID(w[this].m_slaver).filter(isMaster) else {
            Self::stopSlavedEffects(w, this);
            // Let's disable the drone so it crashes instead of killing it! Added special case code in physics falling to ensure death.
            w.then(rank::ORDER, me.idx(), move |w| Object_setDisabledUntil(w, me.idx(), DisabledType::DISABLED_UNMANNED, object::FOREVER));
            if !RTS::GENERALS() {
                AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)
            }
            return;
        };
        if Object::getRelationship(w, master, me.idx()) != Relationship::ALLIES {
            // slaver must have been hijacked or something.. we will join his team
            let team = w[master].m_team;
            w.then(rank::ORDER, me.idx(), move |w| Object_defect(w, me.idx(), team, 0))
        }
        if data.m_stayOnSameLayerAsMaster {
            let layer = w[master].m_layer;
            Object_setLayer(w, layer)
        }
        // Get my master's AI. If he is attacking something, grant him a range bonus, and I'll fly over the target.
        let masterAI = w[master].m_ai;
        let target = masterAI.and_then(|ai| w.findObjectByID(w[ai].m_currentVictimID));
        // Calculate the health percentage of the master. NOTE: Health percentage will always be 100 should the drone be incapable of repairing.
        let body = Object::getActiveBody(w, master).filter(|_| data.m_repairRatePerSecond > 0.0);
        let healthPercentage = body.map_or(100, |body| REAL_TO_INT(w[body].m_currentHealth / w[body].m_maxHealth * 100.0));
        // Clear the drone spotting bonus to the master. Up to the drone to satisfy the conditions to set it again for the next update.
        let isRepairing = healthPercentage <= data.m_repairWhenHealthBelowPercentage;
        let attacks = target.filter(|_| !isRepairing && data.m_attackRange != 0);
        let sees = attacks.is_some_and(|target| {
            let dist = getDistanceSquaredToPos(w, me.idx(), w[target].getPosition(), DistanceCalculationType::FROM_BOUNDINGSPHERE_2D);
            dist < square(data.m_distToTargetToGrantRangeBonus)
        });
        let isExact = w.isExact();
        w.then(rank::ORDER, master, move |w| {
            let spotting = WeaponBonusConditionType::WEAPONBONUSCONDITION_DRONE_SPOTTING;
            // By the rules Original he loses the bonus and gets it again each time, and his gun reckons anew twice when it has loaded.
            if isExact {
                Object_setWeaponBonusCondition(w, master, spotting, false)
            }
            Object_setWeaponBonusCondition(w, master, spotting, sees)
        });
        if isRepairing {
            // 1ST PRIORITY: Go to the master's position to repair him because he needs it.
            return Self::doRepairLogic(w, this, ai, master);
        }
        if let Some(target) = attacks {
            // 2ND PRIORITY: Go to the master's current victim (as close as wander distance allows)
            Self::endRepair(w, this, ai);
            let goal = *w[target].getPosition();
            return Self::goTowards(w, this, ai, master, &goal, data.m_attackRange, data.m_attackWanderRange);
        }
        // 3RD PRIORITY: Hover above master's current move destination (as close as wander distance allows).
        // Where his way leads. In the fast order that is known to nobody but him, and what he has asked for stands in for it: it may be newer than the way.
        let scouted = masterAI.filter(|ai| data.m_scoutRange != 0 && w[*ai].m_hasPath);
        let endOfWay = w.asDeed().and_then(|w| w[w[scouted?].m_path?].getLastNode().map(|last| last.m_pos));
        if let Some(masterDest) = endOfWay.or(scouted.map(|ai| w[ai].m_requestedDestination)) {
            // If the master's distance to destination is more than half of the guarding range of the slave, then order the slave to scout it.
            let half = data.m_guardMaxRange as Real * 0.5;
            if getDistanceSquaredToPos(w, master, &masterDest, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D) > half * half {
                Self::endRepair(w, this, ai);
                return Self::goTowards(w, this, ai, master, &masterDest, data.m_scoutRange, data.m_scoutWanderRange);
            }
        }
        if healthPercentage < 100 {
            // Go to the master's position to repair him (because we're idle)
            return Self::doRepairLogic(w, this, ai, master);
        }
        // update our "pinned" location based on where our master is
        let offset = w[this].m_guardPointOffset;
        let pinned = Coord3D { x: w[master].getPosition().x + offset.x, y: w[master].getPosition().y + offset.y, z: w[master].getPosition().z };
        w[this].m_guardPointOffset.z = groundHeight(w, &pinned);
        let isTooFar =
            |w: &W| getDistanceSquared(w, me.idx(), master, DistanceCalculationType::FROM_CENTER_3D) > sqr(STRAY_MULTIPLIER * data.m_guardMaxRange as Real);
        let isAway = |w: &W| {
            AIInterface::isIdle(w, ai.idx()) && getDistanceSquaredToPos(w, me.idx(), &pinned, DistanceCalculationType::FROM_CENTER_3D) > CLOSE_ENOUGH_SQR
        };
        // Guard the master's area. I'm idle and too far away, or I'm too far away, no matter what I'm doing.
        if data.m_guardMaxRange != 0 && (isAway(w) || isTooFar(w)) {
            Self::endRepair(w, this, ai);
            let mut goal = pinned;
            if data.m_guardWanderRange != 0 {
                // recalc where we want to be if we wander around
                Self::wander(w, this, &mut goal, data.m_guardMaxRange)
            }
            AIUpdateInterface::aiMoveToPosition(w, ai, &goal, CommandSourceType::CMD_FROM_AI)
        }
    }
    /// A random place around `goal`, which he remembers as the offset from it
    fn wander(w: &mut W, this: Mine<SlavedUpdate>, goal: &mut Coord3D, range: i32) {
        let direction = randomRadians(w);
        let offset = offsetTo(range as Real, direction);
        (goal.x, goal.y) = (goal.x + offset.x, goal.y + offset.y);
        w[this].m_guardPointOffset = Coord3D { z: groundHeight(w, goal), ..offset }
    }
    /// doAttackLogic and doScoutLogic: as close as possible to where the master shoots or goes
    fn goTowards(w: &mut W, this: Mine<SlavedUpdate>, ai: Ai, master: Obj, there: &Coord3D, range: i32, wanderRange: i32) {
        // If it is too far away, then we'll calculate the closest allowable position.
        let (me, mut goal) = (w.me(), *there);
        if getDistanceSquaredToPos(w, me.idx(), there, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D) > square(range) {
            let from = *w[master].getPosition();
            let mut vector = *there - from;
            vector.normalize();
            vector.scale(range as Real);
            goal = from + vector
        }
        // Finally, if we have a wander distance, then randomly select a point within the wander range radius of the pinned position, and we'll go there.
        if wanderRange != 0 {
            Self::wander(w, this, &mut goal, wanderRange)
        }
        AIUpdateInterface::aiMoveToPosition(w, ai, &goal, CommandSourceType::CMD_FROM_AI)
    }

    // ---- repairing the master

    fn doRepairLogic(w: &mut W, this: Mine<SlavedUpdate>, ai: Ai, master: Obj) {
        use RepairStates as R;
        let (me, data) = (w.me(), data::<SlavedUpdateModuleData>(w, this.idx()));
        // There are two major things... either move closer or repair.
        let distSqr = getDistanceSquared(w, me.idx(), master, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D);
        let isDone = w[this].m_framesToWait == 0;
        if distSqr < 12.0 * 12.0 {
            // Now drive the repairing states.
            match w[this].m_repairState {
                R::REPAIRSTATE_NONE => Self::setRepairState(w, this, ai, master, false),
                R::REPAIRSTATE_READY | R::REPAIRSTATE_EXTENDING if isDone => Self::setRepairState(w, this, ai, master, true),
                R::REPAIRSTATE_UNPACKING | R::REPAIRSTATE_WELDING | R::REPAIRSTATE_RETRACTING if isDone => Self::setRepairState(w, this, ai, master, false),
                _ => {}
            }
            if w[this].m_repairing {
                // We're close enough to repair.
                let amount = data.m_repairRatePerSecond / stepsPerSecond(w) as Real;
                w.then(rank::DAMAGE, master, move |w| Object_attemptHealing(w, master, amount, None))
            }
            return;
        }
        w[this].m_repairing = false;
        // We're too far away to repair, so get closer.
        let isNear = distSqr < sqr(w[master].m_geometryInfo.getBoundingSphereRadius() * 2.0);
        setLocoFlag(w, ai, Locomotor_LocoFlag::PRECISE_Z_POS, isNear);
        let altitude = w.real(data.m_repairMinAltitude, data.m_repairMaxAltitude);
        let mut pos = *w[master].getPosition();
        pos.z += altitude;
        AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI);
        // Also speed things up by retracting the repair arm (so viewers will see it's intentions)
        if isDone {
            Self::setRepairState(w, this, ai, master, false)
        }
    }
    fn endRepair(w: &mut W, this: Mine<SlavedUpdate>, ai: Ai) {
        if w[this].m_repairState != RepairStates::REPAIRSTATE_NONE {
            // Remove the state so we can start using the update timer again.
            let wait = frames(w, SLAVED_UPDATE_RATE) as i32;
            let it = &mut w[this];
            (it.m_repairState, it.m_framesToWait, it.m_repairing) = (RepairStates::REPAIRSTATE_NONE, wait, false);
            // Set the packing state and clear any other states (to force the arm to fully retract)
            showArm(w, Condition::MODELCONDITION_PACKING)
        }
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
        setLocoFlag(w, ai, Locomotor_LocoFlag::ULTRA_ACCURATE, false);
        setLocoFlag(w, ai, Locomotor_LocoFlag::PRECISE_Z_POS, false)
    }
    /// They last as long as the original lets them: it takes the frames for seconds.
    fn makeSparks(w: &mut W, data: &SlavedUpdateModuleData, wait: i32) {
        let key = rules(w).TheNameKeyGenerator.findKey(&data.m_weldingSysName);
        let Some(system) = key.filter(|key| rules(w).TheParticleSystemManager.find(*key).is_some()) else { return };
        let me = w.me().idx();
        let offset = Object::getPristineBonePosition(w, me, &data.m_weldingFXBone).unwrap_or_default();
        show(w, Audience::Thing, Seen::Particles { system, who: w.getID(me), offset, frames: wait.wrapping_mul(30) as u32 });
        miscSound(w, "m_repairSparks", me)
    }
    /// setRepairState with REPAIRSTATE_WELDING (`welds`) or REPAIRSTATE_READY: there are steps on the way.
    fn setRepairState(w: &mut W, this: Mine<SlavedUpdate>, ai: Ai, master: Obj, welds: bool) {
        use RepairStates as R;
        let data = data::<SlavedUpdateModuleData>(w, this.idx());
        let (state, wait) = match (welds, w[this].m_repairState) {
            (false, R::REPAIRSTATE_READY) | (true, R::REPAIRSTATE_WELDING) => return,
            (false, R::REPAIRSTATE_NONE) => {
                // We're not in a repair state -- so assume we need to unpack
                showArm(w, Condition::MODELCONDITION_UNPACKING);
                (R::REPAIRSTATE_UNPACKING, frames(w, 15) as i32)
            }
            (false, R::REPAIRSTATE_WELDING) => {
                // We are welding so retract before going into ready state.
                showArm(w, Condition::MODELCONDITION_FIRING_C);
                Self::moveToNewRepairSpot(w, this, ai, master);
                (R::REPAIRSTATE_RETRACTING, frames(w, 5) as i32)
            }
            (false, _) => (R::REPAIRSTATE_READY, w.int(data.m_minReadyFrames, data.m_maxReadyFrames)),
            (true, R::REPAIRSTATE_READY) => {
                showArm(w, Condition::MODELCONDITION_FIRING_B);
                (R::REPAIRSTATE_EXTENDING, frames(w, 5) as i32)
            }
            (true, _) => {
                let wait = w.int(data.m_minWeldFrames, data.m_maxWeldFrames);
                Self::makeSparks(w, data, wait);
                // Don't actually start healing until we fire our first sparks
                w[this].m_repairing = true;
                (R::REPAIRSTATE_WELDING, wait)
            }
        };
        (w[this].m_repairState, w[this].m_framesToWait) = (state, wait)
    }
    fn moveToNewRepairSpot(w: &mut W, this: Mine<SlavedUpdate>, ai: Ai, master: Obj) {
        let data = data::<SlavedUpdateModuleData>(w, this.idx());
        if data.m_repairRange == 0 {
            return;
        }
        // Allow me to wander away from the pinnedPosition. A fault of the C++: this leaves a place on the map where update wants an offset, so the first order to guard after a repair leads far away.
        let direction = randomRadians(w);
        let mut spot = *w[master].getPosition();
        (spot.x, spot.y) = (spot.x + data.m_repairRange as Real * Cos(direction), spot.y + data.m_repairRange as Real * Sin(direction));
        spot.z = groundHeight(w, &spot);
        spot.z += w.real(data.m_repairMinAltitude, data.m_repairMaxAltitude);
        w[this].m_guardPointOffset = spot;
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_PANIC);
        setLocoFlag(w, ai, Locomotor_LocoFlag::ULTRA_ACCURATE, true);
        AIUpdateInterface::aiMoveToPosition(w, ai, &spot, CommandSourceType::CMD_FROM_AI);
        setLocoFlag(w, ai, Locomotor_LocoFlag::PRECISE_Z_POS, true)
    }

    // ---- whose he is

    /// We have been marked as Slaved, so we can't be selected or move too far or other stuff
    fn startSlavedEffects(w: &mut Now, this: Idx<SlavedUpdate>, slaver: Obj) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        // Decide where our pinned stray point is
        let (range, direction) = (data::<SlavedUpdateModuleData>(w, this).m_guardMaxRange as Real, randomRadians(w));
        (w[this].m_slaver, w[this].m_guardPointOffset) = (w.getID(slaver), offsetTo(range, direction));
        // mark selves as not selectable
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        if !RTS::GENERALS() && w[slaver].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && w[me].m_stealth.is_some() {
            // once stealth is granted to this drone (or such), let its own stealthupdate govern the allowedtostealth cases
            StealthUpdate_receiveGrant(w, me, true, 0)
        }
    }
    /// We are no longer slaved.
    fn stopSlavedEffects(w: &mut W, this: Mine<SlavedUpdate>) {
        (w[this].m_slaver, w[this].m_guardPointOffset) = (ObjectID::INVALID_ID, Coord3D::default());
        setFree(w)
    }
}
/// Nobody's slave any more: he can be selected, and nobody holds him.
pub(crate) fn setFree(w: &mut W) {
    let me = w.me();
    w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, false);
    if w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
        w.then(rank::ORDER, me.idx(), move |w| {
            Object_clearDisabled(w, me.idx(), DisabledType::DISABLED_HELD);
        })
    }
}
/// Added to nothing, as in the C++: who has no range gets 0 and never -0.
fn offsetTo(range: Real, direction: Real) -> Coord3D {
    Coord3D { x: 0.0 + range * Cos(direction), y: 0.0 + range * Sin(direction), z: 0.0 }
}
/// Only slaves with a ProneUpdate will even care.
pub(crate) fn goProne(w: &mut Now, this: Idx<BehaviorModule>, info: &DamageInfo) {
    let Some(me) = w.owner::<_, Object>(this) else { return };
    let Some(ai) = w[me].m_ai else { return };
    let parms = AICommandParms { m_damage: *info, ..AICommandParms::new(AICommandType::AICMD_GO_PRONE, CommandSourceType::CMD_FROM_AI) };
    let mut w = w.be(me);
    let ai = w.mine(ai);
    AIInterface::aiDoCommand(&mut w, ai, &parms)
}
/// The C++ asks for an Int from 0 to 2*PI, so there are seven directions: 0 to 6 radians.
fn randomRadians(w: &mut W) -> Real {
    w.int(0, REAL_TO_INT(2.0 * PI)) as Real
}
/// sqr( Int ), compared with a Real.
fn square(x: i32) -> Real {
    x.wrapping_mul(x) as Real
}
fn groundHeight(w: &W, pos: &Coord3D) -> Real {
    TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND)
}
fn setLocoFlag(w: &mut W, ai: Ai, flag: Locomotor_LocoFlag, set: bool) {
    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(flag, set));
}
/// setRepairModelConditionStates: how the arm is seen
fn showArm(w: &mut W, flag: Condition) {
    use Condition as C;
    let me = w.me();
    let all = [
        C::MODELCONDITION_PACKING,
        C::MODELCONDITION_UNPACKING,
        C::MODELCONDITION_FIRING_B,
        C::MODELCONDITION_FIRING_C,
        C::MODELCONDITION_BETWEEN_FIRING_SHOTS_B,
        C::MODELCONDITION_BETWEEN_FIRING_SHOTS_C,
        C::MODELCONDITION_RELOADING_B,
        C::MODELCONDITION_RELOADING_C,
    ];
    all.into_iter().for_each(|it| w[me].m_modelCondition.set(it, it == flag))
}
