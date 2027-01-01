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

//! Translated to Rust and changed: CreateObjectDie.cpp: whoever dies leaves something behind.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CreateObjectDie : DieModule, version 1 {

    }
}
class!(CreateObjectDie = classes::CREATE_OBJECT_DIE, private, is DieModule BehaviorModule);

impl CreateObjectDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(obj) = whoDies(w, this, damageInfo) else { return };
        let d = data::<CreateObjectDieModuleData>(w, this);
        let damageDealer = w.findObjectByID(damageInfo.in_.m_sourceID);
        let newObject = createForObject(w, d.m_ocl, obj, damageDealer, 0);
        // If we're transferring previous health, we're transferring the last known health before we died. In the case of the sneak attack tunnel network, it is killed after the lifetime update expires.
        if let Some(newObject) = newObject.filter(|_| d.m_transferPreviousHealth) {
            Self::transferPreviousHealth(w, obj, newObject)
        }
    }
    /// Convert old health to new health.
    fn transferPreviousHealth(w: &mut Now, oldObject: Obj, newObject: Obj) {
        if let (Some(oldBody), Some(_)) = (Object::getActiveBody(w, oldObject), Object::getActiveBody(w, newObject)) {
            let old = &w[oldBody];
            let (subdual, lost, source) = (old.m_currentSubdualDamage, old.m_maxHealth - old.m_prevHealth, old.m_lastDamageInfo.in_.m_sourceID);
            // First transfer subdual damage. Now transfer the previous health from the old object to the new.
            for (m_damageType, m_amount, m_sourceID) in
                [(DamageType::DAMAGE_SUBDUAL_UNRESISTABLE, subdual, ObjectID::INVALID_ID), (DamageType::DAMAGE_UNRESISTABLE, lost, source)]
            {
                if m_amount > 0.0 {
                    let in_ = DamageInfoInput { m_damageType, m_amount, m_sourceID, ..Default::default() };
                    Object::attemptDamage(w, newObject, &mut DamageInfo { in_, ..Default::default() })
                }
            }
        }
        // Transfer attackers.
        AIUpdateInterface_transferAttack(w, oldObject, newObject)
    }
}
