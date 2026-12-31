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

//! Translated to Rust and changed: of RailedTransportDockUpdate.cpp and RailedTransportDockUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RailedTransportDockUpdate : DockUpdate, version 1 {
        /// object docking with us
        m_dockingObjectID: ObjectID = ObjectID::INVALID_ID, save;
        /// when docking, pull object inside this much each frame
        m_pullInsideDistancePerFrame: Real, save;
        /// object that is currently unloading
        m_unloadingObjectID: ObjectID = ObjectID::INVALID_ID, save;
        /// when unloading, push object outside this much frame
        m_pushOutsideDistancePerFrame: Real, save;
        /// count used to govern unloading 1 or all objects
        m_unloadCount: i32 = -1, save;
    }
}
class!(RailedTransportDockUpdate = classes::RAILED_TRANSPORT_DOCK_UPDATE, shared, is DockUpdate UpdateModule BehaviorModule);

impl RailedTransportDockUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("RailedTransportDockUpdate.update")), ..ModuleClass::of::<Self>() };
}
