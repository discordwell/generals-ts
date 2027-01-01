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

//! Translated to Rust and changed: of SupplyWarehouseCripplingBehavior.h and SupplyWarehouseCripplingBehavior.cpp what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SupplyWarehouseCripplingBehaviorModuleData : UpdateModuleData {
        /// Time since last damage until I can start to heal
        m_selfHealSupression: u32, "SelfHealSupression": INI::parseDurationUnsignedInt;
        /// Once I am okay to heal, how often to do so
        m_selfHealDelay: u32, "SelfHealDelay": INI::parseDurationUnsignedInt;
        /// And how much
        m_selfHealAmount: Real, "SelfHealAmount": INI::parseReal;
    }
}
module_data!(SupplyWarehouseCripplingBehaviorModuleData: UpdateModuleData);
