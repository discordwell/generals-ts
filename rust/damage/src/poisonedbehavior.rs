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

//! Translated to Rust and changed: of PoisonedBehavior.h and PoisonedBehavior.cpp what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PoisonedBehavior : UpdateModule, version 2 {
        m_poisonDamageFrame: u32, save;
        m_poisonOverallStopFrame: u32, save;
        m_poisonDamageAmount: Real, save;
        m_deathType: DeathType = DeathType::DEATH_POISONED, save(since 2);
    }
}
class!(PoisonedBehavior = classes::POISONED_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl PoisonedBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| later("PoisonedBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        onDamage: Some(|_, _, _| notYet("PoisonedBehavior.onDamage")),
        onHealing: Some(|_, _, _| notYet("PoisonedBehavior.onHealing")),
        loadPostProcess: Some(|_, _| notYet("PoisonedBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
