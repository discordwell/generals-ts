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

//! Translated to Rust and changed: EnemyNearUpdate.cpp and EnemyNearUpdate.h: reacts when an enemy is within range.

use ai::findClosestEnemy;
use enums::{AI_CAN_SEE, ModelConditionFlagType};
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct EnemyNearUpdate : UpdateModule, version 1 {
        m_enemyScanDelay: u32, save;
        m_enemyNear: bool, save;
    }
}
class!(EnemyNearUpdate = classes::ENEMY_NEAR_UPDATE, private, is UpdateModule BehaviorModule);

impl EnemyNearUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            // bias a random amount so everyone doesn't spike at once
            let data = data::<EnemyNearUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enemyScanDelay = w.int(0, data.m_enemyScanDelayTime as i32) as u32
        }),
        update: Some(|w, this| {
            let (this, me): (Mine<Self>, _) = (this.cast(), w.me());
            // It is only seen, and in macro mode nobody sees it.
            if w.isMacro() {
                return UPDATE_SLEEP_FOREVER;
            }
            // periodic enemy checks
            if w[this].m_enemyScanDelay > 0 {
                w[this].m_enemyScanDelay -= 1;
                return UPDATE_SLEEP_NONE;
            }
            w[this].m_enemyScanDelay = data::<EnemyNearUpdateModuleData>(w, this.idx()).m_enemyScanDelayTime;
            let isNear = findClosestEnemy(w, me.idx(), w[me].m_visionRange, AI_CAN_SEE, Default::default(), |_| true).is_some();
            if isNear != w[this].m_enemyNear {
                w[this].m_enemyNear = isNear;
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ENEMYNEAR, isNear)
            }
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };
}
