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
            let this = own::<Self>(this);
            let data = data::<SpecialPowerCompletionDieModuleData>(w, this);
            let player = Object::getPlayerIndex(w, me);
            if let Some(player) = player.filter(|_| w[this].m_creatorID != ObjectID::INVALID_ID) {
                let creator = w[this].m_creatorID;
                let name = &rules(w).specialPower(data.m_specialPowerTemplate).m_name;
                ScriptEngine_notifyOfCompletedSpecialPower(w, player, name, creator)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
    /// Whose power it was. Only the first one counts.
    pub fn setCreator(w: &mut Now, this: Idx<Self>, creatorID: ObjectID) {
        if !w[this].m_creatorSet {
            (w[this].m_creatorSet, w[this].m_creatorID) = (true, creatorID)
        }
    }
}
