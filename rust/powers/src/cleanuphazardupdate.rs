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

//! Translated to Rust and changed: of CleanupHazardUpdate.cpp and CleanupHazardUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CleanupHazardUpdate : UpdateModule, version 1 {
        m_bestTargetID: ObjectID = ObjectID::INVALID_ID, save;
        m_inRange: bool, save;
        m_nextScanFrames: i32, save;
        /// Only saved: nothing ever sets it.
        m_nextShotAvailableInFrames: i32, save;
        m_pos: Coord3D, save;
        m_moveRange: Real, save;
        m_weaponTemplate: WeaponTemplateRef, state;
    }
}
class!(CleanupHazardUpdate = classes::CLEANUP_HAZARD_UPDATE, private, is UpdateModule BehaviorModule);

impl CleanupHazardUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("CleanupHazardUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("CleanupHazardUpdate.onObjectCreated")),
        ..ModuleClass::of::<Self>()
    };
}
