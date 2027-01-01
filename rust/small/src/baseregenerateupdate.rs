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

//! Translated to Rust and changed: of BaseRenerateUpdate.cpp (the original's spelling) and BaseRegenerateUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BaseRegenerateUpdate : UpdateModule, version 1 {

    }
}
class!(BaseRegenerateUpdate = classes::BASE_REGENERATE_UPDATE, private, is UpdateModule BehaviorModule);

impl BaseRegenerateUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let isOff = rules(w).TheGlobalData.m_baseRegenHealthPercentPerSecond == 0.0;
            constructAsleep(w, this, if isOff { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE })
        }),
        update: Some(|_, _| later("BaseRegenerateUpdate.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_UNDERPOWERED.0)),
        onDamage: Some(|_, _, _| notYet("BaseRegenerateUpdate.onDamage")),
        loadPostProcess: Some(|_, _| notYet("BaseRegenerateUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
