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

//! Translated to Rust and changed: SabotageSupplyDropzoneCrateCollide.cpp and SabotageSupplyDropzoneCrateCollide.h: a saboteur gets into a supply drop zone: its wait begins anew, and he takes money from its owner.

use crate::*;
use enums::KindOfType;
use fields::fields;
use object::*;
use powers::OCLUpdate;

fields! {
    #[derive(Clone)]
    pub struct SabotageSupplyDropzoneCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageSupplyDropzoneCrateCollide = classes::SABOTAGE_SUPPLY_DROPZONE_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageSupplyDropzoneCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_SUPPLY_DROPZONE]),
        executeCrateBehavior: |w, this, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_moneyWithdrawSound")) {
                return false;
            }
            // Reset the timer on the dropzone.
            if let Some(drops) = Object::findModule::<OCLUpdate>(w, other) {
                let mut w = w.be(other);
                let drops = w.mine(drops);
                OCLUpdate::setNextCreationFrame(&mut w, drops)
            }
            steal(w, other, data::<SabotageSupplyDropzoneCrateCollideModuleData>(w, this).m_stealCashAmount);
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}
