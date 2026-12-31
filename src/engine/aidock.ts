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

// Translated to TypeScript and changed: GameLogic/AIDock.h and GameLogic/AI/AIDock.cpp.

import {
  AIInternalMoveToState, AI_DOCK_ADVANCE_POSITION, AI_DOCK_APPROACH, AI_DOCK_MOVE_TO_DOCK, AI_DOCK_MOVE_TO_ENTRY, AI_DOCK_MOVE_TO_EXIT, AI_DOCK_MOVE_TO_RALLY,
  AI_DOCK_PROCESS_DOCK, AI_DOCK_WAIT_FOR_CLEARANCE, EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_SUCCESS, G, KindOfType, LOGICFRAMES_PER_SECOND, type Object, ObjectID, State,
  StateConditionInfo, StateExitType, StateMachine, StateReturnType, type Xfer, ref, refTo, Pro, DistanceCalculationType,
} from './all.ts'

const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { EXIT_RESET } = StateExitType

/** The docking state machine. */
export class AIDockMachine extends StateMachine {
  /** The Approach Position I am holding, to make scoot forward checks quicker. */
  declare m_approachPosition: number

  /** The implementation of this constructor defines the states used by this machine. */
  constructor(owner: Object | null) {
    super(owner, 'AIDockMachine')

    const waitForClearanceConditions = [new StateConditionInfo(AIDockMachine.ableToAdvance, AI_DOCK_ADVANCE_POSITION, null)]

    // order matters: first state is the default state.
    this.defineState(AI_DOCK_APPROACH, new AIDockApproachState(this), AI_DOCK_WAIT_FOR_CLEARANCE, EXIT_MACHINE_WITH_FAILURE)
    this.defineState(AI_DOCK_WAIT_FOR_CLEARANCE, new AIDockWaitForClearanceState(this), AI_DOCK_MOVE_TO_ENTRY, EXIT_MACHINE_WITH_FAILURE, waitForClearanceConditions)
    this.defineState(AI_DOCK_ADVANCE_POSITION, new AIDockAdvancePositionState(this), AI_DOCK_WAIT_FOR_CLEARANCE, EXIT_MACHINE_WITH_FAILURE)
    this.defineState(AI_DOCK_MOVE_TO_ENTRY, new AIDockMoveToEntryState(this), AI_DOCK_MOVE_TO_DOCK, AI_DOCK_MOVE_TO_EXIT)
    this.defineState(AI_DOCK_MOVE_TO_DOCK, new AIDockMoveToDockState(this), AI_DOCK_PROCESS_DOCK, AI_DOCK_MOVE_TO_EXIT)
    this.defineState(AI_DOCK_PROCESS_DOCK, new AIDockProcessDockState(this), AI_DOCK_MOVE_TO_EXIT, AI_DOCK_MOVE_TO_EXIT)
    this.defineState(AI_DOCK_MOVE_TO_EXIT, new AIDockMoveToExitState(this), AI_DOCK_MOVE_TO_RALLY, EXIT_MACHINE_WITH_FAILURE)
    this.defineState(AI_DOCK_MOVE_TO_RALLY, new AIDockMoveToRallyState(this), EXIT_MACHINE_WITH_SUCCESS, EXIT_MACHINE_WITH_FAILURE)

    this.m_approachPosition = -1
  }

  /** Stops the state machine & disables it in preparation for deleting it. */
  override halt(): void {
    const goalObject = this.getGoalObject()

    // sanity
    if (goalObject !== null) {
      const dock = goalObject.getDockUpdateInterface()

      // We need to say goodbye, or we will leave our spot taken forever.
      if (dock !== null) dock.cancelDock(this.getOwner())
    }

    super.halt()
  }

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)

    super.xfer(xfer)
    xfer.xferInt(refTo(this, 'm_approachPosition'))
  }

  /** Condition for scooting forward in line while waiting. */
  static ableToAdvance(thisState: State, userData: unknown): boolean {
    const goalObject = thisState.getMachineGoalObject()
    const myMachine = thisState.getMachine() as AIDockMachine

    if (goalObject === null) return false

    const dock = goalObject.getDockUpdateInterface()

    // if we have nothing to dock with, fail
    if (dock === null) return false

    // if the dock says we can advance, then sidetrack to the scoot forward state
    if (dock.isClearToAdvance(thisState.getMachineOwner(), myMachine.m_approachPosition)) return true

    // continue to wait
    return false
  }
}

// Please do not use these states in some other machine. They cast their getMachine to an AIDockMachine to store stuff across states.

/** Approach our waiting spot next to the dock. */
export class AIDockApproachState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockApproachState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) super.xfer(xfer)
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    // sanity
    if (goalObject === null) return STATE_FAILURE

    const dock = goalObject.getDockUpdateInterface()

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // fail if the dock is closed
    if (!dock.isDockOpen()) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    // get a good place to wait from the dock
    const reserved = dock.reserveApproachPosition(this.getMachineOwner(), this.m_goalPosition, refTo(this.getMachine() as AIDockMachine, 'm_approachPosition'))
    if (!reserved) return STATE_FAILURE // dock is full

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai) ai.ignoreObstacle(null)

    // this behavior is an extention of basic MoveTo
    return super.onEnter()
  }

  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    // if we have nothing to dock with, fail
    if (goalObject === null) return STATE_FAILURE

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // tell the dock we have approached
    if (dock) {
      // if we were interrupted, let the dock know we're not coming
      if (status === EXIT_RESET || !dock.isDockOpen()) dock.cancelDock(this.getMachineOwner())
      else dock.onApproachReached(this.getMachineOwner())
    }

    super.onExit(status)
  }
}

/** We have approached, now wait at our queue position until the dock says we can enter. */
export class AIDockWaitForClearanceState extends State {
  m_enterFrame: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIDockWaitForClearanceState') }

  override onEnter(): StateReturnType {
    this.m_enterFrame = G.TheGameLogic!.getFrame()
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    if (goalObject === null) return STATE_FAILURE

    const dock = goalObject.getDockUpdateInterface()

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // fail if the dock is closed
    if (!dock.isDockOpen()) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    // if the dock says we can enter, our wait is over
    if (dock.isClearToEnter(this.getMachineOwner())) return STATE_SUCCESS

    if ((this.m_enterFrame + 30 * LOGICFRAMES_PER_SECOND) >>> 0 < G.TheGameLogic!.getFrame()) return STATE_FAILURE

    // continue to wait
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we were interrupted, let the dock know we're not coming
    if (dock && (!dock.isDockOpen() || status === EXIT_RESET)) dock.cancelDock(this.getMachineOwner())
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 2
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
    if (v.value >= 2) xfer.xferUnsignedInt(refTo(this, 'm_enterFrame'))
    else this.m_enterFrame = G.TheGameLogic!.getFrame()
  }

  override loadPostProcess(): void {}
}

/** Advance to our next waiting spot next to the dock. */
export class AIDockAdvancePositionState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockApproachState') }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    // sanity
    if (goalObject === null) return STATE_FAILURE

    const dock = goalObject.getDockUpdateInterface()

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // fail if the dock is closed
    if (!dock.isDockOpen()) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    // get a good place to wait from the dock
    const reserved = dock.advanceApproachPosition(this.getMachineOwner(), this.m_goalPosition, refTo(this.getMachine() as AIDockMachine, 'm_approachPosition'))
    if (!reserved) return STATE_FAILURE // dock is full

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai) ai.ignoreObstacle(null)

    return super.onEnter()
  }

  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    // if we have nothing to dock with, fail
    if (goalObject === null) return STATE_FAILURE

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // tell the dock we have approached
    if (dock) {
      // if we were interrupted, let the dock know we're not coming
      if (status === EXIT_RESET || !dock.isDockOpen()) dock.cancelDock(this.getMachineOwner())
      else dock.onApproachReached(this.getMachineOwner())
    }

    super.onExit(status)
  }
}

/** Move to the dock's entry position. */
export class AIDockMoveToEntryState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockMoveToEntryState') }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // fail if the dock is closed
    if (!dock.isDockOpen()) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai && dock.isAllowPassthroughType()) ai.ignoreObstacle(this.getMachineGoalObject())

    // get the enter position and set as our goal position
    dock.getEnterPosition(this.getMachineOwner(), this.m_goalPosition)

    const machine = this.getMachine() as AIDockMachine
    machine.m_approachPosition = -1

    return super.onEnter()
  }

  override update(): StateReturnType {
    // if we have nothing to dock with, fail
    if (this.getMachineGoalObject() === null) return STATE_FAILURE

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    if (dock) {
      if (!dock.isDockOpen() || status === EXIT_RESET) {
        // if we were interrupted, let the dock know we're not coming
        dock.cancelDock(this.getMachineOwner())
      } else {
        // tell the dock we are at the entrance
        dock.onEnterReached(this.getMachineOwner())
      }
    }

    super.onExit(status)
  }
}

/** Move to the dock's docking position. */
export class AIDockMoveToDockState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockMoveToDockState') }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // fail if the dock is closed
    if (!dock.isDockOpen()) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    // get the docking position
    dock.getDockPosition(this.getMachineOwner(), this.m_goalPosition)

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai && dock.isAllowPassthroughType()) {
      ai.ignoreObstacle(this.getMachineGoalObject())
      this.setAdjustsDestination(false)
    }

    // since we are moving inside the dock, disallow interruptions
    this.getMachine()!.lock('AIDockMoveToDockState::onEnter')

    return super.onEnter()
  }

  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()

    // if we have nothing to dock with, fail
    if (goalObject === null) return STATE_FAILURE

    const dock = goalObject.getDockUpdateInterface()!
    if (!dock.isDockOpen()) return STATE_FAILURE

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // tell the dock we are at the docking point
    if (dock) {
      // if we were interrupted, let the dock know we're not coming
      if (status === EXIT_RESET || !dock.isDockOpen()) dock.cancelDock(this.getMachineOwner())
      else dock.onDockReached(this.getMachineOwner())
    }

    // unlock the machine
    this.getMachine()!.unlock()

    super.onExit(status)
  }
}

/** Not in the C++: so far from the dock, from edge to edge, somebody may stand who has reached it. In crowds of trucks and workers it is up to 40. */
const FARTHEST_DOCKER = 100

/** We are now docked. Invoke the dock's action() method until it returns false. */
export class AIDockProcessDockState extends State {
  /** Not saved: after loading an action may come a few frames sooner. */
  m_nextDockActionFrame: number = 0
  /** If I have a drone, the drone will get repaired too. The C++'s constructor leaves it out, and its memory is 0. */
  m_droneID: ObjectID = ObjectID.INVALID_ID

  constructor(machine: StateMachine | null) { super(machine, 'AIDockProcessDockState') }

  /** This puts a delay between callings of Action to tweak the speed of docking. */
  setNextDockActionFrame(): void {
    // If we have a SupplyTruck Interface, then we will ask for our specific delay time
    const supplyTruck = this.getMachineOwner()!.getAI()!.getSupplyTruckAIInterface()
    if (supplyTruck) {
      this.m_nextDockActionFrame = (G.TheGameLogic!.getFrame() + supplyTruck.getActionDelayForDock(this.getMachineGoalObject())) >>> 0
      return
    }

    // The default is that it is simply okay to Action right away
    this.m_nextDockActionFrame = G.TheGameLogic!.getFrame()
  }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // A closed fault: whoever finds no way goes as far as he can and counts as arrived, so a truck that is shut in is paid from afar.
    if (Pro.faultsClosed && G.ThePartitionManager!.getDistanceSquared(this.getMachineOwner(), goalObject, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D) > FARTHEST_DOCKER ** 2) {
      dock.cancelDock(this.getMachineOwner())
      return STATE_FAILURE
    }

    this.setNextDockActionFrame()

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // Some dockers can have a delay built in
    if (G.TheGameLogic!.getFrame() < this.m_nextDockActionFrame) return STATE_CONTINUE
    this.setNextDockActionFrame()

    const drone = this.findMyDrone()

    // invoke the dock's action until it tells us it is done or the dock becomes closed
    if (!dock.isDockOpen() || !dock.action(this.getMachineOwner(), drone)) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  findMyDrone(): Object | null {
    // First do the fast cached check.
    const drone = G.TheGameLogic!.findObjectByID(this.m_droneID)
    if (drone) return drone

    // Nope... look for a drone (perhaps we just finished building one after docking?)
    const self = this.getMachineOwner()!
    const player = self.getControllingPlayer()
    const dInfo = scratchDroneInfo
    dInfo.found = false
    dInfo.drone = null
    dInfo.owner = self

    // Iterate the objects in search for a drone with a producer ID of me.
    if (player) player.iterateObjects(findDrone, dInfo)

    // If we found a drone, store it's ID as cached.
    if (dInfo.drone) this.m_droneID = (dInfo.drone as Object).getID()
    return dInfo.drone
  }

  override onExit(status: StateExitType): void {
    // unlock the machine
    this.getMachine()!.unlock()
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)
  }

  override loadPostProcess(): void {}
}

class DroneInfo {
  owner: Object | null = null
  drone: Object | null = null
  found: boolean = false
}
const scratchDroneInfo = new DroneInfo()

function findDrone(obj: Object | null, dInfo: DroneInfo): void {
  if (!dInfo.found && obj) {
    if (obj.isKindOf(KindOfType.KINDOF_DRONE) && obj.getProducerID() === dInfo.owner!.getID()) {
      dInfo.found = true
      dInfo.drone = obj
    }
  }
}

/** Move to the dock's exit position. */
export class AIDockMoveToExitState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockMoveToExitState') }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // get the exit position
    dock.getExitPosition(this.getMachineOwner(), this.m_goalPosition)

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai && dock.isAllowPassthroughType()) {
      ai.ignoreObstacle(this.getMachineGoalObject())
      this.setAdjustsDestination(false)
    }

    return super.onEnter()
  }

  override update(): StateReturnType {
    // if we have nothing to dock with, fail
    if (this.getMachineGoalObject() === null) return STATE_FAILURE

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // tell the dock we have exited
    if (dock) dock.onExitReached(this.getMachineOwner())

    // unlock the machine
    this.getMachine()!.unlock()

    super.onExit(status)
  }
}

/** Move to the dock's rally position, if he wants me to. */
export class AIDockMoveToRallyState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'AIDockMoveToRallyState') }

  override onEnter(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dock = goalObject ? goalObject.getDockUpdateInterface() : null

    // if we have nothing to dock with, fail
    if (dock === null) return STATE_FAILURE

    // if they don't have anywhere to send us, then we are good
    if (
      !dock.isRallyPointAfterDockType() || // Chooses not to
      goalObject!.getObjectExitInterface() === null || // or can't
      goalObject!.getObjectExitInterface()!.getRallyPoint() === null // or can't right now.
    ) {
      return STATE_SUCCESS // Success in an Enter is like success in an update.  We're all fine here
    }

    // get the rally point and set as our goal position
    this.m_goalPosition.set(goalObject!.getObjectExitInterface()!.getRallyPoint()!)

    return super.onEnter()
  }

  // This state is fine with the loss of the goal object after the move starts

  override update(): StateReturnType {
    return super.update()
  }
}
