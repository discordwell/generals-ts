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

//! Translated to Rust and changed: of SalvageCrateCollide.cpp and SalvageCrateCollide.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SalvageCrateCollideModuleData : CrateCollideModuleData {
        /// Chance to get a weapon upgrade, if possible
        m_weaponChance: Real = 1.0, "WeaponChance": INI::parsePercentToReal;
        /// Chance to get a level, if weaponChance fails
        m_levelChance: Real = 0.25, "LevelChance": INI::parsePercentToReal;
        /// Chance to get money, if weaponChance fails
        m_moneyChance: Real = 0.75, "MoneyChance": INI::parsePercentToReal;
        /// How much, if we get money
        m_minimumMoney: i32 = 25, "MinMoney": INI::parseInt;
        /// How much, if we get money
        m_maximumMoney: i32 = 75, "MaxMoney": INI::parseInt;
    }
}
module_data!(SalvageCrateCollideModuleData: CrateCollideModuleData);
