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

//! Translated to Rust and changed: LocomotorSetUpgrade.cpp and LocomotorSetUpgrade.h, and AIUpdateInterface::setLocomotorUpgrade: it drives faster from now on.

use ai::AIUpdateInterfaceMembers;
use enums::LocomotorSetType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct LocomotorSetUpgrade : UpgradeModule, version 1 {

    }
}
class!(LocomotorSetUpgrade = classes::LOCOMOTOR_SET_UPGRADE, private, is UpgradeModule BehaviorModule);

impl LocomotorSetUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, _| {
            let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) else { return };
            w[ai].m_upgradedLocomotors = true;
            if [LocomotorSetType::LOCOMOTORSET_NORMAL, LocomotorSetType::LOCOMOTORSET_NORMAL_UPGRADED].contains(&w[ai].m_curLocomotorSet) {
                AIUpdateInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
