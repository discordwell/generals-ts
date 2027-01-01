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

//! Translated to Rust and changed: ProneUpdate.cpp and ProneUpdate.h: a soldier who is hit throws himself down for a while, and does not shoot.

use enums::*;
use fields::fields;
use math::real::toInt;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ProneUpdate : UpdateModule, version 1 {
        m_proneFrames: i32, save;
    }
}
class!(ProneUpdate = classes::PRONE_UPDATE, private, is UpdateModule BehaviorModule);

impl ProneUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            let this: Mine<Self> = this.cast();
            if w[this].m_proneFrames > 0 {
                w[this].m_proneFrames -= 1;
                if w[this].m_proneFrames == 0 {
                    Self::lies(w, false)
                }
            }
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    /// add to the prone time
    pub fn goProne(w: &mut Now, this: Obj, damageInfo: &DamageInfo) {
        let Some(prone) = Object::findModule::<Self>(w, this) else { return };
        let (before, damageTaken) = (w[prone].m_proneFrames, toInt(damageInfo.out.m_actualDamageDealt));
        let now = toInt(before as Real + damageTaken as Real * data::<ProneUpdateModuleData>(w, prone).m_damageToFramesRatio);
        w[prone].m_proneFrames = now;
        if before <= 0 && now > 0 {
            Self::lies(&mut w.be(this), true)
        }
    }
    fn lies(w: &mut W, is: bool) {
        let me = w.me();
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PRONE, is);
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_ATTACK, is)
    }
}
