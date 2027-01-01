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
use xfer::{Saved, Xfer, XferMode, xferVersion};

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
impl StateMachine {
    /// StateMachine::xfer. What the state it is in remembers, `state` writes: only its owner knows where that lies.
    pub fn xferWith(&mut self, xfer: &mut dyn Xfer, state: impl FnOnce(u32, &mut dyn Xfer) -> xfer::Result<()>) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.m_sleepTill.xfer(xfer)?;
        self.m_defaultStateID.xfer(xfer)?;
        // too late to find out why there is none, but the C++ would crash
        let defaultState = self.m_defaultStateID;
        let orDefault = |state: u32| if state == INVALID_STATE_ID { defaultState } else { state };
        // We are going to jump into the current state. We don't call onEnter or onExit, because the state was already active when we saved.
        let mut currentState = if xfer.mendsTheGame() { self.m_currentState } else { orDefault(self.m_currentState) };
        currentState.xfer(xfer)?;
        currentState = orDefault(currentState);
        if xfer.getXferMode() == XferMode::XFER_LOAD || xfer.mendsTheGame() && !xfer.onlyLooks() {
            self.m_currentState = currentState
        }
        let mut snapshotAllStates = false;
        snapshotAllStates.xfer(xfer)?;
        if snapshotAllStates {
            return Err(xfer::Error("a file with all states of a machine"));
        }
        state(currentState, xfer)?;
        self.m_goalObjectID.xfer(xfer)?;
        self.m_goalPosition.xfer(xfer)?;
        self.m_locked.xfer(xfer)?;
        self.m_defaultStateInited.xfer(xfer)
    }
}
