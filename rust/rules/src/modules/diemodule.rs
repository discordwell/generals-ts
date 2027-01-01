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

//! Translated to Rust and changed: of DieModule.cpp and DieModule.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DieMuxData {
        m_deathTypes: u32 = u32::MAX, "DeathTypes": INI::parseDeathTypeFlags(TheDeathNames);
        m_veterancyLevels: u32 = u32::MAX, "VeterancyLevels": INI::parseVeterancyLevelFlags(TheVeterancyNames);
        /// die module is ignored if any of these status bits are set
        m_exemptStatus: ObjectStatusMaskType, "ExemptStatus": ObjectStatusMaskType::parseFromINI;
        /// die module is ignored if any of these status bits are clear
        m_requiredStatus: ObjectStatusMaskType, "RequiredStatus": ObjectStatusMaskType::parseFromINI;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DieModuleData : BehaviorModuleData {
        m_dieMuxData: DieMuxData, fields;
    }
}
module_data!(DieModuleData: BehaviorModuleData);
