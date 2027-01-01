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

//! Translated to Rust and changed: of UpgradeModule.cpp and UpgradeModule.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct UpgradeMuxData {
        m_triggerUpgradeNames: Vec<AsciiString>;
        m_activationUpgradeNames: Vec<AsciiString>, "TriggeredBy": INI::parseAsciiStringVector;
        m_conflictingUpgradeNames: Vec<AsciiString>, "ConflictsWith": INI::parseAsciiStringVector;
        m_removalUpgradeNames: Vec<AsciiString>, "RemovesUpgrades": INI::parseAsciiStringVector;
        m_fxListUpgrade: FXListRef, "FXListUpgrade": parseFXList;
        /// Activation only supports a single name currently
        m_activationMask: UpgradeMaskType;
        /// Conflicts support multiple listings, and they are an OR
        m_conflictingMask: UpgradeMaskType;
        m_requiresAllTriggers: bool, "RequiresAllTriggers": INI::parseBool;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct UpgradeModuleData : BehaviorModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
    }
}
module_data!(UpgradeModuleData: BehaviorModuleData);
