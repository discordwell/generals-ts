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

//! Translated to Rust and changed: of FlammableUpdate.cpp and FlammableUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FlammableUpdate : UpdateModule, version 1 {
        m_status: FlammabilityStatusType = FlammabilityStatusType::FS_NORMAL, save;
        m_aflameEndFrame: u32, save;
        m_burnedEndFrame: u32, save;
        m_damageEndFrame: u32, save;
        m_flameDamageLimit: Real, save;
        m_lastFlameDamageDealt: u32, save;
        m_audioHandle: u32, state;
    }
}
class!(FlammableUpdate = classes::FLAMMABLE_UPDATE, private, is UpdateModule BehaviorModule);

impl FlammableUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FlammableUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_flameDamageLimit = data.m_flameDamageLimitData;
            constructAsleep(w, this, UPDATE_SLEEP_FOREVER)
        }),
        update: Some(|_, _| later("FlammableUpdate.update")),
        onDamage: Some(|_, _, _| notYet("FlammableUpdate.onDamage")),
        ..ModuleClass::of::<Self>()
    };
}
