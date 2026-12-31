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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Team.h. Take this line away when the file is translated.

import { AIGroup, AttitudeType, Coord3D, DLINK_ITERATOR, Dict, KindOfMaskType, NameKeyType, Object, ObjectID, Player, PlayerRelationMap, PolygonTrigger, type Ref, Relationship, Script, SidesList, Snapshot, SubsystemInterface, ThingTemplate, VeterancyLevel, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class TeamRelationMap extends Snapshot {
  m_map: Map<number, Relationship> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TeamRelationMap::~TeamRelationMap') }
  override crc(xfer: Xfer | null): void { return untranslated('TeamRelationMap::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TeamRelationMap::xfer') }
  override loadPostProcess(): void { return untranslated('TeamRelationMap::loadPostProcess') }
}

export class TCreateUnitsInfo {
  minUnits = 0
  maxUnits = 0
  unitThingName = ''
}

export class TeamTemplateInfo extends Snapshot {
  m_unitsInfo: TCreateUnitsInfo[] = Array.from({ length: 7 }, () => new TCreateUnitsInfo())
  m_numUnitsInfo: number = 0
  m_homeLocation: Coord3D = blank(() => new Coord3D())
  m_hasHomeLocation: boolean = false
  m_scriptOnCreate: string = ''
  m_scriptOnIdle: string = ''
  m_initialIdleFrames: number = 0
  m_scriptOnEnemySighted: string = ''
  m_scriptOnAllClear: string = ''
  m_scriptOnUnitDestroyed: string = ''
  m_scriptOnDestroyed: string = ''
  m_destroyedThreshold: number = 0
  m_isAIRecruitable: boolean = false
  m_isBaseDefense: boolean = false
  m_isPerimeterDefense: boolean = false
  m_automaticallyReinforce: boolean = false
  m_transportsReturn: boolean = false
  m_avoidThreats: boolean = false
  m_attackCommonTarget: boolean = false
  m_maxInstances: number = 0
  m_productionPriority: number = 0
  m_productionPrioritySuccessIncrease: number = 0
  m_productionPriorityFailureDecrease: number = 0
  m_initialTeamAttitude: AttitudeType = 0 as AttitudeType
  m_transportUnitType: string = ''
  m_startReinforceWaypoint: string = ''
  m_teamStartsFull: boolean = false
  m_transportsExit: boolean = false
  m_veterancy: VeterancyLevel = 0 as VeterancyLevel
  m_productionCondition: string = ''
  m_executeActions: boolean = false
  m_teamGenericScripts: (string)[] = Array.from({ length: 16 }, () => '')
  constructor(d: Dict | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('TeamTemplateInfo::TeamTemplateInfo') }
  override crc(xfer: Xfer | null): void { return untranslated('TeamTemplateInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TeamTemplateInfo::xfer') }
  override loadPostProcess(): void { return untranslated('TeamTemplateInfo::loadPostProcess') }
}

export class Team extends Snapshot {
  m_proto: TeamPrototype | null = null
  m_id: number = 0
  m_dlinkhead_TeamMemberList: Team_DLINKHEAD_TeamMemberList = blank(() => new Team_DLINKHEAD_TeamMemberList())
  m_dlink_TeamInstanceList: Team_DLINK_TeamInstanceList = blank(() => new Team_DLINK_TeamInstanceList())
  m_state: string = ''
  m_enteredOrExited: boolean = false
  m_active: boolean = false
  m_created: boolean = false
  m_checkEnemySighted: boolean = false
  m_seeEnemy: boolean = false
  m_prevSeeEnemy: boolean = false
  m_wasIdle: boolean = false
  m_destroyThreshold: number = 0
  m_curUnits: number = 0
  m_currentWaypoint: Waypoint | null = null
  m_shouldAttemptGenericScript: (boolean)[] = Array.from({ length: 16 }, () => false)
  m_isRecruitablitySet: boolean = false
  m_isRecruitable: boolean = false
  m_commonAttackTarget: ObjectID = 0 as ObjectID
  m_teamRelations: TeamRelationMap | null = null
  m_playerRelations: PlayerRelationMap | null = null
  m_xferMemberIDList: (ObjectID)[] = []
  constructor(proto: TeamPrototype | null, id: number) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Team::Team') }
  override destroy(): void { return untranslated('Team::~Team') }
  iterate_TeamMemberList(): DLINK_ITERATOR<Object> { return untranslated('Team::iterate_TeamMemberList') }
  getFirstItemIn_TeamMemberList(): Object | null { return untranslated('Team::getFirstItemIn_TeamMemberList') }
  isInList_TeamMemberList(o: Object | null): boolean { return untranslated('Team::isInList_TeamMemberList') }
  prependTo_TeamMemberList(o: Object | null): void { return untranslated('Team::prependTo_TeamMemberList') }
  removeFrom_TeamMemberList(o: Object | null): void { return untranslated('Team::removeFrom_TeamMemberList') }
  removeAll_TeamMemberList(p?: ((...args: any[]) => any) | null): void { return untranslated('Team::removeAll_TeamMemberList') }
  reverse_TeamMemberList(): void { return untranslated('Team::reverse_TeamMemberList') }
  dlink_prev_TeamInstanceList(): Team | null { return untranslated('Team::dlink_prev_TeamInstanceList') }
  dlink_next_TeamInstanceList(): Team | null { return untranslated('Team::dlink_next_TeamInstanceList') }
  dlink_swapLinks_TeamInstanceList(): void { return untranslated('Team::dlink_swapLinks_TeamInstanceList') }
  dlink_isInList_TeamInstanceList(pListHead: Team | null): boolean { return untranslated('Team::dlink_isInList_TeamInstanceList') }
  dlink_prependTo_TeamInstanceList(pListHead: Team | null): void { return untranslated('Team::dlink_prependTo_TeamInstanceList') }
  dlink_removeFrom_TeamInstanceList(pListHead: Team | null): void { return untranslated('Team::dlink_removeFrom_TeamInstanceList') }
  override crc(xfer: Xfer | null): void { return untranslated('Team::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Team::xfer') }
  override loadPostProcess(): void { return untranslated('Team::loadPostProcess') }
  getPrototype(): TeamPrototype | null { return untranslated('Team::getPrototype') }
  setID(id: number): void { return untranslated('Team::setID') }
  getID(): number { return untranslated('Team::getID') }
  setAttackPriorityName(name: string): void { return untranslated('Team::setAttackPriorityName') }
  getControllingPlayer(): Player | null { return untranslated('Team::getControllingPlayer') }
  setControllingPlayer(newController: Player | null): void { return untranslated('Team::setControllingPlayer') }
  getState(): string { return untranslated('Team::getState') }
  getTeamAsAIGroup(pAIGroup: AIGroup | null): void { return untranslated('Team::getTeamAsAIGroup') }
  getName(): string { return untranslated('Team::getName') }
  getTargetableCount(): number { return untranslated('Team::getTargetableCount') }
  setState(state: string): void { return untranslated('Team::setState') }
  setRecruitable(recruitable: boolean): void { return untranslated('Team::setRecruitable') }
  setTeamTargetObject(target: Object | null): void { return untranslated('Team::setTeamTargetObject') }
  getTeamTargetObject(): Object | null { return untranslated('Team::getTeamTargetObject') }
  setActive(): void { return untranslated('Team::setActive') }
  isActive(): boolean { return untranslated('Team::isActive') }
  isCreated(): boolean { return untranslated('Team::isCreated') }
  setEnteredExited(): void { return untranslated('Team::setEnteredExited') }
  didEnterOrExit(): boolean { return untranslated('Team::didEnterOrExit') }
  updateState(): void { return untranslated('Team::updateState') }
  notifyTeamOfObjectDeath(): void { return untranslated('Team::notifyTeamOfObjectDeath') }
  didAllEnter(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::didAllEnter') }
  didPartialEnter(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::didPartialEnter') }
  didAllExit(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::didAllExit') }
  didPartialExit(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::didPartialExit') }
  allInside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::allInside') }
  someInsideSomeOutside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::someInsideSomeOutside') }
  noneInside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean { return untranslated('Team::noneInside') }
  tryToRecruit(arg0: ThingTemplate | null, teamHome: Coord3D | null, maxDist: number): Object | null { return untranslated('Team::tryToRecruit') }
  getRelationship(that: Team | null): Relationship { return untranslated('Team::getRelationship') }
  setOverrideTeamRelationship(teamID: number, r: Relationship): void { return untranslated('Team::setOverrideTeamRelationship') }
  removeOverrideTeamRelationship(teamID: number): boolean { return untranslated('Team::removeOverrideTeamRelationship') }
  setOverridePlayerRelationship(playerIndex: number, r: Relationship): void { return untranslated('Team::setOverridePlayerRelationship') }
  removeOverridePlayerRelationship(playerIndex: number): boolean { return untranslated('Team::removeOverridePlayerRelationship') }
  countObjectsByThingTemplate(numTmplates: number, things: readonly (ThingTemplate | null)[], ignoreDead: boolean, counts: number[], ignoreUnderConstruction?: boolean): void { return untranslated('Team::countObjectsByThingTemplate') }
  countBuildings(): number { return untranslated('Team::countBuildings') }
  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number { return untranslated('Team::countObjects') }
  healAllObjects(): void { return untranslated('Team::healAllObjects') }
  iterateObjects(func: ((...args: any[]) => any) | null, userData: void | null): void { return untranslated('Team::iterateObjects') }
  hasAnyBuildings(): boolean { return untranslated('Team::hasAnyBuildings') }
  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean { return untranslated('Team::hasAnyBuildings(KindOfMaskType)') }
  hasAnyUnits(): boolean { return untranslated('Team::hasAnyUnits') }
  hasAnyObjects(): boolean { return untranslated('Team::hasAnyObjects') }
  isIdle(): boolean { return untranslated('Team::isIdle') }
  unitsEntered(pTrigger: PolygonTrigger | null): boolean { return untranslated('Team::unitsEntered') }
  hasAnyBuildFacility(): boolean { return untranslated('Team::hasAnyBuildFacility') }
  moveTeamTo(destination: Coord3D): void { return untranslated('Team::moveTeamTo') }
  damageTeamMembers(amount: number): boolean { return untranslated('Team::damageTeamMembers') }
  deleteTeam(ignoreDead?: boolean): void { return untranslated('Team::deleteTeam') }
  getEstimateTeamPosition(): Coord3D | null { return untranslated('Team::getEstimateTeamPosition') }
  transferUnitsTo(newTeam: Team | null): void { return untranslated('Team::transferUnitsTo') }
  killTeam(): void { return untranslated('Team::killTeam') }
  evacuateTeam(): void { return untranslated('Team::evacuateTeam') }
  getCurrentWaypoint(): Waypoint | null { return untranslated('Team::getCurrentWaypoint') }
  setCurrentWaypoint(way: Waypoint | null): void { return untranslated('Team::setCurrentWaypoint') }
  updateGenericScripts(): void { return untranslated('Team::updateGenericScripts') }
}

export class Team_DLINKHEAD_TeamMemberList {
  m_head: Object | null = null
  constructor() {  }
  destroy(): void { return untranslated('Team::DLINKHEAD_TeamMemberList::~DLINKHEAD_TeamMemberList') }
}

export class Team_DLINK_TeamInstanceList {
  m_prev: Team | null = null
  m_next: Team | null = null
  constructor() {  }
  destroy(): void { return untranslated('Team::DLINK_TeamInstanceList::~DLINK_TeamInstanceList') }
}

export class TeamPrototype extends Snapshot {
  m_factory: TeamFactory | null = null
  m_owningPlayer: Player | null = null
  m_id: number = 0
  m_name: string = ''
  m_flags: number = 0
  m_productionConditionAlwaysFalse: boolean = false
  m_productionConditionScript: Script | null = null
  m_retrievedGenericScripts: boolean = false
  m_genericScriptsToRun: (Script | null)[] = Array.from({ length: 16 }, () => null)
  m_teamTemplate: TeamTemplateInfo = null as unknown as TeamTemplateInfo
  m_attackPriorityName: string = ''
  m_dlinkhead_TeamInstanceList: TeamPrototype_DLINKHEAD_TeamInstanceList = blank(() => new TeamPrototype_DLINKHEAD_TeamInstanceList())
  constructor(tf: TeamFactory | null, name: string, ownerPlayer: Player | null, isSingleton: boolean, d: Dict | null, id: number) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('TeamPrototype::TeamPrototype') }
  override destroy(): void { return untranslated('TeamPrototype::~TeamPrototype') }
  getID(): number { return untranslated('TeamPrototype::getID') }
  getName(): string { return untranslated('TeamPrototype::getName') }
  getIsSingleton(): boolean { return untranslated('TeamPrototype::getIsSingleton') }
  getTemplateInfo(): TeamTemplateInfo | null { return untranslated('TeamPrototype::getTemplateInfo') }
  getControllingPlayer(): Player | null { return untranslated('TeamPrototype::getControllingPlayer') }
  findTeamByID(teamID: number): Team | null { return untranslated('TeamPrototype::findTeamByID') }
  setControllingPlayer(newController: Player | null): void { return untranslated('TeamPrototype::setControllingPlayer') }
  evaluateProductionCondition(): boolean { return untranslated('TeamPrototype::evaluateProductionCondition') }
  countObjectsByThingTemplate(numTmplates: number, things: readonly (ThingTemplate | null)[], ignoreDead: boolean, counts: number[], ignoreUnderConstruction?: boolean): void { return untranslated('TeamPrototype::countObjectsByThingTemplate') }
  countBuildings(): number { return untranslated('TeamPrototype::countBuildings') }
  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number { return untranslated('TeamPrototype::countObjects') }
  healAllObjects(): void { return untranslated('TeamPrototype::healAllObjects') }
  iterateObjects(func: ((...args: any[]) => any) | null, userData: void | null): void { return untranslated('TeamPrototype::iterateObjects') }
  countTeamInstances(): number { return untranslated('TeamPrototype::countTeamInstances') }
  updateState(): void { return untranslated('TeamPrototype::updateState') }
  hasAnyBuildings(): boolean { return untranslated('TeamPrototype::hasAnyBuildings') }
  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean { return untranslated('TeamPrototype::hasAnyBuildings(KindOfMaskType)') }
  hasAnyUnits(): boolean { return untranslated('TeamPrototype::hasAnyUnits') }
  hasAnyObjects(): boolean { return untranslated('TeamPrototype::hasAnyObjects') }
  hasAnyBuildFacility(): boolean { return untranslated('TeamPrototype::hasAnyBuildFacility') }
  damageTeamMembers(amount: number): void { return untranslated('TeamPrototype::damageTeamMembers') }
  moveTeamTo(destination: Coord3D): void { return untranslated('TeamPrototype::moveTeamTo') }
  friend_setOwningPlayer(p: Player | null): void { return untranslated('TeamPrototype::friend_setOwningPlayer') }
  teamAboutToBeDeleted(team: Team | null): void { return untranslated('TeamPrototype::teamAboutToBeDeleted') }
  getGenericScript(scriptToRetrieve: number): Script | null { return untranslated('TeamPrototype::getGenericScript') }
  increaseAIPriorityForSuccess(): void { return untranslated('TeamPrototype::increaseAIPriorityForSuccess') }
  decreaseAIPriorityForFailure(): void { return untranslated('TeamPrototype::decreaseAIPriorityForFailure') }
  setAttackPriorityName(name: string): void { return untranslated('TeamPrototype::setAttackPriorityName') }
  getAttackPriorityName(): string { return untranslated('TeamPrototype::getAttackPriorityName') }
  override crc(xfer: Xfer | null): void { return untranslated('TeamPrototype::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TeamPrototype::xfer') }
  override loadPostProcess(): void { return untranslated('TeamPrototype::loadPostProcess') }
  iterate_TeamInstanceList(): DLINK_ITERATOR<Team> { return untranslated('TeamPrototype::iterate_TeamInstanceList') }
  getFirstItemIn_TeamInstanceList(): Team | null { return untranslated('TeamPrototype::getFirstItemIn_TeamInstanceList') }
  isInList_TeamInstanceList(o: Team | null): boolean { return untranslated('TeamPrototype::isInList_TeamInstanceList') }
  prependTo_TeamInstanceList(o: Team | null): void { return untranslated('TeamPrototype::prependTo_TeamInstanceList') }
  removeFrom_TeamInstanceList(o: Team | null): void { return untranslated('TeamPrototype::removeFrom_TeamInstanceList') }
  removeAll_TeamInstanceList(p?: ((...args: any[]) => any) | null): void { return untranslated('TeamPrototype::removeAll_TeamInstanceList') }
  reverse_TeamInstanceList(): void { return untranslated('TeamPrototype::reverse_TeamInstanceList') }
}

export class TeamPrototype_DLINKHEAD_TeamInstanceList {
  m_head: Team | null = null
  constructor() {  }
  destroy(): void { return untranslated('TeamPrototype::DLINKHEAD_TeamInstanceList::~DLINKHEAD_TeamInstanceList') }
}

export class TeamFactory extends SubsystemInterface implements Snapshot {
  m_prototypes: Map<NameKeyType, TeamPrototype | null> = new Map()
  m_uniqueTeamPrototypeID: number = 0
  m_uniqueTeamID: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('TeamFactory::~TeamFactory') }
  override init(): void { return untranslated('TeamFactory::init') }
  override reset(): void { return untranslated('TeamFactory::reset') }
  override update(): void { return untranslated('TeamFactory::update') }
  clear(): void { return untranslated('TeamFactory::clear') }
  initFromSides(sides: SidesList | null): void { return untranslated('TeamFactory::initFromSides') }
  initTeam(name: string, owner: string, isSingleton: boolean, d: Dict | null): void { return untranslated('TeamFactory::initTeam') }
  findTeamPrototype(name: string): TeamPrototype | null { return untranslated('TeamFactory::findTeamPrototype') }
  findTeamPrototypeByID(id: number): TeamPrototype | null { return untranslated('TeamFactory::findTeamPrototypeByID') }
  findTeamByID(teamID: number): Team | null { return untranslated('TeamFactory::findTeamByID') }
  createTeam(name: string): Team | null { return untranslated('TeamFactory::createTeam') }
  createTeamOnPrototype(prototype: TeamPrototype | null): Team | null { return untranslated('TeamFactory::createTeamOnPrototype') }
  createInactiveTeam(name: string): Team | null { return untranslated('TeamFactory::createInactiveTeam') }
  findTeam(name: string): Team | null { return untranslated('TeamFactory::findTeam') }
  addTeamPrototypeToList(team: TeamPrototype | null): void { return untranslated('TeamFactory::addTeamPrototypeToList') }
  removeTeamPrototypeFromList(team: TeamPrototype | null): void { return untranslated('TeamFactory::removeTeamPrototypeFromList') }
  teamAboutToBeDeleted(team: Team | null): void { return untranslated('TeamFactory::teamAboutToBeDeleted') }
  crc(xfer: Xfer | null): void { return untranslated('TeamFactory::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('TeamFactory::xfer') }
  loadPostProcess(): void { return untranslated('TeamFactory::loadPostProcess') }
}
