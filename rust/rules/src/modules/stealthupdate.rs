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

//! Translated to Rust and changed: of StealthUpdate.cpp and StealthUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct StealthUpdateModuleData : UpdateModuleData {
        m_hintDetectableStates: ObjectStatusMaskType, "HintDetectableConditions": ObjectStatusMaskType::parseFromINI;
        m_requiredStatus: ObjectStatusMaskType, "RequiredStatus": ObjectStatusMaskType::parseFromINI;
        m_forbiddenStatus: ObjectStatusMaskType, "ForbiddenStatus": ObjectStatusMaskType::parseFromINI;
        m_disguiseRevealFX: FXListRef, "DisguiseRevealFX": parseFXList;
        m_disguiseFX: FXListRef, "DisguiseFX": parseFXList;
        m_stealthSpeed: Real, "MoveThresholdSpeed": INI::parseVelocityReal;
        m_friendlyOpacityMin: Real = 0.5, "FriendlyOpacityMin": INI::parsePercentToReal;
        m_friendlyOpacityMax: Real = 1.0, "FriendlyOpacityMax": INI::parsePercentToReal;
        m_revealDistanceFromTarget: Real, "RevealDistanceFromTarget": INI::parseReal;
        m_disguiseTransitionFrames: u32, "DisguiseTransitionTime": INI::parseDurationUnsignedInt;
        m_disguiseRevealTransitionFrames: u32, "DisguiseRevealTransitionTime": INI::parseDurationUnsignedInt;
        m_pulseFrames: u32 = 30, "PulseFrequency": INI::parseDurationUnsignedInt;
        m_stealthDelay: u32 = 0xffffffff, "StealthDelay": INI::parseDurationUnsignedInt;
        m_stealthLevel: u32, "StealthForbiddenConditions": INI::parseBitString32(TheStealthLevelNames);
        m_blackMarketCheckFrames: u32, "BlackMarketCheckDelay": INI::parseDurationUnsignedInt;
        m_enemyDetectionEvaEvent: EvaMessage = EvaMessage::EVA_Invalid, "EnemyDetectionEvaEvent": parseEvaMessageFromIni;
        m_ownDetectionEvaEvent: EvaMessage = EvaMessage::EVA_Invalid, "OwnDetectionEvaEvent": parseEvaMessageFromIni;
        m_innateStealth: bool = true, "InnateStealth": INI::parseBool;
        m_orderIdleEnemiesToAttackMeUponReveal: bool, "OrderIdleEnemiesToAttackMeUponReveal": INI::parseBool;
        m_teamDisguised: bool, "DisguisesAsTeam": INI::parseBool;
        m_useRiderStealth: bool, "UseRiderStealth": INI::parseBool;
        m_grantedBySpecialPower: bool, "GrantedBySpecialPower": INI::parseBool;
    }
}
module_data!(StealthUpdateModuleData: UpdateModuleData);

/// Eva::parseEvaMessageFromIni
pub fn parseEvaMessageFromIni(ini: &mut INI) -> Result<EvaMessage> {
    INI::parseIndexList(TheEvaMessageNames)(ini)
}
