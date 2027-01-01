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

//! Translated to Rust and changed: StealthUpdate.cpp: who hides, and who is found out. Its fields stand in `object`.

use bitflags::DisabledMaskType;
use enums::*;
use members::members;
use object::*;

#[members]
impl StealthUpdate {
    const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<StealthUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let now = w.getFrame();
            let stealth = &mut w[me];
            stealth.m_stealthAllowedFrame = now.wrapping_add(data.m_stealthDelay);
            stealth.m_enabled = !data.m_teamDisguised;
            if data.m_innateStealth {
                let object = w.me();
                w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_STEALTH, true)
            }
            constructAsleep(w, this, if data.m_grantedBySpecialPower { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE })
        }),
        update: Some(|_, _| later("StealthUpdate.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        loadPostProcess: Some(|_, _| notYet("StealthUpdate.loadPostProcess")),
        ..ModuleClass::of::<StealthUpdate>()
    };
}
