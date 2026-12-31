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

// Translated to TypeScript and changed: StateMachine.h and StateMachine.cpp.
//
// The conditions that defineState gets are a list without the C++'s last entry of NULLs.

import {
  Coord3D, EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_SUCCESS, G, GET_STATE_SLEEP_FRAMES, INVALID_STATE_ID, IS_STATE_SLEEP, MACHINE_DONE_STATE_ID, type Object,
  ObjectID, STATE_SLEEP, STATE_SLEEP_FOREVER, Snapshot, StateExitType, StateReturnType, type Xfer, XferMode, ref, refTo,
} from './all.ts'

const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType

export type StateTransFuncPtr = (state: State, userData: any) => boolean

/** For states that enclose other state machines, where the encloser has to run every frame even if the enclosed machine sleeps. */
export function CONVERT_SLEEP_TO_CONTINUE(s: StateReturnType): StateReturnType {
  return IS_STATE_SLEEP(s) ? STATE_CONTINUE : s
}

/** For states that enclose other state machines, where both might sleep: the smaller time that satisfies both. */
export function MIN_SLEEP(encloserSleep: number, encloseeResult: StateReturnType): StateReturnType {
  if (IS_STATE_SLEEP(encloseeResult)) {
    const encloseeSleep = GET_STATE_SLEEP_FRAMES(encloseeResult)
    return STATE_SLEEP(Math.min(encloserSleep, encloseeSleep) | 0)
  } else {
    // if enclosee needs to stay awake, we better do so, regardless
    return encloseeResult
  }
}

export class StateConditionInfo {
  test: StateTransFuncPtr
  toStateID: number
  userData: unknown

  constructor(t: StateTransFuncPtr, id: number, ud: unknown) {
    this.test = t
    this.toStateID = id
    this.userData = ud
  }
}

/** How deep State's two functions stand in themselves: static variables of the functions in the C++. */
export const StateMachineFile = {
  checkForTransitionsNum: 0,
  checkForSleepTransitionsNum: 0,
}

/** An abstraction of a machine's "state". */
export abstract class State extends Snapshot {
  m_ID: number = INVALID_STATE_ID
  m_successStateID: number = INVALID_STATE_ID
  m_failureStateID: number = INVALID_STATE_ID
  /** Possible transitions from this state. */
  m_transitions: State_TransitionInfo[] = []
  m_machine: StateMachine | null

  /** The name is for debugging only. */
  constructor(machine: StateMachine | null, name: string) {
    super()
    this.m_machine = machine
  }

  /** Executed once when entering state. */
  onEnter(): StateReturnType { return STATE_CONTINUE }
  /** Executed once when leaving state. */
  onExit(status: StateExitType): void {}
  /** Implements this state's behavior, decides when to change state. */
  abstract update(): StateReturnType

  isIdle(): boolean { return false }
  isAttack(): boolean { return false }
  isGuardIdle(): boolean { return false }
  /** When explicitly in the busy state. Moving or attacking is not considered busy! */
  isBusy(): boolean { return false }

  getMachine(): StateMachine | null { return this.m_machine }
  getID(): number { return this.m_ID }

  getMachineOwner(): Object | null { return this.m_machine!.getOwner() }
  getMachineGoalObject(): Object | null { return this.m_machine!.getGoalObject() }
  getMachineGoalPosition(): Coord3D | null { return this.m_machine!.getGoalPosition() }

  friend_setID(id: number): void { this.m_ID = id }
  friend_onSuccess(toStateID: number): void { this.m_successStateID = toStateID }
  friend_onFailure(toStateID: number): void { this.m_failureStateID = toStateID }

  /** Add another state transition condition for this state. */
  friend_onCondition(test: StateTransFuncPtr, toStateID: number, userData: unknown, description: string | null = null): void {
    this.m_transitions.push(new State_TransitionInfo(test, toStateID, userData, description))
  }

  /** Given a return code, handle state transitions. */
  friend_checkForTransitions(status: StateReturnType): StateReturnType {
    ++StateMachineFile.checkForTransitionsNum
    try {
      if (StateMachineFile.checkForTransitionsNum >= 20) return STATE_FAILURE

      // handle transitions
      switch (status) {
        case STATE_SUCCESS:
          // check if machine should exit
          if (this.m_successStateID === EXIT_MACHINE_WITH_SUCCESS) {
            this.getMachine()!.internalSetState(MACHINE_DONE_STATE_ID)
            return STATE_SUCCESS
          } else if (this.m_successStateID === EXIT_MACHINE_WITH_FAILURE) {
            this.getMachine()!.internalSetState(MACHINE_DONE_STATE_ID)
            return STATE_FAILURE
          }

          // move to new state
          return this.getMachine()!.internalSetState(this.m_successStateID)

        case STATE_FAILURE:
          // check if machine should exit
          if (this.m_failureStateID === EXIT_MACHINE_WITH_SUCCESS) {
            this.getMachine()!.internalSetState(MACHINE_DONE_STATE_ID)
            return STATE_SUCCESS
          } else if (this.m_failureStateID === EXIT_MACHINE_WITH_FAILURE) {
            this.getMachine()!.internalSetState(MACHINE_DONE_STATE_ID)
            return STATE_FAILURE
          }

          // move to new state
          return this.getMachine()!.internalSetState(this.m_failureStateID)

        case STATE_CONTINUE:
          // check transition condition list
          for (const it of this.m_transitions) {
            if (it.test(this, it.userData)) {
              // test returned true, change to associated state

              // check if machine should exit. The current state stays, unlike above.
              if (it.toStateID === EXIT_MACHINE_WITH_SUCCESS) {
                return STATE_SUCCESS
              } else if (it.toStateID === EXIT_MACHINE_WITH_FAILURE) {
                return STATE_FAILURE
              }

              // move to new state
              return this.getMachine()!.internalSetState(it.toStateID)
            }
          }
          break
      }

      // the machine keeps running
      return STATE_CONTINUE
    } finally {
      --StateMachineFile.checkForTransitionsNum
    }
  }

  /** Given a return code, handle state transitions. */
  friend_checkForSleepTransitions(status: StateReturnType): StateReturnType {
    ++StateMachineFile.checkForSleepTransitionsNum
    try {
      if (StateMachineFile.checkForSleepTransitionsNum >= 20) return STATE_FAILURE

      // check transition condition list
      for (const it of this.m_transitions) {
        if (!it.test(this, it.userData)) continue

        // test returned true, change to associated state

        // check if machine should exit
        if (it.toStateID === EXIT_MACHINE_WITH_SUCCESS) {
          return STATE_SUCCESS
        } else if (it.toStateID === EXIT_MACHINE_WITH_FAILURE) {
          return STATE_FAILURE
        } else {
          // move to new state
          return this.getMachine()!.internalSetState(it.toStateID)
        }
      }

      return status
    } finally {
      --StateMachineFile.checkForSleepTransitionsNum
    }
  }
}

export class State_TransitionInfo {
  /** The condition evaluation function. */
  test: StateTransFuncPtr
  /** The state to transition to. */
  toStateID: number
  userData: unknown

  constructor(t: StateTransFuncPtr, id: number, ud: unknown, desc: string | null) {
    this.test = t
    this.toStateID = id
    this.userData = ud
  }
}

/** A finite state machine. */
export class StateMachine extends Snapshot {
  /** The mapping of ids to states. The C++'s map is walked in the order of the ids: see statesInOrder. */
  m_stateMap: Map<number, State> = new Map()
  /** Object that "owns" this machine. */
  m_owner: Object | null

  /** If nonzero, we are sleeping 'till this frame. */
  m_sleepTill: number = 0

  m_defaultStateID: number = INVALID_STATE_ID
  m_currentState: State | null = null

  m_goalObjectID: ObjectID = ObjectID.INVALID_ID
  m_goalPosition: Coord3D = new Coord3D()

  m_locked: boolean = false
  /** If initDefaultState has been called. */
  m_defaultStateInited: boolean = false

  /** From the reference: a machine that is deleted during its own update lives until that is over. The C++'s deleteInstance( machine ) is machine.Release_Ref(). */
  m_refCount: number = 1

  /** All of the states used by this machine should be instantiated and defined via defineState() in the machine's constructor. The name is for debugging only. */
  constructor(owner: Object | null, name: string) {
    super()
    this.m_owner = owner
    this.internalClear()
  }

  /** Destroy any states attached to this machine. */
  override destroy(): void {
    // do not allow current state to exit
    if (this.m_currentState) this.m_currentState.onExit(StateExitType.EXIT_RESET)

    // delete all states in the mapping
    for (const state of this.statesInOrder()) state.destroy()
    super.destroy()
  }

  Add_Ref(): void { ++this.m_refCount }
  Release_Ref(): void { if (--this.m_refCount === 0) this.destroy() }

  private statesInOrder(): State[] {
    return [...this.m_stateMap].sort((a, b) => a[0] - b[0]).map(entry => entry[1])
  }

  /** Clear the internal variables of state machine to known values. */
  internalClear(): void {
    this.m_goalObjectID = ObjectID.INVALID_ID
    this.m_goalPosition.x = 0
    this.m_goalPosition.y = 0
    this.m_goalPosition.z = 0
  }

  /** Clear the machine's internals to a known, initialized state. */
  clear(): void {
    // if the machine is locked, it cannot be cleared
    if (this.m_locked) return

    // invoke the old state's onExit()
    if (this.m_currentState) this.m_currentState.onExit(StateExitType.EXIT_RESET)

    this.m_currentState = null

    this.internalClear()
  }

  /** Clear the machine's internals and set to the default state. */
  resetToDefaultState(): StateReturnType {
    // if the machine is locked, it cannot be reset
    if (this.m_locked) return STATE_FAILURE

    if (!this.m_defaultStateInited) return STATE_FAILURE

    // allow current state to exit with EXIT_RESET if present
    if (this.m_currentState) this.m_currentState.onExit(StateExitType.EXIT_RESET)
    this.m_currentState = null

    //
    // the current state has done an onExit, clear the internal guts before we set
    // the new state, to clear it after the new state is set might be overwriting
    // things the new state transition causes to happen
    //
    this.internalClear()

    // change to the default state
    return this.internalSetState(this.m_defaultStateID)
  }

  /** Run one step of the machine. */
  updateStateMachine(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    if (this.m_sleepTill !== 0 && now < this.m_sleepTill) {
      if (this.m_currentState === null) return STATE_FAILURE
      return this.m_currentState.friend_checkForSleepTransitions(STATE_SLEEP((this.m_sleepTill - now) | 0))
    }

    // not sleeping anymore
    this.m_sleepTill = 0

    if (this.m_currentState) {
      // update() can delete this machine, for example if it kills the owner
      this.Add_Ref()
      try {
        // update() can change m_currentState, so save it for a moment...
        const stateBeforeUpdate: State = this.m_currentState

        // execute this state
        let status = this.m_currentState.update()

        // it is possible that the state's update() method clears the state machine
        if (this.m_currentState === null) return STATE_FAILURE

        // here's the scenario:
        // -- State A calls foo() and then says "sleep for 2000 frames".
        // -- however, foo() called setState() to State B. thus our current state is not the same.
        // -- thus, if the state changed, we must ignore any sleep result and pretend we got STATE_CONTINUE,
        // so that the new state will be called immediately.
        if (stateBeforeUpdate !== this.m_currentState) status = STATE_CONTINUE

        if (IS_STATE_SLEEP(status)) {
          // hey, we're sleepy!
          this.m_sleepTill = (now + GET_STATE_SLEEP_FRAMES(status)) >>> 0
          return this.m_currentState.friend_checkForSleepTransitions(STATE_SLEEP((this.m_sleepTill - now) | 0))
        } else {
          // check for state transitions, possibly exiting this machine
          return this.m_currentState.friend_checkForTransitions(status)
        }
      } finally {
        this.Release_Ref()
      }
    } else {
      return STATE_FAILURE
    }
  }

  /**
   * Given a unique (for this machine) id number, and an instance of the State class, the machine records this as a possible state, and
   * retains the id mapping. These state id's are used to change the machine's state via setState().
   */
  defineState(id: number, state: State, successID: number, failureID: number, conditions: readonly StateConditionInfo[] | null = null): void {
    // map the ID to the state. As in a std::map, the first one stays.
    if (!this.m_stateMap.has(id)) this.m_stateMap.set(id, state)

    // store the ID in the state itself, as well
    state.friend_setID(id)

    state.friend_onSuccess(successID)
    state.friend_onFailure(failureID)

    if (conditions) {
      for (const condition of conditions) state.friend_onCondition(condition.test, condition.toStateID, condition.userData)
    }

    if (this.m_defaultStateID === INVALID_STATE_ID) this.m_defaultStateID = id
  }

  /** Given a state ID, return the state instance. */
  internalGetState(id: number): State {
    // locate the actual state associated with the given ID, and recover with the default state
    const i = this.m_stateMap.get(id) ?? this.m_stateMap.get(this.m_defaultStateID)
    if (i === undefined) throw new Error('ERROR_BAD_ARG')
    return i
  }

  /**
   * Change the current state of the machine (which may cause further state changes, due to onEnter).
   * This causes the old state's onExit() method to be invoked, and the new state's onEnter() method to be invoked.
   */
  setState(newStateID: number): StateReturnType {
    // if the machine is locked, it cannot change state via external events
    if (this.m_locked) return STATE_CONTINUE

    return this.internalSetState(newStateID)
  }

  /** For internal use only: setState() without the lock. */
  internalSetState(newStateID: number): StateReturnType {
    let newState: State | null = null

    // anytime the state changes, stop sleeping
    this.m_sleepTill = 0

    // if we're not setting the "done" state ID we will continue with the actual transition
    if (newStateID !== MACHINE_DONE_STATE_ID) {
      // if incoming state is invalid, go to the machine's default state
      if (newStateID === INVALID_STATE_ID) {
        newStateID = this.m_defaultStateID
        if (newStateID === INVALID_STATE_ID) return STATE_FAILURE
      }

      // extract the state associated with the given ID
      newState = this.internalGetState(newStateID)
    }

    // invoke the old state's onExit()
    if (this.m_currentState) this.m_currentState.onExit(StateExitType.EXIT_NORMAL)

    // set the new state
    this.m_currentState = newState

    // invoke the new state's onEnter()
    if (this.m_currentState) {
      // onEnter() could conceivably change m_currentState, so save it for a moment...
      const stateBeforeEnter: State = this.m_currentState

      let status = this.m_currentState.onEnter()

      // it is possible that the state's onEnter() method may cause the state to be destroyed
      if (this.m_currentState === null) return STATE_FAILURE

      // the scenario of updateStateMachine
      if (stateBeforeEnter !== this.m_currentState) status = STATE_CONTINUE

      if (IS_STATE_SLEEP(status)) {
        // hey, we're sleepy!
        const now = G.TheGameLogic!.getFrame()
        this.m_sleepTill = (now + GET_STATE_SLEEP_FRAMES(status)) >>> 0
        return this.m_currentState.friend_checkForSleepTransitions(STATE_SLEEP((this.m_sleepTill - now) | 0))
      } else {
        // check for state transitions, possibly exiting this machine
        return this.m_currentState.friend_checkForTransitions(status)
      }
    } else {
      return STATE_CONTINUE // irrelevant return code, but we must return something
    }
  }

  /**
   * Must be called to jump the StateMachine into the default state... this may fail (return a failure code), so it can't be done via the ctor.
   * You MUST call this before using the state machine.
   */
  initDefaultState(): StateReturnType {
    if (this.m_defaultStateInited) {
      return STATE_FAILURE
    } else {
      this.m_defaultStateInited = true
      return this.internalSetState(this.m_defaultStateID)
    }
  }

  getCurrentStateID(): number { return this.m_currentState ? this.m_currentState.getID() : INVALID_STATE_ID }
  // stateless things are considered 'idle'
  isInIdleState(): boolean { return this.m_currentState ? this.m_currentState.isIdle() : true }
  isInAttackState(): boolean { return this.m_currentState ? this.m_currentState.isAttack() : true }
  /** The C++ asks isIdle() here too. */
  isInForceAttackState(): boolean { return this.m_currentState ? this.m_currentState.isIdle() : true }
  // stateless things aren't guard idle, and not considered 'busy'
  isInGuardIdleState(): boolean { return this.m_currentState ? this.m_currentState.isGuardIdle() : false }
  isInBusyState(): boolean { return this.m_currentState ? this.m_currentState.isBusy() : false }

  /** If a machine is locked, it cannot be reset, or given external setStates(), etc. The message is for debugging only. */
  lock(msg: string | null): void { this.m_locked = true }
  unlock(): void { this.m_locked = false }
  isLocked(): boolean { return this.m_locked }

  /** The object that "owns" this machine. There need not be one. */
  getOwner(): Object | null { return this.m_owner }

  getGoalPosition(): Coord3D | null { return this.m_goalPosition }

  getWantsDebugOutput(): boolean { return false }
  getCurrentStateName(): string { return '' }

  setGoalObject(obj: Object | null): void {
    if (this.m_locked) return

    this.internalSetGoalObject(obj)
  }

  /** Returns true if we had a goal object, but it has been destroyed. */
  isGoalObjectDestroyed(): boolean {
    if (this.m_goalObjectID === ObjectID.INVALID_ID) return false // never had a goal object
    return this.getGoalObject() === null
  }

  /** Stops the state machine & disables it in preparation for deleting it. */
  halt(): void {
    this.m_locked = true
    this.m_currentState = null // don't exit current state, just clear it.
  }

  internalSetGoalObject(obj: Object | null): void {
    if (obj) {
      this.m_goalObjectID = obj.getID()
      this.internalSetGoalPosition(obj.getPosition())
    } else {
      this.m_goalObjectID = ObjectID.INVALID_ID
    }
  }

  getGoalObject(): Object | null { return G.TheGameLogic!.findObjectByID(this.m_goalObjectID) }

  setGoalPosition(pos: Coord3D | null): void {
    if (this.m_locked) return

    this.internalSetGoalPosition(pos)
  }

  internalSetGoalPosition(pos: Coord3D | null): void {
    if (pos) {
      this.m_goalPosition.set(pos)
      // Don't clear the goal object, or everything breaks.  Like construction of buildings.
    }
  }

  override crc(xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_sleepTill'))
    xfer.xferUnsignedInt(refTo(this, 'm_defaultStateID'))
    const curStateID = ref(this.getCurrentStateID())
    xfer.xferUnsignedInt(curStateID)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // We are going to jump into the current state. We don't call onEnter or onExit, because the
      // state was already active when we saved.
      this.m_currentState = this.internalGetState(curStateID.value)
    }

    const snapshotAllStates = ref(false)
    xfer.xferBool(snapshotAllStates)
    if (snapshotAllStates.value) {
      // count all states in the mapping
      const count = this.m_stateMap.size
      const saveCount = ref(count)
      xfer.xferInt(saveCount)
      if (saveCount.value !== count) throw new Error('SC_INVALID_DATA')
      for (const state of this.statesInOrder()) {
        const id = ref(state.getID())
        xfer.xferUnsignedInt(id)
        if (id.value !== state.getID()) throw new Error('SC_INVALID_DATA')

        xfer.xferSnapshot(state)
      }
    } else {
      // too late to find out why there is none, but xferSnapshot would throw
      if (this.m_currentState === null) this.m_currentState = this.internalGetState(this.m_defaultStateID)
      xfer.xferSnapshot(this.m_currentState)
    }

    xfer.xferObjectID(refTo(this, 'm_goalObjectID'))
    xfer.xferCoord3D(this.m_goalPosition)
    xfer.xferBool(refTo(this, 'm_locked'))
    xfer.xferBool(refTo(this, 'm_defaultStateInited'))
  }

  override loadPostProcess(): void {}
}

/** What the xfer of a state without anything to save does. */
function xferVersionOnly(xfer: Xfer): void {
  xfer.xferVersion(ref(1), 1)
}

/** A utility state that immediately succeeds. */
export class SuccessState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'SuccessState') }
  override onEnter(): StateReturnType { return STATE_SUCCESS }
  override update(): StateReturnType { return STATE_SUCCESS }
  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}
}

/** A utility state that immediately fails. */
export class FailureState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'FailureState') }
  override onEnter(): StateReturnType { return STATE_FAILURE }
  override update(): StateReturnType { return STATE_FAILURE }
  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}
}

/** A utility state that never exits (except due to conditions). */
export class ContinueState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'ContinueState') }
  override onEnter(): StateReturnType { return STATE_CONTINUE }
  override update(): StateReturnType { return STATE_CONTINUE }
  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}
}

/** A utility state that sleeps forever. */
export class SleepState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'SleepState') }
  override onEnter(): StateReturnType { return STATE_SLEEP_FOREVER }
  override update(): StateReturnType { return STATE_SLEEP_FOREVER }
  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void { xferVersionOnly(xfer) }
  override loadPostProcess(): void {}
}
