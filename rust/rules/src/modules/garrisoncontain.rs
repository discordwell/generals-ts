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

//! Translated to Rust and changed: of GarrisonContain.cpp and GarrisonContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GarrisonContainModuleData : OpenContainModuleData {
        /// if T, then I heal objects that are inside of me
        m_doIHealObjects: bool, "HealObjects": INI::parseBool;
        /// the number of frames something inside of me takes to heal
        m_framesForFullHeal: Real = 1.0, "TimeForFullHeal": INI::parseDurationReal;
        m_mobileGarrison: bool, "MobileGarrison": INI::parseBool;
        m_immuneToClearBuildingAttacks: bool, "ImmuneToClearBuildingAttacks": INI::parseBool;
        /// a sensible default for a garrison container... few exceptions, firebase is one
        m_isEnclosingContainer: bool = true, "IsEnclosingContainer": INI::parseBool;
        m_initialRoster: GarrisonContainModuleData_InitialRoster;
        "InitialRoster": parseInitialRoster;
    }
}
module_data!(GarrisonContainModuleData: OpenContainModuleData, set);
impl GarrisonContainModuleData {
    fn set(&mut self, _: &mut Rules) {
        self.m_allowInsideKindOf = KindOfMaskType::of([KindOfType::KINDOF_INFANTRY])
    }
}

fields! {
    #[derive(Clone)]
    pub struct GarrisonContainModuleData_InitialRoster {
        templateName: AsciiString;
        count: i32;
    }
}

fn parseInitialRoster(ini: &mut INI, data: &mut GarrisonContainModuleData) -> Result<()> {
    let (templateName, count) = nameAndCount(ini)?;
    data.m_initialRoster = GarrisonContainModuleData_InitialRoster { templateName, count };
    Ok(())
}
