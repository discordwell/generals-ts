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

//! Translated to Rust and changed: SmartBombTargetHomingUpdate.cpp: a bomb that falls to where it was sent, and not straight down.

use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SmartBombTargetHomingUpdate : UpdateModule, version 1 {
        m_targetReceived: bool, state;
        m_target: Coord3D, state;
    }
}
class!(SmartBombTargetHomingUpdate = classes::SMART_BOMB_TARGET_HOMING_UPDATE, private, is UpdateModule BehaviorModule);

impl SmartBombTargetHomingUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    pub fn SetTargetPosition(w: &mut Now, bomb: Obj, target: &Coord3D) {
        // Ensure that we have been passed a real-world location
        if let Some(this) = Object::findModule::<Self>(w, bomb).filter(|_| target.length() > 0.0) {
            (w[this].m_target, w[this].m_targetReceived) = (*target, true)
        }
    }
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me();
        if w[this].m_targetReceived && Object::isSignificantlyAboveTerrain(w, me.idx()) {
            let scalar = data::<SmartBombTargetHomingUpdateModuleData>(w, this.idx()).m_courseCorrectionScalar;
            let scalar = if scalar < 0.0 { 0.0 } else { scalar };
            let stays = eachStep(w, if scalar > 1.0 { 1.0 } else { scalar });
            let (goes, to, pos) = (1.0 - stays, w[this].m_target, *w[me].getPosition());
            setPosition(w, &Coord3D { x: to.x * goes + pos.x * stays, y: to.y * goes + pos.y * stays, z: pos.z })
        }
        UPDATE_SLEEP_NONE
    }
}
