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

//! Translated to Rust and changed: CleanupAreaPower.cpp and CleanupAreaPower.h: its unit goes over a place and cleans it.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CleanupAreaPower : SpecialPowerModule, version 1 {

    }
}
class!(CleanupAreaPower = classes::CLEANUP_AREA_POWER, shared, is SpecialPowerModule BehaviorModule);

impl CleanupAreaPower {
    pub const MODULE: ModuleClass = ModuleClass {
        specialPower: Some(&SpecialPowerModuleInterface {
            // Does not call the base class: the power is neither triggered nor recharged.
            doSpecialPowerAtLocation: |w, this, loc, _, _| {
                let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
                let range = data::<CleanupAreaPowerModuleData>(w, this).m_cleanupMoveRange;
                if let Some(update) = Object::findModule::<CleanupHazardUpdate>(w, me) {
                    CleanupHazardUpdate::setCleanupAreaParameters(w, update, loc, range)
                }
            },
            ..SpecialPowerModule::SPECIAL_POWER
        }),
        ..ModuleClass::of::<Self>()
    };
}
