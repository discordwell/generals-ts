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

//! Translated to Rust and changed: of AssaultTransportAIUpdate.cpp and AssaultTransportAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

pub const MAX_TRANSPORT_SLOTS: usize = 10;

fields! {
    #[derive(Clone)]
    pub struct AssaultTransportAIUpdate : AIUpdateInterface, state {
        m_currentMembers: i32, state;
        m_attackMoveGoalPos: Coord3D, state;
        m_designatedTarget: ObjectID = ObjectID::INVALID_ID, state;
        m_framesRemaining: u32, state;
        m_isAttackMove: bool, state;
        m_isAttackObject: bool, state;
        m_memberIDs: [ObjectID; MAX_TRANSPORT_SLOTS], state;
        m_memberHealing: [bool; MAX_TRANSPORT_SLOTS], state;
        m_newMember: [bool; MAX_TRANSPORT_SLOTS], state;
        m_state: AssaultStateTypes = AssaultStateTypes::IDLE, state;
        m_newOccupantsAreNewMembers: bool, state;
    }
}
impl Snapshot for AssaultTransportAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_currentMembers.xfer(xfer)?;
        for i in 0..self.m_currentMembers as usize {
            self.m_memberIDs.get_mut(i).ok_or(xfer::Error("SC_INVALID_DATA"))?.xfer(xfer)?;
            self.m_memberHealing[i].xfer(xfer)?
        }
        self.m_attackMoveGoalPos.xfer(xfer)?;
        self.m_designatedTarget.xfer(xfer)?;
        self.m_state.xfer(xfer)?;
        self.m_framesRemaining.xfer(xfer)?;
        self.m_isAttackMove.xfer(xfer)?;
        self.m_isAttackObject.xfer(xfer)
    }
}
class!(AssaultTransportAIUpdate = classes::ASSAULT_TRANSPORT_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl AssaultTransportAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("AssaultTransportAIUpdate.AssaultTransportAIUpdate")),
        update: Some(|_, _| later("AssaultTransportAIUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
