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

import { AI, AICommandInterface, AICommandParms, AICommandType, AIFreeToExitType, AIGroup, AIStateMachine, AIStateType, AIUpdateInterface_LocoGoalType, AIUpdateInterface_MAX_WAYPOINTS, AI_ATTACK_BUILDINGS, AI_CAN_ATTACK, AI_CAN_SEE, AI_IGNORE_INSIGNIFICANT_BUILDINGS, AI_UNFOGGED, AI_VISIONFACTOR_MOOD, AI_VISIONFACTOR_OWNERTYPE, AI_WITHIN_ATTACK_RANGE, AbleToAttackType, AssaultTransportAIInterface, AttackPriorityInfo, AttitudeType, AutoAcquireStates, CanAttackResult, CanEnterType, CommandButton, CommandSourceType, Coord2D, Coord3D, DamageInfo, DamageType, DeliverPayloadAIUpdate, DisabledMaskType, DisabledType, DistanceCalculationType, DozerAIInterface, FindPositionOptions, GUICommandType, GameLogicRandomValue, GuardMode, GuardTargetType, HackInternetAIInterface, HackInternetAIUpdate, ICoord2D, INI, JetAIUpdate, KindOfType, LOGICFRAMES_PER_SECOND, Locomotor, LocomotorSet, LocomotorSetType, LocomotorSurfaceType, LocomotorTemplate, MAX_COMMANDS_PER_SET, Module, ModuleData, MoodActionAdjustment, MoodMatrixAction, MoodMatrixParameters, MultiIniFieldParse, NameKeyType, Object, ObjectID, ObjectStatusMaskType, ObjectStatusTypes, PartitionFilterPossibleToAttack, PartitionFilterSameMapStatus, Path, PathfindServicesInterface, PhysicsBehavior, Player, PlayerType, PolygonTrigger, ProneUpdate, type Ref, Region3D, SleepyUpdatePhase, StaticNameKey, SupplyTruckAIInterface, Team, TheLocomotorSetNames, Thing, ThingTemplate, TurretAI, TurretAIData, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, Waypoint, WaypointID, WeaponAntiMaskType, WeaponBonusConditionType, WeaponSlotType, WhichTurretType, WorkerAIInterface, Xfer, XferMode, XferType, blank, mixin, ref, refTo, untranslated } from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround

export class AIUpdateModuleData extends UpdateModuleData {
  m_locomotorTemplates: Map<LocomotorSetType, (LocomotorTemplate | null)[]> = new Map()
  m_turretData: (TurretAIData | null)[] = Array.from({ length: 2 }, () => null)
  m_moodAttackCheckRate: number = 0
  m_forbidPlayerCommands: boolean = false
  m_turretsLinked: boolean = false
  m_autoAcquireEnemiesWhenIdle: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  override destroy(): void { return untranslated('AIUpdateModuleData::~AIUpdateModuleData') }
  override isAiModuleData(): boolean { return untranslated('AIUpdateModuleData::isAiModuleData') }
  findLocomotorTemplateVector(t: LocomotorSetType): (LocomotorTemplate | null)[] | null { return untranslated('AIUpdateModuleData::findLocomotorTemplateVector') }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AIUpdateModuleData::buildFieldParse') }
  static parseLocomotorSet(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('AIUpdateModuleData::parseLocomotorSet') }
  static parseTurret(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('AIUpdateModuleData::parseTurret') }
}

const key_DeliverPayloadAIUpdate = new StaticNameKey('DeliverPayloadAIUpdate')
const key_HackInternetAIUpdate = new StaticNameKey('HackInternetAIUpdate')
const proneModuleKey = new StaticNameKey('ProneUpdate')

/** The static variables of evaluateMoraleBonus. They are undefined until its first call. */
export const evaluateMoraleBonus_statics = {
  nationalismTemplate: undefined as UpgradeTemplate | null | undefined,
  fanaticismTemplate: undefined as UpgradeTemplate | null | undefined,
}

const ignoringStealth = new ObjectStatusMaskType(ObjectStatusMaskType.kInit, ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH)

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
  m_priorWaypointID: number = 0
  m_currentWaypointID: number = 0
  m_stateMachine: AIStateMachine | null = null
  m_nextEnemyScanTime: number = 0
  m_currentVictimID: ObjectID = 0 as ObjectID
  m_desiredSpeed: number = 0
  m_lastCommandSource: CommandSourceType = 0 as CommandSourceType
  m_guardMode: GuardMode = 0 as GuardMode
  m_guardTargetType: (GuardTargetType)[] = Array.from({ length: 2 }, () => 0 as GuardTargetType)
  m_locationToGuard: Coord3D = blank(() => new Coord3D())
  m_objectToGuard: ObjectID = 0 as ObjectID
  m_areaToGuard: PolygonTrigger | null = null
  m_attackInfo: AttackPriorityInfo | null = null
  m_waypointQueue: (Coord3D)[] = Array.from({ length: 16 }, () => blank(() => new Coord3D()))
  m_waypointCount: number = 0
  m_waypointIndex: number = 0
  m_completedWaypoint: Waypoint | null = null
  m_path: Path | null = null
  m_requestedVictimID: ObjectID = 0 as ObjectID
  m_requestedDestination: Coord3D = blank(() => new Coord3D())
  m_requestedDestination2: Coord3D = blank(() => new Coord3D())
  m_pathTimestamp: number = 0
  m_ignoreObstacleID: ObjectID = 0 as ObjectID
  m_pathExtraDistance: number = 0
  m_pathfindGoalCell: ICoord2D = blank(() => new ICoord2D())
  m_pathfindCurCell: ICoord2D = blank(() => new ICoord2D())
  m_blockedFrames: number = 0
  m_curMaxBlockedSpeed: number = 0
  m_bumpSpeedLimit: number = 0
  m_ignoreCollisionsUntil: number = 0
  m_queueForPathFrame: number = 0
  m_finalPosition: Coord3D = blank(() => new Coord3D())
  m_repulsor1: ObjectID = 0 as ObjectID
  m_repulsor2: ObjectID = 0 as ObjectID
  m_nextGoalPathIndex: number = 0
  m_moveOutOfWay1: ObjectID = 0 as ObjectID
  m_moveOutOfWay2: ObjectID = 0 as ObjectID
  m_locomotorSet: LocomotorSet = null as unknown as LocomotorSet
  m_curLocomotor: Locomotor | null = null
  m_curLocomotorSet: LocomotorSetType = 0 as LocomotorSetType
  m_locomotorGoalType: AIUpdateInterface_LocoGoalType = 0 as AIUpdateInterface_LocoGoalType
  m_locomotorGoalData: Coord3D = blank(() => new Coord3D())
  m_turretAI: (TurretAI | null)[] = Array.from({ length: 2 }, () => null)
  m_turretSyncFlag: WhichTurretType = 0 as WhichTurretType
  m_attitude: AttitudeType = 0 as AttitudeType
  m_nextMoodCheckTime: number = 0
  m_crateCreated: ObjectID = 0 as ObjectID
  m_tmpInt: number = 0
  m_doFinalPosition: boolean = false
  m_waitingForPath: boolean = false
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
  m_isRecruitable: boolean = false
  m_executingWaypointQueue: boolean = false
  m_retryPath: boolean = false
  m_allowedToChase: boolean = false
  m_isInUpdate: boolean = false
  m_fixLocoInPostProcess: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('AIUpdateInterface::AIUpdateInterface') }
  override destroy(): void { return untranslated('AIUpdateInterface::~AIUpdateInterface') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AIUpdateInterface::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AIUpdateInterface::getModuleNameKey') }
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
      if (attackName.value !== '') {
        // The script engine is loaded later, so this finds the infos from before the loading, or the default one. The reference repairs that.
        this.m_attackInfo = G.TheScriptEngine!.getAttackInfo(attackName.value)
      }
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
        this.m_path = new Path()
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
  }
  override loadPostProcess(): void {
    super.loadPostProcess()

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
        const PATHFIND_CELL_SIZE_F = 10
        const goalPos = new Coord3D()
        goalPos.x = fround(fround(this.m_pathfindGoalCell.x * PATHFIND_CELL_SIZE_F) + fround(PATHFIND_CELL_SIZE_F * 0.5))
        goalPos.y = fround(fround(this.m_pathfindGoalCell.y * PATHFIND_CELL_SIZE_F) + fround(PATHFIND_CELL_SIZE_F * 0.5))
        this.m_pathfindGoalCell.x = -1
        this.m_pathfindGoalCell.y = -1
        G.TheAI!.pathfinder()!.updateGoal(this.getObject(), goalPos, this.getObject()!.getLayer())
      }
    }
    // The queue of the pathfinder is not saved, so a unit that waits for its path gets none after loading. The reference repairs that.
  }
  getAIUpdateModuleData(): AIUpdateModuleData | null { return untranslated('AIUpdateInterface::getAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AIUpdateInterface::friend_newModuleData') }
  privateMoveToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (!this.getObject()!.isMobile()) return

    if (!this.isIdle() && cmdSource === CommandSourceType.CMD_FROM_AI) {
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
    if (weapon && weapon.isContactWeapon() && !this.isPathAvailable(localPos)) {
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
  privateCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void {
    if (!commandButton) {
      return
    }

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    // Scripts will have entire teams of multiple unit types and want to order units to do something... if they can, great.. if not, ignore.
    const owner = this.getObject()
    if (owner) {
      const ai = owner.getAI()
      if (ai) {
        // Make sure the owner has the same command button.
        const commandSet = G.TheControlBar!.findCommandSet(owner.getCommandSetString())
        if (commandSet) {
          for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
            const aCommandButton = commandSet.getCommandButton(i)
            if (commandButton === aCommandButton) {
              // ONLY NO TARGET VIA AI BUTTONS NEED BE IMPLEMENTED HERE!
              switch (commandButton.getCommandType()) {
                case GUICommandType.GUI_COMMAND_STOP:
                  ai.aiIdle(cmdSource)
                  break
              }
            }
          }
        }
      }
    }
  }
  privateCommandButtonPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void {
    // Electronic Arts looks the button up here as privateCommandButton does, and then has no command that it could give.
  }
  privateCommandButtonObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void {
    // The second is the reference's repair: a stored command can name an object that is gone.
    if (!commandButton || !obj) {
      return
    }

    if (this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) return

    // as in privateCommandButton
    const owner = this.getObject()
    if (owner) {
      const ai = owner.getAI()
      const commandSet = G.TheControlBar!.findCommandSet(owner.getCommandSetString())
      if (commandSet) {
        for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
          const aCommandButton = commandSet.getCommandButton(i)
          if (commandButton === aCommandButton) {
            // OBJECT BASED COMMANDS ONLY VIA AI
            switch (commandButton.getCommandType()) {
              case GUICommandType.GUI_COMMAND_COMBATDROP:
                if (ai) {
                  ai.aiCombatDrop(obj, obj.getPosition()!, cmdSource)
                }
                break
            }
          }
        }
      }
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
  override getAIUpdateInterface(): AIUpdateInterface | null { return untranslated('AIUpdateInterface::getAIUpdateInterface') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('AIUpdateInterface::getDisabledTypesToProcess') }
  getDozerAIInterface(): DozerAIInterface | null { return untranslated('AIUpdateInterface::getDozerAIInterface') }
  getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return untranslated('AIUpdateInterface::getSupplyTruckAIInterface') }
  getWorkerAIInterface(): WorkerAIInterface | null { return untranslated('AIUpdateInterface::getWorkerAIInterface') }
  getHackInternetAIInterface(): HackInternetAIInterface | null { return untranslated('AIUpdateInterface::getHackInternetAIInterface') }
  getAssaultTransportAIInterface(): AssaultTransportAIInterface | null { return untranslated('AIUpdateInterface::getAssaultTransportAIInterface') }
  getJetAIUpdate(): JetAIUpdate | null { return untranslated('AIUpdateInterface::getJetAIUpdate') }
  joinTeam(): void { return untranslated('AIUpdateInterface::joinTeam') }
  areTurretsLinked(): boolean { return untranslated('AIUpdateInterface::areTurretsLinked') }
  getAiFreeToExit(exiter: Object | null): AIFreeToExitType { return untranslated('AIUpdateInterface::getAiFreeToExit') }
  isAllowedToAdjustDestination(): boolean { return untranslated('AIUpdateInterface::isAllowedToAdjustDestination') }
  isAllowedToMoveAwayFromUnit(): boolean { return untranslated('AIUpdateInterface::isAllowedToMoveAwayFromUnit') }
  getBuildingToNotPathAround(): ObjectID { return untranslated('AIUpdateInterface::getBuildingToNotPathAround') }
  isIdle(): boolean {
    const state = this.getStateMachine()!
    if (state.getCurrentStateID() === AIStateType.AI_IDLE) {
      return true
    }
    return state.isInIdleState()
  }
  isAttacking(): boolean {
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
  isTaxiingToParking(): boolean { return untranslated('AIUpdateInterface::isTaxiingToParking') }
  isBusy(): boolean {
    return this.getStateMachine()!.isInBusyState()
  }
  override onObjectCreated(): void { return untranslated('AIUpdateInterface::onObjectCreated') }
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
      case AICommandType.AICMD_COMMANDBUTTON:
        this.privateCommandButton(p.m_commandButton, p.m_cmdSource)
        break
      case AICommandType.AICMD_COMMANDBUTTON_OBJ:
        this.privateCommandButtonObject(p.m_commandButton, p.m_obj, p.m_cmdSource)
        break
      case AICommandType.AICMD_COMMANDBUTTON_POS:
        this.privateCommandButtonPosition(p.m_commandButton, p.m_pos, p.m_cmdSource)
        break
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
  getGuardLocation(): Coord3D | null { return untranslated('AIUpdateInterface::getGuardLocation') }
  getGuardObject(): ObjectID { return untranslated('AIUpdateInterface::getGuardObject') }
  getAreaToGuard(): PolygonTrigger | null { return untranslated('AIUpdateInterface::getAreaToGuard') }
  getGuardTargetType(): GuardTargetType { return untranslated('AIUpdateInterface::getGuardTargetType') }
  clearGuardTargetType(): void { return untranslated('AIUpdateInterface::clearGuardTargetType') }
  getGuardMode(): GuardMode { return untranslated('AIUpdateInterface::getGuardMode') }
  construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return untranslated('AIUpdateInterface::construct') }
  ignoreObstacle(obj: Object | null): void {
    this.m_ignoreObstacleID = obj ? obj.getID() : ObjectID.INVALID_ID
  }
  ignoreObstacleID(id: ObjectID): void {
    this.m_ignoreObstacleID = id
  }
  getAIStateType(): AIStateType {
    return this.getStateMachine()!.getCurrentStateID() as AIStateType
  }
  getCurrentStateName(): string { return untranslated('AIUpdateInterface::getCurrentStateName') }
  getEnterTarget(): Object | null {
    const stateType = this.getAIStateType()

    if (stateType !== AIStateType.AI_ENTER && stateType !== AIStateType.AI_GUARD_TUNNEL_NETWORK && stateType !== AIStateType.AI_GET_REPAIRED) return null

    return this.getStateMachine()!.getGoalObject()
  }
  getSneakyTargetingOffset(offset: Coord3D | null): boolean { return untranslated('AIUpdateInterface::getSneakyTargetingOffset') }
  addTargeter(id: ObjectID, add: boolean): void { return untranslated('AIUpdateInterface::addTargeter') }
  isTemporarilyPreventingAimSuccess(): boolean { return untranslated('AIUpdateInterface::isTemporarilyPreventingAimSuccess') }
  setPriorWaypointID(id: number): void { return untranslated('AIUpdateInterface::setPriorWaypointID') }
  setCurrentWaypointID(id: number): void { return untranslated('AIUpdateInterface::setCurrentWaypointID') }
  getGroup(): AIGroup | null {
    return this.getObject()!.getGroup()
  }
  isAiInDeadState(): boolean { return untranslated('AIUpdateInterface::isAiInDeadState') }
  markAsDead(): void { return untranslated('AIUpdateInterface::markAsDead') }
  isRecruitable(): boolean { return untranslated('AIUpdateInterface::isRecruitable') }
  setIsRecruitable(isRecruitable: boolean): void { return untranslated('AIUpdateInterface::setIsRecruitable') }
  getDesiredSpeed(): number { return untranslated('AIUpdateInterface::getDesiredSpeed') }
  setDesiredSpeed(speed: number): void { return untranslated('AIUpdateInterface::setDesiredSpeed') }
  setLocomotorGoalPositionOnPath(): void { return untranslated('AIUpdateInterface::setLocomotorGoalPositionOnPath') }
  setLocomotorGoalPositionExplicit(newPos: Coord3D): void { return untranslated('AIUpdateInterface::setLocomotorGoalPositionExplicit') }
  setLocomotorGoalOrientation(angle: number): void { return untranslated('AIUpdateInterface::setLocomotorGoalOrientation') }
  setLocomotorGoalNone(): void { return untranslated('AIUpdateInterface::setLocomotorGoalNone') }
  isDoingGroundMovement(): boolean { return untranslated('AIUpdateInterface::isDoingGroundMovement') }
  isValidLocomotorPosition(pos: Coord3D | null): boolean { return untranslated('AIUpdateInterface::isValidLocomotorPosition') }
  isAircraftThatAdjustsDestination(): boolean { return untranslated('AIUpdateInterface::isAircraftThatAdjustsDestination') }
  getCurLocomotorSpeed(): number { return untranslated('AIUpdateInterface::getCurLocomotorSpeed') }
  getLocomotorDistanceToGoal(): number { return untranslated('AIUpdateInterface::getLocomotorDistanceToGoal') }
  getCurLocomotor(): Locomotor | null { return untranslated('AIUpdateInterface::getCurLocomotor') }
  getCurLocomotorSetType(): LocomotorSetType { return untranslated('AIUpdateInterface::getCurLocomotorSetType') }
  hasLocomotorForSurface(surfaceType: LocomotorSurfaceType): boolean {
    const surfaceMask = surfaceType
    if (this.m_locomotorSet.findLocomotor(surfaceMask)) return true
    else return false
  }
  getWhichTurretForWeaponSlot(wslot: WeaponSlotType, turretAngle: Ref<number> | null, turretPitch?: Ref<number> | null): WhichTurretType { return untranslated('AIUpdateInterface::getWhichTurretForWeaponSlot') }
  getWhichTurretForCurWeapon(): WhichTurretType { return untranslated('AIUpdateInterface::getWhichTurretForCurWeapon') }
  isWeaponSlotOnTurretAndAimingAtTarget(wslot: WeaponSlotType, victim: Object | null): boolean { return untranslated('AIUpdateInterface::isWeaponSlotOnTurretAndAimingAtTarget') }
  getTurretRotAndPitch(tur: WhichTurretType, turretAngle: Ref<number> | null, turretPitch: Ref<number> | null): boolean { return untranslated('AIUpdateInterface::getTurretRotAndPitch') }
  getTurretTurnRate(tur: WhichTurretType): number { return untranslated('AIUpdateInterface::getTurretTurnRate') }
  setTurretTargetObject(tur: WhichTurretType, o: Object | null, isForceAttacking?: boolean): void { return untranslated('AIUpdateInterface::setTurretTargetObject') }
  getTurretTargetObject(tur: WhichTurretType, clearDeadTargets?: boolean): Object | null { return untranslated('AIUpdateInterface::getTurretTargetObject') }
  setTurretTargetPosition(tur: WhichTurretType, pos: Coord3D | null): void { return untranslated('AIUpdateInterface::setTurretTargetPosition') }
  setTurretEnabled(tur: WhichTurretType, enabled: boolean): void { return untranslated('AIUpdateInterface::setTurretEnabled') }
  recenterTurret(tur: WhichTurretType): void { return untranslated('AIUpdateInterface::recenterTurret') }
  isTurretEnabled(tur: WhichTurretType): boolean { return untranslated('AIUpdateInterface::isTurretEnabled') }
  isTurretInNaturalPosition(tur: WhichTurretType): boolean { return untranslated('AIUpdateInterface::isTurretInNaturalPosition') }
  queueWaypoint(pos: Coord3D | null): boolean { return untranslated('AIUpdateInterface::queueWaypoint') }
  clearWaypointQueue(): void { return untranslated('AIUpdateInterface::clearWaypointQueue') }
  executeWaypointQueue(): void { return untranslated('AIUpdateInterface::executeWaypointQueue') }
  computePath(pathfinder: PathfindServicesInterface | null, destination: Coord3D | null): boolean { return untranslated('AIUpdateInterface::computePath') }
  computeAttackPath(pathfinder: PathfindServicesInterface | null, victim: Object | null, victimPos: Coord3D | null): boolean { return untranslated('AIUpdateInterface::computeAttackPath') }
  doPathfind(pathfinder: PathfindServicesInterface | null): void { return untranslated('AIUpdateInterface::doPathfind') }
  requestPath(destination: Coord3D | null, isGoalDestination: boolean): void { return untranslated('AIUpdateInterface::requestPath') }
  requestAttackPath(victimID: ObjectID, victimPos: Coord3D | null): void { return untranslated('AIUpdateInterface::requestAttackPath') }
  requestApproachPath(destination: Coord3D | null): void { return untranslated('AIUpdateInterface::requestApproachPath') }
  requestSafePath(repulsor1: ObjectID): void { return untranslated('AIUpdateInterface::requestSafePath') }
  isWaitingForPath(): boolean { return untranslated('AIUpdateInterface::isWaitingForPath') }
  isAttackPath(): boolean { return untranslated('AIUpdateInterface::isAttackPath') }
  cancelPath(): void { return untranslated('AIUpdateInterface::cancelPath') }
  getPath(): Path | null { return untranslated('AIUpdateInterface::getPath') }
  destroyPath(): void { return untranslated('AIUpdateInterface::destroyPath') }
  getPathAge(): number { return untranslated('AIUpdateInterface::getPathAge') }
  isPathAvailable(destination: Coord3D | null): boolean { return untranslated('AIUpdateInterface::isPathAvailable') }
  isQuickPathAvailable(destination: Coord3D | null): boolean { return untranslated('AIUpdateInterface::isQuickPathAvailable') }
  getNumFramesBlocked(): number { return untranslated('AIUpdateInterface::getNumFramesBlocked') }
  isBlockedAndStuck(): boolean { return untranslated('AIUpdateInterface::isBlockedAndStuck') }
  canComputeQuickPath(): boolean { return untranslated('AIUpdateInterface::canComputeQuickPath') }
  computeQuickPath(destination: Coord3D | null): boolean { return untranslated('AIUpdateInterface::computeQuickPath') }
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
  friend_startingMove(): void { return untranslated('AIUpdateInterface::friend_startingMove') }
  friend_endingMove(): void { return untranslated('AIUpdateInterface::friend_endingMove') }
  friend_setPath(newPath: Path | null): void { return untranslated('AIUpdateInterface::friend_setPath') }
  friend_getPath(): Path | null { return untranslated('AIUpdateInterface::friend_getPath') }
  friend_setGoalObject(obj: Object | null): void { return untranslated('AIUpdateInterface::friend_setGoalObject') }
  processCollision(physics: PhysicsBehavior | null, other: Object | null): boolean { return untranslated('AIUpdateInterface::processCollision') }
  getIgnoredObstacleID(): ObjectID {
    return this.m_ignoreObstacleID
  }
  getCompletedWaypoint(): Waypoint | null { return untranslated('AIUpdateInterface::getCompletedWaypoint') }
  setCompletedWaypoint(pWay: Waypoint | null): void { return untranslated('AIUpdateInterface::setCompletedWaypoint') }
  getLocomotorSet(): LocomotorSet { return untranslated('AIUpdateInterface::getLocomotorSet') }
  setPathExtraDistance(dist: number): void { return untranslated('AIUpdateInterface::setPathExtraDistance') }
  getPathExtraDistance(): number { return untranslated('AIUpdateInterface::getPathExtraDistance') }
  chooseLocomotorSet(wst: LocomotorSetType): boolean { return untranslated('AIUpdateInterface::chooseLocomotorSet') }
  getLastCommandSource(): CommandSourceType { return untranslated('AIUpdateInterface::getLastCommandSource') }
  getAttackInfo(): AttackPriorityInfo | null { return untranslated('AIUpdateInterface::getAttackInfo') }
  setAttackInfo(info: AttackPriorityInfo | null): void { return untranslated('AIUpdateInterface::setAttackInfo') }
  setCurPathfindCell(cell: ICoord2D): void { return untranslated('AIUpdateInterface::setCurPathfindCell') }
  setPathfindGoalCell(cell: ICoord2D): void { return untranslated('AIUpdateInterface::setPathfindGoalCell') }
  setPathFromWaypoint(way: Waypoint | null, offset: Coord2D | null): void { return untranslated('AIUpdateInterface::setPathFromWaypoint') }
  getCurPathfindCell(): ICoord2D | null { return untranslated('AIUpdateInterface::getCurPathfindCell') }
  getPathfindGoalCell(): ICoord2D | null { return untranslated('AIUpdateInterface::getPathfindGoalCell') }
  hasHigherPathPriority(otherAI: AIUpdateInterface | null): boolean { return untranslated('AIUpdateInterface::hasHigherPathPriority') }
  setFinalPosition(pos: Coord3D | null): void { return untranslated('AIUpdateInterface::setFinalPosition') }
  override update(): UpdateSleepTime { return untranslated('AIUpdateInterface::update') }
  transferAttack(fromID: ObjectID, toID: ObjectID): void {
    const newTarget = G.TheGameLogic!.findObjectByID(toID)

    if (this.m_currentVictimID === fromID) this.m_currentVictimID = toID

    let goalObj = this.getStateMachine()!.getGoalObject()
    if (goalObj && goalObj.getID() === fromID) this.getStateMachine()!.setGoalObject(newTarget)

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
  notifyVictimIsDead(): void { return untranslated('AIUpdateInterface::notifyVictimIsDead') }
  getCurrentVictimPos(): Coord3D | null {
    if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) {
      if (this.m_currentVictimID === ObjectID.INVALID_ID) {
        return this.getStateMachine()!.getGoalPosition()
      }
    }

    return null
  }
  setLocomotorUpgrade(set: boolean): void { return untranslated('AIUpdateInterface::setLocomotorUpgrade') }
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
        if (result !== CanAttackResult.ATTACKRESULT_POSSIBLE && result !== CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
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
      if (bmi.getLastDamageInfo()!.in.m_damageType !== DamageType.DAMAGE_HEALING) {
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
  getNextMoodCheckTime(): number { return untranslated('AIUpdateInterface::getNextMoodCheckTime') }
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
      case MoodMatrixAction.MM_Action_AttackMove:
        switch (moodMatrix & MoodMatrixParameters.MM_Mood_Bitmask) {
          case MoodMatrixParameters.MM_Mood_Sleep: returnVal = MoodActionAdjustment.MAA_Action_To_Idle | MoodActionAdjustment.MAA_Affect_Range_IgnoreAll; break
          case MoodMatrixParameters.MM_Mood_Passive: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Normal: returnVal = MoodActionAdjustment.MAA_Action_Ok; break
          case MoodMatrixParameters.MM_Mood_Alert: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_Alert; break
          case MoodMatrixParameters.MM_Mood_Aggressive: returnVal = MoodActionAdjustment.MAA_Action_Ok | MoodActionAdjustment.MAA_Affect_Range_Aggressive; break
        }
        break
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
    const modules = us.getBehaviorModules()
    for (let u = 0; modules[u]; ++u) {
      const hui = modules[u]!.getHordeUpdateInterface()
      if (hui && hui.isInHorde()) {
        horde = true

        if (!hui.isAllowedNationalism()) {
          // Out of a horde the player's upgrades count for such a unit too. The reference takes them away there, which Electronic Arts' code does not.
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
  canPathThroughUnits(): boolean { return untranslated('AIUpdateInterface::canPathThroughUnits') }
  setCanPathThroughUnits(canPath: boolean): void { return untranslated('AIUpdateInterface::setCanPathThroughUnits') }
  notifyCrate(id: ObjectID): void { return untranslated('AIUpdateInterface::notifyCrate') }
  getCrateID(): ObjectID { return untranslated('AIUpdateInterface::getCrateID') }
  checkForCrateToPickup(): Object | null { return untranslated('AIUpdateInterface::checkForCrateToPickup') }
  setIgnoreCollisionTime(frames: number): void { return untranslated('AIUpdateInterface::setIgnoreCollisionTime') }
  setQueueForPathTime(frames: number): void { return untranslated('AIUpdateInterface::setQueueForPathTime') }
  friend_setLastCommandSource(source: CommandSourceType): void { return untranslated('AIUpdateInterface::friend_setLastCommandSource') }
  canAutoAcquire(): boolean { return untranslated('AIUpdateInterface::canAutoAcquire') }
  canAutoAcquireWhileStealthed(): boolean {
    if (this.getObject() && this.getObject()!.getStealth() && this.getObject()!.getStealth()!.isGrantedBySpecialPower()) return true
    return (this.getAIUpdateModuleData()!.m_autoAcquireEnemiesWhenIdle & AutoAcquireStates.AAS_Idle_Stealthed) !== 0
  }
  override getUpdatePhase(): SleepyUpdatePhase { return untranslated('AIUpdateInterface::getUpdatePhase') }
  setGoalPositionClipped(in_: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::setGoalPositionClipped') }
  isAllowedToRespondToAiCommands(parms: AICommandParms | null): boolean { return untranslated('AIUpdateInterface::isAllowedToRespondToAiCommands') }
  getAttitude(): AttitudeType {
    return this.m_attitude
  }
  blockedBy(other: Object | null): boolean { return untranslated('AIUpdateInterface::blockedBy') }
  needToRotate(): boolean { return untranslated('AIUpdateInterface::needToRotate') }
  calculateMaxBlockedSpeed(other: Object | null): number { return untranslated('AIUpdateInterface::calculateMaxBlockedSpeed') }
  doLocomotor(): UpdateSleepTime { return untranslated('AIUpdateInterface::doLocomotor') }
  chooseGoodLocomotorFromCurrentSet(): void { return untranslated('AIUpdateInterface::chooseGoodLocomotorFromCurrentSet') }
  setLastCommandSource(source: CommandSourceType): void {
    this.m_lastCommandSource = source
  }
  makeStateMachine(): AIStateMachine | null { return untranslated('AIUpdateInterface::makeStateMachine') }
  getTreatAsAircraftForLocoDistToGoal(): boolean { return untranslated('AIUpdateInterface::getTreatAsAircraftForLocoDistToGoal') }
  getStateMachine(): AIStateMachine | null { return untranslated('AIUpdateInterface::getStateMachine') }
  wakeUpNow(): void { return untranslated('AIUpdateInterface::wakeUpNow') }
  getCurrentStateID(): number { return untranslated('AIUpdateInterface::getCurrentStateID') }
  friend_addToWaypointGoalPath(pathPoint: Coord3D | null): void { return untranslated('AIUpdateInterface::friend_addToWaypointGoalPath') }
  friend_getGoalPathPosition(index: number): Coord3D | null { return untranslated('AIUpdateInterface::friend_getGoalPathPosition') }
  friend_getWaypointGoalPathSize(): number {
    // it is VERY IMPORTANT to check for the current state type as being follow-path,
    // because "getGoalPath" and friends are used for other things (eg, jet takeoff and landing).
    if (this.getAIStateType() !== AIStateType.AI_FOLLOW_PATH) return 0

    return this.getStateMachine()!.getGoalPathSize()
  }
  friend_getCurrentGoalPathIndex(): number { return untranslated('AIUpdateInterface::friend_getCurrentGoalPathIndex') }
  friend_setCurrentGoalPathIndex(index: number): void { return untranslated('AIUpdateInterface::friend_setCurrentGoalPathIndex') }
  getGoalObject(): Object | null { return untranslated('AIUpdateInterface::getGoalObject') }
  getGoalPosition(): Coord3D | null { return untranslated('AIUpdateInterface::getGoalPosition') }
  friend_getTurretSync(): WhichTurretType { return untranslated('AIUpdateInterface::friend_getTurretSync') }
  friend_setTurretSync(t: WhichTurretType): void { return untranslated('AIUpdateInterface::friend_setTurretSync') }
  getPriorWaypointID(): number { return untranslated('AIUpdateInterface::getPriorWaypointID') }
  getCurrentWaypointID(): number { return untranslated('AIUpdateInterface::getCurrentWaypointID') }
  clearMoveOutOfWay(): void { return untranslated('AIUpdateInterface::clearMoveOutOfWay') }
  setTmpValue(val: number): void { return untranslated('AIUpdateInterface::setTmpValue') }
  getTmpValue(): number { return untranslated('AIUpdateInterface::getTmpValue') }
  getRetryPath(): boolean { return untranslated('AIUpdateInterface::getRetryPath') }
  setAllowedToChase(allow: boolean): void { return untranslated('AIUpdateInterface::setAllowedToChase') }
  isAllowedToChase(): boolean { return untranslated('AIUpdateInterface::isAllowedToChase') }
  friend_notifyStateMachineChanged(): void { return untranslated('AIUpdateInterface::friend_notifyStateMachineChanged') }
  chooseLocomotorSetExplicit(wst: LocomotorSetType): boolean { return untranslated('AIUpdateInterface::chooseLocomotorSetExplicit') }
}
mixin(AIUpdateInterface, AICommandInterface)
