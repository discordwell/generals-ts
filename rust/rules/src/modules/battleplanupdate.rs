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

//! Translated to Rust and changed: of BattlePlanUpdate.cpp and BattlePlanUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BattlePlanUpdateModuleData : BehaviorModuleData {
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        m_bombardmentPlanAnimationFrames: u32, "BombardmentPlanAnimationTime": INI::parseDurationUnsignedInt;
        m_holdTheLinePlanAnimationFrames: u32, "HoldTheLinePlanAnimationTime": INI::parseDurationUnsignedInt;
        m_searchAndDestroyPlanAnimationFrames: u32, "SearchAndDestroyPlanAnimationTime": INI::parseDurationUnsignedInt;
        /// The constructor of the C++ forgets this one.
        m_transitionIdleFrames: u32, "TransitionIdleTime": INI::parseDurationUnsignedInt;
        m_bombardmentUnpackName: AsciiString, "BombardmentPlanUnpackSoundName": INI::parseAsciiString;
        m_bombardmentPackName: AsciiString, "BombardmentPlanPackSoundName": INI::parseAsciiString;
        m_bombardmentMessageLabel: AsciiString, "BombardmentMessageLabel": INI::parseAsciiString;
        m_bombardmentAnnouncementName: AsciiString, "BombardmentAnnouncementName": INI::parseAsciiString;
        m_searchAndDestroyUnpackName: AsciiString, "SearchAndDestroyPlanUnpackSoundName": INI::parseAsciiString;
        m_searchAndDestroyIdleName: AsciiString, "SearchAndDestroyPlanIdleLoopSoundName": INI::parseAsciiString;
        m_searchAndDestroyPackName: AsciiString, "SearchAndDestroyPlanPackSoundName": INI::parseAsciiString;
        m_searchAndDestroyMessageLabel: AsciiString, "SearchAndDestroyMessageLabel": INI::parseAsciiString;
        m_searchAndDestroyAnnouncementName: AsciiString, "SearchAndDestroyAnnouncementName": INI::parseAsciiString;
        m_holdTheLineUnpackName: AsciiString, "HoldTheLinePlanUnpackSoundName": INI::parseAsciiString;
        m_holdTheLinePackName: AsciiString, "HoldTheLinePlanPackSoundName": INI::parseAsciiString;
        m_holdTheLineMessageLabel: AsciiString, "HoldTheLineMessageLabel": INI::parseAsciiString;
        m_holdTheLineAnnouncementName: AsciiString, "HoldTheLineAnnouncementName": INI::parseAsciiString;
        m_battlePlanParalyzeFrames: u32, "BattlePlanChangeParalyzeTime": INI::parseDurationUnsignedInt;
        m_validMemberKindOf: KindOfMaskType, "ValidMemberKindOf": KindOfMaskType::parseFromINI;
        m_invalidMemberKindOf: KindOfMaskType, "InvalidMemberKindOf": KindOfMaskType::parseFromINI;
        m_holdTheLineArmorDamageScalar: Real = 1.0, "HoldTheLinePlanArmorDamageScalar": INI::parseReal;
        m_searchAndDestroySightRangeScalar: Real = 1.0, "SearchAndDestroyPlanSightRangeScalar": INI::parseReal;
        m_strategyCenterSearchAndDestroySightRangeScalar: Real = 1.0, "StrategyCenterSearchAndDestroySightRangeScalar": INI::parseReal;
        m_strategyCenterSearchAndDestroyDetectsStealth: bool = true, "StrategyCenterSearchAndDestroyDetectsStealth": INI::parseBool;
        m_strategyCenterHoldTheLineMaxHealthScalar: Real = 1.0, "StrategyCenterHoldTheLineMaxHealthScalar": INI::parseReal;
        m_strategyCenterHoldTheLineMaxHealthChangeType: MaxHealthChangeType = MaxHealthChangeType::PRESERVE_RATIO, "StrategyCenterHoldTheLineMaxHealthChangeType": INI::parseIndexList(TheMaxHealthChangeTypeNames);
        /// name of object to create to reveal shroud to all players
        m_visionObjectName: AsciiString, "VisionObjectName": INI::parseAsciiString;
    }
}
module_data!(BattlePlanUpdateModuleData: BehaviorModuleData);
