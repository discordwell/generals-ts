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

//! Translated to Rust and changed: of FXListDie.cpp and FXListDie.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FXListDieModuleData : DieModuleData {
        /// default fx to make
        m_defaultDeathFX: FXListRef, "DeathFX": parseFXList;
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_orientToObject: bool = true, "OrientToObject": INI::parseBool;
        /// Patch 1.02 -- should default to FALSE but only ONE case sets it false out of 847!
        m_initiallyActive: bool = true, "StartsActive": INI::parseBool;
    }
}
module_data!(FXListDieModuleData: DieModuleData);
