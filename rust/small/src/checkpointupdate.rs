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

//! Translated to Rust and changed: of CheckpointUpdate.cpp and CheckpointUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CheckpointUpdate : UpdateModule, version 1 {
        m_enemyNear: bool, save;
        m_allyNear: bool, save;
        m_maxMinorRadius: Real, save;
        m_enemyScanDelay: u32, save;
    }
}
class!(CheckpointUpdate = classes::CHECKPOINT_UPDATE, private, is UpdateModule BehaviorModule);

impl CheckpointUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<CheckpointUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_maxMinorRadius = w[w.me()].m_geometryInfo.m_minorRadius;
            w[me].m_enemyScanDelay = w.int(0, data.m_enemyScanDelayTime as i32) as u32
        }),
        update: Some(|_, _| later("CheckpointUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
