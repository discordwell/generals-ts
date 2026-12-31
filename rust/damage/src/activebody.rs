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

//! Translated to Rust and changed: ActiveBody.cpp: health, damage and what follows when it is gone. Here everything is a deed: it is done to somebody, with the whole world.

use crate::*;
use enums::*;
use members::members;
use object::*;

const YELLOW_DAMAGE_PERCENT: Real = 0.25;

#[members]
impl ActiveBody {
    const MODULE: ModuleClass = ModuleClass { constructor: Some(|w, this| ActiveBody::constructor(w, own(this))), ..ModuleClass::of::<ActiveBody>() };

    fn constructor(w: &mut Now, this: Idx<ActiveBody>) {
        let data = data::<ActiveBodyModuleData>(w, this);
        let body = &mut w[this];
        body.m_currentHealth = data.m_initialHealth;
        body.m_prevHealth = data.m_initialHealth;
        body.m_maxHealth = data.m_maxHealth;
        body.m_initialHealth = data.m_initialHealth
    }

    fn calcDamageState(w: &W, health: Real, maxHealth: Real) -> BodyDamageType {
        let ratio = health / maxHealth;
        if ratio > rules(w).m_unitDamagedThresh {
            BodyDamageType::BODY_PRISTINE
        } else if ratio > rules(w).m_unitReallyDamagedThresh {
            BodyDamageType::BODY_DAMAGED
        } else if ratio > 0.0 {
            BodyDamageType::BODY_REALLYDAMAGED
        } else {
            BodyDamageType::BODY_RUBBLE
        }
    }

    /// Simple changing of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death".
    fn internalChangeHealth(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, delta: Real) {
        let body = &mut w[this];
        body.m_prevHealth = body.m_currentHealth;
        body.m_currentHealth += delta;
        // high end cap
        if body.m_currentHealth > body.m_maxHealth {
            body.m_currentHealth = body.m_maxHealth
        }
        // low end cap for health, don't go below this
        if body.m_currentHealth < 0.0 {
            body.m_currentHealth = 0.0
        }
        let (health, maxHealth) = (body.m_currentHealth, body.m_maxHealth);
        w[this].m_curDamageState = Self::calcDamageState(w, health, maxHealth);
        // mark the bit according to our health. (if our AI is dead but our health improves, it will still re-flag this bit in the AIDeadState every frame.)
        w[obj].setEffectivelyDead(health <= 0.0)
    }

    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &mut DamageInfo) {
        if w[this].m_indestructible {
            return;
        }
        // initialize these, just in case we bail out early
        damageInfo.out.m_actualDamageDealt = 0.0;
        damageInfo.out.m_actualDamageClipped = 0.0;

        // we cannot damage again objects that are already dead
        if w[obj].isEffectivelyDead() {
            return;
        }
        let damager = w.findObjectByID(damageInfo.in_.m_sourceID);
        // Store the template so later if the attacking object dies, we use script conditions to look at the damager's template inside evaluateTeamAttackedByType or evaluateNameAttackedByType.
        if let Some(damager) = damager {
            damageInfo.in_.m_sourceTemplate = w[damager].m_template
        }

        let mut alreadyHandled = false;
        let mut allowModifier = true;
        let armor = data::<ActiveBodyModuleData>(w, this).m_armor;
        let mut amount = if armor.is_some() {
            rules(w).TheArmorStore[armor].adjustDamage(damageInfo.in_.m_damageType, damageInfo.in_.m_amount)
        } else {
            damageInfo.in_.m_amount
        };

        match damageInfo.in_.m_damageType {
            DamageType::DAMAGE_HEALING => {
                // Healing and Damage are separate, so this shouldn't happen
                if !damageInfo.in_.m_kill {
                    Self::attemptHealing(w, obj, this, damageInfo)
                }
                return;
            }
            DamageType::DAMAGE_KILL_GARRISONED => {
                // This code is very misleading (but in a good way). One would think this is an excellent place to add the hook to kill garrisoned troops. And that is a correct assumption.
                // Unfortunately, the vast majority of garrison slayings are performed in DumbProjectileBehavior::projectileHandleCollision().
                let killsToMake = damageInfo.in_.m_amount.floor() as i32;
                if let Some(contain) = w[obj].m_contain
                    && w[contain].getContainCount() > 0
                    && ContainModuleInterface::isGarrisonable(w, contain)
                {
                    // garrisonable buildings subvert the normal process here. Who dies may leave the list at once, so it is gone over as it was.
                    let mut numKilled = 0;
                    for thingToKill in w[contain].m_containList.clone() {
                        if numKilled < killsToMake && !w[thingToKill].isEffectivelyDead() {
                            if let Some(damager) = damager {
                                Object_scoreTheKill(w, damager, thingToKill)
                            }
                            Object_kill(w, thingToKill);
                            numKilled += 1
                        }
                    }
                }
                alreadyHandled = true;
                allowModifier = false
            }
            _ => {}
        }

        // Apply the damage scalar (extra bonuses -- like strategy center defensive battle plan)
        // And remember not to adjust unresistable damage, just like the armor code can't.
        if allowModifier && damageInfo.in_.m_damageType != DamageType::DAMAGE_UNRESISTABLE {
            amount *= w[this].m_damageScalar
        }

        // sanity check the damage value -- can't apply negative damage
        if amount > 0.0 || damageInfo.in_.m_kill {
            let oldState = w[this].m_curDamageState;

            // If the object is going to die, make sure we damage all remaining health.
            if damageInfo.in_.m_kill {
                amount = w[this].m_currentHealth
            }
            if !alreadyHandled {
                // do the damage simplistic damage subtraction
                Self::internalChangeHealth(w, obj, this, -amount)
            }

            // record the actual damage done from this, and when it happened
            damageInfo.out.m_actualDamageDealt = amount;
            damageInfo.out.m_actualDamageClipped = w[this].m_prevHealth - w[this].m_currentHealth;

            // then copy the whole DamageInfo struct for easy lookup
            // m_lastDamageTimestamp is initialized to FFFFFFFFFF, so doing a < compare is problematic.
            let (now, last) = (w.getFrame(), w[this].m_lastDamageTimestamp);
            let isBetter = last != now && last != now.wrapping_sub(1) || {
                // Multiple damages applied in one/next frame. We prefer the one that tells who the attacker is.
                let srcObj1 = w.findObjectByID(w[this].m_lastDamageInfo.in_.m_sourceID);
                match (srcObj1, damager) {
                    (_, None) => false,
                    (None, Some(_)) => true,
                    (Some(_), Some(two)) => Object::isKindOf(w, two, KindOfType::KINDOF_VEHICLE) || Object::isKindOf(w, two, KindOfType::KINDOF_INFANTRY),
                }
            };
            if isBetter {
                let body = &mut w[this];
                (body.m_lastDamageInfo, body.m_lastDamageCleared, body.m_lastDamageTimestamp) = (*damageInfo, false, now)
            }

            // if our health has gone down then do run the damage module callback
            if w[this].m_currentHealth < w[this].m_prevHealth {
                Object::eachModule(w, obj, |w, module, class| {
                    if let Some(onDamage) = class.onDamage {
                        onDamage(w, module, damageInfo)
                    }
                })
            }
            let newState = w[this].m_curDamageState;
            if newState != oldState {
                Self::changeDamageState(w, obj, damageInfo, oldState, newState)
            }

            // Should we play our fear sound?
            let body = &w[this];
            let (before, after) = (body.m_prevHealth / body.m_maxHealth, body.m_currentHealth / body.m_maxHealth);
            if before > YELLOW_DAMAGE_PERCENT && after < YELLOW_DAMAGE_PERCENT && body.m_currentHealth > 0.0 {
                // 25% chance to play. The sound is not here yet, the draw is.
                let _ = w.int(0, 99) < 25;
            }

            // check to see if we died
            if w[this].m_currentHealth <= 0.0 && w[this].m_prevHealth > 0.0 {
                // Give our killer credit for killing us, if there is one.
                if let Some(damager) = damager {
                    Object_scoreTheKill(w, damager, obj)
                }
                Object::onDie(w, obj, damageInfo)
            }
        }
    }

    pub fn attemptHealing(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &mut DamageInfo) {
        // sorry, once yer dead, yer dead.
        // Special case for bridges, cause the system now things they're dead
        let amount = damageInfo.in_.m_amount;
        if w[obj].isEffectivelyDead() || amount <= 0.0 {
            return;
        }
        let oldState = w[this].m_curDamageState;
        // do the damage simplistic damage ADDITION
        Self::internalChangeHealth(w, obj, this, amount);

        // record the actual damage done from this, and when it happened
        damageInfo.out.m_actualDamageDealt = amount;
        damageInfo.out.m_actualDamageClipped = w[this].m_prevHealth - w[this].m_currentHealth;
        let now = w.getFrame();
        let body = &mut w[this];
        (body.m_lastDamageInfo, body.m_lastDamageCleared, body.m_lastDamageTimestamp, body.m_lastHealingTimestamp) = (*damageInfo, false, now, now);

        // if our health has gone UP then do run the damage module callback
        if w[this].m_currentHealth > w[this].m_prevHealth {
            Object::eachModule(w, obj, |w, module, class| {
                if let Some(onHealing) = class.onHealing {
                    onHealing(w, module, damageInfo)
                }
            })
        }
        let newState = w[this].m_curDamageState;
        if newState != oldState {
            Self::changeDamageState(w, obj, damageInfo, oldState, newState)
        }
    }

    fn changeDamageState(w: &mut Now, obj: Obj, damageInfo: &DamageInfo, oldState: BodyDamageType, newState: BodyDamageType) {
        Object::eachModule(w, obj, |w, module, class| {
            if let Some(onBodyDamageStateChange) = class.onBodyDamageStateChange {
                onBodyDamageStateChange(w, module, damageInfo, oldState, newState)
            }
        })
    }

    pub fn onVeterancyLevelChanged(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, bonus: Real) {
        // The share of health that is left stays: PRESERVE_RATIO of setMaxHealth
        let maxHealth = data::<ActiveBodyModuleData>(w, this).m_maxHealth * bonus;
        let body = &mut w[this];
        let ratio = body.m_currentHealth / body.m_maxHealth;
        let delta = maxHealth * ratio - body.m_currentHealth;
        body.m_maxHealth = maxHealth;
        Self::internalChangeHealth(w, obj, this, delta)
    }
}
