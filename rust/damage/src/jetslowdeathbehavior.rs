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

//! Translated to Rust and changed: JetSlowDeathBehavior.cpp: a jet that is shot down rolls and falls, bursts when it hits the ground, and once more a little later. One that stands on the ground bursts where it is.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct JetSlowDeathBehavior : SlowDeathBehavior, version 1 {
        /// fame we died on
        m_timerDeathFrame: u32, save;
        /// frame we landed on the ground on
        m_timerOnGroundFrame: u32, save;
        m_rollRate: Real, save;
    }
}
class!(JetSlowDeathBehavior = classes::JET_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl JetSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| Self::onDie(w, own(this), damageInfo)),
        beginSlowDeath: Some(|w, this, damageInfo| Self::beginSlowDeath(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    fn onDie(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(us) = w.owner::<_, Object>(this) else { return };
        // if the jet is on the ground we do just our ground fx death
        if !Object::isSignificantlyAboveTerrain(w, us) || w[us].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET) {
            let d = data::<JetSlowDeathBehaviorModuleData>(w, this);
            burst(w, us, d.m_fxOnGroundDeath, d.m_oclOnGroundDeath);
            TheGameLogic_destroyObject(w, us)
        } else {
            SlowDeathBehavior::onDie(w, this.up(), damageInfo)
        }
        w[us].setStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET, false)
    }

    fn beginSlowDeath(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(us) = w.owner::<_, Object>(this) else { return };
        SlowDeathBehavior::beginSlowDeath(w, us, this.up(), damageInfo);
        let d = data::<JetSlowDeathBehaviorModuleData>(w, this);
        w[this].m_timerDeathFrame = w.getFrame();
        burst(w, us, d.m_fxInitialDeath, d.m_oclInitialDeath);
        soundLoop(&mut w.be(us), &d.m_deathLoopSound, true);
        // initialize our roll rate to that defined as the initial value in the module data
        w[this].m_rollRate = d.m_rollRate;
        // set the locomotor so that the plane starts falling, and do not allow the jet to turn anymore
        fallWithLocomotor(w, us, d.m_fallHowFast, |locomotor| locomotor.m_maxTurnRate = 0.0)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        SlowDeathBehavior::update(w, this.up());
        // if the death is not activated, do nothing else
        if !w[this].isSlowDeathActivated() {
            return UPDATE_SLEEP_NONE;
        }
        let (d, now, us) = (data::<JetSlowDeathBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me());
        // roll us around in the air, and adjust the roll rate over time
        let physics = w[us].m_physics.map(|physics| w.mine(physics));
        if let Some(physics) = physics {
            let rollRate = w[this].m_rollRate;
            w[physics].setRollRate(rollRate)
        }
        w[this].m_rollRate *= eachStep(w, d.m_rollRateDelta);

        if w[this].m_timerOnGroundFrame == 0 {
            // do effects for death while in the air
            let pos = *w[us].getPosition();
            let layer = TerrainLogic_getLayerForDestination(w, &pos);
            Object_setLayer(w, layer);
            let isOverGround = layer == PathfindLayerEnum::LAYER_GROUND;
            let height = if isOverGround { Object::getHeightAboveTerrain(w, us.idx()) } else { pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, layer) };
            // slop a little bit for bridges, since we tend to end up fractionally above 'em, and it's easier to just slop it here
            let height = if !isOverGround && (0.0..=1.0).contains(&height) { 0.0 } else { height };
            // when we've hit the ground, or a tree on the way down, we're totally done
            if height <= 0.0 || hitATree(w) {
                soundLoop(w, &d.m_deathLoopSound, false);
                burstLater(w, d.m_fxHitGround, d.m_oclHitGround);
                // we are now on the ground. start us rolling on another axis too
                w[this].m_timerOnGroundFrame = now;
                if let Some(physics) = physics {
                    w[physics].setPitchRate(d.m_pitchRate)
                }
            }
            // timers for the secondary effect
            if w[this].m_timerDeathFrame != 0 && now.wrapping_sub(w[this].m_timerDeathFrame) >= d.m_delaySecondaryFromInitialDeath {
                burstLater(w, d.m_fxSecondary, d.m_oclSecondary);
                // clear the death frame timer since we've already executed the event now
                w[this].m_timerDeathFrame = 0
            }
        } else if now.wrapping_sub(w[this].m_timerOnGroundFrame) >= d.m_delayFinalBlowUpFromHitGround {
            // we are on the ground, pay attention to the final explosion timers
            burstLater(w, d.m_fxFinalBlowUp, d.m_oclFinalBlowUp);
            destroyMyself(w)
        }
        UPDATE_SLEEP_NONE
    }
}

/// Its lift is so much less than what holds it up, by a fraction of gravity: it falls, and steers no more.
pub(crate) fn fallWithLocomotor(w: &mut Now, obj: Obj, fallHowFast: Real, and: impl FnOnce(&mut Locomotor)) {
    let Some(ai) = w[obj].m_ai else { return };
    let maxLift = -rules(w).TheGlobalData.m_gravity * (1.0 - fallHowFast);
    let mut me = w.be(obj);
    let ai = me.mine(ai);
    let locomotors = me[ai].m_locomotorSet.map(|set| me.mine(set));
    if let (Some(set), Some(at)) = (locomotors, me[ai].m_curLocomotor)
        && let Some(locomotor) = me[set].m_locomotors.get_mut(at as usize)
    {
        locomotor.m_maxLift = maxLift;
        and(locomotor)
    }
}
/// Here we want to make sure we crash if we collide with a tree on the way down
pub(crate) fn hitATree(w: &W) -> bool {
    let physics = w[w.me()].m_physics.map(|physics| w.mine(physics));
    physics.and_then(|physics| w.findObjectByID(w[physics].m_lastCollidee)).is_some_and(|it| Object::isKindOf(w, it, KindOfType::KINDOF_SHRUBBERY))
}
