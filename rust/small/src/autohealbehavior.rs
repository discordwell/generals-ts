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

//! Translated to Rust and changed: of AutoHealBehavior.cpp and AutoHealBehavior.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AutoHealBehavior : UpdateModule, version 1 {
        m_upgradeMux: UpgradeMux, save(snapshot);
        m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save;
        /// With several things that wake this module its sleep alone does not say when it may heal. This guards the waking in onDamage.
        m_soonestHealFrame: u32, save;
        m_stopped: bool, save;
    }
}
class!(AutoHealBehavior = classes::AUTO_HEAL_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl AutoHealBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("AutoHealBehavior.AutoHealBehavior")),
        update: Some(|_, _| later("AutoHealBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        onDamage: Some(|_, _, _| notYet("AutoHealBehavior.onDamage")),
        upgradeImplementation: Some(|_, _| notYet("AutoHealBehavior.upgradeImplementation")),
        ..ModuleClass::of::<Self>()
    };
}
