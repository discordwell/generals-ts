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

import { ActionTemplate, AudioEventRTS, Condition, ConditionTemplate, Condition_ConditionType, ConvertDurationFromMsecsToFrames, Coord2D, Coord3D, Cos, ENEMY_INNER_PERIMETER, ENEMY_OUTER_PERIMETER, type FieldParse, G, GameDifficulty, GameLogicRandomValue, GameMessage_Type, INI, INNER_PERIMETER, type Int, KindOfType, LOCAL_PLAYER, LOGICFRAMES_PER_SECOND, MAX_PLAYER_COUNT, MSEC_PER_LOGICFRAME_REAL, MY_INNER_PERIMETER, MY_OUTER_PERIMETER, NAMEKEY, OUTER_PERIMETER, Object, ObjectID, ObjectTypes, PI, Parameter_EQUAL, Parameter_GREATER, Parameter_GREATER_EQUAL, Parameter_LESS_EQUAL, Parameter_LESS_THAN, Parameter_NOT_EQUAL, Parameter_ParameterType, Player, PlayerType, PolygonTrigger, REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_UNSIGNEDINT, type Ref, ScienceType, Script, ScriptAction, ScriptAction_ScriptActionType, ScriptEngine_MAX_ATTACK_PRIORITIES, ScriptEngine_MAX_COUNTERS, ScriptEngine_MAX_FLAGS, ScriptEngine_TFade, ScriptGroup, ScriptList, Sin, Snapshot, SubsystemInterface, TEAM_THE_PLAYER, THE_PLAYER, THIS_OBJECT, THIS_PLAYER, THIS_PLAYER_ENEMY, THIS_TEAM, Team, TeamPrototype, Template, ThingTemplate, Xfer, XferMode, blank, ref, refTo, theTypeTable, untranslated } from './all.ts'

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

const fround = Math.fround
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

const TheTemplateFieldParseTable: readonly FieldParse<Template>[] = [
  ['InternalName', INI.parseAsciiString, null, 'm_internalName'],
  ['UIName', INI.parseAsciiString, null, 'm_uiName'],
  ['UIName2', INI.parseAsciiString, null, 'm_uiName2'],
  ['HelpText', INI.parseAsciiString, null, 'm_helpText'],
  [null, null, null, 0], // keep this last
]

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

/** The function's static variable. */
export const ScriptEngine_getTeamNamed = { warnCount: 0 }

/** What isSpecialPowerTriggered, isSpecialPowerMidway, isSpecialPowerComplete and isUpgradeComplete do, each with its own list. */
function isInList(specialList: [string, ObjectID][], name: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
  for (let findIt = 0; findIt !== specialList.length; ++findIt) {
    const pair = specialList[findIt]!
    if (pair[0] === name && (sourceObj === ObjectID.INVALID_ID || sourceObj === pair[1])) {
      if (removeFromList) {
        specialList.splice(findIt, 1)
      }
      return true
    }
  }

  return false
}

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
  override reset(): void {
    // setting FPS limit in case a script had changed it
    if (G.TheGameEngine && G.TheWritableGlobalData) {
      G.TheGameEngine.setFramesPerSecondLimit(G.TheWritableGlobalData.m_framesPerSecondLimit)
    }

    if (G.TheScriptActions) {
      G.TheScriptActions.reset()
    }
    if (G.TheScriptConditions) {
      G.TheScriptConditions.reset()
    }
    this.m_numCounters = 1
    this.m_numAttackInfo = 1
    this.m_numFlags = 1
    this.m_endGameTimer = -1
    this.m_closeWindowTimer = -1

    this.m_callingTeam = null
    this.m_callingObject = null
    this.m_conditionTeam = null
    this.m_conditionObject = null
    this.m_currentPlayer = null
    this.m_skirmishHumanPlayer = null
    this.m_frameObjectCountChanged = 0

    this.m_shownMPLocalDefeatWindow = false

    for (const counter of this.m_counters) {
      counter.value = 0
      counter.isCountdownTimer = false
      counter.name = ''
    }
    for (const flag of this.m_flags) {
      flag.value = false
      flag.name = ''
    }

    this.m_breezeInfo.m_direction = fround(PI / 3)
    this.m_breezeInfo.m_directionVec.x = Sin(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_directionVec.y = Cos(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_intensity = fround(fround(fround(0.07) * PI) / 4)
    this.m_breezeInfo.m_lean = fround(fround(fround(0.07) * PI) / 4)
    this.m_breezeInfo.m_breezePeriod = LOGICFRAMES_PER_SECOND * 5
    this.m_breezeInfo.m_randomness = fround(0.2)
    this.m_breezeInfo.m_breezeVersion = 0

    this.m_freezeByScript = false
    this.m_objectsShouldReceiveDifficultyBonus = true
    this.m_ChooseVictimAlwaysUsesNormal = false

    _updateCurrentParticleCap()

    // As in the reference: Electronic Arts' loop never ends when an entry is NULL.
    for (let seqScript of this.m_sequentialScripts) {
      while (seqScript) {
        const scriptToDelete: SequentialScript = seqScript
        seqScript = seqScript.m_nextScriptInSequence
        scriptToDelete.destroy()
      }
    }
    this.m_sequentialScripts.length = 0

    // clear out all the lists of object types that were in the old map.
    while (this.m_allObjectTypeLists.length !== 0) {
      const it = this.m_allObjectTypeLists[0]!
      if (it) {
        this.removeObjectTypes(it)
      } else {
        this.m_allObjectTypeLists.shift()
      }
    }

    // reset all the reveals that have taken place.
    this.m_namedReveals.length = 0

    // Clear the named objects list.
    this.m_namedObjects.length = 0

    this.m_completedVideo.length = 0
    this.m_testingSpeech.length = 0
    this.m_testingAudio.length = 0
    this.m_uiInteractions.length = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_triggeredSpecialPowers[i]!.length = 0
      this.m_midwaySpecialPowers[i]!.length = 0
      this.m_finishedSpecialPowers[i]!.length = 0
      this.m_acquiredSciences[i]!.length = 0
      this.m_completedUpgrades[i]!.length = 0
    }

    ScriptList.reset() // Deletes scripts loaded when the map was loaded.

    // reset the attack priority data
    for (let i = 0; i < ScriptEngine_MAX_ATTACK_PRIORITIES; ++i) this.m_attackPriorityInfo[i]!.reset()

    // clear out all of our object counts.
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) this.m_objectCounts[i]!.clear()

    // clear topple directions
    this.m_toppleDirections.length = 0
  }
  override update(): void {
    if (this.m_firstUpdate) {
      this.createNamedCache()
      this.particleEditorUpdate()
      this.m_firstUpdate = false
    } else {
      this.particleEditorUpdate()
    }

    if (this.m_closeWindowTimer > 0) {
      this.m_closeWindowTimer--
      if (this.m_closeWindowTimer < 1) {
        G.TheScriptActions!.closeWindows(false) // Close victory or defeat windows.
      }
    }
    if (this.m_endGameTimer > 0) {
      this.m_endGameTimer--
      if (this.m_endGameTimer < 1) {
        // clear out all the game data
        G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
      }
    }
    _updateFrameNumber()
    if (this.isTimeFrozenDebug()) {
      ScriptEngineFile.st_LastCurrentFrame = ScriptEngineFile.st_CurrentFrame - 1 // Force us to get clean result from CanAppContinue
      return
    }

    if (this.m_fade !== ScriptEngine_TFade.FADE_NONE) {
      this.updateFades()
    }

    if (this.m_endGameTimer >= 0) {
      return // we are just timing down
    }

    if (G.TheScriptActions) {
      G.TheScriptActions.update()
    }
    if (G.TheScriptConditions) {
      G.TheScriptConditions.update()
    }
    // Update any countdown timers.
    // Note - counters start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numCounters; i++) {
      if (this.m_counters[i]!.isCountdownTimer) {
        // If counter has any time left, decrement.  Counters go to -1 and stop.
        if (this.m_counters[i]!.value >= 0) {
          this.m_counters[i]!.value--
        }
      }
    }

    // Evaluate the scripts.
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      this.m_currentPlayer = G.ThePlayerList!.getNthPlayer(i)
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (!pSL) continue // m_currentPlayer keeps this player, as in the C++
      this.executeScripts(pSL.getScript())
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        if (!pGroup.isActive()) {
          continue // Don't execute inactive groups.
        }
        if (pGroup.isSubroutine()) {
          continue // Don't execute subroutine groups.
        }
        this.executeScripts(pGroup.getScript())
      }
      this.m_currentPlayer = null
    }

    // Reset the entered/exited flag in teams, so the next update sets them
    // correctly.  Also, execute any team created scripts.
    G.ThePlayerList!.updateTeamStates()

    // Clear the UI Interaction flags.
    this.m_uiInteractions.length = 0

    // update all sequential stuff.
    this.evaluateAndProgressAllSequentialScripts()

    // Script debugger stuff
    ScriptEngineFile.st_CurrentFrame++
    if (ScriptEngineFile.st_DebugDLL) {
      for (let j = 1; j < this.m_numCounters; ++j) {
        _adjustVariable(this.m_counters[j]!.name, this.m_counters[j]!.value)
      }

      for (let k = 1; k < this.m_numFlags; ++k) {
        _adjustVariable(this.m_flags[k]!.name, this.m_flags[k]!.value ? 1 : 0)
      }
    }
  }
  appendSequentialScript(scriptToSequence: SequentialScript): void {
    const newSequentialScript = new SequentialScript()
    newSequentialScript.m_teamToExecOn = scriptToSequence.m_teamToExecOn
    newSequentialScript.m_objectID = scriptToSequence.m_objectID
    newSequentialScript.m_scriptToExecuteSequentially = scriptToSequence.m_scriptToExecuteSequentially
    newSequentialScript.m_timesToLoop = scriptToSequence.m_timesToLoop
    newSequentialScript.m_framesToWait = scriptToSequence.m_framesToWait
    newSequentialScript.m_dontAdvanceInstruction = scriptToSequence.m_dontAdvanceInstruction

    // Must set this to NULL, as we don't want an infinite loop.
    newSequentialScript.m_nextScriptInSequence = null

    // reset the instruction pointer
    newSequentialScript.m_currentInstruction = -1

    let found = false
    for (let seqScript of this.m_sequentialScripts) {
      if (!seqScript) {
        continue
      }

      if (
        (scriptToSequence.m_objectID && scriptToSequence.m_objectID === seqScript.m_objectID) ||
        (scriptToSequence.m_teamToExecOn && scriptToSequence.m_teamToExecOn === seqScript.m_teamToExecOn)
      ) {
        found = true
        while (seqScript.m_nextScriptInSequence) {
          seqScript = seqScript.m_nextScriptInSequence
        }

        seqScript.m_nextScriptInSequence = newSequentialScript
        break
      }
    }

    if (!found) {
      this.m_sequentialScripts.push(newSequentialScript)
    }
  }
  removeSequentialScript(scriptToRemove: SequentialScript | null): void { return untranslated('ScriptEngine::removeSequentialScript') }
  notifyOfTeamDestruction(teamDestroyed: Team | null): void { return untranslated('ScriptEngine::notifyOfTeamDestruction') }
  notifyOfObjectCreationOrDestruction(): void { return untranslated('ScriptEngine::notifyOfObjectCreationOrDestruction') }
  getFrameObjectCountChanged(): number { return this.m_frameObjectCountChanged }
  setSequentialTimer(obj: Object | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer') }
  setSequentialTimer_Team_Int(team: Team | null, frameCount: number): void { return untranslated('ScriptEngine::setSequentialTimer(Team *, Int)') }
  removeAllSequentialScripts(obj: Object | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts') }
  removeAllSequentialScripts_Team(team: Team | null): void { return untranslated('ScriptEngine::removeAllSequentialScripts(Team *)') }
  getStats(curTime: Ref<number> | null, script1Time: Ref<number> | null, script2Time: Ref<number> | null): string {
    curTime!.value = 0
    script1Time!.value = 0
    script2Time!.value = 0
    return 'Script Engine Profiling disabled.'
  }
  newMap(): void {
    this.m_numCounters = 1
    for (const counter of this.m_counters) {
      counter.value = 0
      counter.isCountdownTimer = false
      counter.name = ''
    }
    this.m_numFlags = 1
    for (const flag of this.m_flags) {
      flag.value = false
      flag.name = ''
    }
    this.m_endGameTimer = -1
    this.m_closeWindowTimer = -1

    this.m_completedVideo.length = 0
    this.m_testingSpeech.length = 0
    this.m_testingAudio.length = 0
    this.m_uiInteractions.length = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_triggeredSpecialPowers[i]!.length = 0
      this.m_midwaySpecialPowers[i]!.length = 0
      this.m_finishedSpecialPowers[i]!.length = 0
      this.m_acquiredSciences[i]!.length = 0
      this.m_completedUpgrades[i]!.length = 0
    }

    /* Run through scripts & set condition team names. */
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (!pSL) continue
      for (let pScr = pSL.getScript(); pScr; pScr = pScr.getNext()) {
        this.checkConditionsForTeamNames(pScr)
      }
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        for (let pScr = pGroup.getScript(); pScr; pScr = pScr.getNext()) {
          this.checkConditionsForTeamNames(pScr)
        }
      }
    }
    this.m_firstUpdate = true

    this.m_fade = ScriptEngine_TFade.FADE_MULTIPLY // default to a fade in from black.
    this.m_curFadeFrame = 0
    this.m_minFade = 1
    this.m_maxFade = 0
    this.m_fadeFramesIncrease = 0
    this.m_fadeFramesHold = 0
    this.m_fadeFramesDecrease = FRAMES_TO_FADE_IN_AT_START
    this.m_curFadeValue = 0
  }
  /** Gets the ui and parameter template for a script action */
  getActionTemplate(ndx: number): ActionTemplate {
    if (ndx < 0 || ndx >= ScriptAction_ScriptActionType.NUM_ITEMS) ndx = 0
    return this.m_actionTemplates[ndx]!
  }
  /** Gets the ui and parameter template for a script condition */
  getConditionTemplate(ndx: number): ConditionTemplate {
    if (ndx < 0 || ndx >= Condition_ConditionType.NUM_ITEMS) ndx = 0
    return this.m_conditionTemplates[ndx]!
  }
  startEndGameTimer(): void {
    this.m_endGameTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
  }
  isGameEnding(): boolean { return this.m_endGameTimer >= 0 }
  startQuickEndGameTimer(): void {
    this.m_endGameTimer = 1
  }
  startCloseWindowTimer(): void {
    this.m_closeWindowTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
  }
  /** runScript - Executes a subroutine script, or script group - tests conditions, and executes actions or false actions. */
  runScript(scriptName: string, pThisTeam: Team | null = null): void {
    if (scriptName === '') {
      return // no script, just return.
    }
    if (scriptName === NONE_STRING) {
      return // no script
    }

    const savPlayer = this.m_currentPlayer
    const latch = this.m_callingTeam
    this.m_callingTeam = pThisTeam

    this.m_conditionTeam = null
    this.m_currentPlayer = null
    if (this.m_callingTeam) {
      this.m_currentPlayer = this.m_callingTeam.getControllingPlayer()
    }
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    }
    // The C++ assigns m_conditionTeam to itself here: the caller's is lost.
    this.m_currentPlayer = savPlayer
    this.m_callingTeam = latch
  }
  /** runScript - Executes a subroutine script, or script group - tests conditions, and executes actions or false actions. */
  runObjectScript(scriptName: string, pThisObject: Object | null = null): void {
    if (scriptName === '') {
      return // no script, just return.
    }
    if (scriptName === NONE_STRING) {
      return // no script
    }
    const pSavCallingObject = this.m_callingObject
    this.m_callingObject = pThisObject
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    }
    this.m_callingObject = pSavCallingObject
  }
  getTeamNamed(teamName: string): Team | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (teamName === TEAM_THE_PLAYER && is_GeneralsChallengeContext) {
      // Designers have built their Generals' Challenge maps, referencing "teamThePlayer" meaning the local player's default (parent) team.
      // However, they've also built many of their single player maps with this string, where "teamThePlayer" is not intended as an alias.
      return G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam()
    }
    if (teamName === THIS_TEAM) {
      if (this.m_callingTeam) return this.m_callingTeam
      return this.m_conditionTeam
    }
    if (this.m_callingTeam && this.m_callingTeam.getName() === teamName) {
      return this.m_callingTeam
    }
    if (this.m_conditionTeam && this.m_conditionTeam.getName() === teamName) {
      return this.m_conditionTeam
    }
    const theTeamProto = G.TheTeamFactory!.findTeamPrototype(teamName)
    if (theTeamProto === null) return null
    if (theTeamProto.getIsSingleton()) {
      const theTeam = theTeamProto.getFirstItemIn_TeamInstanceList()
      if (theTeam && theTeam.isActive()) {
        return theTeam
      }
      return null // team wasn't active.
    }

    if (theTeamProto.countTeamInstances() > 1) {
      if (ScriptEngine_getTeamNamed.warnCount < 10) {
        ScriptEngine_getTeamNamed.warnCount++
        this.AppendDebugMessage('***Referencing multiple team by unspecific instance:***', false)
        this.AppendDebugMessage(teamName, false)
      }
    }
    return theTeamProto.getFirstItemIn_TeamInstanceList()
  }
  getSkirmishEnemyPlayer(): Player | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (this.m_currentPlayer) {
      let enemy = this.m_currentPlayer.getCurrentEnemy()
      if (enemy === null) {
        // get the human player.
        for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
          enemy = G.ThePlayerList!.getNthPlayer(i)!
          if (enemy.getPlayerType() === PlayerType.PLAYER_HUMAN) {
            if (is_GeneralsChallengeContext && enemy.getPlayerNameKey() === NAMEKEY(THE_PLAYER)) {
              continue // In generals challenge, ThePlayer is a dummy player. jba. [8/15/2003]
            }

            return enemy
          }
          enemy = null
        }
      }
      return enemy
    }
    return null
  }
  getCurrentPlayer(): Player | null {
    if (this.m_currentPlayer === null) this.AppendDebugMessage('***Unexpected NULL player:***', false)
    return this.m_currentPlayer
  }
  getPlayerFromAsciiString(playerString: string): Player | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (playerString === LOCAL_PLAYER || (playerString === THE_PLAYER && is_GeneralsChallengeContext)) {
      // Designers have built their Generals' Challenge maps, referencing "ThePlayer" meaning the local player.
      // However, they've also built many of their single player maps with this string, where "ThePlayer" is not intended as an alias.
      return G.ThePlayerList!.getLocalPlayer()
    }
    if (playerString === THIS_PLAYER) return this.getCurrentPlayer()
    else if (playerString === THIS_PLAYER_ENEMY) {
      return this.getSkirmishEnemyPlayer()
    } else {
      const key = NAMEKEY(playerString)
      const pPlayer = G.ThePlayerList!.findPlayerWithNameKey(key)
      if (pPlayer !== null) {
        return pPlayer
      }
    }

    this.AppendDebugMessage('***Invalid Player name:***', false)

    return null
  }
  setObjectsShouldReceiveDifficultyBonus(receive: boolean): void { this.m_objectsShouldReceiveDifficultyBonus = receive }
  getObjectsShouldReceiveDifficultyBonus(): boolean { return this.m_objectsShouldReceiveDifficultyBonus }
  setChooseVictimAlwaysUsesNormal(receive: boolean): void { this.m_ChooseVictimAlwaysUsesNormal = receive }
  getChooseVictimAlwaysUsesNormal(): boolean { return this.m_ChooseVictimAlwaysUsesNormal }
  hasShownMPLocalDefeatWindow(): boolean { return untranslated('ScriptEngine::hasShownMPLocalDefeatWindow') }
  markMPLocalDefeatWindowShown(): void { return untranslated('ScriptEngine::markMPLocalDefeatWindowShown') }
  getObjectTypes(objectTypeList: string): ObjectTypes | null {
    for (const it of this.m_allObjectTypeLists) {
      if (it === null) {
        continue
      }

      if (it.getListName() === objectTypeList) {
        return it
      }
    }

    return null
  }
  /**
   * If addObject is false, remove the object. If it is true, add the object.
   * If the object removed is the last object, then the list is removed as well.
   */
  doObjectTypeListMaintenance(objectTypeList: string, objectType: string, addObject: boolean): void {
    let currentObjectTypeVec = this.getObjectTypes(objectTypeList)

    if (!currentObjectTypeVec) {
      const newVec = new ObjectTypes(objectTypeList)
      this.m_allObjectTypeLists.push(newVec)
      currentObjectTypeVec = newVec
    }

    if (addObject) {
      currentObjectTypeVec.addObjectType(objectType)
    } else {
      currentObjectTypeVec.removeObjectType(objectType)
    }

    // Remove it. Its dead Jim.
    if (currentObjectTypeVec.getListSize() === 0) {
      this.removeObjectTypes(currentObjectTypeVec)
    }
  }
  /**
   * Given a name, return the associated trigger area, or NULL if one doesn't exist.
   * Handles skirmish name qualification.
   */
  getQualifiedTriggerAreaByName(name: string): PolygonTrigger | null {
    if (name === MY_INNER_PERIMETER || name === MY_OUTER_PERIMETER) {
      if (this.m_currentPlayer) {
        const ndx = this.m_currentPlayer.getMpStartIndex() + 1
        if (name === MY_INNER_PERIMETER) {
          name = `${INNER_PERIMETER}${ndx}`
        } else {
          name = `${OUTER_PERIMETER}${ndx}`
        }
      } else {
        return null
      }
    } else if (name === ENEMY_INNER_PERIMETER || name === ENEMY_OUTER_PERIMETER) {
      let mpNdx = -1
      if (this.m_currentPlayer) {
        const enemy = this.getCurrentPlayer()!.getCurrentEnemy()
        if (enemy) {
          mpNdx = enemy.getMpStartIndex() + 1
        }
      }
      if (name === ENEMY_INNER_PERIMETER) {
        name = `${INNER_PERIMETER}${mpNdx}`
      } else {
        name = `${OUTER_PERIMETER}${mpNdx}`
      }
    }
    const trig = G.TheTerrainLogic!.getTriggerAreaByName(name)
    if (trig === null) {
      this.AppendDebugMessage(`!!!WARNING!!! Trigger area '${name}' not found.`, true)
    }

    return trig
  }
  /** Evaluates a list of conditions */
  evaluateConditions(pScript: Script | null, thisTeam: Team | null = null, player: Player | null = null): boolean {
    const latch = this.m_callingTeam
    this.m_callingTeam = thisTeam
    if (thisTeam) player = thisTeam.getControllingPlayer()
    if (player === null) player = this.m_currentPlayer
    const latch2 = this.m_currentPlayer
    this.m_currentPlayer = player
    let testValue = false

    for (let pCurCondition = pScript!.getOrCondition(); pCurCondition; pCurCondition = pCurCondition.getNextOrCondition()) {
      let pCondition = pCurCondition.getFirstAndCondition()
      if (!pCondition) continue // No conditions, so go to the next or.
      let andTerm = true
      while (pCondition && andTerm) {
        if (!this.evaluateCondition(pCondition)) {
          andTerm = false
          break // Short circuit the and evauation - after the first false, we can quit.
        }
        pCondition = pCondition.getNext()
      }
      if (andTerm) {
        // The outer list is OR'ed - so any true inner means we are true.
        testValue = true
        break
      }
    }

    this.m_currentPlayer = latch2
    this.m_callingTeam = latch
    return testValue // If none of the or's fired, then it is false.
  }
  /** Execute an action specified by pActionHead */
  friend_executeAction(pActionHead: ScriptAction | null, pThisTeam: Team | null = null): void {
    const pSavCallingTeam = this.m_callingTeam
    const pSavPlayer = this.m_currentPlayer
    this.m_callingTeam = pThisTeam
    this.m_currentPlayer = null
    if (pThisTeam) {
      this.m_currentPlayer = pThisTeam.getControllingPlayer()
    }
    this.executeActions(pActionHead)
    this.m_callingTeam = pSavCallingTeam
    this.m_currentPlayer = pSavPlayer
  }
  getUnitNamed(unitName: string): Object | null {
    if (unitName === THIS_OBJECT) {
      if (this.m_callingObject) {
        return this.m_callingObject
      }
      return this.m_conditionObject
    }

    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        return it[1]
      }
    }
    return null
  }
  didUnitExist(unitName: string): boolean {
    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        return it[1] === null
      }
    }
    return false
  }
  /** adds an object to the cache, allowing it to be looked up by name */
  addObjectToCache(pNewObject: Object | null): void {
    if (!pNewObject) {
      return
    }

    const objName = pNewObject.getName()

    if (objName === '') {
      return
    }

    for (const it of this.m_namedObjects) {
      if (it[0] === objName) {
        if (it[1] === null) {
          const newNameForDead = `Reassigning dead object's name '${objName}' to object (${pNewObject.getID()}) of type '${pNewObject.getTemplate()!.getName()}'\n`
          this.AppendDebugMessage(newNameForDead, false)
          it[1] = pNewObject
          return
        } else {
          return
        }
      }

      if (pNewObject === it[1]) {
        it[0] = objName
        return
      }
    }

    this.m_namedObjects.push([objName, pNewObject])
  }
  /** removes a dead object from the cache, to prevent "Bad Stuff"(r) */
  removeObjectFromCache(pDeadObject: Object | null): void {
    for (const it of this.m_namedObjects) {
      if (pDeadObject === it[1]) {
        it[1] = null // Don't remove it, cause we want to check whether we ever knew a name later
        break
      }
    }
  }
  /**
   * Kris:
   * Looks for existing cached object with same name and replaces that object point with the supplied one.
   * This is an important feature for units that change into something else. Good examples include terrorists
   * entering a vehicle to convert it to a carbomb, pilots adding veterancy to vehicles, hijackers stealing
   * vehicles, and infantry taking over disabled vehicles.
   */
  transferObjectName(unitName: string, pNewObject: Object | null): void {
    // Sanity checks
    if (!pNewObject || !unitName.length) {
      return
    }

    // John Ahlquist: When transferring an object name, make sure the new object isn't already in
    // the vector. If so, remove it, or it'll end up there twice and cause a crash.
    if (pNewObject.getName() !== '') {
      this.removeObjectFromCache(pNewObject)
    }

    pNewObject.setName(unitName) // make sure it's named the name.

    // Loop through the cached list and find the string entry. If found, change the object
    // so it's pointing to the new one.
    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        const pOldObj = it[1]
        if (pOldObj) {
          // if you are transferring your name, you should also transfer any custom indicator color you have.
          if (pOldObj.hasCustomIndicatorColor()) pNewObject.setCustomIndicatorColor(pOldObj.getIndicatorColor())
          else pNewObject.removeCustomIndicatorColor()
        }

        it[1] = pNewObject

        return
      }
    }
  }
  notifyOfObjectDestruction(pDeadObject: Object | null): void {
    if (pDeadObject!.getName() !== '') {
      this.removeObjectFromCache(pDeadObject)
    }

    if (this.m_conditionObject === pDeadObject) {
      this.m_conditionObject = null
    }

    if (this.m_callingObject === pDeadObject) {
      this.m_callingObject = null
    }
  }
  /** Notify the script engine that a video has completed */
  notifyOfCompletedVideo(completedVideo: string): void {
    this.m_completedVideo.push(completedVideo)
  }
  /** Notify the script engine that a special power fired */
  notifyOfTriggeredSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_triggeredSpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that a special power fired */
  notifyOfMidwaySpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_midwaySpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that a special power fired */
  notifyOfCompletedSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_finishedSpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that an upgrade finished */
  notifyOfCompletedUpgrade(playerIndex: number, upgrade: string, sourceObj: ObjectID): void {
    this.m_completedUpgrades[playerIndex]!.push([upgrade, sourceObj])
  }
  /** Notify the script engine that a general was chosen fired */
  notifyOfAcquiredScience(playerIndex: number, science: ScienceType): void {
    this.m_acquiredSciences[playerIndex]!.push(science)
  }
  /** Notify that a UI button was pressed and some flag should go true, for one frame only. */
  signalUIInteract(hookName: string): void {
    this.m_uiInteractions.unshift(hookName)
  }
  /** Determine whether a video has completed */
  isVideoComplete(completedVideo: string, removeFromList: boolean): boolean {
    const findIt = this.m_completedVideo.indexOf(completedVideo)
    if (findIt !== -1) {
      if (removeFromList) {
        this.m_completedVideo.splice(findIt, 1)
      }
      return true
    }
    return false
  }
  /** Determine whether a speech has completed */
  isSpeechComplete(testSpeech: string, removeFromList: boolean): boolean {
    let findIt = 0
    for (; findIt !== this.m_testingSpeech.length; ++findIt) {
      if (this.m_testingSpeech[findIt]![0] === testSpeech) {
        break
      }
    }

    if (findIt === this.m_testingSpeech.length) {
      const event = new AudioEventRTS(testSpeech)
      const audioLength = G.TheAudio!.getAudioLengthMS(event)
      const frameCount = REAL_TO_UNSIGNEDINT(fround(audioLength / MSEC_PER_LOGICFRAME_REAL))

      this.m_testingSpeech.unshift([testSpeech, (frameCount + G.TheGameLogic!.getFrame()) >>> 0])
      findIt = 0
    }

    if (G.TheGameLogic!.getFrame() >= this.m_testingSpeech[findIt]![1]) {
      // This audio is completed
      if (removeFromList) {
        this.m_testingSpeech.splice(findIt, 1)
      }
      return true
    }

    return false
  }
  /** Determine whether a sound has completed */
  isAudioComplete(testAudio: string, removeFromList: boolean): boolean {
    let findIt = 0
    for (; findIt !== this.m_testingAudio.length; ++findIt) {
      if (this.m_testingAudio[findIt]![0] === testAudio) {
        break
      }
    }

    if (findIt === this.m_testingAudio.length) {
      const event = new AudioEventRTS(testAudio)
      const audioLength = G.TheAudio!.getAudioLengthMS(event)
      const frameCount = REAL_TO_UNSIGNEDINT(fround(audioLength / MSEC_PER_LOGICFRAME_REAL))

      this.m_testingAudio.unshift([testAudio, (frameCount + G.TheGameLogic!.getFrame()) >>> 0])
      findIt = 0
    }

    if (G.TheGameLogic!.getFrame() >= this.m_testingAudio[findIt]![1]) {
      // This audio is completed
      if (removeFromList) {
        this.m_testingAudio.splice(findIt, 1)
      }
      return true
    }

    return false
  }
  /** Determine whether a special power has been started */
  isSpecialPowerTriggered(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_triggeredSpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether a special power has reached a midpoint (not required for all special powers!) */
  isSpecialPowerMidway(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_midwaySpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether a special power has been finished */
  isSpecialPowerComplete(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_finishedSpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether an upgrade has been completed */
  isUpgradeComplete(playerIndex: number, upgrade: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_completedUpgrades[playerIndex]!, upgrade, removeFromList, sourceObj)
  }
  /** Determine whether a science has been chosen */
  isScienceAcquired(playerIndex: number, science: ScienceType, removeFromList: boolean): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    const specialList = this.m_acquiredSciences[playerIndex]!
    const it = specialList.indexOf(science)
    if (it !== -1) {
      if (removeFromList) {
        specialList.splice(it, 1)
      }
      return true
    }

    return false
  }
  /** if the object has a specified topple direction, change it to direction. Otherwise add it to the list. */
  setToppleDirection(objectName: string, direction: Coord3D | null): void {
    if (objectName === '') {
      return
    }

    const it = this.m_toppleDirections.findIndex(pair => pair[0] === objectName)
    if (it !== -1) {
      if (direction) {
        this.m_toppleDirections[it]![1].set(direction)
      } else {
        this.m_toppleDirections.splice(it, 1)
      }
      return
    }

    this.m_toppleDirections.unshift([objectName, direction!.clone()])
  }
  /** if the object is named and has a specified topple direction, topple adjust direction to reflect it. */
  adjustToppleDirection(object: Object | null, direction: Coord2D | null): void {
    if (!(object && direction)) {
      return
    }

    const dir = new Coord3D()
    dir.x = direction.x
    dir.y = direction.y
    this.adjustToppleDirection_Object_Coord3D(object, dir)
    direction.x = dir.x
    direction.y = dir.y
  }
  /** if the object is named and has a specified topple direction, topple adjust direction to reflect it. */
  adjustToppleDirection_Object_Coord3D(object: Object | null, direction: Coord3D | null): void {
    const objName = object!.getName()
    if (objName === '' || !direction) {
      return
    }

    // this one *MAY* have a specified topple direction
    for (const it of this.m_toppleDirections) {
      if (it[0] === objName) {
        direction.set(it[1])
        direction.normalize()
        return
      }
    }
  }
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
  clearTeamFlags(): void {
    this.clearFlag('USA Team is Building')
    this.clearFlag('USA Air Team Is Building')
    this.clearFlag('USA Inf Team Is Building')
    this.clearFlag('China Team is Building')
    this.clearFlag('China Air Team Is Building')
    this.clearFlag('China Inf Team Is Building')
    this.clearFlag('GLA Team is Building')
    this.clearFlag('GLA Inf Team is Building')
  }
  clearFlag(name: string): void {
    for (let j = 0; j < MAX_PLAYER_COUNT; j++) {
      const modName = `${name}${j}`
      // Note - flags start at 1.  0 means not assigned.
      for (let i = 1; i < this.m_numFlags; i++) {
        if (modName === this.m_flags[i]!.name) {
          this.m_flags[i]!.value = false
        }
      }
    }
  }
  getFade(): ScriptEngine_TFade { return this.m_fade }
  getFadeValue(): number { return this.m_curFadeValue }
  getCurrentTrackName(): string { return this.m_currentTrackName }
  setCurrentTrackName(a: string): void { this.m_currentTrackName = a }
  getGlobalDifficulty(): GameDifficulty { return this.m_gameDifficulty }
  setGlobalDifficulty(difficulty: GameDifficulty): void { return untranslated('ScriptEngine::setGlobalDifficulty') }
  /** Returns the default attack priority info.  Never returns null. */
  getDefaultAttackInfo(): AttackPriorityInfo {
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    return this.m_attackPriorityInfo[0]!
  }
  /** Returns the named attack info, if non-existent returns default attack priority info. Never returns null. */
  getAttackInfo(name: string): AttackPriorityInfo {
    for (let i = 1; i < this.m_numAttackInfo; i++) {
      if (this.m_attackPriorityInfo[i]!.getName() === name) {
        return this.m_attackPriorityInfo[i]!
      }
    }
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    return this.m_attackPriorityInfo[0]!
  }
  /** Gets a counter */
  getCounter(counterName: string): TCounter | null {
    for (let i = 1; i < this.m_numCounters; i++) {
      if (counterName === this.m_counters[i]!.name) {
        return this.m_counters[i]!
      }
    }
    return null
  }
  createNamedMapReveal(revealName: string, waypointName: string, radiusToReveal: number, playerName: string): void {
    // Will fail if there's already one in existence of the same name.
    for (const it of this.m_namedReveals) {
      if (it.m_revealName === revealName) {
        return
      }
    }

    const reveal = new NamedReveal()
    reveal.m_playerName = playerName
    reveal.m_radiusToReveal = radiusToReveal
    reveal.m_revealName = revealName
    reveal.m_waypointName = waypointName

    this.m_namedReveals.push(reveal)
  }
  doNamedMapReveal(revealName: string): void {
    const reveal = this.m_namedReveals.find(it => it.m_revealName === revealName)

    if (!reveal) {
      return
    }

    const way = G.TheTerrainLogic!.getWaypointByName(reveal.m_waypointName)
    if (!way) {
      return
    }

    const player = this.getPlayerFromAsciiString(reveal.m_playerName)
    if (!player) {
      return
    }

    const pos = way.getLocation()!

    G.ThePartitionManager!.doShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, player.getPlayerMask())
  }
  undoNamedMapReveal(revealName: string): void {
    const reveal = this.m_namedReveals.find(it => it.m_revealName === revealName)

    if (!reveal) {
      return
    }

    const way = G.TheTerrainLogic!.getWaypointByName(reveal.m_waypointName)
    if (!way) {
      return
    }

    const player = this.getPlayerFromAsciiString(reveal.m_playerName)
    if (!player) {
      return
    }

    const pos = way.getLocation()!

    G.ThePartitionManager!.undoShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, player.getPlayerMask())
  }
  removeNamedMapReveal(revealName: string): void {
    const it = this.m_namedReveals.findIndex(reveal => reveal.m_revealName === revealName)
    if (it !== -1) {
      this.m_namedReveals.splice(it, 1)
    }
  }
  getObjectCount(playerIndex: number, objectTypeName: string): number {
    if (!G.ThePlayerList!.getNthPlayer(playerIndex)!.isPlayerActive()) {
      // Inactive players should always pretend they have 0 objects.
      return 0
    }

    return this.m_objectCounts[playerIndex]!.get(objectTypeName) ?? 0
  }
  setObjectCount(playerIndex: number, objectTypeName: string, newCount: number): void {
    // Don't really need inactive player checks here.

    this.m_objectCounts[playerIndex]!.set(objectTypeName, newCount)
  }
  /** Fills the named object cache initally. */
  createNamedCache(): void {
    this.m_namedObjects.length = 0

    if (!G.TheGameLogic) {
      return
    }
    let pObj = G.TheGameLogic.getFirstObject()

    while (pObj) {
      if (pObj.getName() !== '') {
        this.m_namedObjects.push([pObj.getName(), pObj])
      }
      pObj = pObj.getNextObject()
    }
  }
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
  /** Allocates a counter, if this name doesn't exist. */
  allocateCounter(name: string): number {
    // Note - counters start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numCounters; i++) {
      if (name === this.m_counters[i]!.name) {
        return i
      }
    }
    if (this.m_numCounters < ScriptEngine_MAX_COUNTERS) {
      this.m_counters[this.m_numCounters]!.name = name
      const i = this.m_numCounters
      this.m_numCounters++
      return i
    }
    return 0 // Shouldn't ever happen.
  }
  /** Allocates a flag, if this name doesn't exist. */
  allocateFlag(name: string): number {
    // Note - flags start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numFlags; i++) {
      if (name === this.m_flags[i]!.name) {
        return i
      }
    }
    if (this.m_numFlags < ScriptEngine_MAX_FLAGS) {
      this.m_flags[this.m_numFlags]!.name = name
      const i = this.m_numFlags
      this.m_numFlags++
      return i
    }
    return 0 // Shouldn't ever happen.
  }
  /** Execute a linked list of scripts */
  executeScripts(pScriptHead: Script | null): void {
    // Evaluate the scripts.
    for (let pCurScript = pScriptHead; pCurScript; pCurScript = pCurScript.getNext()) {
      if (pCurScript.isSubroutine()) {
        continue // Don't execute subroutines, except when called by other scripts.
      }
      this.executeScript(pCurScript)
    }
  }
  /** Executes a script. */
  executeScript(pScript: Script): void {
    pScript.setCurTime(0)
    // If script is not active, return.
    if (!pScript.isActive()) {
      return
    }
    let difficulty = this.getGlobalDifficulty()
    if (this.m_currentPlayer) {
      difficulty = this.m_currentPlayer.getPlayerDifficulty()
    }
    // If script doesn't match difficulty level, return.
    switch (difficulty) {
      case GameDifficulty.DIFFICULTY_EASY: if (!pScript.isEasy()) return; break
      case GameDifficulty.DIFFICULTY_NORMAL: if (!pScript.isNormal()) return; break
      case GameDifficulty.DIFFICULTY_HARD: if (!pScript.isHard()) return; break
    }
    // If we are doing peridic evaluation, check the frame.
    if (G.TheGameLogic!.getFrame() < pScript.getFrameToEvaluate()) {
      return
    }
    const delaySeconds = pScript.getDelayEvalSeconds()

    if (delaySeconds > 0) {
      pScript.setFrameToEvaluate((G.TheGameLogic!.getFrame() + Math.imul(delaySeconds, LOGICFRAMES_PER_SECOND)) >>> 0)
    }

    const pSavConditionTeam = this.m_conditionTeam
    let pProto: TeamPrototype | null = null

    if (pScript.getConditionTeamName() !== '') {
      pProto = G.TheTeamFactory!.findTeamPrototype(pScript.getConditionTeamName())
    }

    if (pProto && pProto.countTeamInstances() > 0) {
      // We have a team referred to in the conditions.  Iterate over the instances of the team,
      // applying the script conditions (and possibly actions) to each instance of the team.
      for (let iter = pProto.getFirstItemIn_TeamInstanceList(); iter; iter = iter.dlink_next_TeamInstanceList()) {
        this.m_conditionTeam = iter
        // If conditions evaluate to true, execute actions.
        if (this.evaluateConditions(pScript)) {
          // Script Debug window
          if (pScript.getAction()) {
            _appendMessage(pScript.getName())
            this.executeActions(pScript.getAction())
          }

          if (pScript.isOneShot()) {
            pScript.setActive(false)
          }
        } else if (pScript.getFalseAction()) {
          // Script Debug window
          _appendMessage(pScript.getName(), false)

          // Only do this is there are actually false actions.
          this.executeActions(pScript.getFalseAction())
        }
      }
    } else {
      this.m_conditionTeam = null
      // If conditions evaluate to true, execute actions.
      if (this.evaluateConditions(pScript)) {
        if (pScript.getAction()) {
          // Script Debug window
          _appendMessage(pScript.getName())
          this.executeActions(pScript.getAction())
        }

        if (pScript.isOneShot()) {
          pScript.setActive(false)
        }
      } else if (pScript.getFalseAction()) {
        // Script Debug window
        _appendMessage(pScript.getName(), false)

        // Only do this is there are actually false actions.
        this.executeActions(pScript.getFalseAction())
        if (pScript.isOneShot()) {
          pScript.setActive(false)
        }
      }
    }

    this.m_conditionTeam = pSavConditionTeam
  }
  /** Locates a script by name. */
  findScript(name: string): Script | null {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (pSL === null) continue
      for (let pScr = pSL.getScript(); pScr; pScr = pScr.getNext()) {
        if (name === pScr.getName()) {
          return pScr
        }
      }
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        for (let pScr = pGroup.getScript(); pScr; pScr = pScr.getNext()) {
          if (name === pScr.getName()) {
            return pScr
          }
        }
      }
    }
    return null // Shouldn't ever happen.
  }
  /** Locates a group by name. */
  findGroup(name: string): ScriptGroup | null {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (pSL === null) continue
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        if (pGroup.getName() === name) {
          return pGroup
        }
      }
    }
    return null // Shouldn't ever happen.
  }
  setSway(pAction: ScriptAction): void {
    this.m_breezeInfo.m_breezeVersion = ((this.m_breezeInfo.m_breezeVersion + 1) << 16) >> 16
    this.m_breezeInfo.m_direction = pAction.getParameter(0)!.getReal()
    this.m_breezeInfo.m_directionVec.x = Sin(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_directionVec.y = Cos(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_intensity = pAction.getParameter(1)!.getReal()
    this.m_breezeInfo.m_lean = pAction.getParameter(2)!.getReal()
    this.m_breezeInfo.m_breezePeriod = (pAction.getParameter(3)!.getInt() << 16) >> 16
    if (this.m_breezeInfo.m_breezePeriod < 1) this.m_breezeInfo.m_breezePeriod = 1
    this.m_breezeInfo.m_randomness = pAction.getParameter(4)!.getReal()
  }
  /** Sets a counter. */
  setCounter(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    const value = pAction.getParameter(1)!.getInt()
    this.m_counters[counterNdx]!.value = value
  }
  /** Adds to a counter. */
  addCounter(pAction: ScriptAction): void {
    const value = pAction.getParameter(0)!.getInt()
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + value) | 0
  }
  /** Subtracts from a counter. */
  subCounter(pAction: ScriptAction): void {
    const value = pAction.getParameter(0)!.getInt()
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value - value) | 0
  }
  /** Sets a fade. */
  setFade(pAction: ScriptAction): void {
    switch (pAction.getActionType()) {
      default: this.m_fade = ScriptEngine_TFade.FADE_NONE; return
      case ScriptAction_ScriptActionType.CAMERA_FADE_ADD: this.m_fade = ScriptEngine_TFade.FADE_ADD; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_SUBTRACT: this.m_fade = ScriptEngine_TFade.FADE_SUBTRACT; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_SATURATE: this.m_fade = ScriptEngine_TFade.FADE_SATURATE; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_MULTIPLY: this.m_fade = ScriptEngine_TFade.FADE_MULTIPLY; break
    }
    this.m_curFadeFrame = 0
    this.m_minFade = pAction.getParameter(0)!.getReal()
    this.m_maxFade = pAction.getParameter(1)!.getReal()
    this.m_fadeFramesIncrease = pAction.getParameter(2)!.getInt()
    this.m_fadeFramesHold = pAction.getParameter(3)!.getInt()
    this.m_fadeFramesDecrease = pAction.getParameter(4)!.getInt()
    this.m_curFadeValue = this.m_minFade
    if (this.m_fadeFramesIncrease === 0) {
      this.updateFades()
    }
  }
  /** Sets a flag */
  setFlag(pAction: ScriptAction): void {
    let flagNdx = pAction.getParameter(0)!.getInt()
    if (flagNdx === 0) {
      flagNdx = this.allocateFlag(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(flagNdx)
    }
    const value = pAction.getParameter(1)!.getInt() !== 0
    this.m_flags[flagNdx]!.value = value
  }
  /** Stops a timer. */
  pauseTimer(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.isCountdownTimer = false
  }
  /** Restarts a timer. */
  restartTimer(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (this.m_counters[counterNdx]!.value > 0) {
      this.m_counters[counterNdx]!.isCountdownTimer = true
    }
  }
  /** Starts a timer. */
  setTimer(pAction: ScriptAction, millisecondTimer: boolean, random: boolean): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (millisecondTimer) {
      let value = pAction.getParameter(1)!.getReal()
      if (random) {
        const randomValue = pAction.getParameter(2)!.getReal()
        // The integer generator, also here: the fractions of both seconds are cut off.
        value = fround(GameLogicRandomValue(REAL_TO_INT(value), REAL_TO_INT(randomValue)))
      }
      this.m_counters[counterNdx]!.value = REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(fround(value * 1000)))
    } else {
      let value = pAction.getParameter(1)!.getInt()
      if (random) {
        const randomValue = pAction.getParameter(2)!.getInt()
        value = GameLogicRandomValue(value, randomValue)
      }
      this.m_counters[counterNdx]!.value = value
    }
    this.m_counters[counterNdx]!.isCountdownTimer = true
  }
  /** adjusts a timer. */
  adjustTimer(pAction: ScriptAction, millisecondTimer: boolean, add: boolean): void {
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    if (millisecondTimer) {
      let value = pAction.getParameter(0)!.getReal()
      if (!add) value = -value
      this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(fround(value * 1000)))) | 0
    } else {
      let value = pAction.getParameter(0)!.getInt()
      if (!add) value = -value | 0
      this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + value) | 0
    }
  }
  /** Enables a script or group. */
  enableScript(pAction: ScriptAction): void {
    const pGroup = this.findGroup(pAction.getParameter(0)!.getString())
    if (pGroup) {
      pGroup.setActive(true)
    }
    const pScript = this.findScript(pAction.getParameter(0)!.getString())
    if (pScript) {
      pScript.setActive(true)
    }
  }
  /** Enables a script or group. */
  disableScript(pAction: ScriptAction): void {
    const pScript = this.findScript(pAction.getParameter(0)!.getString())
    if (pScript) {
      pScript.setActive(false)
    }
    const pGroup = this.findGroup(pAction.getParameter(0)!.getString())
    if (pGroup) {
      pGroup.setActive(false)
    }
  }
  /** Executes a script subroutine. */
  callSubroutine(pAction: ScriptAction): void {
    const scriptName = pAction.getParameter(0)!.getString()
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    }
  }
  /**
   * Checks to see if any teams are referenced in the conditions, so we can properly
   * iterate over multiple teams.
   */
  checkConditionsForTeamNames(pScript: Script): void {
    let singletonTeamName = ''
    let multiTeamName = ''

    if (pScript.getDelayEvalSeconds() > 0) {
      // Offset by a random number of frames
      pScript.setFrameToEvaluate(GameLogicRandomValue(0, 2 * LOGICFRAMES_PER_SECOND))
    } else {
      pScript.setFrameToEvaluate(0)
    }

    const scriptName = pScript.getName()
    for (let pOr = pScript.getOrCondition(); pOr; pOr = pOr.getNextOrCondition()) {
      for (let pCondition = pOr.getFirstAndCondition(); pCondition; pCondition = pCondition.getNext()) {
        for (let i = 0; i < pCondition.getNumParameters(); i++) {
          if (Parameter_ParameterType.TEAM === pCondition.getParameter(i)!.getParameterType()) {
            const teamName = pCondition.getParameter(i)!.getString()
            const proto = G.TheTeamFactory!.findTeamPrototype(teamName)
            if (proto === null) continue // Undefined team - don't bother.
            let singleton = proto.getIsSingleton()
            if (proto.getTemplateInfo()!.m_maxInstances < 2) {
              singleton = true
            }
            if (singleton) {
              singletonTeamName = teamName // Singleton team - use if it is the only one, but can have multiple of these.
            } else {
              if (multiTeamName === '') {
                multiTeamName = teamName // Use one multiply defined team.  Good.
              } else if (multiTeamName !== teamName) {
                // More than one multiply defined team - bad.
                this.AppendDebugMessage('***WARNING: Script contains multiple non-singleton team conditions::***', false)
                this.AppendDebugMessage(scriptName, false)
                this.AppendDebugMessage(multiTeamName, false)
                this.AppendDebugMessage(teamName, false)
              }
            }
          }
        }
      }
    }
    if (multiTeamName === '') {
      if (singletonTeamName !== '') {
        pScript.setConditionTeamName(singletonTeamName)
      }
    } else {
      pScript.setConditionTeamName(multiTeamName)
    }
  }
  /** Evaluates a counter condition */
  evaluateCounter(pCondition: Condition): boolean {
    let counterNdx = pCondition.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(counterNdx)
    }
    const value = pCondition.getParameter(2)!.getInt()
    switch (pCondition.getParameter(1)!.getInt()) {
      case Parameter_LESS_THAN: return this.m_counters[counterNdx]!.value < value
      case Parameter_LESS_EQUAL: return this.m_counters[counterNdx]!.value <= value
      case Parameter_EQUAL: return this.m_counters[counterNdx]!.value === value
      case Parameter_GREATER_EQUAL: return this.m_counters[counterNdx]!.value >= value
      case Parameter_GREATER: return this.m_counters[counterNdx]!.value > value
      case Parameter_NOT_EQUAL: return this.m_counters[counterNdx]!.value !== value
    }
    return false
  }
  /** Evaluates a flag */
  evaluateFlag(pCondition: Condition): boolean {
    let flagNdx = pCondition.getParameter(0)!.getInt()
    if (flagNdx === 0) {
      flagNdx = this.allocateFlag(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(flagNdx)
    }
    const value = pCondition.getParameter(1)!.getInt()
    const boolVal = value !== 0
    const boolFlag = this.m_flags[flagNdx]!.value

    if (boolVal === boolFlag) {
      return true
    }

    for (const it of this.m_uiInteractions) {
      if (it === pCondition.getParameter(0)!.getString()) {
        // just return. This flag will be cleared up at the end of the ScriptEngine::update() call
        return true
      }
    }
    return false
  }
  /** Evaluates a timer */
  evaluateTimer(pCondition: Condition): boolean {
    let counterNdx = pCondition.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (!this.m_counters[counterNdx]!.isCountdownTimer) {
      return false // Timer hasn't been started yet.
    }
    const value = this.m_counters[counterNdx]!.value
    // Timers decrement down to -1.
    return value < 1
  }
  /** Evaluates a condition */
  evaluateCondition(pCondition: Condition): boolean {
    switch (pCondition.getConditionType()) {
      default:
        return G.TheScriptConditions!.evaluateCondition(pCondition)
      case Condition_ConditionType.CONDITION_FALSE: return false
      case Condition_ConditionType.CONDITION_TRUE: return true
      case Condition_ConditionType.COUNTER: return this.evaluateCounter(pCondition)
      case Condition_ConditionType.FLAG: return this.evaluateFlag(pCondition)
      case Condition_ConditionType.TIMER_EXPIRED: return this.evaluateTimer(pCondition)
    }
  }
  /** Execute a linked list of actions */
  executeActions(pActionHead: ScriptAction | null): void {
    for (let pCurAction = pActionHead; pCurAction; pCurAction = pCurAction.getNext()) {
      switch (pCurAction.getActionType()) {
        default: if (G.TheScriptActions) G.TheScriptActions.executeAction(pCurAction); break
        case ScriptAction_ScriptActionType.SET_COUNTER: this.setCounter(pCurAction); break
        case ScriptAction_ScriptActionType.SET_TREE_SWAY: this.setSway(pCurAction); break
        case ScriptAction_ScriptActionType.INCREMENT_COUNTER: this.addCounter(pCurAction); break
        case ScriptAction_ScriptActionType.DECREMENT_COUNTER: this.subCounter(pCurAction); break
        case ScriptAction_ScriptActionType.SET_FLAG: this.setFlag(pCurAction); break
        case ScriptAction_ScriptActionType.STOP_TIMER: this.pauseTimer(pCurAction); break
        case ScriptAction_ScriptActionType.RESTART_TIMER: this.restartTimer(pCurAction); break
        case ScriptAction_ScriptActionType.SET_TIMER: this.setTimer(pCurAction, false, false); break
        case ScriptAction_ScriptActionType.SET_MILLISECOND_TIMER: this.setTimer(pCurAction, true, false); break
        case ScriptAction_ScriptActionType.SET_RANDOM_TIMER: this.setTimer(pCurAction, false, true); break
        case ScriptAction_ScriptActionType.SET_RANDOM_MSEC_TIMER: this.setTimer(pCurAction, true, true); break
        case ScriptAction_ScriptActionType.ADD_TO_MSEC_TIMER: this.adjustTimer(pCurAction, true, true); break
        case ScriptAction_ScriptActionType.SUB_FROM_MSEC_TIMER: this.adjustTimer(pCurAction, true, false); break
        case ScriptAction_ScriptActionType.ENABLE_SCRIPT: this.enableScript(pCurAction); break
        case ScriptAction_ScriptActionType.DISABLE_SCRIPT: this.disableScript(pCurAction); break
        case ScriptAction_ScriptActionType.CALL_SUBROUTINE: this.callSubroutine(pCurAction); break

        // Fade operations.
        case ScriptAction_ScriptActionType.CAMERA_FADE_ADD:
        case ScriptAction_ScriptActionType.CAMERA_FADE_SUBTRACT:
        case ScriptAction_ScriptActionType.CAMERA_FADE_SATURATE:
        case ScriptAction_ScriptActionType.CAMERA_FADE_MULTIPLY:
          this.setFade(pCurAction); break

        // Attack priority set operations.
        case ScriptAction_ScriptActionType.SET_ATTACK_PRIORITY_THING: this.setPriorityThing(pCurAction); break
        case ScriptAction_ScriptActionType.SET_ATTACK_PRIORITY_KIND_OF: this.setPriorityKind(pCurAction); break
        case ScriptAction_ScriptActionType.SET_DEFAULT_ATTACK_PRIORITY: this.setPriorityDefault(pCurAction); break

        case ScriptAction_ScriptActionType.NO_OP: /* just break. */ break
      }
    }
  }
  /** Sets an Attack Priority Set value for a thing */
  setPriorityThing(pAction: ScriptAction): void {
    const typeArgument = pAction.getParameter(1)!.getString()

    // Our argument could be an individual type, or a list name.
    const types = this.getObjectTypes(typeArgument)
    if (!types) {
      // Lookup failed, so it is just a single type

      // get thing template based from map object name
      const thingTemplate = G.TheThingFactory!.findTemplate(typeArgument)
      if (thingTemplate === null) {
        this.AppendDebugMessage('***Attempting to set attack priority on an invalid thing:***', false)
        this.AppendDebugMessage(pAction.getParameter(0)!.getString(), false)
        return
      }
      const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
      if (info === null) {
        this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
        return
      }
      info.setPriority(thingTemplate, pAction.getParameter(2)!.getInt())

      return
    } else {
      // Found a list by this name, so we have a bunch of things

      for (let typeIndex = 0; typeIndex < types.getListSize(); typeIndex++) {
        const thisTypeName = types.getNthInList(typeIndex)
        const thisType = G.TheThingFactory!.findTemplate(thisTypeName)
        if (thisType === null) {
          this.AppendDebugMessage('***Attempting to set attack priority on an invalid thing:***', false)
          this.AppendDebugMessage(pAction.getParameter(0)!.getString(), false)
          return
        }
        const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
        if (info === null) {
          this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
          return
        }
        info.setPriority(thisType, pAction.getParameter(2)!.getInt())
      }

      return
    }
  }
  /** Sets an Attack Priority Set value for all things of a particular kind. */
  setPriorityKind(pAction: ScriptAction): void {
    const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
    if (info === null) {
      this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
      return
    }
    const kind = pAction.getParameter(1)!.getInt() as KindOfType
    const priority = pAction.getParameter(2)!.getInt()
    for (let tTemplate = G.TheThingFactory!.firstTemplate(); tTemplate; tTemplate = tTemplate.friend_getNextTemplate()) {
      if (tTemplate.isKindOf(kind)) {
        info.setPriority(tTemplate, priority)
      }
    }
  }
  /** Sets an Attack Priority Set default value. */
  setPriorityDefault(pAction: ScriptAction): void {
    const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
    if (info === null) {
      this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
      return
    }
    info.friend_setDefaultPriority(pAction.getParameter(1)!.getInt())
  }
  /**
   * Removes an object types list from the list owned by the script engine, and then deletes the
   * associated item.
   */
  removeObjectTypes(typesToRemove: ObjectTypes | null): void {
    if (typesToRemove === null) {
      return
    }

    const it = this.m_allObjectTypeLists.indexOf(typesToRemove)

    if (it === -1) {
      return
    }

    // delete it.
    typesToRemove.destroy()

    // remove it from the main array of stuff
    this.m_allObjectTypeLists.splice(it, 1)
  }
  particleEditorUpdate(): void { return untranslated('ScriptEngine::particleEditorUpdate') }
  updateFades(): void {
    this.m_curFadeFrame++
    let fade = this.m_curFadeFrame
    let factor: number
    if (fade <= this.m_fadeFramesIncrease) {
      factor = fround(fround(this.m_curFadeFrame) / fround(this.m_fadeFramesIncrease))
      this.m_curFadeValue = fround(this.m_minFade + fround(factor * fround(this.m_maxFade - this.m_minFade)))
      return
    }
    fade = (fade - this.m_fadeFramesIncrease) | 0
    if (fade <= this.m_fadeFramesHold) {
      this.m_curFadeValue = this.m_maxFade
      return
    }
    fade = (fade - this.m_fadeFramesHold) | 0
    if (fade <= this.m_fadeFramesDecrease) {
      let divisor = (this.m_fadeFramesDecrease + 1) | 0
      if (divisor === 0) divisor = 1
      factor = fround(fround(fade) / fround(divisor))
      this.m_curFadeValue = fround(this.m_maxFade + fround(factor * fround(this.m_minFade - this.m_maxFade)))
      return
    }
    // time is up.
    this.m_fade = ScriptEngine_TFade.FADE_NONE
  }
  /** Finds a named attack info.  Note - may return null. */
  findAttackInfo(name: string, addIfNotFound: boolean): AttackPriorityInfo | null {
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    for (let i = 1; i < this.m_numAttackInfo; i++) {
      if (this.m_attackPriorityInfo[i]!.getName() === name) {
        return this.m_attackPriorityInfo[i]!
      }
    }
    if (addIfNotFound && this.m_numAttackInfo < ScriptEngine_MAX_ATTACK_PRIORITIES) {
      this.m_attackPriorityInfo[this.m_numAttackInfo]!.friend_setName(name)
      this.m_numAttackInfo++
      return this.m_attackPriorityInfo[this.m_numAttackInfo - 1]!
    }
    return null
  }
  evaluateAndProgressAllSequentialScripts(): void { return untranslated('ScriptEngine::evaluateAndProgressAllSequentialScripts') }
  cleanupSequentialScript(it: number, cleanDanglers: boolean): number { return untranslated('ScriptEngine::cleanupSequentialScript') }
  hasUnitCompletedSequentialScript(object: Object | null, sequentialScriptName: string): boolean { return untranslated('ScriptEngine::hasUnitCompletedSequentialScript') }
  hasTeamCompletedSequentialScript(team: Team | null, sequentialScriptName: string): boolean { return untranslated('ScriptEngine::hasTeamCompletedSequentialScript') }
}

function _appendMessage(str: string, isTrueMessage = true, shouldPause = false): void { return untranslated('_appendMessage') }
function _adjustVariable(str: string, value: number, shouldPause = false): void { return untranslated('_adjustVariable') }
function _updateFrameNumber(): void { return untranslated('_updateFrameNumber') }
function _updateCurrentParticleCap(): void { return untranslated('_updateCurrentParticleCap') }

theTypeTable.ScriptAction = ScriptEngine.parseScriptAction
theTypeTable.ScriptCondition = ScriptEngine.parseScriptCondition
