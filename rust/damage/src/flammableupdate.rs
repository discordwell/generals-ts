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

//! Translated to Rust and changed: FlammableUpdate.cpp: what has been burnt enough catches fire, is hurt by it every so often, and is burnt out after a while.

use crate::*;
use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersionOf};

fields! {
    #[derive(Clone)]
    pub struct FlammableUpdate : UpdateModule, state {
        m_status: FlammabilityStatusType = FlammabilityStatusType::FS_NORMAL, state;
        m_aflameEndFrame: u32, state;
        m_burnedEndFrame: u32, state;
        m_damageEndFrame: u32, state;
        m_flameDamageLimit: Real, state;
        m_lastFlameDamageDealt: u32, state;
        /// Not in the original, a repaired fault: who lit it has the credit for what burns down. Only games by the rules Optimized have it, and save it behind the rest as a second version.
        m_flameSource: ObjectID, state;
        m_audioHandle: u32, state;
    }
}
impl Snapshot for FlammableUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersionOf(xfer, if self.m_flameSource == ObjectID::INVALID_ID { 1 } else { 2 }, 2)?;
        Snapshot::xfer(&mut self.base, xfer)?;
        self.m_status.xfer(xfer)?;
        self.m_aflameEndFrame.xfer(xfer)?;
        self.m_burnedEndFrame.xfer(xfer)?;
        self.m_damageEndFrame.xfer(xfer)?;
        self.m_flameDamageLimit.xfer(xfer)?;
        self.m_lastFlameDamageDealt.xfer(xfer)?;
        if version < 2 { Ok(()) } else { self.m_flameSource.xfer(xfer) }
    }
}
// Shared: a fire beside it asks whether it would burn.
class!(FlammableUpdate = classes::FLAMMABLE_UPDATE, shared, is UpdateModule BehaviorModule);

impl FlammableUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FlammableUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_flameDamageLimit = data.m_flameDamageLimitData;
            constructAsleep(w, this, UPDATE_SLEEP_FOREVER)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDamage: Some(|w, this, damageInfo| Self::onDamage(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    /// Damage has been dealt, this is an opportunity to react to that damage
    fn onDamage(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        if damageInfo.in_.m_damageType != DamageType::DAMAGE_FLAME && damageInfo.in_.m_damageType != DamageType::DAMAGE_PARTICLE_BEAM {
            return;
        }
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let (d, now) = (data::<FlammableUpdateModuleData>(w, this), w.getFrame());
        if now.wrapping_sub(d.m_flameDamageExpirationDelay) > w[this].m_lastFlameDamageDealt {
            // If it has been a long time since our last flame damage, reset the threshold
            w[this].m_flameDamageLimit = d.m_flameDamageLimitData
        }
        w[this].m_lastFlameDamageDealt = now;
        if w.isOptimized() {
            w[this].m_flameSource = damageInfo.in_.m_sourceID
        }
        if !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_AFLAME) && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_BURNED) {
            // If I'm not on fire, and I haven't burned up, see if I should try to catch fire.
            w[this].m_flameDamageLimit -= damageInfo.out.m_actualDamageDealt;
            if w[this].m_flameDamageLimit <= 0.0 {
                Self::tryToIgnite(w, me, this)
            }
        }
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<FlammableUpdateModuleData>(w, this.idx()), w.getFrame(), w.me());
        let isDue = |frame: u32| frame != 0 && now >= frame;
        if isDue(w[this].m_damageEndFrame) {
            w[this].m_damageEndFrame = now + d.m_aflameDamageDelay;
            // doAflameDamage. The reference takes INVALID_ID for the source until the first flame damage that I take, so also for the first damage after a neighbour has lit me.
            let (obj, source) = (me.idx(), w[this].m_flameSource);
            let damage = DamageInfoInput {
                m_damageType: DamageType::DAMAGE_FLAME,
                m_deathType: DeathType::DEATH_BURNED,
                m_sourceID: if source == ObjectID::INVALID_ID { w.getID(obj) } else { source },
                m_amount: d.m_aflameDamageAmount as Real,
                ..Default::default()
            };
            hit(w, obj, damage)
        }
        if isDue(w[this].m_burnedEndFrame) {
            // So this status is set, but I am still aflame on an independent timer.
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_BURNED, true);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_SMOLDERING, true)
        }
        if isDue(w[this].m_aflameEndFrame) {
            // This is the important one.  I am no longer on fire. If I am burned, then I will never catch fire again. Otherwise I am free to burn again.
            let isBurned = w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_BURNED);
            w[this].m_status = if isBurned { FlammabilityStatusType::FS_BURNED } else { FlammabilityStatusType::FS_NORMAL };
            soundLoop(w, &d.m_burningSoundName, false);
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_AFLAME, false);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_AFLAME, false)
        }
        w[this].calcSleepTime(now)
    }
    fn calcSleepTime(&self, now: u32) -> SleepTime {
        if self.m_status != FlammabilityStatusType::FS_AFLAME || self.m_aflameEndFrame <= now {
            return UPDATE_SLEEP_FOREVER;
        }
        // The soonest of them, as a count of frames
        [self.m_burnedEndFrame, self.m_damageEndFrame].into_iter().filter(|it| *it > now).fold(self.m_aflameEndFrame, u32::min) - now
    }

    /// How it burns can be heard.
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_status == FlammabilityStatusType::FS_AFLAME,
            |w, this| soundLoop(w, &data::<FlammableUpdateModuleData>(w, this.idx()).m_burningSoundName, true),
        )
    }

    /// FireSpreadUpdate uses this too.  It is up to me to decide if I am burnable
    pub fn tryToIgnite(w: &mut Now, me: Obj, this: Idx<Self>) {
        deed!(w, FlammableUpdate.tryToIgnite, me);
        if !w[this].wouldIgnite() {
            return;
        }
        let (d, now) = (data::<FlammableUpdateModuleData>(w, this), w.getFrame());
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_AFLAME, true);
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_AFLAME, true);
        soundLoop(&mut w.be(me), &d.m_burningSoundName, true);
        FireSpreadUpdate::startFireSpreading(w, me);
        let after = |delay: u32| if delay != 0 { now + delay } else { 0 };
        let it = &mut w[this];
        it.m_status = FlammabilityStatusType::FS_AFLAME;
        it.m_aflameEndFrame = now + d.m_aflameDuration;
        (it.m_burnedEndFrame, it.m_damageEndFrame) = (after(d.m_burnedDelay), after(d.m_aflameDamageDelay));
        let sleep = it.calcSleepTime(now);
        sleepOf(w, me, this, sleep)
    }
    /// Since we need to cheat sometimes and light something directly, ask if this would light
    pub fn wouldIgnite(&self) -> bool {
        self.m_status == FlammabilityStatusType::FS_NORMAL
    }
}
