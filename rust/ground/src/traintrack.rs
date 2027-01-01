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

//! Translated to Rust and changed: of RailroadGuideAIUpdate.cpp the track of a train: waypoints of the map, one linked to the next, and how far each is from the first.

use crate::{TerrainLogic, Waypoints};
use math::basetype::Coord3D;
use object::Real;
use std::sync::Arc;

#[derive(Clone, Debug)]
pub struct TrackPoint {
    pub m_position: Coord3D,
    pub m_distanceFromFirst: Real,
    /// The number of a waypoint: of its own for the first one, and of the one before it for all others, as in the original
    pub m_handle: i32,
    /// A train below ground, or on a bridge, does not go by the height of the ground there.
    pub m_isTunnelOrBridge: bool,
    /// Here it stops, lets its people out, or turns around.
    pub m_isStation: bool,
    pub m_isDisembark: bool,
    pub m_isPingPong: bool,
}
/// It hangs on nothing but the map, so all carriages of a train have the same one.
#[derive(Debug)]
pub struct TrainTrack {
    pub m_isLooping: bool,
    pub m_length: Real,
    pub m_pointList: Vec<TrackPoint>,
}
impl TrainTrack {
    /// loadTrackData, from the waypoint at which it begins. What a point is for the map's author has written at the end of its name.
    fn from(all: &Waypoints, anchor: usize) -> TrainTrack {
        let named = |way: usize, what: &str| all.0[way].m_name.ends_with(what.as_bytes());
        let mut it = TrainTrack { m_isLooping: false, m_length: 0.0, m_pointList: Vec::new() };
        it.m_pointList.push(TrackPoint {
            m_position: all.0[anchor].m_location,
            m_distanceFromFirst: 0.0,
            m_handle: all.0[anchor].m_id,
            m_isTunnelOrBridge: named(anchor, "Tunnel"),
            m_isStation: named(anchor, "Station"),
            m_isDisembark: named(anchor, "Disembark"),
            m_isPingPong: false,
        });
        let mut scanner = anchor;
        while let Some(next) = all.0[scanner].getLink(0) {
            let (from, to) = (&all.0[scanner].m_location, &all.0[next].m_location);
            it.m_length += Coord3D { x: from.x - to.x, y: from.y - to.y, z: from.z - to.z }.length();
            it.m_pointList.push(TrackPoint {
                m_position: *to,
                m_distanceFromFirst: it.m_length,
                // The C++ takes the handle and the last two from the waypoint before.
                m_handle: all.0[scanner].m_id,
                m_isTunnelOrBridge: named(next, "Tunnel"),
                m_isStation: named(next, "Station"),
                m_isDisembark: named(scanner, "Disembark"),
                m_isPingPong: named(scanner, "PingPong"),
            });
            scanner = next;
            if scanner == anchor {
                it.m_isLooping = true;
                break;
            }
            // Repaired: a track that runs into a loop behind its beginning would never end.
            if it.m_pointList.len() > all.0.len() + 1 {
                break;
            }
        }
        it
    }
}
impl TerrainLogic {
    /// The track that begins at the waypoint with this number
    pub fn trackFrom(&self, waypointID: i32) -> Option<Arc<TrainTrack>> {
        let mut tracks = self.tracks.lock().unwrap_or_else(|broken| broken.into_inner());
        if let Some((_, track)) = tracks.iter().find(|(id, _)| *id == waypointID) {
            return Some(track.clone());
        }
        let track = Arc::new(TrainTrack::from(&self.m_waypoints, self.m_waypoints.getWaypointByID(waypointID)?));
        tracks.push((waypointID, track.clone()));
        Some(track)
    }
}
