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
use bitflags::UpgradeMaskType;
use fields::fields;
use world::{BehaviorModule, Idx, Now, W, World};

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

/// Where a module that can be upgraded has its mux and what the INI file says of it: `ModuleClass::upgradeMux`.
#[derive(Clone, Copy)]
pub struct UpgradeMuxOf {
    pub mux: for<'a> fn(&'a mut Now<'_>, Idx<BehaviorModule>) -> &'a mut UpgradeMux,
    pub data: for<'a> fn(&W<'a>, Idx<BehaviorModule>) -> &'a UpgradeMuxData,
    /// For whoever only looks, from outside: m_upgradeExecuted
    pub isExecuted: fn(&World, Idx<BehaviorModule>) -> bool,
}
/// `upgradeMux: Some(upgradeMux!(AutoHealBehavior, AutoHealBehaviorModuleData))`, for a class that has the fields m_upgradeMux and m_upgradeMuxData
#[macro_export]
macro_rules! upgradeMux {
    ($Class:ty, $Data:ty) => {
        $crate::UpgradeMuxOf {
            mux: |w, this| &mut w[$crate::own::<$Class>(this)].m_upgradeMux,
            data: |w, this| &$crate::data::<$Data>(w, this).m_upgradeMuxData,
            isExecuted: |w, this| w[$crate::own::<$Class>(this)].m_upgradeMux.m_upgradeExecuted,
        }
    };
}

impl UpgradeModule {
    pub const MODULE: ModuleClass = ModuleClass { upgradeMux: Some(upgradeMux!(UpgradeModule, UpgradeModuleData)), ..ModuleClass::of::<Self>() };
}

/// UpgradeMux::giveSelfUpgrade: what the upgrade does. Whoever has the mux notes that it is done.
pub fn giveSelfUpgrade(w: &mut Now, this: Idx<BehaviorModule>) {
    if let Some(upgradeImplementation) = moduleClass(w, this).upgradeImplementation {
        match w.owner::<_, Object>(this) {
            Some(me) => upgradeImplementation(&mut w.be(me), this),
            None => upgradeImplementation(w, this),
        }
    }
}

/// UpgradeCenter::findUpgrade
pub fn findUpgrade<'a>(w: &W<'a>, name: &[u8]) -> Option<(UpgradeTemplateRef, &'a UpgradeTemplate)> {
    let it = rules(w).knownUpgrade(name);
    it.is_some().then(|| (it, &rules(w).TheUpgradeCenter[it]))
}
/// getUpgradeActivationMasks
pub fn maskOf(w: &W, names: &[AsciiString]) -> UpgradeMaskType {
    let mut mask = UpgradeMaskType::default();
    names.iter().filter_map(|name| findUpgrade(w, name)).for_each(|(_, it)| mask.set_BitFlags(it.m_upgradeMask));
    mask
}
/// What fires or is seen at a death, and has been turned on: not if an upgrade that stands against it is there, of the thing itself or of its player.
pub fn isInConflict(w: &W, obj: Obj, data: &UpgradeMuxData) -> bool {
    let conflicting = maskOf(w, &data.m_conflictingUpgradeNames);
    w[obj].m_objectUpgradesCompleted.testForAny(conflicting)
        || Object::getControllingPlayer(w, obj).is_some_and(|player| w[player].m_upgradesCompleted.testForAny(conflicting))
}
