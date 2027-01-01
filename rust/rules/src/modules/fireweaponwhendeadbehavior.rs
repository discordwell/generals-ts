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

//! Translated to Rust and changed: of FireWeaponWhenDeadBehavior.cpp and FireWeaponWhenDeadBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FireWeaponWhenDeadBehaviorModuleData : BehaviorModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_initiallyActive: bool, "StartsActive": INI::parseBool;
        m_dieMuxData: DieMuxData, fields;
        /// fire this weapon when we are damaged
        m_deathWeapon: WeaponTemplateRef, "DeathWeapon": parseWeaponTemplate;
    }
}
module_data!(FireWeaponWhenDeadBehaviorModuleData: BehaviorModuleData);
