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

//! Translated to Rust and changed: of PowerPlantUpgrade.cpp and PowerPlantUpgrade.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use players::*;
use powers::PowerPlantUpdate;

fields! {
    #[derive(Clone)]
    pub struct PowerPlantUpgrade : UpgradeModule, version 1 {

    }
}
class!(PowerPlantUpgrade = classes::POWER_PLANT_UPGRADE, private, is UpgradeModule BehaviorModule);

impl PowerPlantUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, _| {
            let me = w.me().idx();
            // add the new power production to the object
            if let Some(player) = Object::getControllingPlayer(w, me) {
                Energy::addPowerBonus(w, player, me)
            }
            for module in w[me].m_behaviors.clone().iter() {
                if let Some(update) = module.down::<PowerPlantUpdate>() {
                    PowerPlantUpdate::extendRods(w, update, true)
                }
            }
        }),
        onDelete: Some(|w, this| {
            let me = w.me().idx();
            if std::mem::take(&mut w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted)
                && let Some(player) = Object::getControllingPlayer(w, me)
            {
                Energy::removePowerBonus(w, player, me)
            }
        }),
        onCapture: Some(|w, this, oldOwner, newOwner| {
            let me = w.me().idx();
            if w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted && !w[me].isDisabled() {
                let (old, new) = (getNthPlayer(w, oldOwner), getNthPlayer(w, newOwner));
                Energy::removePowerBonus(w, old, me);
                Energy::addPowerBonus(w, new, me)
            }
        }),
        // No saved game says how much power a player has: each building gives its own anew. A disabled one gives the bonus too when it works again.
        loadPostProcess: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            if let Some(player) = Object::getControllingPlayer(w, me).filter(|_| w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted && !w[me].isDisabled()) {
                Energy::addPowerBonus(w, player, me)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
