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

//! Translated to Rust and changed: of CountermeasuresBehavior.cpp and CountermeasuresBehavior.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CountermeasuresBehavior : UpdateModule, version 2 {
        m_upgradeMux: UpgradeMux, save(snapshot);
        /// countermeasures in the world
        m_counterMeasures: Vec<ObjectID>, save(since 2);
        /// number of countermeasures that can be launched to divert missiles
        m_availableCountermeasures: u32, save(since 2);
        /// number of countermeasures currently able to divert missiles
        m_activeCountermeasures: u32, save(since 2);
        /// number of missiles that have been diverted to countermeasures
        m_divertedMissiles: u32, save(since 2);
        /// grand total of all missiles that were ever fired at me
        m_incomingMissiles: u32, save(since 2);
        /// the frame countermeasures will be launched after initial hostile act
        m_reactionFrame: u32, save(since 2);
        /// frame the next volley is fired
        m_nextVolleyFrame: u32, save(since 2);
        /// the frame countermeasures will be ready to use again
        m_reloadFrame: u32, state;
    }
}
class!(CountermeasuresBehavior = classes::COUNTERMEASURES_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl CountermeasuresBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<CountermeasuresBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_availableCountermeasures = data.m_numberOfVolleys.wrapping_mul(data.m_volleySize);
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        update: Some(|_, _| later("CountermeasuresBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        upgradeImplementation: Some(|_, _| notYet("CountermeasuresBehavior.upgradeImplementation")),
        ..ModuleClass::of::<Self>()
    };
}
