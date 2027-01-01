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

//! Translated to Rust and changed: of GrantStealthBehavior.cpp and GrantStealthBehavior.h. Left out: checkForGrantStealth, which nothing calls what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct GrantStealthBehavior : UpdateModule, version 1 {
        m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save;
        m_currentScanRadius: Real, save;
    }
}
class!(GrantStealthBehavior = classes::GRANT_STEALTH_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl GrantStealthBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<GrantStealthBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_currentScanRadius = data.m_startRadius;
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        update: Some(|_, _| later("GrantStealthBehavior.update")),
        ..ModuleClass::of::<Self>()
    };
}
