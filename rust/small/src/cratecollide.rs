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

//! Translated to Rust and changed: CrateCollide.cpp and CrateCollide.h: what somebody who touches a crate gets, and who may. A pilot who gets into a tank, a hijacker and a saboteur are crates too: they do something by touching, and are gone then.
//!
//! Who touches it is a turn of the crate, and what comes of it one deed of rank CLAIM: of several who touch it in the same frame the first one gets it.

use damage::ObjectDamage;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use weapons::isKindOfMulti;

fields! {
    #[derive(Clone)]
    pub struct CrateCollide : CollideModule, version 1 {

    }
}
class!(CrateCollide = classes::CRATE_COLLIDE, private, open, is CollideModule BehaviorModule);

impl CrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { onCollide: Some(|w, this, other, _, _| Self::onCollide(w, this.idx(), other)), ..ModuleClass::of::<Self>() };

    /// Note that when other is null it means "collide with ground". The ground never picks up a crate.
    fn onCollide(w: &mut W, this: Idx<BehaviorModule>, other: Option<Obj>) {
        let Some(other) = other.filter(|other| CrateCollideInterface::isValidToExecute(w, this, *other)) else { return };
        let me = w.me().idx();
        // If the crate can be picked up, perform the game logic and destroy the crate.
        w.then(rank::CLAIM, me, move |w| {
            if !CrateCollideInterface::isValidToExecute(w, this, other) {
                return;
            }
            let data = data::<CrateCollideModuleData>(w, this);
            if CrateCollideInterface::executeCrateBehavior(w, this, other) {
                effectOn(w, data.m_executeFX, other);
                TheGameLogic_destroyObject(w, me)
            }
            // play animation in the world at this spot if there is one
            let pos = *w[me].getPosition();
            icon(w, &data.m_executionAnimationTemplate, &pos, data.m_executeAnimationDisplayTimeInSeconds, data.m_executeAnimationZRisePerSecond)
        })
    }

    /// This allows specific vetoes to certain types of crates and their data
    pub fn isValidToExecute(w: &W, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return false };
        // A known fault, repaired: whoever touches it in the same frame gets it too.
        if w.isOptimized() && w[me].isDestroyed() {
            return false;
        }
        // Nothing Neutral can pick up any type of crate
        if Object::isNeutralControlled(w, other) {
            return false;
        }
        let md = data::<CrateCollideModuleData>(w, this);
        // Must be a "Unit" type thing. Real Game Object, not just Object. Building exception flag for Drop Zone
        let validBuildingAttempt = md.m_isBuildingPickup && Object::isKindOf(w, other, KindOfType::KINDOF_STRUCTURE);
        if w[other].m_ai.is_none() && !validBuildingAttempt
            || !isKindOfMulti(w, other, md.m_kindof, md.m_kindofnot)
            || w[other].isEffectivelyDead()
            // crates cannot be claimed while in the air, except by buildings
            || Object::isAboveTerrain(w, me) && !validBuildingAttempt
        {
            return false;
        }
        let his = Object::getControllingPlayer(w, other);
        // Design has decreed this to not be picked up by the dead guy's team.
        if md.m_isForbidOwnerPlayer && Object::getControllingPlayer(w, me) == his {
            return false;
        }
        if let Some(his) = his.map(|his| &w[his]) {
            // Human only mission crate
            if md.m_isHumanOnlyPickup && his.m_playerType != PlayerType::PLAYER_HUMAN
                || md.m_pickupScience != ScienceType::SCIENCE_INVALID && !his.hasScience(md.m_pickupScience)
            {
                return false;
            }
        }
        RTS::GENERALS() || !Object::isKindOf(w, other, KindOfType::KINDOF_PARACHUTE)
    }

    /// Whether it means the one whom it touches: without an AI it always does. A terrorist who only walks close by changes nothing.
    pub fn isGoalOf(w: &W, me: Obj, other: Obj) -> bool {
        w[me].m_ai.is_none_or(|ai| ai::AIStateMachine::getGoalObject(w, ai) == Some(other))
    }

    /// What the saboteurs have in common: an enemy's building that stands and is of one of these kinds. A known fault, repaired: they also got into what is being built or sold.
    pub fn mayBeSabotaged(w: &W, this: Idx<BehaviorModule>, other: Obj, kinds: &[KindOfType]) -> bool {
        Self::isValidToExecute(w, this, other)
            && !w[other].isEffectivelyDead()
            && !(w.isOptimized()
                && [ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION, ObjectStatusTypes::OBJECT_STATUS_SOLD].iter().any(|bit| w[other].testStatus(*bit)))
            && kinds.iter().any(|kind| Object::isKindOf(w, other, *kind))
            && w.owner(this).is_some_and(|me| Object::getRelationship(w, me, other) == Relationship::ENEMIES)
    }
    /// How each sabotage begins, doSabotageFeedbackFX too. False when he only came too close to it.
    pub fn beginSabotage(w: &mut Now, other: Obj, sound: Option<&'static str>) -> bool {
        let me = w.me().idx();
        if !Self::isGoalOf(w, me, other) {
            return false;
        }
        infiltration(w, other);
        if let Some(sound) = sound {
            miscSound(w, sound, other);
            let who = w.getID(other);
            show(w, Audience::Thing, Seen::Flash { who, by: who })
        }
        true
    }
    /// A word for the player whose building it was
    pub fn saySabotaged(w: &mut Now, other: Obj) {
        evaTo(w, other, EvaMessage::EVA_BuildingSabotaged)
    }
    /// For those who are hacked for so long
    pub fn disableHacked(w: &mut Now, other: Obj, frames: u32) {
        let until = w.getFrame().wrapping_add(frames);
        Object_setDisabledUntil(w, other, DisabledType::DISABLED_HACKED, until)
    }
    /// Reset ALL special powers!
    pub fn resetSpecialPowers(w: &mut Now, other: Obj) {
        Object::eachModule(w, other, |w, module, _| {
            if let Some(power) = w.down::<_, SpecialPowerModule>(module) {
                SpecialPowerModule::startPowerRecharge(w, power)
            }
        })
    }
    /// The car or the tank sees as far as the one who sits in it now.
    pub fn lendSight(w: &mut Now, other: Obj) {
        let (visionRange, shroudClearingRange) = (w[w.me()].m_visionRange, w[w.me()].m_shroudClearingRange);
        w[other].m_visionRange = visionRange;
        setShroudClearingRange(w, other, shroudClearingRange)
    }
}

/// Object::setShroudClearingRange
pub fn setShroudClearingRange(w: &mut Now, this: Obj, newShroudClearingRange: Real) {
    if newShroudClearingRange != w[this].m_shroudClearingRange {
        w[this].m_shroudClearingRange = newShroudClearingRange;
        Object_handlePartitionCellMaintenance(w, this)
    }
}
/// The colour of a number that rises from something of his: cashText
pub fn cashColor(w: &W, player: Idx<Player>) -> u32 {
    w[player].m_color as u32 | 230 << 24
}
