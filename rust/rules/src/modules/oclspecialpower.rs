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

//! Translated to Rust and changed: of OCLSpecialPower.cpp and OCLSpecialPower.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct OCLSpecialPowerModuleData : SpecialPowerModuleData {
        m_upgradeOCL: Vec<OCLSpecialPowerModuleData_Upgrades>, "UpgradeOCL": parseOCLUpgradePair;
        m_defaultOCL: ObjectCreationListRef, "OCL": parseObjectCreationList;
        m_createLoc: OCLCreateLocType = OCLCreateLocType::CREATE_AT_EDGE_NEAR_SOURCE, "CreateLocation": INI::parseIndexList(TheOCLCreateLocTypeNames);
        /// Adjust target to nearest Passable cell
        m_isOCLAdjustPositionToPassable: bool, "OCLAdjustPositionToPassable": INI::parseBool;
        /// We need to know what the final product is going to be for script placement calculations for construction sites like the sneak attack.
        m_referenceThingName: AsciiString, "ReferenceObject": INI::parseAsciiString;
    }
}
module_data!(OCLSpecialPowerModuleData: SpecialPowerModuleData);

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct OCLSpecialPowerModuleData_Upgrades {
        m_science: ScienceType = ScienceType::SCIENCE_INVALID;
        m_ocl: ObjectCreationListRef;
    }
}

fn parseOCLUpgradePair(ini: &mut INI, all: &mut Vec<OCLSpecialPowerModuleData_Upgrades>, rules: &mut Rules) -> Result<()> {
    all.push(OCLSpecialPowerModuleData_Upgrades { m_science: parseScience(ini, rules)?, m_ocl: parseObjectCreationList(ini, rules)? });
    Ok(())
}
