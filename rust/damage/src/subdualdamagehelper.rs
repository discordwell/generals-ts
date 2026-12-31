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

//! Translated to Rust and changed: of SubdualDamageHelper.cpp and SubdualDamageHelper.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SubdualDamageHelper : ObjectHelper, version 1 {
        m_healingStepCountdown: u32, save;
    }
}
class!(SubdualDamageHelper = classes::SUBDUAL_DAMAGE_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl SubdualDamageHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SubdualDamageHelper.SubdualDamageHelper")),
        update: Some(|_, _| later("SubdualDamageHelper.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };
}
