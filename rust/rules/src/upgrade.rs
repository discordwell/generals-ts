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

//! Translated to Rust and changed: of Upgrade.h and Upgrade.cpp the template of an upgrade and the center of all of them.

use crate::*;
use bitflags::UpgradeMaskType;
use enums::*;
use fields::fields;
use ini::LOGICFRAMES_PER_SECOND;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct UpgradeTemplate {
        /// upgrade type (PLAYER or OBJECT)
        m_type: UpgradeType = UpgradeType::UPGRADE_TYPE_PLAYER, "Type": INI::parseIndexList(TheUpgradeTypeNames);
        m_name: AsciiString;
        m_nameKey: NameKeyType;
        /// String manager label for UI display name
        m_displayNameLabel: AsciiString, "DisplayName": INI::parseAsciiString;
        /// database # for how long it takes to "build" this
        m_buildTime: Real, "BuildTime": INI::parseReal;
        /// cost for production
        m_cost: i32, "BuildCost": INI::parseInt;
        /// Unique bitmask for this upgrade template
        m_upgradeMask: UpgradeMaskType;
        /// Sound played when upgrade researched.
        m_researchSound: AsciiString, "ResearchSound": parseAudioEventRTS;
        /// Secondary sound played when upgrade researched.
        m_unitSpecificSound: AsciiString, "UnitSpecificSound": parseAudioEventRTS;
        /// A value used by the academy to evaluate advice based on what players do.
        m_academyClassificationType: AcademyClassificationType = AcademyClassificationType::ACT_NONE, "AcademyClassify": INI::parseIndexList(TheAcademyClassificationTypeNames);
        /// "Queue" images to show in the build queue
        m_buttonImageName: AsciiString, "ButtonImage": INI::parseAsciiString;
    }
}
pub type UpgradeTemplateRef = Ref<UpgradeTemplate>;
/// It has no overrides: what a map changes stays until the program ends.
pub type UpgradeCenter = Overridables<UpgradeTemplate>;

impl UpgradeTemplate {
    /// Calculate the time it takes (in logic frames) for a player to build this UpgradeTemplate
    pub fn calcTimeToBuild(&self, steps: u32) -> i32 {
        ini::framesToSteps(math::basetype::REAL_TO_INT(self.m_buildTime * LOGICFRAMES_PER_SECOND as Real) as u32, steps) as i32
    }
    /// Calculate the cost takes this player to build this upgrade
    pub fn calcCostToBuild(&self) -> i32 {
        self.m_cost
    }
}
fn getVetUpgradeName(v: VeterancyLevel) -> String {
    format!("Upgrade_Veterancy_{}", TheVeterancyNames[v.0 as usize])
}

impl Rules {
    pub fn findUpgradeByKey(&self, key: NameKeyType) -> UpgradeTemplateRef {
        self.TheUpgradeCenter.find(key)
    }
    /// The same in a game, where no name is new any more
    pub fn knownUpgrade(&self, name: &[u8]) -> UpgradeTemplateRef {
        self.TheNameKeyGenerator.findKey(name).map_or(Ref::NONE, |key| self.findUpgradeByKey(key))
    }
    pub fn findUpgrade(&mut self, name: &[u8]) -> UpgradeTemplateRef {
        self.TheUpgradeCenter.find(self.TheNameKeyGenerator.nameToKey(name))
    }
    pub fn findVeterancyUpgrade(&mut self, level: VeterancyLevel) -> UpgradeTemplateRef {
        self.findUpgrade(getVetUpgradeName(level).as_bytes())
    }
    /// What an object needs or has: the names of upgrades as one set of bits.
    pub fn upgradeMask(&mut self, names: &[AsciiString]) -> UpgradeMaskType {
        let mut mask = UpgradeMaskType::NONE;
        for name in names {
            let upgrade = self.findUpgrade(name);
            if upgrade.is_some() {
                mask.set_BitFlags(self.TheUpgradeCenter[upgrade].m_upgradeMask)
            }
        }
        mask
    }

    /// UpgradeCenter::init: the names of the veterancy levels are upgrades of objects, before all that the files have.
    pub fn initUpgradeCenter(&mut self) {
        for v in [VeterancyLevel::LEVEL_VETERAN, VeterancyLevel::LEVEL_ELITE, VeterancyLevel::LEVEL_HEROIC] {
            let up = self.newUpgrade(getVetUpgradeName(v).as_bytes());
            let up = &mut self.TheUpgradeCenter[up];
            up.m_type = UpgradeType::UPGRADE_TYPE_OBJECT; // veterancy "upgrades" are always per-object, not per-player
            up.m_displayNameLabel.clear(); // should never be displayed
            (up.m_buildTime, up.m_cost) = (0.0, 0)
        }
    }
    /// Allocate a new upgrade template
    fn newUpgrade(&mut self, name: &[u8]) -> UpgradeTemplateRef {
        let standard = self.findUpgrade(b"DefaultUpgrade");
        let mut new = if standard.is_some() { self.TheUpgradeCenter[standard].clone() } else { UpgradeTemplate::default() };
        new.m_name = name.into();
        new.m_nameKey = self.TheNameKeyGenerator.nameToKey(name);
        new.m_upgradeMask = UpgradeMaskType::bit(self.TheUpgradeCenter.iter().count() as i32);
        self.TheUpgradeCenter.put(new.m_nameKey, new, false)
    }
    /// UpgradeCenter::parseUpgradeDefinition
    pub fn parseUpgradeDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let known = rules.findUpgrade(name);
        let at = if known.is_some() { known } else { rules.newUpgrade(name) };
        let mut upgrade = rules.TheUpgradeCenter[at].clone();
        ini.initFromINI(&mut upgrade, rules)?;
        rules.TheUpgradeCenter[at] = upgrade;
        Ok(())
    }
}

pub fn parseUpgradeTemplate(ini: &mut INI, rules: &mut Rules) -> Result<UpgradeTemplateRef> {
    Ok(rules.findUpgrade(ini.getNextToken()?))
}
