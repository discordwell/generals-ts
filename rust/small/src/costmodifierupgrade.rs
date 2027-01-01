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

//! Translated to Rust and changed: of CostModifierUpgrade.cpp and CostModifierUpgrade.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct CostModifierUpgrade : UpgradeModule, version 1 {

    }
}
class!(CostModifierUpgrade = classes::COST_MODIFIER_UPGRADE, private, is UpgradeModule BehaviorModule);

impl CostModifierUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            if let Some(player) = Object::getControllingPlayer(w, me) {
                let data = data::<CostModifierUpgradeModuleData>(w, this);
                Player::addKindOfProductionCostChange(w, player, data.m_kindOf, data.m_percentage)
            }
        }),
        onDelete: Some(|w, this| {
            let me = w.me().idx();
            if std::mem::take(&mut w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted)
                && let Some(player) = Object::getControllingPlayer(w, me)
            {
                let data = data::<CostModifierUpgradeModuleData>(w, this);
                Player::removeKindOfProductionCostChange(w, player, data.m_kindOf, data.m_percentage)
            }
        }),
        onCapture: Some(|w, this, oldOwner, newOwner| {
            if w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted {
                let data = data::<CostModifierUpgradeModuleData>(w, this);
                let (old, new) = (getNthPlayer(w, oldOwner), getNthPlayer(w, newOwner));
                Player::removeKindOfProductionCostChange(w, old, data.m_kindOf, data.m_percentage);
                Player::addKindOfProductionCostChange(w, new, data.m_kindOf, data.m_percentage)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
