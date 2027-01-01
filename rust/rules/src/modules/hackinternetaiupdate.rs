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

//! Translated to Rust and changed: of HackInternetAIUpdate.cpp and HackInternetAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct HackInternetAIUpdateModuleData : AIUpdateModuleData {
        m_unpackTime: u32, "UnpackTime": INI::parseDurationUnsignedInt;
        m_packTime: u32, "PackTime": INI::parseDurationUnsignedInt;
        m_cashUpdateDelay: u32, "CashUpdateDelay": INI::parseDurationUnsignedInt;
        m_cashUpdateDelayFast: u32, "CashUpdateDelayFast": INI::parseDurationUnsignedInt;
        m_regularCashAmount: u32, "RegularCashAmount": INI::parseUnsignedInt;
        m_veteranCashAmount: u32, "VeteranCashAmount": INI::parseUnsignedInt;
        m_eliteCashAmount: u32, "EliteCashAmount": INI::parseUnsignedInt;
        m_heroicCashAmount: u32, "HeroicCashAmount": INI::parseUnsignedInt;
        m_xpPerCashUpdate: u32, "XpPerCashUpdate": INI::parseUnsignedInt;
        m_packUnpackVariationFactor: Real, "PackUnpackVariationFactor": INI::parseReal;
    }
}
module_data!(HackInternetAIUpdateModuleData: AIUpdateModuleData);
