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

//! Translated to Rust and changed: CashHackSpecialPower.cpp and CashHackSpecialPower.h: takes money from the player whose building it is.

use crate::*;
use fields::fields;
use object::*;
use players::{MoneyMembers, ScoreKeeperMembers};

fields! {
    #[derive(Clone)]
    pub struct CashHackSpecialPower : SpecialPowerModule, version 1 {

    }
}
class!(CashHackSpecialPower = classes::CASH_HACK_SPECIAL_POWER, shared, is SpecialPowerModule BehaviorModule);

impl CashHackSpecialPower {
    pub const MODULE: ModuleClass = ModuleClass { specialPower: Some(&Self::SPECIAL_POWER), ..ModuleClass::of::<Self>() };
    const SPECIAL_POWER: SpecialPowerModuleInterface = SpecialPowerModuleInterface {
        // only allowed at objects
        doSpecialPowerAtLocation: |_, _, _, _, _| {},
        doSpecialPowerAtObject: Self::doSpecialPowerAtObject,
        ..SpecialPowerModule::SPECIAL_POWER
    };
    fn findAmountToSteal(w: &W, this: Idx<SpecialPowerModule>) -> i32 {
        let data = data::<CashHackSpecialPowerModuleData>(w, this);
        let player = SpecialPowerModule::who(w, this).map(|(_, player)| &w[player]);
        let better = player.and_then(|player| data.m_upgrades.iter().find(|it| player.hasScience(it.m_science)));
        better.map_or(data.m_defaultAmountToSteal, |it| it.m_amountToSteal)
    }
    fn doSpecialPowerAtObject(w: &mut Now, this: Idx<SpecialPowerModule>, victim: Obj, commandOptions: u32) {
        let Some((me, _)) = SpecialPowerModule::who(w, this).filter(|(me, _)| !w[*me].isDisabled()) else { return };
        SpecialPowerModule::doSpecialPowerAtObject(w, this, victim, commandOptions);
        let amount = Self::findAmountToSteal(w, this) as u32;
        stealCash(w, me, victim, amount);
    }
}

/// Otherwise, take the remainder! How much it was
pub fn stealCash(w: &mut Now, thief: Obj, victim: Obj, desiredAmount: u32) -> u32 {
    let (Some(his), Some(mine)) = (Object::getControllingPlayer(w, victim), Object::getControllingPlayer(w, thief)) else { return 0 };
    let cash = desiredAmount.min(w[his].m_money.countMoney());
    if cash > 0 {
        Money::withdraw(w, his, cash);
        Money::deposit(w, mine, cash);
        ScoreKeeper::addMoneyEarned(w, mine, cash as i32);
        // add a little z to make it show up above the unit.
        cashText(&mut w.be(thief), "GUI:AddCash", cash, thief, 20.0, GREEN);
        cashText(&mut w.be(thief), "GUI:LoseCash", cash, victim, 30.0, RED)
    }
    cash
}
