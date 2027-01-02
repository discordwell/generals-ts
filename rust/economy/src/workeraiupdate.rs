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

//! Translated to Rust and changed: WorkerAIUpdate.cpp: a worker is a dozer, or he carries supplies. What he does as either stands in dozer.rs and supplytruck.rs.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use enums::*;
use fields::fields;
use object::INVALID_STATE_ID;
use object::*;
use world::{Idx, Mine, W};
use xfer::{Saved, Snapshot, Xfer, xferVersion, xferVersionOf};

fields! {
    /// Whether it is a dozer or a supply truck now
    #[derive(Clone)]
    pub struct WorkerStateMachine : StateMachine, state {}
}
impl Snapshot for WorkerStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xferWith(xfer, |_, _| Ok(()))
    }
}
fields! {
    #[derive(Clone)]
    pub struct WorkerAIUpdate : AIUpdateInterface, state {
        /// As a dozer
        m_work: DozerWork, state;
        m_supplyTruckStateMachine: SupplyTruckStateMachine, state;
        /// Instead of searching, try this one first. The C++'s constructor does not set it.
        m_preferredDock: ObjectID = ObjectID::INVALID_ID, state;
        m_numberBoxes: i32, state;
        /// To prevent a function from doing a setState, forceWanting will latch into here until serviced.
        m_forcePending: bool, state;
        /// Which of the two he is now
        m_workerMachine: WorkerStateMachine, state;
        /// A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help.
        m_forcedBusyPending: bool, state;
    }
}
impl Snapshot for WorkerAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersionOf(xfer, self.m_work.version(), 2)?;
        self.base.xfer(xfer)?;
        self.m_work.xfer(xfer)?;
        Snapshot::xfer(&mut self.m_supplyTruckStateMachine, xfer)?;
        self.m_preferredDock.xfer(xfer)?;
        self.m_numberBoxes.xfer(xfer)?;
        self.m_forcePending.xfer(xfer)?;
        Snapshot::xfer(&mut self.m_workerMachine, xfer)?;
        self.m_work.xferBrokenOff(version, xfer)
    }
}
class!(WorkerAIUpdate = classes::WORKER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

// WorkerStates
const AS_DOZER: u32 = 0;
const AS_SUPPLY_TRUCK: u32 = 1;
static WORKER: Machine<WorkerAIUpdate> = Machine {
    machine: |this| &this.m_workerMachine.base,
    machine_mut: |this| &mut this.m_workerMachine.base,
    states: &[
        State { conditions: &[(supplyTruckSubMachineWantsToEnter, AS_SUPPLY_TRUCK)], ..State::waits(AS_DOZER, INVALID_STATE_ID, INVALID_STATE_ID) },
        State { conditions: &[(supplyTruckSubMachineReadyToLeave, AS_DOZER)], ..State::waits(AS_SUPPLY_TRUCK, INVALID_STATE_ID, INVALID_STATE_ID) },
    ],
};
/// If I detect a Supply force message, or if I have been put straight in dock, then the worker master part of me wants to switch to the Supply sub-brain
fn supplyTruckSubMachineWantsToEnter(w: &W, this: Mine<WorkerAIUpdate>) -> bool {
    w[this].m_forcePending || w[this].isInState(AIStateType::AI_DOCK)
}
/// It isn't ready to leave if it is on its way in.  The first clause allow a latch for a moment so there is no transition out on the way in.  Active and Busy means it isn't doing anything Supply related.
fn supplyTruckSubMachineReadyToLeave(w: &W, this: Mine<WorkerAIUpdate>) -> bool {
    !supplyTruckSubMachineWantsToEnter(w, this) && w[this].m_supplyTruckStateMachine.m_currentState == ST_BUSY as u32
}

impl Dozer for WorkerAIUpdate {
    const PRIMARY: Machine<Self> = Machine {
        machine: |this| &this.m_work.m_dozerMachine.base,
        machine_mut: |this| &mut this.m_work.m_dozerMachine.base,
        states: &primaryStates::<Self>(),
    };
    const ACTION: Machine<Self> = Machine {
        machine: |this| &this.m_work.m_dozerMachine.m_actionMachine,
        machine_mut: |this| &mut this.m_work.m_dozerMachine.m_actionMachine,
        states: &actionStates::<Self>(),
    };
    type Numbers = WorkerAIUpdateModuleData;
    fn work(&self) -> &DozerWork {
        &self.m_work
    }
    fn work_mut(&mut self) -> &mut DozerWork {
        &mut self.m_work
    }
    fn numbers(data: &WorkerAIUpdateModuleData) -> DozerNumbers {
        DozerNumbers { repairPerSecond: data.m_repairHealthPercentPerSecond, boredTime: data.m_boredTime, boredRange: data.m_boredRange }
    }
    /// We've been given a Dozer specific order that the Supply Truck machine doesn't recognize as BUSY (because this command also recognizes its own busy and is likewise waiting). Explicitly slap it upside the head.
    fn exitingSupplyTruckState(w: &mut W, this: Mine<Self>) {
        if w[this].m_workerMachine.m_currentState == AS_SUPPLY_TRUCK {
            AIUpdateInterface::aiIdle(w, this.up(), CommandSourceType::CMD_FROM_AI);
            WORKER.setState(w, this, AS_DOZER);
        }
    }
    /// If we are dozing, we don't want any supply truck stuff going on. jba.
    fn forgetDock(&mut self) {
        self.m_preferredDock = ObjectID::INVALID_ID
    }
    const STANDS_FAST: bool = false;
    const STEPS_AWAY: bool = false;
    const ALWAYS_CLEARS_MINES: bool = false;
    const COMPUTERS_LOOK_FARTHER: bool = false;
    const COMPUTERS_NEED_ROOM: bool = true;
    fn stopMoving(w: &mut W, this: Mine<Self>) {
        let here = *w[w.me()].getPosition();
        AIUpdateInterface::aiMoveToPosition(w, this.up(), &here, CommandSourceType::CMD_FROM_AI)
    }
}
impl Truck for WorkerAIUpdate {
    const MACHINE: Machine<Self> = Machine {
        machine: |this| &this.m_supplyTruckStateMachine.base,
        machine_mut: |this| &mut this.m_supplyTruckStateMachine.base,
        states: &truckStates::<Self>(),
    };
    type Data = WorkerAIUpdateModuleData;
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
    fn delays(data: &WorkerAIUpdateModuleData) -> Delays {
        Delays { maxBoxes: data.m_maxBoxesData, center: data.m_centerDelay, warehouse: data.m_warehouseDelay, scan: data.m_warehouseScanDistance }
    }
    /// This is to get idle workers to always show up on the "idle worker button": he goes back to Dozer idle mode.
    fn enterIdle(w: &mut W, this: Mine<Self>) {
        Self::exitingSupplyTruckState(w, this)
    }
}
impl WorkerAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let mut w = w.be(buildingOf(w, this));
            let this = w.mine(own::<Self>(this));
            WORKER.initDefaultState(&mut w, this);
            Self::PRIMARY.initDefaultState(&mut w, this);
            // As with a truck: nobody says yet that he is idle, and so he is busy, and still has it when he comes out of the door that he shall gather.
            let machine = &mut w[this].m_supplyTruckStateMachine.base;
            (machine.m_defaultStateID, machine.m_defaultStateInited, machine.m_currentState) = (ST_BUSY as u32, true, ST_BUSY as u32)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ai: Some(&AIInterface { aiDoCommand: Self::aiDoCommand, ..AIUpdateInterface::AI }),
        truck: Some(&SupplyTruckInterface { getUpgradedSupplyBoost: Self::getUpgradedSupplyBoost, ..truckInterface::<Self>() }),
        onDisabledEdge: Some(|w, this, becomingDisabled| dropWork(w, own::<Self>(this), becomingDisabled)),
        onDelete: Some(|w, this| forgetWork(w, own::<Self>(this))),
        ..ModuleClass::of::<Self>()
    };
    pub fn of(w: &W, object: Obj) -> Option<Idx<WorkerAIUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }

    fn update(w: &mut W, this: Mine<WorkerAIUpdate>) -> SleepTime {
        AIUpdateInterface::update(w, this.up());
        if w[w.me()].isEffectivelyDead() {
            return UPDATE_SLEEP_NONE;
        }
        // run our own state machine, and the appropriate sub machine
        WORKER.updateStateMachine(w, this);
        if w[this].m_workerMachine.m_currentState == AS_DOZER {
            updateWork(w, this)
        } else {
            if goesOnInFrames(w) {
                Self::MACHINE.updateStateMachine(w, this);
            }
            // If we are harvesting, we can be diverted to clear mines.  jba.
            clearMinesPerhaps(w, true)
        }
        UPDATE_SLEEP_NONE
    }
    fn aiDoCommand(w: &mut W, this: Mine<AIUpdateInterface>, parms: &AICommandParms) {
        let this = w.mine(this.idx().cast::<Self>());
        // For what a truck remembers of an order, and then as a dozer
        remember(w, this, parms);
        dozerDoCommand(w, this, parms);
        // if clearing mines, we drop any boxes we were carrying
        if w[this].m_numberBoxes > 0 && Object::isClearingMines(w, w.me().idx()) {
            let me = w.me();
            w[this].m_numberBoxes = 0;
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_CARRYING, false)
        }
    }
    /// The original finds the upgrade by its name, the shoes of a worker.
    fn getUpgradedSupplyBoost(w: &W, this: Idx<AIUpdateInterface>) -> i32 {
        let player = w.owner::<_, Object>(this).and_then(|owner| Object::getControllingPlayer(w, owner));
        let shoes = rules(w).TheUpgradeCenter.iter().find(|(_, it)| it.m_name[..] == *b"Upgrade_GLAWorkerShoes");
        let has = player.zip(shoes).is_some_and(|(player, (_, shoes))| w[player].hasUpgradeComplete(shoes.m_upgradeMask));
        if has { data::<WorkerAIUpdateModuleData>(w, this).m_upgradedSupplyBoost } else { 0 }
    }
}
