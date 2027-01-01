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

//! Translated to Rust and changed: SabotageSupplyCenterCrateCollide.cpp and SabotageSupplyCenterCrateCollide.h: a saboteur gets into a supply center and takes money from its owner.

use crate::*;
use enums::{EvaMessage, KindOfType};
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct SabotageSupplyCenterCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageSupplyCenterCrateCollide = classes::SABOTAGE_SUPPLY_CENTER_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageSupplyCenterCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_SUPPLY_CENTER]),
        executeCrateBehavior: |w, this, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_moneyWithdrawSound")) {
                return false;
            }
            steal(w, other, data::<SabotageSupplyCenterCrateCollideModuleData>(w, this).m_stealCashAmount);
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}

/// What he takes from the owner goes to his own player, as much as there is.
pub(crate) fn steal(w: &mut Now, other: Obj, desiredAmount: u32) {
    let me = w.me().idx();
    let (Some(target), Some(mine)) = (Object::getControllingPlayer(w, other), Object::getControllingPlayer(w, me)) else { return };
    // Check to see if they have the cash, otherwise, take the remainder!
    let cash = desiredAmount.min(w[target].m_money.countMoney());
    if cash == 0 {
        return CrateCollide::saySabotaged(w, other);
    }
    Money::withdraw(w, target, cash);
    Money::deposit(w, mine, cash);
    ScoreKeeper::addMoneyEarned(w, mine, cash as i32);
    evaTo(w, other, EvaMessage::EVA_CashStolen);
    // Display cash income floating over the about to be deleted saboteur, and cash lost floating over the target
    cashText(w, "GUI:AddCash", cash, me, 20.0, GREEN);
    cashText(w, "GUI:LoseCash", cash, other, 30.0, RED)
}
