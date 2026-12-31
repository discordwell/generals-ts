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

// Translated to TypeScript and changed: SupplyTruckAIUpdate.cpp and SupplyTruckAIUpdate.h.
// State machine that controls when and with who a Truck docks

import {
  AIStateMachine, AIStateType, AIUpdateInterface, AIUpdateModuleData, AudioEventRTS, CommandSourceType, Coord3D, DistanceCalculationType, type FieldParse, FindPositionOptions, G,
  GET_STATE_SLEEP_FRAMES, INI, IS_STATE_SLEEP, KINDOFMASK_NONE, KindOfType, MAKE_KINDOF_MASK, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  PlayerType, ST_BUSY, ST_DOCKING, ST_IDLE, ST_REGROUPING, ST_WANTING, State, StateConditionInfo, type StateExitType, StateMachine, StateReturnType, StaticNameKey, type Thing, UPDATE_SLEEP,
  UpdateSleepTime, type Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { CMD_FROM_PLAYER, CMD_FROM_AI } = CommandSourceType

const REGROUP_SUCCESS_DISTANCE_SQUARED = 225

const CASH_GENERATOR = MAKE_KINDOF_MASK(KindOfType.KINDOF_CASH_GENERATOR)
const COMMANDCENTER = MAKE_KINDOF_MASK(KindOfType.KINDOF_COMMANDCENTER)
const STRUCTURE = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE)

const nk = new StaticNameKey('SupplyTruckAIUpdate')
const key_warehouseUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')
const key_centerUpdate = new StaticNameKey('SupplyCenterDockUpdate')

/** Of functions that run each frame. */
const destination = new Coord3D()
const fpOptions = new FindPositionOptions()

class SupplyTruckBusyState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'SupplyTruckBusyState')
  }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    if (this.getMachineOwner() && this.getMachineOwner()!.getAI()) {
      // Have to check, since constructor sets a state.  Phhbbt. Constructor = set up, init = do first thing.
      const update = this.getMachineOwner()!.getAI()!.getSupplyTruckAIInterface()
      if (update) {
        // Turn off the Busy latch when we make it to Busy
        update.setForceBusyState(false)
      }
    }

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

class SupplyTruckIdleState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'SupplyTruckIdleState')
  }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()
    if (owner !== null) {
      const ownerAI = owner.getAIUpdateInterface()
      if (ownerAI !== null) {
        // This is to get idle workers to always show up on the "idle worker button."
        // Basically if you have a worker interface, and we are entering the idle state for the supply truck, we let the worker
        // interface know so it can decide which idle state it wants us to actually be in from its perspective.
        const workerAI = ownerAI.getWorkerAIInterface()
        if (workerAI !== null) workerAI.exitingSupplyTruckState()
      }
    }

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

export class SupplyTruckStateMachine extends StateMachine {
  constructor(owner: Object | null) {
    super(owner, 'SupplyTruckStateMachine')

    const { ownerIdle, ownerDocking, isForcedIntoBusyState, isForcedIntoWantingState, ownerNotDockingOrIdle, ownerPlayerCommanded, ownerAvailableForSupplying } = SupplyTruckStateMachine

    const busyConditions = [
      new StateConditionInfo(ownerIdle, ST_IDLE, null),
      new StateConditionInfo(ownerDocking, ST_DOCKING, null),
    ]

    const idleConditions = [
      new StateConditionInfo(isForcedIntoBusyState, ST_BUSY, null),
      new StateConditionInfo(isForcedIntoWantingState, ST_WANTING, null),
      new StateConditionInfo(ownerDocking, ST_DOCKING, null),
      new StateConditionInfo(ownerNotDockingOrIdle, ST_BUSY, null),
    ]

    const wantingConditions = [
      new StateConditionInfo(ownerDocking, ST_DOCKING, null),
      new StateConditionInfo(ownerNotDockingOrIdle, ST_BUSY, null),
    ]

    const regroupingConditions = [
      ...(RTS.GENERALS ? busyConditions : [new StateConditionInfo(ownerPlayerCommanded, ST_BUSY, null)]),
    ]

    const dockingConditions = [
      new StateConditionInfo(isForcedIntoBusyState, ST_BUSY, null),
      new StateConditionInfo(ownerAvailableForSupplying, ST_WANTING, null),
      new StateConditionInfo(ownerNotDockingOrIdle, ST_BUSY, null),
    ]

    // order matters: first state is the default state.
    this.defineState(ST_BUSY, new SupplyTruckBusyState(this), ST_BUSY, ST_BUSY, busyConditions)
    this.defineState(ST_IDLE, new SupplyTruckIdleState(this), ST_BUSY, ST_BUSY, idleConditions)
    this.defineState(ST_WANTING, new SupplyTruckWantsToPickUpOrDeliverBoxesState(this), ST_BUSY, ST_REGROUPING, wantingConditions)
    this.defineState(ST_REGROUPING, new RegroupingState(this), ST_WANTING, ST_BUSY, regroupingConditions)
    this.defineState(ST_DOCKING, new DockingState(this), ST_BUSY, ST_BUSY, dockingConditions)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }

  static isForcedIntoWantingState(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false
    const update = ai.getSupplyTruckAIInterface()
    if (!update) return false

    return update.isForcedIntoWantingState()
  }

  static isForcedIntoBusyState(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false
    const update = ai.getSupplyTruckAIInterface()
    if (!update) return false

    return update.isForcedIntoBusyState()
  }

  static ownerDocking(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false

    return ai.getAIStateType() === AIStateType.AI_DOCK
  }

  static ownerPlayerCommanded(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false

    return ai.getLastCommandSource() === CMD_FROM_PLAYER
  }

  static ownerIdle(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false

    return ai.isIdle()
  }

  static ownerAvailableForSupplying(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false
    const update = ai.getSupplyTruckAIInterface()
    if (!update) return false

    return update.isAvailableForSupplying() && ai.isIdle()
  }

  static ownerNotDockingOrIdle(thisState: State, userData: unknown): boolean {
    const owner = thisState.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()
    if (!ai) return false

    return !ai.isIdle() && ai.getAIStateType() !== AIStateType.AI_DOCK
  }
}

export class SupplyTruckWantsToPickUpOrDeliverBoxesState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'SupplyTruckWantsToPickUpOrDeliverBoxesState')
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const update = owner.getAIUpdateInterface()!.getSupplyTruckAIInterface()
    if (!update) return STATE_FAILURE

    // We can only force Wanting for one go at Wanting.  It could fail and we would be stuck forever.
    // So a force means one try at the wanting state, then back to normal.
    if (!RTS.GENERALS) update.setForceWantingState(false)

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ownerAI = owner.getAIUpdateInterface()
    if (!ownerAI) return STATE_FAILURE

    const ownerPlayer = owner.getControllingPlayer()!
    const manager = ownerPlayer.getResourceGatheringManager()!

    const update = ownerAI.getSupplyTruckAIInterface()
    if (!update) return STATE_FAILURE

    if (!update.isAvailableForSupplying()) return STATE_FAILURE

    const numBoxes = update.getNumberBoxes()
    if (numBoxes > 0) {
      // want a center.
      const bestCenter = manager.findBestSupplyCenter(owner)
      if (bestCenter) {
        ownerAI.aiDock(bestCenter, CMD_FROM_AI)
        return STATE_SUCCESS
      }
    } else {
      // want a warehouse.
      const bestWarehouse = manager.findBestSupplyWarehouse(owner)
      if (bestWarehouse) {
        ownerAI.aiDock(bestWarehouse, CMD_FROM_AI)
        return STATE_SUCCESS
      }
    }
    return STATE_FAILURE // we aren't going to wait right here, we will go back to base and wait for wanting to succeed some place safe.
  }
}

export class RegroupingState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'RegroupingState')
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}

  /** Will tell me to aiMove back to base. */
  override onEnter(): StateReturnType {
    // I have failed to find a dock, so my first choice is to go hang out at a Supply Center (I may have
    // failed to find a Warehouse).  My second choices is to go to a ConYard.  My last choice is just to
    // go to a friendly building.

    const owner = this.getMachineOwner()!
    const ownerAI = owner.getAIUpdateInterface()
    const ownerPlayer = owner.getControllingPlayer()
    if (!ownerPlayer || !ownerAI) return STATE_FAILURE

    ownerAI.ignoreObstacle(null)
    const update = owner.getAIUpdateInterface()!.getSupplyTruckAIInterface()
    if (!update) return STATE_FAILURE

    // If we are forced to regroup, and we have boxes, we want to wait for the player to rebuild a supply center & go to it.
    if (RTS.GENERALS) update.setForceWantingState(update.getNumberBoxes() > 0)

    // can't do best supply center of the player's resource brain, because that adds canTransfer checks.
    let destinationObject = ownerPlayer.findClosestByKindOf(owner, CASH_GENERATOR, KINDOFMASK_NONE)
    if (!destinationObject) destinationObject = ownerPlayer.findClosestByKindOf(owner, COMMANDCENTER, KINDOFMASK_NONE)
    if (!destinationObject) destinationObject = ownerPlayer.findClosestByKindOf(owner, STRUCTURE, KINDOFMASK_NONE)
    if (!destinationObject) return STATE_FAILURE

    if (!RTS.GENERALS && G.ThePartitionManager!.getDistanceSquared(owner, destinationObject, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D) < REGROUP_SUCCESS_DISTANCE_SQUARED) {
      return STATE_CONTINUE // Don't say Success so we don't spin the machine.  After one update we'll go back.
    }

    fpOptions.minRadius = 0
    fpOptions.maxRadius = 100

    if (!G.ThePartitionManager!.findPositionAround(destinationObject.getPosition(), fpOptions, destination)) return STATE_FAILURE

    ownerAI.aiMoveToPosition(destination, CMD_FROM_AI)
    return STATE_CONTINUE // Remember to say continue when you change ai command inside a state
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!

    if (!RTS.GENERALS && owner.getAI()!.isIdle()) return STATE_SUCCESS // Once we have regrouped, chill with the regrouping.  We will succeed to Wanting, which can handle Busy.

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

export class DockingState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'DockingState')
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const update = owner.getAIUpdateInterface()!.getSupplyTruckAIInterface()
    if (!update) return STATE_FAILURE

    // after we dock the first time, we clear this, and then follow our normal state machine path
    update.setForceWantingState(false)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}
}

const dataFieldParse: readonly FieldParse<SupplyTruckAIUpdateModuleData>[] = [
  ['MaxBoxes', INI.parseInt, null, 'm_maxBoxesData'],
  ['SupplyCenterActionDelay', INI.parseDurationUnsignedInt, null, 'm_centerDelay'],
  ['SupplyWarehouseActionDelay', INI.parseDurationUnsignedInt, null, 'm_warehouseDelay'],
  ['SupplyWarehouseScanDistance', INI.parseReal, null, 'm_warehouseScanDistance'],
  ['SuppliesDepletedVoice', INI.parseAudioEventRTS, null, 'm_suppliesDepletedVoice'],
  [null, null, null, 0],
]

export class SupplyTruckAIUpdateModuleData extends AIUpdateModuleData {
  m_maxBoxesData: number = 0
  m_centerDelay: number = 0
  m_warehouseDelay: number = 0
  m_warehouseScanDistance: number = 100
  /** Sound played when I take the last box. */
  m_suppliesDepletedVoice: AudioEventRTS = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/**
 * This is no longer a leaf behavior.  Someone else needs to combine this
 * with another major AIUpdate.  So provide an interface to satisfy the people
 * who look this up by name.
 */
export abstract class SupplyTruckAIInterface {
  abstract getNumberBoxes(): number
  abstract loseOneBox(): boolean
  abstract gainOneBox(remainingStock: number): boolean

  /** returns true if we can fetch/deliver supplies. normally returns true if the AI is idle, but subclasses might add further restrictions. */
  abstract isAvailableForSupplying(): boolean
  abstract isCurrentlyFerryingSupplies(): boolean
  /** How far can I look for a warehouse? */
  abstract getWarehouseScanDistance(): number

  abstract setForceWantingState(v: boolean): void
  abstract isForcedIntoWantingState(): boolean
  abstract setForceBusyState(v: boolean): void
  abstract isForcedIntoBusyState(): boolean
  abstract getPreferredDockID(): ObjectID
  abstract getActionDelayForDock(dock: Object | null): number
  abstract getUpgradedSupplyBoost(): number
}

export class SupplyTruckAIUpdate extends AIUpdateInterface implements SupplyTruckAIInterface {
  m_supplyTruckStateMachine: SupplyTruckStateMachine | null = null
  /** Instead of searching, try this one first */
  m_preferredDock: ObjectID = ObjectID.INVALID_ID
  m_numberBoxes: number = 0
  /** To prevent a function from doing a setState, forceWanting will latch into here until serviced. */
  m_forcePending: boolean = false
  /** A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help. */
  m_forcedBusyPending: boolean = false
  /** Sound played when I take the last box. */
  m_suppliesDepletedVoice: AudioEventRTS = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_supplyTruckStateMachine = new SupplyTruckStateMachine(this.getObject())
    this.m_supplyTruckStateMachine.initDefaultState()

    this.m_suppliesDepletedVoice.set(this.getSupplyTruckAIUpdateModuleData().m_suppliesDepletedVoice)
  }

  override destroy(): void {
    this.m_supplyTruckStateMachine!.Release_Ref()
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SupplyTruckAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getSupplyTruckAIUpdateModuleData(): SupplyTruckAIUpdateModuleData { return this.getModuleData() as SupplyTruckAIUpdateModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SupplyTruckAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SupplyTruckAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return this }

  getNumberBoxes(): number { return this.m_numberBoxes }

  /** When a Supply Center creates us (or maybe other sources later), we need to hop into autopilot mode. */
  setForceWantingState(v: boolean): void { this.m_forcePending = v }
  isForcedIntoWantingState(): boolean { return this.m_forcePending }

  setForceBusyState(v: boolean): void { this.m_forcedBusyPending = v }
  isForcedIntoBusyState(): boolean { return this.m_forcedBusyPending }

  getPreferredDockID(): ObjectID { return this.m_preferredDock }
  getUpgradedSupplyBoost(): number { return 0 }

  override makeStateMachine(): AIStateMachine | null {
    return new AIStateMachine(this.getObject(), 'SupplyTruckAIUpdateMachine')
  }

  override update(): UpdateSleepTime {
    const stRet = this.m_supplyTruckStateMachine!.updateStateMachine()

    const mine = IS_STATE_SLEEP(stRet) ? UPDATE_SLEEP(GET_STATE_SLEEP_FRAMES(stRet)) : UpdateSleepTime.UPDATE_SLEEP_NONE

    // extend
    const ret = super.update()
    return mine < ret ? mine : ret
  }

  isCurrentlyFerryingSupplies(): boolean {
    if (this.m_supplyTruckStateMachine) {
      switch (this.m_supplyTruckStateMachine.getCurrentStateID()) {
        case ST_IDLE:
        case ST_BUSY:
        case ST_REGROUPING:
          return false
        case ST_WANTING:
        case ST_DOCKING:
          return true
      }
    }
    return false
  }

  /** this is present for subclasses (eg, Chinook) to override, to prevent supply-ferry behavior in some cases (eg, when toting passengers) */
  isAvailableForSupplying(): boolean {
    return true
  }

  loseOneBox(): boolean {
    if (this.m_numberBoxes === 0) return false
    --this.m_numberBoxes

    const draw = this.getObject()!.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(this.getSupplyTruckAIUpdateModuleData().m_maxBoxesData, this.m_numberBoxes)

    return true
  }

  gainOneBox(remainingStock: number): boolean {
    if (this.getSupplyTruckAIUpdateModuleData() && this.m_numberBoxes >= this.getSupplyTruckAIUpdateModuleData().m_maxBoxesData) return false
    ++this.m_numberBoxes

    // if I just took the last box,
    // i will announce that this supply source is now empty
    if (remainingStock === 0) {
      const bestWarehouse = this.getObject()!.getControllingPlayer()!.getResourceGatheringManager()!.findBestSupplyWarehouse(this.getObject())

      let playDepleted = false
      if (bestWarehouse) {
        // figure out whether the best one is considerably far from the previous one (current position)
        const delta = this.getObject()!.getPosition()!.clone()
        delta.sub(bestWarehouse.getPosition()!)
        if (delta.length() > fround(this.getWarehouseScanDistance() / 4)) playDepleted = true
      } else playDepleted = true

      if (playDepleted && this.m_suppliesDepletedVoice.getEventName() !== '') {
        this.m_suppliesDepletedVoice.setObjectID(this.getObject()!.getID())
        this.m_suppliesDepletedVoice.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_suppliesDepletedVoice))
      }
    }

    const draw = this.getObject()!.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(this.getSupplyTruckAIUpdateModuleData().m_maxBoxesData, this.m_numberBoxes)

    return true
  }

  override privateIdle(cmdSource: CommandSourceType): void {
    // If the user gives a stop command, I have to turn off autopilot
    if (cmdSource === CMD_FROM_PLAYER) this.setForceBusyState(true)

    super.privateIdle(cmdSource)
  }

  override privateDock(dock: Object | null, cmdSource: CommandSourceType): void {
    super.privateDock(dock, cmdSource)

    // If this is a command from a player, I will remember this as my favorite dock to override
    // ResourceManager searches.
    if (cmdSource === CMD_FROM_PLAYER && dock) {
      // Please note, there is not a separate Warehouse and Center memory by Design.  Because
      // we lack a UI way to click Warehouse and drag to center to set up a specific path, the
      // practical realization has been made that you do not want separate memory.
      this.m_preferredDock = dock.getID()
    }
  }

  getActionDelayForDock(dock: Object | null): number {
    // Decide whether to use my Center or Warehouse delay time
    const warehouseModule = dock!.findUpdateModule(key_warehouseUpdate.key())
    if (warehouseModule) return this.getSupplyTruckAIUpdateModuleData().m_warehouseDelay

    const centerModule = dock!.findUpdateModule(key_centerUpdate.key())
    if (centerModule) return this.getSupplyTruckAIUpdateModuleData().m_centerDelay

    return 0
  }

  /** How far can I look for a warehouse? */
  getWarehouseScanDistance(): number {
    // Ai players get larger scan range.  jba.
    if (this.getObject()!.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      return fround(2 * this.getSupplyTruckAIUpdateModuleData().m_warehouseScanDistance)
    }
    return this.getSupplyTruckAIUpdateModuleData().m_warehouseScanDistance
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferSnapshot(this.m_supplyTruckStateMachine)
    xfer.xferObjectID(refTo(this, 'm_preferredDock'))
    xfer.xferInt(refTo(this, 'm_numberBoxes'))
    xfer.xferBool(refTo(this, 'm_forcePending'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
