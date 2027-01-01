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

//! Translated to Rust and changed: AutoFindHealingUpdate.cpp: wounded idle infantry of the computer's players finds a heal unit or structure.

use crate::others::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AutoFindHealingUpdate : UpdateModule, version 1 {
        m_nextScanFrames: i32, save;
    }
}
class!(AutoFindHealingUpdate = classes::AUTO_FIND_HEALING_UPDATE, private, is UpdateModule BehaviorModule);

impl AutoFindHealingUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    fn update(w: &mut W, this: Mine<AutoFindHealingUpdate>) -> SleepTime {
        let me = w.me().idx();
        if Object::getControllingPlayer(w, me).is_none_or(|player| w[player].m_playerType == PlayerType::PLAYER_HUMAN) {
            return UPDATE_SLEEP_NONE;
        }
        if w[this].m_nextScanFrames > 0 {
            w[this].m_nextScanFrames -= 1;
            return UPDATE_SLEEP_NONE;
        }
        let d = data::<AutoFindHealingUpdateModuleData>(w, this.idx());
        w[this].m_nextScanFrames = d.m_scanFrames as i32;
        // If we're real healthy, don't bother looking for healing. For now, only heal if idle.
        let (Some(ai), Some(body)) = (w[me].m_ai, Object::getActiveBody(w, me)) else { return UPDATE_SLEEP_NONE };
        if w[body].m_currentHealth > w[body].m_maxHealth * d.m_neverHeal || !AIInterface::isIdle(w, ai) {
            return UPDATE_SLEEP_NONE;
        }
        // Periodic scanning (expensive)
        let isPad = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_HEAL_PAD);
        let pos = *w[me].getPosition();
        if let Some((healUnit, _)) = getClosestObject(w, Around::Pos(pos), d.m_scanRange, DistanceCalculationType::FROM_CENTER_2D, isPad) {
            let ai = w.mine(ai);
            aiGetHealed(w, ai, healUnit, CommandSourceType::CMD_FROM_AI)
        }
        UPDATE_SLEEP_NONE
    }
}
