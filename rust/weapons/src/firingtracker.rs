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

//! Translated to Rust and changed: FiringTracker.cpp: how often somebody has shot at the same thing, and what comes of that: he fires faster and faster, cools down again, and loads his weapon when he is idle.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use members::members;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FiringTracker : UpdateModule, version 1 {
        /// How many times I have shot at the same thing
        m_consecutiveShots: i32, save;
        /// The thing I have shot so many times
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        /// This is the frame I should cool down at, and is pushed back every time a shot is fired
        m_frameToStartCooldown: u32, save;
        /// Even more than AutoReload, this means it will pre-emptively reload instead of event triggering a delay after the last shot
        m_frameToForceReload: u32, state;
        /// if sound is looping, frame to stop looping it (or zero if not looping)
        m_frameToStopLoopingSound: u32, state;
        /// Its name
        m_loopingSound: AsciiString, state;
    }
}
class!(FiringTracker = classes::FIRING_TRACKER, private, is UpdateModule BehaviorModule);

impl FiringTracker {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| w[own::<Self>(this)].setFirstFrame(UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // needs to have its update run after all "normal" user update modules
        phase: Some(world::PHASE_FINAL),
        // this is never disabled, since we want disabled things to continue to slowly "spin down"... (srj)
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };
}
type Bonus = WeaponBonusConditionType;
type Flag = ModelConditionFlagType;

/// The tracker of whose turn it is
fn tracker(w: &W) -> Option<Mine<FiringTracker>> {
    let more = w.mine(w[w.me()].m_more?);
    w[more].m_firingTracker.and_then(|module| w.down(module)).map(|it| w.mine(it))
}
fn has(w: &W, wst: Bonus) -> bool {
    w[w.me()].testWeaponBonusCondition(wst)
}
fn change(w: &mut W, wst: Bonus, set: bool) {
    if has(w, wst) != set {
        Object::changeWeaponBonusCondition(w, wst, set)
    }
}

#[members]
impl FiringTracker {
    /// Of whose turn it is: how often it has shot at this one now
    pub fn getNumConsecutiveShotsAtVictim(w: &W, victim: Option<Obj>) -> i32 {
        match (tracker(w), victim) {
            (Some(this), Some(victim)) if w[this].m_victimID == w.getID(victim) => w[this].m_consecutiveShots,
            _ => 0, // this function is for asking about shots at a victim
        }
    }

    /// Owner just fired this weapon at this Object
    pub fn shotFired(w: &mut W, weaponFired: Mine<Weapon>, victimID: ObjectID) {
        let Some(this) = tracker(w) else { return };
        let (now, t) = (w.getFrame(), Weapon::template(w, weaponFired.idx()));
        // We shoot faster at guys marked thusly. A ground shot or the lack of the status on the target will clear this
        let victim = w.findObjectByID(victimID); // May be null for ground shot
        let isMarked = victim.is_some_and(|it| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_FAERIE_FIRE));
        change(w, Bonus::WEAPONBONUSCONDITION_TARGET_FAERIE_FIRE, isMarked);

        let (nextShot, isRepaired, nextRest) = (w[weaponFired].m_whenWeCanFireAgain, w.isOptimized(), Object::getNextRest(w));
        let it = &mut w[this];
        // Shooting at the same guy. Switching targets within the coast time is valid, and we will not spin down. Or start the count over for the new guy
        it.m_consecutiveShots = if victimID == it.m_victimID || now < it.m_frameToStartCooldown { it.m_consecutiveShots + 1 } else { 1 };
        it.m_victimID = victimID;
        // Push back the time that we should force a reload with each shot
        if isRepaired {
            it.m_frameToForceReload = nextRest
        } else if t.m_autoReloadWhenIdleFrames > 0 {
            it.m_frameToForceReload = now + t.m_autoReloadWhenIdleFrames
        }
        it.m_frameToStartCooldown = if t.m_continuousFireCoastFrames != 0 { nextShot.wrapping_add(t.m_continuousFireCoastFrames) } else { 0 };
        let shots = it.m_consecutiveShots;

        let (shotsNeededOne, shotsNeededTwo) = (t.m_continuousFireOneShotsNeeded, t.m_continuousFireTwoShotsNeeded);
        if has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN) {
            // Can either go up or down from here.
            if shots < shotsNeededOne {
                Self::coolDown(w, this)
            } else if shots > shotsNeededTwo {
                Self::speedUp(w)
            }
        } else if has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST) {
            // Only place I can go here from here is all the way down
            if shots < shotsNeededTwo {
                Self::coolDown(w, this)
            }
        } else if shots > shotsNeededOne {
            // Check to go up
            Self::speedUp(w)
        }

        if t.m_fireSoundLoopTime != 0 {
            if w[this].m_frameToStopLoopingSound == 0 {
                w[this].m_loopingSound = t.m_fireSound.clone()
            }
            w[this].m_frameToStopLoopingSound = now + t.m_fireSoundLoopTime;
            // If the sound has stopped playing, then we need to re-add it.
            let (who, name) = (w.getID(w.me().idx()), w[this].m_loopingSound.clone());
            if !name.is_empty() {
                show(w, Audience::Thing, Seen::Once { name, who })
            }
        } else {
            Self::stopLoopingSound(w, this);
            sound(w, &t.m_fireSound)
        }
        let sleep = Self::calcTimeToSleep(w, this);
        w.awaken(this, now + sleep)
    }

    /// See if spin down is needed because we haven't shot in a while
    pub fn update(w: &mut W, this: Mine<FiringTracker>) -> SleepTime {
        let now = w.getFrame();
        // I have been idle long enough that I should reload, so I do not hang around with a near empty clip forever.
        if w[this].m_frameToForceReload != 0 && now >= w[this].m_frameToForceReload {
            let isRepaired = w.isOptimized();
            if isRepaired {
                Object::reloadRestedAmmo(w)
            } else {
                Object::reloadAllAmmo(w, true)
            }
            w[this].m_frameToForceReload = if isRepaired { Object::getNextRest(w) } else { 0 }
        }
        if now >= w[this].m_frameToStopLoopingSound {
            Self::stopLoopingSound(w, this)
        }
        // If it has been too long since I fired.  I have to start over.
        if w[this].m_frameToStartCooldown != 0 && now > w[this].m_frameToStartCooldown {
            let second = frames(w, LOGICFRAMES_PER_SECOND);
            w[this].m_frameToStartCooldown = now + second;
            Self::coolDown(w, this); // if this is the coolest call to cooldown, it will set m_frameToStartCooldown to zero
            return second;
        }
        Self::calcTimeToSleep(w, this)
    }

    /// In the original it goes on for ever when a weapon without such a sound shoots before the time is over.
    fn stopLoopingSound(w: &mut W, this: Mine<FiringTracker>) {
        if w[this].m_frameToStopLoopingSound != 0 {
            w[this].m_frameToStopLoopingSound = 0;
            let name = std::mem::take(&mut w[this].m_loopingSound);
            soundLoop(w, &name, false)
        }
    }

    /// Figure out the longest amount of time we can sleep as unneeded
    fn calcTimeToSleep(w: &W, this: Mine<FiringTracker>) -> SleepTime {
        // If all the timers are off, then we aren't needed at all. Otherwise, we need to wake up to service the shortest timer
        let (now, it) = (w.getFrame(), &w[this]);
        let timers = [it.m_frameToStopLoopingSound, it.m_frameToStartCooldown, it.m_frameToForceReload];
        timers.into_iter().filter(|when| *when != 0).map(|when| if when <= now { UPDATE_SLEEP_NONE } else { when - now }).min().unwrap_or(UPDATE_SLEEP_FOREVER)
    }

    /// I've qualified for an increase in my Object flag status. These flags are exclusive, not cumulative
    fn speedUp(w: &mut W) {
        let me = w.me();
        if has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST) {
            return;
        }
        let isFast = has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN);
        if isFast {
            unitSound(w, "VoiceRapidFire")
        }
        change(w, if isFast { Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST } else { Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN }, true);
        change(w, if isFast { Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN } else { Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST }, false);
        let seen = &mut w[me].m_modelCondition;
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_FAST, isFast);
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_MEAN, !isFast);
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_SLOW, false)
    }

    /// I need to slow down because it has been too long since I fired.
    fn coolDown(w: &mut W, this: Mine<FiringTracker>) {
        let me = w.me();
        let isSpinning = has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST) || has(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN);
        // Straight to zero from wherever it is
        change(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST, false);
        change(w, Bonus::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN, false);
        let seen = &mut w[me].m_modelCondition;
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_FAST, false);
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_MEAN, false);
        seen.set(Flag::MODELCONDITION_CONTINUOUS_FIRE_SLOW, isSpinning);
        let it = &mut w[this];
        if !isSpinning {
            it.m_frameToStartCooldown = 0 // we stop, now
        }
        // Start everything over
        it.m_consecutiveShots = 0;
        it.m_victimID = ObjectID::INVALID_ID
    }
}
