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

impl Truck for SupplyTruckAIUpdate {
    const MACHINE: Machine<Self> = Machine {
        machine: |truck| &truck.m_supplyTruckStateMachine.base,
        machine_mut: |truck| &mut truck.m_supplyTruckStateMachine.base,
        states: &truckStates::<Self>(),
    };
    type Data = SupplyTruckAIUpdateModuleData;
    fn load(&mut self) -> Load<'_> {
        Load {
            boxes: &mut self.m_numberBoxes,
            preferredDock: &mut self.m_preferredDock,
            wants: &mut self.m_forcePending,
            isToldToStop: &mut self.m_forcedBusyPending,
        }
    }
    fn boxes(this: &Self) -> i32 {
        this.m_numberBoxes
    }
    fn preferredDock(this: &Self) -> ObjectID {
        this.m_preferredDock
    }
    fn wants(this: &Self) -> bool {
        this.m_forcePending
    }
    fn isToldToStop(this: &Self) -> bool {
        this.m_forcedBusyPending
    }
    fn delays(data: &SupplyTruckAIUpdateModuleData) -> Delays {
        Delays { maxBoxes: data.m_maxBoxesData, center: data.m_centerDelay, warehouse: data.m_warehouseDelay, scan: data.m_warehouseScanDistance }
    }
}
impl SupplyTruckAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            // initDefaultState. Its object has no AI yet while it is made, so nobody says that it is idle, and it is busy: what it is told at the door it does when it has come out.
            let machine = &mut w[own::<Self>(this)].m_supplyTruckStateMachine.base;
            (machine.m_defaultStateID, machine.m_defaultStateInited, machine.m_currentState) = (ST_BUSY as u32, true, ST_BUSY as u32)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ai: Some(&AIInterface { aiDoCommand: Self::aiDoCommand, ..AIUpdateInterface::AI }),
        truck: Some(&truckInterface::<Self>()),
        ..ModuleClass::of::<Self>()
    };
    pub fn aiDoCommand(w: &mut W, this: Mine<AIUpdateInterface>, parms: &AICommandParms) {
        remember(w, w.mine(this.idx().cast::<Self>()), parms);
        AIUpdateInterface::aiDoCommand(w, this, parms)
    }
    pub fn update(w: &mut W, this: Mine<SupplyTruckAIUpdate>) -> SleepTime {
        // As in a dock: what it does next it decides 30 times a second.
        let sleeps = if goesOnInFrames(w) { Self::MACHINE.updateStateMachine(w, this) } else { Continue };
        let mine = if let Sleep(frames) = sleeps { frames } else { UPDATE_SLEEP_NONE };
        AIUpdateInterface::update(w, this.up()).min(mine)
    }
}

use crate::*;
use ai::AIUpdateInterfaceMembers;
use world::{Mine, W};
