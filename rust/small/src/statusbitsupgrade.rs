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

//! Translated to Rust and changed: of StatusBitsUpgrade.cpp and StatusBitsUpgrade.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StatusBitsUpgrade : UpgradeModule, version 1 {

    }
}
class!(StatusBitsUpgrade = classes::STATUS_BITS_UPGRADE, private, is UpgradeModule BehaviorModule);

impl StatusBitsUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            let data = data::<StatusBitsUpgradeModuleData>(w, this);
            w[me].m_status.set_BitFlags(data.m_statusToSet);
            w[me].m_status.clear_BitFlags(data.m_statusToClear)
        }),
        ..ModuleClass::of::<Self>()
    };
}
