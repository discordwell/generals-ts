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

//! Translated to Rust and changed: of Player.cpp and Object.cpp which upgrades somebody has.

use bitflags::UpgradeMaskType;
use enums::{ObjectStatusTypes, TheVeterancyNames, UpgradeStatusType, VeterancyLevel};
use object::*;
use text::AsciiString;
use world::{Idx, Now, W};

#[members::members(PlayerUpgrades)]
impl Player {
    /// Give the player an upgrade or change status on an existing upgrade entry
    pub fn addUpgrade(w: &mut Now, this: Idx<Player>, upgradeTemplate: UpgradeTemplateRef, status: UpgradeStatusType) {
        let mask = rules(w).TheUpgradeCenter[upgradeTemplate].m_upgradeMask;
        let player = &mut w[this];
        match player.m_upgradeList.iter_mut().find(|it| it.m_template == upgradeTemplate) {
            Some(upgrade) => upgrade.m_status = status,
            None => player.m_upgradeList.insert(0, Upgrade { m_template: upgradeTemplate, m_status: status }),
        }
        // Update our Bitmasks
        if status == UpgradeStatusType::UPGRADE_STATUS_IN_PRODUCTION {
            player.m_upgradesInProgress.set_BitFlags(mask)
        } else if status == UpgradeStatusType::UPGRADE_STATUS_COMPLETE {
            player.m_upgradesInProgress.clear_BitFlags(mask);
            player.m_upgradesCompleted.set_BitFlags(mask);
            // An upgrade just finished, do things like tell all objects to recheck UpgradeModules
            for obj in Player::objects(w, this).collect::<Vec<_>>() {
                Object::updateUpgradeModules(w, obj)
            }
        }
    }
    pub fn removeUpgrade(w: &mut Now, this: Idx<Player>, upgradeTemplate: UpgradeTemplateRef) {
        let mask = rules(w).TheUpgradeCenter[upgradeTemplate].m_upgradeMask;
        let player = &mut w[this];
        if let Some(at) = player.m_upgradeList.iter().position(|it| it.m_template == upgradeTemplate) {
            player.m_upgradeList.remove(at);
            // Clear this upgrade's bits from our mind
            player.m_upgradesInProgress.clear_BitFlags(mask);
            player.m_upgradesCompleted.clear_BitFlags(mask)
        }
    }
    /// UpgradeCenter::canAffordUpgrade
    pub fn canAffordUpgrade(w: &W, this: Idx<Player>, upgradeTemplate: UpgradeTemplateRef) -> bool {
        rules(w).TheUpgradeCenter[upgradeTemplate].m_cost as u32 <= w[this].m_money.countMoney()
    }
}

#[members::members(ObjectUpgrades)]
impl Object {
    pub fn hasUpgrade(w: &W, this: Obj, upgrade: UpgradeTemplateRef) -> bool {
        w[this].m_objectUpgradesCompleted.testForAll(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask)
    }
    pub fn giveUpgrade(w: &mut Now, this: Obj, upgrade: UpgradeTemplateRef) {
        let mask = rules(w).TheUpgradeCenter[upgrade].m_upgradeMask;
        w[this].m_objectUpgradesCompleted.set_BitFlags(mask);
        Self::updateUpgradeModules(w, this)
    }
    /// Of Object::onVeterancyLevelChanged: a rank is an upgrade too, by its name.
    pub fn giveVeterancyUpgrade(w: &mut Now, this: Obj, level: VeterancyLevel) {
        Self::updateUpgradeModules(w, this);
        let name = [b"Upgrade_Veterancy_", TheVeterancyNames[level.0 as usize].as_bytes()].concat();
        if let Some((upgrade, _)) = findUpgrade(w, &name) {
            Self::giveUpgrade(w, this, upgrade)
        }
    }
    /// What it has itself, and what its player has: all of it, to handle "AND" requiring upgrades.
    pub fn upgradesThatCount(w: &W, this: Obj) -> UpgradeMaskType {
        let mut mask = w[this].m_objectUpgradesCompleted;
        if let Some(player) = Object::getControllingPlayer(w, this) {
            mask.set_BitFlags(w[player].m_upgradesCompleted)
        }
        mask
    }
    pub fn updateUpgradeModules(w: &mut Now, this: Obj) {
        // No upgrade can run if we are under construction.  The three places that clear UnderConstruction will re-update us.
        if w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[this].isDestroyed() || w[this].m_team.is_none() {
            return;
        }
        let mask = Self::upgradesThatCount(w, this);
        for module in w[this].m_behaviors.clone().iter().copied() {
            let class = moduleClass(w, module);
            if let Some(mux) = class.upgradeMux
                && wouldUpgrade(w, &mux, module, mask)
            {
                let data = (mux.data)(w, module);
                if data.m_fxListUpgrade.is_some() {
                    notYet("UpgradeMux.performUpgradeFX")
                }
                // Need to execute removals first, to prevent both being on for a moment.
                for name in &data.m_removalUpgradeNames {
                    if let Some((old, _)) = findUpgrade(w, name) {
                        Self::removeUpgrade(w, this, old)
                    }
                }
                if let Some(upgradeImplementation) = class.upgradeImplementation {
                    upgradeImplementation(&mut w.be(this), module)
                }
                (mux.mux)(w, module).m_upgradeExecuted = true
            }
        }
    }
    /// Whoa, please note that while the function is called Object::RemoveUpgrade, it is not removing anything in the sense of undoing the effects.  It is just resetting the upgrade so it may be run again.
    pub fn removeUpgrade(w: &mut Now, this: Obj, upgrade: UpgradeTemplateRef) {
        let mask = rules(w).TheUpgradeCenter[upgrade].m_upgradeMask;
        w[this].m_objectUpgradesCompleted.clear_BitFlags(mask);
        for module in w[this].m_behaviors.clone().iter().copied() {
            if let Some(mux) = moduleClass(w, module).upgradeMux
                && maskOf(w, &(mux.data)(w, module).m_activationUpgradeNames).testForAny(mask)
            {
                (mux.mux)(w, module).m_upgradeExecuted = false
            }
        }
    }
    /// if any of my many upgrade modules would execute in response to this flag, say yes.
    pub fn affectedByUpgrade(w: &mut Now, this: Obj, upgrade: UpgradeTemplateRef) -> bool {
        let mut mask = Self::upgradesThatCount(w, this);
        mask.set_BitFlags(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask);
        w[this].m_behaviors.clone().iter().any(|module| moduleClass(w, *module).upgradeMux.is_some_and(|mux| wouldUpgrade(w, &mux, *module, mask)))
    }
}

/// UpgradeCenter::findUpgrade
pub fn findUpgrade<'a>(w: &W<'a>, name: &[u8]) -> Option<(UpgradeTemplateRef, &'a UpgradeTemplate)> {
    rules(w).TheUpgradeCenter.iter().find(|(_, it)| it.m_name[..] == *name)
}
/// getUpgradeActivationMasks
fn maskOf(w: &W, names: &[AsciiString]) -> UpgradeMaskType {
    let mut mask = UpgradeMaskType::default();
    names.iter().filter_map(|name| findUpgrade(w, name)).for_each(|(_, it)| mask.set_BitFlags(it.m_upgradeMask));
    mask
}
/// UpgradeMux::wouldUpgrade: If I have an activation condition, and I haven't activated, and these keys match my condition, and nothing conflicts.
fn wouldUpgrade(w: &mut Now, mux: &UpgradeMuxOf, module: Idx<BehaviorModule>, keyMask: UpgradeMaskType) -> bool {
    if !keyMask.any() || (mux.mux)(w, module).m_upgradeExecuted {
        return false;
    }
    let data = (mux.data)(w, module);
    let activation = maskOf(w, &data.m_activationUpgradeNames);
    let isTriggered = if data.m_requiresAllTriggers { keyMask.testForAll(activation) } else { keyMask.testForAny(activation) };
    activation.any() && isTriggered && !keyMask.testForAny(maskOf(w, &data.m_conflictingUpgradeNames))
}
