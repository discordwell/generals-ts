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

//! Translated to Rust and changed: of RailroadGuideAIUpdate.cpp and RailroadGuideAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct RailroadBehavior_PullInfo, version 1 {
        /// 1 = forward, -1 = backward
        m_direction: Real, save;
        speed: Real, save;
        trackDistance: Real, save;
        towHitchPosition: Coord3D, save;
        m_mostRecentSpecialPointHandle: i32, save;
        previousWaypoint: u32, save;
        currentWaypoint: u32, save;
    }
}

fields! {
    /// It has all of a PhysicsBehavior and is not one for the table of classes: nobody finds it as its object's m_physics, in the C++ neither.
    #[derive(Clone)]
    pub struct RailroadBehavior : PhysicsBehavior, state {
        m_nextStationTask: RailroadBehavior_StationTask, state;
        /// the ID of the object I am directly pulling
        m_trailerID: ObjectID, state;
        m_currentPointHandle: i32, state;
        m_waitAtStationTimer: i32, state;
        /// true once we have made all the cars in the train
        m_carriagesCreated: bool, state;
        /// has somebody ever hitched me? Remains true, even after puller dies.
        m_hasEverBeenHitched: bool, state;
        /// I have not entered the real track yet, so leave me alone
        m_waitingInWings: bool, state;
        /// I have reached the end of a non looping track
        m_endOfLine: bool, state;
        m_isLocomotive: bool, state;
        /// Am the carriage in front, i.e. do I provide the movement and scheduling AI for m_trailerID, and therefore for his and his and his...
        m_isLeadCarraige: bool, state;
        /// updates since I was pulled last
        m_wantsToBeLeadCarraige: i32, state;
        /// If I wait at a station, I should also evacuate everybody when I get there
        m_disembark: bool, state;
        /// Am I in a tunnel, so I will not snap to ground height, until the next waypoint
        m_inTunnel: bool, state;
        m_conductorState: RailroadBehavior_ConductorState, state;
        m_anchorWaypointID: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        /// This will prevent a loco from departing a station
        m_held: bool, state;
        conductorPullInfo: RailroadBehavior_PullInfo, state;
        m_pullInfo: RailroadBehavior_PullInfo, state;
        /// The waypoints that it follows, worked out again after loading. Its carriages share it.
        m_track: Vec<Coord3D>, state;
        /// have I TRIED to load track data, yet? I only try once!
        m_trackDataLoaded: bool, state;
    }
}
impl Snapshot for RailroadBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 3)?;
        if version >= 2 {
            self.base.xfer(xfer)?;
            self.m_nextStationTask.xfer(xfer)?;
            self.m_trailerID.xfer(xfer)?;
            self.m_currentPointHandle.xfer(xfer)?;
            self.m_waitAtStationTimer.xfer(xfer)?;
            self.m_carriagesCreated.xfer(xfer)?;
            self.m_hasEverBeenHitched.xfer(xfer)?;
            self.m_waitingInWings.xfer(xfer)?;
            self.m_endOfLine.xfer(xfer)?;
            self.m_isLocomotive.xfer(xfer)?;
            self.m_isLeadCarraige.xfer(xfer)?;
            self.m_wantsToBeLeadCarraige.xfer(xfer)?;
            self.m_disembark.xfer(xfer)?;
            self.m_inTunnel.xfer(xfer)?;
            self.m_conductorState.xfer(xfer)?;
            self.m_anchorWaypointID.xfer(xfer)?;
            self.m_pullInfo.xfer(xfer)?;
            self.conductorPullInfo.xfer(xfer)?;
        }
        if version >= 3 { self.m_held.xfer(xfer) } else { Ok(()) }
    }
}
class!(RailroadBehavior = classes::RAILROAD_BEHAVIOR, shared, is UpdateModule BehaviorModule);

/// Stands for no point of the track.
const NO_POINT: u32 = 0xfacade;

impl RailroadBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let (physics, data) = (data(w, this), data::<RailroadBehaviorModuleData>(w, this));
            let me = &mut w[own::<Self>(this)];
            me.base.construct(physics);
            let begin = RailroadBehavior_PullInfo {
                m_direction: 1.0,
                m_mostRecentSpecialPointHandle: NO_POINT as i32,
                previousWaypoint: NO_POINT,
                currentWaypoint: NO_POINT,
                ..Default::default()
            };
            (me.conductorPullInfo, me.m_pullInfo, me.m_currentPointHandle) = (begin.clone(), begin, NO_POINT as i32);
            (me.m_waitingInWings, me.m_isLocomotive, me.m_isLeadCarraige) = (true, data.m_isLocomotive, data.m_isLocomotive);
            me.m_conductorState = if data.m_isLocomotive { RailroadBehavior_ConductorState::ACCELERATE } else { RailroadBehavior_ConductorState::COAST }
        }),
        update: Some(|_, _| later("RailroadBehavior.update")),
        onCollide: Some(|_, _, _, _, _| notYet("RailroadBehavior.onCollide")),
        loadPostProcess: Some(|w, this| w[own::<Self>(this)].m_trackDataLoaded = false),
        ..ModuleClass::of::<Self>()
    };
}
