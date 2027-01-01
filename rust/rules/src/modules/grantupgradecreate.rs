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

//! Translated to Rust and changed: of GrantUpgradeCreate.cpp and GrantUpgradeCreate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GrantUpgradeCreateModuleData : CreateModuleData {
        /// name of the upgrade to be granted.
        m_upgradeName: AsciiString, "UpgradeToGrant": INI::parseAsciiString;
        /// do not execute if this status is set in the object
        m_exemptStatus: ObjectStatusMaskType, "ExemptStatus": ObjectStatusMaskType::parseFromINI;
    }
}
module_data!(GrantUpgradeCreateModuleData: CreateModuleData);
