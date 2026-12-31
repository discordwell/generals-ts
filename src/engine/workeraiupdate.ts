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

// Translated to TypeScript and changed: WorkerAIUpdate.cpp and WorkerAIUpdate.h.
// The reference also remembers the task that a disabled worker had, and resumes it when RETAIL_COMPATIBLE_CRC is 0. That is not here.

import {
  type AICommandParms, AICommandType, AIStateType, AIUpdateInterface, AIUpdateModuleData, AudioEventRTS, BridgeBehavior, BridgeTowerBehavior,
  BuildAssistant_LocalLegalToBuildOptions, CanMakeType, CommandSourceType, Coord3D, type DozerAIInterface, DozerAIUpdate, DozerBuildSubTask, DozerDockPoint,
  DozerPrimaryStateMachine, DozerTask, type FieldParse, G, INI, INVALID_STATE_ID, KindOfType, LegalBuildCode, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK,
  ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, type Player, PlayerType, ref, refTo,
  ST_BUSY, ST_DOCKING, ST_IDLE, ST_REGROUPING, ST_WANTING, State, StateConditionInfo, StateMachine, StateReturnType, StaticNameKey, type SupplyTruckAIInterface,
  SupplyTruckStateMachine, type Thing, type ThingTemplate, UpdateSleepTime, type UpgradeTemplate, WeaponSetType, type Xfer, XferType,
} from './all.ts'

const fround = Math.fround

/** When not actively Gathering, or when actively building, I am a dozer */
const AS_DOZER = 0
/** When told explicitly by player or other object, I become a supply truck */
const AS_SUPPLY_TRUCK = 1

/** The variables of the file. The template is undefined until getUpgradedSupplyBoost is called for the first time. */
export const WorkerAIUpdateFile = {
  workerShoeTemplate: undefined as UpgradeTemplate | null | undefined,
}

const key_warehouseUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')
const key_centerUpdate = new StaticNameKey('SupplyCenterDockUpdate')

class ActAsDozerState extends State {
  constructor(machine: StateMachine) { super(machine, 'ActAsDozerState') }

  override destroy(): void { super.destroy() }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType { return StateReturnType.STATE_CONTINUE }

  override update(): StateReturnType { return StateReturnType.STATE_CONTINUE }

  /** The C++'s onExit() lacks the parameter, so it does not override State::onExit( StateExitType ), and nobody calls it. */
  onExit_ActAsDozerState(): StateReturnType {
    const owner = this.getMachineOwner()!
    const update = owner.getAIUpdateInterface() as WorkerAIUpdate | null
    if (!update) return StateReturnType.STATE_FAILURE

    update.resetDozerBrain()

    return StateReturnType.STATE_CONTINUE
  }
}

class ActAsSupplyTruckState extends State {
  constructor(machine: StateMachine) { super(machine, 'ActAsSupplyTruckState') }

  override destroy(): void { super.destroy() }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType { return StateReturnType.STATE_CONTINUE }

  override update(): StateReturnType { return StateReturnType.STATE_CONTINUE }

  /** Nobody calls it, as with ActAsDozerState. */
  onExit_ActAsSupplyTruckState(): StateReturnType {
    const owner = this.getMachineOwner()!
    const update = owner.getAIUpdateInterface() as WorkerAIUpdate | null
    if (!update) return StateReturnType.STATE_FAILURE

    update.resetSupplyTruckBrain()

    return StateReturnType.STATE_CONTINUE
  }
}

/** Worker's master state machine, that controls Dozerness or Supplytruckness */
export class WorkerStateMachine extends StateMachine {
  constructor(owner: Object | null) {
    super(owner, 'WorkerStateMachine')

    const asDozerConditions = [new StateConditionInfo(WorkerStateMachine.supplyTruckSubMachineWantsToEnter, AS_SUPPLY_TRUCK, null)]
    const asTruckConditions = [new StateConditionInfo(WorkerStateMachine.supplyTruckSubMachineReadyToLeave, AS_DOZER, null)]

    // order matters: first state is the default state.
    this.defineState(AS_DOZER, new ActAsDozerState(this), INVALID_STATE_ID, INVALID_STATE_ID, asDozerConditions)
    this.defineState(AS_SUPPLY_TRUCK, new ActAsSupplyTruckState(this), INVALID_STATE_ID, INVALID_STATE_ID, asTruckConditions)
  }

  override destroy(): void { super.destroy() }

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

  static supplyTruckSubMachineWantsToEnter(thisState: State | null, userData: unknown): boolean {
    const owner = thisState!.getMachineOwner()!
    const update = owner.getAIUpdateInterface() as WorkerAIUpdate | null
    if (!update) return false
    const masterState = update.getAIStateType()

    // If I detect a Supply force message, or if I have been put straight in dock,
    // then the worker master part of me wants to switch to the Supply sub-brain
    return update.isForcedIntoWantingState() || masterState === AIStateType.AI_DOCK
  }

  static supplyTruckSubMachineReadyToLeave(thisState: State | null, userData: unknown): boolean {
    const owner = thisState!.getMachineOwner()!
    const update = owner.getAIUpdateInterface() as WorkerAIUpdate | null
    if (!update) return false

    // It isn't ready to leave if it is on its way in.  The first clause
    // allow a latch for a moment
    // so there is no transition out on the way in.  Active and Busy means it isn't doing
    // anything Supply related.
    return !WorkerStateMachine.supplyTruckSubMachineWantsToEnter(thisState, null) && update.isSupplyTruckBrainActiveAndBusy()
  }
}

/** NOTE: If you edit module data you must do it in both the Dozer *AND* the Worker */
export class WorkerAIUpdateModuleData extends AIUpdateModuleData {
  m_maxBoxesData: number = 0
  /** how many health points per second the dozer repairs at */
  m_repairHealthPercentPerSecond: number = 0
  /** after this many frames, a dozer will try to find something to do on its own */
  m_boredTime: number = 0
  /** range the dozers try to auto repair when they're bored */
  m_boredRange: number = 0
  m_centerDelay: number = 0
  m_warehouseDelay: number = 0
  m_warehouseScanDistance: number = 100
  /** Sound played when I take the last box. */
  m_suppliesDepletedVoice: AudioEventRTS = new AudioEventRTS()
  m_upgradedSupplyBoost: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}
const dataFieldParse: readonly FieldParse[] = [
  ['MaxBoxes', INI.parseInt, null, 'm_maxBoxesData'],
  ['RepairHealthPercentPerSecond', INI.parsePercentToReal, null, 'm_repairHealthPercentPerSecond'],
  ['BoredTime', INI.parseDurationReal, null, 'm_boredTime'],
  ['BoredRange', INI.parseReal, null, 'm_boredRange'],
  ['SupplyCenterActionDelay', INI.parseDurationUnsignedInt, null, 'm_centerDelay'],
  ['SupplyWarehouseActionDelay', INI.parseDurationUnsignedInt, null, 'm_warehouseDelay'],
  ['SupplyWarehouseScanDistance', INI.parseReal, null, 'm_warehouseScanDistance'],
  ['SuppliesDepletedVoice', INI.parseAudioEventRTS, null, 'm_suppliesDepletedVoice'],
  ['UpgradedSupplyBoost', INI.parseInt, null, 'm_upgradedSupplyBoost'],
]

export abstract class WorkerAIInterface {
  /** This worker is leaving a supply truck task and should go back to Dozer mode. */
  abstract exitingSupplyTruckState(): void
}

const nk = new StaticNameKey('WorkerAIUpdate')

/** A Worker is a unit that is both a Dozer and a Supply Truck. */
export class WorkerAIUpdate extends AIUpdateInterface implements DozerAIInterface, SupplyTruckAIInterface, WorkerAIInterface {
  /** tasks we want to do indexed by DozerTask */
  m_task: WorkerAIUpdate_DozerTaskInfo[] = Array.from({ length: DozerTask.DOZER_NUM_TASKS }, () => new WorkerAIUpdate_DozerTaskInfo())
  /** current task the dozer is attending to (if any) */
  m_currentTask: DozerTask
  /**
   * the following info array can be used if we want to have more complicated approaches
   * to our target depending on our task
   */
  m_dockPoint: WorkerAIUpdate_DozerDockPointInfo[][] = Array.from({ length: DozerTask.DOZER_NUM_TASKS }, () =>
    Array.from({ length: DozerDockPoint.DOZER_NUM_DOCK_POINTS }, () => new WorkerAIUpdate_DozerDockPointInfo()))
  /** for building and actually docking for the build */
  m_buildSubTask: DozerBuildSubTask
  m_numberBoxes: number
  /** Instead of searching, try this one first. The C++'s constructor does not set it. */
  m_preferredDock: ObjectID = ObjectID.INVALID_ID
  /** To prevent a function from doing a setState, forceWanting will latch into here until serviced. */
  m_forcePending: boolean
  /** is our current construction task a rebuild? */
  m_isRebuild: boolean
  /** A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help. */
  m_forcedBusyPending: boolean
  m_workerMachine: WorkerStateMachine | null
  // The two state machines are not in Worker's machine because I need to be able to accept
  // Dozer like commands while acting as a Supply Truck - that's how I switch.
  /** the custom state machine for Dozer behavior */
  m_dozerMachine: DozerPrimaryStateMachine | null
  m_supplyTruckStateMachine: SupplyTruckStateMachine | null
  /** sound is pulled from the object we are building! */
  m_buildingSound: AudioEventRTS = new AudioEventRTS()
  /** Sound played when I take the last box. */
  m_suppliesDepletedVoice: AudioEventRTS = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    this.m_isRebuild = false
    this.m_dozerMachine = null
    this.m_currentTask = DozerTask.DOZER_TASK_INVALID
    this.m_buildSubTask = DozerBuildSubTask.DOZER_SELECT_BUILD_DOCK_LOCATION // irrelevant, but I want non-garbage value

    this.m_supplyTruckStateMachine = null
    this.m_numberBoxes = 0
    this.m_forcePending = false
    this.m_forcedBusyPending = false

    this.m_workerMachine = null

    this.m_suppliesDepletedVoice.set(this.getWorkerAIUpdateModuleData().m_suppliesDepletedVoice)

    this.createMachines()
  }

  override destroy(): void {
    this.m_dozerMachine?.Release_Ref()
    this.m_supplyTruckStateMachine?.Release_Ref()
    this.m_workerMachine?.Release_Ref()

    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new WorkerAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getWorkerAIUpdateModuleData(): WorkerAIUpdateModuleData { return this.getModuleData() as WorkerAIUpdateModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new WorkerAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, WorkerAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getDozerAIInterface(): DozerAIInterface | null { return this }
  override getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return this }
  override getWorkerAIInterface(): WorkerAIInterface | null { return this }

  getCurrentTask(): DozerTask { return this.m_currentTask }
  setCurrentTask(task: DozerTask): void { this.m_currentTask = task }

  getIsRebuild(): boolean { return this.m_isRebuild }

  setBuildSubTask(subTask: DozerBuildSubTask): void { this.m_buildSubTask = subTask }
  getBuildSubTask(): DozerBuildSubTask { return this.m_buildSubTask }

  getNumberBoxes(): number { return this.m_numberBoxes }

  setForceBusyState(v: boolean): void { this.m_forcedBusyPending = v }
  isForcedIntoBusyState(): boolean { return this.m_forcedBusyPending }

  setForceWantingState(v: boolean): void { this.m_forcePending = v }
  isForcedIntoWantingState(): boolean { return this.m_forcePending }
  getPreferredDockID(): ObjectID { return this.m_preferredDock }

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

  isAvailableForSupplying(): boolean {
    return true
  }

  getRepairHealthPerSecond(): number {
    return this.getWorkerAIUpdateModuleData().m_repairHealthPercentPerSecond
  }

  getBoredTime(): number {
    return this.getWorkerAIUpdateModuleData().m_boredTime
  }

  getBoredRange(): number {
    return this.getWorkerAIUpdateModuleData().m_boredRange
  }

  /** create our behavior machines we need */
  createMachines(): void {
    if (this.m_workerMachine === null) {
      this.m_workerMachine = new WorkerStateMachine(this.getObject())

      if (this.m_dozerMachine === null) {
        this.m_dozerMachine = new DozerPrimaryStateMachine(this.getObject())
        this.m_dozerMachine.initDefaultState()
      }

      if (this.m_supplyTruckStateMachine === null) {
        this.m_supplyTruckStateMachine = new SupplyTruckStateMachine(this.getObject())
        this.m_supplyTruckStateMachine.initDefaultState()
      }

      this.m_workerMachine.initDefaultState() // this has to wait until all three are in place since
      // an immediate transition check will ask questions of the machines.
    }
  }

  getActionDelayForDock(dock: Object | null): number {
    // Decide whether to use my Center or Warehouse delay time
    const warehouseModule = dock!.findUpdateModule(key_warehouseUpdate.key())
    if (warehouseModule) return this.getWorkerAIUpdateModuleData().m_warehouseDelay
    const centerModule = dock!.findUpdateModule(key_centerUpdate.key())
    if (centerModule) return this.getWorkerAIUpdateModuleData().m_centerDelay

    return 0
  }

  getWarehouseScanDistance(): number {
    // Ai players get larger scan range.  jba.
    if (this.getObject()!.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      return fround(2 * this.getWorkerAIUpdateModuleData().m_warehouseScanDistance)
    }
    return this.getWorkerAIUpdateModuleData().m_warehouseScanDistance
  }

  /**
   * NOTE: Any changes to DozerAIUpdate you probably want to reflect and copy into
   * WorkerAIUpdate as well ... sigh
   */
  override update(): UpdateSleepTime {
    this.createMachines()

    // DO NOT set us as being to able to move with super precision off grid locations
    // Causes workers to get stuck.  jba.

    super.update()

    ///@todo shouldn't this be at a higher level?
    if (this.getObject()!.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // run our own state machine, and the appropriate sub machine
    this.m_workerMachine!.updateStateMachine()

    if (this.m_workerMachine!.getCurrentStateID() === AS_DOZER) {
      const currentTask = this.getCurrentTask()
      if (currentTask !== DozerTask.DOZER_TASK_INVALID) {
        const taskTarget = this.getTaskTarget(currentTask)
        const targetObject = G.TheGameLogic!.findObjectByID(taskTarget)
        let invalidTask = false

        if (currentTask === DozerTask.DOZER_TASK_REPAIR && !G.TheActionManager!.canRepairObject(this.getObject(), targetObject, this.getLastCommandSource())) {
          invalidTask = true
        }

        if (invalidTask) this.cancelTask(currentTask)
      }

      this.m_dozerMachine!.updateStateMachine()
    } else {
      this.m_supplyTruckStateMachine!.updateStateMachine()
      // If we are harvesting, we can be diverted to clear mines.  jba.
      this.getObject()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /**
   * The entry point of a construct command to the Dozer
   * !!! NOTE: If you modify this you must modify the dozer too !!!
   */
  override construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null {
    ///@todo make 'construct' a real AI command and you won't need a special case
    this.m_isRebuild = isRebuild

    this.createMachines()

    if (what === null || pos === null || owningPlayer === null) return null

    // if we're not rebuilding, we have a few checks to pass first for sanity
    if (!isRebuild) {
      const { TERRAIN_RESTRICTIONS, CLEAR_PATH, NO_OBJECT_OVERLAP, SHROUD_REVEALED } = BuildAssistant_LocalLegalToBuildOptions

      // AI has weaker restriction on building
      const dozerIsAI = owningPlayer.getPlayerType() === PlayerType.PLAYER_COMPUTER
      if (dozerIsAI) {
        if (G.TheBuildAssistant!.isLocationLegalToBuild(pos, what, angle, CLEAR_PATH | NO_OBJECT_OVERLAP, this.getObject(), null) !== LegalBuildCode.LBC_OK) return null
      } else {
        if (G.TheBuildAssistant!.canMakeUnit(this.getObject(), what) !== CanMakeType.CANMAKE_OK) return null

        if (G.TheBuildAssistant!.isLocationLegalToBuild(pos, what, angle, TERRAIN_RESTRICTIONS | CLEAR_PATH | NO_OBJECT_OVERLAP | SHROUD_REVEALED,
          this.getObject(), null) !== LegalBuildCode.LBC_OK) return null
      }
    }

    // what will our initial status bits
    const statusBits = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)
    if (isRebuild) statusBits.set(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)

    const obj = G.TheThingFactory!.newObject(what, owningPlayer.getDefaultTeam(), statusBits)!

    // even though we haven't actually built anything yet, this keeps things tidy
    obj.setProducer(this.getObject())
    obj.setBuilder(this.getObject())

    // leave the supply truck state and now behave like a dozer.
    this.exitingSupplyTruckState()

    if (!isRebuild) {
      const money = owningPlayer.getMoney()!

      money.withdraw(what.calcCostToBuild(owningPlayer) >>> 0)
    }

    // set a bit that this object is under construction, it is important to do this early
    // before the hooks add/subtract power from a player are executed
    obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))

    obj.setPosition(pos)
    obj.setOrientation(angle)

    // Flatten the terrain underneath the object, then adjust to the flattened height. jba.
    G.TheTerrainLogic!.flattenTerrain(obj)
    const adjustedPos = pos.clone()
    adjustedPos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    obj.setPosition(adjustedPos)

    // Note - very important that we add to map AFTER we flatten terrain. jba.
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)

    // "callback" event for structure created (note that it's not yet "complete")
    owningPlayer.onStructureCreated(this.getObject(), obj)

    // set a construction percent for the new object to zero and a status for under construction
    obj.setConstructionPercent(0)

    // newly constructed objects start at one hit point
    const body = obj.getBodyModule()!
    body.internalChangeHealth(fround(-body.getHealth() + 1))

    obj.clearAndSetModelConditionFlags(
      MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED),
      MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_AWAITING_CONSTRUCTION),
    )

    this.newTask(DozerTask.DOZER_TASK_BUILD, obj)

    return obj
  }

  /**
   * We just exited from a supply truck task and are now idle, we should go back to Dozer idle
   * mode
   */
  exitingSupplyTruckState(): void {
    if (this.m_workerMachine!.getCurrentStateID() === AS_SUPPLY_TRUCK) {
      // We've been given a Dozer specific order that the Supply Truck machine doesn't recognize
      // as BUSY (because this command also recognizes its own busy and is likewise waiting).
      // Explicitly slap it upside the head.
      if (this.getObject()!.getAIUpdateInterface()) this.getObject()!.getAIUpdateInterface()!.aiIdle(CommandSourceType.CMD_FROM_AI)
      this.m_workerMachine!.setState(AS_DOZER)
      // To clarify, I leave supply truck mode when I notice I am doing something not supply
      // truck related.  When given a construct command, I wait to do anything until I notice
      // I'm not busy.  Both states are being polite, so I must force the switch.
    }
  }

  /** Given our current task and repair target, can we accept this as a new repair target */
  canAcceptNewRepair(obj: Object | null): boolean {
    if (obj === null) return false

    // if we're not repairing right now, we don't have any accept restrictions
    if (this.getCurrentTask() !== DozerTask.DOZER_TASK_REPAIR) return true

    const currentRepair = G.TheGameLogic!.findObjectByID(this.m_task[DozerTask.DOZER_TASK_REPAIR]!.m_targetObjectID)

    if (currentRepair) {
      if (currentRepair === obj) return false

      // check for repairing any tower on the same bridge
      if (currentRepair.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) && obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) {
        const currentTowerInterface = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(currentRepair)
        const newTowerInterface = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(obj)

        if (currentTowerInterface === null || newTowerInterface === null) return false

        // if they are part of the same bridge, ignore this repair command
        if (currentTowerInterface.getBridgeID() === newTowerInterface.getBridgeID()) return false
      }
    }

    return true
  }

  /** Does not set the busy state as the regular supply truck does: the worker's dozer brain would get completely screwed. */
  override privateIdle(cmdSource: CommandSourceType): void {
    super.privateIdle(cmdSource)
  }

  override privateDock(dock: Object | null, cmdSource: CommandSourceType): void {
    super.privateDock(dock, cmdSource)

    // If this is a command from a player, I will remember this as my favorite dock to override
    // ResourceManager searches.
    if (cmdSource === CommandSourceType.CMD_FROM_PLAYER && dock) {
      // Please note, there is not a separate Warehouse and Center memory by Design.  Because
      // we lack a UI way to click Warehouse and drag to center to set up a specific path, the
      // practical realization has been made that you do not want separate memory.
      this.m_preferredDock = dock.getID()
    }
  }

  /** repair the target */
  override privateRepair(obj: Object | null, cmdSource: CommandSourceType): void {
    const dozer = this.getObject()!

    // sanity, if we can't repair the object then get out of there
    if (!G.TheActionManager!.canRepairObject(dozer, obj, cmdSource)) return

    // if we are already repairing this target do nothing
    if (!this.canAcceptNewRepair(obj)) return

    // if this object has already been targeted for repair by an object we won't also try to
    // go repair it
    const currentRepairer = obj!.getSoleHealingBenefactor()
    if (currentRepairer !== ObjectID.INVALID_ID && currentRepairer !== dozer.getID()) return

    this.newTask(DozerTask.DOZER_TASK_REPAIR, obj)
  }

  /** Resume construction on a building */
  override privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void {
    if (obj === null) return

    if (!G.TheActionManager!.canResumeConstructionOf(this.getObject(), obj, cmdSource)) return

    this.newTask(DozerTask.DOZER_TASK_BUILD, obj)
  }

  /** Issue and order to the dozer */
  newTask(task: DozerTask, target: Object | null): void {
    if (target === null) return

    this.m_preferredDock = ObjectID.INVALID_ID // If we are dozing, we don't want any supply truck stuff going on. jba.

    // special check for the build task, we should never be given more than one of them ...
    // for the other tasks we just forget what we were doing and the new target takes
    // precedence for the task
    if (task === DozerTask.DOZER_TASK_BUILD || task === DozerTask.DOZER_TASK_REPAIR) {
      if (this.isTaskPending(task)) this.cancelTask(task)

      const me = this.getObject()!

      const position = new Coord3D()
      target = DozerAIUpdate.findGoodBuildOrRepairPositionAndTarget(me, target, position)
      if (target === null) return // could happen for some bridges

      // for building, we say that even "thinking" about building or rebuilding an object
      // sets us as the current builder of that object.  this allows any dozers that are
      // ordered later to resume construction on something to see that somebody is already taking
      // care of it and then they won't be even try to resume a build since we don't allow
      // multiple dozers/workers to double up on construction efforts
      if (task === DozerTask.DOZER_TASK_BUILD) target.setBuilder(me)

      const dockPoint = this.m_dockPoint[task]!
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_START]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_START]!.location.set(position)
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_ACTION]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_ACTION]!.location.set(position)
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_END]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_END]!.location.set(position)
    }

    this.m_task[task]!.m_targetObjectID = target.getID()
    this.m_task[task]!.m_taskOrderFrame = G.TheGameLogic!.getFrame()

    // reset the dozer behavior so that it can re-evaluate which task to continue working on
    this.m_dozerMachine!.resetToDefaultState()

    // reset the workermachine, if we've been acting like a supply truck
    if (this.m_workerMachine!.getCurrentStateID() === AS_SUPPLY_TRUCK) {
      // see exitingSupplyTruckState
      if (this.getObject()!.getAIUpdateInterface()) this.getObject()!.getAIUpdateInterface()!.aiIdle(CommandSourceType.CMD_FROM_AI)
      this.m_workerMachine!.setState(AS_DOZER)
    }
  }

  /**
   * Cancel a task and reset the dozer behavior state machine so that it can
   * re-evaluate what it wants to do if it was working on the task being
   * cancelled
   */
  cancelTask(task: DozerTask): void {
    this.internalCancelTask(task)

    // reset the machine to we can re-evaluate what we want to do
    this.m_dozerMachine!.resetToDefaultState()
  }

  /** Is there a given task waiting to be done */
  isTaskPending(task: DozerTask): boolean {
    return this.m_task[task]!.m_targetObjectID !== 0
  }

  /** Is there any task pending */
  isAnyTaskPending(): boolean {
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) if (this.isTaskPending(i as DozerTask)) return true

    return false
  }

  /** Get the target object of a given task */
  getTaskTarget(task: DozerTask): ObjectID {
    return this.m_task[task]!.m_targetObjectID
  }

  /** Set a task as successfully completed */
  internalTaskComplete(task: DozerTask): void {
    this.internalTaskCompleteOrCancelled(task)

    this.m_task[task]!.m_targetObjectID = ObjectID.INVALID_ID
    this.m_task[task]!.m_taskOrderFrame = 0

    for (let i = 0; i < DozerDockPoint.DOZER_NUM_DOCK_POINTS; i++) this.m_dockPoint[task]![i]!.valid = false
  }

  /**
   * Clear a task from the Dozer for consideration, we can use this when a goal object becomes
   * invalid/destroyed etc.
   */
  internalCancelTask(task: DozerTask): void {
    if (task < 0 || task >= DozerTask.DOZER_NUM_TASKS) return // DAMNIT!  You CANNOT assert and then not handle the damn error!  The.  Code.  Must.  Not.  Crash.

    this.internalTaskCompleteOrCancelled(task)

    this.m_task[task]!.m_targetObjectID = ObjectID.INVALID_ID
    this.m_task[task]!.m_taskOrderFrame = 0

    for (let i = 0; i < DozerDockPoint.DOZER_NUM_DOCK_POINTS; i++) this.m_dockPoint[task]![i]!.valid = false

    // stop the dozer from moving
    const ai = this.getObject()!.getAIUpdateInterface()
    if (!ai) return
    /// @todo we really need a stop command instead of making it move to it's current location
    ai.aiMoveToPosition(this.getObject()!.getPosition(), CommandSourceType.CMD_FROM_AI)
  }

  /** this is called when tasks are cancelled or completed */
  internalTaskCompleteOrCancelled(task: DozerTask): void {
    switch (task) {
      case DozerTask.DOZER_TASK_INVALID:
        break // do nothing, this is really no task

      case DozerTask.DOZER_TASK_BUILD:
        // the builder is no longer actively building something
        this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

        // And the thing we were working on is no longer being actively built
        ///@todo This would be correct except that we don't have idle crane animations and it is December.
        break

      case DozerTask.DOZER_TASK_REPAIR: {
        // the builder is no longer actively repairing something
        this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

        const obj = G.TheGameLogic!.findObjectByID(this.m_task[task]!.m_targetObjectID)

        if (obj) {
          // when we're done repairing bridges, tell the scaffolding to go away
          if (obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) this.removeBridgeScaffolding(obj)
        }
        break
      }

      case DozerTask.DOZER_TASK_FORTIFY:
        break
    }
  }

  /** If we were building something, kill the active-construction flag on it */
  override onDelete(): void {
    // cancel any of the tasks we had queued up
    for (let i: number = DozerTask.DOZER_TASK_FIRST; i < DozerTask.DOZER_NUM_TASKS; ++i) if (this.isTaskPending(i as DozerTask)) this.cancelTask(i as DozerTask)

    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      const goalObject = G.TheGameLogic!.findObjectByID(this.m_task[i]!.m_targetObjectID)
      if (goalObject !== null) goalObject.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED)
    }
  }

  /** Get the most recently issued task */
  getMostRecentCommand(): DozerTask {
    let mostRecentTask: DozerTask = DozerTask.DOZER_TASK_INVALID
    let mostRecentFrame = 0

    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      if (this.isTaskPending(i as DozerTask)) {
        if (this.m_task[i]!.m_taskOrderFrame > mostRecentFrame) {
          mostRecentTask = i as DozerTask
          mostRecentFrame = this.m_task[i]!.m_taskOrderFrame
        }
      }
    }
    return mostRecentTask
  }

  /**
   * return a dock point for the action and task (if valid) ... note it can return null
   * if no point has been set for the combination of task and point
   */
  getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null {
    if (task < 0 || task >= DozerTask.DOZER_NUM_TASKS) return null

    if (point < 0 || point >= DozerDockPoint.DOZER_NUM_DOCK_POINTS) return null

    if (this.m_dockPoint[task]![point]!.valid) return this.m_dockPoint[task]![point]!.location

    return null
  }

  /**
   * This is overridden so that if a player issues a command the dozer
   * can exit the internal state machine and do whatever the player says
   */
  override aiDoCommand(parms: AICommandParms): void {
    // anytime we get a command, just remove any model condition that has us actively building
    // if we need to show that, that bit will be set anyway again during the build process
    this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

    if (!this.isAllowedToRespondToAiCommands(parms)) return

    this.createMachines()

    switch (parms.m_cmd) {
      case AICommandType.AICMD_REPAIR:
        // if we have no task right now, go idle so we can immediately respond to this
        if (this.getCurrentTask() === DozerTask.DOZER_TASK_INVALID) this.aiIdle(CommandSourceType.CMD_FROM_AI)

        this.privateRepair(parms.m_obj, parms.m_cmdSource)
        break

      case AICommandType.AICMD_RESUME_CONSTRUCTION:
        // if we have no task right now, go idle so we can immediately respond to this
        if (this.getCurrentTask() === DozerTask.DOZER_TASK_INVALID) this.aiIdle(CommandSourceType.CMD_FROM_AI)

        this.privateResumeConstruction(parms.m_obj, parms.m_cmdSource)
        break

      default:
        // if this is from the player, cancel our current task
        if (parms.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER && this.getCurrentTask() !== DozerTask.DOZER_TASK_INVALID) this.cancelTask(this.getCurrentTask())

        super.aiDoCommand(parms)

        // when a player issues commands, this will cause the dozer to re-evaluate what it's doing
        if (parms.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER) this.m_dozerMachine!.resetToDefaultState()
        break
    }

    if (this.isClearingMines() && this.m_numberBoxes > 0) {
      // if clearing mines, we drop any boxes we were carrying
      this.m_numberBoxes = 0
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.updateDrawableSupplyStatus(this.getWorkerAIUpdateModuleData().m_maxBoxesData, this.m_numberBoxes)
    }
  }

  loseOneBox(): boolean {
    if (this.m_numberBoxes === 0) return false

    this.m_numberBoxes--

    const draw = this.getObject()!.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(this.getWorkerAIUpdateModuleData().m_maxBoxesData, this.m_numberBoxes)

    return true
  }

  gainOneBox(remainingStock: number): boolean {
    if (this.getWorkerAIUpdateModuleData() && this.m_numberBoxes >= this.getWorkerAIUpdateModuleData().m_maxBoxesData) return false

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
    if (draw) draw.updateDrawableSupplyStatus(this.getWorkerAIUpdateModuleData().m_maxBoxesData, this.m_numberBoxes)

    return true
  }

  isSupplyTruckBrainActiveAndBusy(): boolean {
    return this.m_workerMachine!.getCurrentStateID() === AS_SUPPLY_TRUCK && this.m_supplyTruckStateMachine!.getCurrentStateID() === ST_BUSY
  }

  resetSupplyTruckBrain(): void {
    this.m_supplyTruckStateMachine!.resetToDefaultState()
  }

  resetDozerBrain(): void {
    this.m_dozerMachine!.resetToDefaultState()
  }

  /** Create the bridge scaffolding if necessary for the bridge that is attached to this tower */
  createBridgeScaffolding(bridgeTower: Object | null): void {
    if (bridgeTower === null) return

    const btbi = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(bridgeTower)
    if (btbi === null) return
    const bridgeObject = G.TheGameLogic!.findObjectByID(btbi.getBridgeID())
    if (bridgeObject === null) return
    const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridgeObject)
    if (bbi === null) return

    bbi.createScaffolding()
  }

  /** Remove the bridge scaffolding from the bridge object that is attached to this tower */
  removeBridgeScaffolding(bridgeTower: Object | null): void {
    if (bridgeTower === null) return

    const btbi = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(bridgeTower)
    if (btbi === null) return
    const bridgeObject = G.TheGameLogic!.findObjectByID(btbi.getBridgeID())
    if (bridgeObject === null) return
    const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridgeObject)
    if (bbi === null) return

    bbi.removeScaffolding()
  }

  startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void {
    this.m_buildingSound.set(sound!)
    this.m_buildingSound.setObjectID(constructionSiteID)
    this.m_buildingSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_buildingSound))
  }

  finishBuildingSound(): void {
    G.TheAudio!.removeAudioEvent(this.m_buildingSound.getPlayingHandle())
  }

  getUpgradedSupplyBoost(): number {
    const player = this.getObject()!.getControllingPlayer()
    if (WorkerAIUpdateFile.workerShoeTemplate === undefined) WorkerAIUpdateFile.workerShoeTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_GLAWorkerShoes')
    const { workerShoeTemplate } = WorkerAIUpdateFile

    if (player && workerShoeTemplate && player.hasUpgradeComplete(workerShoeTemplate)) return this.getWorkerAIUpdateModuleData().m_upgradedSupplyBoost
    return 0
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // xfer Dozer info

    const numTasks = ref<number>(DozerTask.DOZER_NUM_TASKS)
    xfer.xferInt(numTasks)
    if (numTasks.value !== DozerTask.DOZER_NUM_TASKS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      xfer.xferObjectID(refTo(this.m_task[i]!, 'm_targetObjectID'))
      xfer.xferUnsignedInt(refTo(this.m_task[i]!, 'm_taskOrderFrame'))
    }
    xfer.xferSnapshot(this.m_dozerMachine)
    xfer.xferUser_Ref(refTo(this, 'm_currentTask'), XferType.Enum)

    const dockPoints = ref<number>(DozerDockPoint.DOZER_NUM_DOCK_POINTS)
    xfer.xferInt(dockPoints)
    if (dockPoints.value !== DozerDockPoint.DOZER_NUM_DOCK_POINTS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      for (let j = 0; j < DozerDockPoint.DOZER_NUM_DOCK_POINTS; j++) {
        xfer.xferBool(refTo(this.m_dockPoint[i]![j]!, 'valid'))
        xfer.xferCoord3D(this.m_dockPoint[i]![j]!.location)
      }
    }
    xfer.xferUser_Ref(refTo(this, 'm_buildSubTask'), XferType.Enum)

    // xfer Supply Truck info
    xfer.xferSnapshot(this.m_supplyTruckStateMachine)
    xfer.xferObjectID(refTo(this, 'm_preferredDock'))
    xfer.xferInt(refTo(this, 'm_numberBoxes'))
    xfer.xferBool(refTo(this, 'm_forcePending'))

    // xfer Worker info
    xfer.xferSnapshot(this.m_workerMachine)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

export class WorkerAIUpdate_DozerTaskInfo {
  /** target object ID of task */
  m_targetObjectID: ObjectID = ObjectID.INVALID_ID
  /** logic frame we decided we wanted to do this task */
  m_taskOrderFrame: number = 0
}

export class WorkerAIUpdate_DozerDockPointInfo {
  /** this point has been set and is valid */
  valid: boolean = false
  /** WORLD location */
  location: Coord3D = new Coord3D()
}
