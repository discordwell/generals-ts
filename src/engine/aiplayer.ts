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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIPlayer.h. Take this line away when the file is translated.

import { BuildListInfo, Coord3D, GameDifficulty, Object, ObjectID, Player, type Ref, Region2D, Snapshot, SpecialPowerTemplate, Team, TeamPrototype, ThingTemplate, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class WorkOrder extends Snapshot {
  m_thing: ThingTemplate | null = null
  m_factoryID: ObjectID = 0 as ObjectID
  m_next: WorkOrder | null = null
  m_numCompleted: number = 0
  m_numRequired: number = 0
  m_required: boolean = false
  m_isResourceGatherer: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('WorkOrder::~WorkOrder') }
  isWaitingToBuild(): boolean { return untranslated('WorkOrder::isWaitingToBuild') }
  validateFactory(thisPlayer: Player | null): void { return untranslated('WorkOrder::validateFactory') }
  override crc(xfer: Xfer | null): void { return untranslated('WorkOrder::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WorkOrder::xfer') }
  override loadPostProcess(): void { return untranslated('WorkOrder::loadPostProcess') }
}

export class TeamInQueue extends Snapshot {
  m_dlink_TeamBuildQueue: TeamInQueue_DLINK_TeamBuildQueue = blank(() => new TeamInQueue_DLINK_TeamBuildQueue())
  m_dlink_TeamReadyQueue: TeamInQueue_DLINK_TeamReadyQueue = blank(() => new TeamInQueue_DLINK_TeamReadyQueue())
  m_workOrders: WorkOrder | null = null
  m_priorityBuild: boolean = false
  m_team: Team | null = null
  m_nextTeamInQueue: TeamInQueue | null = null
  m_frameStarted: number = 0
  m_sentToStartLocation: boolean = false
  m_stopQueueing: boolean = false
  m_reinforcement: boolean = false
  m_reinforcementID: ObjectID = 0 as ObjectID
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TeamInQueue::~TeamInQueue') }
  dlink_prev_TeamBuildQueue(): TeamInQueue | null { return untranslated('TeamInQueue::dlink_prev_TeamBuildQueue') }
  dlink_next_TeamBuildQueue(): TeamInQueue | null { return untranslated('TeamInQueue::dlink_next_TeamBuildQueue') }
  dlink_swapLinks_TeamBuildQueue(): void { return untranslated('TeamInQueue::dlink_swapLinks_TeamBuildQueue') }
  dlink_isInList_TeamBuildQueue(pListHead: TeamInQueue | null): boolean { return untranslated('TeamInQueue::dlink_isInList_TeamBuildQueue') }
  dlink_prependTo_TeamBuildQueue(pListHead: TeamInQueue | null): void { return untranslated('TeamInQueue::dlink_prependTo_TeamBuildQueue') }
  dlink_removeFrom_TeamBuildQueue(pListHead: TeamInQueue | null): void { return untranslated('TeamInQueue::dlink_removeFrom_TeamBuildQueue') }
  dlink_prev_TeamReadyQueue(): TeamInQueue | null { return untranslated('TeamInQueue::dlink_prev_TeamReadyQueue') }
  dlink_next_TeamReadyQueue(): TeamInQueue | null { return untranslated('TeamInQueue::dlink_next_TeamReadyQueue') }
  dlink_swapLinks_TeamReadyQueue(): void { return untranslated('TeamInQueue::dlink_swapLinks_TeamReadyQueue') }
  dlink_isInList_TeamReadyQueue(pListHead: TeamInQueue | null): boolean { return untranslated('TeamInQueue::dlink_isInList_TeamReadyQueue') }
  dlink_prependTo_TeamReadyQueue(pListHead: TeamInQueue | null): void { return untranslated('TeamInQueue::dlink_prependTo_TeamReadyQueue') }
  dlink_removeFrom_TeamReadyQueue(pListHead: TeamInQueue | null): void { return untranslated('TeamInQueue::dlink_removeFrom_TeamReadyQueue') }
  override crc(xfer: Xfer | null): void { return untranslated('TeamInQueue::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TeamInQueue::xfer') }
  override loadPostProcess(): void { return untranslated('TeamInQueue::loadPostProcess') }
  isAllBuilt(): boolean { return untranslated('TeamInQueue::isAllBuilt') }
  isBuildTimeExpired(): boolean { return untranslated('TeamInQueue::isBuildTimeExpired') }
  isMinimumBuilt(): boolean { return untranslated('TeamInQueue::isMinimumBuilt') }
  includesADozer(): boolean { return untranslated('TeamInQueue::includesADozer') }
  areBuildsComplete(): boolean { return untranslated('TeamInQueue::areBuildsComplete') }
  disband(): void { return untranslated('TeamInQueue::disband') }
  stopQueueing(): void { return untranslated('TeamInQueue::stopQueueing') }
}

export class TeamInQueue_DLINK_TeamBuildQueue {
  m_prev: TeamInQueue | null = null
  m_next: TeamInQueue | null = null
  constructor() {  }
  destroy(): void { return untranslated('TeamInQueue::DLINK_TeamBuildQueue::~DLINK_TeamBuildQueue') }
}

export class TeamInQueue_DLINK_TeamReadyQueue {
  m_prev: TeamInQueue | null = null
  m_next: TeamInQueue | null = null
  constructor() {  }
  destroy(): void { return untranslated('TeamInQueue::DLINK_TeamReadyQueue::~DLINK_TeamReadyQueue') }
}

export class AIPlayer extends Snapshot {
  m_dlinkhead_TeamBuildQueue: AIPlayer_DLINKHEAD_TeamBuildQueue = blank(() => new AIPlayer_DLINKHEAD_TeamBuildQueue())
  m_dlinkhead_TeamReadyQueue: AIPlayer_DLINKHEAD_TeamReadyQueue = blank(() => new AIPlayer_DLINKHEAD_TeamReadyQueue())
  m_player: Player | null = null
  m_readyToBuildTeam: boolean = false
  m_readyToBuildStructure: boolean = false
  m_teamTimer: number = 0
  m_structureTimer: number = 0
  m_teamSeconds: number = 0
  m_buildDelay: number = 0
  m_teamDelay: number = 0
  m_frameLastBuildingBuilt: number = 0
  m_difficulty: GameDifficulty = 0 as GameDifficulty
  m_skillsetSelector: number = 0
  m_baseCenter: Coord3D = blank(() => new Coord3D())
  m_baseCenterSet: boolean = false
  m_baseRadius: number = 0
  m_structuresToRepair: (ObjectID)[] = Array.from({ length: 2 }, () => 0 as ObjectID)
  m_repairDozer: ObjectID = 0 as ObjectID
  m_repairDozerOrigin: Coord3D = blank(() => new Coord3D())
  m_structuresInQueue: number = 0
  m_dozerQueuedForRepair: boolean = false
  m_dozerIsRepairing: boolean = false
  m_bridgeTimer: number = 0
  m_supplySourceAttackCheckFrame: number = 0
  m_attackedSupplyCenter: ObjectID = 0 as ObjectID
  m_curWarehouseID: ObjectID = 0 as ObjectID
  constructor(p: Player | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('AIPlayer::AIPlayer') }
  override destroy(): void { return untranslated('AIPlayer::~AIPlayer') }
  computeSuperweaponTarget(power: SpecialPowerTemplate | null, pos: Coord3D | null, playerNdx: number, weaponRadius: number): boolean { return untranslated('AIPlayer::computeSuperweaponTarget') }
  update(): void { return untranslated('AIPlayer::update') }
  newMap(): void { return untranslated('AIPlayer::newMap') }
  onUnitProduced(factory: Object | null, unit: Object | null): void { return untranslated('AIPlayer::onUnitProduced') }
  onStructureProduced(factory: Object | null, structure: Object | null): void { return untranslated('AIPlayer::onStructureProduced') }
  buildSpecificAITeam(teamProto: TeamPrototype | null, priorityBuild: boolean): void { return untranslated('AIPlayer::buildSpecificAITeam') }
  buildAIBaseDefense(flank: boolean): void { return untranslated('AIPlayer::buildAIBaseDefense') }
  buildAIBaseDefenseStructure(thingName: string, flank: boolean): void { return untranslated('AIPlayer::buildAIBaseDefenseStructure') }
  buildSpecificAIBuilding(thingName: string): void { return untranslated('AIPlayer::buildSpecificAIBuilding') }
  recruitSpecificAITeam(teamProto: TeamPrototype | null, recruitRadius: number): void { return untranslated('AIPlayer::recruitSpecificAITeam') }
  isSkirmishAI(): boolean { return untranslated('AIPlayer::isSkirmishAI') }
  getAiEnemy(): Player | null { return untranslated('AIPlayer::getAiEnemy') }
  checkBridges(unit: Object | null, way: Waypoint | null): boolean { return untranslated('AIPlayer::checkBridges') }
  repairStructure(structure: ObjectID): void { return untranslated('AIPlayer::repairStructure') }
  selectSkillset(skillset: number): void { return untranslated('AIPlayer::selectSkillset') }
  getBaseCenter(pos: Coord3D | null): boolean { return untranslated('AIPlayer::getBaseCenter') }
  getAIDifficulty(): GameDifficulty { return untranslated('AIPlayer::getAIDifficulty') }
  setAIDifficulty(difficulty: GameDifficulty): void { return untranslated('AIPlayer::setAIDifficulty') }
  buildBySupplies(minimumCash: number, thingName: string): void { return untranslated('AIPlayer::buildBySupplies') }
  buildSpecificBuildingNearestTeam(thingName: string, team: Team | null): void { return untranslated('AIPlayer::buildSpecificBuildingNearestTeam') }
  buildUpgrade(upgrade: string): void { return untranslated('AIPlayer::buildUpgrade') }
  aiPreTeamDestroy(team: Team | null): void { return untranslated('AIPlayer::aiPreTeamDestroy') }
  isSupplySourceSafe(minSupplies: number): boolean { return untranslated('AIPlayer::isSupplySourceSafe') }
  isSupplySourceAttacked(): boolean { return untranslated('AIPlayer::isSupplySourceAttacked') }
  isLocationSafe(pos: Coord3D | null, tthing: ThingTemplate | null): boolean { return untranslated('AIPlayer::isLocationSafe') }
  guardSupplyCenter(team: Team | null, minSupplies: number): void { return untranslated('AIPlayer::guardSupplyCenter') }
  setTeamDelaySeconds(delay: number): void { return untranslated('AIPlayer::setTeamDelaySeconds') }
  calcClosestConstructionZoneLocation(constructTemplate: ThingTemplate | null, location: Coord3D | null): boolean { return untranslated('AIPlayer::calcClosestConstructionZoneLocation') }
  override crc(xfer: Xfer | null): void { return untranslated('AIPlayer::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIPlayer::xfer') }
  override loadPostProcess(): void { return untranslated('AIPlayer::loadPostProcess') }
  doBaseBuilding(): void { return untranslated('AIPlayer::doBaseBuilding') }
  checkReadyTeams(): void { return untranslated('AIPlayer::checkReadyTeams') }
  checkQueuedTeams(): void { return untranslated('AIPlayer::checkQueuedTeams') }
  doTeamBuilding(): void { return untranslated('AIPlayer::doTeamBuilding') }
  doUpgradesAndSkills(): void { return untranslated('AIPlayer::doUpgradesAndSkills') }
  findDozer(pos: Coord3D | null): Object | null { return untranslated('AIPlayer::findDozer') }
  queueDozer(): void { return untranslated('AIPlayer::queueDozer') }
  selectTeamToBuild(): boolean { return untranslated('AIPlayer::selectTeamToBuild') }
  selectTeamToReinforce(minPriority: number): boolean { return untranslated('AIPlayer::selectTeamToReinforce') }
  startTraining(order: WorkOrder | null, busyOK: boolean, teamName: string): boolean { return untranslated('AIPlayer::startTraining') }
  isAGoodIdeaToBuildTeam(proto: TeamPrototype | null): boolean { return untranslated('AIPlayer::isAGoodIdeaToBuildTeam') }
  processBaseBuilding(): void { return untranslated('AIPlayer::processBaseBuilding') }
  processTeamBuilding(): void { return untranslated('AIPlayer::processTeamBuilding') }
  static getPlayerSuperweaponValue(center: Coord3D | null, playerNdx: number, radius: number, includeMilitaryUnits?: boolean): number { return untranslated('AIPlayer::getPlayerSuperweaponValue') }
  iterate_TeamBuildQueue(): unknown { return untranslated('AIPlayer::iterate_TeamBuildQueue') }
  getFirstItemIn_TeamBuildQueue(): TeamInQueue | null { return untranslated('AIPlayer::getFirstItemIn_TeamBuildQueue') }
  isInList_TeamBuildQueue(o: TeamInQueue | null): boolean { return untranslated('AIPlayer::isInList_TeamBuildQueue') }
  prependTo_TeamBuildQueue(o: TeamInQueue | null): void { return untranslated('AIPlayer::prependTo_TeamBuildQueue') }
  removeFrom_TeamBuildQueue(o: TeamInQueue | null): void { return untranslated('AIPlayer::removeFrom_TeamBuildQueue') }
  removeAll_TeamBuildQueue(p?: ((...args: any[]) => any) | null): void { return untranslated('AIPlayer::removeAll_TeamBuildQueue') }
  reverse_TeamBuildQueue(): void { return untranslated('AIPlayer::reverse_TeamBuildQueue') }
  iterate_TeamReadyQueue(): unknown { return untranslated('AIPlayer::iterate_TeamReadyQueue') }
  getFirstItemIn_TeamReadyQueue(): TeamInQueue | null { return untranslated('AIPlayer::getFirstItemIn_TeamReadyQueue') }
  isInList_TeamReadyQueue(o: TeamInQueue | null): boolean { return untranslated('AIPlayer::isInList_TeamReadyQueue') }
  prependTo_TeamReadyQueue(o: TeamInQueue | null): void { return untranslated('AIPlayer::prependTo_TeamReadyQueue') }
  removeFrom_TeamReadyQueue(o: TeamInQueue | null): void { return untranslated('AIPlayer::removeFrom_TeamReadyQueue') }
  removeAll_TeamReadyQueue(p?: ((...args: any[]) => any) | null): void { return untranslated('AIPlayer::removeAll_TeamReadyQueue') }
  reverse_TeamReadyQueue(): void { return untranslated('AIPlayer::reverse_TeamReadyQueue') }
  isPossibleToBuildTeam(proto: TeamPrototype | null, requireIdleFactory: boolean, needMoney: Ref<boolean>): boolean { return untranslated('AIPlayer::isPossibleToBuildTeam') }
  buildStructureNow(bldgPlan: ThingTemplate | null, info: BuildListInfo | null): Object | null { return untranslated('AIPlayer::buildStructureNow') }
  buildStructureWithDozer(bldgPlan: ThingTemplate | null, info: BuildListInfo | null): Object | null { return untranslated('AIPlayer::buildStructureWithDozer') }
  clearTeamsInQueue(): void { return untranslated('AIPlayer::clearTeamsInQueue') }
  computeCenterAndRadiusOfBase(center: Coord3D | null, radius: Ref<number> | null): void { return untranslated('AIPlayer::computeCenterAndRadiusOfBase') }
  findFactory(thing: ThingTemplate | null, busyOK: boolean): Object | null { return untranslated('AIPlayer::findFactory') }
  queueUnits(): void { return untranslated('AIPlayer::queueUnits') }
  checkForSupplyCenter(info: BuildListInfo | null, bldg: Object | null): void { return untranslated('AIPlayer::checkForSupplyCenter') }
  queueSupplyTruck(): void { return untranslated('AIPlayer::queueSupplyTruck') }
  updateBridgeRepair(): void { return untranslated('AIPlayer::updateBridgeRepair') }
  dozerInQueue(): boolean { return untranslated('AIPlayer::dozerInQueue') }
  findSupplyCenter(minSupplies: number): Object | null { return untranslated('AIPlayer::findSupplyCenter') }
  static getPlayerStructureBounds(bounds: Region2D | null, playerNdx: number, conservative?: boolean): void { return untranslated('AIPlayer::getPlayerStructureBounds') }
}

export class AIPlayer_DLINKHEAD_TeamBuildQueue {
  m_head: TeamInQueue | null = null
  constructor() {  }
  destroy(): void { return untranslated('AIPlayer::DLINKHEAD_TeamBuildQueue::~DLINKHEAD_TeamBuildQueue') }
}

export class AIPlayer_DLINKHEAD_TeamReadyQueue {
  m_head: TeamInQueue | null = null
  constructor() {  }
  destroy(): void { return untranslated('AIPlayer::DLINKHEAD_TeamReadyQueue::~DLINKHEAD_TeamReadyQueue') }
}
