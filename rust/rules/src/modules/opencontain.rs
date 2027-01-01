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

//! Translated to Rust and changed: of OpenContain.cpp and OpenContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct OpenContainModuleData : UpdateModuleData {
        m_dieMuxData: DieMuxData, fields;
        /// how many things we can have inside (-1 = "I don't care")
        m_containMax: i32 = CONTAIN_MAX_UNKNOWN, "ContainMax": INI::parseInt;
        /// sound to play on entering
        m_enterSound: AsciiString, "EnterSound": parseAudioEventRTS;
        /// sound to play on exiting
        m_exitSound: AsciiString, "ExitSound": parseAudioEventRTS;
        /// Can the passengers shoot out of us?
        m_passengersAllowedToFire: bool, "PassengersAllowedToFire": INI::parseBool;
        /// The Firepoint bones are in our turret, not our chassis
        m_passengersInTurret: bool, "PassengersInTurret": INI::parseBool;
        /// Will alternate through ExitStart/End paths as we exit people.
        m_numberOfExitPaths: i32 = 1, "NumberOfExitPaths": INI::parseInt;
        m_damagePercentageToUnits: Real, "DamagePercentToUnits": INI::parsePercentToReal;
        /// Turn off the hardcoded burn death when killing guys in transport
        m_isBurnedDeathToUnits: bool = true, "BurnedDeathToUnits": INI::parseBool;
        m_doorOpenTime: u32 = 1, "DoorOpenTime": INI::parseDurationUnsignedInt;
        /// objects must have at least one of these kind of bits set to be contained by us
        m_allowInsideKindOf: KindOfMaskType = KindOfMaskType::ALL, "AllowInsideKindOf": KindOfMaskType::parseFromINI;
        /// objects must have NONE of these kind of bits set to be contained by us
        m_forbidInsideKindOf: KindOfMaskType, "ForbidInsideKindOf": KindOfMaskType::parseFromINI;
        /// Do our passengers get to use our weapon bonuses?
        m_weaponBonusPassedToPassengers: bool, "WeaponBonusPassedToPassengers": INI::parseBool;
        m_allowAlliesInside: bool = true, "AllowAlliesInside": INI::parseBool;
        m_allowEnemiesInside: bool = true, "AllowEnemiesInside": INI::parseBool;
        m_allowNeutralInside: bool = true, "AllowNeutralInside": INI::parseBool;
    }
}
module_data!(OpenContainModuleData: UpdateModuleData);
