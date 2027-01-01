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

//! Translated to Rust and changed: Money.cpp. The income of the last minute, which the reference shows, is left out as there.

use object::*;
use world::{Idx, Now};

#[members::members]
impl Money {
    /// Returns the amount withdrawn, which may be less than wanted.
    pub fn withdraw(w: &mut Now, player: Idx<Player>, amountToWithdraw: u32) -> u32 {
        let has = w[player].m_money.m_money;
        let amount = if amountToWithdraw > has { has } else { amountToWithdraw };
        w[player].m_money.m_money = has - amount;
        amount
    }
    pub fn deposit(w: &mut Now, player: Idx<Player>, amountToDeposit: u32) {
        let money = &mut w[player].m_money;
        money.m_money = money.m_money.wrapping_add(amountToDeposit);
        if amountToDeposit > 0 {
            AcademyStats::recordIncome(w, player)
        }
    }
}
