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

//! Translated to Rust and changed: of StructureToppleUpdate.cpp and StructureToppleUpdate.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct AngleFXInfo {
        angle: Real;
        fxList: FXListRef;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct StructureToppleUpdateModuleData : UpdateModuleData {
        m_dieMuxData: DieMuxData, fields;
        m_minToppleDelay: i32, "MinToppleDelay": signed(INI::parseDurationUnsignedInt);
        m_maxToppleDelay: i32, "MaxToppleDelay": signed(INI::parseDurationUnsignedInt);
        m_structuralIntegrity: Real = 0.1, "StructuralIntegrity": INI::parseReal;
        m_structuralDecay: Real, "StructuralDecay": INI::parseReal;
        /// flags used to play or not play the effects
        m_damageFXTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageFXTypes": DamageTypeFlags::parseFlags;
        m_toppleStartFXList: FXListRef, "ToppleStartFX": parseFXList;
        m_toppleDelayFXList: FXListRef, "ToppleDelayFX": parseFXList;
        m_toppleFXList: FXListRef, "TopplingFX": parseFXList;
        m_toppleDoneFXList: FXListRef, "ToppleDoneFX": parseFXList;
        m_crushingFXList: FXListRef, "CrushingFX": parseFXList;
        m_crushingWeaponName: AsciiString, "CrushingWeaponName": INI::parseAsciiString;
        m_minToppleBurstDelay: i32, "MinToppleBurstDelay": signed(INI::parseDurationUnsignedInt);
        m_maxToppleBurstDelay: i32, "MaxToppleBurstDelay": signed(INI::parseDurationUnsignedInt);
        m_ocls: [Vec<ObjectCreationListRef>; StructureTopplePhaseType::ST_PHASE_COUNT.0 as usize];
        m_oclCount: [u32; StructureTopplePhaseType::ST_PHASE_COUNT.0 as usize] = [1; StructureTopplePhaseType::ST_PHASE_COUNT.0 as usize];
        angleFX: Vec<AngleFXInfo>;
        "OCL": parseOCL;
        "AngleFX": parseAngleFX;
    }
}
module_data!(StructureToppleUpdateModuleData: UpdateModuleData);

fn parseOCL(ini: &mut INI, data: &mut StructureToppleUpdateModuleData, rules: &mut Rules) -> Result<()> {
    let stphase = INI::scanIndexList(ini.getNextToken()?, TheStructureTopplePhaseNames)? as usize;
    eachToken(ini, |name| {
        data.m_ocls[stphase].push(rules.findObjectCreationList(name)); // could be null! this is OK!
        Ok(())
    })
}
fn parseAngleFX(ini: &mut INI, data: &mut StructureToppleUpdateModuleData, rules: &mut Rules) -> Result<()> {
    let angle = INI::parseReal(ini)? * PI / 180.0; // convert from degrees to radians.
    data.angleFX.push(AngleFXInfo { angle, fxList: parseFXList(ini, rules)? });
    Ok(())
}
