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

//! Translated to Rust and changed: SabotagePowerPlantCrateCollide.cpp and SabotagePowerPlantCrateCollide.h: a saboteur gets into a power plant, and its owner has no power for a while.

use crate::*;
use enums::KindOfType;
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct SabotagePowerPlantCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotagePowerPlantCrateCollide = classes::SABOTAGE_POWER_PLANT_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotagePowerPlantCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_POWER]),
        executeCrateBehavior: |w, this, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_sabotageShutDownBuilding")) {
                return false;
            }
            CrateCollide::saySabotaged(w, other);
            if let Some(player) = Object::getControllingPlayer(w, other) {
                // The length of the power outage. Player::update() will check to turn it back on again once the timer expires.
                let frame = w.getFrame().wrapping_add(data::<SabotagePowerPlantCrateCollideModuleData>(w, this).m_powerSabotageFrames);
                w[player].m_energy.m_powerSabotagedTillFrame = frame;
                // Trigger the callback function that will turn everything off.
                Energy::onPowerBrownOutChange(w, player, true);
                Energy::changedForFriends(w, player)
            }
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}
