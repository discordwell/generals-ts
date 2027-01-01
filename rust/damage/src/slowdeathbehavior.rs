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

//! Translated to Rust and changed: of SlowDeathBehavior.cpp and SlowDeathBehavior.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SlowDeathBehavior : UpdateModule, version 1 {
        /// Frame to be sunken into the ground on
        m_sinkFrame: u32, save;
        /// The midpoint is between .35 through life and .65 through life
        m_midpointFrame: u32, save;
        m_destructionFrame: u32, save;
        /// used to speedup deaths when needed to improve game performance.
        m_acceleratedTimeScale: Real = 1.0, save;
        m_flags: u32, save;
    }
}
class!(SlowDeathBehavior = classes::SLOW_DEATH_BEHAVIOR, private, open, is UpdateModule BehaviorModule);

impl SlowDeathBehavior {
    /// Of the slow deaths that go with this damage one is chosen by chance, and begins.
    pub fn beginOneOfThem(_: &mut Now, _: Obj, _: &DamageInfo) {
        notYet("SlowDeathBehavior.beginSlowDeath")
    }
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| later("SlowDeathBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        onDie: Some(|_, _, _| notYet("SlowDeathBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
