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

//! Translated to Rust and changed: of OCLUpdate.cpp and OCLUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct OCLUpdateModuleData : UpdateModuleData {
        m_ocl: ObjectCreationListRef, "OCL": parseObjectCreationList;
        m_factionOCL: Vec<OCLUpdateModuleData_FactionOCLInfo>, "FactionOCL": parseFactionObjectCreationList;
        m_minDelay: u32, "MinDelay": INI::parseDurationUnsignedInt;
        m_maxDelay: u32, "MaxDelay": INI::parseDurationUnsignedInt;
        /// Otherwise, it is created on top of myself
        m_isCreateAtEdge: bool, "CreateAtEdge": INI::parseBool;
        /// Faction has to be present before update will happen
        m_isFactionTriggered: bool, "FactionTriggered": INI::parseBool;
    }
}
module_data!(OCLUpdateModuleData: UpdateModuleData);

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct OCLUpdateModuleData_FactionOCLInfo {
        m_factionName: AsciiString;
        m_ocl: ObjectCreationListRef;
    }
}

fn parseFactionObjectCreationList(ini: &mut INI, all: &mut Vec<OCLUpdateModuleData_FactionOCLInfo>, rules: &mut Rules) -> Result<()> {
    if !equalNoCase(ini.getNextTokenBy(Seps::COLON)?, b"Faction") {
        return error("INI_INVALID_DATA", "");
    }
    let m_factionName = ini.getNextTokenBy(Seps::COLON)?.into();
    // The original asks for a token or NULL here and compares also NULL. As in the reference, a line that ends too early is an error.
    if !equalNoCase(ini.getNextTokenBy(Seps::COLON)?, b"OCL") {
        return error("INI_INVALID_DATA", "");
    }
    all.push(OCLUpdateModuleData_FactionOCLInfo { m_factionName, m_ocl: parseObjectCreationList(ini, rules)? });
    Ok(())
}
