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

//! Translated to Rust and changed: InstantDeathBehavior.cpp: whoever dies is gone at once, with one of its effects, one of its wrecks and one of its weapons.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct InstantDeathBehavior : DieModule, version 1 {

    }
}
class!(InstantDeathBehavior = classes::INSTANT_DEATH_BEHAVIOR, private, is DieModule BehaviorModule);

impl InstantDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(obj) = whoDies(w, this, damageInfo) else { return };
        if let Some(ai) = w[obj].m_ai {
            // has another AI already handled us. (hopefully another InstantDeathBehavior)
            if w[ai].m_isAiDead {
                return;
            }
            markAsDead(w, obj, ai)
        }
        let d = data::<InstantDeathBehaviorModuleData>(w, this);
        if let Some(fx) = oneOf(w, &d.m_fx) {
            effectOn(&mut w.be(obj), fx, obj)
        }
        if let Some(ocl) = oneOf(w, &d.m_ocls) {
            createForObject(w, ocl, obj, None, 0);
        }
        // A closed fault: a building that is only begun goes off as a finished one.
        let isSite = w.isOptimized() && w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        if let Some(weapon) = oneOf(w, &d.m_weapons).filter(|_| !isSite) {
            let pos = *w[obj].getPosition();
            TheWeaponStore_createAndFireTempWeapon(w, weapon, Some(obj), &pos)
        }
        TheGameLogic_destroyObject(w, obj)
    }
}
