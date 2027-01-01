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

//! Translated to Rust and changed: SabotageSuperweaponCrateCollide.cpp and SabotageSuperweaponCrateCollide.h: a saboteur gets into a superweapon or a strategy center, and it begins to wait anew.

use crate::*;
use enums::KindOfType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SabotageSuperweaponCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageSuperweaponCrateCollide = classes::SABOTAGE_SUPERWEAPON_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageSuperweaponCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| {
            CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_SUPERWEAPON, KindOfType::KINDOF_FS_STRATEGY_CENTER])
        },
        executeCrateBehavior: |w, _, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_sabotageResetTimerBuilding")) {
                return false;
            }
            CrateCollide::saySabotaged(w, other);
            CrateCollide::resetSpecialPowers(w, other);
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}
