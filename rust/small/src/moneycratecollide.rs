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

//! Translated to Rust and changed: MoneyCrateCollide.cpp and MoneyCrateCollide.h: a crate that gives x money to the collider.

use crate::*;
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct MoneyCrateCollide : CrateCollide, version 1 {

    }
}
class!(MoneyCrateCollide = classes::MONEY_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl MoneyCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: CrateCollide::isValidToExecute,
        executeCrateBehavior: |w, this, other| {
            let md = data::<MoneyCrateCollideModuleData>(w, this);
            if let Some(player) = Object::getControllingPlayer(w, other) {
                let money = md.m_moneyProvided.wrapping_add(getUpgradedSupplyBoost(w, player, &md.m_upgradeBoost) as u32);
                Money::deposit(w, player, money);
                ScoreKeeper::addMoneyEarned(w, player, money as i32)
            }
            miscSound(w, "m_crateMoney", other);
            true
        },
        kind: |_, _| CrateKind::ANY,
    };
}
