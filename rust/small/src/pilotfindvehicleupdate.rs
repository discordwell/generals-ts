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

//! Translated to Rust and changed: PilotFindVehicleUpdate.cpp and PilotFindVehicleUpdate.h: the pilot of a computer player looks for a tank that he can get into.

use ai::AIUpdateInterfaceMembers;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PilotFindVehicleUpdate : UpdateModule, version 1 {
        m_didMoveToBase: bool, save;
    }
}
class!(PilotFindVehicleUpdate = classes::PILOT_FIND_VEHICLE_UPDATE, private, is UpdateModule BehaviorModule);

impl PilotFindVehicleUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, d) = (w.me().idx(), data::<PilotFindVehicleUpdateModuleData>(w, this.idx()));
        // This is an ai only behavior.
        let isHuman = Object::getControllingPlayer(w, me).is_none_or(|player| w[player].m_playerType == PlayerType::PLAYER_HUMAN);
        let Some(ai) = w[me].m_ai.filter(|_| !isHuman).map(|ai| w.mine(ai)) else { return UPDATE_SLEEP_FOREVER };
        if AIInterface::isIdle(w, ai.idx()) {
            // Periodic scanning (expensive)
            if let Some(upgradeUnit) = Self::scanClosestTarget(w, me, d) {
                AIUpdateInterface::aiEnter(w, ai, upgradeUnit, CommandSourceType::CMD_FROM_AI);
                w[this].m_didMoveToBase = false
            } else if let Some(pos) = Player_getAiBaseCenter(w, me).filter(|_| !w[this].m_didMoveToBase) {
                // Try moving to base 1 time.
                AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI);
                w[this].m_didMoveToBase = true
            }
        }
        d.m_scanFrames
    }
    fn scanClosestTarget(w: &W, me: Obj, d: &PilotFindVehicleUpdateModuleData) -> Option<Obj> {
        let player = Object::getControllingPlayer(w, me);
        let wants = |it: Obj| {
            Object::isKindOf(w, it, KindOfType::KINDOF_VEHICLE)
                && !w[it].isEffectivelyDead()
                && Object::getControllingPlayer(w, it) == player
                && w[it].isOffMap() == w[me].isOffMap()
                // The vehicle needs at least this much health.
                && Object::getActiveBody(w, it).is_some_and(|body| w[body].m_currentHealth >= w[body].m_maxHealth * d.m_minHealth)
                && Object::wouldLikeToCollideWith(w, me, it, CrateKind::ANY)
        };
        let center = Around::Pos(*w[me].getPosition());
        iterateObjectsNearToFar(w, center, d.m_scanRange, DistanceCalculationType::FROM_CENTER_2D, wants).first().map(|(it, _)| *it)
    }
}
