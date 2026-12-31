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

//! Translated to Rust and changed: StateMachine.h: what a machine has. What runs it is in the crate `ai`.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use xfer::{Snapshot, Xfer};

pub const INVALID_STATE_ID: u32 = 999999;
fields! {
    /// A finite state machine: plain numbers in the row of whoever has it. What its states do and where they lead stands in a table that all machines of a class share.
    #[derive(Clone)]
    pub struct StateMachine, state {
        /// If nonzero, we are sleeping 'till this frame.
        m_sleepTill: u32, state;
        m_defaultStateID: u32 = INVALID_STATE_ID, state;
        m_currentState: u32 = INVALID_STATE_ID, state;
        m_goalObjectID: ObjectID, state;
        m_goalPosition: Coord3D, state;
        m_locked: bool, state;
        /// If initDefaultState has been called.
        m_defaultStateInited: bool, state;
    }
}
impl Snapshot for StateMachine {
    /// What the state it is in remembers comes with the states.
    fn xfer(&mut self, _: &mut dyn Xfer) -> xfer::Result<()> {
        Err(xfer::Error("StateMachine"))
    }
}
