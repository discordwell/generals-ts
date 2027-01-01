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

//! Translated to Rust and changed: TechBuildingBehavior.h and TechBuildingBehavior.cpp: a building that stands on the map and belongs to whoever has captured it.

use crate::{defaultTeam, wake};
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TechBuildingBehavior : UpdateModule, version 1 {

    }
}
class!(TechBuildingBehavior = classes::TECH_BUILDING_BEHAVIOR, private, is UpdateModule BehaviorModule);

const CAPTURED: ModelConditionFlagType = ModelConditionFlagType::MODELCONDITION_CAPTURED;

impl TechBuildingBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| {
            let (me, d) = (w.me(), data::<TechBuildingBehaviorModuleData>(w, this.idx()));
            // update our model condition for the captured status
            let captured = Object::getControllingPlayer(w, me.idx()).is_some_and(|player| w[player].m_isPlayableSide);
            w[me].m_modelCondition.set(CAPTURED, captured);
            // if we have a pulse fx, and are owned, sleep only a little while, otherwise sleep forever
            if d.m_pulseFX.is_none() || d.m_pulseFXRate == 0 || !captured {
                return UPDATE_SLEEP_FOREVER;
            }
            effectOn(w, d.m_pulseFX, me.idx());
            d.m_pulseFXRate
        }),
        // put us on the team of the neutral player so no player has any bonus from us
        onDie: Some(|w, this, _| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            if !RTS::GENERALS() {
                w[me].m_modelCondition.set(CAPTURED, false)
            }
            let team = defaultTeam(w, NEUTRAL_PLAYER);
            Object_setTeam(w, me, team)
        }),
        // wake up next frame so we can re-evaluate our captured status
        onCapture: Some(|w, this, _, _| wake(w, own::<Self>(this), UPDATE_SLEEP_NONE)),
        ..ModuleClass::of::<Self>()
    };
}
