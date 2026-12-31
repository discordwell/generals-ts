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

//! Translated to Rust and changed: of SpecialPowerModule.cpp and SpecialPowerModule.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerModule : BehaviorModule, version 1 {
        /// on this frame, this special power is available
        m_availableOnFrame: u32, save;
        /// Reference count of sources pausing me
        m_pausedCount: i32, save;
        m_pausedOnFrame: u32, save;
        m_pausedPercent: Real, save;
    }
}
class!(SpecialPowerModule = classes::SPECIAL_POWER_MODULE, private, open, is BehaviorModule);

impl SpecialPowerModule {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SpecialPowerModule.SpecialPowerModule")),
        loadPostProcess: Some(|_, _| notYet("SpecialPowerModule.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
