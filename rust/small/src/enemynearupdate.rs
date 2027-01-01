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

//! Translated to Rust and changed: of EnemyNearUpdate.cpp and EnemyNearUpdate.h what a module has and what the original saves of it.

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
            let data = data::<EnemyNearUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enemyScanDelay = w.int(0, data.m_enemyScanDelayTime as i32) as u32
        }),
        update: Some(|_, _| later("EnemyNearUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
