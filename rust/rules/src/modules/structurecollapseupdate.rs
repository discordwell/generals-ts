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

//! Translated to Rust and changed: of StructureCollapseUpdate.cpp and StructureCollapseUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct StructureCollapseUpdateModuleData : UpdateModuleData {
        m_dieMuxData: DieMuxData, fields;
        m_minCollapseDelay: i32, "MinCollapseDelay": signed(INI::parseDurationUnsignedInt);
        m_maxCollapseDelay: i32, "MaxCollapseDelay": signed(INI::parseDurationUnsignedInt);
        m_minBurstDelay: i32 = 9999, "MinBurstDelay": signed(INI::parseDurationUnsignedInt);
        /// The C++ does not set it.
        m_maxBurstDelay: i32, "MaxBurstDelay": signed(INI::parseDurationUnsignedInt);
        m_bigBurstFrequency: i32, "BigBurstFrequency": INI::parseInt;
        m_collapseDamping: Real, "CollapseDamping": INI::parseReal;
        m_maxShudder: Real, "MaxShudder": INI::parseReal;
        m_ocls: [Vec<ObjectCreationListRef>; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize];
        m_fxs: [Vec<FXListRef>; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize];
        m_oclCount: [u32; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize] = [1; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize];
        m_fxCount: [u32; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize] = [1; StructureCollapsePhaseType::SC_PHASE_COUNT.0 as usize];
        "OCL": parseOCL;
        "FXList": parseFX;
    }
}
module_data!(StructureCollapseUpdateModuleData: UpdateModuleData);

fn parseFX(ini: &mut INI, data: &mut StructureCollapseUpdateModuleData, rules: &mut Rules) -> Result<()> {
    let scphase = INI::scanIndexList(ini.getNextToken()?, TheStructureCollapsePhaseNames)? as usize;
    eachToken(ini, |name| {
        data.m_fxs[scphase].push(rules.findFXList(name)); // could be null! this is OK!
        Ok(())
    })
}
fn parseOCL(ini: &mut INI, data: &mut StructureCollapseUpdateModuleData, rules: &mut Rules) -> Result<()> {
    let stphase = INI::scanIndexList(ini.getNextToken()?, TheStructureCollapsePhaseNames)? as usize;
    eachToken(ini, |name| {
        data.m_ocls[stphase].push(rules.findObjectCreationList(name)); // could be null! this is OK!
        Ok(())
    })
}
