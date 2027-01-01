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

//! Translated to Rust and changed: of SpecialAbilityUpdate.cpp and SpecialAbilityUpdate.h what INI files say.

use super::*;

pub const SPECIAL_ABILITY_HUGE_DISTANCE: Real = 10000000.0;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SpecialAbilityUpdateModuleData : UpdateModuleData {
        m_specialObjectName: AsciiString, "SpecialObject": INI::parseAsciiString;
        m_specialObjectAttachToBoneName: AsciiString, "SpecialObjectAttachToBone": INI::parseAsciiString;
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        m_startAbilityRange: Real = SPECIAL_ABILITY_HUGE_DISTANCE, "StartAbilityRange": INI::parseReal;
        m_abilityAbortRange: Real = SPECIAL_ABILITY_HUGE_DISTANCE, "AbilityAbortRange": INI::parseReal;
        m_packUnpackVariationFactor: Real, "PackUnpackVariationFactor": INI::parseReal;
        m_fleeRangeAfterCompletion: Real, "FleeRangeAfterCompletion": INI::parseReal;
        m_effectValue: i32 = 1, "EffectValue": INI::parseInt;
        m_awardXPForTriggering: i32, "AwardXPForTriggering": INI::parseInt;
        m_skillPointsForTriggering: i32 = -1, "SkillPointsForTriggering": INI::parseInt;
        m_preparationFrames: u32, "PreparationTime": INI::parseDurationUnsignedInt;
        m_persistentPrepFrames: u32, "PersistentPrepTime": INI::parseDurationUnsignedInt;
        m_effectDuration: u32, "EffectDuration": INI::parseDurationUnsignedInt;
        m_maxSpecialObjects: u32 = 1, "MaxSpecialObjects": INI::parseUnsignedInt;
        m_packTime: u32, "PackTime": INI::parseDurationUnsignedInt;
        m_unpackTime: u32, "UnpackTime": INI::parseDurationUnsignedInt;
        m_preTriggerUnstealthFrames: u32, "PreTriggerUnstealthTime": INI::parseDurationUnsignedInt;
        m_skipPackingWithNoTarget: bool, "SkipPackingWithNoTarget": INI::parseBool;
        m_specialObjectsPersistent: bool, "SpecialObjectsPersistent": INI::parseBool;
        m_uniqueSpecialObjectTargets: bool, "UniqueSpecialObjectTargets": INI::parseBool;
        m_specialObjectsPersistWhenOwnerDies: bool, "SpecialObjectsPersistWhenOwnerDies": INI::parseBool;
        m_flipObjectAfterPacking: bool, "FlipOwnerAfterPacking": INI::parseBool;
        m_flipObjectAfterUnpacking: bool, "FlipOwnerAfterUnpacking": INI::parseBool;
        m_alwaysValidateSpecialObjects: bool, "AlwaysValidateSpecialObjects": INI::parseBool;
        /// the house color flashing while a building is getting captured
        m_doCaptureFX: bool, "DoCaptureFX": INI::parseBool;
        m_loseStealthOnTrigger: bool, "LoseStealthOnTrigger": INI::parseBool;
        m_approachRequiresLOS: bool = true, "ApproachRequiresLOS": INI::parseBool;
        m_needToFaceTarget: bool = true, "NeedToFaceTarget": INI::parseBool;
        m_persistenceRequiresRecharge: bool, "PersistenceRequiresRecharge": INI::parseBool;
        m_disableFXParticleSystem: ParticleSystemTemplateRef, "DisableFXParticleSystem": parseParticleSystemTemplate;
        m_packSound: AsciiString, "PackSound": parseAudioEventRTS;
        m_unpackSound: AsciiString, "UnpackSound": parseAudioEventRTS;
        m_prepSoundLoop: AsciiString, "PrepSoundLoop": parseAudioEventRTS;
        m_triggerSound: AsciiString, "TriggerSound": parseAudioEventRTS;
    }
}
module_data!(SpecialAbilityUpdateModuleData: UpdateModuleData);
