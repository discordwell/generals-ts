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

//! Translated to Rust and changed: of WeaponSetUpgrade.cpp and WeaponSetUpgrade.h what a module has and what the original saves of it.

use enums::WeaponSetType;
use fields::fields;
use object::*;
use weapons::ObjectWeapons;

fields! {
    #[derive(Clone)]
    pub struct WeaponSetUpgrade : UpgradeModule, version 1 {

    }
}
class!(WeaponSetUpgrade = classes::WEAPON_SET_UPGRADE, private, is UpgradeModule BehaviorModule);

impl WeaponSetUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, _| {
            // Very simple; just need to flag the Object as having the player upgrade, and the WeaponSet chooser will do the work of picking the right one from ini.
            let me = w.me().idx();
            Object::setWeaponSetFlag(w, me, WeaponSetType::WEAPONSET_PLAYER_UPGRADE, true)
        }),
        ..ModuleClass::of::<Self>()
    };
}
