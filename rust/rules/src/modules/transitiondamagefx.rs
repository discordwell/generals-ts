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

//! Translated to Rust and changed: of TransitionDamageFX.cpp and TransitionDamageFX.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct FXLocInfo {
        /// location is bone or coord
        locType: i32 = FX_DAMAGE_LOC_TYPE_COORD;
        /// bone name to use for effect pos
        boneName: AsciiString;
        /// if true, boneName is a prefix and we will do the effect at one of the bones with that prefix
        randomBone: bool;
        /// location is a specified point in space
        loc: Coord3D;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FXDamageFXListInfo {
        fx: FXListRef;
        locInfo: FXLocInfo;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FXDamageOCLInfo {
        ocl: ObjectCreationListRef;
        locInfo: FXLocInfo;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FXDamageParticleSystemInfo {
        particleSysTemplate: ParticleSystemTemplateRef;
        locInfo: FXLocInfo;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TransitionDamageFXModuleData : DamageModuleData {
        /// flags used to play or not play the effects
        m_damageFXTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageFXTypes": DamageTypeFlags::parseFlags;
        m_fxList: [[FXDamageFXListInfo; DAMAGE_MODULE_MAX_FX as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "DamagedFXList1": places(1, 0, parseDamageFXList), "DamagedFXList2": places(1, 1, parseDamageFXList), "DamagedFXList3": places(1, 2, parseDamageFXList), "DamagedFXList4": places(1, 3, parseDamageFXList), "DamagedFXList5": places(1, 4, parseDamageFXList), "DamagedFXList6": places(1, 5, parseDamageFXList), "DamagedFXList7": places(1, 6, parseDamageFXList), "DamagedFXList8": places(1, 7, parseDamageFXList), "DamagedFXList9": places(1, 8, parseDamageFXList), "DamagedFXList10": places(1, 9, parseDamageFXList), "DamagedFXList11": places(1, 10, parseDamageFXList), "DamagedFXList12": places(1, 11, parseDamageFXList), "ReallyDamagedFXList1": places(2, 0, parseDamageFXList), "ReallyDamagedFXList2": places(2, 1, parseDamageFXList), "ReallyDamagedFXList3": places(2, 2, parseDamageFXList), "ReallyDamagedFXList4": places(2, 3, parseDamageFXList), "ReallyDamagedFXList5": places(2, 4, parseDamageFXList), "ReallyDamagedFXList6": places(2, 5, parseDamageFXList), "ReallyDamagedFXList7": places(2, 6, parseDamageFXList), "ReallyDamagedFXList8": places(2, 7, parseDamageFXList), "ReallyDamagedFXList9": places(2, 8, parseDamageFXList), "ReallyDamagedFXList10": places(2, 9, parseDamageFXList), "ReallyDamagedFXList11": places(2, 10, parseDamageFXList), "ReallyDamagedFXList12": places(2, 11, parseDamageFXList), "RubbleFXList1": places(3, 0, parseDamageFXList), "RubbleFXList2": places(3, 1, parseDamageFXList), "RubbleFXList3": places(3, 2, parseDamageFXList), "RubbleFXList4": places(3, 3, parseDamageFXList), "RubbleFXList5": places(3, 4, parseDamageFXList), "RubbleFXList6": places(3, 5, parseDamageFXList), "RubbleFXList7": places(3, 6, parseDamageFXList), "RubbleFXList8": places(3, 7, parseDamageFXList), "RubbleFXList9": places(3, 8, parseDamageFXList), "RubbleFXList10": places(3, 9, parseDamageFXList), "RubbleFXList11": places(3, 10, parseDamageFXList), "RubbleFXList12": places(3, 11, parseDamageFXList);
        m_damageOCLTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageOCLTypes": DamageTypeFlags::parseFlags;
        m_OCL: [[FXDamageOCLInfo; DAMAGE_MODULE_MAX_FX as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "DamagedOCL1": places(1, 0, parseDamageOCL), "DamagedOCL2": places(1, 1, parseDamageOCL), "DamagedOCL3": places(1, 2, parseDamageOCL), "DamagedOCL4": places(1, 3, parseDamageOCL), "DamagedOCL5": places(1, 4, parseDamageOCL), "DamagedOCL6": places(1, 5, parseDamageOCL), "DamagedOCL7": places(1, 6, parseDamageOCL), "DamagedOCL8": places(1, 7, parseDamageOCL), "DamagedOCL9": places(1, 8, parseDamageOCL), "DamagedOCL10": places(1, 9, parseDamageOCL), "DamagedOCL11": places(1, 10, parseDamageOCL), "DamagedOCL12": places(1, 11, parseDamageOCL), "ReallyDamagedOCL1": places(2, 0, parseDamageOCL), "ReallyDamagedOCL2": places(2, 1, parseDamageOCL), "ReallyDamagedOCL3": places(2, 2, parseDamageOCL), "ReallyDamagedOCL4": places(2, 3, parseDamageOCL), "ReallyDamagedOCL5": places(2, 4, parseDamageOCL), "ReallyDamagedOCL6": places(2, 5, parseDamageOCL), "ReallyDamagedOCL7": places(2, 6, parseDamageOCL), "ReallyDamagedOCL8": places(2, 7, parseDamageOCL), "ReallyDamagedOCL9": places(2, 8, parseDamageOCL), "ReallyDamagedOCL10": places(2, 9, parseDamageOCL), "ReallyDamagedOCL11": places(2, 10, parseDamageOCL), "ReallyDamagedOCL12": places(2, 11, parseDamageOCL), "RubbleOCL1": places(3, 0, parseDamageOCL), "RubbleOCL2": places(3, 1, parseDamageOCL), "RubbleOCL3": places(3, 2, parseDamageOCL), "RubbleOCL4": places(3, 3, parseDamageOCL), "RubbleOCL5": places(3, 4, parseDamageOCL), "RubbleOCL6": places(3, 5, parseDamageOCL), "RubbleOCL7": places(3, 6, parseDamageOCL), "RubbleOCL8": places(3, 7, parseDamageOCL), "RubbleOCL9": places(3, 8, parseDamageOCL), "RubbleOCL10": places(3, 9, parseDamageOCL), "RubbleOCL11": places(3, 10, parseDamageOCL), "RubbleOCL12": places(3, 11, parseDamageOCL);
        m_damageParticleTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageParticleTypes": DamageTypeFlags::parseFlags;
        m_particleSystem: [[FXDamageParticleSystemInfo; DAMAGE_MODULE_MAX_FX as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "DamagedParticleSystem1": places(1, 0, parseDamageParticleSystem), "DamagedParticleSystem2": places(1, 1, parseDamageParticleSystem), "DamagedParticleSystem3": places(1, 2, parseDamageParticleSystem), "DamagedParticleSystem4": places(1, 3, parseDamageParticleSystem), "DamagedParticleSystem5": places(1, 4, parseDamageParticleSystem), "DamagedParticleSystem6": places(1, 5, parseDamageParticleSystem), "DamagedParticleSystem7": places(1, 6, parseDamageParticleSystem), "DamagedParticleSystem8": places(1, 7, parseDamageParticleSystem), "DamagedParticleSystem9": places(1, 8, parseDamageParticleSystem), "DamagedParticleSystem10": places(1, 9, parseDamageParticleSystem), "DamagedParticleSystem11": places(1, 10, parseDamageParticleSystem), "DamagedParticleSystem12": places(1, 11, parseDamageParticleSystem), "ReallyDamagedParticleSystem1": places(2, 0, parseDamageParticleSystem), "ReallyDamagedParticleSystem2": places(2, 1, parseDamageParticleSystem), "ReallyDamagedParticleSystem3": places(2, 2, parseDamageParticleSystem), "ReallyDamagedParticleSystem4": places(2, 3, parseDamageParticleSystem), "ReallyDamagedParticleSystem5": places(2, 4, parseDamageParticleSystem), "ReallyDamagedParticleSystem6": places(2, 5, parseDamageParticleSystem), "ReallyDamagedParticleSystem7": places(2, 6, parseDamageParticleSystem), "ReallyDamagedParticleSystem8": places(2, 7, parseDamageParticleSystem), "ReallyDamagedParticleSystem9": places(2, 8, parseDamageParticleSystem), "ReallyDamagedParticleSystem10": places(2, 9, parseDamageParticleSystem), "ReallyDamagedParticleSystem11": places(2, 10, parseDamageParticleSystem), "ReallyDamagedParticleSystem12": places(2, 11, parseDamageParticleSystem), "RubbleParticleSystem1": places(3, 0, parseDamageParticleSystem), "RubbleParticleSystem2": places(3, 1, parseDamageParticleSystem), "RubbleParticleSystem3": places(3, 2, parseDamageParticleSystem), "RubbleParticleSystem4": places(3, 3, parseDamageParticleSystem), "RubbleParticleSystem5": places(3, 4, parseDamageParticleSystem), "RubbleParticleSystem6": places(3, 5, parseDamageParticleSystem), "RubbleParticleSystem7": places(3, 6, parseDamageParticleSystem), "RubbleParticleSystem8": places(3, 7, parseDamageParticleSystem), "RubbleParticleSystem9": places(3, 8, parseDamageParticleSystem), "RubbleParticleSystem10": places(3, 9, parseDamageParticleSystem), "RubbleParticleSystem11": places(3, 10, parseDamageParticleSystem), "RubbleParticleSystem12": places(3, 11, parseDamageParticleSystem);
    }
}
module_data!(TransitionDamageFXModuleData: DamageModuleData);

fn parseFXLocInfo(ini: &mut INI, locInfo: &mut FXLocInfo) -> Result<()> {
    let token = ini.getNextTokenBy(Seps::COLON)?;
    if equalNoCase(token, b"bone") {
        // save bone name and location type
        locInfo.boneName = ini.getNextToken()?.into();
        locInfo.locType = FX_DAMAGE_LOC_TYPE_BONE;
        // bones are followed by RandomBone:<Yes|No>, if random bone is yes, the bone name is assumed to be a "base bone name" and we will find all the bones with that prefix
        // when picking an effect position.  If it's no, the bone name is assumed to be explicit
        locInfo.randomBone = INI::scanBool(ini.getNextSubToken("randombone")?)?
    } else if equalNoCase(token, b"loc") {
        // save location and location type
        locInfo.loc.x = INI::scanReal(ini.getNextSubToken("X")?)?;
        locInfo.loc.y = INI::scanReal(ini.getNextSubToken("Y")?)?;
        locInfo.loc.z = INI::scanReal(ini.getNextSubToken("Z")?)?;
        locInfo.locType = FX_DAMAGE_LOC_TYPE_COORD
    } else {
        return error("INI_INVALID_DATA", "");
    }
    Ok(())
}
fn parseDamageFXList(ini: &mut INI, info: &mut FXDamageFXListInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.fx = rules.findFXList(ini.getNextSubToken("fxlist")?);
    Ok(())
}
fn parseDamageOCL(ini: &mut INI, info: &mut FXDamageOCLInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.ocl = rules.findObjectCreationList(ini.getNextSubToken("ocl")?);
    Ok(())
}
fn parseDamageParticleSystem(ini: &mut INI, info: &mut FXDamageParticleSystemInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.particleSysTemplate = rules.findParticleSystemTemplate(ini.getNextSubToken("psys")?);
    Ok(())
}
