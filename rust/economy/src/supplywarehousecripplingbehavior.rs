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

//! Translated to Rust and changed: of SupplyWarehouseCripplingBehavior.h and SupplyWarehouseCripplingBehavior.cpp what a module has and what the original saves of it.

use crate::*;
use damage::ObjectDamage;
use enums::BodyDamageType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SupplyWarehouseCripplingBehavior : UpdateModule, version 1 {
        m_healingSupressedUntilFrame: u32, save;
        m_nextHealingFrame: u32, save;
    }
}
class!(SupplyWarehouseCripplingBehavior = classes::SUPPLY_WAREHOUSE_CRIPPLING_BEHAVIOR, private, is UpdateModule BehaviorModule);

/// Behavior that Disables the building on ReallyDamaged edge state, and manages an Update timer to heal
impl SupplyWarehouseCripplingBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        // Supression is handled by sleeping the module, so if I am here, I know it is time to heal.
        update: Some(|w, this| {
            let (me, this) = (w.me().idx(), this.cast::<Self>());
            let d = data::<SupplyWarehouseCripplingBehaviorModuleData>(w, this.idx());
            w[this].m_nextHealingFrame = w.getFrame() + d.m_selfHealDelay;
            let isWholeNow = Object::getActiveBody(w, me).is_none_or(|body| w[body].m_currentHealth + d.m_selfHealAmount >= w[body].m_maxHealth);
            let amount = d.m_selfHealAmount;
            w.then(rank::DAMAGE, me, move |w| Object::attemptHealing(w, me, amount, None));
            // Delay between heals is also handled by sleeping the module.  How cool is that?
            if isWholeNow { UPDATE_SLEEP_FOREVER } else { d.m_selfHealDelay }
        }),
        // we got hit, time to get up for work after a quick snooze
        onDamage: Some(|w, this, _| {
            let d = data::<SupplyWarehouseCripplingBehaviorModuleData>(w, this);
            let until = w.getFrame() + d.m_selfHealSupression;
            let row = &mut w[own::<Self>(this)];
            (row.m_healingSupressedUntilFrame, row.m_nextHealingFrame) = (until, until);
            let mine = w.mine(own::<Self>(this));
            setWakeFrame(w, mine, d.m_selfHealSupression)
        }),
        onBodyDamageStateChange: Some(|w, this, _, oldState, newState| {
            let isCrippled = newState == BodyDamageType::BODY_REALLYDAMAGED;
            if (isCrippled || oldState == BodyDamageType::BODY_REALLYDAMAGED)
                && let Some(dock) = Object::getDockUpdateInterface(w, buildingOf(w, this))
            {
                DockInterface::setDockCrippled(w, dock, isCrippled)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
