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

//! Translated to Rust and changed: of JetSlowDeathBehavior.cpp and JetSlowDeathBehavior.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct JetSlowDeathBehavior : SlowDeathBehavior, version 1 {
        /// fame we died on
        m_timerDeathFrame: u32, save;
        /// frame we landed on the ground on
        m_timerOnGroundFrame: u32, save;
        m_rollRate: Real, save;
    }
}
class!(JetSlowDeathBehavior = classes::JET_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl JetSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("JetSlowDeathBehavior.update")),
        onDie: Some(|_, _, _| notYet("JetSlowDeathBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
