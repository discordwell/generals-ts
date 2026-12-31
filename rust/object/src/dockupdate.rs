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

//! Translated to Rust and changed: of DockUpdate.cpp and DockUpdate.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;

fields! {
    #[derive(Clone)]
    pub struct DockUpdate : UpdateModule, version 1 {
        m_enterPosition: Coord3D, save;
        m_dockPosition: Coord3D, save;
        m_exitPosition: Coord3D, save;
        m_numberApproachPositions: i32, save;
        /// false until we have loaded all the docking positions
        m_positionsLoaded: bool, save;
        m_approachPositions: Vec<Coord3D>, save(with xfer::counted::<i32, _>);
        /// Who is in or at least reserved each spot
        m_approachPositionOwners: Vec<ObjectID>, save(with xfer::counted::<i32, _>);
        /// Which positions have actually been reached
        m_approachPositionReached: Vec<bool>, save(with xfer::counted::<i32, _>);
        m_activeDocker: ObjectID = ObjectID::INVALID_ID, save;
        /// true while our active docker is between Enter and Exit
        m_dockerInside: bool, save;
        /// Has game logic set me as crippled?
        m_dockCrippled: bool, save;
        /// Is the dock open for dockers
        m_dockOpen: bool = true, save;
        m_numberApproachPositionBones: i32 = -1, state;
    }
}
class!(DockUpdate = classes::DOCK_UPDATE, shared, open, is UpdateModule BehaviorModule);

impl DockUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("DockUpdate.DockUpdate")),
        update: Some(|_, _| later("DockUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("DockUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
