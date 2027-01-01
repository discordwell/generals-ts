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

//! Translated to Rust and changed: of LifetimeUpdate.cpp and LifetimeUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct LifetimeUpdate : UpdateModule, version 1 {
        m_dieFrame: u32, save;
    }
}
class!(LifetimeUpdate = classes::LIFETIME_UPDATE, private, is UpdateModule BehaviorModule);

impl LifetimeUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<LifetimeUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let delay = w.int(data.m_minFrames as i32, data.m_maxFrames as i32).max(1) as u32;
            w[me].m_dieFrame = w.getFrame() + delay;
            constructAsleep(w, this, delay)
        }),
        update: Some(|_, _| later("LifetimeUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
