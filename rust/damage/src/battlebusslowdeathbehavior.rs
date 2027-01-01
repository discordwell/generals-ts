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

//! Translated to Rust and changed: BattleBusSlowDeathBehavior.cpp: a battle bus dies twice. The first time it is thrown into the air, its passengers are hurt, and it stands where it lands as a hulk from which they go on shooting. An empty
//! hulk dies after a while.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use moving::PhysicsBehaviorMembers;
use object::*;

/// Check for colliding with the ground only after this long, to prevent hitting on the way up. Frames
const GROUND_CHECK_DELAY: i32 = 10;
/// Check for empty hulk every this often instead of every frame
const EMPTY_HULK_CHECK_DELAY: i32 = 15;

fields! {
    #[derive(Clone)]
    pub struct BattleBusSlowDeathBehavior : SlowDeathBehavior, version 1 {
        /// Flag set by onDie that prevents the alternate processing caused by beginSlowDeath.
        m_isRealDeath: bool, save;
        /// Flag that controls lifetime of alternate processing.  Prevented by RealDeath flag.
        m_isInFirstDeath: bool, save;
        /// Don't check for bouncing until at least here.
        m_groundCheckFrame: u32, save;
        /// If non zero, kill us with Penalty damage at this frame
        m_penaltyDeathFrame: u32, save;
    }
}
class!(BattleBusSlowDeathBehavior = classes::BATTLE_BUS_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl BattleBusSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| {
            let me = own::<Self>(this);
            // Set beforehand because onDie could result in picking us to beginSlowDeath, and clear this incase we died while in the alternate death
            (w[me].m_isRealDeath, w[me].m_isInFirstDeath) = (true, false);
            SlowDeathBehavior::onDie(w, me.up(), damageInfo)
        }),
        beginSlowDeath: Some(|w, this, damageInfo| Self::beginSlowDeath(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    fn beginSlowDeath(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        if w[this].m_isRealDeath {
            // If a real death, we aren't allowed to do anything
            return SlowDeathBehavior::beginSlowDeath(w, me, this.up(), damageInfo);
        }
        // We can intercept and do our extra slow death if this is not from a real onDie
        let d = data::<BattleBusSlowDeathBehaviorModuleData>(w, this);
        w[this].m_isInFirstDeath = true;
        w[this].m_groundCheckFrame = w.getFrame() + frames(w, GROUND_CHECK_DELAY);
        // First do the special effects
        burst(w, me, d.m_fxStartUndeath, d.m_oclStartUndeath);
        // Then stop what we were doing, then stop physically, then get chucked in the air
        {
            let mut w = w.be(me);
            stopMoving(&mut w);
            if let Some(physics) = w[me].m_physics {
                let physics = w.mine(physics);
                PhysicsBehavior::applyShock(&mut w, physics, &Coord3D { x: 0.0, y: 0.0, z: d.m_throwForce });
                PhysicsBehavior::applyRandomRotation(&mut w, physics)
            }
        }
        // And finally hit those inside for some damage
        if let Some(contain) = w[me].m_contain {
            ContainModuleInterface::processDamageToContained(w, contain, d.m_percentDamageToPassengers)
        }
        sleepOf(w, me, this, UPDATE_SLEEP_NONE)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<BattleBusSlowDeathBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me());
        if w[this].m_isInFirstDeath {
            // First death means we are doing our throw up in the air conversion
            if w[this].m_groundCheckFrame < now && !Object::isAboveTerrain(w, me.idx()) {
                // We're done since we hit the ground
                w[this].m_isInFirstDeath = false;
                burstLater(w, d.m_fxHitGround, d.m_oclHitGround);
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_SECOND_LIFE, true);
                // And stop us forever: doing anything again (could try to move while in air), and physically again
                stopMoving(w);
                hold(w);
                // We can only sleep if we don't have to watch out for being empty.
                if d.m_emptyHulkDestructionDelay == 0 {
                    return UPDATE_SLEEP_FOREVER;
                }
            }
            return UPDATE_SLEEP_NONE; // since we are waiting to be able to check for ground collision, or check for empty as soon as possible
        }
        if w[this].m_isRealDeath {
            return SlowDeathBehavior::update(w, this.up());
        }
        // If neither death is active, we must be awake to check for emptiness. Safety, no need to be awake if no special case to wait for
        let Some(contain) = w[me].m_contain else { return UPDATE_SLEEP_FOREVER };
        let (isEmpty, wait) = (w[contain].getContainCount() == 0, frames(w, EMPTY_HULK_CHECK_DELAY));
        if w[this].m_penaltyDeathFrame == 0 {
            // We are not marked for death, so see if we should be
            if isEmpty {
                w[this].m_penaltyDeathFrame = now + d.m_emptyHulkDestructionDelay
            }
        } else if !isEmpty {
            // We have been timed for death, and have re-filled first
            w[this].m_penaltyDeathFrame = 0
        } else if now > w[this].m_penaltyDeathFrame {
            // No salvation, the timer is up to be killed.  Penalty prevents effects, Extra 4 prevents this die module from recalling. Can't use Suicided death because a Terrorist actually inflicts Suicide deaths on others.
            let me = me.idx();
            w.then(rank::DAMAGE, me, move |w| Object::killBy(w, me, DamageType::DAMAGE_PENALTY, DeathType::DEATH_EXTRA_4));
            return UPDATE_SLEEP_FOREVER; // since we are dead and some other death module is in charge
        }
        wait
    }
}
/// It has nothing to do any more, and no speed along the ground.
fn stopMoving(w: &mut W) {
    let me = w.me();
    if let Some(ai) = w[me].m_ai {
        let ai = w.mine(ai);
        AIInterface::aiDoCommand(w, ai, &AICommandParms::new(AICommandType::AICMD_IDLE, CommandSourceType::CMD_FROM_AI))
    }
    if let Some(physics) = w[me].m_physics {
        let physics = w.mine(physics);
        w[physics].m_accel = Coord3D::default();
        w[physics].scrubVelocity2D(0.0)
    }
}
