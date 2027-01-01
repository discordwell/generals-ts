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

//! Translated to Rust and changed: of MissileLauncherBuildingUpdate.cpp and MissileLauncherBuildingUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MissileLauncherBuildingUpdateModuleData : UpdateModuleData {
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        /// in frames, time we should take to open the door
        m_doorOpenTime: u32, "DoorOpenTime": INI::parseDurationUnsignedInt;
        /// in frames, time we should leave the door open after firing the superweapon
        m_doorWaitOpenTime: u32, "DoorWaitOpenTime": INI::parseDurationUnsignedInt;
        /// in frames, time it takes to close the door
        m_doorClosingTime: u32, "DoorCloseTime": INI::parseDurationUnsignedInt;
        m_openingFX: FXListRef, "DoorOpeningFX": parseFXList;
        m_openFX: FXListRef, "DoorOpenFX": parseFXList;
        m_waitingToCloseFX: FXListRef, "DoorWaitingToCloseFX": parseFXList;
        m_closingFX: FXListRef, "DoorClosingFX": parseFXList;
        m_closedFX: FXListRef, "DoorClosedFX": parseFXList;
        m_openIdleAudio: AsciiString, "DoorOpenIdleAudio": parseAudioEventRTS;
    }
}
module_data!(MissileLauncherBuildingUpdateModuleData: UpdateModuleData);
