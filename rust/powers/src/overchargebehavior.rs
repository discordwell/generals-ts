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

//! Translated to Rust and changed: OverchargeBehavior.cpp and OverchargeBehavior.h: a power plant gives more, and loses health for it.

use crate::*;
use damage::*;
use enums::*;
use fields::fields;
use object::*;
use players::EnergyMembers;

fields! {
    #[derive(Clone)]
    pub struct OverchargeBehavior : UpdateModule, version 1 {
        /// Overcharge is currently on/off for this object
        m_overchargeActive: bool, save;
    }
}
class!(OverchargeBehavior = classes::OVERCHARGE_BEHAVIOR, shared, is UpdateModule BehaviorModule);

impl OverchargeBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // remove the power bonus from the player
        onDelete: Some(|w, this| {
            let me = w.me().idx();
            if let Some(player) = Object::getControllingPlayer(w, me).filter(|_| w[own::<Self>(this)].m_overchargeActive) {
                Energy::removePowerBonus(w, player, me)
            }
            w[own::<Self>(this)].m_overchargeActive = false
        }),
        onCapture: Some(|w, this, old, new| {
            let me = w.me().idx();
            if w[own::<Self>(this)].m_overchargeActive && !w[me].isDisabled() {
                let [old, new] = [old, new].map(|player| w.the::<PlayerList>().getNthPlayer(player));
                Energy::removePowerBonus(w, old, me);
                Energy::addPowerBonus(w, new, me)
            }
        }),
        // No saved game says how much power a player has: each building gives its own anew. A disabled one gives the bonus too when it works again.
        loadPostProcess: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            if let Some(player) = Object::getControllingPlayer(w, me).filter(|_| w[own::<Self>(this)].m_overchargeActive && !w[me].isDisabled()) {
                Energy::addPowerBonus(w, player, me)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me().idx();
        let Some(body) = Object::getActiveBody(w, me).filter(|_| w[this].m_overchargeActive) else { return UPDATE_SLEEP_NONE };
        // if the overcharge is active we need to take away some life
        let drain = data::<OverchargeBehaviorModuleData>(w, this.idx()).m_healthPercentToDrainPerSecond;
        let m_amount = w[body].m_maxHealth * drain / stepsPerSecond(w) as Real;
        hit(w, me, DamageInfoInput { m_amount, m_sourceID: w.getID(me), m_damageType: DamageType::DAMAGE_PENALTY, ..Default::default() });
        w.again(move |w| {
            // see if our health is below the allowable threshold
            let data = data::<OverchargeBehaviorModuleData>(w, this.idx());
            if w[body].m_currentHealth < w[body].m_maxHealth * data.m_notAllowedWhenHealthBelowPercent {
                // turn off the overcharge
                let it = this.idx();
                w.then(rank::ORDER, me, move |w| Self::enable(w, it, false));
                // do some UI info for the local user if this is theirs
                if let Some(player) = Object::getPlayerIndex(w, me) {
                    show(w, Audience::Player(player), Seen::Message { label: b"GUI:OverchargeExhausted"[..].into() });
                    let (who, pos) = (w.getID(me), *w[me].getPosition());
                    show(w, Audience::Player(player), Seen::Radar { event: RadarEventType::RADAR_EVENT_INFORMATION.0, who, pos })
                }
            }
        });
        UPDATE_SLEEP_NONE
    }

    /// Flip the state of our 'overcharge-ness'
    pub fn toggle(w: &mut Now, this: Idx<Self>) {
        let isOn = w[this].m_overchargeActive;
        Self::enable(w, this, !isOn)
    }
    pub fn enable(w: &mut Now, this: Idx<Self>, enable: bool) {
        let Some(me) = w.owner::<_, Object>(this).filter(|_| w[this].m_overchargeActive != enable) else { return };
        // for purpose of maintaining proper model condition
        if let Some(rods) = Object::findModule::<PowerPlantUpdate>(w, me) {
            PowerPlantUpdate::extendRods(&mut w.be(me), rods, enable)
        }
        if let Some(player) = Object::getControllingPlayer(w, me) {
            if enable { Energy::addPowerBonus(w, player, me) } else { Energy::removePowerBonus(w, player, me) }
        }
        w[this].m_overchargeActive = enable;
        wake(w, me, this, if enable { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER })
    }
}
