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

//! Translated to Rust and changed: of RailedTransportAIUpdate.cpp and RailedTransportAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const MAX_WAYPOINT_PATHS: usize = RailedTransportAIUpdate_MAX_WAYPOINT_PATHS as usize;

fields! {
    #[derive(Clone)]
    pub struct RailedTransportAIUpdate_WaypointPathInfo, state {
        startWaypointID: u32, state;
        endWaypointID: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct RailedTransportAIUpdate : AIUpdateInterface, state {
        m_inTransit: bool, state;
        /// how many waypoint paths are in m_path
        m_numPaths: i32, state;
        /// index into m_path for our current path
        m_currentPath: i32 = -1, state;
        /// TRUE once we've searched the map to load m_path
        m_waypointDataLoaded: bool, state;
        /// transit paths we can use
        m_path_RailedTransportAIUpdate: [RailedTransportAIUpdate_WaypointPathInfo; MAX_WAYPOINT_PATHS], state;
    }
}
impl Snapshot for RailedTransportAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_inTransit.xfer(xfer)?;
        self.m_numPaths.xfer(xfer)?;
        let Some(paths) = self.m_path_RailedTransportAIUpdate.get_mut(..self.m_numPaths as usize) else { return Err(xfer::Error("SC_INVALID_DATA")) };
        for path in paths {
            path.startWaypointID.xfer(xfer)?;
            path.endWaypointID.xfer(xfer)?
        }
        self.m_currentPath.xfer(xfer)?;
        self.m_waypointDataLoaded.xfer(xfer)
    }
}
class!(RailedTransportAIUpdate = classes::RAILED_TRANSPORT_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl RailedTransportAIUpdate {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "RailedTransportAIUpdate.update")), ..ModuleClass::of::<Self>() };
}
