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

//! Translated to Rust and changed: of Object.cpp and ExperienceTracker.cpp what has to do with damage, death and merit.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use members::members;
use object::*;
use world::Rank;

/// What a level is worth, until the rules have GlobalData's m_healthBonus.
const HEALTH_BONUS: [Real; 4] = [1.0, 1.2, 1.3, 1.5];

#[members(Damage)]
impl Object {
    /// Everything that all modules of an object are asked, in the order of the INI file. A module may take itself or others out of the list meanwhile.
    pub fn eachModule(w: &mut Now, this: Obj, mut ask: impl FnMut(&mut Now, Idx<BehaviorModule>, &ModuleClass)) {
        let mut i = 0;
        while let Some(&module) = w[this].m_behaviors.get(i) {
            let class = moduleClass(w, module);
            ask(w, module, &class);
            i += 1
        }
    }

    pub fn attemptDamage(w: &mut Now, this: Obj, damageInfo: &mut DamageInfo) {
        if let Some(body) = Object::getActiveBody(w, this) {
            ActiveBody::attemptDamage(w, this, body, damageInfo)
        }

        // Process any shockwave forces that might affect this object due to the incurred damage
        let hit = damageInfo.in_;
        if hit.m_shockWaveAmount > 0.0
            && hit.m_shockWaveRadius > 0.0
            && let Some(behavior) = w[this].m_physics
            && !w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET)
            && !Object::isKindOf(w, this, KindOfType::KINDOF_PROJECTILE)
        {
            // Calculate the shockwave taperoff amount due to distance from ground zero
            let relativeDistance = hit.m_shockWaveVector.length() / hit.m_shockWaveRadius;
            let distanceFromCenter = if 1.0 < relativeDistance { 1.0 } else { relativeDistance };
            let distanceTaper = distanceFromCenter * (1.0 - hit.m_shockWaveTaperOff);
            let shockTaperMult = 1.0 - distanceTaper;

            // Set up the shockwave force to use apply on object
            let mut shockWaveForce: Coord3D = hit.m_shockWaveVector;
            shockWaveForce.normalize();
            shockWaveForce.scale(hit.m_shockWaveAmount * shockTaperMult);
            shockWaveForce.z = shockWaveForce.length(); // Apply up force equal to the lateral force for dramatic effect

            // Apply the shock to the object, a random rotation for drama, and the stunned state
            let mut him = w.be(this);
            let behavior = him.mine(behavior);
            PhysicsBehavior_applyShock(&mut him, behavior, &shockWaveForce);
            PhysicsBehavior_applyRandomRotation(&mut him, behavior);
            him[behavior].setStunned(true);
            w[this].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_STUNNED_FLAILING, true)
        }
    }

    pub fn kill(w: &mut Now, this: Obj) {
        // Do unmodifiable damage equal to their max health to kill.
        let Some(body) = Object::getActiveBody(w, this) else { return };
        let mut damageInfo = DamageInfo {
            in_: DamageInfoInput {
                m_damageType: DamageType::DAMAGE_UNRESISTABLE,
                m_deathType: DeathType::DEATH_NORMAL,
                m_amount: w[body].m_maxHealth,
                m_kill: true, // Triggers object to die no matter what.
                ..Default::default()
            },
            ..Default::default()
        };
        Self::attemptDamage(w, this, &mut damageInfo)
    }

    pub fn onDie(w: &mut Now, this: Obj, damageInfo: &DamageInfo) {
        let hit = damageInfo.in_;
        let who = w.getID(this);
        show(&mut w.be(this), Audience::Thing, Seen::Died { who, killer: hit.m_sourceID, damageType: hit.m_damageType, deathType: hit.m_deathType });
        // FIRST, call our die modules.
        let mut isSettled = false;
        Self::eachModule(w, this, |w, module, class| {
            if let Some(onDie) = class.onDie {
                onDie(w, module, damageInfo);
                isSettled = true
            }
        });
        // A stand-in: DestroyDie, SlowDeathBehavior and the like are not there yet, and whoever has none of them that says when he goes would lie there for ever.
        if !isSettled && !w.the::<FromPage>().geometry.is_empty() {
            world::notYet("ways to die");
            TheGameLogic_destroyObject(w, this)
        }
    }

    pub fn scoreTheKill(w: &mut Now, this: Obj, victim: Obj) {
        let (Some(mine), Some(his)) = (w[this].m_team, w[victim].m_team) else { return };
        let (mine, his) = (w[mine].m_player as usize, w[his].m_player as usize);
        w.the_mut::<PlayerList>().lost[his] += 1;
        // Don't count kills that I do on my own buildings or units, cause thats just silly.
        if Object::getRelationship(w, this, victim) != Relationship::ENEMIES {
            return;
        }
        w.the_mut::<PlayerList>().destroyed[mine] += 1;
        // srj sez: per dustin, no experience (et al) for killing things under construction.
        if !w[victim].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            let experienceValue = Object::getTemplate(w, victim).m_experienceValues[w[victim].m_experienceTracker.m_currentLevel.0 as usize];
            Self::addExperiencePoints(w, this, experienceValue)
        }
    }

    /// ExperienceTracker::addExperiencePoints
    pub fn addExperiencePoints(w: &mut Now, this: Obj, experienceGain: i32) {
        let tracker = &w[this].m_experienceTracker;
        let gain = (experienceGain as Real * tracker.m_experienceScalar) as i32;
        if tracker.m_experienceSink != ObjectID::INVALID_ID
            && let Some(sinkPointer) = w.findObjectByID(tracker.m_experienceSink)
        {
            // I have been set up to give my experience to someone else. Not a fatal failure if not valid, he died when I was in the air.
            return Self::addExperiencePoints(w, sinkPointer, gain);
        }
        let template = Object::getTemplate(w, this);
        if !template.m_isTrainable {
            return; //safety
        }
        let tracker = &mut w[this].m_experienceTracker;
        let oldLevel = tracker.m_currentLevel;
        tracker.m_currentExperience = tracker.m_currentExperience.wrapping_add(gain);

        // If there is a higher level to qualify for, and I qualify for it, advance the index
        let mut levelIndex = 0;
        while levelIndex + 1 < template.m_experienceRequired.len() && tracker.m_currentExperience >= template.m_experienceRequired[levelIndex + 1] {
            levelIndex += 1
        }
        tracker.m_currentLevel = VeterancyLevel(levelIndex as i32);
        if tracker.m_currentLevel != oldLevel
            && let Some(body) = Object::getActiveBody(w, this)
        {
            ActiveBody::onVeterancyLevelChanged(w, this, body, HEALTH_BONUS[levelIndex])
        }
    }
}

/// For a turn that hits somebody: in the exact order at once, in the fast one with all other hits of the batch.
pub fn hit(w: &mut W, victim: Obj, damage: DamageInfoInput) {
    const RANK: Rank = rank::DAMAGE;
    w.then(RANK, victim, move |w| Object::attemptDamage(w, victim, &mut DamageInfo { in_: damage, ..Default::default() }))
}
