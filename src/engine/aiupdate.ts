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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AIUpdate.h. Take this line away when the file is translated.

import { AICommandInterface, AICommandParms, AIFreeToExitType, AIGroup, AIStateMachine, AIStateType, AIUpdateInterface_LocoGoalType, AssaultTransportAIInterface, AttackPriorityInfo, AttitudeType, CommandButton, CommandSourceType, Coord2D, Coord3D, DamageInfo, DisabledMaskType, DozerAIInterface, GuardMode, GuardTargetType, HackInternetAIInterface, ICoord2D, INI, JetAIUpdate, Locomotor, LocomotorSet, LocomotorSetType, LocomotorSurfaceType, LocomotorTemplate, Module, ModuleData, MoodMatrixAction, MultiIniFieldParse, NameKeyType, Object, ObjectID, Path, PathfindServicesInterface, PhysicsBehavior, Player, PolygonTrigger, type Ref, SleepyUpdatePhase, SupplyTruckAIInterface, Team, Thing, ThingTemplate, TurretAI, TurretAIData, UpdateModule, UpdateModuleData, UpdateSleepTime, Waypoint, WeaponSlotType, WhichTurretType, WorkerAIInterface, Xfer, blank, mixin, untranslated } from './all.ts'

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
  override crc(xfer: Xfer | null): void { return untranslated('AIUpdateInterface::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIUpdateInterface::xfer') }
  override loadPostProcess(): void { return untranslated('AIUpdateInterface::loadPostProcess') }
  getAIUpdateModuleData(): AIUpdateModuleData | null { return untranslated('AIUpdateInterface::getAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AIUpdateInterface::friend_newModuleData') }
  privateMoveToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateMoveToPosition') }
  privateMoveToObject(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateMoveToObject') }
  privateMoveToAndEvacuate(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateMoveToAndEvacuate') }
  privateMoveToAndEvacuateAndExit(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateMoveToAndEvacuateAndExit') }
  privateIdle(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateIdle') }
  privateTightenToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateTightenToPosition') }
  privateFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFollowWaypointPath') }
  privateFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFollowWaypointPathAsTeam') }
  privateFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFollowWaypointPathExact') }
  privateFollowWaypointPathAsTeamExact(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFollowWaypointPathAsTeamExact') }
  privateFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType, exitProduction: boolean): void { return untranslated('AIUpdateInterface::privateFollowPath') }
  privateFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFollowPathAppend') }
  privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackObject') }
  privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateForceAttackObject') }
  privateGuardRetaliate(victim: Object | null, pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGuardRetaliate') }
  privateAttackTeam(team: Team | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackTeam') }
  privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackPosition') }
  privateAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackMoveToPosition') }
  privateAttackFollowWaypointPath(way: Waypoint | null, maxShotsToFire: number, asTeam: boolean, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackFollowWaypointPath') }
  privateHunt(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateHunt') }
  privateRepair(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateRepair') }
  privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateResumeConstruction') }
  privateGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGetHealed') }
  privateGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGetRepaired') }
  privateEnter(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateEnter') }
  privateDock(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateDock') }
  privateExit(objectToExit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateExit') }
  privateExitInstantly(objectToExit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateExitInstantly') }
  privateEvacuate(exposeStealthUnits: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateEvacuate') }
  privateEvacuateInstantly(exposeStealthUnits: number, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateEvacuateInstantly') }
  privateExecuteRailedTransport(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateExecuteRailedTransport') }
  privateGoProne(damageInfo: DamageInfo | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGoProne') }
  privateGuardTunnelNetwork(guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGuardTunnelNetwork') }
  privateGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGuardPosition') }
  privateGuardObject(objectToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGuardObject') }
  privateGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateGuardArea') }
  privateAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateAttackArea') }
  privateHackInternet(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateHackInternet') }
  privateFaceObject(target: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFaceObject') }
  privateFacePosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateFacePosition') }
  privateRappelInto(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateRappelInto') }
  privateCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateCombatDrop') }
  privateCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateCommandButton') }
  privateCommandButtonPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateCommandButtonPosition') }
  privateCommandButtonObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateCommandButtonObject') }
  privateWander(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateWander') }
  privateWanderInPlace(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateWanderInPlace') }
  privatePanic(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privatePanic') }
  privateBusy(cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateBusy') }
  privateMoveAwayFromUnit(unit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::privateMoveAwayFromUnit') }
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
  isIdle(): boolean { return untranslated('AIUpdateInterface::isIdle') }
  isAttacking(): boolean { return untranslated('AIUpdateInterface::isAttacking') }
  isClearingMines(): boolean { return untranslated('AIUpdateInterface::isClearingMines') }
  isTaxiingToParking(): boolean { return untranslated('AIUpdateInterface::isTaxiingToParking') }
  isBusy(): boolean { return untranslated('AIUpdateInterface::isBusy') }
  override onObjectCreated(): void { return untranslated('AIUpdateInterface::onObjectCreated') }
  doQuickExit(path: (Coord3D)[] | null): void { return untranslated('AIUpdateInterface::doQuickExit') }
  aiDoCommand(parms: AICommandParms | null): void { return untranslated('AIUpdateInterface::aiDoCommand') }
  getGuardLocation(): Coord3D | null { return untranslated('AIUpdateInterface::getGuardLocation') }
  getGuardObject(): ObjectID { return untranslated('AIUpdateInterface::getGuardObject') }
  getAreaToGuard(): PolygonTrigger | null { return untranslated('AIUpdateInterface::getAreaToGuard') }
  getGuardTargetType(): GuardTargetType { return untranslated('AIUpdateInterface::getGuardTargetType') }
  clearGuardTargetType(): void { return untranslated('AIUpdateInterface::clearGuardTargetType') }
  getGuardMode(): GuardMode { return untranslated('AIUpdateInterface::getGuardMode') }
  construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return untranslated('AIUpdateInterface::construct') }
  ignoreObstacle(obj: Object | null): void { return untranslated('AIUpdateInterface::ignoreObstacle') }
  ignoreObstacleID(id: ObjectID): void { return untranslated('AIUpdateInterface::ignoreObstacleID') }
  getAIStateType(): AIStateType { return untranslated('AIUpdateInterface::getAIStateType') }
  getCurrentStateName(): string { return untranslated('AIUpdateInterface::getCurrentStateName') }
  getEnterTarget(): Object | null { return untranslated('AIUpdateInterface::getEnterTarget') }
  getSneakyTargetingOffset(offset: Coord3D | null): boolean { return untranslated('AIUpdateInterface::getSneakyTargetingOffset') }
  addTargeter(id: ObjectID, add: boolean): void { return untranslated('AIUpdateInterface::addTargeter') }
  isTemporarilyPreventingAimSuccess(): boolean { return untranslated('AIUpdateInterface::isTemporarilyPreventingAimSuccess') }
  setPriorWaypointID(id: number): void { return untranslated('AIUpdateInterface::setPriorWaypointID') }
  setCurrentWaypointID(id: number): void { return untranslated('AIUpdateInterface::setCurrentWaypointID') }
  getGroup(): AIGroup | null { return untranslated('AIUpdateInterface::getGroup') }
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
  hasLocomotorForSurface(surfaceType: LocomotorSurfaceType): boolean { return untranslated('AIUpdateInterface::hasLocomotorForSurface') }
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
  isMoving(): boolean { return untranslated('AIUpdateInterface::isMoving') }
  isMovingAwayFrom(obj: Object | null): boolean { return untranslated('AIUpdateInterface::isMovingAwayFrom') }
  friend_startingMove(): void { return untranslated('AIUpdateInterface::friend_startingMove') }
  friend_endingMove(): void { return untranslated('AIUpdateInterface::friend_endingMove') }
  friend_setPath(newPath: Path | null): void { return untranslated('AIUpdateInterface::friend_setPath') }
  friend_getPath(): Path | null { return untranslated('AIUpdateInterface::friend_getPath') }
  friend_setGoalObject(obj: Object | null): void { return untranslated('AIUpdateInterface::friend_setGoalObject') }
  processCollision(physics: PhysicsBehavior | null, other: Object | null): boolean { return untranslated('AIUpdateInterface::processCollision') }
  getIgnoredObstacleID(): ObjectID { return untranslated('AIUpdateInterface::getIgnoredObstacleID') }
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
  transferAttack(fromID: ObjectID, toID: ObjectID): void { return untranslated('AIUpdateInterface::transferAttack') }
  setCurrentVictim(nemesis: Object | null): void { return untranslated('AIUpdateInterface::setCurrentVictim') }
  getCurrentVictim(): Object | null { return untranslated('AIUpdateInterface::getCurrentVictim') }
  notifyVictimIsDead(): void { return untranslated('AIUpdateInterface::notifyVictimIsDead') }
  getCurrentVictimPos(): Coord3D | null { return untranslated('AIUpdateInterface::getCurrentVictimPos') }
  setLocomotorUpgrade(set: boolean): void { return untranslated('AIUpdateInterface::setLocomotorUpgrade') }
  wakeUpAndAttemptToTarget(): void { return untranslated('AIUpdateInterface::wakeUpAndAttemptToTarget') }
  resetNextMoodCheckTime(): void { return untranslated('AIUpdateInterface::resetNextMoodCheckTime') }
  setNextMoodCheckTime(frame: number): void { return untranslated('AIUpdateInterface::setNextMoodCheckTime') }
  getNextMoodTarget(calledByAI: boolean, calledDuringIdle: boolean): Object | null { return untranslated('AIUpdateInterface::getNextMoodTarget') }
  getNextMoodCheckTime(): number { return untranslated('AIUpdateInterface::getNextMoodCheckTime') }
  getMoodMatrixValue(): number { return untranslated('AIUpdateInterface::getMoodMatrixValue') }
  getMoodMatrixActionAdjustment(action: MoodMatrixAction): number { return untranslated('AIUpdateInterface::getMoodMatrixActionAdjustment') }
  setAttitude(tude: AttitudeType): void { return untranslated('AIUpdateInterface::setAttitude') }
  evaluateMoraleBonus(): void { return untranslated('AIUpdateInterface::evaluateMoraleBonus') }
  canPathThroughUnits(): boolean { return untranslated('AIUpdateInterface::canPathThroughUnits') }
  setCanPathThroughUnits(canPath: boolean): void { return untranslated('AIUpdateInterface::setCanPathThroughUnits') }
  notifyCrate(id: ObjectID): void { return untranslated('AIUpdateInterface::notifyCrate') }
  getCrateID(): ObjectID { return untranslated('AIUpdateInterface::getCrateID') }
  checkForCrateToPickup(): Object | null { return untranslated('AIUpdateInterface::checkForCrateToPickup') }
  setIgnoreCollisionTime(frames: number): void { return untranslated('AIUpdateInterface::setIgnoreCollisionTime') }
  setQueueForPathTime(frames: number): void { return untranslated('AIUpdateInterface::setQueueForPathTime') }
  friend_setLastCommandSource(source: CommandSourceType): void { return untranslated('AIUpdateInterface::friend_setLastCommandSource') }
  canAutoAcquire(): boolean { return untranslated('AIUpdateInterface::canAutoAcquire') }
  canAutoAcquireWhileStealthed(): boolean { return untranslated('AIUpdateInterface::canAutoAcquireWhileStealthed') }
  override getUpdatePhase(): SleepyUpdatePhase { return untranslated('AIUpdateInterface::getUpdatePhase') }
  setGoalPositionClipped(in_: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIUpdateInterface::setGoalPositionClipped') }
  isAllowedToRespondToAiCommands(parms: AICommandParms | null): boolean { return untranslated('AIUpdateInterface::isAllowedToRespondToAiCommands') }
  getAttitude(): AttitudeType { return untranslated('AIUpdateInterface::getAttitude') }
  blockedBy(other: Object | null): boolean { return untranslated('AIUpdateInterface::blockedBy') }
  needToRotate(): boolean { return untranslated('AIUpdateInterface::needToRotate') }
  calculateMaxBlockedSpeed(other: Object | null): number { return untranslated('AIUpdateInterface::calculateMaxBlockedSpeed') }
  doLocomotor(): UpdateSleepTime { return untranslated('AIUpdateInterface::doLocomotor') }
  chooseGoodLocomotorFromCurrentSet(): void { return untranslated('AIUpdateInterface::chooseGoodLocomotorFromCurrentSet') }
  setLastCommandSource(source: CommandSourceType): void { return untranslated('AIUpdateInterface::setLastCommandSource') }
  makeStateMachine(): AIStateMachine | null { return untranslated('AIUpdateInterface::makeStateMachine') }
  getTreatAsAircraftForLocoDistToGoal(): boolean { return untranslated('AIUpdateInterface::getTreatAsAircraftForLocoDistToGoal') }
  getStateMachine(): AIStateMachine | null { return untranslated('AIUpdateInterface::getStateMachine') }
  wakeUpNow(): void { return untranslated('AIUpdateInterface::wakeUpNow') }
  getCurrentStateID(): number { return untranslated('AIUpdateInterface::getCurrentStateID') }
  friend_addToWaypointGoalPath(pathPoint: Coord3D | null): void { return untranslated('AIUpdateInterface::friend_addToWaypointGoalPath') }
  friend_getGoalPathPosition(index: number): Coord3D | null { return untranslated('AIUpdateInterface::friend_getGoalPathPosition') }
  friend_getWaypointGoalPathSize(): number { return untranslated('AIUpdateInterface::friend_getWaypointGoalPathSize') }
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
