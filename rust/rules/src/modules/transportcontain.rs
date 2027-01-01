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

//! Translated to Rust and changed: of TransportContain.cpp and TransportContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TransportContainModuleData : OpenContainModuleData {
        /// max units that can be inside us
        m_slotCapacity: i32, "Slots": INI::parseInt;
        m_exitPitchRate: Real, "ExitPitchRate": INI::parseAngularVelocityReal;
        m_exitBone: AsciiString, "ExitBone": INI::parseAsciiString;
        m_initialPayload: TransportContainModuleData_InitialPayload;
        m_healthRegen: Real, "HealthRegen%PerSec": INI::parseReal;
        m_exitDelay: u32, "ExitDelay": INI::parseDurationUnsignedInt;
        m_scatterNearbyOnExit: bool = true, "ScatterNearbyOnExit": INI::parseBool;
        m_orientLikeContainerOnExit: bool, "OrientLikeContainerOnExit": INI::parseBool;
        m_keepContainerVelocityOnExit: bool, "KeepContainerVelocityOnExit": INI::parseBool;
        m_goAggressiveOnExit: bool, "GoAggressiveOnExit": INI::parseBool;
        m_armedRidersUpgradeWeaponSet: bool, "ArmedRidersUpgradeMyWeaponSet": INI::parseBool;
        m_resetMoodCheckTimeOnExit: bool = true, "ResetMoodCheckTimeOnExit": INI::parseBool;
        m_destroyRidersWhoAreNotFreeToExit: bool, "DestroyRidersWhoAreNotFreeToExit": INI::parseBool;
        m_isDelayExitInAir: bool, "DelayExitInAir": INI::parseBool;
        "InitialPayload": parseInitialPayload;
    }
}
module_data!(TransportContainModuleData: OpenContainModuleData, set);
impl TransportContainModuleData {
    fn set(&mut self, _: &mut Rules) {
        self.m_allowInsideKindOf = KindOfMaskType::of([KindOfType::KINDOF_INFANTRY])
    }
}

fields! {
    #[derive(Clone)]
    pub struct TransportContainModuleData_InitialPayload {
        name: AsciiString;
        count: i32;
    }
}

fn parseInitialPayload(ini: &mut INI, data: &mut TransportContainModuleData) -> Result<()> {
    let (name, count) = nameAndCount(ini)?;
    data.m_initialPayload = TransportContainModuleData_InitialPayload { name, count };
    Ok(())
}
