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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AI.h. Take this line away when the file is translated.

import { AICommandType, AttackPriorityInfo, AttitudeType, BuildListInfo, CommandButton, CommandSourceType, Coord2D, Coord3D, DamageInfo, FormationID, GUICommandType, GuardMode, INI, MAX_AI_UPGRADES, Object, ObjectID, PartitionFilter, Path, Pathfinder, Player, PolygonTrigger, ScienceType, Snapshot, SpecialPowerType, SubsystemInterface, Team, type UpgradeTemplate, Waypoint, WeaponLockType, WeaponSetType, WeaponSlotType, Xfer, blank, untranslated } from './all.ts'

export class TSkillSet {
  m_numSkills = 0
  m_skills: ScienceType[] = Array.from({ length: MAX_AI_UPGRADES }, () => 0)
}

export class AISideInfo {
  m_side: string = ''
  m_easy: number = 0
  m_normal: number = 0
  m_hard: number = 0
  m_skillSet1: TSkillSet = new TSkillSet()
  m_skillSet2: TSkillSet = new TSkillSet()
  m_skillSet3: TSkillSet = new TSkillSet()
  m_skillSet4: TSkillSet = new TSkillSet()
  m_skillSet5: TSkillSet = new TSkillSet()
  m_baseDefenseStructure1: string = ''
  m_next: AISideInfo | null = null
  constructor() {  }
  destroy(): void { return untranslated('AISideInfo::~AISideInfo') }
}

export class AISideBuildList {
  m_side: string = ''
  m_buildList: BuildListInfo | null = null
  m_next: AISideBuildList | null = null
  constructor(side: string) { untranslated('AISideBuildList::AISideBuildList') }
  destroy(): void { return untranslated('AISideBuildList::~AISideBuildList') }
  addInfo(info: BuildListInfo | null): void { return untranslated('AISideBuildList::addInfo') }
}

export class TAiData extends Snapshot {
  m_structureSeconds: number = 0
  m_teamSeconds: number = 0
  m_resourcesWealthy: number = 0
  m_resourcesPoor: number = 0
  m_forceIdleFramesCount: number = 0
  m_structuresWealthyMod: number = 0
  m_teamWealthyMod: number = 0
  m_structuresPoorMod: number = 0
  m_teamPoorMod: number = 0
  m_teamResourcesToBuild: number = 0
  m_guardInnerModifierAI: number = 0
  m_guardOuterModifierAI: number = 0
  m_guardInnerModifierHuman: number = 0
  m_guardOuterModifierHuman: number = 0
  m_guardChaseUnitFrames: number = 0
  m_guardEnemyScanRate: number = 0
  m_guardEnemyReturnScanRate: number = 0
  m_wallHeight: number = 0
  m_alertRangeModifier: number = 0
  m_aggressiveRangeModifier: number = 0
  m_attackPriorityDistanceModifier: number = 0
  m_skirmishGroupFudgeValue: number = 0
  m_maxRecruitDistance: number = 0
  m_skirmishBaseDefenseExtraDistance: number = 0
  m_repulsedDistance: number = 0
  m_enableRepulsors: boolean = false
  m_forceSkirmishAI: boolean = false
  m_rotateSkirmishBases: boolean = false
  m_attackUsesLineOfSight: boolean = false
  m_attackIgnoreInsignificantBuildings: boolean = false
  m_minInfantryForGroup: number = 0
  m_minVehiclesForGroup: number = 0
  m_minDistanceForGroup: number = 0
  m_distanceRequiresGroup: number = 0
  m_minClumpDensity: number = 0
  m_infantryPathfindDiameter: number = 0
  m_vehiclePathfindDiameter: number = 0
  m_rebuildDelaySeconds: number = 0
  m_supplyCenterSafeRadius: number = 0
  m_aiDozerBoredRadiusModifier: number = 0
  m_aiCrushesInfantry: boolean = false
  m_maxRetaliateDistance: number = 0
  m_retaliateFriendsRadius: number = 0
  m_sideInfo: AISideInfo | null = null
  m_sideBuildLists: AISideBuildList | null = null
  m_next: TAiData | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TAiData::~TAiData') }
  addSideInfo(info: AISideInfo | null): void { return untranslated('TAiData::addSideInfo') }
  addFactionBuildList(buildList: AISideBuildList | null): void { return untranslated('TAiData::addFactionBuildList') }
  override crc(xfer: Xfer | null): void { return untranslated('TAiData::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TAiData::xfer') }
  override loadPostProcess(): void { return untranslated('TAiData::loadPostProcess') }
}

export class AI extends SubsystemInterface implements Snapshot {
  m_pathfinder: Pathfinder | null = null
  m_groupList: (AIGroup | null)[] = []
  m_aiData: TAiData | null = null
  m_nextGroupID: number = 0
  m_nextFormationID: FormationID = 0 as FormationID
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('AI::~AI') }
  override init(): void { return untranslated('AI::init') }
  override reset(): void { return untranslated('AI::reset') }
  override update(): void { return untranslated('AI::update') }
  pathfinder(): Pathfinder | null { return untranslated('AI::pathfinder') }
  findClosestEnemy(me: Object | null, range: number, qualifiers: number, info?: AttackPriorityInfo | null, optionalFilter?: PartitionFilter | null): Object | null { return untranslated('AI::findClosestEnemy') }
  findClosestRepulsor(me: Object | null, range: number): Object | null { return untranslated('AI::findClosestRepulsor') }
  findClosestAlly(me: Object | null, range: number, qualifiers: number): Object | null { return untranslated('AI::findClosestAlly') }
  crc(xfer: Xfer | null): void { return untranslated('AI::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('AI::xfer') }
  loadPostProcess(): void { return untranslated('AI::loadPostProcess') }
  createGroup(): AIGroup | null { return untranslated('AI::createGroup') }
  destroyGroup(group: AIGroup | null): void { return untranslated('AI::destroyGroup') }
  findGroup(id: number): AIGroup | null { return untranslated('AI::findGroup') }
  getNextFormationID(): FormationID { return untranslated('AI::getNextFormationID') }
  static parseAiDataDefinition(ini: INI | null): void { return untranslated('AI::parseAiDataDefinition') }
  getAiData(): TAiData | null { return untranslated('AI::getAiData') }
  static getAdjustedVisionRangeForObject(object: Object | null, factorsToConsider: number): number { return untranslated('AI::getAdjustedVisionRangeForObject') }
  static parseSideInfo(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('AI::parseSideInfo') }
  static parseSkirmishBuildList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('AI::parseSkirmishBuildList') }
  static parseStructure(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('AI::parseStructure') }
  static parseSkillSet(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('AI::parseSkillSet') }
  static parseScience(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('AI::parseScience') }
  getNextGroupID(): number { return untranslated('AI::getNextGroupID') }
  newOverride(): void { return untranslated('AI::newOverride') }
  addSideInfo(info: AISideInfo | null): void { return untranslated('AI::addSideInfo') }
}

export class AICommandParms {
  m_cmd: AICommandType = 0 as AICommandType
  m_cmdSource: CommandSourceType = 0 as CommandSourceType
  m_pos: Coord3D = blank(() => new Coord3D())
  m_obj: Object | null = null
  m_otherObj: Object | null = null
  m_team: Team | null = null
  m_coords: (Coord3D)[] = []
  m_waypoint: Waypoint | null = null
  m_polygon: PolygonTrigger | null = null
  m_intValue: number = 0
  m_damage: DamageInfo = blank(() => new DamageInfo())
  m_commandButton: CommandButton | null = null
  m_path: Path | null = null
  constructor(cmd: AICommandType, cmdSource: CommandSourceType) { untranslated('AICommandParms::AICommandParms') }
}

export class AICommandParmsStorage {
  m_cmd: AICommandType = 0 as AICommandType
  m_cmdSource: CommandSourceType = 0 as CommandSourceType
  m_pos: Coord3D = blank(() => new Coord3D())
  m_obj: ObjectID = 0 as ObjectID
  m_otherObj: ObjectID = 0 as ObjectID
  m_teamName: string = ''
  m_coords: (Coord3D)[] = []
  m_waypoint: Waypoint | null = null
  m_polygon: PolygonTrigger | null = null
  m_intValue: number = 0
  m_damage: DamageInfo = blank(() => new DamageInfo())
  m_commandButton: CommandButton | null = null
  m_path: Path | null = null
  store(parms: AICommandParms): void { return untranslated('AICommandParmsStorage::store') }
  reconstitute(parms: AICommandParms): void { return untranslated('AICommandParmsStorage::reconstitute') }
  doXfer(xfer: Xfer | null): void { return untranslated('AICommandParmsStorage::doXfer') }
  getCommandType(): AICommandType { return untranslated('AICommandParmsStorage::getCommandType') }
}

export class AICommandInterface {
  aiDoCommand(parms: AICommandParms | null): void { return untranslated('AICommandInterface::aiDoCommand = 0') }
  aiMoveToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveToPosition') }
  aiMoveToPositionEvenIfSleeping(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveToPositionEvenIfSleeping') }
  aiMoveToObject(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveToObject') }
  aiTightenToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiTightenToPosition') }
  aiMoveToAndEvacuate(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveToAndEvacuate') }
  aiMoveToAndEvacuateAndExit(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveToAndEvacuateAndExit') }
  aiIdle(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiIdle') }
  aiBusy(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiBusy') }
  aiFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowWaypointPath') }
  aiFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowWaypointPathExact') }
  aiFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowWaypointPathAsTeam') }
  aiFollowWaypointPathExactAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowWaypointPathExactAsTeam') }
  aiFollowExitProductionPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowExitProductionPath') }
  aiFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowPath') }
  aiFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFollowPathAppend') }
  aiAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackObject') }
  aiForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiForceAttackObject') }
  aiGuardRetaliate(victim: Object | null, pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGuardRetaliate') }
  aiAttackTeam(team: Team | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackTeam') }
  aiAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackPosition') }
  aiAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackMoveToPosition') }
  aiAttackFollowWaypointPath(way: Waypoint | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackFollowWaypointPath') }
  aiAttackFollowWaypointPathAsTeam(way: Waypoint | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackFollowWaypointPathAsTeam') }
  aiHunt(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiHunt') }
  aiAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiAttackArea') }
  aiRepair(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiRepair') }
  aiResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiResumeConstruction') }
  aiGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGetHealed') }
  aiGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGetRepaired') }
  aiEnter(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiEnter') }
  aiDock(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiDock') }
  aiExit(objectToExit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiExit') }
  aiExitInstantly(objectToExit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiExitInstantly') }
  aiEvacuate(exposeStealthUnits: boolean, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiEvacuate') }
  aiEvacuateInstantly(exposeStealthUnits: boolean, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiEvacuateInstantly') }
  aiExecuteRailedTransport(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiExecuteRailedTransport') }
  aiGoProne(damageInfo: DamageInfo | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGoProne') }
  aiGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGuardPosition') }
  aiGuardObject(objToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGuardObject') }
  aiGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGuardArea') }
  aiGuardTunnelNetwork(guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiGuardTunnelNetwork') }
  aiHackInternet(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiHackInternet') }
  aiFaceObject(target: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFaceObject') }
  aiFacePosition(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiFacePosition') }
  aiRappelInto(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiRappelInto') }
  aiCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiCombatDrop') }
  aiDoCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiDoCommandButton') }
  aiDoCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiDoCommandButtonAtPosition') }
  aiDoCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiDoCommandButtonAtObject') }
  aiMoveAwayFromUnit(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiMoveAwayFromUnit') }
  aiWander(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiWander') }
  aiWanderInPlace(cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiWanderInPlace') }
  aiPanic(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AICommandInterface::aiPanic') }
}

export class AIGroup extends Snapshot {
  m_memberList: (Object | null)[] = []
  m_memberListSize: number = 0
  m_speed: number = 0
  m_dirty: boolean = false
  m_id: number = 0
  m_groundPath: Path | null = null
  m_lastRequestedIDList: (ObjectID)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  groupAttackObjectPrivate(forced: boolean, victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackObjectPrivate') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGroup::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGroup::xfer') }
  override loadPostProcess(): void { return untranslated('AIGroup::loadPostProcess') }
  groupMoveToPosition(pos: Coord3D | null, addWaypoint: boolean, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupMoveToPosition') }
  groupMoveToAndEvacuate(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupMoveToAndEvacuate') }
  groupMoveToAndEvacuateAndExit(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupMoveToAndEvacuateAndExit') }
  groupIdle(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupIdle') }
  groupScatter(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupScatter') }
  groupCreateFormation(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupCreateFormation') }
  groupTightenToPosition(pos: Coord3D | null, addWaypoint: boolean, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupTightenToPosition') }
  groupFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupFollowWaypointPath') }
  groupFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupFollowWaypointPathAsTeam') }
  groupFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupFollowWaypointPathExact') }
  groupFollowWaypointPathAsTeamExact(way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupFollowWaypointPathAsTeamExact') }
  groupFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupFollowPath') }
  groupAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackObject') }
  groupForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupForceAttackObject') }
  groupAttackTeam(team: Team | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackTeam') }
  groupAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackPosition') }
  groupAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackMoveToPosition') }
  groupHunt(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupHunt') }
  groupRepair(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupRepair') }
  groupResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupResumeConstruction') }
  groupGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGetHealed') }
  groupGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGetRepaired') }
  groupEnter(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupEnter') }
  groupDock(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupDock') }
  groupExit(objectToExit: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupExit') }
  groupEvacuate(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupEvacuate') }
  groupExecuteRailedTransport(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupExecuteRailedTransport') }
  groupGoProne(damageInfo: DamageInfo | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGoProne') }
  groupGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGuardPosition') }
  groupGuardObject(objToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGuardObject') }
  groupGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupGuardArea') }
  groupAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupAttackArea') }
  groupHackInternet(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupHackInternet') }
  groupDoSpecialPower(specialPowerID: number, commandOptions: number): void { return untranslated('AIGroup::groupDoSpecialPower') }
  groupDoSpecialPowerAtObject(specialPowerID: number, object: Object | null, commandOptions: number): void { return untranslated('AIGroup::groupDoSpecialPowerAtObject') }
  groupDoSpecialPowerAtLocation(specialPowerID: number, location: Coord3D | null, angle: number, object: Object | null, commandOptions: number): void { return untranslated('AIGroup::groupDoSpecialPowerAtLocation') }
  groupCheer(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupCheer') }
  groupSell(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupSell') }
  groupToggleOvercharge(cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupToggleOvercharge') }
  groupCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupCombatDrop') }
  groupDoCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupDoCommandButton') }
  groupDoCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupDoCommandButtonAtPosition') }
  groupDoCommandButtonUsingWaypoints(commandButton: CommandButton | null, way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupDoCommandButtonUsingWaypoints') }
  groupDoCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupDoCommandButtonAtObject') }
  groupSetEmoticon(name: string, duration: number): void { return untranslated('AIGroup::groupSetEmoticon') }
  groupOverrideSpecialPowerDestination(spType: SpecialPowerType, loc: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::groupOverrideSpecialPowerDestination') }
  setAttitude(tude: AttitudeType): void { return untranslated('AIGroup::setAttitude') }
  getAttitude(): AttitudeType { return untranslated('AIGroup::getAttitude') }
  isIdle(): boolean { return untranslated('AIGroup::isIdle') }
  isBusy(): boolean { return untranslated('AIGroup::isBusy') }
  isGroupAiDead(): boolean { return untranslated('AIGroup::isGroupAiDead') }
  getSpecialPowerSourceObject(specialPowerID: number): Object | null { return untranslated('AIGroup::getSpecialPowerSourceObject') }
  getCommandButtonSourceObject(type: GUICommandType): Object | null { return untranslated('AIGroup::getCommandButtonSourceObject') }
  isMember(obj: Object | null): boolean { return untranslated('AIGroup::isMember') }
  getSpeed(): number { return untranslated('AIGroup::getSpeed') }
  getCenter(center: Coord3D | null): boolean { return untranslated('AIGroup::getCenter') }
  getMinMaxAndCenter(min: Coord2D | null, max: Coord2D | null, center: Coord3D | null): boolean { return untranslated('AIGroup::getMinMaxAndCenter') }
  computeIndividualDestination(dest: Coord3D | null, groupDest: Coord3D | null, obj: Object | null, center: Coord3D | null, isFormation: boolean): void { return untranslated('AIGroup::computeIndividualDestination') }
  getCount(): number { return untranslated('AIGroup::getCount') }
  isEmpty(): boolean { return untranslated('AIGroup::isEmpty') }
  queueUpgrade(upgrade: UpgradeTemplate | null): void { return untranslated('AIGroup::queueUpgrade') }
  add(obj: Object | null): void { return untranslated('AIGroup::add') }
  remove(obj: Object | null): boolean { return untranslated('AIGroup::remove') }
  containsAnyObjectsNotOwnedByPlayer(ownerPlayer: Player | null): boolean { return untranslated('AIGroup::containsAnyObjectsNotOwnedByPlayer') }
  removeAnyObjectsNotOwnedByPlayer(ownerPlayer: Player | null): boolean { return untranslated('AIGroup::removeAnyObjectsNotOwnedByPlayer') }
  getID(): number { return untranslated('AIGroup::getID') }
  getAllIDs(): (ObjectID)[] { return untranslated('AIGroup::getAllIDs') }
  recomputeGroupSpeed(): void { return untranslated('AIGroup::recomputeGroupSpeed') }
  setMineClearingDetail(set: boolean): void { return untranslated('AIGroup::setMineClearingDetail') }
  setWeaponLockForGroup(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean { return untranslated('AIGroup::setWeaponLockForGroup') }
  releaseWeaponLockForGroup(lockType: WeaponLockType): void { return untranslated('AIGroup::releaseWeaponLockForGroup') }
  setWeaponSetFlag(wst: WeaponSetType): void { return untranslated('AIGroup::setWeaponSetFlag') }
  override destroy(): void { return untranslated('AIGroup::~AIGroup') }
  internalRemove(iterToRemove: unknown): unknown { return untranslated('AIGroup::internalRemove') }
  friend_moveInfantryToPos(pos: Coord3D | null, cmdSource: CommandSourceType): boolean { return untranslated('AIGroup::friend_moveInfantryToPos') }
  friend_moveVehicleToPos(pos: Coord3D | null, cmdSource: CommandSourceType): boolean { return untranslated('AIGroup::friend_moveVehicleToPos') }
  friend_moveFormationToPos(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('AIGroup::friend_moveFormationToPos') }
  friend_computeGroundPath(pos: Coord3D | null, cmdSource: CommandSourceType): boolean { return untranslated('AIGroup::friend_computeGroundPath') }
  recompute(): void { return untranslated('AIGroup::recompute') }
}
