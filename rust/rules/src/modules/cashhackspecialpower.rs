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

//! Translated to Rust and changed: of CashHackSpecialPower.cpp and CashHackSpecialPower.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CashHackSpecialPowerModuleData : SpecialPowerModuleData {
        m_upgrades: Vec<CashHackSpecialPowerModuleData_Upgrades>, "UpgradeMoneyAmount": parseCashHackUpgradePair;
        /// the amount of money that we will steal
        m_defaultAmountToSteal: i32, "MoneyAmount": INI::parseInt;
    }
}
module_data!(CashHackSpecialPowerModuleData: SpecialPowerModuleData);

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CashHackSpecialPowerModuleData_Upgrades {
        m_science: ScienceType = ScienceType::SCIENCE_INVALID;
        m_amountToSteal: i32;
    }
}

fn parseCashHackUpgradePair(ini: &mut INI, all: &mut Vec<CashHackSpecialPowerModuleData_Upgrades>, rules: &mut Rules) -> Result<()> {
    all.push(CashHackSpecialPowerModuleData_Upgrades { m_science: parseScience(ini, rules)?, m_amountToSteal: INI::parseInt(ini)? });
    Ok(())
}
