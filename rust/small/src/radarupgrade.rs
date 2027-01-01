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

//! Translated to Rust and changed: of RadarUpgrade.cpp and RadarUpgrade.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use players::*;
use powers::RadarUpdate;

fields! {
    #[derive(Clone)]
    pub struct RadarUpgrade : UpgradeModule, version 1 {

    }
}
class!(RadarUpgrade = classes::RADAR_UPGRADE, private, is UpgradeModule BehaviorModule);

impl RadarUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            // A closed fault: while the building is disabled its radar is not there, and comes with the end of that. It counted now and then.
            let comesLater = w.repairs() >= 7 && w[me].isDisabled();
            if let Some(player) = Object::getControllingPlayer(w, me).filter(|_| !comesLater) {
                let isDisableProof = data::<RadarUpgradeModuleData>(w, this).m_isDisableProof;
                Player::addRadar(w, player, isDisableProof, 1)
            }
            for module in w[me].m_behaviors.clone().iter() {
                if let Some(update) = module.down::<RadarUpdate>() {
                    RadarUpdate::extendRadar(w, update)
                }
            }
        }),
        // If we're currently disabled, we shouldn't do anything, because we've already done it.
        onDelete: Some(|w, this| {
            let me = w.me().idx();
            if !w[me].isDisabled()
                && std::mem::take(&mut w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted)
                && let Some(player) = Object::getControllingPlayer(w, me)
            {
                let isDisableProof = data::<RadarUpgradeModuleData>(w, this).m_isDisableProof;
                Player::addRadar(w, player, isDisableProof, -1)
            }
        }),
        onDisabledEdge: Some(|w, this, becomingDisabled| {
            let me = w.me().idx();
            if w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted
                && let Some(player) = Object::getControllingPlayer(w, me)
            {
                let isDisableProof = data::<RadarUpgradeModuleData>(w, this).m_isDisableProof;
                Player::addRadar(w, player, isDisableProof, if becomingDisabled { -1 } else { 1 })
            }
        }),
        onCapture: Some(|w, this, oldOwner, newOwner| {
            if !w[w.me()].isDisabled() && w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted {
                let isDisableProof = data::<RadarUpgradeModuleData>(w, this).m_isDisableProof;
                let (old, new) = (getNthPlayer(w, oldOwner), getNthPlayer(w, newOwner));
                Player::addRadar(w, old, isDisableProof, -1);
                Player::addRadar(w, new, isDisableProof, 1)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
