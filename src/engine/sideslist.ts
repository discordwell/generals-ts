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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/SidesList.h. Take this line away when the file is translated.

import { Coord2D, Coord3D, DataChunkInfo, DataChunkInput, DataChunkOutput, Dict, INI, ObjectID, type Ref, ScriptList, Shadow, Snapshot, SubsystemInterface, Xfer, blank, untranslated } from './all.ts'

export class SidesInfo {
  m_pBuildList: BuildListInfo | null = null
  m_dict: Dict = blank(() => new Dict())
  m_scripts: ScriptList | null = null
  /** The C++ has others: (const SidesInfo &) */
  constructor() {  }
  destroy(): void { return untranslated('SidesInfo::~SidesInfo') }
  init(d: Dict | null): void { return untranslated('SidesInfo::init') }
  clear(): void { return untranslated('SidesInfo::clear') }
  getDict(): Dict | null { return untranslated('SidesInfo::getDict') }
  addToBuildList(pBuildList: BuildListInfo | null, position: number): void { return untranslated('SidesInfo::addToBuildList') }
  removeFromBuildList(pBuildList: BuildListInfo | null): number { return untranslated('SidesInfo::removeFromBuildList') }
  reorderInBuildList(pBuildList: BuildListInfo | null, newPosition: number): void { return untranslated('SidesInfo::reorderInBuildList') }
  getBuildList(): BuildListInfo | null { return untranslated('SidesInfo::getBuildList') }
  releaseBuildList(): void { return untranslated('SidesInfo::releaseBuildList') }
  getScriptList(): ScriptList | null { return untranslated('SidesInfo::getScriptList') }
  setScriptList(pScriptList: ScriptList | null): void { return untranslated('SidesInfo::setScriptList') }
  set(that: SidesInfo): SidesInfo { return untranslated('SidesInfo::operator=') }
}

export class TeamsInfo {
  m_dict: Dict = blank(() => new Dict())
  getDict(): Dict | null { return untranslated('TeamsInfo::getDict') }
  init(d: Dict | null): void { return untranslated('TeamsInfo::init') }
  clear(): void { return untranslated('TeamsInfo::clear') }
}

export class TeamsInfoRec {
  m_numTeams: number = 0
  m_numTeamsAllocated: number = 0
  m_teams: TeamsInfo | null = null
  /** The C++ has others: (const TeamsInfoRec &) */
  constructor() {  }
  destroy(): void { return untranslated('TeamsInfoRec::~TeamsInfoRec') }
  set(thatref: TeamsInfoRec): TeamsInfoRec { return untranslated('TeamsInfoRec::operator=') }
  clear(): void { return untranslated('TeamsInfoRec::clear') }
  findTeamInfo(name: string, index: Ref<number> | null): TeamsInfo | null { return untranslated('TeamsInfoRec::findTeamInfo') }
  addTeam(d: Dict | null): void { return untranslated('TeamsInfoRec::addTeam') }
  removeTeam(i: number): void { return untranslated('TeamsInfoRec::removeTeam') }
  getNumTeams(): number { return untranslated('TeamsInfoRec::getNumTeams') }
  getTeamInfo(team: number): TeamsInfo | null { return untranslated('TeamsInfoRec::getTeamInfo') }
}

export class SidesList extends SubsystemInterface implements Snapshot {
  m_numSides: number = 0
  m_sides: (SidesInfo)[] = Array.from({ length: 16 }, () => blank(() => new SidesInfo()))
  m_numSkirmishSides: number = 0
  m_skirmishSides: (SidesInfo)[] = Array.from({ length: 16 }, () => blank(() => new SidesInfo()))
  m_teamrec: TeamsInfoRec = blank(() => new TeamsInfoRec())
  m_skirmishTeamrec: TeamsInfoRec = blank(() => new TeamsInfoRec())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('SidesList::~SidesList') }
  override init(): void { return untranslated('SidesList::init') }
  override update(): void { return untranslated('SidesList::update') }
  override reset(): void { return untranslated('SidesList::reset') }
  static ParseSidesDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('SidesList::ParseSidesDataChunk') }
  static WriteSidesDataChunk(chunkWriter: DataChunkOutput): void { return untranslated('SidesList::WriteSidesDataChunk') }
  getNumSides(): number { return untranslated('SidesList::getNumSides') }
  emptySides(): void { return untranslated('SidesList::emptySides') }
  addSide(d: Dict | null): void { return untranslated('SidesList::addSide') }
  removeSide(i: number): void { return untranslated('SidesList::removeSide') }
  getSideInfo(side: number): SidesInfo | null { return untranslated('SidesList::getSideInfo') }
  getSkirmishSideInfo(side: number): SidesInfo | null { return untranslated('SidesList::getSkirmishSideInfo') }
  getNumSkirmishSides(): number { return untranslated('SidesList::getNumSkirmishSides') }
  findSideInfo(name: string, index?: Ref<number> | null): SidesInfo | null { return untranslated('SidesList::findSideInfo') }
  findSkirmishSideInfo(name: string, index?: Ref<number> | null): SidesInfo | null { return untranslated('SidesList::findSkirmishSideInfo') }
  prepareForMP_or_Skirmish(): void { return untranslated('SidesList::prepareForMP_or_Skirmish') }
  getNumTeams(): number { return untranslated('SidesList::getNumTeams') }
  emptyTeams(): void { return untranslated('SidesList::emptyTeams') }
  addTeam(d: Dict | null): void { return untranslated('SidesList::addTeam') }
  removeTeam(i: number): void { return untranslated('SidesList::removeTeam') }
  getTeamInfo(team: number): TeamsInfo | null { return untranslated('SidesList::getTeamInfo') }
  getSkirmishTeamInfo(team: number): TeamsInfo | null { return untranslated('SidesList::getSkirmishTeamInfo') }
  getNumSkirmishTeams(): number { return untranslated('SidesList::getNumSkirmishTeams') }
  addSkirmishTeam(d: Dict | null): void { return untranslated('SidesList::addSkirmishTeam') }
  findTeamInfo(name: string, index?: Ref<number> | null): TeamsInfo | null { return untranslated('SidesList::findTeamInfo') }
  isPlayerDefaultTeam(t: TeamsInfo | null): boolean { return untranslated('SidesList::isPlayerDefaultTeam') }
  clear(): void { return untranslated('SidesList::clear') }
  validateSides(): boolean { return untranslated('SidesList::validateSides') }
  addPlayerByTemplate(playerTemplateName: string): void { return untranslated('SidesList::addPlayerByTemplate') }
  crc(xfer: Xfer | null): void { return untranslated('SidesList::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('SidesList::xfer') }
  loadPostProcess(): void { return untranslated('SidesList::loadPostProcess') }
  validateAllyEnemyList(tname: string, allies: Ref<string>): boolean { return untranslated('SidesList::validateAllyEnemyList') }
}

export class BuildListInfo extends Snapshot {
  m_buildingName: string = ''
  m_templateName: string = ''
  m_location: Coord3D = blank(() => new Coord3D())
  m_rallyPointOffset: Coord2D = blank(() => new Coord2D())
  m_angle: number = 0
  m_isInitiallyBuilt: boolean = false
  m_numRebuilds: number = 0
  m_nextBuildList: BuildListInfo | null = null
  m_script: string = ''
  m_health: number = 0
  m_whiner: boolean = false
  m_unsellable: boolean = false
  m_repairable: boolean = false
  m_automaticallyBuild: boolean = false
  m_renderObj: unknown = null
  m_shadowObj: Shadow | null = null
  m_selected: boolean = false
  m_objectID: ObjectID = 0 as ObjectID
  m_objectTimestamp: number = 0
  m_underConstruction: boolean = false
  m_resourceGatherers: (ObjectID)[] = Array.from({ length: 10 }, () => 0 as ObjectID)
  m_isSupplyBuilding: boolean = false
  m_desiredGatherers: number = 0
  m_currentGatherers: number = 0
  m_priorityBuild: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('BuildListInfo::~BuildListInfo') }
  static parseStructure(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('BuildListInfo::parseStructure') }
  override crc(xfer: Xfer | null): void { return untranslated('BuildListInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BuildListInfo::xfer') }
  override loadPostProcess(): void { return untranslated('BuildListInfo::loadPostProcess') }
  setNumRebuilds(numRebuilds: number): void { return untranslated('BuildListInfo::setNumRebuilds') }
  setNextBuildList(pNext: BuildListInfo | null): void { return untranslated('BuildListInfo::setNextBuildList') }
  setLocation(loc: Coord3D): void { return untranslated('BuildListInfo::setLocation') }
  setAngle(angle: number): void { return untranslated('BuildListInfo::setAngle') }
  setInitiallyBuilt(built: boolean): void { return untranslated('BuildListInfo::setInitiallyBuilt') }
  setBuildingName(name: string): void { return untranslated('BuildListInfo::setBuildingName') }
  setScript(script: string): void { return untranslated('BuildListInfo::setScript') }
  setHealth(health: number): void { return untranslated('BuildListInfo::setHealth') }
  setWhiner(whiner: boolean): void { return untranslated('BuildListInfo::setWhiner') }
  setUnsellable(unsellable: boolean): void { return untranslated('BuildListInfo::setUnsellable') }
  setRepairable(repairable: boolean): void { return untranslated('BuildListInfo::setRepairable') }
  getNext(): BuildListInfo | null { return untranslated('BuildListInfo::getNext') }
  getBuildingName(): string { return untranslated('BuildListInfo::getBuildingName') }
  getTemplateName(): string { return untranslated('BuildListInfo::getTemplateName') }
  setTemplateName(name: string): void { return untranslated('BuildListInfo::setTemplateName') }
  getNumRebuilds(): number { return untranslated('BuildListInfo::getNumRebuilds') }
  decrementNumRebuilds(): void { return untranslated('BuildListInfo::decrementNumRebuilds') }
  incrementNumRebuilds(): void { return untranslated('BuildListInfo::incrementNumRebuilds') }
  getLocation(): Coord3D | null { return untranslated('BuildListInfo::getLocation') }
  getRallyOffset(): Coord2D | null { return untranslated('BuildListInfo::getRallyOffset') }
  getAngle(): number { return untranslated('BuildListInfo::getAngle') }
  isInitiallyBuilt(): boolean { return untranslated('BuildListInfo::isInitiallyBuilt') }
  getScript(): string { return untranslated('BuildListInfo::getScript') }
  getHealth(): number { return untranslated('BuildListInfo::getHealth') }
  getWhiner(): boolean { return untranslated('BuildListInfo::getWhiner') }
  getUnsellable(): boolean { return untranslated('BuildListInfo::getUnsellable') }
  getRepairable(): boolean { return untranslated('BuildListInfo::getRepairable') }
  setRenderObj(pObj: unknown): void { return untranslated('BuildListInfo::setRenderObj') }
  getRenderObj(): unknown { return untranslated('BuildListInfo::getRenderObj') }
  setShadowObj(pObj: Shadow | null): void { return untranslated('BuildListInfo::setShadowObj') }
  getShadowObj(): Shadow | null { return untranslated('BuildListInfo::getShadowObj') }
  setSelected(sel: boolean): void { return untranslated('BuildListInfo::setSelected') }
  isSelected(): boolean { return untranslated('BuildListInfo::isSelected') }
  setObjectID(objID: ObjectID): void { return untranslated('BuildListInfo::setObjectID') }
  getObjectID(): ObjectID { return untranslated('BuildListInfo::getObjectID') }
  setObjectTimestamp(frame: number): void { return untranslated('BuildListInfo::setObjectTimestamp') }
  getObjectTimestamp(): number { return untranslated('BuildListInfo::getObjectTimestamp') }
  isBuildable(): boolean { return untranslated('BuildListInfo::isBuildable') }
  isUnderConstruction(): boolean { return untranslated('BuildListInfo::isUnderConstruction') }
  setUnderConstruction(construction: boolean): void { return untranslated('BuildListInfo::setUnderConstruction') }
  markPriorityBuild(): void { return untranslated('BuildListInfo::markPriorityBuild') }
  isPriorityBuild(): boolean { return untranslated('BuildListInfo::isPriorityBuild') }
  isAutomaticBuild(): boolean { return untranslated('BuildListInfo::isAutomaticBuild') }
  isSupplyBuilding(): boolean { return untranslated('BuildListInfo::isSupplyBuilding') }
  setSupplyBuilding(isSupply: boolean): void { return untranslated('BuildListInfo::setSupplyBuilding') }
  getGathererID(ndx: number): ObjectID { return untranslated('BuildListInfo::getGathererID') }
  setGathererID(ndx: number, id: ObjectID): void { return untranslated('BuildListInfo::setGathererID') }
  getDesiredGatherers(): number { return untranslated('BuildListInfo::getDesiredGatherers') }
  setDesiredGatherers(desired: number): void { return untranslated('BuildListInfo::setDesiredGatherers') }
  getCurrentGatherers(): number { return untranslated('BuildListInfo::getCurrentGatherers') }
  setCurrentGatherers(cur: number): void { return untranslated('BuildListInfo::setCurrentGatherers') }
  duplicate(): BuildListInfo | null { return untranslated('BuildListInfo::duplicate') }
}
