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

//! Translated to Rust and changed: of ArmorUpgrade.cpp and ArmorUpgrade.h what a module has and what the original saves of it.

use damage::ActiveBodyMembers;
use enums::ArmorSetType;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ArmorUpgrade : UpgradeModule, version 1 {

    }
}
class!(ArmorUpgrade = classes::ARMOR_UPGRADE, private, is UpgradeModule BehaviorModule);

impl ArmorUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            if let Some(body) = Object::getActiveBody(w, me) {
                ActiveBody::setArmorSetFlag(w, me, body, ArmorSetType::ARMORSET_PLAYER_UPGRADE, true)
            }
            // Unique case for AMERICA to test for upgrade to set flag
            let triggers = &data::<UpgradeModuleData>(w, this).m_upgradeMuxData.m_activationUpgradeNames;
            if !RTS::GENERALS() && triggers.iter().any(|name| name[..] == b"Upgrade_AmericaChemicalSuits"[..]) {
                showDone(w, Done::Suited, me, None, 0)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
