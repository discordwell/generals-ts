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

//! Translated to Rust and changed: of BoneFXUpdate.cpp and BoneFXUpdate.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct BoneLocInfo {
        /// bone name to use for effect pos
        boneName: AsciiString;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BaseBoneListInfo {
        locInfo: BoneLocInfo;
        gameClientDelay: RandomVariable;
        gameLogicDelay: RandomVariable;
        onlyOnce: bool = true;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BoneFXListInfo : BaseBoneListInfo {
        fx: FXListRef;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BoneOCLInfo : BaseBoneListInfo {
        ocl: ObjectCreationListRef;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BoneParticleSystemInfo : BaseBoneListInfo {
        particleSysTemplate: ParticleSystemTemplateRef;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BoneFXUpdateModuleData : UpdateModuleData {
        /// flags used to play or not play the effects
        m_damageFXTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageFXTypes": DamageTypeFlags::parseFlags;
        m_fxList: [[BoneFXListInfo; BONE_FX_MAX_BONES as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "PristineFXList1": places(0, 0, parseBoneFXList), "PristineFXList2": places(0, 1, parseBoneFXList), "PristineFXList3": places(0, 2, parseBoneFXList), "PristineFXList4": places(0, 3, parseBoneFXList), "PristineFXList5": places(0, 4, parseBoneFXList), "PristineFXList6": places(0, 5, parseBoneFXList), "PristineFXList7": places(0, 6, parseBoneFXList), "PristineFXList8": places(0, 7, parseBoneFXList), "DamagedFXList1": places(1, 0, parseBoneFXList), "DamagedFXList2": places(1, 1, parseBoneFXList), "DamagedFXList3": places(1, 2, parseBoneFXList), "DamagedFXList4": places(1, 3, parseBoneFXList), "DamagedFXList5": places(1, 4, parseBoneFXList), "DamagedFXList6": places(1, 5, parseBoneFXList), "DamagedFXList7": places(1, 6, parseBoneFXList), "DamagedFXList8": places(1, 7, parseBoneFXList), "ReallyDamagedFXList1": places(2, 0, parseBoneFXList), "ReallyDamagedFXList2": places(2, 1, parseBoneFXList), "ReallyDamagedFXList3": places(2, 2, parseBoneFXList), "ReallyDamagedFXList4": places(2, 3, parseBoneFXList), "ReallyDamagedFXList5": places(2, 4, parseBoneFXList), "ReallyDamagedFXList6": places(2, 5, parseBoneFXList), "ReallyDamagedFXList7": places(2, 6, parseBoneFXList), "ReallyDamagedFXList8": places(2, 7, parseBoneFXList), "RubbleFXList1": places(3, 0, parseBoneFXList), "RubbleFXList2": places(3, 1, parseBoneFXList), "RubbleFXList3": places(3, 2, parseBoneFXList), "RubbleFXList4": places(3, 3, parseBoneFXList), "RubbleFXList5": places(3, 4, parseBoneFXList), "RubbleFXList6": places(3, 5, parseBoneFXList), "RubbleFXList7": places(3, 6, parseBoneFXList), "RubbleFXList8": places(3, 7, parseBoneFXList);
        m_damageOCLTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageOCLTypes": DamageTypeFlags::parseFlags;
        m_OCL: [[BoneOCLInfo; BONE_FX_MAX_BONES as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "PristineOCL1": places(0, 0, parseBoneOCL), "PristineOCL2": places(0, 1, parseBoneOCL), "PristineOCL3": places(0, 2, parseBoneOCL), "PristineOCL4": places(0, 3, parseBoneOCL), "PristineOCL5": places(0, 4, parseBoneOCL), "PristineOCL6": places(0, 5, parseBoneOCL), "PristineOCL7": places(0, 6, parseBoneOCL), "PristineOCL8": places(0, 7, parseBoneOCL), "DamagedOCL1": places(1, 0, parseBoneOCL), "DamagedOCL2": places(1, 1, parseBoneOCL), "DamagedOCL3": places(1, 2, parseBoneOCL), "DamagedOCL4": places(1, 3, parseBoneOCL), "DamagedOCL5": places(1, 4, parseBoneOCL), "DamagedOCL6": places(1, 5, parseBoneOCL), "DamagedOCL7": places(1, 6, parseBoneOCL), "DamagedOCL8": places(1, 7, parseBoneOCL), "ReallyDamagedOCL1": places(2, 0, parseBoneOCL), "ReallyDamagedOCL2": places(2, 1, parseBoneOCL), "ReallyDamagedOCL3": places(2, 2, parseBoneOCL), "ReallyDamagedOCL4": places(2, 3, parseBoneOCL), "ReallyDamagedOCL5": places(2, 4, parseBoneOCL), "ReallyDamagedOCL6": places(2, 5, parseBoneOCL), "ReallyDamagedOCL7": places(2, 6, parseBoneOCL), "ReallyDamagedOCL8": places(2, 7, parseBoneOCL), "RubbleOCL1": places(3, 0, parseBoneOCL), "RubbleOCL2": places(3, 1, parseBoneOCL), "RubbleOCL3": places(3, 2, parseBoneOCL), "RubbleOCL4": places(3, 3, parseBoneOCL), "RubbleOCL5": places(3, 4, parseBoneOCL), "RubbleOCL6": places(3, 5, parseBoneOCL), "RubbleOCL7": places(3, 6, parseBoneOCL), "RubbleOCL8": places(3, 7, parseBoneOCL);
        m_damageParticleTypes: DamageTypeFlags = DamageTypeFlags::ALL, "DamageParticleTypes": DamageTypeFlags::parseFlags;
        m_particleSystem: [[BoneParticleSystemInfo; BONE_FX_MAX_BONES as usize]; BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize], "PristineParticleSystem1": places(0, 0, parseBoneParticleSystem), "PristineParticleSystem2": places(0, 1, parseBoneParticleSystem), "PristineParticleSystem3": places(0, 2, parseBoneParticleSystem), "PristineParticleSystem4": places(0, 3, parseBoneParticleSystem), "PristineParticleSystem5": places(0, 4, parseBoneParticleSystem), "PristineParticleSystem6": places(0, 5, parseBoneParticleSystem), "PristineParticleSystem7": places(0, 6, parseBoneParticleSystem), "PristineParticleSystem8": places(0, 7, parseBoneParticleSystem), "DamagedParticleSystem1": places(1, 0, parseBoneParticleSystem), "DamagedParticleSystem2": places(1, 1, parseBoneParticleSystem), "DamagedParticleSystem3": places(1, 2, parseBoneParticleSystem), "DamagedParticleSystem4": places(1, 3, parseBoneParticleSystem), "DamagedParticleSystem5": places(1, 4, parseBoneParticleSystem), "DamagedParticleSystem6": places(1, 5, parseBoneParticleSystem), "DamagedParticleSystem7": places(1, 6, parseBoneParticleSystem), "DamagedParticleSystem8": places(1, 7, parseBoneParticleSystem), "ReallyDamagedParticleSystem1": places(2, 0, parseBoneParticleSystem), "ReallyDamagedParticleSystem2": places(2, 1, parseBoneParticleSystem), "ReallyDamagedParticleSystem3": places(2, 2, parseBoneParticleSystem), "ReallyDamagedParticleSystem4": places(2, 3, parseBoneParticleSystem), "ReallyDamagedParticleSystem5": places(2, 4, parseBoneParticleSystem), "ReallyDamagedParticleSystem6": places(2, 5, parseBoneParticleSystem), "ReallyDamagedParticleSystem7": places(2, 6, parseBoneParticleSystem), "ReallyDamagedParticleSystem8": places(2, 7, parseBoneParticleSystem), "RubbleParticleSystem1": places(3, 0, parseBoneParticleSystem), "RubbleParticleSystem2": places(3, 1, parseBoneParticleSystem), "RubbleParticleSystem3": places(3, 2, parseBoneParticleSystem), "RubbleParticleSystem4": places(3, 3, parseBoneParticleSystem), "RubbleParticleSystem5": places(3, 4, parseBoneParticleSystem), "RubbleParticleSystem6": places(3, 5, parseBoneParticleSystem), "RubbleParticleSystem7": places(3, 6, parseBoneParticleSystem), "RubbleParticleSystem8": places(3, 7, parseBoneParticleSystem);
    }
}
module_data!(BoneFXUpdateModuleData: UpdateModuleData);

fn parseFXLocInfo(ini: &mut INI, locInfo: &mut BoneLocInfo) -> Result<()> {
    locInfo.boneName = ini.getNextSubToken("bone")?.into();
    Ok(())
}
fn parseRandomDelay(ini: &mut INI) -> Result<RandomVariable> {
    let (low, high) = (INI::parseDurationReal(ini)?, INI::parseDurationReal(ini)?);
    Ok(RandomVariable { m_type: DistributionType::UNIFORM, m_low: low, m_high: high })
}
fn parseBoneFXList(ini: &mut INI, info: &mut BoneFXListInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.onlyOnce = INI::scanBool(ini.getNextSubToken("onlyonce")?)?;
    info.gameLogicDelay = parseRandomDelay(ini)?;
    info.fx = rules.findFXList(ini.getNextSubToken("fxlist")?);
    Ok(())
}
fn parseBoneOCL(ini: &mut INI, info: &mut BoneOCLInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.onlyOnce = INI::scanBool(ini.getNextSubToken("onlyonce")?)?;
    info.gameLogicDelay = parseRandomDelay(ini)?;
    info.ocl = rules.findObjectCreationList(ini.getNextSubToken("ocl")?);
    Ok(())
}
fn parseBoneParticleSystem(ini: &mut INI, info: &mut BoneParticleSystemInfo, rules: &mut Rules) -> Result<()> {
    parseFXLocInfo(ini, &mut info.locInfo)?;
    info.onlyOnce = INI::scanBool(ini.getNextSubToken("onlyonce")?)?;
    info.gameClientDelay = parseRandomDelay(ini)?;
    info.particleSysTemplate = rules.findParticleSystemTemplate(ini.getNextSubToken("psys")?);
    Ok(())
}
impl Rated for BaseBoneListInfo {
    fn rate(&mut self, steps: u32, _: &str) {
        for delay in [&mut self.gameClientDelay, &mut self.gameLogicDelay] {
            delay.m_low.rate(steps, "parseDurationReal");
            delay.m_high.rate(steps, "parseDurationReal")
        }
    }
}
macro_rules! rated {
    ($($Info:ident)*) => {$(
        impl Rated for $Info {
            fn rate(&mut self, steps: u32, parse: &str) {
                self.base.rate(steps, parse)
            }
        }
    )*};
}
rated!(BoneFXListInfo BoneOCLInfo BoneParticleSystemInfo);
