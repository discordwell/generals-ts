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

//! Translated to Rust and changed: of CrateSystem.h and CrateSystem.cpp when somebody who dies leaves a crate behind, and which.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;

#[derive(Clone, Default, PartialEq, Debug)]
pub struct crateCreationEntry {
    pub crateName: AsciiString,
    pub crateChance: Real,
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CrateTemplate {
        m_name: AsciiString;
        /// Condition for random percentage chance of creating
        m_creationChance: Real, "CreationChance": INI::parseReal;
        /// Condition specifing level of killed unit
        m_veterancyLevel: VeterancyLevel = VeterancyLevel::LEVEL_INVALID, "VeterancyLevel": INI::parseIndexList(TheVeterancyNames);
        /// Must be killed by something with all these bits set
        m_killedByTypeKindof: KindOfMaskType, "KilledByType": KindOfMaskType::parseFromINI;
        /// Must be killed by something posessing this science
        m_killerScience: ScienceType = ScienceType::SCIENCE_INVALID, "KillerScience": parseScience;
        /// CreationChance is for this CrateData to succeed, this list controls one-of-n crates created on success
        m_possibleCrates: Vec<crateCreationEntry>, "CrateObject": parseCrateCreationEntry;
        /// Design needs crates to be owned sometimes.
        m_isOwnedByMaker: bool, "OwnedByMaker": INI::parseBool;
    }
}
fn parseCrateCreationEntry(ini: &mut INI, all: &mut Vec<crateCreationEntry>) -> Result<()> {
    all.push(crateCreationEntry { crateName: ini.getNextToken()?.into(), crateChance: INI::scanReal(ini.getNextToken()?)? });
    Ok(())
}

pub type CrateTemplateRef = Ref<CrateTemplate>;
pub type CrateSystem = Overridables<CrateTemplate>;

impl Rules {
    /// It gives the last override.
    pub fn findCrateTemplate(&mut self, name: &[u8]) -> CrateTemplateRef {
        let at = self.TheCrateSystem.find(self.TheNameKeyGenerator.nameToKey(name));
        if at.is_some() { self.TheCrateSystem.getFinalOverride(at) } else { at }
    }
    /// CrateSystem::parseCrateTemplateDefinition
    pub fn parseCrateTemplateDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        let known = rules.findCrateTemplate(name);
        let from = if known.is_some() { known } else { rules.findCrateTemplate(b"DefaultCrate") };
        let mut crateTemplate = if from.is_some() { rules.TheCrateSystem[from].clone() } else { CrateTemplate::default() };
        crateTemplate.m_name = name.into();
        ini.initFromINI(&mut crateTemplate, rules)?;
        rules.TheCrateSystem.put(rules.TheNameKeyGenerator.nameToKey(name), crateTemplate, isOverride);
        Ok(())
    }
}
