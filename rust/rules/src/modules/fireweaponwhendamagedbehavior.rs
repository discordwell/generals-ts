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

//! Translated to Rust and changed: of FireWeaponWhenDamagedBehavior.cpp and FireWeaponWhenDamagedBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FireWeaponWhenDamagedBehaviorModuleData : UpdateModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_initiallyActive: bool, "StartsActive": INI::parseBool;
        m_damageTypes: DamageTypeFlags, "DamageTypes": DamageTypeFlags::parseFlags;
        m_damageAmount: Real, "DamageAmount": INI::parseReal;
        /// fire these weapons only when damage is received
        m_reactionWeaponPristine: WeaponTemplateRef, "ReactionWeaponPristine": parseWeaponTemplate;
        m_reactionWeaponDamaged: WeaponTemplateRef, "ReactionWeaponDamaged": parseWeaponTemplate;
        m_reactionWeaponReallyDamaged: WeaponTemplateRef, "ReactionWeaponReallyDamaged": parseWeaponTemplate;
        m_reactionWeaponRubble: WeaponTemplateRef, "ReactionWeaponRubble": parseWeaponTemplate;
        /// fire these weapons continuously, versus just onDamage
        m_continuousWeaponPristine: WeaponTemplateRef, "ContinuousWeaponPristine": parseWeaponTemplate;
        m_continuousWeaponDamaged: WeaponTemplateRef, "ContinuousWeaponDamaged": parseWeaponTemplate;
        m_continuousWeaponReallyDamaged: WeaponTemplateRef, "ContinuousWeaponReallyDamaged": parseWeaponTemplate;
        m_continuousWeaponRubble: WeaponTemplateRef, "ContinuousWeaponRubble": parseWeaponTemplate;
    }
}
module_data!(FireWeaponWhenDamagedBehaviorModuleData: UpdateModuleData, set);
impl FireWeaponWhenDamagedBehaviorModuleData {
    fn set(&mut self, rules: &mut Rules) {
        // The C++ copies DAMAGE_TYPE_FLAGS_ALL, which is empty until all files are read. So only what a map brings takes any damage where nothing is said.
        if rules.isLoaded {
            self.m_damageTypes = DamageTypeFlags::ALL
        }
    }
}
