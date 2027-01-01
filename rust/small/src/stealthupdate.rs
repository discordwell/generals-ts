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

//! Translated to Rust and changed: StealthUpdate.cpp: hides its object, or the vehicle of its rider, and disguises the bomb truck. Its fields stand in `object`.
//!
//! How it looks to whom is the picture's: it has the three bits of its status, and as whom it is disguised.

use bitflags::DisabledMaskType;
use contain::{CaveContain, GarrisonContain};
use economy::SpawnBehavior;
use enums::*;
use math::basetype::{Coord3D, RTS};
use members::members;
use object::*;

const STEALTHED: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_STEALTHED;
const DETECTED: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_DETECTED;
const CAN_STEALTH: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_CAN_STEALTH;
const DISGUISED: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_DISGUISED;
const NEVER: u32 = 0xffff_ffff;

#[members]
impl StealthUpdate {
    const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<StealthUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let now = w.getFrame();
            let stealth = &mut w[me];
            stealth.m_stealthAllowedFrame = now.wrapping_add(data.m_stealthDelay);
            // Must be enabled manually if using disguise system (bomb truck uses)
            stealth.m_enabled = !data.m_teamDisguised;
            // Giving innate stealth units this status bit allows other code to easily check the status bit.
            if data.m_innateStealth {
                let object = w.me();
                w[object].setStatus(CAN_STEALTH, true)
            }
            // start active, since some stealths start enabled from the get-go
            constructAsleep(w, this, if data.m_grantedBySpecialPower { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE })
        }),
        update: Some(|w, this| {
            let this: Mine<StealthUpdate> = this.cast();
            Self::update(w, this);
            if w[this].m_enabled { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER }
        }),
        // Still gets called, even if held. A known fault, repaired: whoever is disabled while he is hidden is not found any more, whatever stands beside him.
        disabledTypesToProcess: Some(|w, _| if w.isOptimized() { DisabledMaskType::ALL } else { DisabledMaskType::bit(DisabledType::DISABLED_HELD.0) }),
        ..ModuleClass::of::<StealthUpdate>()
    };

    /// He can hide from now on, or no more: for so many frames, or with 0 for good.
    pub fn receiveGrant(w: &mut W, this: Mine<StealthUpdate>, active: bool, frames: u32) {
        // so bombtrucks and stuff do not get foiled by this.
        if data::<StealthUpdateModuleData>(w, this.idx()).m_teamDisguised {
            return;
        }
        let (now, me) = (w.getFrame(), w.me().idx());
        let it = &mut w[this];
        it.m_enabled = active;
        it.m_stealthAllowedFrame = if active { now } else { object::FOREVER };
        it.m_framesGranted = if active { frames } else { 0 };
        setHiding(w, CAN_STEALTH, active);
        setHiding(w, STEALTHED, active);
        if active {
            setWakeFrame(w, this, UPDATE_SLEEP_NONE)
        }
        if let Some(contain) = w[me].m_contain.filter(|contain| ContainModuleInterface::isRiderChangeContain(w, *contain))
            && let Some(rider) = ContainModuleInterface::friend_getRider(w, contain)
        {
            w.then(rank::ORDER, rider, move |w| Self::beGranted(w, rider, active, frames))
        }
    }
    /// The same for anybody, if he can hide at all
    pub fn beGranted(w: &mut Now, obj: Obj, active: bool, frames: u32) {
        if let Some(stealth) = w[obj].m_stealth {
            let mut w = w.be(obj);
            let stealth = w.mine(stealth);
            Self::receiveGrant(&mut w, stealth, active, frames)
        }
    }

    /// Whether nothing keeps him from hiding, so far as his own doing goes. `stealthOwner` is his rider, if it is the rider who hides the vehicle.
    fn couldStealth(w: &W, this: Idx<StealthUpdate>, me: Obj, stealthOwner: Obj) -> bool {
        let (data, it, now) = (data::<StealthUpdateModuleData>(w, this), &w[me], w.getFrame());
        // Extract the rules from the rider's stealthupdate module data instead of our own, because the rider determines if the container can stealth or not.
        let flags = Self::rulesOf(w, this, me, stealthOwner).map_or(data.m_stealthLevel, |his| his.m_stealthLevel);
        let has = |flag: i32| flags & flag as u32 != 0;
        // Doesn't stealth while aggressive (includes approaching), and while using a special ability (starting with preparation, which takes place after unpacking).
        if has(STEALTH_NOT_WHILE_ATTACKING) && it.testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON)
            || has(STEALTH_NOT_WHILE_USING_ABILITY) && it.testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY)
            || !w[stealthOwner].testStatus(CAN_STEALTH)
        {
            return false;
        }
        // Can't stealth if we just took damage in the last frame or two.
        if let Some(body) = Object::getActiveBody(w, me).filter(|_| has(STEALTH_NOT_WHILE_TAKING_DAMAGE)).map(|body| &w[body])
            && body.m_lastDamageTimestamp != NEVER
            && body.m_lastDamageTimestamp >= now.wrapping_sub(frames(w, 1))
            // A known fault, repaired: who is healed while he is shot at hides again.
            && (w.isOptimized() || body.m_lastDamageInfo.in_.m_damageType != DamageType::DAMAGE_HEALING)
        {
            return false;
        }
        // We need all required status or else we fail, if we have any requirements. If we have any forbidden statii, then fail
        if data.m_requiredStatus.any() && !it.m_status.testForAll(data.m_requiredStatus) || it.m_status.testForAny(data.m_forbiddenStatus) {
            return false;
        }
        // Do a quick preliminary test to see if we are restricted by firing particular weapons and we fired a shot last frame or this frame.
        if has(STEALTH_NOT_WHILE_FIRING_WEAPON) && it.testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON) {
            // Not allowed to stealth while firing ANY weapon!
            if flags as i32 & STEALTH_NOT_WHILE_FIRING_WEAPON == STEALTH_NOT_WHILE_FIRING_WEAPON {
                return false;
            }
            // Now do weapon specific checks.
            let lastFrame = now.wrapping_sub(frames(w, 1));
            let slots = [
                (STEALTH_NOT_WHILE_FIRING_PRIMARY, WeaponSlotType::PRIMARY_WEAPON),
                (STEALTH_NOT_WHILE_FIRING_SECONDARY, WeaponSlotType::SECONDARY_WEAPON),
                (STEALTH_NOT_WHILE_FIRING_TERTIARY, WeaponSlotType::TERTIARY_WEAPON),
            ];
            let hasShot = |slot| it.m_weaponSet.getWeaponInWeaponSlot(slot).is_some_and(|weapon| w[weapon].m_lastFireFrame >= lastFrame);
            if slots.into_iter().any(|(flag, slot)| has(flag) && hasShot(slot)) {
                return false;
            }
        }
        let isInside = it.m_containedBy.and_then(|container| w[container].m_contain).is_some_and(|contain| !ContainModuleInterface::isGarrisonable(w, contain));
        if !RTS::GENERALS() && isInside {
            return false;
        }
        if has(STEALTH_NOT_WHILE_RIDERS_ATTACKING)
            && let Some(contain) = it.m_contain.filter(|contain| ContainModuleInterface::isPassengerAllowedToFire(w, *contain, None))
            // isAnyRiderAttacking
            && ContainModuleInterface::getContainedItemsList(w, contain).iter().any(|rider| w[*rider].m_ai.is_some_and(|ai| isAttacking(w, ai)))
        {
            return false;
        }
        if has(STEALTH_NOT_WHILE_MOVING)
            && let Some(physics) = it.m_physics.map(|physics| &w[physics])
            && math::trig::Sqrt(physics.m_vel.lengthSqr()) > data.m_stealthSpeed
        {
            return false;
        }
        // We can't stealth because a script disabled this ability for this object!
        it.m_scriptStatus as i32 & ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNSTEALTHED.0 == 0
    }
    fn allowedToStealth(w: &mut W, this: Mine<StealthUpdate>, stealthOwner: Obj) -> bool {
        let (me, data, now) = (w.me().idx(), data::<StealthUpdateModuleData>(w, this.idx()), w.getFrame());
        // With regards to slaves that stealth with us, we need to all be stealthed or not at all. If any of the slaves can't stealth, then reveal everyone!
        if !RTS::GENERALS() && Object::isKindOf(w, me, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
            let slaves = SpawnBehavior::slaves(w, me);
            if slaves.iter().any(|slave| !Self::mayStealth(w, *slave)) {
                for slave in slaves {
                    w.then(rank::ORDER, slave, move |w| Self::beDetected(w, slave, 0))
                }
                return false;
            }
        }
        let flags = Self::rulesOf(w, this.idx(), me, stealthOwner).map_or(data.m_stealthLevel, |his| his.m_stealthLevel);
        if flags & STEALTH_ONLY_WITH_BLACK_MARKET as u32 != 0 && w[this].m_nextBlackMarketCheckFrame < now {
            // randomize timer a little incase we have a whole bunch on the same frame.
            let more = w.int(0, frames(w, 10) as i32) as u32;
            w[this].m_nextBlackMarketCheckFrame = w[this].m_nextBlackMarketCheckFrame.wrapping_add(data.m_blackMarketCheckFrames).wrapping_add(more);
            // If we can't find an active black market, then we can't stealth.
            let isMarket = |it: Obj| {
                Object::isKindOf(w, it, KindOfType::KINDOF_FS_BLACK_MARKET)
                    && !w[it].isEffectivelyDead()
                    && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                    && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
            };
            if !Object::getControllingPlayer(w, me).is_some_and(|player| Player::objects(w, player).any(isMarket)) {
                return false;
            }
        }
        Self::couldStealth(w, this.idx(), me, stealthOwner)
    }
    /// The same for somebody else, without his look for a black market
    pub fn mayStealth(w: &W, obj: Obj) -> bool {
        w[obj].m_stealth.is_some_and(|this| Self::couldStealth(w, this, obj, obj))
    }

    /// Is it me that can stealth or is it my rider? The effects go on the container in both cases.
    fn calcStealthOwner(w: &W, this: Idx<StealthUpdate>, me: Obj) -> Obj {
        let contain = w[me].m_contain.filter(|_| data::<StealthUpdateModuleData>(w, this).m_useRiderStealth);
        contain.and_then(|contain| ContainModuleInterface::getContainedItemsList(w, contain).first().copied()).unwrap_or(me)
    }
    /// What the files say of whoever hides it. None: a rider without a StealthUpdate.
    fn rulesOf<'a>(w: &W<'a>, this: Idx<StealthUpdate>, me: Obj, stealthOwner: Obj) -> Option<&'a StealthUpdateModuleData> {
        let whose = if me == stealthOwner { Some(this) } else { w[stealthOwner].m_stealth };
        whose.map(|it| data::<StealthUpdateModuleData>(w, it))
    }

    fn update(w: &mut W, this: Mine<StealthUpdate>) {
        if !w[this].m_enabled {
            return;
        }
        let (me, now, data) = (w.me().idx(), w.getFrame(), data::<StealthUpdateModuleData>(w, this.idx()));
        let stealthOwner = Self::calcStealthOwner(w, this.idx(), me);
        // The original leaves it unset for a rider without a StealthUpdate.
        let stealthDelay = Self::rulesOf(w, this.idx(), me, stealthOwner).map_or(0, |his| his.m_stealthDelay);

        // Are we disguise transitioning (either gaining or losing disguise look?)
        if Object::isKindOf(w, me, KindOfType::KINDOF_MINE) {
            // special case for mines: nobody sees them at all
        } else if w[this].m_disguiseTransitionFrames > 0 {
            w[this].m_disguiseTransitionFrames -= 1;
            let (left, gains) = (w[this].m_disguiseTransitionFrames, w[this].m_transitioningToDisguise);
            let whole = if gains { data.m_disguiseTransitionFrames } else { data.m_disguiseRevealTransitionFrames };
            if 1.0 - left as Real / whole as Real >= 0.5 && !w[this].m_disguiseHalfpointReached {
                // Switch models at the halfway point
                Self::changeVisualDisguise(w, this);
                w[this].m_disguiseHalfpointReached = true
            }
            if left == 0 && !gains {
                // We're finished removing disguise so turn off stealth update.
                w[this].m_enabled = false;
                setHiding(w, STEALTHED, false);
                setHiding(w, DETECTED, false);
                return;
            }
        } else {
            let more = w[this].m_pulsePhaseRate * (30.0 / stepsPerSecond(w) as Real);
            w[this].m_pulsePhase += more
        }

        // We're close enough to reveal ourselves
        let revealDistance = data.m_revealDistanceFromTarget;
        if revealDistance > 0.0
            && let Some(target) = w[me].m_ai.and_then(|ai| w.findObjectByID(w[ai].m_currentVictimID))
            && getDistanceSquared(w, me, target, DistanceCalculationType::FROM_CENTER_2D) <= revealDistance * revealDistance
        {
            return Self::markAsDetected(w, this, 0);
        }
        // If the object is unable to Stealth, don't bother trying.
        if RTS::GENERALS() && !w[me].testStatus(CAN_STEALTH) {
            return;
        }
        // Deal with temporary stealth. If the last AI command given was by the player... then LOSE the stealth now! Disable it now that it has officially expired.
        if w[this].m_framesGranted > 0 {
            w[this].m_framesGranted -= 1;
            let isTold = w[me].m_ai.is_some_and(|ai| w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_PLAYER);
            if isTold || w[this].m_framesGranted == 0 {
                Self::receiveGrant(w, this, false, 0)
            }
        }

        let isHeldOnly = !w[me].isDisabled() || w[me].isDisabledByType(DisabledType::DISABLED_HELD);
        if w.isOptimized() && !isHeldOnly {
            // He neither hides nor comes out by himself, but he can be found. With no crew nobody hides the vehicle.
            if w[me].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
                setHiding(w, STEALTHED, false)
            }
        } else if Self::allowedToStealth(w, this, stealthOwner) {
            // If I can stealth, don't attempt to Stealth until the timer is zero.
            if w[this].m_stealthAllowedFrame > now {
                return;
            }
            // The timer is zero, so if we aren't stealthed, do so now!
            if !w[me].testStatus(STEALTHED) {
                stealthSound(w, ThingTemplateAudioType::TTAUDIO_soundStealthOn)
            }
            setHiding(w, STEALTHED, true)
        } else {
            w[this].m_stealthAllowedFrame = now.wrapping_add(stealthDelay);
            // Who has two of these goes by the last one. In the original they come in any order, and here one behind the other in each step: what the first forbids the last does not allow again.
            if let Some(last) = w[me].m_stealth.filter(|last| !w.isExact() && *last != this.idx()) {
                let last = w.mine(last);
                w[last].m_stealthAllowedFrame = w[last].m_stealthAllowedFrame.max(now + 1)
            }
            // if you are destealthing on your own free will, play sound for all to hear
            if w[me].testStatus(STEALTHED) {
                stealthSound(w, ThingTemplateAudioType::TTAUDIO_soundStealthOn)
            }
            setHiding(w, STEALTHED, false)
        }

        // if this is the first time being detected, or clearing the detected status, play a sound
        let isDetected = w[this].m_detectionExpiresFrame > now;
        if isDetected != w[me].testStatus(DETECTED) {
            if isDetected {
                stealthSound(w, ThingTemplateAudioType::TTAUDIO_soundStealthOff)
            } else if let Some(player) = Object::getPlayerIndex(w, me) {
                // Only his own player hears that nobody sees him any more.
                let name = Object::getTemplate(w, me).getAudio(ThingTemplateAudioType::TTAUDIO_soundStealthOn).clone();
                let (who, pos) = (w.getID(me), *w[me].getPosition());
                if !name.is_empty() {
                    show(w, Audience::Player(player), Seen::Sound { name, who, pos, owner: player })
                }
            }
            setHiding(w, DETECTED, isDetected);
            // do the trick where we tell our container to recals his apparent controlling player since I may have just become either detected or undetected
            if let Some(house) = w[me].m_containedBy
                && let Some(contain) = w[house].m_contain.filter(|contain| ContainModuleInterface::isGarrisonable(w, *contain))
            {
                w.then(rank::CONTAIN, house, move |w| recalcApparentControllingPlayer(w, contain))
            }
        }
    }
    /// For so many frames, or with 0 for as long as the INI file's delay
    pub fn markAsDetected(w: &mut W, this: Mine<StealthUpdate>, numFrames: u32) {
        let (me, now) = (w.me().idx(), w.getFrame());
        let stealthOwner = Self::calcStealthOwner(w, this.idx(), me);
        // Extract the rules from the rider's stealthupdate module data instead of our own, because the rider determines if the container can stealth or not. The original leaves both unset for a rider without a StealthUpdate.
        let his = Self::rulesOf(w, this.idx(), me, stealthOwner);
        let (stealthDelay, orderIdlesToAttack) = his.map_or((0, false), |his| (his.m_stealthDelay, his.m_orderIdleEnemiesToAttackMeUponReveal));
        // If we are disguised, remove the disguise permanently!
        if w[this].m_disguiseAsTemplate.is_some() {
            Self::disguiseAsObject(w, this, None)
        }
        let until = now.wrapping_add(if numFrames == 0 { stealthDelay } else { numFrames });
        if numFrames == 0 || w[this].m_detectionExpiresFrame < until {
            w[this].m_detectionExpiresFrame = until
        }
        if orderIdlesToAttack {
            // This can't be a partitionmanager thing, because we need to know which objects can see us: of each player that considers us an enemy all units that can.
            let Some(mine) = Object::getPlayerIndex(w, me) else { return };
            let list = w.the::<PlayerList>();
            let enemies = (0..list.getPlayerCount() as u8).filter(|player| list.getRelationship(*player, mine) == Relationship::ENEMIES);
            let enemies = enemies.fold(Players::NONE, |all, player| all | Players::of(player));
            let to = *w[me].getPosition();
            if !w.isExact() {
                match w.asDeed() {
                    Some(w) => noteFoundOut(w, enemies, to),
                    None => w.then(rank::ORDER, me, move |w| noteFoundOut(w, enemies, to)),
                }
                return;
            }
            let list = w.the::<PlayerList>();
            let all = enemies.iter().flat_map(|player| Player::objects(w, list.getNthPlayer(player))).filter(|it| sees(w, *it, &to));
            for it in all.collect::<Vec<_>>() {
                w.tell(rank::ORDER, it, |w| {
                    if let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) {
                        wakeUpAndAttemptToTarget(w, ai)
                    }
                })
            }
        }
    }
    /// The same for anybody, if he can hide at all
    pub fn beDetected(w: &mut Now, obj: Obj, numFrames: u32) {
        if let Some(stealth) = w[obj].m_stealth {
            let mut w = w.be(obj);
            let stealth = w.mine(stealth);
            Self::markAsDetected(&mut w, stealth, numFrames)
        }
    }

    /// A bomb truck begins to look like the other one, or with none like itself.
    pub fn disguiseAsObject(w: &mut W, this: Mine<StealthUpdate>, target: Option<Obj>) {
        let data = data::<StealthUpdateModuleData>(w, this.idx());
        if let Some((target, player)) = target.and_then(|target| Some((target, Object::getPlayerIndex(w, target)?))) {
            let other = w[target].m_stealth.map(|stealth| (w[stealth].m_disguiseAsTemplate, w[stealth].m_disguiseAsPlayerIndex)).filter(|it| it.0.is_some());
            let (template, player) = other.unwrap_or((w[target].m_template, player as i32));
            let it = &mut w[this];
            (it.m_disguiseAsTemplate, it.m_disguiseAsPlayerIndex) = (template, player);
            // Means we are gaining disguise over time.
            (it.m_enabled, it.m_transitioningToDisguise, it.m_disguiseHalfpointReached) = (true, true, false);
            it.m_disguiseTransitionFrames = data.m_disguiseTransitionFrames;
            // Wake up so I can process!
            setWakeFrame(w, this, UPDATE_SLEEP_NONE)
        } else if w[this].m_disguised {
            let it = &mut w[this];
            (it.m_disguiseAsTemplate, it.m_disguiseAsPlayerIndex) = (ThingTemplateRef::NONE, 0);
            // Means we are losing the disguise over time.
            (it.m_transitioningToDisguise, it.m_disguiseHalfpointReached) = (false, false);
            it.m_disguiseTransitionFrames = data.m_disguiseRevealTransitionFrames
        }
    }
    /// From now on all others see what it is disguised as, or itself again. Whoever shows it asks m_disguised, and has the sound and the effect for it.
    fn changeVisualDisguise(w: &mut W, this: Mine<StealthUpdate>) {
        let me = w.me();
        let begins = w[this].m_disguiseAsTemplate.is_some();
        if !begins && w[this].m_disguiseAsPlayerIndex == -1 {
            return;
        }
        if let Some(physics) = w[me].m_physics.map(|physics| w.mine(physics)) {
            PhysicsBehavior::resetDynamicPhysics(w, physics)
        }
        if !begins {
            w[this].m_disguiseAsPlayerIndex = -1
        }
        w[this].m_disguised = begins;
        if !RTS::GENERALS() {
            setHiding(w, DISGUISED, begins);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_DISGUISED, begins)
        }
        if begins {
            let me = me.idx();
            w.then(rank::SHOWN, me, move |w| academyOf(w, me, |it| it.m_vehiclesDisguised += 1))
        }
    }
    /// As whose thing it is seen by others, when it is disguised
    pub fn getDisguisedPlayerIndex(w: &W, obj: Obj) -> Option<u8> {
        w[obj].m_stealth.filter(|stealth| w[*stealth].m_disguiseAsTemplate.is_some()).map(|stealth| w[stealth].m_disguiseAsPlayerIndex as u8)
    }
}

/// Of Object::setStatus: when any of the three key status bits for stealth go on or off, then handle partition updates for vision.
fn setHiding(w: &mut W, bit: ObjectStatusTypes, set: bool) {
    let me = w.me();
    if w[me].testStatus(bit) == set {
        return;
    }
    w[me].setStatus(bit, set);
    if bit != CAN_STEALTH && Object::getTemplate(w, me.idx()).m_shroudRevealToAllRange > 0.0 {
        let me = me.idx();
        w.then(rank::COUNT, me, move |w| Object_handlePartitionCellMaintenance(w, me))
    }
}
fn stealthSound(w: &mut W, which: ThingTemplateAudioType) {
    let name = Object::getTemplate(w, w.me().idx()).m_audioarray[which.0 as usize].clone();
    sound(w, &name)
}
/// AIUpdateInterface::isAttacking: a state that it is in, or an attack inside of it
fn isAttacking(w: &W, ai: Idx<AIUpdateInterface>) -> bool {
    w[ai].getCurrentStateID() == object::INVALID_STATE_ID
        || !w[ai].hidesItsAttack() && w.owner::<_, Object>(ai).is_some_and(|it| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING))
}
/// A Stinger Site whose soldiers cannot hide asks for each of them in each step, and a mine for each who finds it. So they are only noted, and all who see one of them are looked for at once when the orders of this batch are given.
fn noteFoundOut(w: &mut Now, players: Players, to: Coord3D) {
    let all = &mut w.the_mut::<GameLogic>().m_foundOut;
    all.push((players, to));
    if all.len() == 1 {
        let me = w.me().idx();
        w.then(rank::ORDER, me, wakeWhoSees)
    }
}
/// These places by the squares of the map in which they lie
struct Places {
    /// Where those of each square begin
    first: Vec<u32>,
    all: Vec<(Players, Coord3D)>,
}
impl Places {
    /// Hardly anybody sees farther, so it is enough to look at his square and those around it.
    const SQUARE: Real = 600.0;
    /// So many squares along each side; what lies beyond belongs to the last ones.
    const SIDE: usize = 32;

    fn square(x: Real) -> usize {
        ((x / Self::SQUARE) as usize).min(Self::SIDE - 1)
    }
    fn of(mut all: Vec<(Players, Coord3D)>) -> Places {
        let squareOf = |(_, at): &(Players, Coord3D)| Self::square(at.x) * Self::SIDE + Self::square(at.y);
        all.sort_by_key(squareOf);
        let first = (0..=Self::SIDE * Self::SIDE).map(|square| all.partition_point(|it| squareOf(it) < square) as u32).collect();
        Places { first, all }
    }
    /// All that lie so near to somebody, and a few more
    fn near(&self, from: &Coord3D, far: Real) -> impl Iterator<Item = &(Players, Coord3D)> {
        let (x, y) = (Self::square(from.x), Self::square(from.y));
        let (x, y) = match far < Self::SQUARE {
            true => (x.saturating_sub(1)..(x + 2).min(Self::SIDE), y.saturating_sub(1)..(y + 2).min(Self::SIDE)),
            false => (0..Self::SIDE, 0..Self::SIDE),
        };
        x.flat_map(move |x| &self.all[self.first[x * Self::SIDE + y.start] as usize..self.first[x * Self::SIDE + y.end] as usize])
    }
}
fn wakeWhoSees(w: &mut Now) {
    /// So many of all things are asked together.
    const PIECE: usize = 256;
    let places = Places::of(std::mem::take(&mut w.the_mut::<GameLogic>().m_foundOut));
    let count = w.the::<GameLogic>().objects.len();
    let isCalled = |w: &W, it: Obj| {
        let row = &w[it];
        let Some((ai, player)) = row.m_ai.zip(Object::getPlayerIndex(w, it)) else { return false };
        places.near(row.getPosition(), row.m_visionRange).any(|(players, to)| players.has(player) && sees(w, it, to)) && AIInterface::isIdle(w, ai)
    };
    let found = w.ask_each(count.div_ceil(PIECE), |w, piece| {
        let objects = &w.the::<GameLogic>().objects[piece * PIECE..count.min((piece + 1) * PIECE)];
        objects.iter().copied().filter(|it| isCalled(w, *it)).collect::<Vec<Obj>>()
    });
    for it in found.into_iter().flatten() {
        if let Some(ai) = w[it].m_ai {
            let mut him = w.be(it);
            let ai = him.mine(ai);
            wakeUpAndAttemptToTarget(&mut him, ai)
        }
    }
}
/// AIUpdateInterface::wakeUpAndAttemptToTarget
fn wakeUpAndAttemptToTarget(w: &mut W, ai: Mine<AIUpdateInterface>) {
    if AIInterface::isIdle(w, ai.idx()) {
        let now = w.getFrame();
        (w[ai].m_nextMoodCheckTime, w[ai].m_randomlyOffsetMoodCheck) = (now, true)
    }
}
/// Who seems to own the house, by whether those inside are seen
fn recalcApparentControllingPlayer(w: &mut Now, contain: Idx<OpenContain>) {
    if let Some(house) = contain.down::<GarrisonContain>() {
        GarrisonContain::recalcApparentControllingPlayer(w, house)
    } else if let Some(cave) = contain.down::<CaveContain>() {
        CaveContain::recalcApparentControllingPlayer(w, cave)
    }
}
