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
        constructor: Some(|w, this| {
            let data = data::<AutoHealBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            if !data.m_initiallyActive {
                return constructAsleep(w, this, UPDATE_SLEEP_FOREVER);
            }
            giveSelfUpgrade(w, this);
            w[me].m_upgradeMux.m_upgradeExecuted = true;
            // start these guys with random phasings so that we don't have all of 'em check on the same frame.
            let delay = w.int(1, data.m_healingDelay as i32);
            constructAsleep(w, this, delay as u32)
        }),
        update: Some(|_, _| later("AutoHealBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        onDamage: Some(|_, _, _| notYet("AutoHealBehavior.onDamage")),
        upgradeImplementation: Some(|_, _| notYet("AutoHealBehavior.upgradeImplementation")),
        ..ModuleClass::of::<Self>()
    };

    /// pretend like we have not been activated yet, so we can be reactivated later
    pub fn undoUpgrade(w: &mut Now, this: Obj) {
        if let Some(heal) = w[this].m_behaviors.iter().find_map(|module| w.down::<_, AutoHealBehavior>(*module)) {
            w[heal].m_soonestHealFrame = 0;
            w[heal].m_upgradeMux.m_upgradeExecuted = false
        }
    }
}
