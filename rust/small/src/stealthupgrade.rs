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

//! Translated to Rust and changed: of StealthUpgrade.cpp and StealthUpgrade.h what a module has and what the original saves of it.

use economy::SpawnBehavior;
use enums::{KindOfType, ObjectStatusTypes};
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StealthUpgrade : UpgradeModule, version 1 {

    }
}
class!(StealthUpgrade = classes::STEALTH_UPGRADE, private, is UpgradeModule BehaviorModule);

impl StealthUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, _| {
            // The logic that does the stealthupdate will notice this and start stealthing
            let me = w.me().idx();
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_STEALTH, true);
            if !RTS::GENERALS() && Object::isKindOf(w, me, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
                SpawnBehavior::giveSlavesStealthUpgrade(w, me, true)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
