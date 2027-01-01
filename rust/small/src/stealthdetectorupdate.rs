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

//! Translated to Rust and changed: of StealthDetectorUpdate.cpp and StealthDetectorUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StealthDetectorUpdate : UpdateModule, version 1 {
        m_enabled: bool, save;
    }
}
class!(StealthDetectorUpdate = classes::STEALTH_DETECTOR_UPDATE, private, is UpdateModule BehaviorModule);

impl StealthDetectorUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<StealthDetectorUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enabled = !data.m_initiallyDisabled;
            let sleep = if data.m_initiallyDisabled { UPDATE_SLEEP_FOREVER } else { w.int(1, data.m_updateRate as i32) as u32 };
            constructAsleep(w, this, sleep)
        }),
        update: Some(|_, _| later("StealthDetectorUpdate.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        ..ModuleClass::of::<Self>()
    };
}
