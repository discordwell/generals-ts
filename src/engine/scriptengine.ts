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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ScriptEngine.h. Take this line away when the file is translated.

import { ActionTemplate, Condition, ConditionTemplate, Coord2D, Coord3D, GameDifficulty, INI, type Int, Object, ObjectID, ObjectTypes, Player, PolygonTrigger, type Ref, ScienceType, Script, ScriptAction, ScriptEngine_TFade, ScriptGroup, ScriptList, Snapshot, SubsystemInterface, Team, Template, ThingTemplate, Xfer, blank, untranslated } from './all.ts'

import { ParticleSystem } from './all.ts'

/** What Windows gives a program that loads a library: its functions by name. */
export type HMODULE = { readonly [name: string]: ((...args: any[]) => any) | undefined }
/** The game has no debug window and no particle editor. Whoever has one gives it here. */
const LoadLibrary = (_name: string): HMODULE | null => null
const FreeLibrary = (_library: HMODULE): void => {}
const GetProcAddress = (library: HMODULE, name: string): ((...args: any[]) => any) | null => library[name] ?? null

/** The variables of the file. */
export const ScriptEngineFile = {
  // These are for debugger window
  st_LastCurrentFrame: 0,
  st_CurrentFrame: 0,
  st_CanAppCont: false,
  st_AppIsFast: false,
  st_DebugDLL: null as HMODULE | null,
  // These are for particle editor
  st_ParticleDLL: null as HMODULE | null,
  st_particleSystem: null as ParticleSystem | null,
  st_particleSystemNeedsStopping: false, // Set along with st_particleSystem if the particle system has infinite life
}

const MAX_SPIN_COUNT = 20
const FRAMES_TO_FADE_IN_AT_START = 33

export class BreezeInfo {
  m_direction: number = 0
  m_directionVec: Coord2D = blank(() => new Coord2D())
  m_intensity: number = 0
  m_lean: number = 0
  m_randomness: number = 0
  m_breezePeriod: number = 0
  m_breezeVersion: number = 0
}

export class NamedReveal {
  m_revealName: string = ''
  m_waypointName: string = ''
  m_radiusToReveal: number = 0
  m_playerName: string = ''
}

export class TScriptListReadInfo {
  numLists: number = 0
  readLists: (ScriptList | null)[] = Array.from({ length: 16 }, () => null)
}

export class TCounter {
  value: number = 0
  name: string = ''
  isCountdownTimer: boolean = false
}

export class TFlag {
  value: boolean = false
  name: string = ''
}

export class AttackPriorityInfo extends Snapshot {
  m_name: string = ''
  m_defaultPriority: number = 0
  m_priorityMap: Map<ThingTemplate | null, number> | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('AttackPriorityInfo::~AttackPriorityInfo') }
  setPriority(tThing: ThingTemplate | null, priority: number): void { return untranslated('AttackPriorityInfo::setPriority') }
  getPriority(tThing: ThingTemplate | null): number { return untranslated('AttackPriorityInfo::getPriority') }
  getName(): string { return untranslated('AttackPriorityInfo::getName') }
  friend_setName(n: string): void { return untranslated('AttackPriorityInfo::friend_setName') }
  friend_setDefaultPriority(n: number): void { return untranslated('AttackPriorityInfo::friend_setDefaultPriority') }
  reset(): void { return untranslated('AttackPriorityInfo::reset') }
  override crc(xfer: Xfer | null): void { return untranslated('AttackPriorityInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AttackPriorityInfo::xfer') }
  override loadPostProcess(): void { return untranslated('AttackPriorityInfo::loadPostProcess') }
}

export class SequentialScript extends Snapshot {
  m_teamToExecOn: Team | null = null
  m_objectID: ObjectID = 0 as ObjectID
  m_scriptToExecuteSequentially: Script | null = null
  m_currentInstruction: number = 0
  m_timesToLoop: number = 0
  m_framesToWait: number = 0
  m_dontAdvanceInstruction: boolean = false
  m_nextScriptInSequence: SequentialScript | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('SequentialScript::~SequentialScript') }
  override crc(xfer: Xfer | null): void { return untranslated('SequentialScript::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SequentialScript::xfer') }
  override loadPostProcess(): void { return untranslated('SequentialScript::loadPostProcess') }
}

export class ScriptEngine extends SubsystemInterface implements Snapshot {
  m_sequentialScripts: (SequentialScript | null)[] = []
  m_actionTemplates: (ActionTemplate)[] = Array.from({ length: 344 }, () => blank(() => new ActionTemplate()))
  m_conditionTemplates: (ConditionTemplate)[] = Array.from({ length: 109 }, () => blank(() => new ConditionTemplate()))
  m_counters: (TCounter)[] = Array.from({ length: 256 }, () => blank(() => new TCounter()))
  m_numCounters: number = 0
  m_flags: (TFlag)[] = Array.from({ length: 256 }, () => blank(() => new TFlag()))
  m_numFlags: number = 0
  m_attackPriorityInfo: (AttackPriorityInfo)[] = Array.from({ length: 256 }, () => blank(() => new AttackPriorityInfo()))
  m_numAttackInfo: number = 0
  m_endGameTimer: number = 0
  m_closeWindowTimer: number = 0
  m_callingTeam: Team | null = null
  m_callingObject: Object | null = null
  m_conditionTeam: Team | null = null
  m_conditionObject: Object | null = null
  m_namedObjects: ([string, Object | null])[] = []
  m_firstUpdate: boolean = false
  m_currentPlayer: Player | null = null
  m_skirmishHumanPlayer: Player | null = null
  m_currentTrackName: string = ''
  m_fade: ScriptEngine_TFade = 0 as ScriptEngine_TFade
  m_minFade: number = 0
  m_maxFade: number = 0
  m_curFadeValue: number = 0
  m_curFadeFrame: number = 0
  m_fadeFramesIncrease: number = 0
  m_fadeFramesHold: number = 0
  m_fadeFramesDecrease: number = 0
  m_frameObjectCountChanged: number = 0
  m_objectCounts: (Map<string, number>)[] = Array.from({ length: 16 }, () => new Map())
  m_completedVideo: (string)[] = []
  m_testingSpeech: ([string, number])[] = []
  m_testingAudio: ([string, number])[] = []
  m_uiInteractions: (string)[] = []
  m_triggeredSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_midwaySpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_finishedSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_completedUpgrades: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_acquiredSciences: ((ScienceType)[])[] = Array.from({ length: 16 }, () => [])
  m_toppleDirections: ([string, Coord3D])[] = []
  m_namedReveals: (NamedReveal)[] = []
  m_breezeInfo: BreezeInfo = blank(() => new BreezeInfo())
  m_gameDifficulty: GameDifficulty = 0 as GameDifficulty
  m_freezeByScript: boolean = false
  m_allObjectTypeLists: (ObjectTypes | null)[] = []
  m_objectsShouldReceiveDifficultyBonus: boolean = false
  m_ChooseVictimAlwaysUsesNormal: boolean = false
  m_shownMPLocalDefeatWindow: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ScriptEngine::~ScriptEngine') }
  override init(): void { return untranslated('ScriptEngine::init') }
  override reset(): void { return untranslated('ScriptEngine::reset') }
  override update(): void { return untranslated('ScriptEngine::update') }
  appendSequentialScript(scriptToSequence: SequentialScript | null): void { return untranslated('ScriptEngine::appendSequentialScript') }
  removeSequentialScript(scriptToRemove: SequentialScript | null): void { return untranslated('ScriptEngine::removeSequentialScript') }
  notifyOfTeamDestruction(teamDestroyed: Team | null): void { return untranslated('ScriptEngine::notifyOfTeamDestruction') }
  notifyOfObjectCreationOrDestruction(): void { return untranslated('ScriptEngine::notifyOfObjectCreationOrDestruction') }
  getFrameObjectCountChanged(): number { return untranslated('ScriptEngine::getFrameObjectCountChanged') }
  setSequentialTimer(obj: Object | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer') }
  setSequentialTimer_Team_Int(team: Team | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer(Team *, Int)') }
  removeAllSequentialScripts(obj: Object | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts') }
  removeAllSequentialScripts_Team(team: Team | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts(Team *)') }
  getStats(curTime: Ref<number> | null, script1Time: Ref<number> | null, script2Time: Ref<number> | null): string { return untranslated('ScriptEngine::getStats') }
  newMap(): void { return untranslated('ScriptEngine::newMap') }
  getActionTemplate(ndx: number): ActionTemplate | null { return untranslated('ScriptEngine::getActionTemplate') }
  getConditionTemplate(ndx: number): ConditionTemplate | null { return untranslated('ScriptEngine::getConditionTemplate') }
  startEndGameTimer(): void { return untranslated('ScriptEngine::startEndGameTimer') }
  isGameEnding(): boolean { return untranslated('ScriptEngine::isGameEnding') }
  startQuickEndGameTimer(): void { return untranslated('ScriptEngine::startQuickEndGameTimer') }
  startCloseWindowTimer(): void { return untranslated('ScriptEngine::startCloseWindowTimer') }
  runScript(scriptName: string, pThisTeam?: Team | null): void { return untranslated('ScriptEngine::runScript') }
  runObjectScript(scriptName: string, pThisObject?: Object | null): void { return untranslated('ScriptEngine::runObjectScript') }
  getTeamNamed(teamName: string): Team | null { return untranslated('ScriptEngine::getTeamNamed') }
  getSkirmishEnemyPlayer(): Player | null { return untranslated('ScriptEngine::getSkirmishEnemyPlayer') }
  getCurrentPlayer(): Player | null { return untranslated('ScriptEngine::getCurrentPlayer') }
  getPlayerFromAsciiString(skirmishPlayerString: string): Player | null { return untranslated('ScriptEngine::getPlayerFromAsciiString') }
  setObjectsShouldReceiveDifficultyBonus(receive: boolean): void { return untranslated('ScriptEngine::setObjectsShouldReceiveDifficultyBonus') }
  getObjectsShouldReceiveDifficultyBonus(): boolean { return untranslated('ScriptEngine::getObjectsShouldReceiveDifficultyBonus') }
  setChooseVictimAlwaysUsesNormal(receive: boolean): void { return untranslated('ScriptEngine::setChooseVictimAlwaysUsesNormal') }
  getChooseVictimAlwaysUsesNormal(): boolean { return untranslated('ScriptEngine::getChooseVictimAlwaysUsesNormal') }
  hasShownMPLocalDefeatWindow(): boolean { return untranslated('ScriptEngine::hasShownMPLocalDefeatWindow') }
  markMPLocalDefeatWindowShown(): void { return untranslated('ScriptEngine::markMPLocalDefeatWindowShown') }
  getObjectTypes(objectTypeList: string): ObjectTypes | null { return untranslated('ScriptEngine::getObjectTypes') }
  doObjectTypeListMaintenance(objectTypeList: string, objectType: string, addObject: boolean): void { return untranslated('ScriptEngine::doObjectTypeListMaintenance') }
  getQualifiedTriggerAreaByName(name: string): PolygonTrigger | null { return untranslated('ScriptEngine::getQualifiedTriggerAreaByName') }
  evaluateConditions(pScript: Script | null, pThisTeam?: Team | null, pPlayer?: Player | null): boolean { return untranslated('ScriptEngine::evaluateConditions') }
  friend_executeAction(pActionHead: ScriptAction | null, pThisTeam?: Team | null): void { return untranslated('ScriptEngine::friend_executeAction') }
  getUnitNamed(unitName: string): Object | null { return untranslated('ScriptEngine::getUnitNamed') }
  didUnitExist(unitName: string): boolean { return untranslated('ScriptEngine::didUnitExist') }
  addObjectToCache(pNewObject: Object | null): void { return untranslated('ScriptEngine::addObjectToCache') }
  removeObjectFromCache(pDeadObject: Object | null): void { return untranslated('ScriptEngine::removeObjectFromCache') }
  transferObjectName(unitName: string, pNewObject: Object | null): void { return untranslated('ScriptEngine::transferObjectName') }
  notifyOfObjectDestruction(pDeadObject: Object | null): void { return untranslated('ScriptEngine::notifyOfObjectDestruction') }
  notifyOfCompletedVideo(completedVideo: string): void { return untranslated('ScriptEngine::notifyOfCompletedVideo') }
  notifyOfTriggeredSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void { return untranslated('ScriptEngine::notifyOfTriggeredSpecialPower') }
  notifyOfMidwaySpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void { return untranslated('ScriptEngine::notifyOfMidwaySpecialPower') }
  notifyOfCompletedSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void { return untranslated('ScriptEngine::notifyOfCompletedSpecialPower') }
  notifyOfCompletedUpgrade(playerIndex: number, upgrade: string, sourceObj: ObjectID): void { return untranslated('ScriptEngine::notifyOfCompletedUpgrade') }
  notifyOfAcquiredScience(playerIndex: number, science: ScienceType): void { return untranslated('ScriptEngine::notifyOfAcquiredScience') }
  signalUIInteract(hookName: string): void { return untranslated('ScriptEngine::signalUIInteract') }
  isVideoComplete(completedVideo: string, removeFromList: boolean): boolean { return untranslated('ScriptEngine::isVideoComplete') }
  isSpeechComplete(completedSpeech: string, removeFromList: boolean): boolean { return untranslated('ScriptEngine::isSpeechComplete') }
  isAudioComplete(completedAudio: string, removeFromList: boolean): boolean { return untranslated('ScriptEngine::isAudioComplete') }
  isSpecialPowerTriggered(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean { return untranslated('ScriptEngine::isSpecialPowerTriggered') }
  isSpecialPowerMidway(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean { return untranslated('ScriptEngine::isSpecialPowerMidway') }
  isSpecialPowerComplete(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean { return untranslated('ScriptEngine::isSpecialPowerComplete') }
  isUpgradeComplete(playerIndex: number, upgrade: string, removeFromList: boolean, sourceObj: ObjectID): boolean { return untranslated('ScriptEngine::isUpgradeComplete') }
  isScienceAcquired(playerIndex: number, science: ScienceType, removeFromList: boolean): boolean { return untranslated('ScriptEngine::isScienceAcquired') }
  setToppleDirection(objectName: string, direction: Coord3D | null): void { return untranslated('ScriptEngine::setToppleDirection') }
  adjustToppleDirection(object: Object | null, direction: Coord2D | null): void { return untranslated('ScriptEngine::adjustToppleDirection') }
  adjustToppleDirection_Object_Coord3D(object: Object | null, direction: Coord3D | null): void { return untranslated('ScriptEngine::adjustToppleDirection(Object *, Coord3D *)') }
  findScriptByName(scriptName: string): Script | null { return untranslated('ScriptEngine::findScriptByName') }
  getBreezeInfo(): BreezeInfo { return untranslated('ScriptEngine::getBreezeInfo') }
  turnBreezeOff(): void { return untranslated('ScriptEngine::turnBreezeOff') }
  isTimeFrozenScript(): boolean { return untranslated('ScriptEngine::isTimeFrozenScript') }
  doFreezeTime(): void { return untranslated('ScriptEngine::doFreezeTime') }
  doUnfreezeTime(): void { return untranslated('ScriptEngine::doUnfreezeTime') }
  isTimeFrozenDebug(): boolean { return untranslated('ScriptEngine::isTimeFrozenDebug') }
  isTimeFast(): boolean { return untranslated('ScriptEngine::isTimeFast') }
  forceUnfreezeTime(): void { return untranslated('ScriptEngine::forceUnfreezeTime') }
  AppendDebugMessage(strToAdd: string, forcePause: boolean): void { return untranslated('ScriptEngine::AppendDebugMessage') }
  AdjustDebugVariableData(variableName: string, value: number, forcePause: boolean): void { return untranslated('ScriptEngine::AdjustDebugVariableData') }
  clearTeamFlags(): void { return untranslated('ScriptEngine::clearTeamFlags') }
  clearFlag(name: string): void { return untranslated('ScriptEngine::clearFlag') }
  getFade(): ScriptEngine_TFade { return untranslated('ScriptEngine::getFade') }
  getFadeValue(): number { return untranslated('ScriptEngine::getFadeValue') }
  getCurrentTrackName(): string { return untranslated('ScriptEngine::getCurrentTrackName') }
  setCurrentTrackName(a: string): void { return untranslated('ScriptEngine::setCurrentTrackName') }
  getGlobalDifficulty(): GameDifficulty { return untranslated('ScriptEngine::getGlobalDifficulty') }
  setGlobalDifficulty(difficulty: GameDifficulty): void { return untranslated('ScriptEngine::setGlobalDifficulty') }
  getDefaultAttackInfo(): AttackPriorityInfo | null { return untranslated('ScriptEngine::getDefaultAttackInfo') }
  getAttackInfo(name: string): AttackPriorityInfo | null { return untranslated('ScriptEngine::getAttackInfo') }
  getCounter(counterName: string): TCounter | null { return untranslated('ScriptEngine::getCounter') }
  createNamedMapReveal(revealName: string, waypointName: string, radiusToReveal: number, playerName: string): void { return untranslated('ScriptEngine::createNamedMapReveal') }
  doNamedMapReveal(revealName: string): void { return untranslated('ScriptEngine::doNamedMapReveal') }
  undoNamedMapReveal(revealName: string): void { return untranslated('ScriptEngine::undoNamedMapReveal') }
  removeNamedMapReveal(revealName: string): void { return untranslated('ScriptEngine::removeNamedMapReveal') }
  getObjectCount(playerIndex: number, objectTypeName: string): number { return untranslated('ScriptEngine::getObjectCount') }
  setObjectCount(playerIndex: number, objectTypeName: string, newCount: number): void { return untranslated('ScriptEngine::setObjectCount') }
  createNamedCache(): void { return untranslated('ScriptEngine::createNamedCache') }
  setEnableVTune(value: boolean): void { return untranslated('ScriptEngine::setEnableVTune') }
  getEnableVTune(): boolean { return untranslated('ScriptEngine::getEnableVTune') }
  debugVictory(): void { return untranslated('ScriptEngine::debugVictory') }
  static parseScriptAction(ini: INI | null): void { return untranslated('ScriptEngine::parseScriptAction') }
  static parseScriptCondition(ini: INI | null): void { return untranslated('ScriptEngine::parseScriptCondition') }
  crc(xfer: Xfer | null): void { return untranslated('ScriptEngine::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('ScriptEngine::xfer') }
  loadPostProcess(): void { return untranslated('ScriptEngine::loadPostProcess') }
  addActionTemplateInfo(actionTemplate: Template | null): void { return untranslated('ScriptEngine::addActionTemplateInfo') }
  addConditionTemplateInfo(conditionTemplate: Template | null): void { return untranslated('ScriptEngine::addConditionTemplateInfo') }
  allocateCounter(name: string): number { return untranslated('ScriptEngine::allocateCounter') }
  allocateFlag(name: string): number { return untranslated('ScriptEngine::allocateFlag') }
  executeScripts(pScriptHead: Script | null): void { return untranslated('ScriptEngine::executeScripts') }
  executeScript(pScript: Script | null): void { return untranslated('ScriptEngine::executeScript') }
  findScript(name: string): Script | null { return untranslated('ScriptEngine::findScript') }
  findGroup(name: string): ScriptGroup | null { return untranslated('ScriptEngine::findGroup') }
  setSway(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setSway') }
  setCounter(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setCounter') }
  addCounter(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::addCounter') }
  subCounter(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::subCounter') }
  setFade(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setFade') }
  setFlag(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setFlag') }
  pauseTimer(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::pauseTimer') }
  restartTimer(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::restartTimer') }
  setTimer(pAction: ScriptAction | null, milisecondTimer: boolean, random: boolean): void { return untranslated('ScriptEngine::setTimer') }
  adjustTimer(pAction: ScriptAction | null, milisecondTimer: boolean, add: boolean): void { return untranslated('ScriptEngine::adjustTimer') }
  enableScript(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::enableScript') }
  disableScript(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::disableScript') }
  callSubroutine(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::callSubroutine') }
  checkConditionsForTeamNames(pScript: Script | null): void { return untranslated('ScriptEngine::checkConditionsForTeamNames') }
  evaluateCounter(pCondition: Condition | null): boolean { return untranslated('ScriptEngine::evaluateCounter') }
  evaluateFlag(pCondition: Condition | null): boolean { return untranslated('ScriptEngine::evaluateFlag') }
  evaluateTimer(pCondition: Condition | null): boolean { return untranslated('ScriptEngine::evaluateTimer') }
  evaluateCondition(pCondition: Condition | null): boolean { return untranslated('ScriptEngine::evaluateCondition') }
  executeActions(pActionHead: ScriptAction | null): void { return untranslated('ScriptEngine::executeActions') }
  setPriorityThing(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setPriorityThing') }
  setPriorityKind(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setPriorityKind') }
  setPriorityDefault(pAction: ScriptAction | null): void { return untranslated('ScriptEngine::setPriorityDefault') }
  removeObjectTypes(typesToRemove: ObjectTypes | null): void { return untranslated('ScriptEngine::removeObjectTypes') }
  particleEditorUpdate(): void { return untranslated('ScriptEngine::particleEditorUpdate') }
  updateFades(): void { return untranslated('ScriptEngine::updateFades') }
  findAttackInfo(name: string, addIfNotFound: boolean): AttackPriorityInfo | null { return untranslated('ScriptEngine::findAttackInfo') }
  evaluateAndProgressAllSequentialScripts(): void { return untranslated('ScriptEngine::evaluateAndProgressAllSequentialScripts') }
  cleanupSequentialScript(it: number, cleanDanglers: boolean): number { return untranslated('ScriptEngine::cleanupSequentialScript') }
  hasUnitCompletedSequentialScript(object: Object | null, sequentialScriptName: string): boolean { return untranslated('ScriptEngine::hasUnitCompletedSequentialScript') }
  hasTeamCompletedSequentialScript(team: Team | null, sequentialScriptName: string): boolean { return untranslated('ScriptEngine::hasTeamCompletedSequentialScript') }
}
