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

//! Translated to Rust and changed: of MaxHealthUpgrade.cpp and MaxHealthUpgrade.h what a module has and what the original saves of it.

use damage::ActiveBodyMembers;
use enums::{ArmorSetType, VeterancyLevel};
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct MaxHealthUpgrade : UpgradeModule, version 1 {

    }
}
class!(MaxHealthUpgrade = classes::MAX_HEALTH_UPGRADE, private, is UpgradeModule BehaviorModule);

/// The rank for which the body has more health already. Whoever is made with a rank gets his upgrades when he has it and his body does not know it yet.
fn rankOf(body: &ActiveBody) -> VeterancyLevel {
    let is = |set: ArmorSetType| body.m_curArmorSetFlags.test(set);
    match () {
        _ if is(ArmorSetType::ARMORSET_HERO) => VeterancyLevel::LEVEL_HEROIC,
        _ if is(ArmorSetType::ARMORSET_ELITE) => VeterancyLevel::LEVEL_ELITE,
        _ if is(ArmorSetType::ARMORSET_VETERAN) => VeterancyLevel::LEVEL_VETERAN,
        _ => VeterancyLevel::LEVEL_REGULAR,
    }
}

impl MaxHealthUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            let data = data::<MaxHealthUpgradeModuleData>(w, this);
            if let Some(body) = Object::getActiveBody(w, me) {
                // A closed fault: a rank makes more of an armor that was there before it, and not of one that comes after it.
                let bonus = if w.repairs() >= 4 { rules(w).TheGlobalData.m_healthBonus[rankOf(&w[body]).0 as usize] } else { 1.0 };
                let maxHealth = w[body].m_maxHealth + data.m_addMaxHealth * bonus;
                ActiveBody::setMaxHealth(w, me, body, maxHealth, data.m_maxHealthChangeType)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
