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

//! Translated to Rust and changed: RailedTransportAIUpdate.cpp: a train or a ferry goes from stop to stop on its ways, and lets in and out only while it stands at one.

use crate::*;
use ai::*;
use enums::*;
use fields::fields;
use ground::TerrainLogic;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const INVALID_PATH: i32 = -1;
/// So near to the last point of its way it has arrived.
const THERE: Real = 5.0;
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
        m_currentPath: i32 = INVALID_PATH, state;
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

/// Where the point of the map's ways with this number lies
fn placeOfWaypoint(w: &W, id: u32) -> Option<Coord3D> {
    let waypoints = &w.the::<TerrainLogic>().m_waypoints;
    waypoints.getWaypointByID(id as i32).map(|at| waypoints.0[at].m_location)
}

impl RailedTransportAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        ai: Some(&AIInterface { aiDoCommand: Self::aiDoCommand, ..AIUpdateInterface::AI }),
        ..ModuleClass::of::<Self>()
    };

    /// find all the possible waypoint paths we can use
    fn loadWaypointData(w: &mut W, this: Mine<RailedTransportAIUpdate>) {
        let prefix = text::shown(&data::<RailedTransportAIUpdateModuleData>(w, this.idx()).m_pathPrefixName);
        for i in 0..MAX_WAYPOINT_PATHS {
            let waypoints = &w.the::<TerrainLogic>().m_waypoints;
            let point = |end: &str| waypoints.getWaypointByName(format!("{prefix}{end}{:02}", i + 1).as_bytes()).map(|at| waypoints.0[at].m_id as u32);
            // if we have a start and an end, we have a valid path. A number that the map leaves out leaves a hole here, and as many paths at the end are never used.
            if let (Some(startWaypointID), Some(endWaypointID)) = (point("Start"), point("End")) {
                w[this].m_path_RailedTransportAIUpdate[i] = RailedTransportAIUpdate_WaypointPathInfo { startWaypointID, endWaypointID };
                w[this].m_numPaths += 1
            }
        }
        w[this].m_waypointDataLoaded = true
    }
    /// select the path with the closest ending waypoint to our location
    fn pickAndMoveToInitialLocation(w: &mut W, this: Mine<RailedTransportAIUpdate>) {
        let ourPos = *w[w.me()].getPosition();
        let mut closest: Option<(i32, u32, Real)> = None;
        for i in 0..w[this].m_numPaths {
            let id = w[this].m_path_RailedTransportAIUpdate[i as usize].endWaypointID;
            let Some(place) = placeOfWaypoint(w, id) else { continue };
            let dist = (place - ourPos).length();
            if closest.is_none_or(|(_, _, best)| dist < best) {
                closest = Some((i, id, dist))
            }
        }
        // follow the waypoint path to its destination end point, and this is now our current path
        if let Some((path, end, _)) = closest {
            Self::follow(w, this, end);
            w[this].m_currentPath = path
        }
        // we are now "in transit"
        Self::setInTransit(w, this, true)
    }
    fn follow(w: &mut W, this: Mine<RailedTransportAIUpdate>, waypoint: u32) {
        let order = AICommandParms::new(AICommandType::AICMD_FOLLOW_WAYPOINT_PATH, CommandSourceType::CMD_FROM_AI);
        AIInterface::aiDoCommand(w, this.up(), &AICommandParms { m_waypoint: WaypointID(waypoint as i32), ..order })
    }

    fn update(w: &mut W, this: Mine<RailedTransportAIUpdate>) -> SleepTime {
        // load the waypoint data if not loaded
        if !w[this].m_waypointDataLoaded {
            Self::loadWaypointData(w, this)
        }
        AIUpdateInterface::update(w, this.up());
        // railed transports move ultra accurate like
        AIUpdateInterface::withCurLocomotor(w, this.up(), |loco, _| loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, true));
        // if we have no current path selected pick one and move to the end waypoint of that path.  this will set us up in an initial position at the end of the closest path so that stuff can be loaded into us
        if w[this].m_currentPath == INVALID_PATH && w[this].m_numPaths > 0 {
            Self::pickAndMoveToInitialLocation(w, this)
        }
        // if we're in transit, see if we're close enough to the destination waypoint to be considered as "there" and open up the dock
        if w[this].m_inTransit {
            // Without a current path the C++ reads m_path[-1].endWaypointID. m_inTransit lies there, so it asks for waypoint 1.
            let path = usize::try_from(w[this].m_currentPath).ok();
            let id = path.map_or(1, |path| w[this].m_path_RailedTransportAIUpdate[path].endWaypointID);
            // Electronic Arts' code ends the game here without a waypoint. This is the reference's repair.
            let ourPos = *w[w.me()].getPosition();
            let isFar = placeOfWaypoint(w, id).is_some_and(|place| (place - ourPos).length() > THERE);
            if !isFar || AIInterface::isIdle(w, this.up().idx()) {
                Self::setInTransit(w, this, false)
            }
        }
        UPDATE_SLEEP_NONE
    }
    fn aiDoCommand(w: &mut W, this: Mine<AIUpdateInterface>, parms: &AICommandParms) {
        // if not allowed to respond to any command get out of here
        if !AIInterface::isAllowedToRespondToAiCommands(w, this.idx(), parms) {
            return;
        }
        let train = this.cast::<Self>();
        match parms.m_cmd {
            AICommandType::AICMD_EXECUTE_RAILED_TRANSPORT => Self::privateExecuteRailedTransport(w, train),
            AICommandType::AICMD_EVACUATE => Self::privateEvacuate(w, train),
            // we ignore all commands from the player except the one to start a transit and to unload
            _ if parms.m_cmdSource == CommandSourceType::CMD_FROM_PLAYER => {}
            _ => AIUpdateInterface::aiDoCommand(w, this, parms),
        }
    }
    /// The dock is open while it stands.
    fn setInTransit(w: &mut W, this: Mine<RailedTransportAIUpdate>, inTransit: bool) {
        w[this].m_inTransit = inTransit;
        if let Some(dock) = RailedTransportDockUpdate::of(w, w.me().idx()) {
            let dock = w.mine(dock);
            w[dock].m_dockOpen = !inTransit
        }
    }
    fn privateExecuteRailedTransport(w: &mut W, this: Mine<RailedTransportAIUpdate>) {
        // if we're in the process of loading or unloading anything we can't do a transport sequence
        if RailedTransportDockUpdate::of(w, w.me().idx()).is_none_or(|dock| w[dock].isLoadingOrUnloading()) {
            return;
        }
        // pick the next path
        let next = w[this].m_currentPath + 1;
        w[this].m_currentPath = if next >= w[this].m_numPaths { 0 } else { next };
        // find the start waypoint for our current path, and follow this waypoint path
        let start = w[this].m_path_RailedTransportAIUpdate[w[this].m_currentPath as usize].startWaypointID;
        Self::follow(w, this, start);
        // we are now in transit
        Self::setInTransit(w, this, true)
    }
    /// can't unload when in transit, and not when we're loading or unloading anything
    fn privateEvacuate(w: &mut W, this: Mine<RailedTransportAIUpdate>) {
        let me = w.me().idx();
        if let Some(dock) = RailedTransportDockUpdate::of(w, me).filter(|dock| !w[this].m_inTransit && !w[*dock].isLoadingOrUnloading()) {
            // start the manual undocking process
            w.then(rank::CONTAIN, me, move |w| RailedTransportDockUpdate::unloadAll(w, dock))
        }
    }
}
