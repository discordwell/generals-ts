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

//! Translated to Rust and changed: of SpecialPowerCompletionDie.cpp and SpecialPowerCompletionDie.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerCompletionDie : DieModule, version 1 {
        m_creatorID: ObjectID = ObjectID::INVALID_ID, save;
        m_creatorSet: bool, save;
    }
}
class!(SpecialPowerCompletionDie = classes::SPECIAL_POWER_COMPLETION_DIE, private, is DieModule BehaviorModule);

impl SpecialPowerCompletionDie {
    /// Die method responsible for telling TheScriptEngine that a special power has been completed
    pub const MODULE: ModuleClass = ModuleClass {
        onDie: Some(|w, this, damageInfo| {
            let Some(me) = crate::whoDies(w, this, damageInfo) else { return };
            Self::notifyScriptEngine(w, me, own(this))
        }),
        ..ModuleClass::of::<Self>()
    };
    fn notifyScriptEngine(w: &mut Now, me: Obj, this: Idx<Self>) {
        let data = data::<SpecialPowerCompletionDieModuleData>(w, this);
        if let Some(player) = Object::getPlayerIndex(w, me).filter(|_| w[this].m_creatorID != ObjectID::INVALID_ID) {
            let creator = w[this].m_creatorID;
            let name = &rules(w).specialPower(data.m_specialPowerTemplate).m_name;
            ScriptEngine_notifyOfCompletedSpecialPower(w, player, name, creator)
        }
    }
    /// Of fireWeaponTemplate: whoever fires by a special power hands it on to what he fires. If he is himself something that a power has sent, it is done with his shot, and what he fires counts no more.
    pub fn ofProjectile(w: &mut Now, source: Obj, projectile: Obj) {
        let sent = Object::findModule::<Self>(w, source);
        if let Some(sent) = sent {
            Self::notifyScriptEngine(w, source, sent)
        }
        if let Some(die) = Object::findModule::<Self>(w, projectile) {
            let creator = if sent.is_some() { ObjectID::INVALID_ID } else { w.getID(source) };
            Self::setCreator(w, die, creator)
        }
    }
    /// Whose power it was. Only the first one counts.
    pub fn setCreator(w: &mut Now, this: Idx<Self>, creatorID: ObjectID) {
        if !w[this].m_creatorSet {
            (w[this].m_creatorSet, w[this].m_creatorID) = (true, creatorID)
        }
    }
}
