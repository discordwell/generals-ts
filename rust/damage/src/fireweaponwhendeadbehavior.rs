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

//! Translated to Rust and changed: FireWeaponWhenDeadBehavior.cpp: whoever dies fires a weapon where he stands, as long as the upgrade for it is there and none that takes it away.

use crate::*;
use bitflags::UpgradeMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FireWeaponWhenDeadBehavior : BehaviorModule, version 1 {
        m_upgradeMux: UpgradeMux, save(snapshot);
    }
}
class!(FireWeaponWhenDeadBehavior = classes::FIRE_WEAPON_WHEN_DEAD_BEHAVIOR, private, is BehaviorModule);

impl FireWeaponWhenDeadBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FireWeaponWhenDeadBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            if data.m_initiallyActive {
                giveSelfUpgrade(w, this);
                w[me].m_upgradeMux.m_upgradeExecuted = true
            }
        }),
        upgradeMux: Some(upgradeMux!(FireWeaponWhenDeadBehavior, FireWeaponWhenDeadBehaviorModuleData)),
        onDie: Some(Self::onDie),
        ..ModuleClass::of::<Self>()
    };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let d = data::<FireWeaponWhenDeadBehaviorModuleData>(w, this);
        let Some(obj) = w.owner::<_, Object>(this) else { return };
        if !w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted || !isDieApplicable(w, &d.m_dieMuxData, obj, damageInfo) {
            return;
        }
        // This will never apply until built.  Otherwise canceling construction sets it off, and killing a one hitpoint one percent building will too.
        if w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            || hasAnyUpgrade(w, obj, maskOf(w, &d.m_upgradeMuxData.m_conflictingUpgradeNames))
        {
            return;
        }
        if d.m_deathWeapon.is_some() {
            let pos = *w[obj].getPosition();
            TheWeaponStore_createAndFireTempWeapon(w, d.m_deathWeapon, Some(obj), &pos)
        }
    }
}
/// One of these upgrades is there, of the thing itself or of its player.
fn hasAnyUpgrade(w: &W, obj: Obj, mask: UpgradeMaskType) -> bool {
    w[obj].m_objectUpgradesCompleted.testForAny(mask)
        || Object::getControllingPlayer(w, obj).is_some_and(|player| w[player].m_upgradesCompleted.testForAny(mask))
}
