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

//! Translated to Rust and changed: InactiveBody.cpp: has none of the data for health and damage. Such an object is not affected by matters of the body.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct InactiveBody : BodyModule, version 1 {
        m_dieCalled: bool, state;
    }
}
class!(InactiveBody = classes::INACTIVE_BODY, shared, is BodyModule BehaviorModule);

impl InactiveBody {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            if let Some(me) = w.owner::<_, Object>(this) {
                Object::setEffectivelyDead(w, me, true)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<InactiveBody>, damageInfo: &mut DamageInfo) {
        // Inactive bodies have no health so no damage can really be done. exception: damage type KILL always wipes us out
        let isKill = damageInfo.in_.m_damageType == DamageType::DAMAGE_UNRESISTABLE;
        damageInfo.out = DamageInfoOutput { m_noEffect: !isKill, ..Default::default() };
        // since we have no Health, we do not call DamageModules, nor do DamageFX. however, we DO process DieModules.
        if isKill && !w[this].m_dieCalled {
            Object::onDie(w, obj, damageInfo);
            w[this].m_dieCalled = true
        }
    }
}
