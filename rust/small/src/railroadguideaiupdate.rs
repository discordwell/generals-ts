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

fields! {
    #[derive(Clone)]
    pub struct RailroadBehavior_PullInfo, state {
        /// 1 = forward, -1 = backward
        m_direction: Real, state;
        speed: Real, state;
        trackDistance: Real, state;
        towHitchPosition: Coord3D, state;
        m_mostRecentSpecialPointHandle: i32, state;
        previousWaypoint: u32, state;
        currentWaypoint: u32, state;
    }
}

fields! {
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
        m_anchorWaypointID: WaypointID, state;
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
class!(RailroadBehavior = classes::RAILROAD_BEHAVIOR, shared, is PhysicsBehavior UpdateModule BehaviorModule);
// XFER 3

impl RailroadBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("RailroadBehavior.RailroadBehavior")),
        update: Some(|_, _| later("RailroadBehavior.update")),
        onCollide: Some(|_, _, _, _, _| notYet("RailroadBehavior.onCollide")),
        loadPostProcess: Some(|_, _| notYet("RailroadBehavior.loadPostProcess")),
        ..ModuleClass::unsaved::<Self>()
    };
}
