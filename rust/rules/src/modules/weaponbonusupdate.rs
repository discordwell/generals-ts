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

//! Translated to Rust and changed: of WeaponBonusUpdate.cpp and WeaponBonusUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct WeaponBonusUpdateModuleData : UpdateModuleData {
        /// Must be set on target
        m_requiredAffectKindOf: KindOfMaskType, "RequiredAffectKindOf": KindOfMaskType::parseFromINI;
        /// Must be clear on target
        m_forbiddenAffectKindOf: KindOfMaskType, "ForbiddenAffectKindOf": KindOfMaskType::parseFromINI;
        /// How long a hit lasts on target
        m_bonusDuration: u32, "BonusDuration": INI::parseDurationUnsignedInt;
        /// How often to pulse
        m_bonusDelay: u32, "BonusDelay": INI::parseDurationUnsignedInt;
        m_bonusRange: Real, "BonusRange": INI::parseReal;
        m_bonusConditionType: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_INVALID, "BonusConditionType": INI::parseIndexList(TheWeaponBonusNames);
    }
}
module_data!(WeaponBonusUpdateModuleData: UpdateModuleData);
