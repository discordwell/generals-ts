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

// Translated to TypeScript and changed: ScriptEngine.cpp and ScriptEngine.h.

import { ActionTemplate, Condition, ConditionTemplate, Condition_ConditionType, Coord2D, Coord3D, type FieldParse, G, GameDifficulty, INI, type Int, Object, ObjectID, ObjectTypes, Player, PolygonTrigger, type Ref, ScienceType, Script, ScriptAction, ScriptAction_ScriptActionType, ScriptEngine_TFade, ScriptGroup, ScriptList, Snapshot, SubsystemInterface, Team, Template, ThingTemplate, Xfer, XferMode, ref, refTo, theTypeTable, untranslated } from './all.ts'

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
const NONE_STRING = '<none>'
const FRAMES_TO_SHOW_WIN_LOSE_MESSAGE = 120
const ATTACK_PRIORITY_DEFAULT = 1

export class BreezeInfo {
  m_direction: number = 0
  m_directionVec: Coord2D = new Coord2D()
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
  m_defaultPriority: number = ATTACK_PRIORITY_DEFAULT
  m_priorityMap: Map<ThingTemplate, number> | null = null
  override destroy(): void {
    this.m_priorityMap = null
    super.destroy()
  }
  /** set a priority for a thing template. */
  setPriority(tThing: ThingTemplate | null, priority: number): void {
    if (tThing === null) return
    if (this.m_priorityMap === null) {
      this.m_priorityMap = new Map()
    }
    tThing = tThing.getFinalOverride() as ThingTemplate
    this.m_priorityMap.set(tThing, priority)
  }
  getPriority(tThing: ThingTemplate | null): number {
    let priority = this.m_defaultPriority
    if (tThing === null) return priority
    tThing = tThing.getFinalOverride() as ThingTemplate
    if (this.m_priorityMap && this.m_priorityMap.size !== 0) {
      const it = this.m_priorityMap.get(tThing)
      if (it !== undefined) {
        priority = it
      }
    }
    return priority
  }
  getName(): string { return this.m_name }
  friend_setName(n: string): void { this.m_name = n }
  friend_setDefaultPriority(n: number): void { this.m_defaultPriority = n }
  /** Reset to default state */
  reset(): void {
    // clear name just to be clean
    this.m_name = ''

    // go back to default priority
    this.m_defaultPriority = ATTACK_PRIORITY_DEFAULT

    // delete the priority map if present
    this.m_priorityMap = null
  }
  override crc(xfer: Xfer): void {}
  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // name
    xfer.xferAsciiString(refTo(this, 'm_name'))

    xfer.xferInt(refTo(this, 'm_defaultPriority'))

    const priorityMapCount = ref(this.m_priorityMap ? this.m_priorityMap.size & 0xffff : 0)
    xfer.xferUnsignedShort(priorityMapCount)

    // priority map
    const thingTemplateName = ref('')
    let thingTemplate: ThingTemplate | null
    const priority = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      if (this.m_priorityMap) {
        // The C++ walks the map by the addresses of the templates. Here and in the reference it is by their names: docs/order.md.
        const byName = Array.from(this.m_priorityMap, ([thing, value]) => ({ name: thing.getName(), value }))
        byName.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        for (const it of byName) {
          // write thing template name
          thingTemplateName.value = it.name
          xfer.xferAsciiString(thingTemplateName)

          // write priority
          priority.value = it.value
          xfer.xferInt(priority)
        }
      }
    } else {
      // read all entries
      for (let i = 0; i < priorityMapCount.value; ++i) {
        // read thing template name, and get template
        xfer.xferAsciiString(thingTemplateName)
        thingTemplate = G.TheThingFactory!.findTemplate(thingTemplateName.value)
        if (thingTemplate === null) {
          throw new Error('SC_INVALID_DATA')
        }

        // read priority
        xfer.xferInt(priority)

        // set priority (this will allocate the map on the first call as well)
        this.setPriority(thingTemplate, priority.value)
      }
    }
  }
  override loadPostProcess(): void {}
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

const TheTemplateFieldParseTable: readonly FieldParse<Template>[] = [
  ['InternalName', INI.parseAsciiString, null, 'm_internalName'],
  ['UIName', INI.parseAsciiString, null, 'm_uiName'],
  ['UIName2', INI.parseAsciiString, null, 'm_uiName2'],
  ['HelpText', INI.parseAsciiString, null, 'm_helpText'],
  [null, null, null, 0], // keep this last
]

export class ScriptEngine extends SubsystemInterface implements Snapshot {
  m_sequentialScripts: (SequentialScript | null)[] = []
  m_actionTemplates: (ActionTemplate)[] = Array.from({ length: 344 }, () => new ActionTemplate())
  m_conditionTemplates: (ConditionTemplate)[] = Array.from({ length: 109 }, () => new ConditionTemplate())
  m_counters: (TCounter)[] = Array.from({ length: 256 }, () => new TCounter())
  m_numCounters: number = 0
  m_flags: (TFlag)[] = Array.from({ length: 256 }, () => new TFlag())
  m_numFlags: number = 0
  m_attackPriorityInfo: (AttackPriorityInfo)[] = Array.from({ length: 256 }, () => new AttackPriorityInfo())
  m_numAttackInfo: number = 0
  m_endGameTimer: number = 0
  m_closeWindowTimer: number = 0
  m_callingTeam: Team | null = null
  m_callingObject: Object | null = null
  m_conditionTeam: Team | null = null
  m_conditionObject: Object | null = null
  m_namedObjects: ([string, Object | null])[] = []
  m_firstUpdate: boolean = true
  m_currentPlayer: Player | null = null
  m_skirmishHumanPlayer: Player | null = null
  m_currentTrackName: string = ''
  m_fade: ScriptEngine_TFade = ScriptEngine_TFade.FADE_NONE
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
  m_breezeInfo: BreezeInfo = new BreezeInfo()
  m_gameDifficulty: GameDifficulty = 0 as GameDifficulty
  m_freezeByScript: boolean = false
  m_allObjectTypeLists: (ObjectTypes | null)[] = []
  m_objectsShouldReceiveDifficultyBonus: boolean = true
  m_ChooseVictimAlwaysUsesNormal: boolean = false
  m_shownMPLocalDefeatWindow: boolean = false
  constructor() {
    super()
    ScriptEngineFile.st_CanAppCont = true
    ScriptEngineFile.st_LastCurrentFrame = ScriptEngineFile.st_CurrentFrame = 0
    // By default, difficulty should be normal.
    this.setGlobalDifficulty(GameDifficulty.DIFFICULTY_NORMAL)
  }
  override destroy(): void {
    if (ScriptEngineFile.st_DebugDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'DestroyDebugDialog')
      if (proc) {
        proc()
      }

      FreeLibrary(ScriptEngineFile.st_DebugDLL)
      ScriptEngineFile.st_DebugDLL = null
    }

    if (ScriptEngineFile.st_ParticleDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'DestroyParticleSystemDialog')
      if (proc) {
        proc()
      }

      FreeLibrary(ScriptEngineFile.st_ParticleDLL)
      ScriptEngineFile.st_ParticleDLL = null
    }

    this.reset() // just in case.
    super.destroy()
  }
  override init(): void { return untranslated('ScriptEngine::init') }
  override reset(): void { return untranslated('ScriptEngine::reset') }
  override update(): void { return untranslated('ScriptEngine::update') }
  appendSequentialScript(scriptToSequence: SequentialScript | null): void { return untranslated('ScriptEngine::appendSequentialScript') }
  removeSequentialScript(scriptToRemove: SequentialScript | null): void { return untranslated('ScriptEngine::removeSequentialScript') }
  notifyOfTeamDestruction(teamDestroyed: Team | null): void { return untranslated('ScriptEngine::notifyOfTeamDestruction') }
  notifyOfObjectCreationOrDestruction(): void { return untranslated('ScriptEngine::notifyOfObjectCreationOrDestruction') }
  getFrameObjectCountChanged(): number { return this.m_frameObjectCountChanged }
  setSequentialTimer(obj: Object | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer') }
  setSequentialTimer_Team_Int(team: Team | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer(Team *, Int)') }
  removeAllSequentialScripts(obj: Object | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts') }
  removeAllSequentialScripts_Team(team: Team | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts(Team *)') }
  getStats(curTime: Ref<number> | null, script1Time: Ref<number> | null, script2Time: Ref<number> | null): string { return untranslated('ScriptEngine::getStats') }
  newMap(): void { return untranslated('ScriptEngine::newMap') }
  getActionTemplate(ndx: number): ActionTemplate | null { return untranslated('ScriptEngine::getActionTemplate') }
  getConditionTemplate(ndx: number): ConditionTemplate | null { return untranslated('ScriptEngine::getConditionTemplate') }
  startEndGameTimer(): void { return untranslated('ScriptEngine::startEndGameTimer') }
  isGameEnding(): boolean { return this.m_endGameTimer >= 0 }
  startQuickEndGameTimer(): void { return untranslated('ScriptEngine::startQuickEndGameTimer') }
  startCloseWindowTimer(): void { return untranslated('ScriptEngine::startCloseWindowTimer') }
  runScript(scriptName: string, pThisTeam?: Team | null): void { return untranslated('ScriptEngine::runScript') }
  runObjectScript(scriptName: string, pThisObject?: Object | null): void { return untranslated('ScriptEngine::runObjectScript') }
  getTeamNamed(teamName: string): Team | null { return untranslated('ScriptEngine::getTeamNamed') }
  getSkirmishEnemyPlayer(): Player | null { return untranslated('ScriptEngine::getSkirmishEnemyPlayer') }
  getCurrentPlayer(): Player | null { return untranslated('ScriptEngine::getCurrentPlayer') }
  getPlayerFromAsciiString(skirmishPlayerString: string): Player | null { return untranslated('ScriptEngine::getPlayerFromAsciiString') }
  setObjectsShouldReceiveDifficultyBonus(receive: boolean): void { this.m_objectsShouldReceiveDifficultyBonus = receive }
  getObjectsShouldReceiveDifficultyBonus(): boolean { return this.m_objectsShouldReceiveDifficultyBonus }
  setChooseVictimAlwaysUsesNormal(receive: boolean): void { this.m_ChooseVictimAlwaysUsesNormal = receive }
  getChooseVictimAlwaysUsesNormal(): boolean { return this.m_ChooseVictimAlwaysUsesNormal }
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
  findScriptByName(scriptName: string): Script | null { return this.findScript(scriptName) }
  getBreezeInfo(): BreezeInfo { return this.m_breezeInfo }
  turnBreezeOff(): void { this.m_breezeInfo.m_intensity = 0 }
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
  getFade(): ScriptEngine_TFade { return this.m_fade }
  getFadeValue(): number { return this.m_curFadeValue }
  getCurrentTrackName(): string { return this.m_currentTrackName }
  setCurrentTrackName(a: string): void { this.m_currentTrackName = a }
  getGlobalDifficulty(): GameDifficulty { return this.m_gameDifficulty }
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
  /**
   * Parse script action entry.  The InternalName has to match the action's internal name, and then it
   * overrides the ui name and help text.  If no entry is present in the ini file, the default code
   * initialized value in ScriptEngine::init() is used.
   */
  static parseScriptAction(ini: INI): void {
    const scriptTemplate = new ActionTemplate()
    ini.initFromINI(scriptTemplate, TheTemplateFieldParseTable)
    if (G.TheScriptEngine) {
      G.TheScriptEngine.addActionTemplateInfo(scriptTemplate)
    }
  }
  /**
   * Parse script condition entry.  The InternalName has to match the condition's internal name, and then it
   * overrides the ui name and help text.  If no entry is present in the ini file, the default code
   * initialized value in ScriptEngine::init() is used.
   */
  static parseScriptCondition(ini: INI): void {
    const scriptTemplate = new ActionTemplate()
    ini.initFromINI(scriptTemplate, TheTemplateFieldParseTable)
    if (G.TheScriptEngine) {
      G.TheScriptEngine.addConditionTemplateInfo(scriptTemplate)
    }
  }
  crc(xfer: Xfer | null): void { return untranslated('ScriptEngine::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('ScriptEngine::xfer') }
  loadPostProcess(): void { return untranslated('ScriptEngine::loadPostProcess') }
  addActionTemplateInfo(actionTemplate: Template): void {
    for (let i = 0; i < ScriptAction_ScriptActionType.NUM_ITEMS; i++) {
      if (this.m_actionTemplates[i].m_internalName === actionTemplate.m_internalName) {
        this.m_actionTemplates[i].m_uiName = actionTemplate.m_uiName
        this.m_actionTemplates[i].m_uiName2 = actionTemplate.m_uiName2
        this.m_actionTemplates[i].m_helpText = actionTemplate.m_helpText
        return
      }
    }
  }
  addConditionTemplateInfo(actionTemplate: Template): void {
    for (let i = 0; i < Condition_ConditionType.NUM_ITEMS; i++) {
      if (this.m_conditionTemplates[i].m_internalName === actionTemplate.m_internalName) {
        this.m_conditionTemplates[i].m_uiName = actionTemplate.m_uiName
        this.m_conditionTemplates[i].m_uiName2 = actionTemplate.m_uiName2
        this.m_conditionTemplates[i].m_helpText = actionTemplate.m_helpText
        return
      }
    }
  }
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

theTypeTable.ScriptAction = ScriptEngine.parseScriptAction
theTypeTable.ScriptCondition = ScriptEngine.parseScriptCondition
