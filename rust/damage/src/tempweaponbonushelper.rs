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

//! Translated to Rust and changed: TempWeaponBonusHelper.cpp: a weapon bonus that lasts for a while.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TempWeaponBonusHelper : ObjectHelper, version 1 {
        m_currentBonus: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_INVALID, save;
        m_frameToRemove: u32, save;
    }
}
class!(TempWeaponBonusHelper = classes::TEMP_WEAPON_BONUS_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl TempWeaponBonusHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| w[own::<Self>(this)].setFirstFrame(UPDATE_SLEEP_FOREVER)),
        // We are sleep driven, so seeing an update means our timer is ready implicitly
        update: Some(|w, this| {
            let (me, this) = (w.me().idx(), this.cast::<Self>());
            w.then(rank::ORDER, me, move |w| Self::clearTempWeaponBonus(w, me, this.idx()));
            UPDATE_SLEEP_FOREVER
        }),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };

    fn clearTempWeaponBonus(w: &mut Now, obj: Obj, this: Idx<TempWeaponBonusHelper>) {
        let bonus = w[this].m_currentBonus;
        if bonus != WeaponBonusConditionType::WEAPONBONUSCONDITION_INVALID {
            Object_setWeaponBonusCondition(w, obj, bonus, false);
            (w[this].m_currentBonus, w[this].m_frameToRemove) = (WeaponBonusConditionType::WEAPONBONUSCONDITION_INVALID, 0)
        }
    }
    /// Object::doTempWeaponBonus: such a bonus for so many frames
    pub fn doTempWeaponBonus(w: &mut Now, obj: Obj, status: WeaponBonusConditionType, duration: u32) {
        let Some(this) = of(w, obj) else { return };
        // Clear any different status we may have.  Re-getting the same status will just reset the timer
        if w[this].m_currentBonus != status {
            Self::clearTempWeaponBonus(w, obj, this)
        }
        Object_setWeaponBonusCondition(w, obj, status, true);
        let until = w.getFrame() + duration;
        (w[this].m_currentBonus, w[this].m_frameToRemove) = (status, until);
        let mut w = w.be(obj);
        let this = w.mine(this);
        w.awaken(this, until)
    }
}

/// The helper of an object, if it has one
fn of(w: &Now, obj: Obj) -> Option<Idx<TempWeaponBonusHelper>> {
    w[obj].m_more.and_then(|more| w[more].m_tempWeaponBonusHelper).and_then(|module| w.down(module))
}
