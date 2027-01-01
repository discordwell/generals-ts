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

//! Translated to Rust and changed: ExperienceTracker.cpp: keeps track of experience points so Veterance levels can be gained. The tracker is a part of the object's row.

use crate::seen;
use enums::*;
use members::members;
use object::*;

#[members]
impl ExperienceTracker {
    /// How much do give for being killed. No experience for killing an ally, cheater.
    pub fn getExperienceValue(w: &W, this: Obj, killer: Obj) -> i32 {
        let value = Object::getTemplate(w, this).m_experienceValues[w[this].m_experienceTracker.m_currentLevel.0 as usize];
        if Object::getRelationship(w, killer, this) == Relationship::ALLIES { 0 } else { value }
    }
    /// Can it have a rank? A known fault, repaired: a worker on a motorcycle gets one. It is the rider's, so he has to be able to have one.
    pub fn isTrainable(w: &W, this: Obj) -> bool {
        let contain = w[this].m_contain.filter(|contain| w.isOptimized() && ContainModuleInterface::isRiderChangeContain(w, *contain));
        let rider = contain.and_then(|contain| ContainModuleInterface::getContainedItemsList(w, contain).first().copied());
        Object::getTemplate(w, rider.unwrap_or(this)).m_isTrainable
    }
    /// Either I am trainable, or I have a Sink set up
    pub fn isAcceptingExperiencePoints(w: &W, this: Obj) -> bool {
        Self::isTrainable(w, this) || w[this].m_experienceTracker.m_experienceSink != ObjectID::INVALID_ID
    }
    /// Repaired: what somebody has dropped or left behind, as a fire or a mine, gives its kills to him, or to the one who learns from him. What has an AI, as a drone or a soldier who is sent for, is somebody of his own.
    pub fn learnFrom(w: &mut Now, maker: Obj, made: Obj) {
        if Self::isAcceptingExperiencePoints(w, maker) && w[made].m_ai.is_none() {
            let sink = w[maker].m_experienceTracker.m_experienceSink;
            w[made].m_experienceTracker.m_experienceSink = if sink == ObjectID::INVALID_ID { w.getID(maker) } else { sink }
        }
    }
    fn getExperienceRequired(w: &W, this: Obj, level: VeterancyLevel) -> i32 {
        Object::getTemplate(w, this).m_experienceRequired[level.0 as usize]
    }

    /// This does not check for IsTrainable, because this function is for explicit setting, so the setter is assumed to know what they are doing.
    pub fn setVeterancyLevel(w: &mut Now, this: Obj, newLevel: VeterancyLevel) {
        let oldLevel = w[this].m_experienceTracker.m_currentLevel;
        Self::setVeterancyLevelUnseen(w, this, newLevel);
        seen::promoted(w, this, oldLevel, newLevel)
    }
    /// The same without `provideFeedback`
    pub fn setVeterancyLevelUnseen(w: &mut Now, this: Obj, newLevel: VeterancyLevel) {
        let oldLevel = w[this].m_experienceTracker.m_currentLevel;
        if oldLevel != newLevel {
            let experience = Self::getExperienceRequired(w, this, newLevel); //Minimum for this level
            let tracker = &mut w[this].m_experienceTracker;
            (tracker.m_currentLevel, tracker.m_currentExperience) = (newLevel, experience);
            Object_onVeterancyLevelChanged(w, this, oldLevel, newLevel)
        }
    }
    /// Set Level to AT LEAST this... if we are already >= this level, do nothing.
    pub fn setMinVeterancyLevel(w: &mut Now, this: Obj, newLevel: VeterancyLevel) {
        if w[this].m_experienceTracker.m_currentLevel < newLevel {
            // Nobody is in his place yet, and born with a rank he is not promoted.
            Self::setVeterancyLevelUnseen(w, this, newLevel)
        }
    }
    /// return true if we can gain levels, even if we can't gain ALL the levels requested
    pub fn canGainExpForLevel(w: &W, this: Obj, levelsToGain: i32) -> bool {
        let level = w[this].m_experienceTracker.m_currentLevel;
        (level.0 + levelsToGain).min(VeterancyLevel::LEVEL_LAST.0) > level.0
    }
    /// Gain enough exp to gain a level. return false if can't gain a level.
    pub fn gainExpForLevel(w: &mut Now, this: Obj, levelsToGain: i32, canScaleForBonus: bool) -> bool {
        // gain what levels we can, even if we can't use 'em all
        let tracker = &w[this].m_experienceTracker;
        let newLevel = VeterancyLevel((tracker.m_currentLevel.0 + levelsToGain).min(VeterancyLevel::LEVEL_LAST.0));
        if newLevel <= tracker.m_currentLevel {
            return false;
        }
        let experienceNeeded = Self::getExperienceRequired(w, this, newLevel) - w[this].m_experienceTracker.m_currentExperience;
        Self::addExperiencePoints(w, this, experienceNeeded, canScaleForBonus);
        true
    }

    pub fn addExperiencePoints(w: &mut Now, this: Obj, experienceGain: i32, canScaleForBonus: bool) {
        let tracker = &w[this].m_experienceTracker;
        let scaled = (experienceGain as Real * tracker.m_experienceScalar) as i32;
        // I have been set up to give my experience to someone else. Not a fatal failure if not valid, he died when I was in the air.
        if let Some(sinkPointer) = w.findObjectByID(tracker.m_experienceSink) {
            return Self::addExperiencePoints(w, sinkPointer, scaled, canScaleForBonus);
        }
        let experience = w[this].m_experienceTracker.m_currentExperience.wrapping_add(if canScaleForBonus { scaled } else { experienceGain });
        Self::setExperience(w, this, experience)
    }
    pub fn setExperienceAndLevel(w: &mut Now, this: Obj, experienceIn: i32) {
        let to = w.findObjectByID(w[this].m_experienceTracker.m_experienceSink);
        match to {
            Some(sinkPointer) => Self::setExperienceAndLevel(w, sinkPointer, experienceIn),
            None => Self::setExperience(w, this, experienceIn),
        }
    }
    fn setExperience(w: &mut Now, this: Obj, experience: i32) {
        let template = Object::getTemplate(w, this);
        if !Self::isTrainable(w, this) {
            return; //safety
        }
        // If there is a higher level to qualify for, and I qualify for it, advance the index
        let mut levelIndex = 0;
        while levelIndex + 1 < template.m_experienceRequired.len() && experience >= template.m_experienceRequired[levelIndex + 1] {
            levelIndex += 1
        }
        let tracker = &mut w[this].m_experienceTracker;
        let (oldLevel, newLevel) = (tracker.m_currentLevel, VeterancyLevel(levelIndex as i32));
        (tracker.m_currentExperience, tracker.m_currentLevel) = (experience, newLevel);
        if oldLevel != newLevel {
            // Edge trigger special level gain effects.
            Object_onVeterancyLevelChanged(w, this, oldLevel, newLevel);
            seen::promoted(w, this, oldLevel, newLevel)
        }
    }
}
