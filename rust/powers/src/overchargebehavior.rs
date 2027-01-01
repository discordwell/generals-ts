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

//! Translated to Rust and changed: of OverchargeBehavior.cpp and OverchargeBehavior.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct OverchargeBehavior : UpdateModule, version 1 {
        /// Overcharge is currently on/off for this object
        m_overchargeActive: bool, save;
    }
}
class!(OverchargeBehavior = classes::OVERCHARGE_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl OverchargeBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| later("OverchargeBehavior.update")),
        onDelete: Some(|_, _| notYet("OverchargeBehavior.onDelete")),
        onCapture: Some(|_, _, _, _| notYet("OverchargeBehavior.onCapture")),
        loadPostProcess: Some(|_, _| notYet("OverchargeBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
