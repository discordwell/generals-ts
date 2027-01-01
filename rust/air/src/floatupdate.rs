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

//! Translated to Rust and changed: FloatUpdate.cpp and FloatUpdate.h: what swims keeps to the surface of the water. How it sways in the waves is the page's (src/rust/dying.ts).

use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FloatUpdate : UpdateModule, version 1 {
        m_enabled: bool, save;
    }
}
class!(FloatUpdate = classes::FLOAT_UPDATE, private, is UpdateModule BehaviorModule);

impl FloatUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FloatUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enabled = data.m_enabled
        }),
        update: Some(|w, this| {
            if w[this.cast::<Self>()].m_enabled {
                let pos = *w[w.me()].getPosition();
                let z = TerrainLogic_getWaterHeight(w, pos.x, pos.y);
                setPosition(w, &Coord3D { z, ..pos })
            }
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };
    pub fn setEnabled(w: &mut Now, obj: Obj, isEnabled: bool) {
        if let Some(this) = w[obj].m_behaviors.iter().find_map(|module| w.down::<_, Self>(*module)) {
            w[this].m_enabled = isEnabled
        }
    }
}
