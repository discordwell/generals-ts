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

//! Translated to Rust and changed: HealCrateCollide.cpp and HealCrateCollide.h: a crate that heals everything owned by the collider.

use crate::*;
use damage::ObjectDamage;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HealCrateCollide : CrateCollide, version 1 {

    }
}
class!(HealCrateCollide = classes::HEAL_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl HealCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: CrateCollide::isValidToExecute,
        executeCrateBehavior: |w, _, other| {
            if let Some(player) = Object::getControllingPlayer(w, other) {
                for it in Player::objects(w, player).collect::<Vec<_>>() {
                    Object::healCompletely(w, it)
                }
            }
            miscSound(w, "m_crateHeal", other);
            true
        },
        kind: |_, _| CrateKind::ANY,
    };
}
