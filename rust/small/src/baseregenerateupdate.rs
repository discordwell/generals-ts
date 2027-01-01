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

//! Translated to Rust and changed: BaseRenerateUpdate.cpp (the original's spelling) and BaseRegenerateUpdate.h: base objects automatically regenerate health, a while after they were hit last.

use crate::{isHurt, wake};
use bitflags::DisabledMaskType;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BaseRegenerateUpdate : UpdateModule, version 1 {

    }
}
class!(BaseRegenerateUpdate = classes::BASE_REGENERATE_UPDATE, private, is UpdateModule BehaviorModule);

/// we don't really need to heal every frame. do it every 3 frames or so.
const HEAL_RATE: i32 = 3;
/// Frames of the original in a second
const ORIGINAL: Real = LOGICFRAMES_PER_SECOND as Real;

impl BaseRegenerateUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let isOff = rules(w).TheGlobalData.m_baseRegenHealthPercentPerSecond == 0.0;
            constructAsleep(w, this, if isOff { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE })
        }),
        update: Some(|w, _| Self::update(w)),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_UNDERPOWERED.0)),
        // Damage has been dealt, this is an opportunity to reach to that damage
        onDamage: Some(|w, this, damageInfo| {
            let all = &rules(w).TheGlobalData;
            let begins = all.m_baseRegenHealthPercentPerSecond > 0.0 && damageInfo.in_.m_damageType != DamageType::DAMAGE_HEALING;
            wake(w, own::<Self>(this), if begins { all.m_baseRegenDelay } else { UPDATE_SLEEP_FOREVER })
        }),
        ..ModuleClass::of::<Self>()
    };

    /// This is pretty similar to AutoHealUpdate, but that module is supposed to be used in concert with an upgrade and doesn't have any of the "only regenerate if we haven't been damaged recently" restrictions
    fn update(w: &mut W) -> SleepTime {
        let me = w.me().idx();
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return UPDATE_SLEEP_NONE;
        }
        // do not heal if we are at max health already
        let Some(body) = Object::getActiveBody(w, me).filter(|_| isHurt(w, me) && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)) else {
            return UPDATE_SLEEP_FOREVER;
        };
        let amount = HEAL_RATE as Real * (w[body].m_maxHealth * rules(w).TheGlobalData.m_baseRegenHealthPercentPerSecond) / ORIGINAL;
        w.then(rank::DAMAGE, me, move |w| Object::attemptHealing(w, me, amount, Some(me)));
        frames(w, HEAL_RATE)
    }
}
