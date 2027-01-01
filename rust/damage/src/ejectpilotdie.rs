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

//! Translated to Rust and changed: EjectPilotDie.cpp: the pilot gets out of what is shot down: by parachute, or on foot.

use crate::*;
use fields::fields;
use members::members;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct EjectPilotDie : DieModule, version 1 {

    }
}
class!(EjectPilotDie = classes::EJECT_PILOT_DIE, private, is DieModule BehaviorModule);

impl EjectPilotDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(obj) = whoDies(w, this, damageInfo) else { return };
        let d = data::<EjectPilotDieModuleData>(w, this);
        let damageDealer = w.findObjectByID(damageInfo.in_.m_sourceID);
        let ocl = if Object::isSignificantlyAboveTerrain(w, obj) { d.m_oclInAir } else { d.m_oclOnGround };
        Object::ejectPilot(w, obj, ocl, damageDealer)
    }
}

#[members(EjectPilot)]
impl Object {
    /// EjectPilotDie::ejectPilot
    pub fn ejectPilot(w: &mut Now, dying: Obj, ocl: ObjectCreationListRef, damageDealer: Option<Obj>) {
        if ocl.is_none() {
            return;
        }
        createForObject(w, ocl, dying, damageDealer, 0);
        for name in ["VoiceEject", "SoundEject"] {
            unitSound(&mut w.be(dying), name)
        }
    }
}
