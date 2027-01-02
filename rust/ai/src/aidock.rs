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

//! Translated to Rust and changed: AIDock.cpp, and AIDockState of AIStates.cpp: somebody drives to a dock, waits in the queue, goes in, does there what one does there, and comes out again.
//!
//! What he asks of the dock (a place in the queue, one more box) is a claim: in the original's order the answer is there at once, in the fast one in his next turn. Until then he stands. `m_answer` has it.

use crate::aistatemachine::{MoveTo, internalMoveTo, memory};
use crate::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use object::{EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_SUCCESS};
use world::{Idx, Mine, Now, W};

type This = Mine<AIStates>;
type Ai = Mine<AIUpdateInterface>;

const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

// AIDockState::m_answer
const NOT_ASKED: i32 = 0;
const ASKED: i32 = 1;
const YES: i32 = 2;
const NO: i32 = 3;
/// There is a place for him, but he cannot move.
const CANNOT: i32 = 4;

const fn drives(id: i32, onEnter: fn(&mut W, This) -> StateReturn, onExit: fn(&mut W, This, StateExitType), success: i32, failure: u32) -> State<AIStates> {
    State { id: id as u32, onEnter, update: drive, onExit, success: success as u32, failure, conditions: &[] }
}
/// AIDockMachine
static DOCK: Machine<AIStates> = Machine {
    machine: |states| &states.m_machine,
    machine_mut: |states| &mut states.m_machine,
    states: &[
        drives(AI_DOCK_APPROACH, |w, this| reserve(w, this, false), leaveQueue, AI_DOCK_WAIT_FOR_CLEARANCE, EXIT_MACHINE_WITH_FAILURE),
        State {
            id: AI_DOCK_WAIT_FOR_CLEARANCE as u32,
            onEnter: |w, this| {
                w[this].m_dock.m_enterFrame = w.getFrame();
                Continue
            },
            update: waitForClearance,
            onExit: |w, this, status| {
                // if we were interrupted, let the dock know we're not coming
                if status == StateExitType::EXIT_RESET || !isOpen(w, this) {
                    tellDock(w, this, DockInterface::cancelDock)
                }
            },
            success: AI_DOCK_MOVE_TO_ENTRY as u32,
            failure: EXIT_MACHINE_WITH_FAILURE,
            // if the dock says we can advance, then sidetrack to the scoot forward state
            conditions: &[(ableToAdvance, AI_DOCK_ADVANCE_POSITION as u32)],
        },
        drives(AI_DOCK_ADVANCE_POSITION, |w, this| reserve(w, this, true), leaveQueue, AI_DOCK_WAIT_FOR_CLEARANCE, EXIT_MACHINE_WITH_FAILURE),
        drives(
            AI_DOCK_MOVE_TO_ENTRY,
            moveToEntry,
            |w, this, status| arrive(w, this, status, DockInterface::onEnterReached),
            AI_DOCK_MOVE_TO_DOCK,
            AI_DOCK_MOVE_TO_EXIT as u32,
        ),
        State {
            // if the dock closes, he goes
            update: |w, this| if isOpen(w, this) { drive(w, this) } else { Failure },
            ..drives(
                AI_DOCK_MOVE_TO_DOCK,
                moveToDock,
                |w, this, status| {
                    arrive(w, this, status, DockInterface::onDockReached);
                    w[this].m_machine.m_locked = false
                },
                AI_DOCK_PROCESS_DOCK,
                AI_DOCK_MOVE_TO_EXIT as u32,
            )
        },
        State {
            id: AI_DOCK_PROCESS_DOCK as u32,
            onEnter: beginAction,
            update: act,
            onExit: |w, this, _| w[this].m_machine.m_locked = false,
            success: AI_DOCK_MOVE_TO_EXIT as u32,
            failure: AI_DOCK_MOVE_TO_EXIT as u32,
            conditions: &[],
        },
        drives(
            AI_DOCK_MOVE_TO_EXIT,
            moveToExit,
            |w, this, status| {
                // tell the dock we have exited
                tellDock(w, this, DockInterface::onExitReached);
                w[this].m_machine.m_locked = false;
                let ai = aiOf(w);
                internalMoveTo::onExit(w, ai, status, &CLASS)
            },
            AI_DOCK_MOVE_TO_RALLY,
            EXIT_MACHINE_WITH_FAILURE,
        ),
        State {
            id: AI_DOCK_MOVE_TO_RALLY as u32,
            onEnter: moveToRally,
            // This state is fine with the loss of the goal object after the move starts
            update: driveToRally,
            onExit: |w, _, status| {
                let ai = aiOf(w);
                internalMoveTo::onExit(w, ai, status, &CLASS)
            },
            success: EXIT_MACHINE_WITH_SUCCESS,
            failure: EXIT_MACHINE_WITH_FAILURE,
            conditions: &[],
        },
    ],
};

fn aiOf(w: &W) -> Ai {
    let ai = w[w.me()].m_ai.unwrap_or_else(|| unreachable!("only who has an AI docks"));
    w.mine(ai)
}
fn dockOf(w: &W, this: This) -> Option<(Obj, Idx<DockUpdate>)> {
    let goalObject = DOCK.getGoalObject(w, this)?;
    Some((goalObject, Object::getDockUpdateInterface(w, goalObject)?))
}
fn isOpen(w: &W, this: This) -> bool {
    dockOf(w, this).is_some_and(|(_, dock)| w[dock].m_dockOpen)
}
/// Something that he says to the dock, if it is there
fn tellDock(w: &mut W, this: This, what: fn(&mut Now, Idx<DockUpdate>, Obj)) {
    let me = w.me().idx();
    if let Some((goalObject, dock)) = dockOf(w, this) {
        w.then(rank::CLAIM, goalObject, move |w| what(w, dock, me))
    }
}
/// The dock, if there is one and it is open. A closed one hears that he is not coming.
fn openDock(w: &mut W, this: This) -> Option<(Obj, Idx<DockUpdate>)> {
    let (goalObject, dock) = dockOf(w, this)?;
    if !w[dock].m_dockOpen {
        tellDock(w, this, DockInterface::cancelDock);
        return None;
    }
    Some((goalObject, dock))
}
/// In the original each of the states that drive has a memory of its own, and it is new with the machine. Here they share one: whoever comes finds it empty.
fn begin(w: &mut W) {
    let ai = aiOf(w);
    *memory(w, ai) = AIInternalMoveToState::default()
}
fn start(w: &mut W, goal: Coord3D) -> StateReturn {
    let ai = aiOf(w);
    memory(w, ai).m_goalPosition = goal;
    internalMoveTo::onEnter(w, ai, &CLASS)
}
fn drive(w: &mut W, this: This) -> StateReturn {
    let said = hear(w, this, Failure);
    if said != Continue || w[this].m_dock.m_answer == ASKED {
        return said;
    }
    // if we have nothing to dock with, fail
    if DOCK.getGoalObject(w, this).is_none() {
        return Failure;
    }
    let ai = aiOf(w);
    internalMoveTo::update(w, ai, &CLASS)
}

/// AIDockApproachState and AIDockAdvancePositionState: get a good place to wait from the dock
fn reserve(w: &mut W, this: This, isNext: bool) -> StateReturn {
    let Some((goalObject, dock)) = openDock(w, this) else { return Failure };
    begin(w);
    let (me, index) = (w.me().idx(), w[this].m_dock.m_approachPosition);
    w[this].m_dock.m_answer = ASKED;
    let states = this.idx();
    w.then(rank::CLAIM, goalObject, move |w| {
        let place = if isNext { DockInterface::advanceApproachPosition(w, dock, me, index) } else { DockInterface::reserveApproachPosition(w, dock, me) };
        if let Some((_, index)) = place {
            w[states].m_dock.m_approachPosition = index;
            w[me].m_ai.into_iter().for_each(|ai| w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID)
        }
        setOff(w, me, states, place.map(|(pos, _)| pos))
    });
    hear(w, this, Failure)
}
/// The dock has answered, and if he has a place he asks for the way there at once. Were it in his next turn, who has just come out of a dock would no longer count as asking too quickly (`requestPath`), and not stand there for the second that he
/// stands in the original: workers brought a tenth more.
fn setOff(w: &mut Now, me: Obj, states: Idx<AIStates>, goal: Option<Coord3D>) {
    let mut w = w.be(me);
    let answer = goal.map_or(NO, |goal| if start(&mut w, goal) == Failure { CANNOT } else { YES });
    w[states].m_dock.m_answer = answer
}
/// What the dock has said: he drives there, or there is no place for him, which is `no`.
fn hear(w: &mut W, this: This, no: StateReturn) -> StateReturn {
    let answer = w[this].m_dock.m_answer;
    if answer != ASKED {
        w[this].m_dock.m_answer = NOT_ASKED
    }
    match answer {
        NO => no,
        CANNOT => Failure,
        _ => Continue,
    }
}
fn leaveQueue(w: &mut W, this: This, status: StateExitType) {
    arrive(w, this, status, DockInterface::onApproachReached)
}
/// He is there: the dock hears it. Or, if he was interrupted, that he is not coming.
fn arrive(w: &mut W, this: This, status: StateExitType, reached: fn(&mut Now, Idx<DockUpdate>, Obj)) {
    let isInterrupted = status == StateExitType::EXIT_RESET || !isOpen(w, this);
    tellDock(w, this, if isInterrupted { DockInterface::cancelDock } else { reached });
    let ai = aiOf(w);
    internalMoveTo::onExit(w, ai, status, &CLASS)
}

/// Condition for scooting forward in line while waiting.
fn ableToAdvance(w: &W, this: This) -> bool {
    let index = w[this].m_dock.m_approachPosition;
    dockOf(w, this).is_some_and(|(_, dock)| DockInterface::isClearToAdvance(w, dock, w.me().idx(), index))
}
/// AIDockWaitForClearanceState::update: wait at our queue position until the dock says we can enter.
fn waitForClearance(w: &mut W, this: This) -> StateReturn {
    const HALF_A_MINUTE: i32 = 30 * LOGICFRAMES_PER_SECOND;
    let Some((_, dock)) = openDock(w, this) else { return Failure };
    if DockInterface::isClearToEnter(w, dock, w.me().idx()) {
        Success
    } else if w[this].m_dock.m_enterFrame + frames(w, HALF_A_MINUTE) < w.getFrame() {
        Failure
    } else {
        Continue
    }
}

/// If the dock is one that one may drive through, he does
fn passThrough(w: &mut W, goalObject: Obj, dock: Idx<DockUpdate>) -> bool {
    let isOpen = DockInterface::isAllowPassthroughType(w, dock);
    if isOpen {
        let (ai, id) = (aiOf(w), w.getID(goalObject));
        w[ai].m_ignoreObstacleID = id
    }
    isOpen
}
fn moveToEntry(w: &mut W, this: This) -> StateReturn {
    let Some((goalObject, dock)) = openDock(w, this) else { return Failure };
    begin(w);
    passThrough(w, goalObject, dock);
    w[this].m_dock.m_approachPosition = -1;
    let goal = DockInterface::getEnterPosition(w, dock, w.me().idx());
    start(w, goal)
}
fn moveToDock(w: &mut W, this: This) -> StateReturn {
    let Some((goalObject, dock)) = openDock(w, this) else { return Failure };
    begin(w);
    if passThrough(w, goalObject, dock) {
        let ai = aiOf(w);
        memory(w, ai).m_adjustDestinations = false
    }
    // since we are moving inside the dock, disallow interruptions
    w[this].m_machine.m_locked = true;
    let goal = DockInterface::getDockPosition(w, dock, w.me().idx());
    start(w, goal)
}
fn moveToExit(w: &mut W, this: This) -> StateReturn {
    let Some((goalObject, dock)) = dockOf(w, this) else { return Failure };
    begin(w);
    if passThrough(w, goalObject, dock) {
        let ai = aiOf(w);
        memory(w, ai).m_adjustDestinations = false
    }
    let goal = DockInterface::getExitPosition(w, dock, w.me().idx());
    start(w, goal)
}
/// AIDockMoveToRallyState::onEnter: if they don't have anywhere to send us, then we are good
fn moveToRally(w: &mut W, this: This) -> StateReturn {
    let Some((goalObject, dock)) = dockOf(w, this) else { return Failure };
    let Some(exit) = Object::getObjectExitInterface(w, goalObject).filter(|_| DockInterface::isRallyPointAfterDockType(w, dock)) else { return Success };
    begin(w);
    w[this].m_dock.m_answer = ASKED;
    let (me, states) = (w.me().idx(), this.idx());
    w.then(rank::CLAIM, goalObject, move |w| {
        let goal = ExitInterface::getRallyPoint(w, exit);
        setOff(w, me, states, goal)
    });
    hear(w, this, Success)
}
fn driveToRally(w: &mut W, this: This) -> StateReturn {
    // they don't have anywhere to send us right now
    let said = hear(w, this, Success);
    if said != Continue || w[this].m_dock.m_answer == ASKED {
        return said;
    }
    let ai = aiOf(w);
    internalMoveTo::update(w, ai, &CLASS)
}

/// This puts a delay between callings of Action to tweak the speed of docking.
fn setNextDockActionFrame(w: &mut W, this: This, goalObject: Obj) {
    // If we have a SupplyTruck Interface, then we will ask for our specific delay time. The default is that it is simply okay to Action right away
    let delay = Object::getSupplyTruckAI(w, w.me().idx()).map_or(0, |truck| SupplyTruckInterface::getActionDelayForDock(w, truck, goalObject));
    w[this].m_dock.m_nextDockActionFrame = w.getFrame() + delay
}
/// AIDockProcessDockState::onEnter
fn beginAction(w: &mut W, this: This) -> StateReturn {
    /// Not in the C++: so far from the dock, from edge to edge, somebody may stand who has reached it. In crowds of trucks and workers it is up to 40.
    const FARTHEST_DOCKER: Real = 100.0;
    let Some((goalObject, _)) = dockOf(w, this) else { return Failure };
    // A closed fault: whoever finds no way goes as far as he can and counts as arrived, so a truck that is shut in is paid from afar.
    if w.isOptimized() && getDistanceSquared(w, w.me().idx(), goalObject, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D) > FARTHEST_DOCKER * FARTHEST_DOCKER {
        tellDock(w, this, DockInterface::cancelDock);
        return Failure;
    }
    w[this].m_dock.m_answer = NOT_ASKED;
    setNextDockActionFrame(w, this, goalObject);
    Continue
}
/// AIDockProcessDockState::update: We are now docked. Invoke the dock's action() method until it returns false.
fn act(w: &mut W, this: This) -> StateReturn {
    if std::mem::replace(&mut w[this].m_dock.m_answer, NOT_ASKED) == NO {
        return Success;
    }
    let Some((goalObject, dock)) = dockOf(w, this) else { return Failure };
    // Some dockers can have a delay built in
    if w.getFrame() < w[this].m_dock.m_nextDockActionFrame {
        return Continue;
    }
    setNextDockActionFrame(w, this, goalObject);
    let drone = findMyDrone(w, this);
    if !w[dock].m_dockOpen {
        return Success;
    }
    let (me, states) = (w.me().idx(), this.idx());
    w[this].m_dock.m_answer = ASKED;
    w.then(rank::CLAIM, goalObject, move |w| {
        let goesOn = DockInterface::action(w, dock, me, drone);
        w[states].m_dock.m_answer = if goesOn { YES } else { NO }
    });
    // In the exact order the dock has answered already. The next state asks for something else.
    if w[this].m_dock.m_answer == NO {
        w[this].m_dock.m_answer = NOT_ASKED;
        Success
    } else {
        Continue
    }
}
/// If I have a drone, the drone will get repaired too.
fn findMyDrone(w: &mut W, this: This) -> Option<Obj> {
    // First do the fast cached check.
    if let Some(drone) = w.findObjectByID(w[this].m_dock.m_droneID) {
        return Some(drone);
    }
    // Nope... look for a drone (perhaps we just finished building one after docking?)
    let me = w.me().idx();
    let id = w.getID(me);
    let player = Object::getControllingPlayer(w, me)?;
    let drone = Player::objects(w, player).find(|obj| w[*obj].m_producerID == id && Object::isKindOf(w, *obj, KindOfType::KINDOF_DRONE));
    w[this].m_dock.m_droneID = drone.map_or(ObjectID::INVALID_ID, |drone| w.getID(drone));
    drone
}

// ---- AIDockState: the machine lies in the row of the states while he docks.

pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
    // who are we docking with?
    let Some(dockWithMe) = AIStateMachine::getGoalObject(w, ai.idx()).filter(|it| Object::getDockUpdateInterface(w, *it).is_some()) else { return Failure };
    // tell the pathfinder to ignore the object we are docking with, so it doesn't block us
    w[ai].m_ignoreObstacleID = w.getID(dockWithMe);
    let states = AIStateMachine::states(w, ai);
    w[states].m_hasMachine = true;
    // as defineState leaves it: the first state is the default one
    w[states].m_machine = StateMachine { m_defaultStateID: AI_DOCK_APPROACH as u32, ..Default::default() };
    w[states].m_dock = AIDockState::default();
    // tell the docking machine what it is docking with
    DOCK.setGoalObject(w, states, Some(dockWithMe));
    DOCK.initDefaultState(w, states)
}
/// AIDockMachine::halt: We need to say goodbye, or we will leave our spot taken forever. Also of somebody who goes for good: his states are deleted, and nobody exits them.
pub fn halt(w: &mut W, ai: Ai) {
    let states = AIStateMachine::states(w, ai);
    if std::mem::take(&mut w[states].m_hasMachine) {
        tellDock(w, states, DockInterface::cancelDock);
        DOCK.halt(w, states)
    }
}
/// For whatever reason, we are leaving the AI_DOCK state.
pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
    halt(w, ai);
    // stop ignoring our goal object
    w[ai].m_canPathThroughUnits = false;
    w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID
}
/// We are in the AI_DOCK state, execute the docking behavior.
pub fn update(w: &mut W, ai: Ai) -> StateReturn {
    w[ai].setCanPathThroughUnits(true);
    // He drives in each step, but from one of the dozen states of a dock to the next he goes 30 times a second, as in the original, and so often the dock works on him. Else whoever brings supplies saves half of each of them at 60.
    if !goesOnInFrames(w) {
        return Continue;
    }
    let states = AIStateMachine::states(w, ai);
    // even if the sub-machine sleeps, we still need to be called every frame.
    dontSleep(DOCK.updateStateMachine(w, states))
}
