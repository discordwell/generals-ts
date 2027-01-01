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

//! Translated to Rust and changed: SubdualDamageHelper.cpp: whoever was subdued comes back to himself bit by bit.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SubdualDamageHelper : ObjectHelper, version 1 {
        m_healingStepCountdown: u32, save;
    }
}
class!(SubdualDamageHelper = classes::SUBDUAL_DAMAGE_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl SubdualDamageHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| w[own::<Self>(this)].setFirstFrame(UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<SubdualDamageHelper>) -> SleepTime {
        let me = w.me().idx();
        let Some(body) = Object::getActiveBody(w, me) else { return UPDATE_SLEEP_FOREVER };
        let countdown = w[this].m_healingStepCountdown.wrapping_sub(1); // 0 becomes the largest number
        w[this].m_healingStepCountdown = countdown;
        if countdown > 0 {
            return UPDATE_SLEEP_NONE;
        }
        let data = data::<ActiveBodyModuleData>(w, body);
        w[this].m_healingStepCountdown = data.m_subdualDamageHealRate;
        let removeSubdueDamage =
            DamageInfoInput { m_damageType: DamageType::DAMAGE_SUBDUAL_UNRESISTABLE, m_amount: -data.m_subdualDamageHealAmount, ..Default::default() };
        // hasAnySubdualDamage afterwards, said before: in one order the hit counts at once, in the other one later.
        let mut isLeft = w[body].m_currentSubdualDamage - data.m_subdualDamageHealAmount > 0.0;
        hit(w, me, removeSubdueDamage);
        if w.isExact() {
            isLeft = w[body].m_currentSubdualDamage > 0.0 // Whoever is dead is not healed, and goes on with it in the original.
        }
        if isLeft { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER }
    }
    /// Object::notifySubdualDamage
    pub fn notifySubdualDamage(w: &mut Now, obj: Obj, amount: Real) {
        let (Some(this), Some(body)) = (of(w, obj), Object::getActiveBody(w, obj)) else { return };
        if amount > 0.0 {
            w[this].m_healingStepCountdown = data::<ActiveBodyModuleData>(w, body).m_subdualDamageHealRate;
            let next = w.getFrame() + UPDATE_SLEEP_NONE;
            let mut w = w.be(obj);
            let this = w.mine(this);
            w.awaken(this, next)
        }
    }
}

/// The helper of an object, if it has one
fn of(w: &Now, obj: Obj) -> Option<Idx<SubdualDamageHelper>> {
    w[obj].m_more.and_then(|more| w[more].m_subdualDamageHelper).and_then(|module| w.down(module))
}
