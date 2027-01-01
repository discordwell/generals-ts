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

//! Translated to Rust and changed: PoisonedBehavior.cpp: whoever has been poisoned is hurt again and again for a while, until somebody heals him.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersionOf};

fields! {
    #[derive(Clone)]
    pub struct PoisonedBehavior : UpdateModule, state {
        m_poisonDamageFrame: u32, state;
        m_poisonOverallStopFrame: u32, state;
        m_poisonDamageAmount: Real, state;
        m_deathType: DeathType = DeathType::DEATH_POISONED, state;
        /// Not in the original, a repaired fault: whose poison it is. Only games by the rules Optimized have it, and save it behind the rest as a third version.
        m_poisonSource: ObjectID, state;
    }
}
impl Snapshot for PoisonedBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersionOf(xfer, if self.m_poisonSource == ObjectID::INVALID_ID { 2 } else { 3 }, 3)?;
        Snapshot::xfer(&mut self.base, xfer)?;
        self.m_poisonDamageFrame.xfer(xfer)?;
        self.m_poisonOverallStopFrame.xfer(xfer)?;
        self.m_poisonDamageAmount.xfer(xfer)?;
        if version >= 2 {
            self.m_deathType.xfer(xfer)?
        }
        if version < 3 { Ok(()) } else { self.m_poisonSource.xfer(xfer) }
    }
}
class!(PoisonedBehavior = classes::POISONED_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl PoisonedBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // we should still poison disabled things
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        onDamage: Some(|w, this, damageInfo| {
            if damageInfo.in_.m_damageType == DamageType::DAMAGE_POISON {
                Self::startPoisonedEffects(w, own(this), damageInfo)
            }
        }),
        onHealing: Some(|w, this, _| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            {
                let mut me = w.be(me);
                let mine = me.mine(own::<Self>(this));
                Self::stopPoisonedEffects(&mut me, mine)
            }
            sleepOf(w, me, own::<Self>(this), UPDATE_SLEEP_FOREVER)
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<PoisonedBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me().idx());
        // we aren't poisoned, so nevermind
        if w[this].m_poisonOverallStopFrame == 0 {
            return UPDATE_SLEEP_FOREVER;
        }
        if w[this].m_poisonDamageFrame != 0 && now >= w[this].m_poisonDamageFrame {
            // If it is time to do damage, then do it and reset the damage timer
            let damage = DamageInfoInput {
                m_amount: w[this].m_poisonDamageAmount,
                m_damageType: DamageType::DAMAGE_UNRESISTABLE, // Not poison, as that will infect us again
                m_damageFXOverride: DamageType::DAMAGE_POISON, // but this will ensure that the right effect is played
                m_deathType: w[this].m_deathType,
                m_sourceID: w[this].m_poisonSource,
                ..Default::default()
            };
            hit(w, me, damage);
            w[this].m_poisonDamageFrame = now + d.m_poisonDamageIntervalData
        }
        // If we are now at zero we need to turn off our special effects... unless the poison killed us, then we continue to be a pulsating toxic pus ball
        if w[this].m_poisonOverallStopFrame != 0 && now >= w[this].m_poisonOverallStopFrame {
            w.again(move |w| {
                if !w[me].isEffectivelyDead() {
                    Self::stopPoisonedEffects(w, this)
                }
            })
        }
        w[this].calcSleepTime(now)
    }
    fn calcSleepTime(&self, now: u32) -> SleepTime {
        if self.m_poisonOverallStopFrame == 0 || self.m_poisonOverallStopFrame == now {
            return UPDATE_SLEEP_FOREVER;
        }
        // frameToSleepTime
        let soonest = self.m_poisonDamageFrame.min(self.m_poisonOverallStopFrame);
        if soonest > now { soonest - now } else { UPDATE_SLEEP_NONE }
    }

    fn startPoisonedEffects(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let (d, now) = (data::<PoisonedBehaviorModuleData>(w, this), w.getFrame());
        let source = if w.isOptimized() { damageInfo.in_.m_sourceID } else { ObjectID::INVALID_ID };
        let it = &mut w[this];
        it.m_poisonSource = source;
        // We are going to take the damage dealt by the original poisoner every so often for a while.
        it.m_poisonDamageAmount = damageInfo.out.m_actualDamageDealt;
        it.m_poisonOverallStopFrame = now + d.m_poisonDurationData;
        // If we are getting re-poisoned, don't reset the damage counter if running, but do set it if unset
        let next = now + d.m_poisonDamageIntervalData;
        it.m_poisonDamageFrame = if it.m_poisonDamageFrame != 0 { it.m_poisonDamageFrame.min(next) } else { next };
        it.m_deathType = damageInfo.in_.m_deathType;
        let sleep = it.calcSleepTime(now);
        seen::tint(&mut w.be(me), TintStatus::TINT_STATUS_POISONED, true);
        sleepOf(w, me, this, sleep)
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(w, |it: &Self| it.m_poisonOverallStopFrame != 0, |w, _| seen::tint(w, TintStatus::TINT_STATUS_POISONED, true))
    }
    fn stopPoisonedEffects(w: &mut W, this: Mine<Self>) {
        if w[this].m_poisonOverallStopFrame != 0 {
            seen::tint(w, TintStatus::TINT_STATUS_POISONED, false)
        }
        let it = &mut w[this];
        (it.m_poisonDamageFrame, it.m_poisonOverallStopFrame, it.m_poisonDamageAmount) = (0, 0, 0.0);
        it.m_poisonSource = ObjectID::INVALID_ID
    }
}
