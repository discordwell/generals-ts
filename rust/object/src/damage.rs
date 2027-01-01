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

//! Translated to Rust and changed: Damage.h and ExperienceTracker.h.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;

/// a nice large number that is guaranteed to kill anything
pub const HUGE_DAMAGE_AMOUNT: Real = 999999.0;

fields! {
    /// The input data
    #[derive(Clone, Copy)]
    pub struct DamageInfoInput, version 3 (generals 1) {
        m_sourceID: ObjectID, save;
        m_sourcePlayerMask: Players, save;
        m_damageType: DamageType = DamageType::DAMAGE_EXPLOSION, save;
        m_damageFXOverride: DamageType = DamageType::DAMAGE_UNRESISTABLE, save(since 2);
        m_deathType: DeathType = DeathType::DEATH_NORMAL, save;
        m_amount: Real, save;
        m_kill: bool, save(zero hour);
        m_damageStatusType: ObjectStatusTypes, save(zero hour);
        /// This represents the incoming damage vector
        m_shockWaveVector: Coord3D, save(zero hour);
        m_shockWaveAmount: Real, save(zero hour);
        m_shockWaveRadius: Real, save(zero hour);
        m_shockWaveTaperOff: Real, save(zero hour);
        m_sourceTemplate: ThingTemplateRef, save(since 3);
    }
}
fields! {
    #[derive(Clone, Copy)]
    pub struct DamageInfoOutput, version 1 {
        m_actualDamageDealt: Real, save;
        m_actualDamageClipped: Real, save;
        m_noEffect: bool, save;
    }
}
fields! {
    #[derive(Clone, Copy)]
    pub struct DamageInfo, version 1 {
        /// inputs for the damage info
        in_: DamageInfoInput, save(snapshot);
        /// results for the damage info
        out: DamageInfoOutput, save(snapshot);
    }
}

fields! {
    #[derive(Clone)]
    pub struct ExperienceTracker, version 1 {
        m_currentLevel: VeterancyLevel = VeterancyLevel::LEVEL_REGULAR, save;
        m_currentExperience: i32, save;
        /// ID of object I have pledged my experience point gains to
        m_experienceSink: ObjectID, save;
        /// Scales any experience gained by this multiplier.
        m_experienceScalar: Real = 1.0, save;
    }
}
