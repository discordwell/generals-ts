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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/GameLogic.h. Take this line away when the file is translated.

import { BuildableStatus, CommandButton, CommandList, Drawable, GameDifficulty, GameMessage, GhostObjectManager, LoadScreen, Object, ObjectID, ObjectStatusMaskType, type Ref, Snapshot, SubsystemInterface, Team, TerrainLogic, ThingTemplate, UpdateModule, WindowLayout, Xfer, untranslated } from './all.ts'

export class GameLogic extends SubsystemInterface implements Snapshot {
  m_thingTemplateBuildableOverrides: Map<string, BuildableStatus> = new Map()
  m_controlBarOverrides: Map<string, CommandButton | null> = new Map()
  m_width: number = 0
  m_height: number = 0
  m_frame: number = 0
  m_CRC: number = 0
  m_cachedCRCs: Map<number, number> = new Map()
  m_shouldValidateCRCs: boolean = false
  m_loadingMap: boolean = false
  m_loadingSave: boolean = false
  m_clearingGameData: boolean = false
  m_isInUpdate: boolean = false
  m_rankPointsToAddAtGameStart: number = 0
  m_isScoringEnabled: boolean = false
  m_showBehindBuildingMarkers: boolean = false
  m_drawIconUI: boolean = false
  m_showDynamicLOD: boolean = false
  m_scriptHulkMaxLifetimeOverride: number = 0
  m_startNewGame: boolean = false
  m_background: WindowLayout | null = null
  m_objList: Object | null = null
  m_objVector: (Object | null)[] = []
  m_sleepyUpdates: (UpdateModule | null)[] = []
  m_curUpdateModule: UpdateModule | null = null
  m_objectsToDestroy: (Object | null)[] = []
  m_nextObjID: ObjectID = 0 as ObjectID
  m_gameMode: number = 0
  m_rankLevelLimit: number = 0
  m_superweaponRestriction: number = 0
  m_loadScreen: LoadScreen | null = null
  m_gamePaused: boolean = false
  m_inputEnabledMemory: boolean = false
  m_mouseVisibleMemory: boolean = false
  m_progressComplete: (boolean)[] = Array.from({ length: 8 }, () => false)
  m_progressCompleteTimeout: (number)[] = Array.from({ length: 8 }, () => 0)
  m_forceGameStartByTimeOut: boolean = false
  m_frameObjectsChangedTriggerAreas: number = 0
  m_objectTOC: (GameLogic_ObjectTOCEntry)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameLogic::~GameLogic') }
  override init(): void { return untranslated('GameLogic::init') }
  override reset(): void { return untranslated('GameLogic::reset') }
  override update(): void { return untranslated('GameLogic::update') }
  processCommandList(list: CommandList | null): void { return untranslated('GameLogic::processCommandList') }
  prepareNewGame(gameMode: number, diff: GameDifficulty, rankPoints: number): void { return untranslated('GameLogic::prepareNewGame') }
  logicMessageDispatcher(msg: GameMessage | null, userData: void | null): void { return untranslated('GameLogic::logicMessageDispatcher') }
  registerObject(obj: Object | null): void { return untranslated('GameLogic::registerObject') }
  addObjectToLookupTable(obj: Object | null): void { return untranslated('GameLogic::addObjectToLookupTable') }
  removeObjectFromLookupTable(obj: Object | null): void { return untranslated('GameLogic::removeObjectFromLookupTable') }
  setWidth(width: number): void { return untranslated('GameLogic::setWidth') }
  getWidth(): number { return untranslated('GameLogic::getWidth') }
  setHeight(height: number): void { return untranslated('GameLogic::setHeight') }
  getHeight(): number { return untranslated('GameLogic::getHeight') }
  isInGameLogicUpdate(): boolean { return untranslated('GameLogic::isInGameLogicUpdate') }
  getFrame(): number { return untranslated('GameLogic::getFrame') }
  getCRC(mode?: number, deepCRCFileName?: string): number { return untranslated('GameLogic::getCRC') }
  setObjectIDCounter(nextObjID: ObjectID): void { return untranslated('GameLogic::setObjectIDCounter') }
  getObjectIDCounter(): ObjectID { return untranslated('GameLogic::getObjectIDCounter') }
  setBuildableStatusOverride(tt: ThingTemplate | null, bs: BuildableStatus): void { return untranslated('GameLogic::setBuildableStatusOverride') }
  findBuildableStatusOverride(tt: ThingTemplate | null, bs: Ref<BuildableStatus>): boolean { return untranslated('GameLogic::findBuildableStatusOverride') }
  setControlBarOverride(commandSetName: string, slot: number, commandButton: CommandButton | null): void { return untranslated('GameLogic::setControlBarOverride') }
  findControlBarOverride(commandSetName: string, slot: number, commandButton: Ref<CommandButton | null>): boolean { return untranslated('GameLogic::findControlBarOverride') }
  friend_createObject(thing: ThingTemplate | null, objectStatusMask: ObjectStatusMaskType, team: Team | null): Object | null { return untranslated('GameLogic::friend_createObject') }
  destroyObject(obj: Object | null): void { return untranslated('GameLogic::destroyObject') }
  findObjectByID(id: ObjectID): Object | null { return untranslated('GameLogic::findObjectByID') }
  getFirstObject(): Object | null { return untranslated('GameLogic::getFirstObject') }
  allocateObjectID(): ObjectID { return untranslated('GameLogic::allocateObjectID') }
  startNewGame(loadSaveGame: boolean): void { return untranslated('GameLogic::startNewGame') }
  loadMapINI(mapName: string): void { return untranslated('GameLogic::loadMapINI') }
  updateLoadProgress(progress: number): void { return untranslated('GameLogic::updateLoadProgress') }
  deleteLoadScreen(): void { return untranslated('GameLogic::deleteLoadScreen') }
  setLoadingMap(loading: boolean): void { return untranslated('GameLogic::setLoadingMap') }
  setLoadingSave(loading: boolean): void { return untranslated('GameLogic::setLoadingSave') }
  setClearingGameData(clearing: boolean): void { return untranslated('GameLogic::setClearingGameData') }
  setGameMode(mode: number): void { return untranslated('GameLogic::setGameMode') }
  getGameMode(): number { return untranslated('GameLogic::getGameMode') }
  isInGame(): boolean { return untranslated('GameLogic::isInGame') }
  isInLanGame(): boolean { return untranslated('GameLogic::isInLanGame') }
  isInSinglePlayerGame(): boolean { return untranslated('GameLogic::isInSinglePlayerGame') }
  isInSkirmishGame(): boolean { return untranslated('GameLogic::isInSkirmishGame') }
  isInReplayGame(): boolean { return untranslated('GameLogic::isInReplayGame') }
  isInInternetGame(): boolean { return untranslated('GameLogic::isInInternetGame') }
  isInShellGame(): boolean { return untranslated('GameLogic::isInShellGame') }
  isInMultiplayerGame(): boolean { return untranslated('GameLogic::isInMultiplayerGame') }
  isLoadingMap(): boolean { return untranslated('GameLogic::isLoadingMap') }
  isLoadingSave(): boolean { return untranslated('GameLogic::isLoadingSave') }
  isClearingGameData(): boolean { return untranslated('GameLogic::isClearingGameData') }
  enableScoring(score: boolean): void { return untranslated('GameLogic::enableScoring') }
  isScoringEnabled(): boolean { return untranslated('GameLogic::isScoringEnabled') }
  setShowBehindBuildingMarkers(b: boolean): void { return untranslated('GameLogic::setShowBehindBuildingMarkers') }
  getShowBehindBuildingMarkers(): boolean { return untranslated('GameLogic::getShowBehindBuildingMarkers') }
  setDrawIconUI(b: boolean): void { return untranslated('GameLogic::setDrawIconUI') }
  getDrawIconUI(): boolean { return untranslated('GameLogic::getDrawIconUI') }
  setShowDynamicLOD(b: boolean): void { return untranslated('GameLogic::setShowDynamicLOD') }
  getShowDynamicLOD(): boolean { return untranslated('GameLogic::getShowDynamicLOD') }
  setHulkMaxLifetimeOverride(b: number): void { return untranslated('GameLogic::setHulkMaxLifetimeOverride') }
  getHulkMaxLifetimeOverride(): number { return untranslated('GameLogic::getHulkMaxLifetimeOverride') }
  isIntroMoviePlaying(): boolean { return untranslated('GameLogic::isIntroMoviePlaying') }
  updateObjectsChangedTriggerAreas(): void { return untranslated('GameLogic::updateObjectsChangedTriggerAreas') }
  getFrameObjectsChangedTriggerAreas(): number { return untranslated('GameLogic::getFrameObjectsChangedTriggerAreas') }
  clearGameData(showScoreScreen?: boolean): void { return untranslated('GameLogic::clearGameData') }
  closeWindows(): void { return untranslated('GameLogic::closeWindows') }
  sendObjectCreated(obj: Object | null): void { return untranslated('GameLogic::sendObjectCreated') }
  sendObjectDestroyed(obj: Object | null): void { return untranslated('GameLogic::sendObjectDestroyed') }
  bindObjectAndDrawable(obj: Object | null, draw: Drawable | null): void { return untranslated('GameLogic::bindObjectAndDrawable') }
  setGamePaused(paused: boolean, pauseMusic?: boolean): void { return untranslated('GameLogic::setGamePaused') }
  isGamePaused(): boolean { return untranslated('GameLogic::isGamePaused') }
  getInputEnabledMemory(): boolean { return untranslated('GameLogic::getInputEnabledMemory') }
  processProgress(playerId: number, percentage: number): void { return untranslated('GameLogic::processProgress') }
  processProgressComplete(playerId: number): void { return untranslated('GameLogic::processProgressComplete') }
  isProgressComplete(): boolean { return untranslated('GameLogic::isProgressComplete') }
  timeOutGameStart(): void { return untranslated('GameLogic::timeOutGameStart') }
  initTimeOutValues(): void { return untranslated('GameLogic::initTimeOutValues') }
  getObjectCount(): number { return untranslated('GameLogic::getObjectCount') }
  getRankLevelLimit(): number { return untranslated('GameLogic::getRankLevelLimit') }
  setRankLevelLimit(limit: number): void { return untranslated('GameLogic::setRankLevelLimit') }
  getRankPointsToAddAtGameStart(): number { return untranslated('GameLogic::getRankPointsToAddAtGameStart') }
  getSuperweaponRestriction(): number { return untranslated('GameLogic::getSuperweaponRestriction') }
  setSuperweaponRestriction(): void { return untranslated('GameLogic::setSuperweaponRestriction') }
  selectObject(obj: Object | null, createNewSelection: boolean, playerMask: number, affectClient?: boolean): void { return untranslated('GameLogic::selectObject') }
  deselectObject(obj: Object | null, playerMask: number, affectClient?: boolean): void { return untranslated('GameLogic::deselectObject') }
  friend_awakenUpdateModule(obj: Object | null, update: UpdateModule | null, whenToWakeUp: number): void { return untranslated('GameLogic::friend_awakenUpdateModule') }
  crc(xfer: Xfer | null): void { return untranslated('GameLogic::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('GameLogic::xfer') }
  loadPostProcess(): void { return untranslated('GameLogic::loadPostProcess') }
  pushSleepyUpdate(u: UpdateModule | null): void { return untranslated('GameLogic::pushSleepyUpdate') }
  peekSleepyUpdate(): UpdateModule | null { return untranslated('GameLogic::peekSleepyUpdate') }
  popSleepyUpdate(): void { return untranslated('GameLogic::popSleepyUpdate') }
  eraseSleepyUpdate(i: number): void { return untranslated('GameLogic::eraseSleepyUpdate') }
  rebalanceSleepyUpdate(i: number): void { return untranslated('GameLogic::rebalanceSleepyUpdate') }
  rebalanceParentSleepyUpdate(i: number): number { return untranslated('GameLogic::rebalanceParentSleepyUpdate') }
  rebalanceChildSleepyUpdate(i: number): number { return untranslated('GameLogic::rebalanceChildSleepyUpdate') }
  remakeSleepyUpdate(): void { return untranslated('GameLogic::remakeSleepyUpdate') }
  validateSleepyUpdate(): void { return untranslated('GameLogic::validateSleepyUpdate') }
  setDefaults(loadSaveGame: boolean): void { return untranslated('GameLogic::setDefaults') }
  processDestroyList(): void { return untranslated('GameLogic::processDestroyList') }
  destroyAllObjectsImmediate(): void { return untranslated('GameLogic::destroyAllObjectsImmediate') }
  createTerrainLogic(): TerrainLogic | null { return untranslated('GameLogic::createTerrainLogic') }
  createGhostObjectManager(): GhostObjectManager | null { return untranslated('GameLogic::createGhostObjectManager') }
  getLoadScreen(loadSaveGame: boolean): LoadScreen | null { return untranslated('GameLogic::getLoadScreen') }
  testTimeOut(): void { return untranslated('GameLogic::testTimeOut') }
  lastHeardFrom(playerId: number): void { return untranslated('GameLogic::lastHeardFrom') }
  addTOCEntry(name: string, id: number): void { return untranslated('GameLogic::addTOCEntry') }
  findTOCEntryByName(name: string): GameLogic_ObjectTOCEntry | null { return untranslated('GameLogic::findTOCEntryByName') }
  findTOCEntryById(id: number): GameLogic_ObjectTOCEntry | null { return untranslated('GameLogic::findTOCEntryById') }
  xferObjectTOC(xfer: Xfer | null): void { return untranslated('GameLogic::xferObjectTOC') }
  prepareLogicForObjectLoad(): void { return untranslated('GameLogic::prepareLogicForObjectLoad') }
}

export class GameLogic_ObjectTOCEntry {
  name: string = ''
  id: number = 0
}
