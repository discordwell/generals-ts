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

//! Translated to Rust and changed: of BattleBusSlowDeathBehavior.cpp and BattleBusSlowDeathBehavior.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BattleBusSlowDeathBehavior : SlowDeathBehavior, version 1 {
        /// Flag set by onDie that prevents the alternate processing caused by beginSlowDeath.
        m_isRealDeath: bool, save;
        /// Flag that controls lifetime of alternate processing.  Prevented by RealDeath flag.
        m_isInFirstDeath: bool, save;
        /// Don't check for bouncing until at least here.
        m_groundCheckFrame: u32, save;
        /// If non zero, kill us with Penalty damage at this frame
        m_penaltyDeathFrame: u32, save;
    }
}
class!(BattleBusSlowDeathBehavior = classes::BATTLE_BUS_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl BattleBusSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("BattleBusSlowDeathBehavior.update")),
        onDie: Some(|_, _, _| notYet("BattleBusSlowDeathBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
