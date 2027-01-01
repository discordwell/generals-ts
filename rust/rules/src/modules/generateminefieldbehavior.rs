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

//! Translated to Rust and changed: of GenerateMinefieldBehavior.cpp and GenerateMinefieldBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GenerateMinefieldBehaviorModuleData : BehaviorModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_mineName: AsciiString, "MineName": INI::parseAsciiString;
        m_mineNameUpgraded: AsciiString, "UpgradedMineName": INI::parseAsciiString;
        m_mineUpgradeTrigger: AsciiString, "UpgradedTriggeredBy": INI::parseAsciiString;
        m_genFX: FXListRef, "GenerationFX": parseFXList;
        m_distanceAroundObject: Real, "DistanceAroundObject": INI::parseReal;
        m_minesPerSquareFoot: Real, "MinesPerSquareFoot": INI::parseReal;
        m_randomJitter: Real, "RandomJitter": INI::parsePercentToReal;
        m_skipIfThisMuchUnderStructure: Real = 0.33, "SkipIfThisMuchUnderStructure": INI::parsePercentToReal;
        m_onDeath: bool, "GenerateOnlyOnDeath": INI::parseBool;
        m_borderOnly: bool = true, "BorderOnly": INI::parseBool;
        m_alwaysCircular: bool, "AlwaysCircular": INI::parseBool;
        m_upgradable: bool, "Upgradable": INI::parseBool;
        m_smartBorder: bool, "SmartBorder": INI::parseBool;
        m_smartBorderSkipInterior: bool = true, "SmartBorderSkipInterior": INI::parseBool;
    }
}
module_data!(GenerateMinefieldBehaviorModuleData: BehaviorModuleData, set);
impl GenerateMinefieldBehaviorModuleData {
    fn set(&mut self, rules: &mut Rules) {
        self.m_distanceAroundObject = rules.TheGlobalData.m_standardMinefieldDistance;
        self.m_minesPerSquareFoot = rules.TheGlobalData.m_standardMinefieldDensity
    }
}
