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

//! Translated to Rust and changed: of ObjectDefectionHelper.cpp and ObjectDefectionHelper.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ObjectDefectionHelper : ObjectHelper, version 1 {
        /// The timer: absolute frames, not counters
        m_defectionDetectionStart: u32, save;
        m_defectionDetectionEnd: u32, save;
        /// Keeps track of the flashing rate
        m_defectionDetectionFlashPhase: Real, save;
        /// AmericaInfPilot uses defect to become temporarily "invulnerable"
        m_doDefectorFX: bool, save;
    }
}
class!(ObjectDefectionHelper = classes::OBJECT_DEFECTION_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl ObjectDefectionHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("ObjectDefectionHelper.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };
}
