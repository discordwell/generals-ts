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

//! Translated to Rust and changed: of AI.h an order as it is kept until there is time for it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use text::AsciiString;
use xfer::{Saved, Snapshot, Xfer};

fields! {
    #[derive(Clone)]
    pub struct AICommandParmsStorage, state {
        m_cmd: AICommandType, state;
        m_cmdSource: CommandSourceType, state;
        m_pos: Coord3D, state;
        m_obj: ObjectID, state;
        m_otherObj: ObjectID, state;
        m_teamName: AsciiString, state;
        m_coords: Vec<Coord3D>, state;
        m_waypoint: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_polygon: PolygonTriggerRef, state;
        m_intValue: i32, state;
        m_damage: DamageInfo, state;
        m_commandButton: CommandButtonRef, state;
        /// The nodes of a way that somebody else has found for it
        m_path: Option<Box<Path>>, state;
    }
}
impl AICommandParmsStorage {
    /// An order that waits: whom it speaks of is kept by his number, since he may be gone by then.
    pub fn store(w: &W, parms: &AICommandParms) -> AICommandParmsStorage {
        let id = |it: Option<Obj>| it.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        AICommandParmsStorage {
            m_cmd: parms.m_cmd,
            m_cmdSource: parms.m_cmdSource,
            m_pos: parms.m_pos,
            m_obj: id(parms.m_obj),
            m_otherObj: id(parms.m_otherObj),
            m_teamName: AsciiString::default(), // Nobody who waits is ordered to attack a team.
            m_coords: parms.m_coords.clone(),
            m_waypoint: parms.m_waypoint,
            m_polygon: parms.m_polygon,
            // How many have asked each other to make way is no part of the order: whoever carries it out later is the first again.
            m_intValue: if parms.m_cmd == AICommandType::AICMD_MOVE_AWAY_FROM_UNIT { 0 } else { parms.m_intValue },
            m_damage: parms.m_damage,
            m_commandButton: parms.m_commandButton,
            m_path: None,
        }
    }
    pub fn reconstitute(&self, w: &W) -> AICommandParms {
        AICommandParms {
            m_cmd: self.m_cmd,
            m_cmdSource: self.m_cmdSource,
            m_pos: self.m_pos,
            m_obj: w.findObjectByID(self.m_obj),
            m_otherObj: w.findObjectByID(self.m_otherObj),
            m_team: None,
            m_coords: self.m_coords.clone(),
            m_waypoint: self.m_waypoint,
            m_polygon: self.m_polygon,
            m_intValue: self.m_intValue,
            m_damage: self.m_damage,
            m_commandButton: self.m_commandButton,
        }
    }
}
impl Saved for AICommandParmsStorage {
    /// doXfer: without a version. A fault of the C++: m_cmd stands there twice, and m_cmdSource is neither saved nor loaded.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        self.m_cmd.xfer(xfer)?;
        self.m_cmd.xfer(xfer)?;
        self.m_pos.xfer(xfer)?;
        self.m_obj.xfer(xfer)?;
        self.m_otherObj.xfer(xfer)?;
        self.m_teamName.xfer(xfer)?;
        xfer::counted::<i32, _>(&mut self.m_coords, xfer)?;
        self.m_waypoint.xfer(xfer)?;
        self.m_polygon.xfer(xfer)?;
        self.m_intValue.xfer(xfer)?;
        Snapshot::xfer(&mut self.m_damage, xfer)?;
        self.m_commandButton.xfer(xfer)?;
        xfer::present(&mut self.m_path, xfer)
    }
}
