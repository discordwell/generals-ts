// The fallback: people play these rules in rust/ai/src/aiupdate.rs. Change them there. AGENTS.md beside this file says what may change here.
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

// Translated to TypeScript and changed: AIUpdate.cpp and AIUpdate.h.

import { AbleToAttackType, AI, AI_ATTACK_BUILDINGS, AI_CAN_ATTACK, AI_CAN_SEE, AI_IGNORE_INSIGNIFICANT_BUILDINGS, AI_UNFOGGED, AI_VISIONFACTOR_MOOD, AI_VISIONFACTOR_OWNERTYPE, AI_WITHIN_ATTACK_RANGE, AIAttackState, AICommandInterface, AICommandParms, AICommandType, AIDebugOptions, AIFreeToExitType, AIGroup, AIStateMachine, AIStateType, AIUpdateInterface_LocoGoalType, AIUpdateInterface_MAX_WAYPOINTS, AssaultTransportAIInterface, AttackPriorityInfo, AttitudeType, AutoAcquireStates, CanAttackResult, CanEnterType, ClosestPointOnPathInfo, CommandSourceType, Coord2D, Coord3D, CrushSquishTestType, DamageInfo, DamageType, DeliverPayloadAIUpdate, DisabledMaskType, DisabledType, DistanceCalculationType, DozerAIInterface, FAST_AS_POSSIBLE, type FieldParse, FindPositionOptions, FormationID, GameLogicRandomValue, GET_STATE_SLEEP_FRAMES, GuardMode, GuardTargetType, HackInternetAIInterface, HackInternetAIUpdate, ICoord2D, INI, INILoadType, IS_STATE_SLEEP, JetAIUpdate, KindOfType, Locomotor, LocomotorAppearance, LocomotorSet, LocomotorSetType, LocomotorSurfaceType, LocomotorTemplate, LOGICFRAMES_PER_SECOND, MAKE_DISABLED_MASK, MAKE_OBJECT_STATUS_MASK, mixin, ModelConditionFlagType, Module, ModuleData, MoodActionAdjustment, MoodMatrixAction, MoodMatrixParameters, MultiIniFieldParse, NAMEKEY, NameKeyType, Object, ObjectID, ObjectStatusTypes, PartitionFilterPossibleToAttack, PartitionFilterSameMapStatus, Path, PATHFIND_CELL_SIZE_F, PATHFIND_CLOSE_ENOUGH, PathfindLayerEnum, PathfindServicesInterface, PhysicsBehavior, PI, Player, PlayerType, PolygonTrigger, ProneUpdate, type Ref, ref, refTo, Region3D, RTS, SleepyUpdatePhase, sqr, StaticNameKey, stricmp, SupplyTruckAIInterface, TBridgeAttackInfo, Team, TheAutoAcquireEnemiesNames, TheLocomotorSetNames, Thing, ThingTemplate, TurretAI, TurretAIData, TurretTargetType, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeTemplate, Waypoint, WaypointID, WeaponAntiMaskType, WeaponBonusConditionType, WeaponSlotType, WhichTurretType, WorkerAIInterface, Xfer, XferMode, XferType, Large, largeFindAttackPath, LargeOrder, Pro, isPowerForbidden, powerThatArms } from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround

const WAYPOINT_PATH_LIMIT = 1024

const DISABLED_HELD_MASK = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)
const OBJECT_STATUS_AIRBORNE_TARGET_MASK = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_AIRBORNE_TARGET)

const key_AIUpdateInterface = new StaticNameKey('AIUpdateInterface')

// Local variables of functions that run each frame. None of these functions is entered again before it is done with them.
const pointOnPath = new ClosestPointOnPathInfo()
const distanceToGoal_goalPos = new Coord3D()
const vectorToOther = new Coord2D()
const otherVel = new Coord3D()
const doLocomotor_blocked = ref(false)
const doLocomotor_goalPos = new Coord3D()

export class AIUpdateModuleData extends UpdateModuleData {
  m_locomotorTemplates: Map<LocomotorSetType, (LocomotorTemplate | null)[]> = new Map()
  m_turretData: (TurretAIData | null)[] = [null, null]
  m_moodAttackCheckRate: number = LOGICFRAMES_PER_SECOND * 2
  m_forbidPlayerCommands: boolean = false
  m_turretsLinked: boolean = false
  m_autoAcquireEnemiesWhenIdle: number = 0
  override destroy(): void {
    for (const td of this.m_turretData) td?.destroy()
    super.destroy()
  }
  override isAiModuleData(): boolean { return true }
  findLocomotorTemplateVector(t: LocomotorSetType): (LocomotorTemplate | null)[] | null { return this.m_locomotorTemplates.get(t) ?? null }
  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(AIUpdateModuleData_dataFieldParse)
  }
  static parseLocomotorSet(ini: INI, instance: ThingTemplate): void {
    const self = instance.friend_getAIModuleInfo()
    if (!self) throw new Error('INI_INVALID_DATA: a locomotor for an object without an AIUpdate block')

    const set = INI.scanIndexList(ini.getNextToken(), TheLocomotorSetNames) as LocomotorSetType
    // operator[] of std::map makes an empty vector for a set that is not there yet.
    let templates = self.m_locomotorTemplates.get(set)
    if (!templates) self.m_locomotorTemplates.set(set, templates = [])
    if (templates.length !== 0 && ini.getLoadType() !== INILoadType.INI_LOAD_CREATE_OVERRIDES) throw new Error('INI_INVALID_DATA: re-specifying a LocomotorSet is no longer allowed')

    templates.length = 0
    for (let locoName: string | null = ini.getNextToken(); locoName !== null; locoName = ini.getNextTokenOrNull()) {
      if (locoName === '' || stricmp(locoName, 'None') === 0) continue

      const locoKey = NAMEKEY(locoName)
      const lt = G.TheLocomotorStore!.findLocomotorTemplate(locoKey)
      if (!lt) throw new Error(`INI_INVALID_DATA: Locomotor ${locoName} not found!`)
      templates.push(lt)
    }
  }
  static parseTurret(ini: INI, instance: unknown, store: Ref<TurretAIData | null>): void {
    if (store.value) throw new Error('INI_INVALID_DATA: only one turret to a customer, for now')

    const td = new TurretAIData()
    ini.initFromINIMultiProc(td, TurretAIData.buildFieldParse)
    store.value = td
  }
}

const AIUpdateModuleData_dataFieldParse: readonly FieldParse<AIUpdateModuleData>[] = [
  ['Turret', AIUpdateModuleData.parseTurret, null, 'm_turretData.0'],
  ['AltTurret', AIUpdateModuleData.parseTurret, null, 'm_turretData.1'],
  ['AutoAcquireEnemiesWhenIdle', INI.parseBitString32, TheAutoAcquireEnemiesNames, 'm_autoAcquireEnemiesWhenIdle'],
  ['MoodAttackCheckRate', INI.parseDurationUnsignedInt, null, 'm_moodAttackCheckRate'],
  ['ForbidPlayerCommands', INI.parseBool, null, 'm_forbidPlayerCommands'],
  ['TurretsLinked', INI.parseBool, null, 'm_turretsLinked'],
  [null, null, null, 0],
]

const key_DeliverPayloadAIUpdate = new StaticNameKey('DeliverPayloadAIUpdate')
const key_HackInternetAIUpdate = new StaticNameKey('HackInternetAIUpdate')
const proneModuleKey = new StaticNameKey('ProneUpdate')

/** The static variables of evaluateMoraleBonus. They are undefined until its first call. */
export const evaluateMoraleBonus_statics = {
  nationalismTemplate: undefined as UpgradeTemplate | null | undefined,
  fanaticismTemplate: undefined as UpgradeTemplate | null | undefined,
}

const ignoringStealth = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH)

/**
 * If you were retaliating and ordered to enter guard mode, the state needs to be cleared before doing so or else we leave the state too late
 * and clear data AFTER we go into the new guard mode causing units to move to zero (bottom left corner).
 */
function clearGuardRetaliate(state: AIStateMachine | null): void {
  if (state && state.getCurrentStateID() === AIStateType.AI_GUARD_RETALIATE) {
    state.clear()
  }
}

export interface AIUpdateInterface extends AICommandInterface {}
export class AIUpdateInterface extends UpdateModule implements AICommandInterface {
  m_priorWaypointID: number = 0xfacade
  m_currentWaypointID: number = 0xfacade
  m_stateMachine: AIStateMachine | null = null
  m_nextEnemyScanTime: number = 0
  m_currentVictimID: ObjectID = ObjectID.INVALID_ID
  m_desiredSpeed: number = FAST_AS_POSSIBLE
  m_lastCommandSource: CommandSourceType = CommandSourceType.CMD_FROM_AI
  m_guardMode: GuardMode = GuardMode.GUARDMODE_NORMAL
  m_guardTargetType: (GuardTargetType)[] = [GuardTargetType.GUARDTARGET_NONE, GuardTargetType.GUARDTARGET_NONE]
  m_locationToGuard: Coord3D = new Coord3D()
  m_objectToGuard: ObjectID = ObjectID.INVALID_ID
  m_areaToGuard: PolygonTrigger | null = null
  m_attackInfo: AttackPriorityInfo | null = null
  /** Read from a saved game, looked up in loadPostProcess. */
  m_xferAttackInfoName = ''
  m_waypointQueue: (Coord3D)[] = Array.from({ length: AIUpdateInterface_MAX_WAYPOINTS }, () => new Coord3D())
  m_waypointCount: number = 0
  m_waypointIndex: number = 0
  m_completedWaypoint: Waypoint | null = null
  m_path: Path | null = null
  m_requestedVictimID: ObjectID = ObjectID.INVALID_ID
  m_requestedDestination: Coord3D = new Coord3D()
  m_requestedDestination2: Coord3D = new Coord3D()
  m_pathTimestamp: number = 0
  m_ignoreObstacleID: ObjectID = ObjectID.INVALID_ID
  m_pathExtraDistance: number = 0
  m_pathfindGoalCell: ICoord2D = new ICoord2D(-1, -1)
  m_pathfindCurCell: ICoord2D = new ICoord2D(-1, -1)
  m_blockedFrames: number = 0
  /** Not in the C++: for how many frames it has stood blocked on one spot, and where. See goesThroughWhoeverBarsIt(). Not saved: behind a load the minute begins anew. */
  private m_wedgedFrames: number = 0
  private readonly m_wedgedAt: Coord3D = new Coord3D()
  m_curMaxBlockedSpeed: number = 0
  m_bumpSpeedLimit: number = FAST_AS_POSSIBLE
  m_ignoreCollisionsUntil: number = 0
  m_queueForPathFrame: number = 0
  m_finalPosition: Coord3D = new Coord3D()
  m_repulsor1: ObjectID = ObjectID.INVALID_ID
  m_repulsor2: ObjectID = ObjectID.INVALID_ID
  m_nextGoalPathIndex: number = -1
  m_moveOutOfWay1: ObjectID = ObjectID.INVALID_ID
  m_moveOutOfWay2: ObjectID = ObjectID.INVALID_ID
  m_locomotorSet: LocomotorSet = new LocomotorSet()
  m_curLocomotor: Locomotor | null = null
  m_curLocomotorSet: LocomotorSetType = LocomotorSetType.LOCOMOTORSET_INVALID
  m_locomotorGoalType: AIUpdateInterface_LocoGoalType = AIUpdateInterface_LocoGoalType.NONE
  m_locomotorGoalData: Coord3D = new Coord3D()
  m_turretAI: (TurretAI | null)[] = [null, null]
  /** Only saved: turrets that take turns are compiled out of the original (INTER_TURRET_DELAY). */
  m_turretSyncFlag: WhichTurretType = WhichTurretType.TURRET_INVALID
  m_attitude: AttitudeType = AttitudeType.AI_NORMAL
  m_nextMoodCheckTime: number = 0
  m_crateCreated: ObjectID = ObjectID.INVALID_ID
  m_tmpInt: number = 0
  /** Only saved: the original moves on to m_finalPosition while this is true, and nothing ever makes it true. */
  m_doFinalPosition: boolean = false
  m_waitingForPath: boolean = false
  /** In a large battle: what the last order to a group has given this unit */
  m_largeOrder: LargeOrder | null = null
  m_isAttackPath: boolean = false
  m_isFinalGoal: boolean = false
  m_isApproachPath: boolean = false
  m_isSafePath: boolean = false
  m_movementComplete: boolean = false
  m_isMoving: boolean = false
  m_isBlocked: boolean = false
  m_isBlockedAndStuck: boolean = false
  m_upgradedLocomotors: boolean = false
  m_canPathThroughUnits: boolean = false
  m_randomlyOffsetMoodCheck: boolean = false
  m_isAiDead: boolean = false
  m_isRecruitable: boolean = true // Things default to being recruitable.
  m_executingWaypointQueue: boolean = false
  m_allowedToChase: boolean = false
  m_isInUpdate: boolean = false
  m_fixLocoInPostProcess: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
      const data = this.getAIUpdateModuleData()!.m_turretData[i]
      if (data) this.m_turretAI[i] = new TurretAI(this.getObject(), data, i as WhichTurretType)
    }

    // A constructor of the C++ calls its own class's virtual functions, not those of the classes that inherit from it.
    AIUpdateInterface.prototype.chooseLocomotorSet.call(this, LocomotorSetType.LOCOMOTORSET_NORMAL)

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }
  override destroy(): void {
    this.m_locomotorSet.clear()
    this.m_curLocomotor = null

    if (this.m_stateMachine) {
      this.m_stateMachine.halt()
      this.m_stateMachine.Release_Ref()
    }

    for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
      this.m_turretAI[i]?.destroy()
      this.m_turretAI[i] = null
    }
    this.m_stateMachine = null

    // destroyPath(), with this class's own setLocomotorGoalNone(): a destructor of the C++ calls no virtual function of a class that inherits from it.
    this.m_path?.destroy()
    this.m_path = null
    this.m_waitingForPath = false
    this.m_isAttackPath = false
    AIUpdateInterface.prototype.setLocomotorGoalNone.call(this)

    this.m_locomotorSet.destroy()
    super.destroy()
  }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AIUpdateInterface(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return key_AIUpdateInterface.key() }
  override crc(xfer: Xfer | null): void {
    super.crc(xfer)

    this.xfer(xfer)
  }
  override xfer(xfer: Xfer | null): void {
    const x = xfer!

    const currentVersion = 4
    const version = ref<number>(currentVersion)
    x.xferVersion(version, currentVersion)

    super.xfer(x)

    x.xferUnsignedInt(refTo(this, 'm_priorWaypointID'))
    x.xferUnsignedInt(refTo(this, 'm_currentWaypointID'))
    x.xferSnapshot(this.m_stateMachine)
    x.xferBool(refTo(this, 'm_isAiDead'))
    x.xferBool(refTo(this, 'm_isRecruitable'))

    x.xferUnsignedInt(refTo(this, 'm_nextEnemyScanTime'))
    x.xferObjectID(refTo(this, 'm_currentVictimID'))
    x.xferReal(refTo(this, 'm_desiredSpeed'))
    x.xferUser_Ref(refTo(this, 'm_lastCommandSource'), XferType.Enum)
    x.xferUser_Ref(refTo(this.m_guardTargetType, 0), XferType.Enum)
    x.xferUser_Ref(refTo(this.m_guardTargetType, 1), XferType.Enum)
    // The C++ hands over the whole array a second time, but from its second element on, and so reaches into m_locationToGuard behind it.
    x.xferUser_Ref(refTo(this.m_guardTargetType, 1), XferType.Enum)
    x.xferUser_Ref(refTo(this.m_locationToGuard, 'x'), XferType.Real)
    x.xferCoord3D(this.m_locationToGuard)

    x.xferObjectID(refTo(this, 'm_objectToGuard'))

    const triggerName = ref('')
    if (this.m_areaToGuard) triggerName.value = this.m_areaToGuard.getTriggerName()
    x.xferAsciiString(triggerName)
    if (x.getXferMode() === XferMode.XFER_LOAD) {
      if (triggerName.value !== '') {
        this.m_areaToGuard = G.TheTerrainLogic!.getTriggerAreaByName(triggerName.value)
      }
    }

    const attackName = ref('')
    if (this.m_attackInfo) attackName.value = this.m_attackInfo.getName()
    x.xferAsciiString(attackName)
    if (x.getXferMode() === XferMode.XFER_LOAD) {
      // The original looks it up here, before the script engine is loaded, and finds the default one.
      this.m_xferAttackInfoName = attackName.value
      this.m_attackInfo = null
    }

    x.xferInt(refTo(this, 'm_waypointCount'))
    if (this.m_waypointCount < 0 || this.m_waypointCount > AIUpdateInterface_MAX_WAYPOINTS) {
      throw new Error('SC_INVALID_DATA')
    }
    for (let i = 0; i < this.m_waypointCount; i++) {
      x.xferCoord3D(this.m_waypointQueue[i]!)
    }
    x.xferInt(refTo(this, 'm_waypointIndex'))
    x.xferBool(refTo(this, 'm_executingWaypointQueue'))

    const id = ref<number>(WaypointID.INVALID_WAYPOINT_ID)
    if (this.m_completedWaypoint) {
      id.value = this.m_completedWaypoint.getID()
    }
    x.xferUnsignedInt(id)
    if (x.getXferMode() === XferMode.XFER_LOAD) {
      this.m_completedWaypoint = G.TheTerrainLogic!.getWaypointByID(id.value)
    }

    x.xferBool(refTo(this, 'm_waitingForPath'))
    const gotPath = ref(this.m_path !== null)
    x.xferBool(gotPath)
    if (x.getXferMode() === XferMode.XFER_LOAD) {
      if (gotPath.value) {
        this.m_path = Path.newInstance()
      }
    }
    if (gotPath.value) {
      x.xferSnapshot(this.m_path)
    }
    x.xferObjectID(refTo(this, 'm_requestedVictimID'))
    x.xferCoord3D(this.m_requestedDestination)
    x.xferCoord3D(this.m_requestedDestination2)

    x.xferObjectID(refTo(this, 'm_ignoreObstacleID'))
    x.xferReal(refTo(this, 'm_pathExtraDistance'))
    x.xferICoord2D(this.m_pathfindGoalCell)
    x.xferICoord2D(this.m_pathfindCurCell)

    x.xferUnsignedInt(refTo(this, 'm_ignoreCollisionsUntil'))
    x.xferUnsignedInt(refTo(this, 'm_queueForPathFrame'))
    x.xferCoord3D(this.m_finalPosition)
    x.xferBool(refTo(this, 'm_doFinalPosition'))
    x.xferBool(refTo(this, 'm_isAttackPath'))
    x.xferBool(refTo(this, 'm_isFinalGoal'))
    x.xferBool(refTo(this, 'm_isApproachPath'))
    x.xferBool(refTo(this, 'm_isSafePath'))
    x.xferBool(refTo(this, 'm_movementComplete'))
    x.xferBool(refTo(this, 'm_isSafePath'))
    x.xferBool(refTo(this, 'm_upgradedLocomotors'))
    x.xferBool(refTo(this, 'm_canPathThroughUnits'))
    x.xferBool(refTo(this, 'm_randomlyOffsetMoodCheck'))
    x.xferObjectID(refTo(this, 'm_repulsor1'))
    x.xferObjectID(refTo(this, 'm_repulsor2'))

    if (version.value < 3) {
      const lastFrameMoved = ref(0)
      x.xferInt(lastFrameMoved)
    }

    x.xferObjectID(refTo(this, 'm_moveOutOfWay1'))
    x.xferObjectID(refTo(this, 'm_moveOutOfWay2'))

    if (x.getXferMode() === XferMode.XFER_LOAD && version.value < 4) {
      const setName = ref('')
      if (this.m_curLocomotorSet > LocomotorSetType.LOCOMOTORSET_INVALID && this.m_curLocomotorSet < LocomotorSetType.LOCOMOTORSET_COUNT) setName.value = TheLocomotorSetNames[this.m_curLocomotorSet as number]!

      x.xferAsciiString(setName)

      if (setName.value !== '') this.m_curLocomotorSet = INI.scanIndexList(setName.value, TheLocomotorSetNames) as LocomotorSetType

      this.m_fixLocoInPostProcess = true
    } else {
      if (x.getXferMode() === XferMode.XFER_LOAD) {
        // our ctor choose a NORMAL set for us. it's simpler to simply clear out whatever we have here and allow
        // xferSelfAndCurLocoPtr() to continue to require a pristine, empty set. (srj)
        this.m_locomotorSet.clear()
        this.m_curLocomotor = null
      }
      this.m_locomotorSet.xferSelfAndCurLocoPtr(x, refTo(this, 'm_curLocomotor'))
      x.xferUser_Ref(refTo(this, 'm_curLocomotorSet'), XferType.Enum)
    }

    x.xferUser_Ref(refTo(this, 'm_locomotorGoalType'), XferType.Enum)
    x.xferCoord3D(this.m_locomotorGoalData)

    for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
      if (this.m_turretAI[i]) {
        x.xferSnapshot(this.m_turretAI[i]!)
      }
    }
    x.xferUser_Ref(refTo(this, 'm_turretSyncFlag'), XferType.Enum)
    x.xferUser_Ref(refTo(this, 'm_attitude'), XferType.Enum)

    x.xferUnsignedInt(refTo(this, 'm_nextMoodCheckTime'))
    if (version.value === 1) {
      // surrender + demoralize
      const demoralizedFramesLeft = ref(0)
      x.xferUnsignedInt(demoralizedFramesLeft)
      const surrenderedFramesLeft = ref(0)
      const surrenderedPlayerIndex = ref(0)
      x.xferUnsignedInt(surrenderedFramesLeft)
      x.xferInt(surrenderedPlayerIndex)
    } else if (version.value === 2) {
      // demoralize only
      const tmp0 = ref(0)
      x.xferUnsignedInt(tmp0)
    }

    x.xferObjectID(refTo(this, 'm_crateCreated'))
    if (version.value < 3) {
      const repulsorCountdown = ref(0)
      x.xferInt(repulsorCountdown)
    }
    if (Large.on) {
      const hasOrder = ref(this.m_largeOrder !== null)
      x.xferBool(hasOrder)
      if (hasOrder.value) (this.m_largeOrder ??= new LargeOrder()).xfer(x)
    }
  }
  override loadPostProcess(): void {
    super.loadPostProcess()

    if (this.m_xferAttackInfoName !== '') {
      this.m_attackInfo = G.TheScriptEngine!.getAttackInfo(this.m_xferAttackInfoName)
      this.m_xferAttackInfoName = ''
    }

    if (this.m_fixLocoInPostProcess && this.m_curLocomotorSet !== LocomotorSetType.LOCOMOTORSET_INVALID) {
      this.m_fixLocoInPostProcess = false

      const lst = this.m_curLocomotorSet
      // Set the current to invalid, because chooseLocomotorSet aborts if it is already set to the desired value.
      this.m_curLocomotorSet = LocomotorSetType.LOCOMOTORSET_INVALID
      this.chooseLocomotorSet(lst)
    }

    if (!this.isMoving()) {
      this.m_pathfindGoalCell.x = -1
      this.m_pathfindGoalCell.y = -1
      G.TheAI!.pathfinder()!.updateGoal(this.getObject(), this.getObject()!.getPosition(), this.getObject()!.getLayer())
      this.m_pathfindCurCell.x = -1
      this.m_pathfindCurCell.y = -1
      G.TheAI!.pathfinder()!.updatePos(this.getObject(), this.getObject()!.getPosition())
    } else {
      if (this.m_pathfindGoalCell.x >= 0 && this.m_pathfindGoalCell.y >= 0) {
        const goalPos = new Coord3D()
        goalPos.x = fround(fround(this.m_pathfindGoalCell.x * PATHFIND_CELL_SIZE_F) + fround(PATHFIND_CELL_SIZE_F * 0.5))
        goalPos.y = fround(fround(this.m_pathfindGoalCell.y * PATHFIND_CELL_SIZE_F) + fround(PATHFIND_CELL_SIZE_F * 0.5))
        this.m_pathfindGoalCell.x = -1
        this.m_pathfindGoalCell.y = -1
        G.TheAI!.pathfinder()!.updateGoal(this.getObject(), goalPos, this.getObject()!.getLayer())
      }
    }

    // The queue of the pathfinder is not saved. In the original a unit that waits for its path gets none after loading.
    if (this.m_waitingForPath && this.m_queueForPathFrame === 0) G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  getAIUpdateModuleData(): AIUpdateModuleData | null { return this.getModuleData() as AIUpdateModuleData | null }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AIUpdateModuleData.buildFieldParse)
    return data
  }
  privateMoveToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (!RTS.GENERALS && !this.isIdle() && cmdSource === CommandSourceType.CMD_FROM_AI) {
      // Our state could be the source of this command, so move for 20 seconds.
      this.setGoalPositionClipped(pos, cmdSource)
      this.m_blockedFrames = 0
      this.m_isBlocked = false
      this.m_isBlockedAndStuck = false
      this.getStateMachine()!.setTemporaryState(AIStateType.AI_MOVE_TO, LOGICFRAMES_PER_SECOND * 20)
    } else {
      this.getStateMachine()!.clear()
      this.setGoalPositionClipped(pos, cmdSource)
      this.m_blockedFrames = 0
      this.m_isBlocked = false
      this.m_isBlockedAndStuck = false
      this.setLastCommandSource(cmdSource)
      this.getStateMachine()!.setState(AIStateType.AI_MOVE_TO)
    }
  }
  privateMoveToObject(obj: Object | null, cmdSource: CommandSourceType): void {
    if (this.m_isAiDead) return

    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(obj)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_MOVE_TO)
  }
  privateMoveToAndEvacuate(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setGoalPositionClipped(pos, cmdSource)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)

    this.m_stateMachine!.setState(AIStateType.AI_MOVE_AND_EVACUATE)
  }
  privateMoveToAndEvacuateAndExit(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setGoalPositionClipped(pos, cmdSource)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)

    const dp = this.getObject()!.findUpdateModule(key_DeliverPayloadAIUpdate.key()) as DeliverPayloadAIUpdate | null
    if (dp) {
      dp.deliverPayloadViaModuleData(pos)
    } else {
      this.getStateMachine()!.setState(AIStateType.AI_MOVE_AND_EVACUATE_AND_EXIT)
    }
  }
  privateIdle(cmdSource: CommandSourceType): void {
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setState(AIStateType.AI_IDLE)
    this.setLastCommandSource(cmdSource)

    const contain = this.getObject()!.getContain()
    if (contain) {
      const items = contain.getContainedItemsList()
      if (items) {
        for (const obj of items) {
          const ai = obj ? obj.getAI() : null
          if (ai) ai.aiIdle(cmdSource)
        }
      }
    }
  }
  privateTightenToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(null)
    this.setGoalPositionClipped(pos, cmdSource)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_MOVE_AND_TIGHTEN)
  }
  privateFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(way)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS)
  }
  privateFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(way)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_TEAM)
  }
  privateFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(way)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT)
  }
  privateFollowWaypointPathAsTeamExact(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(way)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT)
  }
  privateFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType, exitProduction: boolean): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()

    if (path!.length > 0) {
      const goal = path![path!.length - 1]!.clone()
      this.getStateMachine()!.setGoalPosition(goal)
    }
    this.getStateMachine()!.setGoalPath(path)

    this.setLastCommandSource(cmdSource)

    this.ignoreObstacle(ignoreObject)

    this.getStateMachine()!.setState(exitProduction ? AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH : AIStateType.AI_FOLLOW_PATH)
  }
  privateFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    // We're adding a dynamic waypoint!
    const effectivelyMoving = this.isMoving() || this.isWaitingForPath()

    if (this.getAIStateType() === AIStateType.AI_FOLLOW_PATH && this.getStateMachine()!.getGoalPathSize() > 0 && effectivelyMoving) {
      // We already have a path, so simply add the point to the end of it!
      this.getStateMachine()!.addToGoalPath(pos)
    } else if (effectivelyMoving) {
      // Our unit is moving to a point already so simply add our waypoint after that point and convert it to a waypoint command!
      this.privateFollowPath([this.getGoalPosition()!.clone(), pos!.clone()], null, cmdSource, false)
    } else {
      // Hopefully we're idle or doing something that doesn't require movement.
      this.privateFollowPath([pos!.clone()], null, cmdSource, false)
    }
  }
  privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (!victim) {
      // Hard to kill em if they're already dead.  jba
      return
    }

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(victim)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_ATTACK_OBJECT)

    // do this after setting it as the current state, as the max-shots-to-fire is reset in AttackState::onEnter()
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (!victim) {
      return
    }

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(victim)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FORCE_ATTACK_OBJECT)

    // as in privateAttackObject
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateGuardRetaliate(victim: Object | null, pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (!victim) {
      return
    }

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(victim)
    this.setGoalPositionClipped(pos, cmdSource)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_GUARD_RETALIATE)

    // as in privateAttackObject
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateAttackTeam(team: Team | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalTeam(team)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_ATTACK_SQUAD)

    // as in privateAttackObject
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const localPos = pos!.clone()

    // hack for disarming stuff. if we attack a position, but have a "continue range" for the weapon, try to find a suitable object to attack first.
    let weapon = this.getObject()!.getCurrentWeapon()
    const continueRange = weapon ? weapon.getContinueAttackRange() : 0
    if (continueRange > 0) {
      // set this bit so we can find the mine to go target, even if stealthed. (srj)
      this.getObject()!.setStatus(ignoringStealth)
      const filterAttack = new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, this.getObject(), cmdSource)
      const filterMapStatus = new PartitionFilterSameMapStatus(this.getObject())
      const filters = [filterAttack, filterMapStatus, null]
      const victim = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(localPos, continueRange, DistanceCalculationType.FROM_CENTER_2D, filters)
      this.getObject()!.clearStatus(ignoringStealth)

      if (victim) {
        this.aiAttackObject(victim, maxShotsToFire, cmdSource)
        return
      } else {
        // limit 'em to one shot, and fall thru.
        maxShotsToFire = 1
      }
    }

    // if it's a contact weapon, we must be able to path to the target pos. if not, find a spot close by.
    // A closed fault: who is told to blow himself up at a wall looks for a better place first, although he stands there.
    if (weapon && weapon.isContactWeapon() && !(Pro.repairs && weapon.isWithinAttackRange_Object_Coord3D(this.getObject(), localPos)) && !this.isPathAvailable(localPos)) {
      const fpOptions = new FindPositionOptions()
      fpOptions.minRadius = 0
      fpOptions.maxRadius = 100
      fpOptions.sourceToPathToDest = this.getObject() // This makes it find a place forWhom can get to.
      const tmp = new Coord3D()
      if (G.ThePartitionManager!.findPositionAround(localPos, fpOptions, tmp)) localPos.set(tmp)
    }

    this.getStateMachine()!.clear()
    this.destroyPath()
    this.setGoalPositionClipped(localPos, cmdSource)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_ATTACK_POSITION)

    // If we are attacking a location, we need to be able to move up to it properly.
    // When this isn't set, the move aborts before getting into firing range, thus deadlocks.
    this.getStateMachine()!.setGoalObject(null)

    // as in privateAttackObject
    weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (this.m_isAiDead || !this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setGoalPositionClipped(pos, cmdSource)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_ATTACK_MOVE_TO)

    // as in privateAttackObject
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateAttackFollowWaypointPath(way: Waypoint | null, maxShotsToFire: number, asTeam: boolean, cmdSource: CommandSourceType): void {
    if (this.m_isAiDead || !this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(way)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(asTeam ? AIStateType.AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM : AIStateType.AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS)

    // as in privateAttackObject
    const weapon = this.getObject()!.getCurrentWeapon()
    if (weapon) weapon.setMaxShotCount(maxShotsToFire)
  }
  privateHunt(cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_HUNT)
  }
  privateRepair(obj: Object | null, cmdSource: CommandSourceType): void {
    // there is no "default" way for generic objects to repair each other
  }
  privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void {
    // there is no "default" way for generic objects to resume construction
  }
  privateGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void {
    // sanity, if we can't get healed from here get outta here
    if (!G.TheActionManager!.canGetHealedAt(this.getObject(), healDepot, cmdSource)) return

    this.aiEnter(healDepot, cmdSource)
  }
  privateGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void {
    // sanity, if we can't get repaired from here get out of here
    if (!G.TheActionManager!.canGetRepairedAt(this.getObject(), repairDepot, cmdSource)) return

    this.aiDock(repairDepot, cmdSource)
  }
  privateEnter(obj: Object | null, cmdSource: CommandSourceType): void {
    const me = this.getObject()!
    if (!me.isMobile()) return

    if (G.TheActionManager!.canEnterObject(me, obj, cmdSource, CanEnterType.DONT_CHECK_CAPACITY)) {
      this.getStateMachine()!.clear()
      this.getStateMachine()!.setGoalObject(obj)
      this.setLastCommandSource(cmdSource)
      this.getStateMachine()!.setState(AIStateType.AI_ENTER)
    }
  }
  privateDock(obj: Object | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(obj)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_DOCK)
  }
  privateExit(objectToExit: Object | null, cmdSource: CommandSourceType): void {
    const us = this.getObject()!
    if (!objectToExit) {
      objectToExit = us.getContainedBy()
    }

    if (!objectToExit) return

    // A closed fault: whoever leaves something that he is not in is put to its door.
    if (Pro.repairs && cmdSource === CommandSourceType.CMD_FROM_PLAYER && !objectToExit.getContain()?.getContainedItemsList()?.includes(us)) return

    if (objectToExit.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return

    // we must go thru this state (rather than calling exitObjectViaDoor directly!), because a few containers might need to delay to allow
    // us to exit (eg, Chinooks must land), meaning we might have to wait a bit.
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(objectToExit)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_EXIT)
  }
  privateExitInstantly(objectToExit: Object | null, cmdSource: CommandSourceType): void {
    const us = this.getObject()!
    if (!objectToExit) {
      objectToExit = us.getContainedBy()
    }

    if (!objectToExit) return

    // A closed fault: whoever leaves something that he is not in is put to its door.
    if (Pro.repairs && cmdSource === CommandSourceType.CMD_FROM_PLAYER && !objectToExit.getContain()?.getContainedItemsList()?.includes(us)) return

    if (objectToExit.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return

    // as in privateExit
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(objectToExit)
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_EXIT_INSTANTLY)
  }
  privateEvacuate(exposeStealthUnits: number, cmdSource: CommandSourceType): void {
    if (this.getObject()!.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return

    const contain = this.getObject()!.getContain()
    if (contain) {
      if (exposeStealthUnits) {
        contain.markAllPassengersDetected()
      }
      contain.orderAllPassengersToExit(cmdSource, false)
    }
  }
  privateEvacuateInstantly(exposeStealthUnits: number, cmdSource: CommandSourceType): void {
    if (this.getObject()!.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return

    const contain = this.getObject()!.getContain()
    if (contain) {
      if (exposeStealthUnits) {
        contain.markAllPassengersDetected()
      }
      contain.orderAllPassengersToExit(cmdSource, true)
    }
  }
  privateExecuteRailedTransport(cmdSource: CommandSourceType): void {
    // there is no default implementation for this
  }
  privateGoProne(damageInfo: DamageInfo | null, cmdSource: CommandSourceType): void {
    const proneModule = this.getObject()!.findUpdateModule(proneModuleKey.key()) as ProneUpdate | null

    if (proneModule) proneModule.goProne(damageInfo)
  }
  privateGuardTunnelNetwork(guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    this.m_guardMode = guardMode

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_GUARD_TUNNEL_NETWORK)
  }
  privateGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    if (this.m_guardTargetType[1] === GuardTargetType.GUARDTARGET_NONE) {
      this.m_guardTargetType[1] = GuardTargetType.GUARDTARGET_LOCATION
    } else {
      this.m_guardTargetType[0] = GuardTargetType.GUARDTARGET_LOCATION
    }
    const adjPos = pos!.clone()
    if (cmdSource === CommandSourceType.CMD_FROM_PLAYER) {
      // Clip to playable area.
      const r = new Region3D()
      G.TheTerrainLogic!.getExtent(r)
      if (!r.isInRegionNoZ(adjPos)) adjPos.set(G.TheTerrainLogic!.findClosestEdgePoint(adjPos))
    }
    this.m_locationToGuard.set(adjPos)
    this.m_guardMode = guardMode

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_GUARD)
  }
  privateGuardObject(objectToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    // The reference's repair: a stored command can name an object that is gone.
    if (!objectToGuard) return

    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    if (this.m_guardTargetType[1] === GuardTargetType.GUARDTARGET_NONE) {
      this.m_guardTargetType[1] = GuardTargetType.GUARDTARGET_OBJECT
    } else {
      this.m_guardTargetType[0] = GuardTargetType.GUARDTARGET_OBJECT
    }
    this.m_guardMode = guardMode
    this.m_objectToGuard = objectToGuard.getID()

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_GUARD)
  }
  privateGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    if (this.m_guardTargetType[1] === GuardTargetType.GUARDTARGET_NONE) {
      this.m_guardTargetType[1] = GuardTargetType.GUARDTARGET_AREA
    } else {
      this.m_guardTargetType[0] = GuardTargetType.GUARDTARGET_AREA
    }
    this.m_areaToGuard = areaToGuard
    this.m_guardMode = guardMode

    const pos = new Coord3D()
    this.m_areaToGuard!.getCenterPoint(pos)
    this.m_locationToGuard.set(pos)
    this.m_objectToGuard = ObjectID.INVALID_ID // just in case.
    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_GUARD)
  }
  privateAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    this.m_areaToGuard = areaToGuard

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_ATTACK_AREA)
  }
  privateHackInternet(cmdSource: CommandSourceType): void {
    // We need to be able to hack in containers, so nobody asks isMobile() here.
    if (RTS.GENERALS && !this.getObject()!.isMobile()) return
    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)

    const ai = this.getObject()!.findUpdateModule(key_HackInternetAIUpdate.key()) as HackInternetAIUpdate | null
    if (ai) {
      ai.hackInternet()
    }
  }
  privateFaceObject(target: Object | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(target)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FACE_OBJECT)
  }
  privateFacePosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setGoalPositionClipped(pos, cmdSource)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_FACE_POSITION)
  }
  privateRappelInto(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(target)
    this.setGoalPositionClipped(pos, cmdSource)
    this.m_blockedFrames = 0
    this.m_isBlocked = false
    this.m_isBlockedAndStuck = false
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_RAPPEL_INTO)
  }
  privateCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    if (this.getObject()!.getContain()) {
      this.getObject()!.getContain()!.removeAllContained(false)
    }
  }
  privateWander(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setGoalWaypoint(way)
    this.getStateMachine()!.setState(AIStateType.AI_WANDER)
  }
  privateWanderInPlace(cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_WANDER_IN_PLACE)
  }
  privatePanic(way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setGoalWaypoint(way)
    this.getStateMachine()!.setState(AIStateType.AI_PANIC)
  }
  privateBusy(cmdSource: CommandSourceType): void {
    this.getStateMachine()!.clear()
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(AIStateType.AI_BUSY)
  }
  privateMoveAwayFromUnit(unit: Object | null, cmdSource: CommandSourceType): void {
    if (this.isAiInDeadState() || !this.getObject()!.isMobile() || !this.isAllowedToMoveAwayFromUnit()) {
      return
    }

    // The reference's repair: a stored command can name an object that is gone.
    if (!unit) return

    const id = unit.getID()
    if (this.m_stateMachine!.getTemporaryState() === AIStateType.AI_MOVE_OUT_OF_THE_WAY) {
      if (this.m_moveOutOfWay1 === id) {
        if (this.m_isBlocked) {
          this.setIgnoreCollisionTime(LOGICFRAMES_PER_SECOND * 2) // cheat for 2 seconds.
        }
        return
      }
      if (this.m_moveOutOfWay2 === id) {
        if (this.m_isBlocked) {
          this.setIgnoreCollisionTime(LOGICFRAMES_PER_SECOND * 2) // cheat for 2 seconds.
        }
        return
      }
    }
    this.m_moveOutOfWay2 = this.m_moveOutOfWay1
    this.m_moveOutOfWay1 = id
    const obj2 = G.TheGameLogic!.findObjectByID(this.m_moveOutOfWay2)
    let path2: Path | null = null
    if (obj2 && obj2.getAI()) {
      path2 = obj2.getAI()!.getPath()
    }

    let unitPath: Path | null = null
    if (unit.getAI()) {
      unitPath = unit.getAI()!.getPath()
    }
    if (unitPath === null) return
    let newPath = G.TheAI!.pathfinder()!.getMoveAwayFromPath(this.getObject(), unit, unitPath, obj2, path2)
    if (newPath === null && !this.canPathThroughUnits()) {
      this.setCanPathThroughUnits(true)
      newPath = G.TheAI!.pathfinder()!.getMoveAwayFromPath(this.getObject(), unit, unitPath, obj2, path2)
    }

    if (newPath) {
      this.destroyPath()
      this.m_path = newPath
      this.wakeUpNow()
      this.m_stateMachine!.setTemporaryState(AIStateType.AI_MOVE_OUT_OF_THE_WAY, 10 * LOGICFRAMES_PER_SECOND)
      if (this.m_path) {
        // If I don't collide with things, I don't need to tell them to get out of the way
        if (!this.getObject()!.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) G.TheAI!.pathfinder()!.moveAllies(this.getObject(), this.m_path)
      }
    }
  }
  override getAIUpdateInterface(): AIUpdateInterface | null { return this }
  /** Disabled conditions to process (AI will still process held status) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLED_HELD_MASK }
  getDozerAIInterface(): DozerAIInterface | null { return null }
  getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return null }
  getWorkerAIInterface(): WorkerAIInterface | null { return null }
  getHackInternetAIInterface(): HackInternetAIInterface | null { return null }
  getAssaultTransportAIInterface(): AssaultTransportAIInterface | null { return null }
  getJetAIUpdate(): JetAIUpdate | null { return null }
  /** Catch up with the rest of the team. */
  joinTeam(): void {
    // the dead don't listen very well
    if (this.isAiInDeadState()) return

    if (!this.getObject()!.isMobile()) return

    this.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalWaypoint(null)
    const obj = this.getObject()!
    let other: Object | null = null
    const team = obj.getTeam()!
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const anObj = iter.cur()
      if (!anObj) continue
      if (obj === anObj) continue // it's us.
      if (anObj.getAI()) {
        if (!anObj.isDisabledByType(DisabledType.DISABLED_HELD)) {
          other = anObj
          break
        }
      }
    }
    if (other) {
      const ai = other.getAI()!
      if (ai.isIdle()) {
        this.aiMoveToPosition(other.getPosition(), CommandSourceType.CMD_FROM_AI)
        return
      }
      if (ai.getGoalObject()) this.getStateMachine()!.setGoalObject(ai.getGoalObject())
      else this.getStateMachine()!.setGoalPosition(ai.getGoalPosition())
      // A fault of the original: "match the state" takes our own state, which clear() has just ended, and not the other's.
      const state = this.getCurrentStateID()
      this.setLastCommandSource(CommandSourceType.CMD_FROM_AI)
      this.getStateMachine()!.setState(state)
    }
  }
  areTurretsLinked(): boolean { return this.getAIUpdateModuleData()!.m_turretsLinked }
  getAiFreeToExit(exiter: Object | null): AIFreeToExitType { return AIFreeToExitType.FREE_TO_EXIT }
  isAllowedToAdjustDestination(): boolean { return true }
  isAllowedToMoveAwayFromUnit(): boolean { return true }
  getBuildingToNotPathAround(): ObjectID { return ObjectID.INVALID_ID }
  isIdle(): boolean {
    const state = this.getStateMachine()!
    if (state.getCurrentStateID() === AIStateType.AI_IDLE) {
      return true
    }
    return state.isInIdleState()
  }
  isAttacking(): boolean {
    if (RTS.GENERALS) {
      // Only this state says so there, and not those that have an attack inside.
      const state = this.getStateMachine()!.m_currentState
      return state === null || state instanceof AIAttackState
    }
    return this.getStateMachine()!.isInAttackState()
  }
  isClearingMines(): boolean {
    // if we are attacking with an anti-mine weapon, we are clearing mines, regardless of our target.
    if (!this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) return false

    const weapon = this.getObject()!.getCurrentWeapon()
    if (!weapon) return false

    if ((weapon.getAntiMask() & WeaponAntiMaskType.WEAPON_ANTI_MINE) === 0) return false

    return true
  }
  isTaxiingToParking(): boolean { return false }
  isBusy(): boolean {
    return this.getStateMachine()!.isInBusyState()
  }
  override onObjectCreated(): void {
    // create the behavior state machine.
    // can't do this in the ctor because makeStateMachine is a protected virtual func,
    // and overrides to virtual funcs don't exist in our ctor. (look it up.)
    if (this.m_stateMachine === null) {
      this.m_stateMachine = this.makeStateMachine()
      this.m_stateMachine!.initDefaultState()
    }
  }
  doQuickExit(path: (Coord3D)[] | null): void {
    const locked = this.getStateMachine()!.isLocked()
    this.getStateMachine()!.unlock()

    this.getStateMachine()!.setGoalPath(path)

    this.getStateMachine()!.setTemporaryState(AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH, 10 * LOGICFRAMES_PER_SECOND)
    if (locked) {
      this.getStateMachine()!.lock('Relocking in doQuickExit.')
    }
  }
  aiDoCommand(parms: AICommandParms | null): void {
    const p = parms!
    if (!this.isAllowedToRespondToAiCommands(p)) return

    const isOrdered = p.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER, power = isOrdered ? powerThatArms(this.getObject()!) : null
    if (power && (Pro.repairs || isPowerForbidden(this.getObject(), power.getSpecialPowerTemplate()))) return
    if (Pro.repairs && isOrdered) {
      // He was let through a building for one errand, and this is another one. Whoever only lets his passengers out goes on with his own.
      if (p.m_cmd !== AICommandType.AICMD_EVACUATE && p.m_cmd !== AICommandType.AICMD_EVACUATE_INSTANTLY && !this.getObject()!.isKindOf(KindOfType.KINDOF_AIRCRAFT)) this.ignoreObstacle(null)
    }

    if (Large.on && p.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER) {
      // Whoever asks for a way again within three frames has to wait for a second or two, so that he does not ask forever. A new order of the player is no such case.
      this.m_pathTimestamp = 0
      if (this.m_queueForPathFrame !== 0) {
        this.m_queueForPathFrame = 0
        G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
      }
    }

    switch (p.m_cmd) {
      case AICommandType.AICMD_MOVE_TO_POSITION:
      case AICommandType.AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING:
        this.privateMoveToPosition(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_MOVE_TO_OBJECT:
        this.privateMoveToObject(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_TIGHTEN_TO_POSITION:
        this.privateTightenToPosition(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE:
        this.privateMoveToAndEvacuate(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT:
        this.privateMoveToAndEvacuateAndExit(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_IDLE:
        this.privateIdle(p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_WAYPOINT_PATH:
        this.privateFollowWaypointPath(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM:
        this.privateFollowWaypointPathAsTeam(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_EXACT:
        this.privateFollowWaypointPathExact(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT:
        this.privateFollowWaypointPathAsTeamExact(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_PATH:
        this.privateFollowPath(p.m_coords, p.m_obj, p.m_cmdSource, false)
        break
      case AICommandType.AICMD_FOLLOW_PATH_APPEND:
        this.privateFollowPathAppend(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_FOLLOW_EXITPRODUCTION_PATH:
        this.privateFollowPath(p.m_coords, p.m_obj, p.m_cmdSource, true)
        break
      case AICommandType.AICMD_ATTACK_OBJECT:
        this.privateAttackObject(p.m_obj, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_FORCE_ATTACK_OBJECT:
        this.privateForceAttackObject(p.m_obj, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_GUARD_RETALIATE:
        this.privateGuardRetaliate(p.m_obj, p.m_pos, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACK_TEAM:
        this.privateAttackTeam(p.m_team, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACK_POSITION:
        this.privateAttackPosition(p.m_pos, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACKMOVE_TO_POSITION:
        this.privateAttackMoveToPosition(p.m_pos, p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH:
        this.privateAttackFollowWaypointPath(p.m_waypoint, p.m_intValue, false, p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM:
        this.privateAttackFollowWaypointPath(p.m_waypoint, p.m_intValue, true, p.m_cmdSource)
        break
      case AICommandType.AICMD_HUNT:
        this.privateHunt(p.m_cmdSource)
        break
      case AICommandType.AICMD_ATTACK_AREA:
        this.privateAttackArea(p.m_polygon, p.m_cmdSource)
        break
      case AICommandType.AICMD_REPAIR:
        this.privateRepair(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_RESUME_CONSTRUCTION:
        this.privateResumeConstruction(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_GET_HEALED:
        this.privateGetHealed(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_GET_REPAIRED:
        this.privateGetRepaired(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_ENTER:
        this.privateEnter(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_DOCK:
        this.privateDock(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_EXIT:
        this.privateExit(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_EXIT_INSTANTLY:
        this.privateExitInstantly(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_EVACUATE:
        this.privateEvacuate(p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_EVACUATE_INSTANTLY:
        this.privateEvacuateInstantly(p.m_intValue, p.m_cmdSource)
        break
      case AICommandType.AICMD_EXECUTE_RAILED_TRANSPORT:
        this.privateExecuteRailedTransport(p.m_cmdSource)
        break
      case AICommandType.AICMD_GO_PRONE:
        this.privateGoProne(p.m_damage, p.m_cmdSource)
        break
      case AICommandType.AICMD_GUARD_POSITION:
        clearGuardRetaliate(this.getStateMachine())
        this.privateGuardPosition(p.m_pos, p.m_intValue as GuardMode, p.m_cmdSource)
        break
      case AICommandType.AICMD_GUARD_OBJECT:
        clearGuardRetaliate(this.getStateMachine())
        this.privateGuardObject(p.m_obj, p.m_intValue as GuardMode, p.m_cmdSource)
        break
      case AICommandType.AICMD_GUARD_TUNNEL_NETWORK:
        clearGuardRetaliate(this.getStateMachine())
        this.privateGuardTunnelNetwork(p.m_intValue as GuardMode, p.m_cmdSource)
        break
      case AICommandType.AICMD_GUARD_AREA:
        clearGuardRetaliate(this.getStateMachine())
        this.privateGuardArea(p.m_polygon, p.m_intValue as GuardMode, p.m_cmdSource)
        break
      case AICommandType.AICMD_HACK_INTERNET:
        this.privateHackInternet(p.m_cmdSource)
        break
      case AICommandType.AICMD_FACE_OBJECT:
        this.privateFaceObject(p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_FACE_POSITION:
        this.privateFacePosition(p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_RAPPEL_INTO:
        this.privateRappelInto(p.m_obj, p.m_pos, p.m_cmdSource)
        break
      case AICommandType.AICMD_COMBATDROP:
        this.privateCombatDrop(p.m_obj, p.m_pos, p.m_cmdSource)
        break
      // AICMD_COMMANDBUTTON, _OBJ and _POS are left out: nothing in the original gives them.
      case AICommandType.AICMD_WANDER:
        this.privateWander(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_WANDER_IN_PLACE:
        this.privateWanderInPlace(p.m_cmdSource)
        break
      case AICommandType.AICMD_PANIC:
        this.privatePanic(p.m_waypoint, p.m_cmdSource)
        break
      case AICommandType.AICMD_BUSY:
        this.privateBusy(p.m_cmdSource)
        break
      case AICommandType.AICMD_MOVE_AWAY_FROM_UNIT:
        this.privateMoveAwayFromUnit(p.m_obj, p.m_cmdSource)
        break
    }
  }
  getGuardLocation(): Coord3D | null { return this.m_locationToGuard }
  getGuardObject(): ObjectID { return this.m_objectToGuard }
  getAreaToGuard(): PolygonTrigger | null { return this.m_areaToGuard }
  getGuardTargetType(): GuardTargetType { return this.m_guardTargetType[1]! }
  clearGuardTargetType(): void {
    this.m_guardTargetType[1] = this.m_guardTargetType[0]!
    this.m_guardTargetType[0] = GuardTargetType.GUARDTARGET_NONE
  }
  getGuardMode(): GuardMode { return this.m_guardMode }
  construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return null }
  ignoreObstacle(obj: Object | null): void {
    this.m_ignoreObstacleID = obj ? obj.getID() : ObjectID.INVALID_ID
  }
  ignoreObstacleID(id: ObjectID): void {
    this.m_ignoreObstacleID = id
  }
  getAIStateType(): AIStateType {
    return this.getStateMachine()!.getCurrentStateID() as AIStateType
  }
  getEnterTarget(): Object | null {
    const stateType = this.getAIStateType()

    if (stateType !== AIStateType.AI_ENTER && stateType !== AIStateType.AI_GUARD_TUNNEL_NETWORK && stateType !== AIStateType.AI_GET_REPAIRED) return null

    return this.getStateMachine()!.getGoalObject()
  }
  getSneakyTargetingOffset(offset: Coord3D | null): boolean { return false }
  addTargeter(id: ObjectID, add: boolean): void {}
  isTemporarilyPreventingAimSuccess(): boolean { return false }
  setPriorWaypointID(id: number): void { this.m_priorWaypointID = id }
  setCurrentWaypointID(id: number): void { this.m_currentWaypointID = id }
  getGroup(): AIGroup | null {
    return this.getObject()!.getGroup()
  }
  isAiInDeadState(): boolean { return this.m_isAiDead }
  markAsDead(): void {
    this.m_isAiDead = true
    this.getObject()!.setEffectivelyDead(true)
    this.wakeUpNow() // wake us up immediately so that our anim plays promptly!
  }
  isRecruitable(): boolean { return this.m_isRecruitable }
  setIsRecruitable(isRecruitable: boolean): void { this.m_isRecruitable = isRecruitable }
  getDesiredSpeed(): number { return this.m_desiredSpeed }
  setDesiredSpeed(speed: number): void { this.m_desiredSpeed = speed }
  setLocomotorGoalPositionOnPath(): void {
    this.m_locomotorGoalType = AIUpdateInterface_LocoGoalType.POSITION_ON_PATH
    this.m_locomotorGoalData.zero()
  }
  setLocomotorGoalPositionExplicit(newPos: Coord3D): void {
    this.m_locomotorGoalType = AIUpdateInterface_LocoGoalType.POSITION_EXPLICIT
    this.m_locomotorGoalData.set(newPos)
  }
  setLocomotorGoalOrientation(angle: number): void {
    this.m_locomotorGoalType = AIUpdateInterface_LocoGoalType.ANGLE
    this.m_locomotorGoalData.x = angle
  }
  setLocomotorGoalNone(): void { this.m_locomotorGoalType = AIUpdateInterface_LocoGoalType.NONE }
  isDoingGroundMovement(): boolean {
    const obj = this.getObject()!
    if (!RTS.GENERALS && obj.isDisabledByType(DisabledType.DISABLED_UNMANNED) && obj.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD)) return true // an unmanned helicopter gets grounded, eventually.

    if (this.m_locomotorSet.getValidSurfaces() === LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) return false // air only loco.

    if (this.m_curLocomotor === null) return false // No loco, so we aren't moving.

    // Cur loco is air, so not ground.
    if (this.m_curLocomotor.getLegalSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) return false

    // We are held, so not moving on ground.
    if (obj.isDisabledByType(DisabledType.DISABLED_HELD)) return false

    // if we're airborne and "allowed to fall", we are probably deliberately in midair
    // due to rappel or accident...
    const physics = obj.getPhysics()
    if (obj.isAboveTerrain() && physics !== null && physics.getAllowToFall()) return false

    // After all exceptions, we must be doing ground movement.
    return true
  }
  /**
   * Some aircraft (comanche in particular, which hover) shouldn't stack destinations.
   * Others, like missles, should stack destinations. AdjustDestination in pathfinder unstacks
   * destinations, and this routine identifies non-ground units that should unstack.
   */
  isAircraftThatAdjustsDestination(): boolean {
    if (this.m_curLocomotor === null) return false // No loco, so we aren't moving.

    if (this.m_curLocomotor.getAppearance() === LocomotorAppearance.LOCO_HOVER) return true // Hover adjusts.
    if (this.m_curLocomotor.getAppearance() === LocomotorAppearance.LOCO_WINGS) return true // wings adjusts.
    if (this.m_curLocomotor.getAppearance() === LocomotorAppearance.LOCO_THRUST) return false // thrust doesn't adjust.

    return false
  }
  getCurLocomotorSpeed(): number {
    if (this.m_curLocomotor !== null) return this.m_curLocomotor.getMaxSpeedForCondition(this.getObject()!.getBodyModule()!.getDamageState())

    return 0
  }
  getLocomotorDistanceToGoal(): number {
    switch (this.m_locomotorGoalType) {
      case AIUpdateInterface_LocoGoalType.POSITION_EXPLICIT:
        return 0

      case AIUpdateInterface_LocoGoalType.POSITION_ON_PATH: {
        const obj = this.getObject()!
        const path = this.getPath()
        if (!path) return 0
        else if (!this.m_curLocomotor) return 0
        else if (this.m_curLocomotor.isCloseEnoughDist3D() || obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
          let dest = this.getGoalPosition()
          const lastNode = path.getLastNode()
          if (lastNode) dest = lastNode.getPosition()
          const distance = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj, dest, DistanceCalculationType.FROM_CENTER_3D)
          return fround(Math.sqrt(distance)) // Other paths return dots of normalized vectors, so one sqrt ain't so bad
        } else {
          const goalPos = distanceToGoal_goalPos
          const treatAsAircraft = this.getTreatAsAircraftForLocoDistToGoal()
          let dist: number
          if (treatAsAircraft) {
            // airborne locomotor.  Get the goal and distance direct to the goal, don't consider obstacles.
            dist = path.computeFlightDistToGoal(obj.getPosition(), goalPos)
          } else {
            // Ground based locomotor.
            path.computePointOnPath(obj, this.m_locomotorSet, obj.getPosition()!, pointOnPath)
            goalPos.set(pointOnPath.posOnPath)
            dist = pointOnPath.distAlongPath
          }
          const lastNode = path.getLastNode()
          if (lastNode) goalPos.set(lastNode.getPosition()!)
          // We are trying to get to goal.  So,
          // If the actual distance is farther, then use the actual distance so we get there.
          const dx = fround(goalPos.x - obj.getPosition()!.x)
          const dy = fround(goalPos.y - obj.getPosition()!.y)
          const distSqr = fround(fround(dx * dx) + fround(dy * dy))

          if (treatAsAircraft) {
            if (sqr(dist) > distSqr) return fround(Math.sqrt(distSqr))
            else return dist
          }

          if (dist < PATHFIND_CELL_SIZE_F || sqr(dist) < distSqr) return fround(Math.sqrt(distSqr))
          else return dist
        }
      }

      case AIUpdateInterface_LocoGoalType.ANGLE:
      case AIUpdateInterface_LocoGoalType.NONE:
        // If it isn't a positional goal, we are there already.
        return 0
    }

    return 0
  }
  getCurLocomotor(): Locomotor | null { return this.m_curLocomotor }
  getCurLocomotorSetType(): LocomotorSetType { return this.m_curLocomotorSet }
  hasLocomotorForSurface(surfaceType: LocomotorSurfaceType): boolean {
    const surfaceMask = surfaceType
    if (this.m_locomotorSet.findLocomotor(surfaceMask)) return true
    else return false
  }
  getWhichTurretForWeaponSlot(wslot: WeaponSlotType, turretAngle: Ref<number> | null, turretPitch: Ref<number> | null = null): WhichTurretType {
    for (let i = 0; i < WhichTurretType.MAX_TURRETS; ++i) {
      const turret = this.m_turretAI[i]
      if (turret && turret.isWeaponSlotOnTurret(wslot)) {
        if (turretAngle) turretAngle.value = turret.getTurretAngle()
        if (turretPitch) turretPitch.value = turret.getTurretPitch()

        return i as WhichTurretType
      }
    }
    return WhichTurretType.TURRET_INVALID
  }
  getWhichTurretForCurWeapon(): WhichTurretType {
    for (let i = 0; i < WhichTurretType.MAX_TURRETS; ++i) if (this.m_turretAI[i]?.isOwnersCurWeaponOnTurret()) return i as WhichTurretType

    return WhichTurretType.TURRET_INVALID
  }
  isWeaponSlotOnTurretAndAimingAtTarget(wslot: WeaponSlotType, victim: Object | null): boolean {
    for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
      const turret = this.m_turretAI[i]
      if (turret && turret.isWeaponSlotOnTurret(wslot)) return turret.isTryingToAimAtTarget(victim)
    }
    return false
  }
  getTurretRotAndPitch(tur: WhichTurretType, turretAngle: Ref<number> | null, turretPitch: Ref<number> | null): boolean {
    const turret = this.m_turretAI[tur]
    if (turret) {
      if (turretAngle) turretAngle.value = turret.getTurretAngle()
      if (turretPitch) turretPitch.value = turret.getTurretPitch()
      return true
    }
    return false
  }
  getTurretTurnRate(tur: WhichTurretType): number { return tur !== WhichTurretType.TURRET_INVALID && this.m_turretAI[tur] !== null ? this.m_turretAI[tur]!.getTurnRate() : 0 }
  setTurretTargetObject(tur: WhichTurretType, o: Object | null, forceAttacking: boolean = false): void { this.m_turretAI[tur]?.setTurretTargetObject(o, forceAttacking) }
  getTurretTargetObject(tur: WhichTurretType, clearDeadTargets: boolean = true): Object | null {
    const turret = this.m_turretAI[tur]
    if (turret) {
      const obj = ref<Object | null>(null)
      const pos = new Coord3D()
      if (turret.friend_getTurretTarget(obj, pos, clearDeadTargets) === TurretTargetType.TARGET_OBJECT) return obj.value
    }
    return null
  }
  setTurretTargetPosition(tur: WhichTurretType, pos: Coord3D | null): void { this.m_turretAI[tur]?.setTurretTargetPosition(pos) }
  setTurretEnabled(tur: WhichTurretType, enabled: boolean): void { this.m_turretAI[tur]?.setTurretEnabled(enabled) }
  recenterTurret(tur: WhichTurretType): void { this.m_turretAI[tur]?.recenterTurret() }
  isTurretEnabled(tur: WhichTurretType): boolean { return this.m_turretAI[tur]?.isTurretEnabled() ?? false }
  isTurretInNaturalPosition(tur: WhichTurretType): boolean { return this.m_turretAI[tur]?.isTurretInNaturalPosition() ?? false }
  clearWaypointQueue(): void {
    this.m_waypointCount = 0
    this.m_executingWaypointQueue = false
  }
  /** Start moving along the waypoint path in the queue */
  executeWaypointQueue(): void {
    // the dead don't listen very well
    if (this.isAiInDeadState()) return

    if (this.m_waypointCount > 0) {
      this.m_waypointIndex = 0
      this.m_executingWaypointQueue = true
    }
  }
  /** Invoke the pathfinder to compute a path to the desired location. */
  computePath(pathServices: PathfindServicesInterface | null, destination: Coord3D | null): boolean {
    if (!this.m_isBlockedAndStuck) this.destroyPath()

    if (this.canComputeQuickPath()) return this.computeQuickPath(destination)
    const extent = new Region3D()
    G.TheTerrainLogic!.getMaximumPathfindExtent(extent)
    if (!extent.isInRegionNoZ(destination!)) {
      // We're going off the map.
      if (!extent.isInRegionNoZ(this.getObject()!.getPosition()!)) {
        // We're starting off the map.  Since we're off the map, we can't pathfind so just build a path.
        return this.computeQuickPath(destination)
      }
    }

    // Special case of exit factory. jba.
    if (this.m_stateMachine!.getCurrentStateID() === AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH && this.canPathThroughUnits()) {
      const ok = this.computeQuickPath(destination)
      if (ok) {
        G.TheAI!.pathfinder()!.moveAlliesAwayFromDestination(this.getObject(), destination!)
        this.setCanPathThroughUnits(false)
        this.setGoalPositionClipped(destination, CommandSourceType.CMD_FROM_AI)
        return ok
      }
    }

    let theNewPath: Path | null = null
    G.TheAI!.pathfinder()!.setIgnoreObstacleID(this.getIgnoredObstacleID())

    const originalDestination = destination!.clone()
    // sanity check - if destination cell is invalid, don't bother pathing

    const surfaces = this.m_locomotorSet.getValidSurfaces()
    // Returns without setIgnoreObstacleID( INVALID_ID ), as the original does.
    if (
      !Large.on &&
      !this.m_isFinalGoal &&
      G.TheAI!.pathfinder()!.isLinePassable(this.getObject(), surfaces, this.getObject()!.getLayer(), this.getObject()!.getPosition()!, originalDestination, false, true)
    ) return this.computeQuickPath(destination)

    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(destination)
    if (
      !G.TheAI!.pathfinder()!.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(
        this.getObject()!.getCrusherLevel() > 0, destinationLayer, this.m_locomotorSet, destination,
      )
    ) theNewPath = null
    else {
      // compute a ground-based path
      if (this.m_isBlockedAndStuck) theNewPath = pathServices!.patchPath(this.getObject(), this.m_locomotorSet, this.getPath(), this.m_isBlockedAndStuck)
      else theNewPath = pathServices!.findPath(this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), destination)
    }
    if (theNewPath === null && this.m_path === null) {
      const pathCostFactor = 0
      theNewPath = pathServices!.findClosestPath(this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), destination, this.m_isBlockedAndStuck, pathCostFactor, false)
    }
    G.TheAI!.pathfinder()!.setIgnoreObstacleID(ObjectID.INVALID_ID)
    if (theNewPath) {
      // destroy previous path
      this.destroyPath()
      this.m_path = theNewPath
      if (this.getCurLocomotor() && this.getCurLocomotor()!.isUltraAccurate()) {
        // Move exactly to the destination.  Normal ground pathfinding moves to a gridded location.
        theNewPath.updateLastNode(originalDestination)
      }
      this.setLocomotorGoalPositionOnPath()
      // If I don't collide with things, I don't need to tell them to get out of the way
      if (!this.getObject()!.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) G.TheAI!.pathfinder()!.moveAllies(this.getObject(), theNewPath)
    } else {
      // Keep using the old path.
      if (this.m_path && this.m_isBlockedAndStuck) {
        this.destroyPath()
        // Stop and wait one second.

        this.setQueueForPathTime(LOGICFRAMES_PER_SECOND)
        const obj = this.getObject()!
        const goalPos = obj.getPosition()!.clone()
        G.TheAI!.pathfinder()!.snapPosition(obj, goalPos)
        this.setFinalPosition(goalPos)
        this.setLocomotorGoalNone()

        this.m_blockedFrames = 0
        this.m_isBlocked = false
        this.m_isBlockedAndStuck = false
      }
    }
    // timestamp when the path was created
    this.m_pathTimestamp = G.TheGameLogic!.getFrame()

    this.m_blockedFrames = 0
    this.m_isBlockedAndStuck = false
    if (this.m_path) return true

    return false
  }
  /** Invoke the pathfinder to compute a path to attack the current victim. */
  computeAttackPath(pathServices: PathfindServicesInterface | null, victim: Object | null, victimPos: Coord3D | null): boolean {
    // See if it has been too soon.
    if (this.m_pathTimestamp >= (G.TheGameLogic!.getFrame() - 2) >>> 0) {
      if (this.m_path && this.m_isBlockedAndStuck) {
        this.setIgnoreCollisionTime(2 * LOGICFRAMES_PER_SECOND)
        this.m_blockedFrames = 0
        this.m_isBlocked = false
        this.m_isBlockedAndStuck = false
        return true
      }
    }
    let landBound = false
    // Note - if a truck happens to pop into the air and gets a move to command, it still
    // needs to pathfind.  So only skip pathfinding for airborne things that can fly... jba.
    if (!(this.m_locomotorSet.getValidSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR)) landBound = true

    const source = this.getObject()!
    if (!victim && !victimPos) return false

    let victimLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    if (victim) victimLayer = victim.getLayer()

    const weapon = source.getCurrentWeapon()
    if (!weapon) return false

    // is our weapon within attack range?
    // if so, just return TRUE with no path.
    if (victim !== null) {
      if (weapon.isWithinAttackRange(source, victim)) {
        let viewBlocked = false
        if (this.isDoingGroundMovement() && !victim.isSignificantlyAboveTerrain()) {
          viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, victim, victim.getPosition()!)
        }
        if (!viewBlocked) {
          this.destroyPath()
          return true
        }
      }
    } else if (victimPos !== null) {
      if (weapon.isWithinAttackRange_Object_Coord3D(source, victimPos)) {
        let viewBlocked = false
        if (this.isDoingGroundMovement()) viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, null, victimPos)
        if (!viewBlocked) {
          this.destroyPath()
          return true
        }
      }
    }

    // Contact weapon
    if (weapon.isContactWeapon()) {
      // Weapon is basically a contact weapon, like a car bomb.  The approach target logic
      // has been modified to let it approach the object, so just approach the target position. jba.
      const tmp = victimPos!.clone()
      this.destroyPath()
      if (this.getCurLocomotor()) this.getCurLocomotor()!.setNoSlowDownAsApproachingDest(true)
      const ok = this.computePath(pathServices, tmp)
      if (this.m_path === null) return false
      let dx = fround(victimPos!.x - this.m_path.getLastNode()!.getPosition()!.x)
      let dy = fround(victimPos!.y - this.m_path.getLastNode()!.getPosition()!.y)
      if (fround(sqr(dx) + sqr(dy)) < sqr(fround(PATHFIND_CELL_SIZE_F * (RTS.GENERALS ? 2 : 3)))) this.m_path.updateLastNode(victimPos) // jam in the coordinates of the target.
      dx = fround(source.getPosition()!.x - this.m_path.getLastNode()!.getPosition()!.x)
      dy = fround(source.getPosition()!.y - this.m_path.getLastNode()!.getPosition()!.y)
      if (fround(sqr(dx) + sqr(dy)) < sqr(PATHFIND_CELL_SIZE_F)) {
        // Very short path - we can't get to the goal.
        this.destroyPath()
        return false
      }
      return ok
    }

    const localVictimPos = new Coord3D()
    if (victim !== null) {
      if (victim.isKindOf(KindOfType.KINDOF_BRIDGE)) {
        const info = new TBridgeAttackInfo()
        G.TheTerrainLogic!.getBridgeAttackPoints(victim, info)
        const distSqr1 = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, info.attackPoint1, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)
        const distSqr2 = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, info.attackPoint2, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D)
        if (distSqr2 < distSqr1) localVictimPos.set(info.attackPoint2)
        else localVictimPos.set(info.attackPoint1)
      } else localVictimPos.set(victim.getPosition()!)
    } else localVictimPos.set(victimPos!)

    localVictimPos.z = G.TheTerrainLogic!.getLayerHeight(localVictimPos.x, localVictimPos.y, victimLayer)

    if (this.getObject()!.isAboveTerrain() && !landBound) {
      // for now, airborne objects don't pathfind
      // build a trivial one-node path containing destination

      weapon.computeApproachTarget(this.getObject(), victim, localVictimPos, 0, localVictimPos)

      // First, see if our path already goes to the destination.
      if (this.m_path) {
        const startNode = this.m_path.getFirstNode()!
        const closeNode = startNode.getNextOptimized()
        if (closeNode && closeNode.getNextOptimized() === null) {
          let dxSqr = fround(localVictimPos.x - closeNode.getPosition()!.x)
          dxSqr = fround(dxSqr * dxSqr)
          let dySqr = fround(localVictimPos.y - closeNode.getPosition()!.y)
          dySqr = fround(dySqr * dySqr)
          if (fround(dxSqr + dySqr) < 0.25) return true
        }
      }
      // destroy previous path
      this.destroyPath()
      this.m_path = Path.newInstance()
      this.m_path.prependNode(localVictimPos, PathfindLayerEnum.LAYER_GROUND)
      const pos = this.getObject()!.getPosition()!.clone()
      pos.z = localVictimPos.z
      this.m_path.prependNode(pos, PathfindLayerEnum.LAYER_GROUND)
      this.m_path.getFirstNode()!.setNextOptimized(this.m_path.getFirstNode()!.getNext())
      if (G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_PATHS) G.TheAI!.pathfinder()!.setDebugPath(this.m_path)
    } else {
      // destroy previous path
      this.destroyPath()

      G.TheAI!.pathfinder()!.setIgnoreObstacleID(this.getIgnoredObstacleID())

      // compute a ground-based path
      if (Large.on) {
        const path = largeFindAttackPath(G.TheAI!.pathfinder()!, this.getObject()!, this.m_locomotorSet, victim, localVictimPos, weapon)
        if (path === 'stays') {
          G.TheAI!.pathfinder()!.setIgnoreObstacleID(ObjectID.INVALID_ID)
          this.m_pathTimestamp = G.TheGameLogic!.getFrame()
          this.m_blockedFrames = 0
          this.m_isBlockedAndStuck = false
          return true
        }
        this.m_path = path
      } else this.m_path = pathServices!.findAttackPath(this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), victim, localVictimPos, weapon)
      if (this.m_path) {
        const goal = this.m_path.getLastNode()!.getPosition()!.clone()
        if (!RTS.GENERALS && !weapon.isGoalPosWithinAttackRange(this.getObject(), goal, victim, localVictimPos)) {
          // We didn't actually find a path we can attack from. [8/14/2003]
          // If the move is a short distance, just do a find closest path to our current
          // position.  This will unstack us if we are on top of another unit. jba.
          const objPos = this.getObject()!.getPosition()!.clone()
          goal.sub(objPos)
          if (goal.length() < fround(3 * PATHFIND_CELL_SIZE_F)) {
            this.destroyPath()
            G.TheAI!.pathfinder()!.adjustDestination(this.getObject(), this.m_locomotorSet, objPos)
            this.m_path = pathServices!.findClosestPath(this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), objPos, false, fround(0.2), true)
          }
          // Returns without setIgnoreObstacleID( INVALID_ID ), as the original does.
          if (this.m_path === null) return false
        }
        goal.set(this.m_path!.getLastNode()!.getPosition()!)
        if (!RTS.GENERALS) G.TheAI!.pathfinder()!.updateGoal(this.getObject(), goal, G.TheTerrainLogic!.getLayerForDestination(goal))
        if (this.m_path!.getBlockedByAlly()) {
          // If I don't collide with things, I don't need to tell them to get out of the way
          if (!this.getObject()!.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) G.TheAI!.pathfinder()!.moveAllies(this.getObject(), this.m_path)
        }
      }
      G.TheAI!.pathfinder()!.setIgnoreObstacleID(ObjectID.INVALID_ID)
    }

    // timestamp when the path was created
    this.m_pathTimestamp = G.TheGameLogic!.getFrame()

    this.m_blockedFrames = 0
    this.m_isBlockedAndStuck = false
    if (this.m_path) return true

    return false
  }
  /**
   * Called by the pathfinder when it processes the pathfind queue. Basically, it's our turn
   * to call use the PathfindServicesInterface to do a pathfind operation. This shouldn't be called
   * except by the pathfinder during pathfind queue processing. jba
   */
  doPathfind(pathfinder: PathfindServicesInterface | null): void {
    if (!this.m_waitingForPath) return
    this.m_waitingForPath = false
    if (this.m_isSafePath) {
      this.destroyPath()
      const pos1 = new Coord3D(-1000, -1000, 0)
      const pos2 = new Coord3D()
      let repulsor = G.TheGameLogic!.findObjectByID(this.m_repulsor1)
      if (repulsor) pos1.set(repulsor.getPosition()!)
      pos2.set(pos1)
      repulsor = G.TheGameLogic!.findObjectByID(this.m_repulsor2)
      if (repulsor) pos2.set(repulsor.getPosition()!)
      this.m_path = pathfinder!.findSafePath(
        this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), pos1, pos2,
        fround(this.getObject()!.getVisionRange() + G.TheAI!.getAiData()!.m_repulsedDistance),
      )
      return
    }
    if (this.m_isApproachPath && !this.isDoingGroundMovement()) this.m_isApproachPath = false
    if (this.m_isApproachPath) {
      this.destroyPath()
      this.m_path = pathfinder!.findClosestPath(
        this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition(), this.m_requestedDestination, this.m_isBlockedAndStuck, fround(0.2), false,
      )
      if (this.isDoingGroundMovement() && this.getPath()) {
        G.TheAI!.pathfinder()!.updateGoal(this.getObject(), this.getPath()!.getLastNode()!.getPosition(), this.getPath()!.getLastNode()!.getLayer())
      }
      return
    }
    if (this.m_isAttackPath) {
      let victim: Object | null = null
      if (this.m_requestedVictimID !== ObjectID.INVALID_ID) victim = G.TheGameLogic!.findObjectByID(this.m_requestedVictimID)
      if (this.computeAttackPath(pathfinder, victim, this.m_requestedDestination)) {
        if (this.getPath()) G.TheAI!.pathfinder()!.updateGoal(this.getObject(), this.getPath()!.getLastNode()!.getPosition(), this.getPath()!.getLastNode()!.getLayer())
        this.m_isAttackPath = true
        return
      }
      this.m_isAttackPath = false
      if (victim) {
        this.m_requestedDestination.set(victim.getPosition()!)
        /* find a pathable destination near the victim.*/
        G.TheAI!.pathfinder()!.adjustToPossibleDestination(this.getObject(), this.getLocomotorSet(), this.m_requestedDestination)
        this.ignoreObstacle(victim)
      }
    }
    this.computePath(pathfinder, this.m_requestedDestination)
    if (this.m_isFinalGoal && this.isDoingGroundMovement() && this.getPath()) {
      G.TheAI!.pathfinder()!.updateGoal(this.getObject(), this.getPath()!.getLastNode()!.getPosition(), this.getPath()!.getLastNode()!.getLayer())
    }
    if (this.m_queueForPathFrame > G.TheGameLogic!.getFrame()) this.m_waitingForPath = true
    // if we're no longer waiting for a path, make sure we wake up right away!
    if (!this.m_waitingForPath) this.wakeUpNow()
  }
  /**
   * Requests a path to be found. Note that if it is possible to do it without having to use the
   * pathfinder (air units just move point to point) it generates the path immediately. Otherwise the path
   * will be processed when we get to the front of the pathfind queue. jba
   */
  requestPath(destination: Coord3D | null, isFinalGoal: boolean): void {
    this.m_requestedDestination.set(destination!)
    this.m_isFinalGoal = isFinalGoal
    this.m_isAttackPath = false
    this.m_requestedVictimID = ObjectID.INVALID_ID
    this.m_isApproachPath = false
    this.m_isSafePath = false
    if (this.canComputeQuickPath()) {
      this.computeQuickPath(destination)
      return
    }
    this.m_waitingForPath = true
    if (this.m_pathTimestamp > (G.TheGameLogic!.getFrame() - 3) >>> 0) {
      /* Requesting path very quickly.  Can cause a spin. */
      this.setQueueForPathTime(LOGICFRAMES_PER_SECOND)
      // See if it has been too soon.
      if (this.m_path && this.m_isBlockedAndStuck) {
        this.setIgnoreCollisionTime(2 * LOGICFRAMES_PER_SECOND)
        this.m_blockedFrames = 0
        this.m_isBlocked = false
        this.m_isBlockedAndStuck = false
      }
      return
    }
    G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  requestAttackPath(victimID: ObjectID, victimPos: Coord3D | null): void {
    this.m_requestedDestination.set(victimPos!)
    this.m_requestedVictimID = victimID
    this.m_isAttackPath = true
    this.m_isApproachPath = false
    this.m_isSafePath = false
    this.m_waitingForPath = true
    if (this.m_pathTimestamp > (G.TheGameLogic!.getFrame() - 3) >>> 0) {
      /* Requesting path very quickly.  Can cause a spin. */
      this.setQueueForPathTime(2 * LOGICFRAMES_PER_SECOND)
      if (!RTS.GENERALS) this.setLocomotorGoalNone()
      return
    }
    G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  requestApproachPath(destination: Coord3D | null): void {
    this.m_requestedDestination.set(destination!)
    this.m_isFinalGoal = true
    this.m_isAttackPath = false
    this.m_requestedVictimID = ObjectID.INVALID_ID
    this.m_isApproachPath = true
    this.m_isSafePath = false
    this.m_waitingForPath = true
    if (this.m_pathTimestamp > (G.TheGameLogic!.getFrame() - 3) >>> 0) {
      /* Requesting path very quickly.  Can cause a spin. */
      this.setQueueForPathTime(2 * LOGICFRAMES_PER_SECOND)
      return
    }
    G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  /** Requests a safe path away from the repulsor. */
  requestSafePath(repulsor: ObjectID): void {
    if (repulsor !== this.m_repulsor1) this.m_repulsor2 = this.m_repulsor1 // save the prior repulsor.
    this.m_repulsor1 = repulsor
    this.m_isFinalGoal = false
    this.m_isAttackPath = false
    this.m_requestedVictimID = ObjectID.INVALID_ID
    this.m_isApproachPath = false
    this.m_isSafePath = true
    this.m_waitingForPath = true
    if (this.m_pathTimestamp > (G.TheGameLogic!.getFrame() - 3) >>> 0) {
      /* Requesting path very quickly.  Can cause a spin. */
      this.setQueueForPathTime(2 * LOGICFRAMES_PER_SECOND)
      return
    }
    G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  isWaitingForPath(): boolean { return this.m_waitingForPath }
  /** Not in the C++: the same way once more, since a building stands in it now. Until it is found he goes on by the old one. Who only makes room for somebody has a way without a goal of his own. */
  lookForWayAgain(): void {
    if (this.m_waitingForPath || this.canComputeQuickPath() || this.m_stateMachine!.getTemporaryState() === AIStateType.AI_MOVE_OUT_OF_THE_WAY) return
    this.m_waitingForPath = true
    G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
  }
  isAttackPath(): boolean { return this.m_isAttackPath }
  getPath(): Path | null { return this.m_path }
  /** Destroy the current path, and set it to null */
  destroyPath(): void {
    // destroy previous path
    this.m_path?.destroy()

    this.m_path = null
    this.m_waitingForPath = false // we no longer need it.
    this.m_isAttackPath = false
    this.setLocomotorGoalNone()
  }
  /** Is there a path at all that exists from us to the destination location */
  isPathAvailable(destination: Coord3D | null): boolean {
    // sanity
    if (destination === null) return false

    const myPos = this.getObject()!.getPosition()

    return G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(this.m_locomotorSet, myPos, destination)
  }
  /** Is there a path (computed using the less accurate but quick method) at all that exists from us to the destination location */
  isQuickPathAvailable(destination: Coord3D | null): boolean {
    // sanity
    if (destination === null) return false

    const myPos = this.getObject()!.getPosition()

    if (RTS.GENERALS) return G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(this.m_locomotorSet, myPos, destination)
    return G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExistForUI(this.m_locomotorSet, myPos, destination)
  }
  getNumFramesBlocked(): number { return this.m_blockedFrames }
  isBlockedAndStuck(): boolean { return this.m_isBlockedAndStuck }
  /** In a large battle: does somebody bar its way who is not going anywhere? A new way could lead around him, but not past a queue. */
  isBarred(): boolean {
    const place = this.getObject()!.friend_getPartitionData()?.m_place ?? -1
    return place < 0 ? this.m_blockedFrames > 2 * LOGICFRAMES_PER_SECOND : G.ThePartitionManager!.m_crowd!.isBarred(place)
  }
  /**
   * In a large battle: is this unit still on its way out of a factory? Who stands before the door makes room, as in the original, and it goes through those who have not: if it waited there, all who come later would be kept in.
   */
  isComingOut(): boolean {
    if (this.getAIStateType() !== AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH) return false
    if (this.friend_getCurrentGoalPathIndex() <= 0) return true
    const door = this.friend_getGoalPathPosition(0), end = this.friend_getGoalPathPosition(1)
    return door !== null && end !== null && door.x === end.x && door.y === end.y
  }
  /** That one, and whoever makes room for it on his way to a place that is free */
  goesThroughOthers(): boolean { return this.getStateMachine()!.getTemporaryState() === AIStateType.AI_MOVE_OUT_OF_THE_WAY || this.isComingOut() }
  /** In a large battle, at the end of a way */
  settleDown(): void {
    const place = this.getObject()!.friend_getPartitionData()?.m_place ?? -1
    if (place >= 0) G.ThePartitionManager!.m_crowd!.settleDown(place)
  }
  /** In a large battle: does this unit stay where it is, since those who came before it stand on its place or around it? Near its own place always, and in a group anywhere at the edge of the block. */
  isPlaceFull(goal: Coord3D): boolean {
    const place = Large.on ? this.getObject()!.friend_getPartitionData()?.m_place ?? -1 : -1
    if (place < 0) return false
    const order = this.m_largeOrder
    const block = order && order.x === goal.x && order.y === goal.y ? order.block * PATHFIND_CELL_SIZE_F * 1.3 : 0
    return G.ThePartitionManager!.m_crowd!.isPlaceFull(place, goal, 60 + block)
  }
  /** See if we can do a quick path without pathfinding. */
  canComputeQuickPath(): boolean {
    /* Basically, if a unit is moving through the air, we can quick path.  jba. */
    let landBound = false
    // Note - if a truck happens to pop into the air and gets a move to command, it still
    // needs to pathfind.  So only skip pathfinding for airborne things that can fly... jba.
    if (!(this.m_locomotorSet.getValidSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR)) landBound = true

    let unitIsFlyingThroughTheAir = false
    if (landBound) unitIsFlyingThroughTheAir = false // Land bound units never fly.
    else if (!this.isDoingGroundMovement()) unitIsFlyingThroughTheAir = true // If it can fly, and it isn't moving on the ground, we're flying.
    return unitIsFlyingThroughTheAir
  }
  /** Create a quick path. (Just places the start & end point as the path). jba. */
  computeQuickPath(destination: Coord3D | null): boolean {
    // for now, quick path objects don't pathfind, generally airborne units
    // build a trivial one-node path containing destination

    // First, see if our path already goes to the destination.
    if (this.m_path) {
      const closeNode = this.m_path.getLastNode()
      if (closeNode && closeNode.getNextOptimized() === null) {
        let dxSqr = fround(destination!.x - closeNode.getPosition()!.x)
        dxSqr = fround(dxSqr * dxSqr)
        let dySqr = fround(destination!.y - closeNode.getPosition()!.y)
        dySqr = fround(dySqr * dySqr)
        let dzSqr = fround(destination!.z - closeNode.getPosition()!.z)
        dzSqr = fround(dzSqr * dzSqr)
        if (fround(fround(dxSqr + dySqr) + dzSqr) < 0.25) return true
      }
    }
    // destroy previous path
    this.destroyPath()
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      this.m_path = G.TheAI!.pathfinder()!.getAircraftPath(this.getObject(), destination)
    } else {
      this.m_path = Path.newInstance()
      this.m_path.prependNode(destination, PathfindLayerEnum.LAYER_GROUND)
      const pos = this.getObject()!.getPosition()!.clone()
      pos.z = destination!.z
      this.m_path.prependNode(pos, this.getObject()!.getLayer())
      this.m_path.getFirstNode()!.setNextOptimized(this.m_path.getFirstNode()!.getNext())

      if (G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_PATHS) G.TheAI!.pathfinder()!.setDebugPath(this.m_path)
    }

    // timestamp when the path was created
    this.m_pathTimestamp = G.TheGameLogic!.getFrame()

    this.m_blockedFrames = 0
    this.m_isBlockedAndStuck = false
    return true
  }
  isMoving(): boolean {
    if (this.isIdle()) {
      return false
    }
    if (this.m_locomotorGoalType !== AIUpdateInterface_LocoGoalType.NONE) {
      return true
    }
    if (this.m_isMoving) {
      return true
    }
    return false
  }
  isMovingAwayFrom(obj: Object | null): boolean {
    const id = obj!.getID()
    if (this.m_stateMachine!.getTemporaryState() === AIStateType.AI_MOVE_OUT_OF_THE_WAY) {
      if (this.m_moveOutOfWay1 === id) return true
      if (this.m_moveOutOfWay2 === id) return true
    }
    return false
  }
  /** This is used by the internal move to state to indicate that a move started. */
  friend_startingMove(): void {
    this.m_movementComplete = false // we aren't finished moving.
    this.m_isMoving = true
    this.m_blockedFrames = 0
    this.m_isBlockedAndStuck = false
  }
  /** This is used by the internal move to state to indicate that a move completed. */
  friend_endingMove(): void {
    this.m_movementComplete = true
    this.m_isMoving = false
  }
  /** This is used by the jetai to set a specific path. */
  friend_setPath(path: Path | null): void {
    this.destroyPath()
    this.m_path = path
  }
  friend_getPath(): Path | null { return this.m_path }
  /** This is used by the guard tunnel network state to set a target object. */
  friend_setGoalObject(obj: Object | null): void {
    const locked = this.getStateMachine()!.isLocked()
    this.getStateMachine()!.unlock()
    this.getStateMachine()!.setGoalObject(obj)
    if (locked) this.getStateMachine()!.lock('Friend_setGlobalObject re-locking')
  }
  /**
   * Returns TRUE if the physics collide should apply the force. Normally not.
   * Also determines whether objects are blocked, and if so, if they are stuck. jba.
   */
  processCollision(physics: PhysicsBehavior | null, other: Object | null): boolean {
    if (Large.on && (other!.friend_getPartitionData()?.m_place ?? -1) >= 0 && !this.isAiInDeadState()) return false // LargeCrowd.steer keeps them apart. Who has got in somewhere in this frame is no longer on the map.
    if (this.m_ignoreCollisionsUntil > G.TheGameLogic!.getFrame()) return false

    if (this.m_canPathThroughUnits) return false

    const aiOther = other!.getAI()
    if (aiOther === null) return false

    const selfMoving = this.isMoving()
    const otherMoving = aiOther.isMoving()
    if (!this.isDoingGroundMovement()) return false
    if (!aiOther.isDoingGroundMovement()) return false
    if (selfMoving) {
      const blocked = this.blockedBy(other)
      if (blocked) {
        if (this.getObject()!.isKindOf(KindOfType.KINDOF_INFANTRY)) {
          // Panic bounces around.
          if (this.getStateMachine()!.getCurrentStateID() === AIStateType.AI_PANIC) return true // just bounce off of other humans.
        }
        this.m_isBlocked = true // we are blocked.
        if (otherMoving && aiOther.isWaitingForPath()) return false // let them get their path;

        const maxSpeed = this.calculateMaxBlockedSpeed(other)
        if (maxSpeed < this.m_curMaxBlockedSpeed) this.m_curMaxBlockedSpeed = maxSpeed

        if (!aiOther.isMovingAwayFrom(this.getObject())) {
          if (other!.isKindOf(KindOfType.KINDOF_INFANTRY) && !this.getObject()!.isKindOf(KindOfType.KINDOF_INFANTRY)) {
            //Kris: Patch 1.01 -- November 5, 2003
            //Prevent busy units from being told to move out of the way!
            if (!RTS.GENERALS && (other!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY) || (other!.getAI() && other!.getAI()!.isBusy()))) return false
            aiOther.aiMoveAwayFromUnit(this.getObject(), CommandSourceType.CMD_FROM_AI)
            return false
          }
        }

        if (this.m_blockedFrames === 0) this.m_blockedFrames = 1
        if (!this.needToRotate()) {
          // If we are already pointing in the right direction, we may be stuck.
          if (!otherMoving) {
            this.m_isBlockedAndStuck = true
            return false
          }

          // See if other is blocked by us.
          if (aiOther.blockedBy(this.getObject())) {
            if (!aiOther.needToRotate()) {
              // Deadlocked.
              if (!this.hasHigherPathPriority(aiOther)) {
                // get out of his way.
                this.aiMoveAwayFromUnit(aiOther.getObject(), CommandSourceType.CMD_FROM_AI)
              }
            }
          } else {
            // Just wait.
          }
        } else {
          // We are rotating, so don't accumulate blocked frames.
          this.m_blockedFrames = 1
        }
      }
    } else {
      if (this.isAiInDeadState()) {
        // Dead infantry get pushed around by crushers.
        if (this.getObject()!.isKindOf(KindOfType.KINDOF_INFANTRY) && other!.canCrushOrSquish(this.getObject(), CrushSquishTestType.TEST_SQUISH_ONLY)) return true
      }

      const dx = fround(this.getObject()!.getPosition()!.x - other!.getPosition()!.x)
      const dy = fround(this.getObject()!.getPosition()!.y - other!.getPosition()!.y)
      const curDSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (!otherMoving && curDSqr < fround(fround(PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) * 0.25)) {
        if (this.getCurrentStateID() === AIStateType.AI_BUSY) return false
        if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY)) return false // we are doing a special ability.  Shouldn't move at this time.  jba.
        const otherPos = other!.getPosition()!.clone()
        if (this.isIdle()) {
          const safePosition = this.getObject()!.getPosition()!.clone()

          G.TheAI!.pathfinder()!.adjustToPossibleDestination(this.getObject(), this.getLocomotorSet(), safePosition)
          this.aiMoveToPosition(safePosition, CommandSourceType.CMD_FROM_AI)
        }
        if (aiOther.isIdle()) {
          G.TheAI!.pathfinder()!.adjustToPossibleDestination(other, aiOther.getLocomotorSet(), otherPos)
          aiOther.aiMoveToPosition(otherPos, CommandSourceType.CMD_FROM_AI)
        }
      }
    }
    return false
  }
  getIgnoredObstacleID(): ObjectID {
    return this.m_ignoreObstacleID
  }
  getCompletedWaypoint(): Waypoint | null { return this.m_completedWaypoint }
  setCompletedWaypoint(pWay: Waypoint | null): void { this.m_completedWaypoint = pWay }
  getLocomotorSet(): LocomotorSet { return this.m_locomotorSet }
  setPathExtraDistance(dist: number): void { this.m_pathExtraDistance = dist }
  getPathExtraDistance(): number { return this.m_pathExtraDistance }
  chooseLocomotorSet(wst: LocomotorSetType): boolean {
    if (wst === LocomotorSetType.LOCOMOTORSET_NORMAL && this.m_upgradedLocomotors) wst = LocomotorSetType.LOCOMOTORSET_NORMAL_UPGRADED

    if (wst === this.m_curLocomotorSet) return true

    if (this.chooseLocomotorSetExplicit(wst)) {
      this.chooseGoodLocomotorFromCurrentSet()
      return true
    }

    return false
  }
  getLastCommandSource(): CommandSourceType { return this.m_lastCommandSource }
  getAttackInfo(): AttackPriorityInfo | null { return this.m_attackInfo }
  setAttackInfo(info: AttackPriorityInfo | null): void { this.m_attackInfo = info }
  setCurPathfindCell(cell: ICoord2D): void { this.m_pathfindCurCell.set(cell) }
  setPathfindGoalCell(cell: ICoord2D): void { this.m_pathfindGoalCell.set(cell) }
  setPathFromWaypoint(way: Waypoint | null, offset: Coord2D | null): void {
    this.destroyPath()
    this.m_path = Path.newInstance()
    this.m_path.prependNode(this.getObject()!.getPosition(), PathfindLayerEnum.LAYER_GROUND)
    this.m_path.markOptimized()
    let count = 0
    const wayPos = new Coord3D()
    while (way) {
      wayPos.set(way.getLocation()!)
      wayPos.x = fround(wayPos.x + offset!.x)
      wayPos.y = fround(wayPos.y + offset!.y)
      if (way.getLink(0) === null) G.TheAI!.pathfinder()!.snapPosition(this.getObject(), wayPos)
      this.m_path.appendNode(wayPos, PathfindLayerEnum.LAYER_GROUND)
      way = way.getLink(0)
      count++
      if (count > WAYPOINT_PATH_LIMIT) break
    }
    this.m_waitingForPath = false
    G.TheAI!.pathfinder()!.setDebugPath(this.m_path)
    // if we're no longer waiting for a path, make sure we wake up right away!
    this.wakeUpNow()
  }
  getCurPathfindCell(): ICoord2D | null { return this.m_pathfindCurCell }
  getPathfindGoalCell(): ICoord2D | null { return this.m_pathfindGoalCell }
  /**
   * Returns TRUE if this ai has a higher path priority than the other one.
   * The way to have a higher priority is:
   * 1. If the paths were assigned when both units were in the same ai group, we use the path priority assigned.
   * 2. If not, the unit that is in front has the higher priority.
   * 3. If exactly tied (usually beacause both units got unfortunately snapped to the same location), ObjectID is used to break the tie.
   */
  hasHigherPathPriority(otherAI: AIUpdateInterface | null): boolean {
    const obj = this.getObject()!
    const other = otherAI!.getObject()!

    // Dozers have highest priority.
    if (!RTS.GENERALS && obj.isKindOf(KindOfType.KINDOF_DOZER) && !other.isKindOf(KindOfType.KINDOF_DOZER)) return true
    if (!RTS.GENERALS && !obj.isKindOf(KindOfType.KINDOF_DOZER) && other.isKindOf(KindOfType.KINDOF_DOZER)) return false

    // Vehicles always have higher priority than infantry.
    if (obj.isKindOf(KindOfType.KINDOF_VEHICLE) && other.isKindOf(KindOfType.KINDOF_INFANTRY)) return true
    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && other.isKindOf(KindOfType.KINDOF_VEHICLE)) return false

    // The paths aren't of the same group, so see which unit is in front.
    const ourDir = obj.getUnitDirectionVector2D()!
    const otherDir = other.getUnitDirectionVector2D()!
    if (fround(fround(ourDir.x * otherDir.x) + fround(ourDir.y * otherDir.y)) <= 0) return obj.getID() < other.getID()
    const combinedDirX = fround(ourDir.x + otherDir.x)
    const combinedDirY = fround(ourDir.y + otherDir.y)
    const vectorToOtherX = fround(other.getPosition()!.x - obj.getPosition()!.x)
    const vectorToOtherY = fround(other.getPosition()!.y - obj.getPosition()!.y)
    // Dot product is our directions projected onto each other.
    const dotProduct = fround(fround(combinedDirX * vectorToOtherX) + fround(combinedDirY * vectorToOtherY))
    if (dotProduct > 0) return false // other is ahead of us along our directional vector.
    if (dotProduct < 0) return true // We are ahead of other.
    // Exactly equal.  Use object id's to break the tie.
    return obj.getID() < other.getID()
  }
  setFinalPosition(pos: Coord3D | null): void {
    this.m_finalPosition.set(pos!)
    this.m_doFinalPosition = false
  }
  /** The "main loop" of the AI subsystem */
  override update(): UpdateSleepTime {
    this.m_isInUpdate = true

    this.m_completedWaypoint = null // Reset so state machine update can set it if we just completed the path.

    // assume we can sleep forever, unless the state machine (or turret, etc) demand otherwise
    let subMachineSleep: UpdateSleepTime = UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const stRet = this.getStateMachine()!.updateStateMachine()

    if (IS_STATE_SLEEP(stRet)) {
      const frames = GET_STATE_SLEEP_FRAMES(stRet)
      if (frames < subMachineSleep) subMachineSleep = UPDATE_SLEEP(frames)
    } else {
      // it's STATE_CONTINUE, STATE_SUCCESS, or STATE_FAILURE,
      // any of which will probably require next frame
      subMachineSleep = UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // note that this is all OK with sleepiness, since m_movementComplete can
    // only be set via our statemachine (via friend_startingMove or friend_endMove),
    // which we just called. thus we should
    // never have worry about waking ourselves up when this changes, since
    // if it changes the code will always flow thru here anyway. (srj)
    if (this.m_movementComplete) {
      this.setQueueForPathTime(0)

      // destroy path
      this.destroyPath()
      this.setLocomotorGoalNone()

      this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)

      const goalPos = new Coord3D()
      if (G.TheAI!.pathfinder()!.goalPosition(this.getObject(), goalPos)) {
        // Pop to goal - This shouldn't happen (often), but make sure we got to where we're going.
        const dx = fround(goalPos.x - this.getObject()!.getPosition()!.x)
        const dy = fround(goalPos.y - this.getObject()!.getPosition()!.y)
        if (fround(fround(dx * dx) + fround(dy * dy)) >= fround(PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F)) {
          // Too far, so just grid current pos.
          goalPos.set(this.getObject()!.getPosition()!)
          G.TheAI!.pathfinder()!.snapPosition(this.getObject(), goalPos)
        }
        this.setFinalPosition(goalPos)
        G.TheAI!.pathfinder()!.updateGoal(this.getObject(), goalPos, this.getObject()!.getLayer())
      }
      this.m_movementComplete = false
      this.ignoreObstacle(null)
    }

    const now = G.TheGameLogic!.getFrame()
    if (this.m_queueForPathFrame !== 0) {
      if (now >= this.m_queueForPathFrame) {
        G.TheAI!.pathfinder()!.queueForPath(this.getObject()!.getID())
        this.setQueueForPathTime(0)
      } else {
        const sleepForPathDelta = this.m_queueForPathFrame - now
        if (sleepForPathDelta < subMachineSleep) subMachineSleep = UPDATE_SLEEP(sleepForPathDelta)
      }
    }

    const obj = this.getObject()!

    if (
      !obj.isEffectivelyDead() &&
      !obj.isDisabledByType(DisabledType.DISABLED_PARALYZED) &&
      !obj.isDisabledByType(DisabledType.DISABLED_UNMANNED) &&
      !obj.isDisabledByType(DisabledType.DISABLED_EMP) &&
      !obj.isDisabledByType(DisabledType.DISABLED_SUBDUED) &&
      !obj.isDisabledByType(DisabledType.DISABLED_HACKED)
    ) {
      // If we are dead, don't let the turrets do anything anymore, or else they will keep attacking
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; ++i) {
        const turret = this.m_turretAI[i]
        if (turret) {
          const tmp = turret.updateTurretAI()
          if (tmp < subMachineSleep) subMachineSleep = tmp
        }
      }
    }

    // must do death check outside of the state machine update, to avoid corruption
    if (this.isAiInDeadState() && !(this.getStateMachine()!.getCurrentStateID() === AIStateType.AI_DEAD)) {
      /// @todo Yikes! If we are not interruptable, and we die, what do we do? (MSB)
      this.getStateMachine()!.clear()
      this.getStateMachine()!.setState(AIStateType.AI_DEAD)
      this.getStateMachine()!.lock('AIUpdateInterface::update')
      // strangely, dead things need to NOT sleep at all. (but they don't stay dead for long,
      // so this is not too bad.)
      subMachineSleep = UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // do this objects movement
    const tmp = this.doLocomotor()
    if (tmp < subMachineSleep) subMachineSleep = tmp

    this.m_isInUpdate = false

    if (this.m_completedWaypoint !== null) {
      // sleep NONE here so that it will get reset next frame.
      // this happen infrequently, so it shouldn't be an issue.
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    } else return subMachineSleep
  }
  transferAttack(fromID: ObjectID, toID: ObjectID): void {
    const newTarget = G.TheGameLogic!.findObjectByID(toID)

    if (this.m_currentVictimID === fromID) this.m_currentVictimID = toID

    let goalObj = this.getStateMachine()!.getGoalObject()
    if (goalObj && goalObj.getID() === fromID) this.getStateMachine()!.setGoalObject(newTarget)

    if (RTS.GENERALS) return

    // Transfer the turrets too this frame.
    for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
      goalObj = this.getTurretTargetObject(i as WhichTurretType, false)
      if (goalObj && goalObj.getID() === fromID) {
        this.setTurretTargetObject(i as WhichTurretType, newTarget, true)
      }
    }
  }
  setCurrentVictim(nemesis: Object | null): void {
    if (nemesis === null) {
      // be paranoid, in case we are called from dtors, etc.
      if (this.m_currentVictimID !== ObjectID.INVALID_ID) {
        const self = this.getObject()
        const target = G.TheGameLogic!.findObjectByID(this.m_currentVictimID)
        if (self !== null && target !== null) {
          const targetAI = target.getAI()
          if (targetAI) {
            targetAI.addTargeter(self.getID(), false)
          }
        }
      }

      this.m_currentVictimID = ObjectID.INVALID_ID
    } else {
      // we don't add a targeter here, since we usually want to defer that until we are actually aiming
      // (as opposed to, say, approaching) the victim.
      this.m_currentVictimID = nemesis.getID()
    }
  }
  getCurrentVictim(): Object | null {
    if (this.m_currentVictimID !== ObjectID.INVALID_ID) return G.TheGameLogic!.findObjectByID(this.m_currentVictimID)

    return null
  }
  notifyVictimIsDead(): void {}
  getCurrentVictimPos(): Coord3D | null {
    if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) {
      if (this.m_currentVictimID === ObjectID.INVALID_ID) {
        return this.getStateMachine()!.getGoalPosition()
      }
    }

    return null
  }
  setLocomotorUpgrade(set: boolean): void {
    this.m_upgradedLocomotors = set
    if (this.m_curLocomotorSet === LocomotorSetType.LOCOMOTORSET_NORMAL || this.m_curLocomotorSet === LocomotorSetType.LOCOMOTORSET_NORMAL_UPGRADED) {
      this.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    }
  }
  wakeUpAndAttemptToTarget(): void {
    if (!this.isIdle()) {
      return
    }

    const now = G.TheGameLogic!.getFrame()
    this.m_nextMoodCheckTime = now
    this.m_randomlyOffsetMoodCheck = true
  }
  resetNextMoodCheckTime(): void {
    const now = G.TheGameLogic!.getFrame()
    this.m_nextMoodCheckTime = (now + G.TheAI!.getAiData()!.m_forceIdleFramesCount) >>> 0
    this.m_randomlyOffsetMoodCheck = true
  }
  setNextMoodCheckTime(frame: number): void {
    this.m_nextMoodCheckTime = frame
    this.m_randomlyOffsetMoodCheck = false
  }
  getNextMoodTarget(calledByAI: boolean, calledDuringIdle: boolean): Object | null {
    const obj = this.getObject()!

    // if we're dead, we can't attack
    if (obj.isEffectivelyDead()) return null

    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY)) {
      return null // we are doing a special ability.  Shouldn't auto-acquire a target at this time.  jba.
    }

    const d = this.getAIUpdateModuleData()!

    if (calledDuringIdle) {
      if ((d.m_autoAcquireEnemiesWhenIdle & AutoAcquireStates.AAS_Idle) === 0) {
        return null
      }
    }

    // srj sez: this should ignore calledDuringIdle, despite what the name of the bit implies.
    if (this.isAttacking() && (d.m_autoAcquireEnemiesWhenIdle & AutoAcquireStates.AAS_Idle_Not_While_Attacking) !== 0) {
      return null
    }

    // Check if unit is stealthed... is so we won't acquire targets unless he has AutoAcquireWhenIdle = Yes Stealthed.
    if (calledDuringIdle) {
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
        if (!this.canAutoAcquireWhileStealthed()) {
          const container = obj.getContainedBy()
          if (!(container && container.getContain()!.isPassengerAllowedToFire())) {
            // Being in a firing container is an exception to this veto.
            return null
          }
        }
      }
    }

    const now = G.TheGameLogic!.getFrame()

    // Check if team auto targets same victim.
    let teamVictim: Object | null = null
    if (calledByAI && obj.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
      teamVictim = obj.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        // Make sure we can attack the team victim.  Mixed teams can acquire aircraft, and units like toxin tractors shouldn't acquire aircraft.
        const result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, teamVictim, CommandSourceType.CMD_FROM_AI)
        if (!RTS.GENERALS && result !== CanAttackResult.ATTACKRESULT_POSSIBLE && result !== CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
          teamVictim = null // Can't attack him.
        }
      }

      if (teamVictim && this.getAttitude() >= AttitudeType.AI_NORMAL) return teamVictim
    }

    if (calledByAI) {
      // make sure it's time to check again.
      if (now < this.m_nextMoodCheckTime) return null

      const checkRate = d.m_moodAttackCheckRate | 0
      this.m_nextMoodCheckTime = (now + checkRate) >>> 0
      if (this.m_randomlyOffsetMoodCheck) {
        const halfRate = checkRate >> 1
        this.m_nextMoodCheckTime = (this.m_nextMoodCheckTime + GameLogicRandomValue(-halfRate, halfRate)) >>> 0
        this.m_randomlyOffsetMoodCheck = false
      }
    }

    // Use Guard Outer, which typically corresponds to the total range
    let rangeToFindWithin = AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD)

    if (rangeToFindWithin <= 0) return null

    // If we are contained by an object, add it's bounding radius so that large buildings can auto acquire everything in outer ranges.
    const container = obj.getContainedBy()
    if (container) {
      rangeToFindWithin = fround(rangeToFindWithin + container.getGeometryInfo().getBoundingCircleRadius())
    }

    const moodMatrixVal = this.getMoodMatrixValue()
    if ((moodMatrixVal & MoodMatrixParameters.MM_Controller_AI) && (moodMatrixVal & MoodMatrixParameters.MM_Mood_Passive)) {
      const bmi = obj.getBodyModule()
      if (!bmi) return null

      // Do not allow units that healed me to get acquired! They are our friends!!!
      if (RTS.GENERALS || bmi.getLastDamageInfo()!.in.m_damageType !== DamageType.DAMAGE_HEALING) {
        return G.TheGameLogic!.findObjectByID(bmi.getLastDamageInfo()!.in.m_sourceID)
      }
    }
    let flags: number = AI_CAN_ATTACK
    if (G.TheAI!.getAiData()!.m_attackUsesLineOfSight) {
      if (obj.isKindOf(KindOfType.KINDOF_ATTACK_NEEDS_LINE_OF_SIGHT)) {
        flags |= AI_CAN_SEE
      }
    }

    if (G.TheAI!.getAiData()!.m_attackIgnoreInsignificantBuildings) {
      flags |= AI_IGNORE_INSIGNIFICANT_BUILDINGS
    }

    if (d.m_autoAcquireEnemiesWhenIdle & AutoAcquireStates.AAS_Idle_Attack_Buildings) {
      flags |= AI_ATTACK_BUILDINGS
    }

    // if we're called by AI, and are human controlled, then our AI will not allow us to pursue the target. therefore, we should ensure that we only
    // look for targets that are already within attack range (as opposed to vision range).
    if (calledByAI && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) {
      flags |= AI_WITHIN_ATTACK_RANGE
    }

    // Instead of shroud affecting the ability to attack, it affects the ability to target.
    if (calledByAI && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) {
      flags |= AI_UNFOGGED
    }

    const newVictim = G.TheAI!.findClosestEnemy(obj, rangeToFindWithin, flags, this.getAttackInfo())

    return newVictim
  }
  getNextMoodCheckTime(): number { return this.m_nextMoodCheckTime }
  getMoodMatrixValue(): number {
    let returnVal = 0
    // seems like a weird way to get my controlling object, but I don't see another
    if (!this.getStateMachine()) {
      return returnVal
    }

    const owner = this.getObject()!
    const player = owner.getControllingPlayer()

    if (!player) {
      return returnVal
    }

    if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) {
      returnVal |= MoodMatrixParameters.MM_Controller_Player
      // Human units don't have a mood.
    } else {
      returnVal |= MoodMatrixParameters.MM_Controller_AI
      switch (this.getAttitude()) {
        case AttitudeType.AI_SLEEP: returnVal |= MoodMatrixParameters.MM_Mood_Sleep; break
        case AttitudeType.AI_PASSIVE: returnVal |= MoodMatrixParameters.MM_Mood_Passive; break
        case AttitudeType.AI_NORMAL: returnVal |= MoodMatrixParameters.MM_Mood_Normal; break
        case AttitudeType.AI_ALERT: returnVal |= MoodMatrixParameters.MM_Mood_Alert; break
        case AttitudeType.AI_AGGRESSIVE: returnVal |= MoodMatrixParameters.MM_Mood_Aggressive; break
        default: returnVal |= MoodMatrixParameters.MM_Mood_Normal; break
      }
    }

    if (this.getLocomotorSet().getValidSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) {
      returnVal |= MoodMatrixParameters.MM_UnitType_Air
    } else {
      if (this.m_turretAI[0] !== null) {
        returnVal |= MoodMatrixParameters.MM_UnitType_Turreted
      } else {
        returnVal |= MoodMatrixParameters.MM_UnitType_NonTurreted
      }
    }

    return returnVal
  }
  getMoodMatrixActionAdjustment(action: MoodMatrixAction): number {
    // Angry Mob Members (but not Nexi) are never subject to moods. In particular, they must never convert a move into an attack move,
    // since MobMemberSlavedUpdate expects a moveto to remain a moveto. This is a unique and safe combination that applies only to mob members. (srj)
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_INFANTRY) && this.getObject()!.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) {
      return MoodActionAdjustment.MAA_Action_Ok
    }

    const moodMatrix = this.getMoodMatrixValue()
    let returnVal = 0

    if (moodMatrix & MoodMatrixParameters.MM_Controller_Player) {
      // Player-controlled units can always do actions (from a mood perspective, at any rate)
      returnVal = MoodActionAdjustment.MAA_Action_Ok
      return returnVal
    }

    returnVal = MoodActionAdjustment.MAA_Action_Ok
    switch (action) {
      case MoodMatrixAction.MM_Action_Idle:
        switch (moodMatrix & MoodMatrixParameters.MM_Mood_Bitmask) {
          case MoodMatrixParameters.MM_Mood_Sleep: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_IgnoreAll; break
          case MoodMatrixParameters.MM_Mood_Passive: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_WaitForAttack; break
          case MoodMatrixParameters.MM_Mood_Normal: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Alert: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_Alert; break
          case MoodMatrixParameters.MM_Mood_Aggressive: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_Aggressive; break
        }
        break
      case MoodMatrixAction.MM_Action_Move:
        switch (moodMatrix & MoodMatrixParameters.MM_Mood_Bitmask) {
          case MoodMatrixParameters.MM_Mood_Sleep: returnVal = MoodActionAdjustment.MAA_Action_To_Idle | MoodActionAdjustment.MAA_Affect_Range_IgnoreAll; break
          case MoodMatrixParameters.MM_Mood_Passive: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_WaitForAttack; break
          case MoodMatrixParameters.MM_Mood_Normal: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Alert: returnVal = MoodActionAdjustment.MAA_Action_To_AttackMove | MoodActionAdjustment.MAA_Affect_Range_Alert; break
          case MoodMatrixParameters.MM_Mood_Aggressive: returnVal = MoodActionAdjustment.MAA_Action_To_AttackMove | MoodActionAdjustment.MAA_Affect_Range_Aggressive; break
        }
        break
      case MoodMatrixAction.MM_Action_Attack:
        switch (moodMatrix & MoodMatrixParameters.MM_Mood_Bitmask) {
          case MoodMatrixParameters.MM_Mood_Sleep: returnVal = MoodActionAdjustment.MAA_Action_To_Idle | MoodActionAdjustment.MAA_Affect_Range_IgnoreAll; break
          case MoodMatrixParameters.MM_Mood_Passive: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Normal: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Alert: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Aggressive: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
        }
        break
      // Nobody asks for MM_Action_AttackMove.
    }

    return returnVal
  }
  setAttitude(tude: AttitudeType): void {
    this.m_attitude = tude
  }
  evaluateMoraleBonus(): void {
    const us = this.getObject()!
    let horde = false
    let nationalism = false
    let fanaticism = false

    // do we have nationalism
    if (evaluateMoraleBonus_statics.nationalismTemplate === undefined) evaluateMoraleBonus_statics.nationalismTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_Nationalism')
    const { nationalismTemplate } = evaluateMoraleBonus_statics
    const player = us.getControllingPlayer()
    if (player && nationalismTemplate && player.hasUpgradeComplete(nationalismTemplate)) nationalism = true

    // do we have fanaticism
    if (evaluateMoraleBonus_statics.fanaticismTemplate === undefined) evaluateMoraleBonus_statics.fanaticismTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_Fanaticism')
    const { fanaticismTemplate } = evaluateMoraleBonus_statics
    if (player && fanaticismTemplate && player.hasUpgradeComplete(fanaticismTemplate)) fanaticism = true

    // are we in a horde
    for (const u of us.getBehaviorModules()) {
      const hui = u.getHordeUpdateInterface()
      if (hui && hui.isInHorde()) {
        horde = true

        // Outside of a horde the upgrades also count for a unit to which its data does not allow them. In the reference they never do.
        if (!hui.isAllowedNationalism()) {
          nationalism = false
          fanaticism = false
        }
      }
    }

    if (horde) {
      us.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HORDE)
    } else us.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HORDE)

    if (nationalism) {
      us.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_NATIONALISM)
      if (fanaticism) us.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_FANATICISM)
      else us.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_FANATICISM)
    } else us.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_NATIONALISM)
  }
  canPathThroughUnits(): boolean { return this.m_canPathThroughUnits }
  setCanPathThroughUnits(canPath: boolean): void {
    this.m_canPathThroughUnits = canPath
    if (canPath) this.m_isBlockedAndStuck = false
  }
  notifyCrate(id: ObjectID): void { this.m_crateCreated = id }
  getCrateID(): ObjectID { return this.m_crateCreated }
  /** The crate that this unit of the computer has made by killing somebody, if it wants it. A closed fault: the original clears the number before it looks for the crate, and so never finds one. */
  checkForCrateToPickup(): Object | null {
    const crate = Pro.repairs ? G.TheGameLogic!.findObjectByID(this.m_crateCreated) : null
    this.m_crateCreated = ObjectID.INVALID_ID
    return crate?.getBehaviorModules().some(module => module.getCollide()?.wouldLikeToCollideWith(this.getObject())) ? crate : null
  }
  setIgnoreCollisionTime(frames: number): void { this.m_ignoreCollisionsUntil = (G.TheGameLogic!.getFrame() + frames) >>> 0 }
  setQueueForPathTime(frames: number): void {
    if (frames >= UpdateSleepTime.UPDATE_SLEEP_NONE && this.getWakeFrame() > UPDATE_SLEEP(frames)) {
      if (this.m_isInUpdate) {
        // we're changing this while in our own update (probably via a move state).
        // just do nothing, since update will calculate the correct sleep behavior at the end.
      } else this.setWakeFrame(this.getObject(), UPDATE_SLEEP(frames))
    }
    this.m_queueForPathFrame = frames ? (G.TheGameLogic!.getFrame() + frames) >>> 0 : 0
  }
  friend_setLastCommandSource(source: CommandSourceType): void { this.m_lastCommandSource = source }
  canAutoAcquire(): boolean { return this.getAIUpdateModuleData()!.m_autoAcquireEnemiesWhenIdle !== 0 }
  canAutoAcquireWhileStealthed(): boolean {
    if (this.getObject() && this.getObject()!.getStealth() && this.getObject()!.getStealth()!.isGrantedBySpecialPower()) return true
    return (this.getAIUpdateModuleData()!.m_autoAcquireEnemiesWhenIdle & AutoAcquireStates.AAS_Idle_Stealthed) !== 0
  }
  /**
   * AIUpdates run in the initial phase.
   *
   * It's actually quite important that AI (the thing that drives Locomotors) and Physics
   * run in the same order, relative to each other, for a given object; otherwise,
   * interesting oscillations can occur in some situations, with friction being applied
   * either before or after the locomotive force, making for huge stuttery messes. (srj)
   */
  override getUpdatePhase(): SleepyUpdatePhase { return SleepyUpdatePhase.PHASE_INITIAL }
  setGoalPositionClipped(in_: Coord3D | null, cmdSource: CommandSourceType): void {
    if (in_) {
      const tmp = in_.clone()
      if (cmdSource === CommandSourceType.CMD_FROM_PLAYER) {
        let fudge = fround(G.TheWritableGlobalData!.m_partitionCellSize * 0.5)
        if (this.getObject()!.isKindOf(KindOfType.KINDOF_AIRCRAFT) && this.getObject()!.isSignificantlyAboveTerrain() && this.m_curLocomotor !== null) {
          // aircraft must stay further away from the map edges, to prevent getting "lost"
          fudge = Math.max(fudge, this.m_curLocomotor.getPreferredHeight())
        }
        const mapRegion = new Region3D()
        G.TheTerrainLogic!.getExtent(mapRegion)
        if (tmp.x < fround(mapRegion.lo.x + fudge)) tmp.x = fround(mapRegion.lo.x + fudge)
        if (tmp.x > fround(mapRegion.hi.x - fudge)) tmp.x = fround(mapRegion.hi.x - fudge)
        if (tmp.y < fround(mapRegion.lo.y + fudge)) tmp.y = fround(mapRegion.lo.y + fudge)
        if (tmp.y > fround(mapRegion.hi.y - fudge)) tmp.y = fround(mapRegion.hi.y - fudge)
      }
      this.getStateMachine()!.setGoalPosition(tmp)
    } else this.getStateMachine()!.setGoalPosition(null)
  }
  isAllowedToRespondToAiCommands(parms: AICommandParms | null): boolean {
    // the dead don't listen very well
    // (unless they are seeking to feed on the brains of the living)
    // [urrr, need brains]
    if (this.getObject()!.isEffectivelyDead()) return false

    // We're catching the sleep mood here. AI Units that are asleep actually ignore all commands.
    // (See the AI Mood matrix for more info)
    const moodParms = this.getMoodMatrixValue()
    if (
      moodParms & MoodMatrixParameters.MM_Controller_AI && moodParms & MoodMatrixParameters.MM_Mood_Sleep &&
      parms!.m_cmd !== AICommandType.AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING
    ) return false

    const data = this.getAIUpdateModuleData()!

    const forbidden = data.m_forbidPlayerCommands

    if (parms!.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER && forbidden) return false
    // THIS IS JUST FOR THE SPECTREGUNSHIP FOR NOW...
    // IT LOCKS OUT USER INPUT,
    // ALLOWING ONLY THE SPECTREUPDATE TO COMMAND IT VIA CMD_FROM_AI
    // AUTHOR, LORENZEN... 5/15/03

    return true
  }
  getAttitude(): AttitudeType {
    return this.m_attitude
  }
  /** Returns TRUE if we are blocked from moving by the other object. */
  blockedBy(other: Object | null): boolean {
    const goalPos = this.getStateMachine()!.getGoalPosition()!
    const obj = this.getObject()!
    const pos = obj.getPosition()!
    const goalCell = this.getPathfindGoalCell()!

    // If we are near our final goal, don't get stuck.
    if (goalCell.x > 0 && goalCell.y > 0) {
      const dx = Math.abs(fround(goalPos.x - pos.x))
      const dy = Math.abs(fround(goalPos.y - pos.y))
      if (dx < PATHFIND_CELL_SIZE_F && dy < PATHFIND_CELL_SIZE_F) return false // If we're approaching our goal, ignore obstacles.
    }

    const canCrush = obj.canCrushOrSquish(other, CrushSquishTestType.TEST_CRUSH_OR_SQUISH)
    if (canCrush) return false // just run over them.

    const aiOther = other!.getAI()

    if (!aiOther!.isDoingGroundMovement()) return false // Can't be blocked if the other is airborne.
    if (!aiOther) return false // Ignore it.

    if (this.getCurLocomotor() && this.getCurLocomotor()!.isMovingBackwards()) return false // don't collide.
    const otherMoving = aiOther.m_locomotorGoalType !== AIUpdateInterface_LocoGoalType.NONE
    const otherPos = other!.getPosition()!
    let dx = fround(pos.x - otherPos.x)
    let dy = fround(pos.y - otherPos.y)
    const curDSqr = fround(fround(dx * dx) + fround(dy * dy))

    // Infantry doesn't tend to impede other infantry...
    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && other!.isKindOf(KindOfType.KINDOF_INFANTRY)) return false // INFANTRY_MOVES_THROUGH_INFANTRY

    if (curDSqr < fround(fround(PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) * fround(0.0001))) {
      // Somehow 2 units ended up on the same grid.
      // Lowest path priority wins.
      return this.hasHigherPathPriority(aiOther)
    }

    // we've been blocked for a while.  If we're crossing, just move through.
    const ourDir = obj.getUnitDirectionVector2D()!
    const theirDir = other!.getUnitDirectionVector2D()!
    // Dot product is our directions projected onto each other.
    const dotProduct = fround(fround(ourDir.x * theirDir.x) + fround(ourDir.y * theirDir.y))
    if (this.getNumFramesBlocked() > LOGICFRAMES_PER_SECOND) {
      if (dotProduct <= 0) return false // we are not moving in the same direction.
    }

    const collisionAngle = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(obj, otherPos)
    const otherAngle = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(other, pos)
    let angleLimit = fround(PI / 4) // 45 degrees.
    if (collisionAngle > fround(PI / 2) || collisionAngle < fround(-PI / 2)) return false // we're moving away.
    if (!otherMoving) angleLimit = fround(angleLimit * 0.75)
    if (collisionAngle > angleLimit || collisionAngle < -angleLimit) {
      if (dotProduct <= 0) return false // we are not moving in the same direction.
      if (otherMoving && (otherAngle > angleLimit || otherAngle < -angleLimit)) {
        // See if we're running into each other.
        dx = fround(dx + fround(ourDir.x - theirDir.x))
        dy = fround(dy + fround(ourDir.y - theirDir.y))
        if (curDSqr > fround(fround(dx * dx) + fround(dy * dy))) {
          if (this.hasHigherPathPriority(aiOther)) return false // Lowest path priority wins.
        } else return false // moving away, so no need for corrective action.
      } else return false // Off angle, and they're not moving, so we aren't moving into each other.
    }

    if (!aiOther.isAiInDeadState()) return true

    return false
  }
  /** Returns TRUE if we need to rotate to point in our path's direcion. */
  needToRotate(): boolean {
    if (this.isWaitingForPath()) return true // new path will probably require rotation.

    if (this.getCurLocomotor() && this.getCurLocomotor()!.getWanderWidthFactor() > 0) return false // wanderers don't need to rotate.

    let deltaAngle = 0
    if (this.getPath()) {
      this.getPath()!.computePointOnPath(this.getObject(), this.m_locomotorSet, this.getObject()!.getPosition()!, pointOnPath)
      deltaAngle = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(this.getObject(), pointOnPath.posOnPath)
    }

    if (Math.abs(deltaAngle) > fround(PI / 30)) return true

    return false
  }
  /** Returns max speed we can have and not run into unit that is blocking us. */
  calculateMaxBlockedSpeed(other: Object | null): number {
    const obj = this.getObject()!
    const ourDir = obj.getUnitDirectionVector2D()!
    const otherDir = other!.getUnitDirectionVector2D()!
    // Dot product is our directions projected onto each other.
    vectorToOther.x = fround(other!.getPosition()!.x - obj.getPosition()!.x)
    vectorToOther.y = fround(other!.getPosition()!.y - obj.getPosition()!.y)
    vectorToOther.normalize()
    let dotProduct = fround(fround(vectorToOther.x * otherDir.x) + fround(vectorToOther.y * otherDir.y))
    if (dotProduct < 0) return 0 // They are running into us.

    const speedFactor = dotProduct
    const otherPhysics = other!.getPhysics()
    if (!otherPhysics) return this.m_curMaxBlockedSpeed
    otherVel.set(otherPhysics.getVelocity()!)
    otherVel.z = 0
    // Calculate how fast other is moving away from us...
    const awaySpeed = fround(otherVel.length() * speedFactor)

    // Now calculate the amount we are moving relative to towards them...
    dotProduct = fround(fround(vectorToOther.x * ourDir.x) + fround(vectorToOther.y * ourDir.y))
    if (dotProduct <= 0) {
      // Unexpected - we are moving away.  Shouldn't be blocked...
      return this.m_curMaxBlockedSpeed
    }
    let maxSpeed = fround(awaySpeed / dotProduct)
    if (other!.getFormationID() !== FormationID.NO_FORMATION_ID && obj.getFormationID() === other!.getFormationID()) {
      maxSpeed = fround(maxSpeed * fround(0.55)) // don't let formations crowd each other.
    }
    if (maxSpeed > this.m_curMaxBlockedSpeed) return this.m_curMaxBlockedSpeed
    return maxSpeed
  }
  /**
   * A repair, by the rules Original too, since nobody can play on without it (docs/repairs.md). In a mission, who follows the way of a script and has stood blocked on one spot for a minute
   * goes through whoever bars it. The original has a way out after a second (blockedBy), but processCollision() begins that second anew as long as somebody still has to turn, and who is barred does not get to turn.
   */
  private goesThroughWhoeverBarsIt(): void {
    const state = this.m_isBlocked ? this.getCurrentStateID() : AIStateType.AI_IDLE
    const isOnItsWay = state >= AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_TEAM && state <= AIStateType.AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT
    if (!isOnItsWay || !G.TheGameLogic!.isInSinglePlayerGame()) {
      this.m_wedgedFrames = 0
      return
    }
    const pos = this.getObject()!.getPosition()!
    const hasMoved = Math.abs(fround(pos.x - this.m_wedgedAt.x)) > PATHFIND_CELL_SIZE_F / 2 || Math.abs(fround(pos.y - this.m_wedgedAt.y)) > PATHFIND_CELL_SIZE_F / 2
    if (this.m_wedgedFrames === 0 || hasMoved) {
      this.m_wedgedFrames = 1
      this.m_wedgedAt.set(pos)
    } else if (++this.m_wedgedFrames >= 60 * LOGICFRAMES_PER_SECOND) {
      this.m_wedgedFrames = 0
      this.m_ignoreCollisionsUntil = G.TheGameLogic!.getFrame() + 3 * LOGICFRAMES_PER_SECOND
    }
  }
  /** Compute drive forces */
  doLocomotor(): UpdateSleepTime {
    const obj = this.getObject()!
    if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    // In a large battle each unit looks in each fourth frame, on what ground it stands.
    if (!Large.on || !this.m_curLocomotor || ((G.TheGameLogic!.getFrame() + obj.getID()) & 3) === 0) this.chooseGoodLocomotorFromCurrentSet()

    if (this.m_isBlocked) ++this.m_blockedFrames
    else this.m_blockedFrames = 0
    this.goesThroughWhoeverBarsIt()

    this.m_isBlocked = false

    const blocked = doLocomotor_blocked
    blocked.value = this.m_blockedFrames > 0
    let requiresConstantCalling = true // assume the worst.

    if (this.m_curLocomotor) {
      this.m_curLocomotor.setPhysicsOptions(obj)

      if (this.isAiInDeadState() && !this.m_curLocomotor.getLocomotorWorksWhenDead()) {
        // now it's over, I'm dead, and I haven't done anything that I want,
        // or, I'm still alive, and there's nothing I want to do
      } else {
        switch (this.m_locomotorGoalType) {
          case AIUpdateInterface_LocoGoalType.POSITION_EXPLICIT: {
            let speed = this.m_desiredSpeed
            const myMaxSpeed = this.m_curLocomotor.getMaxSpeedForCondition(obj.getBodyModule()!.getDamageState())
            if (speed === FAST_AS_POSSIBLE || speed > myMaxSpeed) speed = myMaxSpeed
            this.m_curLocomotor.locoUpdate_moveTowardsPosition(obj, this.m_locomotorGoalData, 0, speed, blocked)
            this.m_doFinalPosition = false
            break
          }

          case AIUpdateInterface_LocoGoalType.POSITION_ON_PATH: {
            if (!this.getPath()) {
              if (this.m_waitingForPath) return UpdateSleepTime.UPDATE_SLEEP_FOREVER // Can't move till we get our path.
              break
            }
            const goalPos = doLocomotor_goalPos
            let onPathDistToGoal: number
            if (!this.isDoingGroundMovement()) {
              // airborne locomotor.  Get the goal and distance direct to the goal, don't consider obstacles.
              onPathDistToGoal = this.getPath()!.computeFlightDistToGoal(obj.getPosition(), goalPos)
            } else {
              // Compute the actual goal position along the path to move towards.  Consider
              // obstacles, and follow the intermediate path points.
              this.getPath()!.computePointOnPath(obj, this.m_locomotorSet, obj.getPosition()!, pointOnPath)
              onPathDistToGoal = pointOnPath.distAlongPath
              goalPos.set(pointOnPath.posOnPath)
              // layer is a possible bridge in the path.  Check & set the layer if applicable.
              G.TheAI!.pathfinder()!.updateLayer(obj, pointOnPath.layer)
            }

            let speed = this.m_desiredSpeed
            const myMaxSpeed = this.m_curLocomotor.getMaxSpeedForCondition(obj.getBodyModule()!.getDamageState())
            if (speed === FAST_AS_POSSIBLE || speed > myMaxSpeed) speed = myMaxSpeed

            const place = Large.on ? obj.friend_getPartitionData()?.m_place ?? -1 : -1
            if (place >= 0 && !this.m_canPathThroughUnits && this.isDoingGroundMovement()) {
              const free = fround(G.ThePartitionManager!.m_crowd!.steer(place, this, goalPos, onPathDistToGoal, speed))
              blocked.value = free < speed
              if (blocked.value) this.m_isBlocked = free < fround(speed * fround(0.1)) // It counts as blocked when it hardly moves.
              speed = free
            } else if (blocked.value && speed > this.m_curMaxBlockedSpeed) {
              speed = this.m_curMaxBlockedSpeed
              if (this.m_bumpSpeedLimit > speed) this.m_bumpSpeedLimit = speed
              this.m_bumpSpeedLimit = fround(this.m_bumpSpeedLimit * fround(0.95))
              speed = this.m_bumpSpeedLimit
            } else {
              blocked.value = false
              if (this.m_bumpSpeedLimit < FAST_AS_POSSIBLE) {
                if (this.m_bumpSpeedLimit < fround(speed * fround(0.2))) this.m_bumpSpeedLimit = fround(speed * fround(0.2))
                this.m_bumpSpeedLimit = fround(this.m_bumpSpeedLimit * fround(1.05))
              }
              if (speed > this.m_bumpSpeedLimit) speed = this.m_bumpSpeedLimit
            }

            this.m_curLocomotor.locoUpdate_moveTowardsPosition(obj, goalPos, fround(onPathDistToGoal + this.getPathExtraDistance()), speed, blocked)

            this.m_doFinalPosition = false
            break
          }

          case AIUpdateInterface_LocoGoalType.ANGLE:
            this.m_curLocomotor.locoUpdate_moveTowardsAngle(obj, this.m_locomotorGoalData.x)
            this.m_doFinalPosition = false
            break

          case AIUpdateInterface_LocoGoalType.NONE: {
            const place = Large.on ? obj.friend_getPartitionData()?.m_place ?? -1 : -1
            const crowd = G.ThePartitionManager!.m_crowd
            if (place >= 0 && crowd!.isAside(place)) {
              const to = crowd!.placeAside(place, doLocomotor_goalPos)
              if (to) {
                const maxSpeed = this.m_curLocomotor.getMaxSpeedForCondition(obj.getBodyModule()!.getDamageState())
                const pace = fround(crowd!.paceAside(place, maxSpeed))
                blocked.value = pace < maxSpeed
                obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
                this.m_curLocomotor.locoUpdate_moveTowardsPosition(obj, to, 0, pace, blocked)
                break
              }
              obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
            }
            requiresConstantCalling = this.m_curLocomotor.locoUpdate_maintainCurrentPosition(obj)
            if (place >= 0 && crowd!.isAside(place)) requiresConstantCalling = true
            break
          }
        }
      }

      if (!blocked.value && this.m_blockedFrames > 1 && !Large.on) this.m_blockedFrames = 1

      // After our movement for the frame, update our AirborneTarget flag.
      if (obj.getHeightAboveTerrain() > this.m_curLocomotor.getAirborneTargetingHeight()) obj.setStatus(OBJECT_STATUS_AIRBORNE_TARGET_MASK)
      else obj.clearStatus(OBJECT_STATUS_AIRBORNE_TARGET_MASK)

      this.m_curMaxBlockedSpeed = FAST_AS_POSSIBLE
    }

    if (
      this.m_curLocomotor !== null &&
      this.m_locomotorGoalType === AIUpdateInterface_LocoGoalType.NONE &&
      !this.m_doFinalPosition &&
      !this.m_isBlocked &&
      !requiresConstantCalling
    ) return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    else return UpdateSleepTime.UPDATE_SLEEP_NONE
  }
  chooseGoodLocomotorFromCurrentSet(): void {
    const prevLoco = this.m_curLocomotor

    let newLoco = G.TheAI!.pathfinder()!.chooseBestLocomotorForPosition(this.getObject()!.getLayer(), this.m_locomotorSet, this.getObject()!.getPosition())

    if (newLoco === null) {
      if (prevLoco !== null) {
        /* due to physics, we might slight into a cell for which we have no loco
          (eg, cliff) and get stuck. this is bad. as a solution, we do this.
          this may look a little funny, but as a practical matter, it works well,
          since the pathfinder will prevent us from doing any significant "wrong" terrain. */
        newLoco = prevLoco
      } else {
        /* this can happen for a newly-created object, which might come into being in
          the middle of an obstacle. for now, we just fake it and choose a ground locomotor. */
        newLoco = this.m_locomotorSet.findLocomotor(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND)
      }
    }

    this.m_curLocomotor = newLoco

    if (prevLoco !== this.m_curLocomotor) {
      // make sure the group's speed will be recalculated
      if (this.getGroup()) this.getGroup()!.recomputeGroupSpeed()

      // turn off precision-z-pos anytime the loco changes, just in case,
      // since it should only be enabled in very special cases
      this.m_curLocomotor!.setUsePreciseZPos(false)
      // ditto for no-slow-down.
      this.m_curLocomotor!.setNoSlowDownAsApproachingDest(false)
      // ditto for ultra-accuracy.
      this.m_curLocomotor!.setUltraAccurate(false)
    }
  }
  setLastCommandSource(source: CommandSourceType): void {
    this.m_lastCommandSource = source
  }
  /** subclasses may want to override this, to use a subclass of AIStateMachine. */
  makeStateMachine(): AIStateMachine | null { return new AIStateMachine(this.getObject(), 'AIUpdateInterfaceMachine') }
  getTreatAsAircraftForLocoDistToGoal(): boolean {
    let treatAsAircraft = !this.isDoingGroundMovement()
    if (this.getPathExtraDistance() > PATHFIND_CLOSE_ENOUGH) {
      // We are following a waypoint or other multiple point path, so use the "easy" success criteria.
      treatAsAircraft = true
    }
    if (this.m_curLocomotor && this.m_curLocomotor.getAppearance() === LocomotorAppearance.LOCO_HOVER) {
      // Hovercrafts are very sloppy.  So use aircraft tests for distance to goal.  jba.
      treatAsAircraft = true
    }
    return treatAsAircraft
  }
  getStateMachine(): AIStateMachine | null { return this.m_stateMachine }
  wakeUpNow(): void {
    if (this.getWakeFrame() > UpdateSleepTime.UPDATE_SLEEP_NONE) {
      if (this.m_isInUpdate) {
        // we're changing this while in our own update (probably via a move state).
        // just do nothing, since update will calculate the correct sleep behavior at the end.
      } else this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
  }
  getCurrentStateID(): number { return this.getStateMachine()!.getCurrentStateID() }
  friend_getGoalPathPosition(index: number): Coord3D | null { return this.getStateMachine()!.getGoalPathPosition(index) }
  friend_getWaypointGoalPathSize(): number {
    // it is VERY IMPORTANT to check for the current state type as being follow-path,
    // because "getGoalPath" and friends are used for other things (eg, jet takeoff and landing).
    if (this.getAIStateType() !== AIStateType.AI_FOLLOW_PATH) return 0

    return this.getStateMachine()!.getGoalPathSize()
  }
  friend_getCurrentGoalPathIndex(): number { return this.m_nextGoalPathIndex }
  friend_setCurrentGoalPathIndex(index: number): void { this.m_nextGoalPathIndex = index }
  getGoalObject(): Object | null { return this.getStateMachine()!.getGoalObject() }
  getGoalPosition(): Coord3D | null { return this.getStateMachine()!.getGoalPosition() }
  clearMoveOutOfWay(): void {
    this.m_moveOutOfWay1 = ObjectID.INVALID_ID
    this.m_moveOutOfWay2 = ObjectID.INVALID_ID
  }
  setTmpValue(val: number): void { this.m_tmpInt = val }
  getTmpValue(): number { return this.m_tmpInt }
  setAllowedToChase(allow: boolean): void { this.m_allowedToChase = allow }
  isAllowedToChase(): boolean { return this.m_allowedToChase }
  friend_notifyStateMachineChanged(): void { this.wakeUpNow() }
  /** this should only be called by load/save, or by chooseLocomotorSet. it does no sanity checking; it just jams it in. */
  chooseLocomotorSetExplicit(wst: LocomotorSetType): boolean {
    const set = this.getAIUpdateModuleData()!.findLocomotorTemplateVector(wst)
    if (set) {
      this.m_locomotorSet.clear()
      this.m_curLocomotor = null
      for (let i = 0; i < set.length; ++i) {
        const lt = set[i]
        if (lt) this.m_locomotorSet.addLocomotor(lt)
      }
      this.m_curLocomotorSet = wst
      return true
    }
    return false
  }
}
mixin(AIUpdateInterface, AICommandInterface)
