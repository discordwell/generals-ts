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

//! Translated to Rust and changed: of UpgradeModule.cpp and UpgradeModule.h, and from Module.cpp the four functions of UpgradeMuxData what a module has and what the original saves of it.

use crate::*;
use fields::fields;

fields! {
    /// UpgradeMux, which many modules have beside the class above them.
    #[derive(Clone)]
    pub struct UpgradeMux, version 1 {
        /// Upgrade only executes once
        m_upgradeExecuted: bool, save;
    }
}
fields! {
    #[derive(Clone)]
    pub struct UpgradeModule : BehaviorModule, version 1 {
        m_upgradeMux: UpgradeMux, save(snapshot);
    }
}
class!(UpgradeModule = classes::UPGRADE_MODULE, private, open, is BehaviorModule);

impl UpgradeModule {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };
}

/// UpgradeMux::giveSelfUpgrade: what the upgrade does. Whoever has the mux notes that it is done.
pub fn giveSelfUpgrade(w: &mut Now, this: Idx<BehaviorModule>) {
    if let Some(upgradeImplementation) = moduleClass(w, this).upgradeImplementation {
        upgradeImplementation(w, this)
    }
}
