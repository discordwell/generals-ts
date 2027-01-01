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

//! Translated to Rust and changed: SpecialAbilityUpdate.cpp and SpecialAbilityUpdate.h: what units can do that is no weapon: capture, hack, steal, set bombs, disguise.

use crate::*;
use SpecialAbilityUpdate_PackingState as P;
use SpecialPowerType as T;
use ai::*;
use contain::OpenContainMembers;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, RTS};
use moving::PhysicsBehaviorMembers;
use object::*;
use players::PlayerMembers;
use world::Rank;

fields! {
    #[derive(Clone)]
    pub struct SpecialAbilityUpdate : SpecialPowerUpdateModule, version 1 {
        m_active: bool, save;
        m_prepFrames: u32, save;
        /// Used for packing/unpacking unit before or after using ability.
        m_animFrames: u32, save;
        m_targetID: ObjectID = ObjectID::INVALID_ID, save;
        m_targetPos: Coord3D, save;
        m_locationCount: i32, save;
        m_specialObjectIDList: Vec<ObjectID>, save;
        /// The size of m_specialObjectIDList
        m_specialObjectEntries: u32, save;
        m_noTargetCommand: bool, save;
        m_packingState: SpecialAbilityUpdate_PackingState = P::STATE_NONE, save;
        m_facingInitiated: bool, save;
        m_facingComplete: bool, save;
        m_withinStartAbilityRange: bool, save;
        /// smaller targets cause this flag to toggle, making the particle effect more sparse
        m_doDisableFXParticles: bool = true, save;
        /// used to track the accelerating flash of the capture FX
        m_captureFlashPhase: Real, save;
    }
}
class!(SpecialAbilityUpdate = classes::SPECIAL_ABILITY_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

const PATHFIND_CELL_SIZE: Real = 10.0;
/// Without this range an ability never breaks off because its target goes away.
const SPECIAL_ABILITY_HUGE_DISTANCE: Real = 10000000.0;
const CASH_OF_A_HACK: u32 = 1000;

type This = Mine<SpecialAbilityUpdate>;

/// One that has every step does them in this order:
///   1 APPROACH: go to the target.
///   2 UNPACK: play the animation (model condition UNPACKING).
///   3 PREPARE: do something for a time, for example aim a laser.
///   4 TRIGGER: the effect itself. A persistent ability goes back to 3 from here, until something stops it.
///   5 PACK
///   6 FINISH: clean up and turn the update off.
/// An ability without a target sets off what the same ability has placed before: Colonel Burton's remote charges.
impl SpecialAbilityUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| {
            Self::update(w, this.cast());
            Self::calcSleepTime(w, this.cast())
        }),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, target, _| {
                let Some(me) = w.owner::<_, Object>(this) else { return false };
                let mut w = w.be(me);
                let this = w.mine(this).cast();
                Self::initiateIntentToDoSpecialPower(&mut w, this, power, target)
            },
            isSpecialAbility: |_, _| true,
            isActive: |w, this| w[this.cast::<Self>()].m_active,
            isPowerCurrentlyInUse: |w, this, command| Self::isPowerCurrentlyInUse(w, this.cast(), command),
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        // ~SpecialAbilityUpdate
        onEnd: Some(|w, this| {
            let this = w.mine(own::<Self>(this));
            Self::onExit(w, this, true)
        }),
        ..ModuleClass::of::<Self>()
    };

    fn data<'a>(w: &W<'a>, this: This) -> &'a SpecialAbilityUpdateModuleData {
        data::<SpecialAbilityUpdateModuleData>(w, this.idx())
    }
    pub fn getSpecialPowerType(w: &W, this: Idx<Self>) -> SpecialPowerType {
        let power = data::<SpecialAbilityUpdateModuleData>(w, this).m_specialPowerTemplate;
        if power.is_some() { rules(w).specialPower(power).m_type } else { T::SPECIAL_INVALID }
    }
    fn getMySPM(w: &W, this: This) -> Option<Idx<SpecialPowerModule>> {
        Object::getSpecialPowerModule(w, w.me().idx(), Self::data(w, this).m_specialPowerTemplate)
    }
    fn isPersistentAbility(w: &W, this: This) -> bool {
        Self::data(w, this).m_persistentPrepFrames > 0
    }
    fn calcSleepTime(w: &W, this: This) -> SleepTime {
        if w[this].m_active || Self::data(w, this).m_alwaysValidateSpecialObjects { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER }
    }
    fn hasTarget(&self) -> bool {
        self.m_targetID != ObjectID::INVALID_ID || self.m_targetPos != Coord3D::default()
    }

    fn update(w: &mut W, this: This) {
        // Special objects can be destroyed at any time, also while the ability is over. That frees places for new ones.
        Self::validateSpecialObjects(w, this);
        let me = w.me();
        if w[me].isEffectivelyDead() {
            return Self::onExit(w, this, true);
        }
        if !w[this].m_active {
            return;
        }
        // The player or a script has ordered something else.
        let ai = w[me].m_ai.map(|ai| w.mine(ai)).filter(|ai| w[*ai].m_lastCommandSource == CommandSourceType::CMD_FROM_AI);
        let Some(ai) = ai else { return Self::onExit(w, this, false) };
        let kind = Self::getSpecialPowerType(w, this.idx());
        // Capture is broken by movement just as if we had been given a direct command (above check).
        // However, the time of Facing the target is considered isPowerCurrentlyInUse, but isMoving.  So let that slide.
        if matches!(kind, T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING)
            && AIUpdateInterface::isMoving(w, ai.idx())
            && Self::isPowerCurrentlyInUse(w, this.idx(), None)
            && !w[this].m_facingInitiated
            && !RTS::GENERALS()
        {
            return Self::onExit(w, this, false);
        }
        // STEP 2 & 5(6) -- packing and unpacking in progress. The end of packing ends the special ability.
        if Self::handlePackingProcessing(w, this) {
            return;
        }
        let spm = Self::getMySPM(w, this);
        let Some(spm) = spm.filter(|_| !Self::isTargetLost(w, this, kind)) else {
            AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI);
            return Self::onExit(w, this, false);
        };
        if w[this].m_prepFrames != 0 {
            // The special ability has fired, now continue to process it until it expires
            // if power requires recharging, lets freeze prep countdown until power is ready
            let isWaiting = Self::isPersistentAbility(w, this)
                && Self::data(w, this).m_persistenceRequiresRecharge
                && !(SpecialPowerModule::isReady(w, spm) && SpecialPowerModule::getReadyFrame(w, spm) < w.getFrame());
            if !isWaiting {
                w[this].m_prepFrames -= 1
            }
            if w[this].m_prepFrames == 0 {
                // STEP 4 -- TRIGGER (with preparation)
                Self::trigger(w, this, kind);
                w.again(move |w| {
                    if Self::isPersistentAbility(w, this) {
                        // VARIATION -- PERSISTENCE (repeats preparation)
                        Self::repeatPreparation(w, this, spm)
                    } else {
                        Self::endPreparation(w, this);
                        Self::packOrFinish(w, this, true)
                    }
                })
            } else if !Self::continuePreparation(w, this, kind) {
                // We failed so abort!
                Self::endPreparation(w, this);
                Self::packOrFinish(w, this, false)
            }
        } else if Self::isWithinStartAbilityRange(w, this) {
            w[this].m_withinStartAbilityRange = true;
            if !Self::isFacing(w, this) && Self::needToFace(w, this) {
                return Self::startFacing(w, this);
            }
            if Self::needToUnpack(w, this) {
                // STEP 2 -- UNPACK
                return Self::startUnpacking(w, this);
            }
            if w[this].m_packingState == P::STATE_UNPACKED {
                // STEP 3 -- PREPARE
                let me = me.idx();
                w.then(rank::MAKE, me, move |w| {
                    let mut w = w.be(me);
                    let this = w.mine(this.idx());
                    Self::startPreparation(&mut w, this, kind)
                });
                w.again(move |w| {
                    if w[this].m_prepFrames == 0 {
                        // STEP 4 -- TRIGGER (skipping preparation)
                        Self::trigger(w, this, kind);
                        w.again(move |w| {
                            if Self::isPersistentAbility(w, this) && Self::data(w, this).m_persistenceRequiresRecharge {
                                return Self::repeatPreparation(w, this, spm);
                            }
                            Self::endPreparation(w, this);
                            Self::packOrFinish(w, this, true)
                        })
                    }
                })
            }
        } else if AIInterface::isIdle(w, ai.idx()) {
            // STEP 1 -- APPROACH
            Self::approachTarget(w, this)
        }
    }

    /// A dead target will end our special (if we are using a target), and so will one that is ours already or that nobody sees any more.
    fn isTargetLost(w: &W, this: This, kind: SpecialPowerType) -> bool {
        let Some(target) = w.findObjectByID(w[this].m_targetID) else { return false };
        if w[target].isEffectivelyDead() || w.owner::<_, Object>(this.idx()).is_some_and(|me| isTruce(w, me, target)) {
            return true;
        }
        let isHidden = w[target].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !w[target].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
        let isPreparing = w[this].m_prepFrames != 0;
        let isOurs = w[target].m_team == w[w.me()].m_team;
        if RTS::GENERALS() {
            let captures = [T::SPECIAL_INFANTRY_CAPTURE_BUILDING, T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING, T::SPECIAL_HACKER_DISABLE_BUILDING].contains(&kind);
            return captures && isOurs;
        }
        match kind {
            // it's been captured by a colleague! we should stop.
            T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING | T::SPECIAL_HACKER_DISABLE_BUILDING => {
                isOurs || isHidden && isPreparing
            }
            T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK | T::SPECIAL_BOOBY_TRAP => isHidden && isPreparing,
            T::SPECIAL_REMOTE_CHARGES | T::SPECIAL_TIMED_CHARGES => isHidden && isPreparing && !Self::needToUnpack(w, this),
            T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES => isHidden || Object::isKindOf(w, target, KindOfType::KINDOF_STRUCTURE),
            // where'd my target go? 'Twas here just a second ago.
            T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK => isHidden,
            _ => false,
        }
    }

    /// The effect is a deed, and when it is done the rest of the turn goes on. Who owns the target now is asked there again: somebody else may have been first.
    fn trigger(w: &mut W, this: This, kind: SpecialPowerType) {
        let me = w.me().idx();
        let owner = w.findObjectByID(w[this].m_targetID).and_then(|target| w[target].m_team);
        w.then(rankOf(kind), me, move |w| {
            let mut w = w.be(me);
            let this = w.mine(this.idx());
            Self::triggerAbilityEffect(&mut w, this, kind, owner)
        })
    }
    fn repeatPreparation(w: &mut W, this: This, spm: Idx<SpecialPowerModule>) {
        w[this].m_prepFrames = Self::data(w, this).m_persistentPrepFrames;
        // tell the special power module to restart the recharge timer
        if Self::data(w, this).m_persistenceRequiresRecharge {
            w.then(rank::ORDER, w.me().idx(), move |w| SpecialPowerModule::rechargeAfterUse(w, spm))
        }
    }
    /// STEP 5 -- PACK, whose end is handled in handlePackingProcessing(), or STEP 6 -- FINISH
    fn packOrFinish(w: &mut W, this: This, success: bool) {
        if Self::needToPack(w, this) { Self::startPacking(w, this, success) } else { Self::finishAbility(w, this) }
    }

    fn initiateIntentToDoSpecialPower(w: &mut Now, this: This, power: SpecialPowerTemplateRef, target: &SpecialPowerTarget) -> bool {
        let data = Self::data(w, this);
        // Check to make sure our modules are connected.
        if !isSamePower(w, data.m_specialPowerTemplate, power) {
            return false;
        }
        let me = w.me();
        let it = &mut w[this];
        (it.m_targetID, it.m_targetPos) = (ObjectID::INVALID_ID, Coord3D::default());
        (it.m_locationCount, it.m_prepFrames, it.m_animFrames) = (0, 0, 0);
        it.m_packingState = P::STATE_PACKED;
        (it.m_facingInitiated, it.m_facingComplete, it.m_withinStartAbilityRange) = (false, false, false);
        clearConditions(w);
        if let Some(target) = target.obj {
            w[this].m_targetID = w.getID(target)
        } else if let Some(pos) = target.pos {
            w[this].m_targetPos = pos
        }
        // Clear any old AI before starting this special ability.
        let Some(ai) = w[me].m_ai else { return false };
        let ai = w.mine(ai);
        AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI);
        // Determine whether we are triggering a command (rather than executing special at location or target)
        let noTarget = target.obj.is_none() && target.pos.is_none();
        w[this].m_noTargetCommand = noTarget;
        if data.m_unpackTime == 0 || noTarget && data.m_skipPackingWithNoTarget {
            // Only unpack if we need to -- setting it to unpacked will skip step 2 in the update
            w[this].m_packingState = P::STATE_UNPACKED
        }
        w[this].m_active = true;
        // Prevent other mutually exclusive specials from running (kill them now if we're starting something else)
        let exclusive = [
            T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK,
            T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK,
            T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING,
            T::SPECIAL_REMOTE_CHARGES,
            T::SPECIAL_TIMED_CHARGES,
            T::SPECIAL_INFANTRY_CAPTURE_BUILDING,
            T::SPECIAL_BOOBY_TRAP,
        ];
        for kind in exclusive.into_iter().filter(|kind| !RTS::GENERALS() || *kind != T::SPECIAL_INFANTRY_CAPTURE_BUILDING) {
            if let Some(other) = Object::findSpecialAbilityUpdate(w, me.idx(), kind).filter(|other| *other != this.idx()) {
                let other = w.mine(other);
                Self::onExit(w, other, false)
            }
        }
        setWakeFrame(w, this, UPDATE_SLEEP_NONE);
        true
    }

    fn isPowerCurrentlyInUse(w: &W, this: Idx<Self>, command: Option<&CommandButton>) -> bool {
        let it = &w[this];
        let power = command.filter(|command| command.m_specialPower.is_some()).map(|command| rules(w).specialPower(command.m_specialPower));
        if let (Some(command), Some(power)) = (command, power)
            && power.m_type == T::SPECIAL_REMOTE_CHARGES
            && command.m_options & CommandOption::CONTEXTMODE_COMMAND.0 as u32 == 0
        {
            // This is the detonate charge button. Treat it backwards saying it's in use when we don't have any special objects (charges). That way, the button will be grayed out.
            return it.m_specialObjectEntries == 0;
        }
        Self::isInUse(it, power)
    }
    /// The same of any button but that which sets off charges
    pub fn isInUse(it: &SpecialAbilityUpdate, power: Option<&SpecialPowerTemplate>) -> bool {
        // exception for powers with zero reload time... they are ready to use immediately!
        let isOver = matches!(it.m_packingState, P::STATE_PACKING | P::STATE_PACKED) && power.is_some_and(|power| power.m_reloadTime == 0);
        it.m_packingState != P::STATE_NONE && !isOver && it.m_withinStartAbilityRange
    }

    /// Does not put the update to sleep: update() does that itself by what it returns, and nearly always it is update() that comes here.
    fn onExit(w: &mut W, this: This, cleanup: bool) {
        let data = Self::data(w, this);
        clearConditions(w);
        Self::endPreparation(w, this);
        if !data.m_specialObjectsPersistent || cleanup && !data.m_specialObjectsPersistWhenOwnerDies {
            // Delete special objects that aren't considered persistent whenever we turn off leave the special ability update.
            Self::killSpecialObjects(w, this)
        }
        let it = &mut w[this];
        (it.m_active, it.m_withinStartAbilityRange, it.m_packingState) = (false, false, P::STATE_NONE)
    }

    /// Counts down and clears the model state when finished. True while we are still packing or unpacking.
    fn handlePackingProcessing(w: &mut W, this: This) -> bool {
        if w[this].m_animFrames == 0 {
            return false;
        }
        let (data, me) = (Self::data(w, this), w.me());
        w[this].m_animFrames -= 1;
        if w[this].m_animFrames != 0 {
            // the ability to disable stealth before triggering
            if data.m_loseStealthOnTrigger && w[this].m_animFrames < data.m_preTriggerUnstealthFrames {
                unstealth(w)
            }
            return true;
        }
        // We're done, so clear the states.
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, false);
        let isPacking = w[this].m_packingState == P::STATE_PACKING;
        if w[this].m_packingState == P::STATE_UNPACKING && data.m_flipObjectAfterUnpacking || isPacking && data.m_flipObjectAfterPacking {
            let angle = w[me].getOrientation() + PI;
            setOrientation(w, angle)
        }
        if w[this].m_packingState == P::STATE_UNPACKING {
            w[this].m_packingState = P::STATE_UNPACKED
        } else if isPacking {
            // We just finished packing up, therefore we have completed our special ability.
            w[this].m_packingState = P::STATE_PACKED;
            Self::finishAbility(w, this)
        }
        isPacking
    }

    fn needToPack(w: &W, this: This) -> bool {
        let data = Self::data(w, this);
        w[this].m_packingState == P::STATE_UNPACKED && !(data.m_skipPackingWithNoTarget && w[this].m_noTargetCommand) && data.m_packTime != 0
    }
    fn needToUnpack(w: &W, this: This) -> bool {
        let data = Self::data(w, this);
        w[this].m_packingState == P::STATE_PACKED && !(data.m_skipPackingWithNoTarget && w[this].m_noTargetCommand) && data.m_unpackTime != 0
    }

    /// For so long, a little more or less
    fn animate(w: &mut W, this: This, time: u32, name: &AsciiString) {
        let factor = Self::data(w, this).m_packUnpackVariationFactor;
        let variation = w.real(1.0 - factor, 1.0 + factor);
        let animFrames = (time as Real * variation) as u32;
        w[this].m_animFrames = animFrames;
        sound(w, name);
        // Sync the animation length to the time it'll take.
        animationTakes(w, animFrames, false);
        if let Some(ai) = w[w.me()].m_ai {
            let ai = w.mine(ai);
            AIUpdateInterface::aiBusy(w, ai, CommandSourceType::CMD_FROM_AI)
        }
    }
    fn startPacking(w: &mut W, this: This, success: bool) {
        let data = Self::data(w, this);
        w[this].m_packingState = P::STATE_PACKING;
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_RAISING_FLAG, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, true);
        Self::animate(w, this, data.m_packTime, &data.m_packSound);
        if success {
            match Self::getSpecialPowerType(w, this.idx()) {
                T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING => unitSound(w, "VoiceCaptureBuildingComplete"),
                T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK => unitSound(w, "VoiceDisableVehicleComplete"),
                T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK => unitSound(w, "VoiceStealCashComplete"),
                _ => {
                    let voice = Object::getTemplate(w, w.me().idx()).getAudio(ThingTemplateAudioType::TTAUDIO_voiceTaskComplete);
                    sound(w, voice)
                }
            }
        }
    }
    fn startUnpacking(w: &mut W, this: This) {
        let data = Self::data(w, this);
        w[this].m_packingState = P::STATE_UNPACKING;
        condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, true);
        Self::animate(w, this, data.m_unpackTime, &data.m_unpackSound)
    }

    /// Is our object close enough to the target object or position? Also true if there is neither, so that the approach is left out.
    fn isWithinStartAbilityRange(w: &W, this: This) -> bool {
        // Only get within range once.
        w[this].m_withinStartAbilityRange || Self::isWithin(w, this, Self::data(w, this).m_startAbilityRange, Self::data(w, this).m_approachRequiresLOS)
    }
    /// If not, we abort the ability
    fn isWithinAbilityAbortRange(w: &W, this: This) -> bool {
        Self::isWithin(w, this, Self::data(w, this).m_abilityAbortRange, false)
    }
    fn isWithin(w: &W, this: This, limit: Real, requiresLOS: bool) -> bool {
        let me = w.me().idx();
        // Quickly convert very short range approaches to "contact" class requiring collision before stopping.
        let range = Self::data(w, this).m_startAbilityRange - PATHFIND_CELL_SIZE * 0.25;
        let range = if range > 0.0 { range } else { 0.0 };
        let (it, sphere) = (&w[this], DistanceCalculationType::FROM_BOUNDINGSPHERE_2D);
        let target = w.findObjectByID(it.m_targetID);
        let distance = if it.m_targetID != ObjectID::INVALID_ID {
            target.map_or(0.0, |target| getDistanceSquared(w, me, target, sphere))
        } else if it.m_targetPos != Coord3D::default() {
            getDistanceSquaredToPos(w, me, &it.m_targetPos, sphere)
        } else {
            return true; // No position, so this step is useless
        };
        // Check to see how far we are from the target!
        if distance > limit * limit {
            return false;
        }
        if range == 0.0 && it.m_targetID != ObjectID::INVALID_ID {
            // He has to touch it.
            let (pos, shape) = (*w[me].getPosition(), &w[me].m_geometryInfo);
            return target.is_some_and(|target| PartitionManager_iteratePotentialCollisions(w, &pos, shape, 0.0, false).contains(&target));
        }
        // Make sure we can see the target!
        // The original looks 2.5 less far than he has come near, so whoever ends just there stands beside an oil derrick for ever and never captures it. In a large battle he begins.
        let range = if w.isOptimized() { limit } else { range };
        // PartitionFilterLineOfSight: neither a hill nor a house between them
        let sees = |it: Obj| isClearLineOfSightTerrain(w, me, it) && !Pathfinder_isViewBlockedByObstacle(w, me, it);
        // The original looks for it in the cells within that range: whoever is round and reaches over a border that his own shape does not touch is not found.
        let isNear = |it: Obj| match w.isExact() {
            true => !iterateObjectsInRange(w, Around::Thing(me), range, sphere, |other| other == it).is_empty(),
            false => getDistanceSquared(w, me, it, sphere) <= range * range,
        };
        !requiresLOS || target.is_some_and(|target| isNear(target) && sees(target))
    }

    fn approachTarget(w: &mut W, this: This) {
        let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) else { return };
        let (target, pos) = (w.findObjectByID(w[this].m_targetID), w[this].m_targetPos);
        if let Some(target) = target {
            w[ai].m_ignoreObstacleID = w.getID(target);
            AIUpdateInterface::aiMoveToObject(w, ai, target, CommandSourceType::CMD_FROM_AI)
        } else if w[this].m_targetID == ObjectID::INVALID_ID && pos != Coord3D::default() {
            AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI)
        }
    }

    /// Begins the preparation of ability -- like firing off a hacker attack, or laser tracer, etc.
    fn startPreparation(w: &mut Now, this: This, kind: SpecialPowerType) {
        let (data, me) = (Self::data(w, this), w.me());
        // Set the preparation timer
        w[this].m_prepFrames = data.m_preparationFrames;
        let target = w.findObjectByID(w[this].m_targetID);
        match (kind, target) {
            (T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES, Some(target)) => {
                if let Some(laser) = Self::createSpecialObject(w, this) {
                    Self::initLaser(w, this, laser, target)
                }
            }
            (T::SPECIAL_INFANTRY_CAPTURE_BUILDING, _) => {
                if let Some(target) = target {
                    // it's been captured by a colleague! we should stop.
                    if w[target].m_team == w[me].m_team {
                        return;
                    }
                    // Whoops, it was mined.  Cancel if it is now dead.
                    if Object::checkAndDetonateBoobyTrap(w, target, Some(me.idx())) && w[target].isEffectivelyDead() {
                        return;
                    }
                }
                condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false);
                condition(w, ModelConditionFlagType::MODELCONDITION_RAISING_FLAG, true);
                animationTakes(w, data.m_preparationFrames, false);
                if let Some(target) = target {
                    // Warn the victim so he might have a chance to react!
                    evaTo(w, target, EvaMessage::EVA_BuildingBeingStolen);
                    infiltration(w, target)
                }
            }
            (
                T::SPECIAL_HACKER_DISABLE_BUILDING
                | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING
                | T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK
                | T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK,
                Some(target),
            ) => {
                if Object::getRelationship(w, me.idx(), target) == Relationship::ALLIES {
                    return;
                }
                if let Some(laser) = Self::createSpecialObject(w, this) {
                    Self::initLaser(w, this, laser, target);
                    // For the hacker this sets up the looping typing animation.
                    condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false);
                    condition(w, ModelConditionFlagType::MODELCONDITION_FIRING_A, true)
                }
                // Warn the victim so he might have a chance to react!
                if kind == T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING {
                    evaTo(w, target, EvaMessage::EVA_BuildingBeingStolen)
                }
                infiltration(w, target)
            }
            _ => {}
        }
        // Trigger the reset timer on the special power because we're officially starting it now!
        if let Some(spm) = Self::getMySPM(w, this) {
            SpecialPowerModule::markSpecialPowerTriggered(w, spm, None)
        }
        if let Some(ai) = w[me].m_ai {
            let ai = w.mine(ai);
            AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)
        }
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY, true);
        soundLoop(w, &data.m_prepSoundLoop, true)
    }

    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(w, |it: &Self| it.m_active && it.m_prepFrames != 0, |w, this| soundLoop(w, &Self::data(w, this).m_prepSoundLoop, true))
    }

    /// The laser goes from his hand, or wherever the files say, to the middle of the target.
    fn initLaser(w: &mut W, this: This, specialObject: Obj, target: Obj) {
        let me = w.me().idx();
        let bone = &Self::data(w, this).m_specialObjectAttachToBoneName;
        let start = Object::getSingleLogicalBonePosition(w, me, bone).pos;
        let end = w[target].m_geometryInfo.getCenterPosition(w[target].getPosition());
        if RTS::GENERALS() {
            // LaserUpdate::initLaser of the first game puts the thing itself between its ends, or it would not be drawn.
            let sum = start + end;
            let middle = Coord3D { x: sum.x * 0.5, y: sum.y * 0.5, z: sum.z * 0.5 };
            w.then(rank::PLACE, me, move |w| setPosition(&mut w.be(specialObject), &middle))
        }
        let (laser, from, to) = (w.getID(specialObject), w.getID(me), w.getID(target));
        show(w, Audience::Thing, Seen::Laser { laser, from, to, start, end, bone: Default::default() })
    }

    /// Updates the preparation of ability -- like recalculating tracer lines. False: it has failed.
    fn continuePreparation(w: &mut W, this: This, kind: SpecialPowerType) -> bool {
        let (data, me) = (Self::data(w, this), w.me().idx());
        // Check if we are within the abort distance, otherwise abort!
        if data.m_abilityAbortRange < SPECIAL_ABILITY_HUGE_DISTANCE && !Self::isWithinAbilityAbortRange(w, this) {
            return false;
        }
        let isCapture = matches!(kind, T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING);
        if !isCapture && !matches!(kind, T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES | T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK) {
            return true;
        }
        // Target is dead, or it's been captured by a colleague, so cancel!
        let target = w.findObjectByID(w[this].m_targetID);
        let Some(target) = target.filter(|target| Object::getRelationship(w, me, *target) != Relationship::ALLIES) else { return false };
        if !isCapture {
            let lasers: Vec<Obj> = w[this].m_specialObjectIDList.iter().filter_map(|id| w.findObjectByID(*id)).collect();
            lasers.into_iter().for_each(|laser| Self::initLaser(w, this, laser, target));
            return true;
        }
        if data.m_doCaptureFX {
            // PROCESS THE FLASHING WHILE GETTING CAPTURED FX HERE: faster and faster
            let wasOn = w[this].m_captureFlashPhase as i32 & 1 != 0;
            let increment = 1.0 - w[this].m_prepFrames as Real / data.m_preparationFrames.max(1) as Real;
            w[this].m_captureFlashPhase += perStep(w, increment / 3.0);
            if wasOn && w[this].m_captureFlashPhase as i32 & 1 == 0 {
                let (who, by) = (w.getID(target), w.getID(me));
                show(w, Audience::Thing, Seen::Flash { who, by })
            }
        }
        if kind == T::SPECIAL_INFANTRY_CAPTURE_BUILDING
            && let Some(spm) = Self::getMySPM(w, this)
        {
            // these keep resetting the recharge timer while in use. (srj) // only for infantry capture, not black lotus which resets in triggerAbilityEffect()
            w.then(rank::ORDER, me, move |w| SpecialPowerModule::rechargeAfterUse(w, spm))
        }
        true
    }

    /// After the preparation time has elapsed, this part actually triggers the desired effect of the special ability. `owner`: whose the target was when his turn began.
    fn triggerAbilityEffect(w: &mut Now, this: This, kind: SpecialPowerType, owner: Option<Idx<Team>>) {
        let (data, me) = (Self::data(w, this), w.me().idx());
        // Award experience to units for triggering the ability (optional and ini specified).
        // NOTE: Be aware of persistent abilities that call trigger over and over again!
        if data.m_awardXPForTriggering != 0 {
            ExperienceTracker::addExperiencePoints(w, me, data.m_awardXPForTriggering, true)
        }
        // Also add skill points. If unspecified, it'll use the award experience to units for triggering value.
        let skillPoints = if data.m_skillPointsForTriggering != -1 { data.m_skillPointsForTriggering } else { data.m_awardXPForTriggering };
        if let Some(player) = Object::getControllingPlayer(w, me).filter(|_| skillPoints > 0) {
            Player::addSkillPoints(w, player, skillPoints);
        }
        sound(w, &data.m_triggerSound);
        if !Self::effect(w, this, kind, owner) {
            return;
        }
        // Setting off what was placed before gives nobody away.
        let isSettingOff =
            kind == T::SPECIAL_REMOTE_CHARGES && !w[this].hasTarget() && w[this].m_specialObjectIDList.iter().any(|id| w.findObjectByID(*id).is_some());
        if data.m_loseStealthOnTrigger && !isSettingOff {
            unstealth(w)
        }
    }
    /// False: nothing has come of it.
    fn effect(w: &mut Now, this: This, kind: SpecialPowerType, owner: Option<Idx<Team>>) -> bool {
        let (data, me) = (Self::data(w, this), w.me().idx());
        let target = w.findObjectByID(w[this].m_targetID);
        // Whoops, it was mined.  Cancel if it or us is now dead.
        let isMined =
            |w: &mut Now, target: Obj| Object::checkAndDetonateBoobyTrap(w, target, Some(me)) && (w[target].isEffectivelyDead() || w[me].isEffectivelyDead());
        match kind {
            T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES => {
                let Some(ai) = w[me].m_ai else { return true };
                if let Some(target) = target.filter(|_| w[me].m_weaponSet.m_weapons[WeaponSlotType::SECONDARY_WEAPON.0 as usize].is_some()) {
                    // lock it just till the weapon is empty or the attack is "done"
                    lockWeapon(w, WeaponSlotType::SECONDARY_WEAPON);
                    let ai = w.mine(ai);
                    AIUpdateInterface::aiAttackObject(w, ai, target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
                }
            }
            // Couldn't be simpler... the special object is the bomb
            T::SPECIAL_HELIX_NAPALM_BOMB => drop(Self::createSpecialObject(w, this)),
            T::SPECIAL_TANKHUNTER_TNT_ATTACK | T::SPECIAL_TIMED_CHARGES | T::SPECIAL_BOOBY_TRAP => {
                let Some(target) = target else { return false };
                // The only way it can be booby trapped after a detonate would be if it is an allied booby trap. Regardless of why, we can't double booby trap something.
                if isMined(w, target) || kind == T::SPECIAL_BOOBY_TRAP && w[target].testStatus(ObjectStatusTypes::OBJECT_STATUS_BOOBY_TRAPPED) {
                    return false;
                }
                return Self::placeCharge(w, this, target);
            }
            T::SPECIAL_HACKER_DISABLE_BUILDING | T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK => {
                let Some(target) = target.filter(|target| Object::getRelationship(w, me, *target) != Relationship::ALLIES) else { return false };
                // Disable the target for a specified amount of time.
                let until = w.getFrame().wrapping_add(data.m_effectDuration);
                Object_setDisabledUntil(w, target, DisabledType::DISABLED_HACKED, until);
                // Small buildings get only every second cloud, which lasts twice as long.
                let isSmall = w[target].m_geometryInfo.getFootprintArea() < 300.0 && Object::isKindOf(w, target, KindOfType::KINDOF_STRUCTURE);
                if isSmall {
                    w[this].m_doDisableFXParticles = !w[this].m_doDisableFXParticles
                }
                if w[this].m_doDisableFXParticles && data.m_disableFXParticleSystem.is_some() {
                    // Numbers of the simulation, although only the drawing uses them.
                    let shape = w[target].m_geometryInfo.clone();
                    let offset = randomOffsetWithin(w, &shape);
                    let system = rules(w).TheParticleSystemManager.keyOf(data.m_disableFXParticleSystem);
                    let (who, frames) = (w.getID(target), data.m_effectDuration * if isSmall { 2 } else { 1 });
                    show(w, Audience::Thing, Seen::Particles { system, who, offset, frames })
                }
            }
            T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING => {
                let Some(target) = target else { return false };
                // it's been captured by a colleague, or by somebody who was faster! we should stop.
                if isMined(w, target) || w[target].m_team == w[me].m_team || w[target].m_team != owner {
                    return false;
                }
                // Just in case we are capturing a building which is already garrisoned by other
                if let Some(contain) = w[target].m_contain.filter(|contain| ContainModuleInterface::isGarrisonable(w, *contain)) {
                    OpenContain::removeAllContained(w, contain, true);
                    return true;
                }
                // Play the "building stolen" EVA event if the local player is the victim!
                evaTo(w, target, EvaMessage::EVA_BuildingStolen);
                let team = Object::getControllingPlayer(w, me).and_then(|player| w[player].m_defaultTeam);
                let one = frames(w, 1);
                Object::defect(w, target, team, one); // one frame of flash!
                academyOf(w, me, |it| it.m_structuresCaptured += 1);
                // only for black lotus, not infantry capture which resets in continuePreparation()
                if let Some(spm) = Self::getMySPM(w, this).filter(|_| kind == T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING) {
                    SpecialPowerModule::rechargeAfterUse(w, spm)
                }
            }
            T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK => {
                let Some(target) = target else { return false };
                // Steal a thousand cash from the other team!
                if stealCash(w, me, target, CASH_OF_A_HACK) > 0 {
                    // Play the "cash stolen" EVA event if the local player is the victim!
                    evaTo(w, target, EvaMessage::EVA_CashStolen)
                }
            }
            T::SPECIAL_REMOTE_CHARGES => {
                if target.is_some_and(|target| isMined(w, target)) {
                    return false;
                }
                if !w[this].hasTarget() {
                    // If there is no target object nor position, then we are detonating the existing charges.
                    for id in w[this].m_specialObjectIDList.clone() {
                        if let Some(bomb) = w.findObjectByID(id).and_then(|charge| Object::findModule::<StickyBombUpdate>(w, charge)) {
                            StickyBombUpdate::detonate(w, bomb) // Blow it up!!!
                        }
                    }
                    return true;
                }
                // Place a new charge.
                return target.is_some_and(|target| Self::placeCharge(w, this, target));
            }
            T::SPECIAL_DISGUISE_AS_VEHICLE => {
                if let Some(target) = target {
                    StealthUpdate_disguiseAsObject(w, me, target)
                }
            }
            _ => {}
        }
        true
    }
    fn placeCharge(w: &mut Now, this: This, target: Obj) -> bool {
        let me = w.me().idx();
        let Some(charge) = Self::createSpecialObject(w, this) else { return true };
        let Some(bomb) = Object::findModule::<StickyBombUpdate>(w, charge) else {
            Self::killSpecialObjects(w, this);
            return false;
        };
        // Setting the producer ID allows the sticky bomb update module to initialize and setup timers, etc.
        StickyBombUpdate::initStickyBomb(w, bomb, Some(target), Some(me), None);
        true
    }

    fn createSpecialObject(w: &mut Now, this: This) -> Option<Obj> {
        let (data, me) = (Self::data(w, this), w.me().idx());
        if w[this].m_specialObjectEntries == data.m_maxSpecialObjects {
            if data.m_specialObjectsPersistent {
                // We have reached the limit of persistent objects, so don't allow any more to be created. The logic that handles canDoSpecialPowerXXX should prevent this triggering.
                return None;
            }
            // We've reached our limit with non-persistent object(s), so remove them.
            Self::killSpecialObjects(w, this)
        }
        let template = findTemplate(w, &data.m_specialObjectName);
        if template.is_none() {
            return None;
        }
        let (team, pos, angle) = (w[me].m_team, *w[me].getPosition(), w[me].getOrientation());
        let specialObject = TheThingFactory_newObject(w, template, team);
        let (id, mine) = (w.getID(specialObject), w.getID(me));
        w[this].m_specialObjectIDList.push(id);
        w[this].m_specialObjectEntries += 1;
        setPosition(&mut w.be(specialObject), &pos);
        if !RTS::GENERALS() {
            setOrientation(&mut w.be(specialObject), angle)
        }
        // So we can get experience from it when it blows up (if applicable). Making us its producer would cause it to be an enemy.
        w[specialObject].m_experienceTracker.m_experienceSink = mine;
        if let Some(physics) = w[specialObject].m_physics.filter(|_| !RTS::GENERALS()) {
            let pitchRate = ::object::data::<PhysicsBehaviorModuleData>(w, physics).m_centerOfMassOffset;
            w[physics].setPitchRate(pitchRate);
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::APPLY_FRICTION2D_WHEN_AIRBORNE, false)
        }
        Some(specialObject)
    }

    fn killSpecialObjects(w: &mut W, this: This) {
        for id in std::mem::take(&mut w[this].m_specialObjectIDList) {
            if let Some(specialObject) = w.findObjectByID(id) {
                w.then(rank::DAMAGE, specialObject, move |w| TheGameLogic_destroyObject(w, specialObject))
            }
        }
        w[this].m_specialObjectEntries = 0;
        // The instant we remove the laser, reset the weaponset! lock it just till the weapon is empty or the attack is "done"
        if Self::getSpecialPowerType(w, this.idx()) == T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES {
            lockWeapon(w, WeaponSlotType::PRIMARY_WEAPON)
        }
    }
    /// Runs each frame.
    fn validateSpecialObjects(w: &mut W, this: This) {
        if w[this].m_specialObjectIDList.iter().any(|id| w.findObjectByID(*id).is_none()) {
            let left: Vec<ObjectID> = w[this].m_specialObjectIDList.iter().copied().filter(|id| w.findObjectByID(*id).is_some()).collect();
            w[this].m_specialObjectEntries = left.len() as u32;
            w[this].m_specialObjectIDList = left
        }
    }

    fn finishAbility(w: &mut W, this: This) {
        let (data, me) = (Self::data(w, this), w.me());
        (w[this].m_withinStartAbilityRange, w[this].m_packingState) = (false, P::STATE_NONE);
        // The flee range code is used only if the unit has completed a special ability against a target. If we don't have a valid target, then we don't flee -- the specific example is when Colonel Burton uses his remote charge special
        // ability. With a target, he will plant the charge then flee. Without a target, he simply detonates it without fleeing.
        let ai = w[me].m_ai.map(|ai| w.mine(ai));
        if let Some(ai) = ai {
            if data.m_fleeRangeAfterCompletion != 0.0 && w[this].hasTarget() {
                let far = |dir: Coord3D| Coord3D { x: dir.x * data.m_fleeRangeAfterCompletion, y: dir.y * data.m_fleeRangeAfterCompletion, z: 0.0 };
                let mut pos = *w[me].getPosition();
                let dir = far(w[me].getUnitDirectionVector2D());
                let sign = if data.m_flipObjectAfterUnpacking || data.m_flipObjectAfterPacking { 1.0 } else { -1.0 };
                (pos.x, pos.y) = (pos.x + sign * dir.x, pos.y + sign * dir.y);
                // Now check for mines.  Normally we are fleeing from a bomb we just planted. It is not good to run back towards the previous mine we just planted about the time it explodes. jba.
                let player = Object::getPlayerIndex(w, me.idx());
                let isMine = |w: &W, it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_MINE) && Object::getPlayerIndex(w, it) == player;
                let mine = getClosestObject(w, Around::Pos(pos), data.m_fleeRangeAfterCompletion, DistanceCalculationType::FROM_CENTER_2D, |it| isMine(w, it));
                if let Some((mine, _)) = mine {
                    let at = *w[mine].getPosition();
                    let mut dir = Coord3D { x: pos.x - at.x, y: pos.y - at.y, z: 0.0 };
                    dir.normalize();
                    let dir = far(dir);
                    pos = Coord3D { x: at.x + dir.x, y: at.y + dir.y, z: at.z }
                }
                // this is just a trick: apply a motive force (even zero!) so that AI will think we were already "moving". this causes us to go directly to the moving anim rather than popping into idle for 1 frame (srj)
                if let Some(physics) = w[me].m_physics {
                    let physics = w.mine(physics);
                    PhysicsBehavior::applyMotiveForce(w, physics, &Coord3D::default())
                }
                AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI);
                if let Some(target) = w.findObjectByID(w[this].m_targetID) {
                    w[ai].m_ignoreObstacleID = w.getID(target)
                }
            } else {
                // Clear any old AI before ending this special ability.
                AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)
            }
        }
        Self::onExit(w, this, false)
    }

    fn isFacing(w: &mut W, this: This) -> bool {
        // Something without AI always faces target...
        let Some(ai) = w[w.me()].m_ai else { return true };
        // Either the facing hasn't initiated yet, or we are complete facing.
        if w[this].m_facingComplete || !w[this].m_facingInitiated {
            return false;
        }
        // We finished facing the target, or we are still in the process of facing the target
        let isOver = AIInterface::isIdle(w, ai);
        w[this].m_facingComplete = isOver;
        !isOver
    }
    fn needToFace(w: &W, this: This) -> bool {
        // If we don't have AI, we can't face target!
        w[w.me()].m_ai.is_some() && Self::data(w, this).m_needToFaceTarget && !(w[this].m_facingInitiated && w[this].m_facingComplete)
    }
    fn startFacing(w: &mut W, this: This) {
        let me = w.me();
        let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) else { return };
        // First kill it's physics.
        AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI);
        if let Some(physics) = w[me].m_physics {
            let physics = w.mine(physics);
            PhysicsBehavior::resetDynamicPhysics(w, physics)
        }
        w[this].m_facingInitiated = true;
        let pos = w[this].m_targetPos;
        if let Some(target) = w.findObjectByID(w[this].m_targetID) {
            AIUpdateInterface::aiFaceObject(w, ai, target, CommandSourceType::CMD_FROM_AI)
        } else if pos != Coord3D::default() {
            AIUpdateInterface::aiFacePosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI)
        }
    }

    /// This looks for a special object with specified producer ID
    pub fn findSpecialObjectWithProducerID(w: &W, this: Idx<Self>, target: Obj) -> Option<Obj> {
        let id = w.getID(target);
        w[this].m_specialObjectIDList.iter().filter_map(|it| w.findObjectByID(*it)).find(|it| w[*it].m_producerID == id)
    }

    fn endPreparation(w: &mut W, this: This) {
        let (data, me) = (Self::data(w, this), w.me());
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY, false);
        soundLoop(w, &data.m_prepSoundLoop, false);
        // Based on the special that we just finished preparing (either by failure or success), do we want to keep the "special objects" created? Some specials will -- others won't.
        // Note that persistent specials will not call this until preparation is complete (not recycling).
        if matches!(
            Self::getSpecialPowerType(w, this.idx()),
            T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES
                | T::SPECIAL_HACKER_DISABLE_BUILDING
                | T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK
                | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING
                | T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK
                | T::SPECIAL_INFANTRY_CAPTURE_BUILDING
        ) {
            Self::killSpecialObjects(w, this)
        }
    }
}

/// When the effect of an ability is settled among those of all others
fn rankOf(kind: SpecialPowerType) -> Rank {
    match kind {
        // Only one can have the building.
        T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING => rank::CLAIM,
        T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK => rank::MONEY,
        T::SPECIAL_HACKER_DISABLE_BUILDING
        | T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK
        | T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES
        | T::SPECIAL_DISGUISE_AS_VEHICLE => rank::ORDER,
        _ => rank::MAKE,
    }
}
fn clearConditions(w: &mut W) {
    use ModelConditionFlagType as M;
    for each in [M::MODELCONDITION_UNPACKING, M::MODELCONDITION_PACKING, M::MODELCONDITION_FIRING_A, M::MODELCONDITION_RAISING_FLAG] {
        condition(w, each, false)
    }
}
fn unstealth(w: &mut W) {
    let me = w.me().idx();
    if w[me].m_stealth.is_some() {
        w.then(rank::ORDER, me, move |w| StealthUpdate_markAsDetected(w, me, 0))
    }
}
fn lockWeapon(w: &mut W, slot: WeaponSlotType) {
    let me = w.me();
    if w[me].m_weaponSet.m_weapons[slot.0 as usize].is_some() {
        w[me].m_weaponSet.setWeaponLock(slot, WeaponLockType::LOCKED_TEMPORARILY);
    }
}
