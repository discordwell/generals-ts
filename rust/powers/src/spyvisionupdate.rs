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

//! Translated to Rust and changed: of SpyVisionUpdate.cpp and SpyVisionUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpyVisionUpdate : UpdateModule, version 2 {
        m_deactivateFrame: u32, save;
        m_currentlyActive: bool, save;
        m_resetTimersNextUpdate: bool, save(since 2);
        /// sabotaged, emp'd, etc.
        m_disabledUntilFrame: u32, save(since 2);
        m_upgradeMux: UpgradeMux, state;
    }
}
class!(SpyVisionUpdate = classes::SPY_VISION_UPDATE, private, is UpdateModule BehaviorModule);

impl SpyVisionUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| later("SpyVisionUpdate.update")),
        onDelete: Some(|_, _| notYet("SpyVisionUpdate.onDelete")),
        upgradeImplementation: Some(|_, _| notYet("SpyVisionUpdate.upgradeImplementation")),
        onCapture: Some(|_, _, _, _| notYet("SpyVisionUpdate.onCapture")),
        ..ModuleClass::of::<Self>()
    };
}
