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

//! Translated to Rust and changed: of AutoDepositUpdate.cpp and AutoDepositUpdate.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct upgradePair {
        r#type: AsciiString;
        amount: i32;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct AutoDepositUpdateModuleData : UpdateModuleData {
        m_depositFrame: u32, "DepositTiming": INI::parseDurationUnsignedInt;
        m_depositAmount: i32, "DepositAmount": INI::parseInt;
        m_initialCaptureBonus: i32, "InitialCaptureBonus": INI::parseInt;
        m_isActualMoney: bool = true, "ActualMoney": INI::parseBool;
        m_upgradeBoost: Vec<upgradePair>, "UpgradedBoost": parseUpgradePair;
    }
}
module_data!(AutoDepositUpdateModuleData: UpdateModuleData);

pub(crate) fn parseUpgradePair(ini: &mut INI, all: &mut Vec<upgradePair>) -> Result<()> {
    let mut labelled = |label: &str| -> Result<AsciiString> {
        if !equalNoCase(ini.getNextTokenBy(Seps::COLON)?, label.as_bytes()) {
            return error("INI_INVALID_DATA", "");
        }
        Ok(ini.getNextTokenBy(Seps::COLON)?.into())
    };
    all.push(upgradePair { r#type: labelled("UpgradeType")?, amount: INI::scanInt(&labelled("Boost")?)? });
    Ok(())
}
