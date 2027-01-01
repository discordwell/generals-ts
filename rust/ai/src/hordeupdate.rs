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

//! Translated to Rust and changed: of HordeUpdate.cpp and HordeUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HordeUpdate : UpdateModule, version 1 {
        /// I may be a trueMember, or I may merely inherit hordehood from a neighbor who is
        m_inHorde: bool, save;
        m_hasFlag: bool, save;
        m_lastHordeRefreshFrame: u32, state;
        /// meaning, I have enough hordesman near me to qualify
        m_trueHordeMember: bool, state;
    }
}
class!(HordeUpdate = classes::HORDE_UPDATE, shared, is UpdateModule BehaviorModule);

impl HordeUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<HordeUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_lastHordeRefreshFrame = w.getFrame();
            let delay = w.int(1, data.m_updateRate as i32);
            constructAsleep(w, this, delay as u32)
        }),
        update: Some(|_, _| later("HordeUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
