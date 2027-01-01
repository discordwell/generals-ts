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

//! Translated to Rust and changed: of PropagandaTowerBehavior.cpp and PropagandaTowerBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct PropagandaTowerBehaviorModuleData : UpdateModuleData {
        m_scanRadius: Real = 1.0, "Radius": INI::parseReal;
        /// how frequently we do an update scan
        m_scanDelayInFrames: u32 = 100, "DelayBetweenUpdates": INI::parseDurationUnsignedInt;
        /// how much % of max health we heal per second
        m_autoHealPercentPerSecond: Real = 0.01, "HealPercentEachSecond": INI::parsePercentToReal;
        m_pulseFX: FXListRef, "PulseFX": parseFXList;
        /// Upgrade required to use the upgraded pulse FX
        m_upgradeRequired: AsciiString, "UpgradeRequired": INI::parseAsciiString;
        m_upgradedAutoHealPercentPerSecond: Real = 0.02, "UpgradedHealPercentEachSecond": INI::parsePercentToReal;
        m_upgradedPulseFX: FXListRef, "UpgradedPulseFX": parseFXList;
        m_affectsSelf: bool, "AffectsSelf": INI::parseBool;
    }
}
module_data!(PropagandaTowerBehaviorModuleData: UpdateModuleData);
