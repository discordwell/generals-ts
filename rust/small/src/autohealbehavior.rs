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

//! Translated to Rust and changed: AutoHealBehavior.cpp and AutoHealBehavior.h: heals itself, all friends around it, or everything its player has, so much every so often. An ambulance, a repair drone, and whoever has the rank or the upgrade for it.

use crate::wake;
use bitflags::DisabledMaskType;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AutoHealBehavior : UpdateModule, version 1 {
        m_upgradeMux: UpgradeMux, save(snapshot);
        m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save;
        /// With several things that wake this module its sleep alone does not say when it may heal. This guards the waking in onDamage.
        m_soonestHealFrame: u32, save;
        m_stopped: bool, save;
    }
}
class!(AutoHealBehavior = classes::AUTO_HEAL_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl AutoHealBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<AutoHealBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            if !data.m_initiallyActive {
                return constructAsleep(w, this, UPDATE_SLEEP_FOREVER);
            }
            giveSelfUpgrade(w, this);
            w[me].m_upgradeMux.m_upgradeExecuted = true;
            // start these guys with random phasings so that we don't have all of 'em check on the same frame.
            let delay = w.int(1, data.m_healingDelay as i32);
            constructAsleep(w, this, delay as u32)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        onDamage: Some(|w, this, _| Self::onDamage(w, own(this))),
        upgradeMux: Some(upgradeMux!(AutoHealBehavior, AutoHealBehaviorModuleData)),
        upgradeImplementation: Some(|w, this| wake(w, own::<Self>(this), UPDATE_SLEEP_NONE)),
        ..ModuleClass::of::<Self>()
    };

    /// Damage has been dealt, this is an opportunity to reach to that damage
    fn onDamage(w: &mut Now, this: Idx<Self>) {
        let (it, d) = (&w[this], data::<AutoHealBehaviorModuleData>(w, this));
        if it.m_stopped || !it.m_upgradeMux.m_upgradeExecuted || d.m_radius != 0.0 {
            return;
        }
        if d.m_startHealingDelay > 0 {
            // if this is nonzero, getting damaged resets our healing process. so go to sleep for this long.
            wake(w, this, d.m_startHealingDelay)
        } else if w.getFrame() > it.m_soonestHealFrame {
            // We can only force an immediate wake if we are ready to heal.  Otherwise we will heal on a timer AND at every damage input.
            wake(w, this, UPDATE_SLEEP_NONE)
        }
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, d) = (w.me().idx(), data::<AutoHealBehaviorModuleData>(w, this.idx()));
        // do not heal if our status bit is not on. do not heal if our status is effectively dead.  There ain't no coming back, man!
        if w[this].m_stopped || !w[this].m_upgradeMux.m_upgradeExecuted || w[me].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        if d.m_affectsWholePlayer {
            // Even newer system, I can ignore radius and iterate objects on the owning player.  Faster than scanning range 10,000,000
            if let Some(player) = Object::getControllingPlayer(w, me) {
                let needs = |it: &Obj| !w[*it].isEffectivelyDead() && !w[*it].isOffMap() && Self::mayHeal(w, d, *it);
                for it in Player::objects(w, player).filter(needs).collect::<Vec<_>>() {
                    Self::pulseHealObject(w, this, it)
                }
            }
            return d.m_healingDelay;
        }
        if d.m_radius == 0.0 {
            // ORIGINAL SYSTEM -- JUST HEAL SELF! do not heal if we are at max health already: we'll wake back up when we are damaged again
            if !isHurt(w, me) {
                return UPDATE_SLEEP_FOREVER;
            }
            Self::pulseHealObject(w, this, me);
            return d.m_healingDelay;
        }
        // EXPANDED SYSTEM -- HEAL FRIENDLIES IN RADIUS
        let center = Around::Pos(*w[me].getPosition());
        let needs = |it: Obj| {
            Object::getRelationship(w, me, it) == Relationship::ALLIES
                && !w[it].isEffectivelyDead()
                && w[it].isOffMap() == w[me].isOffMap()
                && Self::mayHeal(w, d, it)
        };
        for (it, _) in iterateObjectsInRange(w, center, d.m_radius, DistanceCalculationType::FROM_CENTER_2D, needs) {
            Self::pulseHealObject(w, this, it);
            if d.m_singleBurst {
                let who = w.getID(it);
                show(w, Audience::Thing, Seen::Healed { who })
            }
        }
        if d.m_singleBurst { UPDATE_SLEEP_FOREVER } else { d.m_healingDelay }
    }
    /// It lacks health, and is of a kind for which this one is made.
    fn mayHeal(w: &W, d: &AutoHealBehaviorModuleData, it: Obj) -> bool {
        isHurt(w, it)
            && Object::isAnyKindOf(w, it, d.m_kindOf)
            && !Object::isAnyKindOf(w, it, d.m_forbiddenKindOf)
            && !(d.m_skipSelfForHealing && it == w.me().idx())
    }
    fn pulseHealObject(w: &mut W, this: Mine<Self>, obj: Obj) {
        let (me, d) = (w.me().idx(), data::<AutoHealBehaviorModuleData>(w, this.idx()));
        let (amount, isAlone, delay) = (d.m_healingAmount as Real, d.m_radius == 0.0 || w.isOptimized() && d.m_singleBurst, d.m_healingDelay);
        // A known fault, repaired: who stands in the healing of an ambulance or a tower gets nothing of a single burst for many, as an emergency repair is.
        w.then(rank::DAMAGE, obj, move |w| {
            if isAlone {
                Object::attemptHealing(w, obj, amount, Some(me))
            } else {
                Object::attemptHealingFromSoleBenefactor(w, obj, amount, me, delay);
            }
        });
        if d.m_unitHealPulseParticleSystemTmpl.is_some() {
            let (system, who) = (rules(w).TheParticleSystemManager.keyOf(d.m_unitHealPulseParticleSystemTmpl), w.getID(obj));
            show(w, Audience::Thing, Seen::Particles { system, who, offset: Default::default(), frames: 0 })
        }
        w[this].m_soonestHealFrame = w.getFrame().wrapping_add(d.m_healingDelay)
    }

    /// Of a mine field, for which nobody is there any more
    pub fn stopHealing(w: &mut Now, this: Idx<Self>) {
        (w[this].m_stopped, w[this].m_soonestHealFrame) = (true, object::FOREVER);
        wake(w, this, UPDATE_SLEEP_FOREVER)
    }
    /// pretend like we have not been activated yet, so we can be reactivated later
    pub fn undoUpgrade(w: &mut Now, this: Obj) {
        if let Some(heal) = w[this].m_behaviors.iter().find_map(|module| w.down::<_, AutoHealBehavior>(*module)) {
            w[heal].m_soonestHealFrame = 0;
            w[heal].m_upgradeMux.m_upgradeExecuted = false
        }
    }
}
/// Less health than it can have. What cannot be hurt has all of it.
pub fn isHurt(w: &W, it: Obj) -> bool {
    Object::getActiveBody(w, it).is_some_and(|body| w[body].m_currentHealth < w[body].m_maxHealth)
}
