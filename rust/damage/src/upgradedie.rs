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

//! Translated to Rust and changed: UpgradeDie.cpp: what an upgrade has made is gone, so whoever made it can have the upgrade once more.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct UpgradeDie : DieModule, version 1 {

    }
}
class!(UpgradeDie = classes::UPGRADE_DIE, private, is DieModule BehaviorModule);

impl UpgradeDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(obj) = whoDies(w, this, damageInfo) else { return };
        // Look for the object that created me, and for the upgrade.
        let Some(producer) = w.findObjectByID(w[obj].m_producerID) else { return };
        let name = &data::<UpgradeDieModuleData>(w, this).m_upgradeName;
        let upgrade = rules(w).TheNameKeyGenerator.findKey(name).map_or(UpgradeTemplateRef::NONE, |key| rules(w).findUpgradeByKey(key));
        if upgrade.is_some() && w[producer].m_objectUpgradesCompleted.testForAll(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask) {
            Object_removeUpgrade(w, producer, upgrade)
        }
    }
}
