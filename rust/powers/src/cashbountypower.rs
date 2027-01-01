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

//! Translated to Rust and changed: CashBountyPower.cpp and CashBountyPower.h: its player gets a part of what his victims have cost.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CashBountyPower : SpecialPowerModule, version 1 {

    }
}
class!(CashBountyPower = classes::CASH_BOUNTY_POWER, shared, is SpecialPowerModule BehaviorModule);

impl CashBountyPower {
    pub const MODULE: ModuleClass = ModuleClass {
        onObjectCreated: Some(|w, this| {
            let this: Idx<SpecialPowerModule> = own(this);
            let needed = SpecialPowerModule::getSpecialPowerTemplate(w, this).map(|power| power.m_requiredScience);
            if SpecialPowerModule::who(w, this).zip(needed).is_some_and(|((_, player), science)| w[player].hasScience(science)) {
                Self::raise(w, this)
            }
        }),
        specialPower: Some(&SpecialPowerModuleInterface {
            doSpecialPower: |_, _, _| {},
            onSpecialPowerCreation: |w, this| {
                SpecialPowerModule::onSpecialPowerCreation(w, this);
                Self::raise(w, this)
            },
            ..SpecialPowerModule::SPECIAL_POWER
        }),
        ..ModuleClass::of::<Self>()
    };
    /// The highest one counts.
    fn raise(w: &mut Now, this: Idx<SpecialPowerModule>) {
        let bounty = data::<CashBountyPowerModuleData>(w, this).m_defaultBounty;
        if let Some((_, player)) = SpecialPowerModule::who(w, this)
            && bounty > w[player].m_cashBountyPercent
        {
            w[player].m_cashBountyPercent = bounty
        }
    }
}
