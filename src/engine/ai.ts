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

import { AICommandType, AIGroup, AttackPriorityInfo, BuildListInfo, CommandButton, CommandSourceType, Coord3D, DamageInfo, FormationID, G, GuardMode, INI, MAX_AI_UPGRADES, Object, ObjectID, PartitionFilter, Path, Pathfinder, PolygonTrigger, ScienceType, Snapshot, SubsystemInterface, Team, Waypoint, WaypointID, Xfer, XferMode, XferType, blank, ref, refTo, untranslated } from './all.ts'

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

// The functions of these two classes stand in GameLogic/AI/AIStates.cpp.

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
  constructor(cmd: AICommandType, cmdSource: CommandSourceType) {
    this.m_cmd = cmd
    this.m_cmdSource = cmdSource
  }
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
  store(parms: AICommandParms): void {
    this.m_cmd = parms.m_cmd
    this.m_cmdSource = parms.m_cmdSource
    this.m_pos.set(parms.m_pos)
    this.m_obj = parms.m_obj ? parms.m_obj.getID() : ObjectID.INVALID_ID
    this.m_otherObj = parms.m_otherObj ? parms.m_otherObj.getID() : ObjectID.INVALID_ID
    this.m_teamName = parms.m_team ? parms.m_team.getName() : ''
    this.m_coords = parms.m_coords.map(pos => pos.clone())
    this.m_waypoint = parms.m_waypoint
    this.m_polygon = parms.m_polygon
    this.m_intValue = parms.m_intValue
    this.m_damage.set(parms.m_damage)
    this.m_commandButton = parms.m_commandButton
    this.m_path = parms.m_path
  }

  reconstitute(parms: AICommandParms): void {
    parms.m_cmd = this.m_cmd
    parms.m_cmdSource = this.m_cmdSource
    parms.m_pos.set(this.m_pos)
    parms.m_obj = G.TheGameLogic!.findObjectByID(this.m_obj)
    parms.m_otherObj = G.TheGameLogic!.findObjectByID(this.m_otherObj)
    parms.m_team = G.TheTeamFactory!.findTeam(this.m_teamName)
    parms.m_coords = this.m_coords.map(pos => pos.clone())
    parms.m_waypoint = this.m_waypoint
    parms.m_polygon = this.m_polygon
    parms.m_intValue = this.m_intValue
    parms.m_damage.set(this.m_damage)
    parms.m_commandButton = this.m_commandButton
    parms.m_path = this.m_path
  }

  doXfer(xfer: Xfer | null): void {
    xfer!.xferUser_Ref(refTo(this, 'm_cmd'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_cmd'), XferType.Enum) // a fault of the C++: m_cmdSource is neither saved nor loaded
    xfer!.xferCoord3D(this.m_pos)
    xfer!.xferObjectID(refTo(this, 'm_obj'))
    xfer!.xferObjectID(refTo(this, 'm_otherObj'))
    xfer!.xferAsciiString(refTo(this, 'm_teamName'))
    const numCoords = ref(this.m_coords.length)
    xfer!.xferInt(numCoords)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      for (let i = 0; i < numCoords.value; i++) {
        const pos = new Coord3D()
        xfer!.xferCoord3D(pos)
        this.m_coords.push(pos)
      }
    } else {
      for (let i = 0; i < numCoords.value; i++) {
        const pos = this.m_coords[i]!.clone()
        xfer!.xferCoord3D(pos)
      }
    }

    const id = ref<number>(WaypointID.INVALID_WAYPOINT_ID)
    if (this.m_waypoint) id.value = this.m_waypoint.getID()
    xfer!.xferUnsignedInt(id)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD && id.value !== WaypointID.INVALID_WAYPOINT_ID) this.m_waypoint = G.TheTerrainLogic!.getWaypointByID(id.value)

    const triggerName = ref('')
    if (this.m_polygon) triggerName.value = this.m_polygon.getTriggerName()
    xfer!.xferAsciiString(triggerName)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (triggerName.value !== '') this.m_polygon = G.TheTerrainLogic!.getTriggerAreaByName(triggerName.value)
    }

    xfer!.xferInt(refTo(this, 'm_intValue'))

    xfer!.xferSnapshot(this.m_damage)

    const cmdName = ref('')
    if (this.m_commandButton) cmdName.value = this.m_commandButton.getName()
    xfer!.xferAsciiString(cmdName)
    if (cmdName.value !== '' && this.m_commandButton === null) this.m_commandButton = G.TheControlBar!.findCommandButton(cmdName.value)

    const hasPath = ref(this.m_path !== null)
    xfer!.xferBool(hasPath)
    if (hasPath.value && this.m_path === null) this.m_path = new Path()
    if (hasPath.value) xfer!.xferSnapshot(this.m_path)
  }

  getCommandType(): AICommandType {
    return this.m_cmd
  }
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
