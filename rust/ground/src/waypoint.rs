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

//! Translated to Rust and changed: of TerrainLogic.cpp the class Waypoint.

use fields::fields;
use math::basetype::Coord3D;
use std::collections::BTreeMap;
use text::{AsciiString, equalNoCase};

const MAX_LINKS: usize = enums::Waypoint_MAX_LINKS as usize;
fields! {
    #[derive(Clone)]
    pub struct Waypoint, state {
        m_id: i32, state;
        m_name: AsciiString, state;
        m_location: Coord3D, state;
        /// Where one can go from here: places in the list of all
        m_links: Vec<u32>, state;
        m_pathLabels: [AsciiString; 3], state;
        m_biDirectional: bool, state;
    }
}
impl Waypoint {
    pub fn getLink(&self, at: usize) -> Option<usize> {
        self.m_links.get(at).map(|link| *link as usize)
    }
    /// Is it on the way with this name?
    pub fn isOnPath(&self, label: &[u8]) -> bool {
        self.m_pathLabels.iter().any(|it| equalNoCase(it, label))
    }
}

/// All of a map, in the order of the original's list: the last one of the file is the first.
#[derive(Clone, Default)]
pub struct Waypoints(pub Vec<Waypoint>);
impl Waypoints {
    pub fn getWaypointByName(&self, name: &[u8]) -> Option<usize> {
        self.0.iter().position(|way| *way.m_name == *name)
    }
    pub fn getWaypointByID(&self, id: i32) -> Option<usize> {
        self.0.iter().position(|way| way.m_id == id)
    }
    /// Return the closest waypoint on the labeled path.
    pub fn getClosestWaypointOnPath(&self, pos: &Coord3D, label: &[u8]) -> Option<usize> {
        let mut closest = None;
        for (i, way) in self.0.iter().enumerate().filter(|(_, way)| !label.is_empty() && way.isOnPath(label)) {
            let (dx, dy) = (way.m_location.x - pos.x, way.m_location.y - pos.y);
            let distSqr = dx * dx + dy * dy;
            if closest.is_none_or(|(best, _)| distSqr < best) {
                closest = Some((distSqr, i))
            }
        }
        closest.map(|(_, i)| i)
    }
    /// Add directed links between waypoints.
    pub fn addWaypointLinks(&mut self, links: &[(i32, i32)]) {
        // Of several with one number the original takes the last one in its list.
        let places: BTreeMap<i32, usize> = self.0.iter().enumerate().map(|(at, way)| (way.m_id, at)).collect();
        for (id1, id2) in links {
            let Some((&one, &two)) = places.get(id1).zip(places.get(id2)).filter(|(one, two)| one != two) else { continue };
            if self.link(one, two) && self.0[one].m_biDirectional {
                self.link(two, one);
            }
        }
    }
    /// False when it is there already
    fn link(&mut self, from: usize, to: usize) -> bool {
        let links = &mut self.0[from].m_links;
        let isNew = !links.contains(&(to as u32));
        if isNew && links.len() < MAX_LINKS {
            links.push(to as u32)
        }
        isNew
    }
}
