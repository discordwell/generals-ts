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

//! Translated to Rust and changed: of SupplyTruckAIUpdate.cpp and SupplyTruckAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use xfer::{Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct SupplyTruckStateMachine : StateMachine, state {}
}
impl Snapshot for SupplyTruckStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        // None of its states remembers anything. Some say their version.
        self.base.xferWith(xfer, |state, xfer| match state as i32 {
            ST_BUSY | ST_IDLE => Ok(()),
            _ => xferVersion(xfer, 1).map(drop),
        })
    }
}
fields! {
    #[derive(Clone)]
    pub struct SupplyTruckAIUpdate : AIUpdateInterface, version 1 {
        m_supplyTruckStateMachine: SupplyTruckStateMachine, save(snapshot);
        /// Instead of searching, try this one first
        m_preferredDock: ObjectID = ObjectID::INVALID_ID, save;
        m_numberBoxes: i32, save;
        /// To prevent a function from doing a setState, forceWanting will latch into here until serviced.
        m_forcePending: bool, save;
        /// A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help.
        m_forcedBusyPending: bool, state;
    }
}
class!(SupplyTruckAIUpdate = classes::SUPPLY_TRUCK_AI_UPDATE, shared, open, is AIUpdateInterface UpdateModule BehaviorModule);

impl SupplyTruckAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            w[own::<Self>(this)].m_supplyTruckStateMachine.m_defaultStateID = ST_BUSY as u32;
            notYet("StateMachine.initDefaultState")
        }),
        update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "SupplyTruckAIUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
