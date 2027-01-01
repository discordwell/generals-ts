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

//! Translated to Rust and changed: of FireOCLAfterWeaponCooldownUpdate.cpp and FireOCLAfterWeaponCooldownUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FireOCLAfterWeaponCooldownUpdateModuleData : UpdateModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_ocl: ObjectCreationListRef, "OCL": parseObjectCreationList;
        m_weaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "WeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        m_minShotsRequired: u32 = 1, "MinShotsToCreateOCL": INI::parseUnsignedInt;
        m_oclLifetimePerSecond: u32 = 1000, "OCLLifetimePerSecond": INI::parseUnsignedInt;
        m_oclMaxFrames: u32 = 1000, "OCLLifetimeMaxCap": INI::parseDurationUnsignedInt;
    }
}
module_data!(FireOCLAfterWeaponCooldownUpdateModuleData: UpdateModuleData);
