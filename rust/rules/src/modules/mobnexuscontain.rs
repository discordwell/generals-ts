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

//! Translated to Rust and changed: of MobNexusContain.cpp and MobNexusContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MobNexusContainModuleData : OpenContainModuleData {
        /// max units that can be inside us
        m_slotCapacity: i32, "Slots": INI::parseInt;
        m_exitPitchRate: Real, "ExitPitchRate": INI::parseAngularVelocityReal;
        m_scatterNearbyOnExit: bool = true, "ScatterNearbyOnExit": INI::parseBool;
        m_orientLikeContainerOnExit: bool, "OrientLikeContainerOnExit": INI::parseBool;
        m_keepContainerVelocityOnExit: bool, "KeepContainerVelocityOnExit": INI::parseBool;
        m_exitBone: AsciiString, "ExitBone": INI::parseAsciiString;
        m_initialPayload: MobNexusContainModuleData_InitialPayload;
        m_healthRegen: Real, "HealthRegen%PerSec": INI::parseReal;
        "InitialPayload": parseInitialPayload;
    }
}
module_data!(MobNexusContainModuleData: OpenContainModuleData, set);
impl MobNexusContainModuleData {
    fn set(&mut self, _: &mut Rules) {
        self.m_allowInsideKindOf = KindOfMaskType::of([KindOfType::KINDOF_INFANTRY])
    }
}

fields! {
    #[derive(Clone)]
    pub struct MobNexusContainModuleData_InitialPayload {
        name: AsciiString;
        count: i32;
    }
}

fn parseInitialPayload(ini: &mut INI, data: &mut MobNexusContainModuleData) -> Result<()> {
    let (name, count) = nameAndCount(ini)?;
    data.m_initialPayload = MobNexusContainModuleData_InitialPayload { name, count };
    Ok(())
}
