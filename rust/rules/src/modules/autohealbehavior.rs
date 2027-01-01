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

//! Translated to Rust and changed: of AutoHealBehavior.cpp and AutoHealBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct AutoHealBehaviorModuleData : UpdateModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_initiallyActive: bool, "StartsActive": INI::parseBool;
        m_singleBurst: bool, "SingleBurst": INI::parseBool;
        m_healingAmount: i32, "HealingAmount": INI::parseInt;
        m_healingDelay: u32 = 0xffffffff, "HealingDelay": INI::parseDurationUnsignedInt;
        /// how long since our last damage till autoheal starts.
        m_startHealingDelay: u32, "StartHealingDelay": INI::parseDurationUnsignedInt;
        /// If non-zero, then it becomes a area effect.
        m_radius: Real, "Radius": INI::parseReal;
        /// I have more than a range, I try to affect everything the player owns
        m_affectsWholePlayer: bool, "AffectsWholePlayer": INI::parseBool;
        m_skipSelfForHealing: bool, "SkipSelfForHealing": INI::parseBool;
        /// Only these types can heal -- defaults to everything.
        m_kindOf: KindOfMaskType = KindOfMaskType::ALL, "KindOf": KindOfMaskType::parseFromINI;
        m_forbiddenKindOf: KindOfMaskType, "ForbiddenKindOf": KindOfMaskType::parseFromINI;
        /// Optional particle system meant to apply to entire effect for entire duration.
        m_radiusParticleSystemTmpl: ParticleSystemTemplateRef, "RadiusParticleSystemName": parseParticleSystemTemplate;
        /// Optional particle system applying to each object getting healed each heal pulse.
        m_unitHealPulseParticleSystemTmpl: ParticleSystemTemplateRef, "UnitHealPulseParticleSystemName": parseParticleSystemTemplate;
    }
}
module_data!(AutoHealBehaviorModuleData: UpdateModuleData);
