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

//! Translated to Rust and changed: Energy.cpp, and Player::onPowerBrownOutChange.

use enums::{DisabledType, KindOfType};
use object::*;
use world::{Idx, Now};

#[members::members]
impl Energy {
    /// If adding is false, we're supposed to be removing this. Negative power is positive consumption.
    pub fn adjustPower(w: &mut Now, player: Idx<Player>, powerDelta: i32, adding: bool) {
        let amount = if adding { powerDelta } else { -powerDelta };
        if powerDelta > 0 {
            Self::addProduction(w, player, amount)
        } else if powerDelta < 0 {
            Self::addConsumption(w, player, -amount)
        }
    }
    pub fn addPowerBonus(w: &mut Now, player: Idx<Player>, obj: Obj) {
        // A closed fault: what a disabled building gives has been taken away as a whole and comes back as a whole (Object::onDisabledEdge), also when its bonus came or went in between.
        if !(w.isOptimized() && w[obj].isDisabled()) {
            let bonus = Object::getTemplate(w, obj).m_energyBonus;
            Self::addProduction(w, player, bonus)
        }
    }
    pub fn removePowerBonus(w: &mut Now, player: Idx<Player>, obj: Obj) {
        if !(w.isOptimized() && w[obj].isDisabled()) {
            let bonus = Object::getTemplate(w, obj).m_energyBonus;
            Self::addProduction(w, player, -bonus)
        }
    }
    fn addProduction(w: &mut Now, player: Idx<Player>, amt: i32) {
        w[player].m_energy.m_energyProduction += amt;
        Self::changed(w, player)
    }
    fn addConsumption(w: &mut Now, player: Idx<Player>, amt: i32) {
        w[player].m_energy.m_energyConsumption += amt;
        Self::changed(w, player)
    }
    /// A repeated Brownout signal does nothing bad, and we need to handle more than just edge cases. Like low power, now even more low power, refresh disable.
    fn changed(w: &mut Now, player: Idx<Player>) {
        let brownOut = !w[player].m_energy.hasSufficientPower(w.getFrame());
        Self::onPowerBrownOutChange(w, player, brownOut)
    }
    /// Everything that changes due to Player's power supply goes in here.
    fn onPowerBrownOutChange(w: &mut Now, player: Idx<Player>, brownOut: bool) {
        // This doesn't give radar necessarily, it just removes the restriction
        w[player].m_radarDisabled = brownOut;
        let powered: Vec<Obj> = Player::objects(w, player).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_POWERED)).collect();
        for obj in powered {
            if brownOut {
                Object_setDisabledUntil(w, obj, DisabledType::DISABLED_UNDERPOWERED, FOREVER)
            } else {
                Object_clearDisabled(w, obj, DisabledType::DISABLED_UNDERPOWERED);
            }
        }
    }
    /// Of Player::update: a sabotage that is over
    fn checkSabotage(w: &mut Now, player: Idx<Player>) {
        let till = w[player].m_energy.m_powerSabotagedTillFrame;
        if till != 0 && w.getFrame() > till {
            w[player].m_energy.m_powerSabotagedTillFrame = 0; // Tells us we're no longer sabotaged for above check.
            Self::changed(w, player)
        }
    }
}
