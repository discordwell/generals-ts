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

//! Translated to Rust and changed: of ToppleUpdate.cpp and ToppleUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ToppleUpdate : UpdateModule, version 1 {
        /// radians per frame
        m_angularVelocity: Real, save;
        /// Acceleration angularVelocity is increasing
        m_angularAcceleration: Real, save;
        /// Z-less direction we are toppling
        m_toppleDirection: Coord3D, save;
        m_toppleState: ToppleUpdate_ToppleState = ToppleUpdate_ToppleState::TOPPLE_UPRIGHT, save;
        /// How much have I rotated so I know when to bounce.
        m_angularAccumulation: Real, save;
        /// how much to modify x angle each frame
        m_angleDeltaX: Real, save;
        /// how many frames to tweak x angle
        m_numAngleDeltaX: i32, save;
        /// Saved, but nobody asks for it.
        m_doBounceFX: bool, save;
        m_options: u32 = 0, save;
        /// stump generated, if any
        m_stumpID: ObjectID = ObjectID::INVALID_ID, save;
    }
}
class!(ToppleUpdate = classes::TOPPLE_UPDATE, private, is UpdateModule BehaviorModule);

impl ToppleUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| later("ToppleUpdate.update")),
        onCollide: Some(|_, _, _, _, _| notYet("ToppleUpdate.onCollide")),
        ..ModuleClass::of::<Self>()
    };
}
