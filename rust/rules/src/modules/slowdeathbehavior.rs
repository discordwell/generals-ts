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

//! Translated to Rust and changed: of SlowDeathBehavior.cpp and SlowDeathBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SlowDeathBehaviorModuleData : UpdateModuleData {
        m_dieMuxData: DieMuxData, fields;
        m_sinkRate: Real, "SinkRate": INI::parseVelocityReal;
        m_probabilityModifier: i32 = 10, "ProbabilityModifier": INI::parseInt;
        m_modifierBonusPerOverkillPercent: Real, "ModifierBonusPerOverkillPercent": INI::parsePercentToReal;
        m_sinkDelay: u32, "SinkDelay": INI::parseDurationUnsignedInt;
        m_sinkDelayVariance: u32, "SinkDelayVariance": INI::parseDurationUnsignedInt;
        m_destructionAltitude: Real = -10.0, "DestructionAltitude": INI::parseReal;
        m_destructionDelay: u32, "DestructionDelay": INI::parseDurationUnsignedInt;
        m_destructionDelayVariance: u32, "DestructionDelayVariance": INI::parseDurationUnsignedInt;
        m_fx: [Vec<FXListRef>; SlowDeathPhaseType::SD_PHASE_COUNT.0 as usize];
        m_ocls: [Vec<ObjectCreationListRef>; SlowDeathPhaseType::SD_PHASE_COUNT.0 as usize];
        m_weapons: [Vec<WeaponTemplateRef>; SlowDeathPhaseType::SD_PHASE_COUNT.0 as usize];
        m_flingForce: Real, "FlingForce": perFrame(INI::parseReal);
        m_flingForceVariance: Real, "FlingForceVariance": perFrame(INI::parseReal);
        m_flingPitch: Real, "FlingPitch": INI::parseAngleReal;
        m_flingPitchVariance: Real, "FlingPitchVariance": INI::parseAngleReal;
        /// used to keep track of whether m_fx,m_ocls,m_weapons actually contain anything.
        m_maskOfLoadedEffects: i32;
        "FX": parseFX;
        "OCL": parseOCL;
        "Weapon": parseWeapon;
    }
}
module_data!(SlowDeathBehaviorModuleData: UpdateModuleData);

fn parseFX(ini: &mut INI, data: &mut SlowDeathBehaviorModuleData, rules: &mut Rules) -> Result<()> {
    let sdphase = INI::scanIndexList(ini.getNextToken()?, TheSlowDeathPhaseNames)? as usize;
    eachToken(ini, |name| {
        let fxl = rules.findFXList(name); // could be null! this is OK!
        data.m_fx[sdphase].push(fxl);
        if fxl.is_some() {
            data.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_FX
        }
        Ok(())
    })
}
fn parseOCL(ini: &mut INI, data: &mut SlowDeathBehaviorModuleData, rules: &mut Rules) -> Result<()> {
    let sdphase = INI::scanIndexList(ini.getNextToken()?, TheSlowDeathPhaseNames)? as usize;
    eachToken(ini, |name| {
        let ocl = rules.findObjectCreationList(name); // could be null! this is OK!
        data.m_ocls[sdphase].push(ocl);
        if ocl.is_some() {
            data.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_OCL
        }
        Ok(())
    })
}
fn parseWeapon(ini: &mut INI, data: &mut SlowDeathBehaviorModuleData, rules: &mut Rules) -> Result<()> {
    let sdphase = INI::scanIndexList(ini.getNextToken()?, TheSlowDeathPhaseNames)? as usize;
    eachToken(ini, |name| {
        let wt = rules.findWeaponTemplate(name); // could be null! this is OK!
        data.m_weapons[sdphase].push(wt);
        if wt.is_some() {
            data.m_maskOfLoadedEffects |= SlowDeathBehaviorModuleData_HAS_WEAPON
        }
        Ok(())
    })
}
