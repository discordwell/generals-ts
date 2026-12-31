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

// Translated to TypeScript and changed: Scripts.h and Scripts.cpp. The lists of names of Scripts.cpp are in enums.ts, SignalUIInteraction is in shellhooks.ts.

import {
  AttitudeType, BORDER_COLORS, BORDER_COLORS_SIZE, BuildableStatus, BuildableStatusNames, Condition_ConditionType, Coord3D, type DataChunkInfo,
  type DataChunkInput, type DataChunkOutput, EvacDisposition, G, KindOfMaskType, KindOfType, MAKE_OBJECT_STATUS_MASK, MAX_PARMS, MAX_PLAYER_COUNT, NAMEKEY, NameKeyType,
  ObjectStatusMaskType, ObjectStatusTypes, PI, Parameter_EQUAL, Parameter_GREATER, Parameter_GREATER_EQUAL, Parameter_LESS_EQUAL, Parameter_LESS_THAN,
  Parameter_NOT_EQUAL, Parameter_ParameterType, Parameter_REL_ENEMY, Parameter_REL_FRIEND, Parameter_REL_NEUTRAL, RadarEventType,
  ScriptAction_ScriptActionType, ShakeIntensities, Snapshot, Surfaces, THIS_PLAYER, THIS_TEAM, TScriptListReadInfo, View_CameraShakeType, type Xfer,
  compareNoCase, format, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const K_SCRIPT_LIST_DATA_VERSION_1 = 1
const K_SCRIPT_GROUP_DATA_VERSION_2 = 2
const K_SCRIPT_DATA_VERSION_2 = 2
const K_SCRIPT_OR_CONDITION_DATA_VERSION_1 = 1
const K_SCRIPT_ACTION_VERSION_2 = 2
const K_SCRIPT_CONDITION_VERSION_2 = 2
const K_SCRIPT_CONDITION_VERSION_4 = 4
/** Without a value in the C++, so it counts on from the one before. */
const K_SCRIPTS_DATA_VERSION_1 = 5

const ParameterChangesVer2: readonly Condition_ConditionType[] = [
  // Seven Changed from version 1.
  Condition_ConditionType.TEAM_INSIDE_AREA_PARTIALLY,
  Condition_ConditionType.TEAM_INSIDE_AREA_ENTIRELY,
  Condition_ConditionType.TEAM_OUTSIDE_AREA_ENTIRELY,
  Condition_ConditionType.TEAM_ENTERED_AREA_PARTIALLY,
  Condition_ConditionType.TEAM_ENTERED_AREA_ENTIRELY,
  Condition_ConditionType.TEAM_EXITED_AREA_ENTIRELY,
  Condition_ConditionType.TEAM_EXITED_AREA_PARTIALLY,
]

const AT_END = 0x00ffffff

/** The variables of Scripts.cpp. */
export const ScriptsFile = {
  s_mtScript: null as Script | null,
  s_mtGroup: null as ScriptGroup | null,
}

/** A list of scripts that are grouped and named, with some additional properties. */
export class ScriptGroup extends Snapshot {
  m_firstScript: Script | null = null
  m_groupName = `Script Group ${ScriptList.getNextID()}`
  m_isGroupActive = true
  m_isGroupSubroutine = false
  m_nextGroup: ScriptGroup | null = null
  m_hasWarnings = false // Runtime flag used by the editor only.

  override destroy(): void {
    if (this.m_firstScript) {
      // Delete the first script.  m_firstScript deletes the entire list.
      this.m_firstScript.destroy()
      this.m_firstScript = null
    }
    if (this.m_nextGroup) {
      // Delete all the subsequent groups in our list.
      let cur: ScriptGroup | null = this.m_nextGroup
      let next: ScriptGroup | null
      while (cur) {
        next = cur.getNext()
        cur.setNextGroup(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
    super.destroy()
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   * 2: m_isGroupActive, since it is twiddled by other scripts.  Only its initial state is determined by the map.
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) xfer.xferBool(refTo(this, 'm_isGroupActive'))

    // count of scripts here
    const scriptCount = ref(0)
    let script: Script | null
    for (script = this.getScript(); script; script = script.getNext()) scriptCount.value = (scriptCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(scriptCount)

    // xfer script data
    for (script = this.getScript(); script; script = script.getNext()) {
      xfer.xferSnapshot(script)
      scriptCount.value = (scriptCount.value - 1) & 0xffff
      if (scriptCount.value === 0) break
    }
    if (scriptCount.value > 0) {
      if (ScriptsFile.s_mtScript === null) ScriptsFile.s_mtScript = new Script()
      while (scriptCount.value) {
        xfer.xferSnapshot(ScriptsFile.s_mtScript)
        scriptCount.value--
      }
    }
  }

  override loadPostProcess(): void {}

  /** Creates a full, "deep" copy of ScriptGroup. m_nextGroup is NULL on the copy. */
  duplicate(): ScriptGroup {
    const pNew = new ScriptGroup()

    let src = this.m_firstScript
    let dst: Script | null = null
    while (src) {
      const tmp: Script = src.duplicate()

      if (dst) dst.setNextScript(tmp)
      else pNew.m_firstScript = tmp

      src = src.getNext()
      dst = tmp
    }

    pNew.m_groupName = this.m_groupName
    pNew.m_isGroupActive = this.m_isGroupActive
    pNew.m_isGroupSubroutine = this.m_isGroupSubroutine
    pNew.m_nextGroup = null

    return pNew
  }

  /** Creates a full, "deep" copy of ScriptGroup, adding qualifier to names. m_nextGroup is NULL on the copy. */
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptGroup {
    const pNew = new ScriptGroup()

    let src = this.m_firstScript
    let dst: Script | null = null
    while (src) {
      const tmp: Script = src.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)

      if (dst) dst.setNextScript(tmp)
      else pNew.m_firstScript = tmp

      src = src.getNext()
      dst = tmp
    }

    pNew.m_groupName = this.m_groupName
    pNew.m_groupName += qualifier
    pNew.m_isGroupActive = this.m_isGroupActive
    pNew.m_isGroupSubroutine = this.m_isGroupSubroutine
    pNew.m_nextGroup = null

    return pNew
  }

  setName(name: string): void { this.m_groupName = name }
  setActive(active: boolean): void { this.m_isGroupActive = active }
  setSubroutine(subr: boolean): void { this.m_isGroupSubroutine = subr }
  setWarnings(warnings: boolean): void { this.m_hasWarnings = warnings }
  setNextGroup(pGr: ScriptGroup | null): void { this.m_nextGroup = pGr }

  getName(): string { return this.m_groupName }
  isActive(): boolean { return this.m_isGroupActive }
  isSubroutine(): boolean { return this.m_isGroupSubroutine }
  hasWarnings(): boolean { return this.m_hasWarnings }
  getNext(): ScriptGroup | null { return this.m_nextGroup }
  getScript(): Script | null { return this.m_firstScript }

  /** Add a script to the current list of scripts.  Offset to position ndx. */
  addScript(pScr: Script, ndx: number): void {
    let pPrev: Script | null = null
    let pCur = this.m_firstScript
    while (ndx && pCur) {
      pPrev = pCur
      pCur = pCur.getNext()
      ndx--
    }
    if (pPrev) {
      // link to pPrev
      pScr.setNextScript(pPrev.getNext())
      pPrev.setNextScript(pScr)
    } else {
      // add to head of list.
      pScr.setNextScript(this.m_firstScript)
      this.m_firstScript = pScr
    }
  }

  /** Delete a script from the current list of scripts. */
  deleteScript(pScr: Script | null): void {
    let pPrev: Script | null = null
    let pCur = this.m_firstScript
    while (pScr !== pCur) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }
    if (pCur === null) return
    if (pPrev) pPrev.setNextScript(pCur.getNext())
    else this.m_firstScript = pCur.getNext()
    // Clear link & delete.
    pCur.setNextScript(null)
    pCur.destroy()
  }

  static WriteGroupDataChunk(chunkWriter: DataChunkOutput, pGroup: ScriptGroup | null): void {
    while (pGroup) {
      chunkWriter.openDataChunk('ScriptGroup', K_SCRIPT_GROUP_DATA_VERSION_2)
      chunkWriter.writeAsciiString(pGroup.m_groupName)
      chunkWriter.writeByte(pGroup.m_isGroupActive ? 1 : 0)
      chunkWriter.writeByte(pGroup.m_isGroupSubroutine ? 1 : 0)
      if (pGroup.m_firstScript) Script.WriteScriptDataChunk(chunkWriter, pGroup.m_firstScript)
      chunkWriter.closeDataChunk()
      pGroup = pGroup.getNext()
    }
  }

  static ParseGroupDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pList = userData as ScriptList
    const pGroup = new ScriptGroup()

    pGroup.m_groupName = file.readAsciiString()
    pGroup.m_isGroupActive = file.readByte() !== 0
    if (info.version === K_SCRIPT_GROUP_DATA_VERSION_2) pGroup.m_isGroupSubroutine = file.readByte() !== 0
    pList.addGroup(pGroup, AT_END)
    file.registerParser('Script', info.label, Script.ParseScriptFromGroupDataChunk)
    return file.parse(pGroup)
  }
}

/** A linked list of or clauses, each containing a list of and clauses. */
export class OrCondition {
  m_nextOr: OrCondition | null = null // Next or clause.
  m_firstAnd: Condition | null = null // These are Anded.

  destroy(): void {
    if (this.m_firstAnd) {
      this.m_firstAnd.destroy()
      this.m_firstAnd = null
    }
    if (this.m_nextOr) {
      let cur: OrCondition | null = this.m_nextOr
      let next: OrCondition | null
      while (cur) {
        next = cur.getNextOrCondition()
        cur.setNextOrCondition(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
  }

  /** Creates a "deep" copy.  If it is head of a linked list, duplicates the entire list. */
  duplicate(): OrCondition {
    const pNew = new OrCondition()
    if (this.m_firstAnd) pNew.m_firstAnd = this.m_firstAnd.duplicate()
    let pLink = this.m_nextOr
    let pCur = pNew
    while (pLink) {
      pCur.m_nextOr = new OrCondition()
      pCur = pCur.m_nextOr
      if (pLink.m_firstAnd) pCur.m_firstAnd = pLink.m_firstAnd.duplicate()
      pLink = pLink.m_nextOr
    }
    return pNew
  }

  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): OrCondition {
    const pNew = new OrCondition()
    if (this.m_firstAnd) pNew.m_firstAnd = this.m_firstAnd.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)
    let pLink = this.m_nextOr
    let pCur = pNew
    while (pLink) {
      pCur.m_nextOr = new OrCondition()
      pCur = pCur.m_nextOr
      if (pLink.m_firstAnd) pCur.m_firstAnd = pLink.m_firstAnd.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)
      pLink = pLink.m_nextOr
    }
    return pNew
  }

  setNextOrCondition(pOr: OrCondition | null): void { this.m_nextOr = pOr }
  setFirstAndCondition(pAnd: Condition | null): void { this.m_firstAnd = pAnd }

  getNextOrCondition(): OrCondition | null { return this.m_nextOr }
  getFirstAndCondition(): Condition | null { return this.m_firstAnd }

  removeCondition(pCond: Condition | null): Condition | null {
    let pPrev: Condition | null = null
    let pCur = this.m_firstAnd
    while (pCond !== pCur) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }

    if (pCur === null) return null
    if (pPrev) pPrev.setNextCondition(pCur.getNext())
    else this.m_firstAnd = pCur.getNext()

    pCur.setNextCondition(null)
    return pCur
  }

  deleteCondition(pCond: Condition | null): void {
    const pCur = this.removeCondition(pCond)
    if (pCur === null) return
    pCur.destroy()
  }

  static WriteOrConditionDataChunk(chunkWriter: DataChunkOutput, pOrCondition: OrCondition | null): void {
    while (pOrCondition) {
      chunkWriter.openDataChunk('OrCondition', K_SCRIPT_OR_CONDITION_DATA_VERSION_1)
      if (pOrCondition.m_firstAnd) Condition.WriteConditionDataChunk(chunkWriter, pOrCondition.m_firstAnd)
      chunkWriter.closeDataChunk()
      pOrCondition = pOrCondition.getNextOrCondition()
    }
  }

  static ParseOrConditionDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pScript = userData as Script
    const pOrCondition = new OrCondition()
    let pFirst = pScript.getOrCondition()
    while (pFirst && pFirst.getNextOrCondition()) pFirst = pFirst.getNextOrCondition()
    if (pFirst) pFirst.setNextOrCondition(pOrCondition)
    else pScript.setOrCondition(pOrCondition)
    file.registerParser('Condition', info.label, Condition.ParseConditionDataChunk)
    return file.parse(pOrCondition)
  }

  /** Utility for moving scripts upwards: the condition that immediately precedes curCond. */
  findPreviousCondition(curCond: Condition | null): Condition | null {
    let myConditions = this.getFirstAndCondition()
    if (myConditions === curCond) return null

    while (myConditions) {
      if (myConditions.getNext() === curCond) return myConditions
      myConditions = myConditions.getNext()
    }

    return null
  }
}

/** An action that can be executed by a script.  The Action Types are defined by ActionTemplates created in the ScriptEngine::init method. */
export class ScriptAction {
  m_actionType: ScriptAction_ScriptActionType = ScriptAction_ScriptActionType.NO_OP
  m_numParms = 0
  m_parms: (Parameter | null)[] = new Array(MAX_PARMS).fill(null)
  m_nextAction: ScriptAction | null = null
  m_hasWarnings = false // Runtime flag used by the editor only.

  /** Without a type it is the constructor for reading. */
  constructor(type?: ScriptAction_ScriptActionType) {
    if (type !== undefined) this.setActionType(type)
  }

  destroy(): void {
    for (let i = 0; i < this.m_numParms; i++) {
      this.m_parms[i]?.destroy()
      this.m_parms[i] = null
    }
    if (this.m_nextAction) {
      let cur: ScriptAction | null = this.m_nextAction
      let next: ScriptAction | null
      while (cur) {
        next = cur.getNext()
        cur.setNextAction(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
  }

  /** Creates a "deep" copy.  If it is head of a linked list, duplicates the entire list. */
  duplicate(): ScriptAction {
    const pNew = new ScriptAction(this.m_actionType)
    for (let i = 0; i < this.m_numParms; i++) {
      const parm = pNew.m_parms[i]
      if (parm) parm.set(this.m_parms[i]!)
    }
    let pLink = this.m_nextAction
    let pCur = pNew
    while (pLink) {
      pCur.m_nextAction = new ScriptAction(pLink.m_actionType)
      pCur = pCur.m_nextAction
      for (let i = 0; i < pLink.m_numParms; i++) {
        const parm = pCur.m_parms[i]
        const linkParm = pLink.m_parms[i]
        if (parm && linkParm) parm.set(linkParm)
      }
      pLink = pLink.m_nextAction
    }
    return pNew
  }

  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptAction {
    const pNew = new ScriptAction(this.m_actionType)
    for (let i = 0; i < this.m_numParms; i++) {
      const parm = pNew.m_parms[i]
      if (parm) {
        parm.set(this.m_parms[i]!)
        parm.qualify(qualifier, playerTemplateName, newPlayerName)
      }
    }
    let pLink = this.m_nextAction
    let pCur = pNew
    while (pLink) {
      pCur.m_nextAction = new ScriptAction(pLink.m_actionType)
      pCur = pCur.m_nextAction
      for (let i = 0; i < pLink.m_numParms; i++) {
        const parm = pCur.m_parms[i]
        const linkParm = pLink.m_parms[i]
        if (parm && linkParm) {
          parm.set(linkParm)
          parm.qualify(qualifier, playerTemplateName, newPlayerName)
        }
      }
      pLink = pLink.m_nextAction
    }
    return pNew
  }

  setActionType(type: ScriptAction_ScriptActionType): void {
    for (let i = 0; i < this.m_numParms; i++) {
      this.m_parms[i]?.destroy()
      this.m_parms[i] = null
    }
    this.m_actionType = type
    const pTemplate = G.TheScriptEngine!.getActionTemplate(this.m_actionType)!
    this.m_numParms = pTemplate.getNumParameters()
    for (let i = 0; i < this.m_numParms; i++) this.m_parms[i] = new Parameter(pTemplate.getParameterType(i))
  }

  setNextAction(pAct: ScriptAction | null): void { this.m_nextAction = pAct }
  setWarnings(warnings: boolean): void { this.m_hasWarnings = warnings }

  getActionType(): ScriptAction_ScriptActionType { return this.m_actionType }
  getNext(): ScriptAction | null { return this.m_nextAction }

  getUiText(): string {
    let uiText = ''
    const strings: string[] = new Array(MAX_PARMS).fill('')
    const numStrings = this.getUiStrings(strings)

    if (this.m_hasWarnings) uiText = '[???]'

    for (let i = 0; i < MAX_PARMS; i++) {
      if (i < numStrings) uiText += strings[i]!
      if (i < this.m_numParms) uiText += this.m_parms[i]!.getUiText()
    }

    return uiText
  }

  getParameter(ndx: number): Parameter | null {
    if (ndx >= 0 && ndx < this.m_numParms) return this.m_parms[ndx]!
    return null
  }

  hasWarnings(): boolean { return this.m_hasWarnings }
  getNumParameters(): number { return this.m_numParms }

  getUiStrings(strings: string[]): number {
    const pTemplate = G.TheScriptEngine!.getActionTemplate(this.m_actionType)!
    return pTemplate.getUiStrings(strings)
  }

  static WriteActionDataChunk(chunkWriter: DataChunkOutput, pScriptAction: ScriptAction | null): void {
    while (pScriptAction) {
      chunkWriter.openDataChunk('ScriptAction', K_SCRIPT_ACTION_VERSION_2)
      chunkWriter.writeInt(pScriptAction.m_actionType)
      const at = G.TheScriptEngine!.getActionTemplate(pScriptAction.m_actionType)
      if (at) chunkWriter.writeNameKey(at.m_internalNameKey)
      else chunkWriter.writeNameKey(NAMEKEY('Bogus'))
      chunkWriter.writeInt(pScriptAction.m_numParms)
      for (let i = 0; i < pScriptAction.m_numParms; i++) pScriptAction.m_parms[i]!.WriteParameter(chunkWriter)
      chunkWriter.closeDataChunk()
      pScriptAction = pScriptAction.getNext()
    }
  }

  static ParseActionDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pScript = userData as Script

    const pScriptAction = ScriptAction.ParseAction(file, info, userData)

    let pLast = pScript.getAction()
    while (pLast && pLast.getNext()) pLast = pLast.getNext()

    if (pLast) pLast.setNextAction(pScriptAction)
    else pScript.setAction(pScriptAction)
    return true
  }

  static WriteActionFalseDataChunk(chunkWriter: DataChunkOutput, pScriptAction: ScriptAction | null): void {
    while (pScriptAction) {
      chunkWriter.openDataChunk('ScriptActionFalse', K_SCRIPT_ACTION_VERSION_2)
      chunkWriter.writeInt(pScriptAction.m_actionType)
      const at = G.TheScriptEngine!.getActionTemplate(pScriptAction.m_actionType)
      if (at) chunkWriter.writeNameKey(at.m_internalNameKey)
      else chunkWriter.writeNameKey(NAMEKEY('Bogus'))
      chunkWriter.writeInt(pScriptAction.m_numParms)
      for (let i = 0; i < pScriptAction.m_numParms; i++) pScriptAction.m_parms[i]!.WriteParameter(chunkWriter)
      chunkWriter.closeDataChunk()
      pScriptAction = pScriptAction.getNext()
    }
  }

  static ParseActionFalseDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pScript = userData as Script

    const pScriptAction = ScriptAction.ParseAction(file, info, userData)

    let pLast = pScript.getFalseAction()
    while (pLast && pLast.getNext()) pLast = pLast.getNext()
    if (pLast) pLast.setNextAction(pScriptAction)
    else pScript.setFalseAction(pScriptAction)
    return true
  }

  static ParseAction(file: DataChunkInput, info: DataChunkInfo, _userData: unknown): ScriptAction {
    const pScriptAction = new ScriptAction()

    pScriptAction.m_actionType = file.readInt() as ScriptAction_ScriptActionType

    let at = G.TheScriptEngine!.getActionTemplate(pScriptAction.m_actionType)
    if (info.version >= K_SCRIPT_ACTION_VERSION_2) {
      const key = file.readNameKey()
      let match = false
      if (at && at.m_internalNameKey === key) match = true
      if (!match) {
        //  name and id don't match.  Find the name
        for (let i = 0; i < ScriptAction_ScriptActionType.NUM_ITEMS; i++) {
          at = G.TheScriptEngine!.getActionTemplate(i)
          if (key === at!.m_internalNameKey) {
            match = true
            pScriptAction.m_actionType = i as ScriptAction_ScriptActionType
            break
          }
        }
        if (!match) {
          // Invalid script. `at` stays the last template, and with as many parameters as that one has the action keeps them below.
          pScriptAction.m_actionType = ScriptAction_ScriptActionType.NO_OP
          pScriptAction.m_numParms = 0
        }
      }
    }
    pScriptAction.m_numParms = file.readInt()
    if (pScriptAction.m_numParms < 0 || pScriptAction.m_numParms > MAX_PARMS) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    for (let i = 0; i < pScriptAction.m_numParms; i++) pScriptAction.m_parms[i] = Parameter.ReadParameter(file)

    // heal old files.
    switch (pScriptAction.getActionType()) {
      case ScriptAction_ScriptActionType.SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST:
        if (pScriptAction.m_numParms === 1) {
          pScriptAction.m_numParms = 2
          pScriptAction.m_parms[1] = pScriptAction.m_parms[0]!
          pScriptAction.m_parms[0] = new Parameter(Parameter_ParameterType.SIDE, 0)
          pScriptAction.m_parms[0].friend_setString(THIS_PLAYER)
        }
        break
      case ScriptAction_ScriptActionType.TEAM_FOLLOW_WAYPOINTS:
        if (pScriptAction.m_numParms === 2) {
          pScriptAction.m_numParms = 3
          pScriptAction.m_parms[2] = new Parameter(Parameter_ParameterType.BOOLEAN, 1)
        }
        break
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_BASE_DEFENSE_FRONT:
        if (pScriptAction.m_numParms === 1) {
          const flank = pScriptAction.m_parms[0]!.getInt() !== 0
          pScriptAction.m_parms[0]!.destroy()
          pScriptAction.m_numParms = 0
          if (flank) pScriptAction.m_actionType = ScriptAction_ScriptActionType.SKIRMISH_BUILD_BASE_DEFENSE_FLANK
        }
        break
      case ScriptAction_ScriptActionType.NAMED_SET_ATTITUDE:
      case ScriptAction_ScriptActionType.TEAM_SET_ATTITUDE:
        if (pScriptAction.m_numParms >= 2 && pScriptAction.m_parms[1]!.getParameterType() === Parameter_ParameterType.INT) {
          pScriptAction.m_parms[1] = new Parameter(Parameter_ParameterType.AI_MOOD, pScriptAction.m_parms[1]!.getInt())
        }
        break
      case ScriptAction_ScriptActionType.MAP_REVEAL_AT_WAYPOINT:
      case ScriptAction_ScriptActionType.MAP_SHROUD_AT_WAYPOINT:
        if (pScriptAction.getNumParameters() === 2) {
          pScriptAction.m_numParms = 3
          pScriptAction.m_parms[2] = new Parameter(Parameter_ParameterType.SIDE)
        }
        break
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL:
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL_PERM:
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL_UNDO_PERM:
      case ScriptAction_ScriptActionType.MAP_SHROUD_ALL:
        if (pScriptAction.getNumParameters() === 0) {
          pScriptAction.m_numParms = 1
          pScriptAction.m_parms[0] = new Parameter(Parameter_ParameterType.SIDE)
        }
        break
      case ScriptAction_ScriptActionType.SPEECH_PLAY:
        if (pScriptAction.getNumParameters() === 1) {
          pScriptAction.m_numParms = 2
          // Default it to TRUE, as per conversation with JohnL
          pScriptAction.m_parms[1] = new Parameter(Parameter_ParameterType.BOOLEAN, 1)
        }
        break
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_FINAL_ZOOM:
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_FINAL_PITCH:
        if (pScriptAction.getNumParameters() === 1) {
          pScriptAction.m_numParms = 3
          pScriptAction.m_parms[1] = new Parameter(Parameter_ParameterType.PERCENT, 0)
          pScriptAction.m_parms[2] = new Parameter(Parameter_ParameterType.PERCENT, 0)
        }
        break
      case ScriptAction_ScriptActionType.MOVE_CAMERA_TO:
      case ScriptAction_ScriptActionType.MOVE_CAMERA_ALONG_WAYPOINT_PATH:
      case ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_OBJECT:
        if (pScriptAction.getNumParameters() === 3) {
          pScriptAction.m_numParms = 5
          pScriptAction.m_parms[3] = new Parameter(Parameter_ParameterType.REAL, 0)
          pScriptAction.m_parms[4] = new Parameter(Parameter_ParameterType.REAL, 0)
        }
        break
      case ScriptAction_ScriptActionType.RESET_CAMERA:
      case ScriptAction_ScriptActionType.ZOOM_CAMERA:
      case ScriptAction_ScriptActionType.PITCH_CAMERA:
      case ScriptAction_ScriptActionType.ROTATE_CAMERA:
        if (pScriptAction.getNumParameters() === 2) {
          pScriptAction.m_numParms = 4
          pScriptAction.m_parms[2] = new Parameter(Parameter_ParameterType.REAL, 0)
          pScriptAction.m_parms[3] = new Parameter(Parameter_ParameterType.REAL, 0)
        }
        break
      case ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_WAYPOINT:
        if (pScriptAction.getNumParameters() === 2) {
          pScriptAction.m_numParms = 5
          pScriptAction.m_parms[2] = new Parameter(Parameter_ParameterType.REAL, 0)
          pScriptAction.m_parms[3] = new Parameter(Parameter_ParameterType.REAL, 0)
          pScriptAction.m_parms[4] = new Parameter(Parameter_ParameterType.BOOLEAN, 0)
        } else if (pScriptAction.getNumParameters() === 4) {
          pScriptAction.m_numParms = 5
          pScriptAction.m_parms[4] = new Parameter(Parameter_ParameterType.BOOLEAN, 0)
        }
        break
    }

    if (!RTS.GENERALS && at!.getNumParameters() !== pScriptAction.getNumParameters()) {
      // Invalid script
      pScriptAction.m_actionType = ScriptAction_ScriptActionType.NO_OP
      pScriptAction.m_numParms = 0
    }
    return pScriptAction
  }
}

/** A script, in a linked list of scripts.  The m_condition list is evaluated, and if one of the or clauses is true, the m_action list is executed. */
export class Script extends Snapshot {
  // If you add any member vars, you must take them into account in duplicate() and updateFrom(), as well as file read/write.
  m_scriptName = ''
  m_comment = ''
  m_conditionComment = ''
  m_actionComment = ''
  m_delayEvaluationSeconds = 0 // Number of seconds to delay evaluation.
  m_isActive = true
  m_isOneShot = true // If true, script is made not active after executing the m_action actions.
  m_isSubroutine = false
  m_easy = true
  m_normal = true
  m_hard = true

  m_condition: OrCondition | null = null // First in a list of ORed clauses.
  m_action: ScriptAction | null = null // First in a list of actions executed if the conditions are true.
  m_actionFalse: ScriptAction | null = null // First in a list of actions executed if the conditions are false.
  m_nextScript: Script | null = null

  // Runtime fields - not saved or read.
  m_frameToEvaluateAt = 0 // When to evaluate the conditions next, if m_delayEvaluationSeconds>0.
  m_hasWarnings = false // Runtime flag used by the editor only.
  m_conditionTeamName = '' // Runtime name used by ScriptEngine only.
  m_conditionTime = 0 // Amount of time to evaluate conditions. Only for looking for slow scripts, as the two behind it.
  m_curTime = 0
  m_conditionExecutedCount = 0

  override destroy(): void {
    if (this.m_nextScript) {
      let cur: Script | null = this.m_nextScript
      let next: Script | null
      while (cur) {
        next = cur.getNext()
        cur.setNextScript(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
    this.m_condition?.destroy()
    this.m_action?.destroy()
    this.m_actionFalse?.destroy()
    super.destroy()
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // active
    const active = ref(this.isActive())
    xfer.xferBool(active)
    this.setActive(active.value)
  }

  override loadPostProcess(): void {}

  /** Creates a full, "deep" copy of script, with its condition list and action lists. Just the script, not the list of scripts: m_nextScript is NULL on the copy. */
  duplicate(): Script {
    const pNew = new Script()
    pNew.m_scriptName = this.m_scriptName
    pNew.m_comment = this.m_comment
    pNew.m_conditionComment = this.m_conditionComment
    pNew.m_actionComment = this.m_actionComment
    pNew.m_isActive = this.m_isActive
    pNew.m_isOneShot = this.m_isOneShot
    pNew.m_isSubroutine = this.m_isSubroutine
    pNew.m_easy = this.m_easy
    pNew.m_normal = this.m_normal
    pNew.m_hard = this.m_hard
    pNew.m_delayEvaluationSeconds = this.m_delayEvaluationSeconds
    if (this.m_condition) pNew.m_condition = this.m_condition.duplicate()
    if (this.m_action) pNew.m_action = this.m_action.duplicate()
    if (this.m_actionFalse) pNew.m_actionFalse = this.m_actionFalse.duplicate()
    return pNew
  }

  /** duplicate, with qualifier added to names. */
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): Script {
    const pNew = new Script()
    pNew.m_scriptName = this.m_scriptName
    pNew.m_scriptName += qualifier
    pNew.m_comment = this.m_comment
    pNew.m_conditionComment = this.m_conditionComment
    pNew.m_actionComment = this.m_actionComment
    pNew.m_isActive = this.m_isActive
    pNew.m_isOneShot = this.m_isOneShot
    pNew.m_isSubroutine = this.m_isSubroutine
    pNew.m_easy = this.m_easy
    pNew.m_normal = this.m_normal
    pNew.m_hard = this.m_hard
    pNew.m_delayEvaluationSeconds = this.m_delayEvaluationSeconds
    if (this.m_condition) pNew.m_condition = this.m_condition.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)
    if (this.m_action) pNew.m_action = this.m_action.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)
    if (this.m_actionFalse) pNew.m_actionFalse = this.m_actionFalse.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)
    return pNew
  }

  setName(name: string): void { this.m_scriptName = name }
  setWarnings(warnings: boolean): void { this.m_hasWarnings = warnings }
  setComment(comment: string): void { this.m_comment = comment }
  setActionComment(comment: string): void { this.m_actionComment = comment }
  setConditionComment(comment: string): void { this.m_conditionComment = comment }
  setActive(active: boolean): void { this.m_isActive = active }
  setOneShot(one: boolean): void { this.m_isOneShot = one }
  setEasy(easy: boolean): void { this.m_easy = easy }
  setNormal(normal: boolean): void { this.m_normal = normal }
  setHard(hard: boolean): void { this.m_hard = hard }
  setSubroutine(subr: boolean): void { this.m_isSubroutine = subr }
  setNextScript(pScr: Script | null): void { this.m_nextScript = pScr }
  setOrCondition(pCond: OrCondition | null): void { this.m_condition = pCond }
  setAction(pAction: ScriptAction | null): void { this.m_action = pAction }
  setFalseAction(pAction: ScriptAction | null): void { this.m_actionFalse = pAction }

  /** Copies all the data from pSrc into this. pSrc IS MODIFIED: its conditions and actions are taken out of it. For the dialog of the editor. */
  updateFrom(pSrc: Script): void {
    this.m_scriptName = pSrc.m_scriptName
    this.m_comment = pSrc.m_comment
    this.m_conditionComment = pSrc.m_conditionComment
    this.m_actionComment = pSrc.m_actionComment
    this.m_isActive = pSrc.m_isActive
    this.m_isSubroutine = pSrc.m_isSubroutine
    this.m_delayEvaluationSeconds = pSrc.m_delayEvaluationSeconds
    this.m_isOneShot = pSrc.m_isOneShot
    this.m_easy = pSrc.m_easy
    this.m_normal = pSrc.m_normal
    this.m_hard = pSrc.m_hard
    this.m_condition?.destroy()
    this.m_condition = pSrc.m_condition
    pSrc.m_condition = null
    this.m_action?.destroy()
    this.m_action = pSrc.m_action
    pSrc.m_action = null
    this.m_actionFalse?.destroy()
    this.m_actionFalse = pSrc.m_actionFalse
    pSrc.m_actionFalse = null
  }

  setFrameToEvaluate(frame: number): void { this.m_frameToEvaluateAt = frame }
  incrementConditionCount(): void { this.m_conditionExecutedCount++ }
  addToConditionTime(time: number): void { this.m_conditionTime = fround(this.m_conditionTime + time) }
  setCurTime(time: number): void { this.m_curTime = time }
  setDelayEvalSeconds(delay: number): void { this.m_delayEvaluationSeconds = delay }

  getFrameToEvaluate(): number { return this.m_frameToEvaluateAt }
  getConditionCount(): number { return this.m_conditionExecutedCount }
  getConditionTime(): number { return this.m_conditionTime }
  getCurTime(): number { return this.m_curTime }
  getDelayEvalSeconds(): number { return this.m_delayEvaluationSeconds }

  getName(): string { return this.m_scriptName }
  getComment(): string { return this.m_comment }
  getActionComment(): string { return this.m_actionComment }
  getConditionComment(): string { return this.m_conditionComment }
  hasWarnings(): boolean { return this.m_hasWarnings }
  isActive(): boolean { return this.m_isActive }
  isOneShot(): boolean { return this.m_isOneShot }
  isEasy(): boolean { return this.m_easy }
  isNormal(): boolean { return this.m_normal }
  isHard(): boolean { return this.m_hard }
  isSubroutine(): boolean { return this.m_isSubroutine }
  getNext(): Script | null { return this.m_nextScript }
  getOrCondition(): OrCondition | null { return this.m_condition }
  getAction(): ScriptAction | null { return this.m_action }
  getFalseAction(): ScriptAction | null { return this.m_actionFalse }

  /** Creates the string to display in the scripts dialog box. */
  getUiText(): string {
    let uiText = '*** IF ***\r\n'
    let pOr = this.m_condition
    let count = 0

    while (pOr) {
      let pCond = pOr.getFirstAndCondition()
      if (count > 0) uiText += '  *** OR ***\r\n'
      count = 0
      while (pCond) {
        if (count > 0) uiText += '    *AND* '
        else uiText += '    '
        uiText += pCond.getUiText()
        uiText += '\r\n'
        pCond = pCond.getNext()
        count++
      }
      pOr = pOr.getNextOrCondition()
    }
    uiText += '*** THEN ***\r\n'
    let pAction = this.m_action
    while (pAction) {
      uiText += '  '
      uiText += pAction.getUiText()
      uiText += '\r\n'
      pAction = pAction.getNext()
    }
    pAction = this.m_actionFalse
    if (pAction) {
      uiText += '*** ELSE ***\r\n'
      while (pAction) {
        uiText += '  '
        uiText += pAction.getUiText()
        uiText += '\r\n'
        pAction = pAction.getNext()
      }
    }
    return uiText
  }

  /** Delete pCond from the or condition list. */
  deleteOrCondition(pCond: OrCondition | null): void {
    let pPrev: OrCondition | null = null
    let pCur = this.m_condition
    while (pCond !== pCur) {
      pPrev = pCur
      pCur = pCur!.getNextOrCondition()
    }
    if (pCur === null) return
    if (pPrev) pPrev.setNextOrCondition(pCur.getNextOrCondition())
    else this.m_condition = pCur.getNextOrCondition()
    pCur.setNextOrCondition(null)
    pCur.destroy()
  }

  /** Delete pAct from the action list. */
  deleteAction(pAct: ScriptAction | null): void {
    let pPrev: ScriptAction | null = null
    let pCur = this.m_action
    while (pAct !== pCur) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }
    if (pCur === null) return
    if (pPrev) pPrev.setNextAction(pCur.getNext())
    else this.m_action = pCur.getNext()
    pCur.setNextAction(null)
    pCur.destroy()
  }

  /** Delete pAct from the false action list. */
  deleteFalseAction(pAct: ScriptAction | null): void {
    let pPrev: ScriptAction | null = null
    let pCur = this.m_actionFalse
    while (pAct !== pCur) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }
    if (pCur === null) return
    if (pPrev) pPrev.setNextAction(pCur.getNext())
    else this.m_actionFalse = pCur.getNext()
    pCur.setNextAction(null)
    pCur.destroy()
  }

  static WriteScriptDataChunk(chunkWriter: DataChunkOutput, pScript: Script | null): void {
    while (pScript) {
      chunkWriter.openDataChunk('Script', K_SCRIPT_DATA_VERSION_2)
      chunkWriter.writeAsciiString(pScript.m_scriptName)
      chunkWriter.writeAsciiString(pScript.m_comment)
      chunkWriter.writeAsciiString(pScript.m_conditionComment)
      chunkWriter.writeAsciiString(pScript.m_actionComment)

      chunkWriter.writeByte(pScript.m_isActive ? 1 : 0)
      chunkWriter.writeByte(pScript.m_isOneShot ? 1 : 0)
      chunkWriter.writeByte(pScript.m_easy ? 1 : 0)
      chunkWriter.writeByte(pScript.m_normal ? 1 : 0)
      chunkWriter.writeByte(pScript.m_hard ? 1 : 0)
      chunkWriter.writeByte(pScript.m_isSubroutine ? 1 : 0)
      chunkWriter.writeInt(pScript.m_delayEvaluationSeconds)
      if (pScript.m_condition) OrCondition.WriteOrConditionDataChunk(chunkWriter, pScript.m_condition)
      if (pScript.m_action) ScriptAction.WriteActionDataChunk(chunkWriter, pScript.m_action)
      if (pScript.m_actionFalse) ScriptAction.WriteActionFalseDataChunk(chunkWriter, pScript.m_actionFalse)
      chunkWriter.closeDataChunk()
      pScript = pScript.getNext()
    }
  }

  static ParseScript(file: DataChunkInput, version: number): Script | null {
    const pScript = new Script()

    pScript.m_scriptName = file.readAsciiString()
    pScript.m_comment = file.readAsciiString()
    pScript.m_conditionComment = file.readAsciiString()
    pScript.m_actionComment = file.readAsciiString()

    pScript.m_isActive = file.readByte() !== 0
    pScript.m_isOneShot = file.readByte() !== 0
    pScript.m_easy = file.readByte() !== 0
    pScript.m_normal = file.readByte() !== 0
    pScript.m_hard = file.readByte() !== 0
    pScript.m_isSubroutine = file.readByte() !== 0
    if (version >= K_SCRIPT_DATA_VERSION_2) pScript.m_delayEvaluationSeconds = file.readInt()
    file.registerParser('OrCondition', 'Script', OrCondition.ParseOrConditionDataChunk)
    file.registerParser('ScriptAction', 'Script', ScriptAction.ParseActionDataChunk)
    file.registerParser('ScriptActionFalse', 'Script', ScriptAction.ParseActionFalseDataChunk)
    if (!file.parse(pScript)) return null
    return pScript
  }

  /** read a script chunk in a script list. */
  static ParseScriptFromListDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pList = userData as ScriptList
    const pScript = Script.ParseScript(file, info.version)
    pList.addScript(pScript!, AT_END)
    return true
  }

  /** read a script chunk in a script group. */
  static ParseScriptFromGroupDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pGroup = userData as ScriptGroup
    const pScript = Script.ParseScript(file, info.version)
    pGroup.addScript(pScript!, AT_END)
    return true
  }

  /** Support routine for moving conditions around: the OrCondition that immediately precedes curOr. */
  findPreviousOrCondition(curOr: OrCondition | null): OrCondition | null {
    let myConditions = this.getOrCondition()
    if (myConditions === curOr) return null

    while (myConditions) {
      if (myConditions.getNextOrCondition() === curOr) return myConditions
      myConditions = myConditions.getNextOrCondition()
    }

    return null
  }

  // Support routines for ScriptEngine -
  getConditionTeamName(): string { return this.m_conditionTeamName }
  setConditionTeamName(teamName: string): void { this.m_conditionTeamName = teamName }
}

/** A parameter, in either a condition or an action. */
export class Parameter {
  m_paramType: Parameter_ParameterType
  m_initialized = false
  m_int: number
  m_real = 0
  m_string = ''
  m_coord = new Coord3D()
  m_objectStatus = new ObjectStatusMaskType()

  constructor(type: Parameter_ParameterType, val = 0) {
    this.m_paramType = type
    this.m_int = val
  }

  destroy(): void {}

  /** operator= */
  set(that: Parameter): this {
    this.m_paramType = that.m_paramType
    this.m_initialized = that.m_initialized
    this.m_int = that.m_int
    this.m_real = that.m_real
    this.m_string = that.m_string
    this.m_coord.set(that.m_coord)
    this.m_objectStatus.assign(that.m_objectStatus)
    return this
  }

  setInt(i: number): void { this.m_int = i }
  setReal(r: number): void { this.m_real = r }
  setCoord3D(pLoc: Coord3D): void {
    if (this.m_paramType === Parameter_ParameterType.COORD3D) this.m_coord.set(pLoc)
  }
  setString(s: string): void { this.m_string = s }
  setStatus(objectStatus: ObjectStatusMaskType): void { this.m_objectStatus.set_BitFlags(objectStatus) }

  getInt(): number { return this.m_int }
  getReal(): number { return this.m_real }
  getCoord3D(pLoc: Coord3D): void {
    pLoc.x = pLoc.y = pLoc.z = 0
    if (this.m_paramType === Parameter_ParameterType.COORD3D) pLoc.set(this.m_coord)
  }
  getParameterType(): Parameter_ParameterType { return this.m_paramType }
  /** A copy in the C++, which the conditions of each frame only read. Not to be written to. */
  getStatus(): ObjectStatusMaskType { return this.m_objectStatus }

  friend_setInt(i: number): void { this.m_int = i }
  friend_setReal(r: number): void { this.m_real = r }
  friend_setCoord3D(pLoc: Coord3D): void { this.setCoord3D(pLoc) }
  friend_setString(s: string): void { this.m_string = s }

  qualify(qualifier: string, playerTemplateName: string, newPlayerName: string): void {
    switch (this.m_paramType) {
      case Parameter_ParameterType.SIDE:
        if (this.m_string + qualifier === playerTemplateName) this.m_string = newPlayerName
        break
      case Parameter_ParameterType.TEAM:
        if (this.m_string === THIS_TEAM) break
      // otherwise drop down & qualify.
      case Parameter_ParameterType.SCRIPT:
      case Parameter_ParameterType.COUNTER:
      case Parameter_ParameterType.FLAG:
      case Parameter_ParameterType.SCRIPT_SUBROUTINE:
        this.m_string += qualifier
        break
    }
  }

  getString(): string { return this.m_string }

  getUiText(): string {
    const uiString = this.m_string || '???'

    switch (this.m_paramType) {
      case Parameter_ParameterType.SOUND: return `Sound '${uiString}'`
      case Parameter_ParameterType.SCRIPT: return `Script '${uiString}'`
      case Parameter_ParameterType.TEAM_STATE: return `'${uiString}'`
      case Parameter_ParameterType.SCRIPT_SUBROUTINE: return `Subroutine '${uiString}'`
      case Parameter_ParameterType.ATTACK_PRIORITY_SET: return `Attack priority set '${uiString}'`
      case Parameter_ParameterType.WAYPOINT: return `Waypoint '${uiString}'`
      case Parameter_ParameterType.WAYPOINT_PATH: return `Waypoint Path '${uiString}'`
      case Parameter_ParameterType.TRIGGER_AREA: return ` area '${uiString}'`
      case Parameter_ParameterType.COMMAND_BUTTON: return `Command button: '${uiString}'`
      case Parameter_ParameterType.FONT_NAME: return `Font: '${uiString}'`
      case Parameter_ParameterType.LOCALIZED_TEXT: return `Localized String: '${uiString}'`
      case Parameter_ParameterType.TEXT_STRING: return `String: '${uiString}'`
      case Parameter_ParameterType.TEAM: return `Team '${uiString}'`
      case Parameter_ParameterType.UNIT: return `Unit '${uiString}'`
      case Parameter_ParameterType.BRIDGE: return `Bridge '${uiString}'`
      case Parameter_ParameterType.ANGLE: return format('%.2f degrees', fround(fround(this.m_real * 180) / PI))
      case Parameter_ParameterType.PERCENT: return format('%.2f%%', fround(this.m_real * 100))
      case Parameter_ParameterType.COORD3D: {
        const pos = new Coord3D()
        this.getCoord3D(pos)
        return format('(%.2f,%.2f,%.2f)', pos.x, pos.y, pos.z)
      }
      case Parameter_ParameterType.OBJECT_TYPE: return `'${uiString}'`
      case Parameter_ParameterType.KIND_OF_PARAM:
        if (this.m_int >= KindOfType.KINDOF_FIRST && this.m_int < KindOfType.KINDOF_COUNT) return `Kind is '${KindOfMaskType.getNameFromSingleBit(this.m_int)}'`
        return "Kind is '???'"
      case Parameter_ParameterType.SIDE: return `Player '${uiString}'`
      case Parameter_ParameterType.COUNTER: return `'${uiString}'`
      case Parameter_ParameterType.INT: return ` ${this.m_int} `
      case Parameter_ParameterType.BOOLEAN: return this.m_int ? 'TRUE' : 'FALSE'
      case Parameter_ParameterType.REAL: return format('%.2f', this.m_real)
      case Parameter_ParameterType.FLAG: return `Flag named '${uiString}'`
      case Parameter_ParameterType.COMPARISON:
        switch (this.m_int) {
          case Parameter_LESS_THAN: return 'Less Than'
          case Parameter_LESS_EQUAL: return 'Less Than or Equal'
          case Parameter_EQUAL: return 'Equal To'
          case Parameter_GREATER_EQUAL: return 'Greater Than or Equal To'
          case Parameter_GREATER: return 'Greater Than'
          case Parameter_NOT_EQUAL: return 'Not Equal To'
        }
        return ''
      case Parameter_ParameterType.RELATION:
        switch (this.m_int) {
          case Parameter_REL_ENEMY: return 'Enemy'
          case Parameter_REL_NEUTRAL: return 'Neutral'
          case Parameter_REL_FRIEND: return 'Friend'
        }
        return ''
      case Parameter_ParameterType.AI_MOOD:
        switch (this.m_int) {
          case AttitudeType.AI_SLEEP: return 'Sleep'
          case AttitudeType.AI_PASSIVE: return 'Passive'
          case AttitudeType.AI_NORMAL: return 'Normal'
          case AttitudeType.AI_ALERT: return 'Alert'
          case AttitudeType.AI_AGGRESSIVE: return 'Aggressive'
        }
        return ''
      case Parameter_ParameterType.RADAR_EVENT_TYPE:
        switch (this.m_int) {
          case RadarEventType.RADAR_EVENT_INVALID: return 'Construction'
          case RadarEventType.RADAR_EVENT_CONSTRUCTION: return 'Construction'
          case RadarEventType.RADAR_EVENT_UPGRADE: return 'Upgrade'
          case RadarEventType.RADAR_EVENT_UNDER_ATTACK: return 'Under Attack'
          case RadarEventType.RADAR_EVENT_INFORMATION: return 'Information'
          case RadarEventType.RADAR_EVENT_INFILTRATION: return 'Infiltration'
        }
        return ''
      case Parameter_ParameterType.LEFT_OR_RIGHT:
        switch (this.m_int) {
          case EvacDisposition.EVAC_BURST_FROM_CENTER: return 'normal (burst from center)'
          case EvacDisposition.EVAC_TO_LEFT: return 'left'
          case EvacDisposition.EVAC_TO_RIGHT: return 'right'
        }
        return 'unspecified'
      case Parameter_ParameterType.DIALOG: return `'${uiString}'`
      case Parameter_ParameterType.SKIRMISH_WAYPOINT_PATH: return `'${uiString}'`
      case Parameter_ParameterType.COLOR: return ` R:${(this.m_int & 0x00ff0000) >> 16} G:${(this.m_int & 0x0000ff00) >> 8} B:${this.m_int & 0x000000ff} `
      case Parameter_ParameterType.MUSIC: return `'${uiString}'`
      case Parameter_ParameterType.MOVIE: return `'${uiString}'`
      case Parameter_ParameterType.SPECIAL_POWER: return `Special power '${uiString}'`
      case Parameter_ParameterType.SCIENCE: return `Science '${uiString}'`
      case Parameter_ParameterType.SCIENCE_AVAILABILITY: return `Science availability '${uiString}'`
      case Parameter_ParameterType.UPGRADE: return `Upgrade '${uiString}'`
      case Parameter_ParameterType.COMMANDBUTTON_ABILITY:
      case Parameter_ParameterType.COMMANDBUTTON_ALL_ABILITIES: return `Ability '${uiString}'`
      case Parameter_ParameterType.EMOTICON: return `Emoticon '${uiString}'`
      case Parameter_ParameterType.BOUNDARY: return `Boundary ${BORDER_COLORS[this.m_int % BORDER_COLORS_SIZE]!.m_colorName}`
      case Parameter_ParameterType.BUILDABLE:
        if (this.m_int >= BuildableStatus.BSTATUS_YES && this.m_int < BuildableStatus.BSTATUS_NUM_TYPES) return `Buildable (${BuildableStatusNames[this.m_int - BuildableStatus.BSTATUS_YES]})`
        return 'Buildable (???)'
      case Parameter_ParameterType.SURFACES_ALLOWED:
        if (this.m_int > 0 && this.m_int <= 3) return `Surfaces Allowed: ${Surfaces[this.m_int - 1]}`
        return 'Surfaces Allowed: ???'
      case Parameter_ParameterType.SHAKE_INTENSITY:
        if (this.m_int > 0 && this.m_int < View_CameraShakeType.SHAKE_COUNT) return `Shake Intensity: ${ShakeIntensities[this.m_int]}`
        return 'Shake Intensity: ???'
      case Parameter_ParameterType.OBJECT_STATUS: return `Object Status is '${uiString}'`
      case Parameter_ParameterType.FACTION_NAME: return `Faction Name: ${uiString}`
      case Parameter_ParameterType.OBJECT_TYPE_LIST: return `'${uiString}'`
      case Parameter_ParameterType.REVEALNAME: return `Reveal Name: ${uiString}`
      case Parameter_ParameterType.OBJECT_PANEL_FLAG: return `Object Flag: ${uiString}`
    }
    return ''
  }

  WriteParameter(chunkWriter: DataChunkOutput): void {
    chunkWriter.writeInt(this.m_paramType)
    // To get the proper kindof string stored.
    if (this.m_paramType === Parameter_ParameterType.KIND_OF_PARAM) this.m_string = KindOfMaskType.getNameFromSingleBit(this.m_int) ?? ''
    if (this.m_paramType === Parameter_ParameterType.COORD3D) {
      chunkWriter.writeReal(this.m_coord.x)
      chunkWriter.writeReal(this.m_coord.y)
      chunkWriter.writeReal(this.m_coord.z)
    } else {
      chunkWriter.writeInt(this.m_int)
      chunkWriter.writeReal(this.m_real)
      chunkWriter.writeAsciiString(this.m_string)
    }
  }

  static ReadParameter(file: DataChunkInput): Parameter {
    const pParm = new Parameter(file.readInt() as Parameter_ParameterType)
    pParm.m_initialized = true
    if (pParm.getParameterType() === Parameter_ParameterType.COORD3D) {
      const pos = new Coord3D()
      pos.x = file.readReal()
      pos.y = file.readReal()
      pos.z = file.readReal()
      pParm.setCoord3D(pos)
    } else {
      pParm.m_int = file.readInt()
      pParm.m_real = file.readReal()
      pParm.m_string = file.readAsciiString()
    }

    if (pParm.getParameterType() === Parameter_ParameterType.OBJECT_TYPE) {
      // quick hack to make loading models with "Fundamentalist" switch to "GLA"
      if (pParm.m_string.startsWith('Fundamentalist')) {
        const newName = 'GLA' + pParm.m_string.slice('Fundamentalist'.length)
        pParm.m_string = newName.slice(0, 255)
      }
    }

    if (pParm.getParameterType() === Parameter_ParameterType.UPGRADE) {
      // quick hack to make obsolete capture building upgrades switch to the new one. jba.
      if (
        pParm.m_string === 'Upgrade_AmericaRangerCaptureBuilding' ||
        pParm.m_string === 'Upgrade_ChinaRedguardCaptureBuilding' ||
        pParm.m_string === 'Upgrade_GLARebelCaptureBuilding'
      ) pParm.m_string = 'Upgrade_InfantryCaptureBuilding'
    }

    if (pParm.getParameterType() === Parameter_ParameterType.OBJECT_STATUS) {
      // Need to change the string to an ObjectStatusMaskType
      for (let i = 0; i < ObjectStatusTypes.OBJECT_STATUS_COUNT; ++i) {
        if (!compareNoCase(pParm.m_string, ObjectStatusMaskType.getBitNames()[i]!)) {
          pParm.setStatus(MAKE_OBJECT_STATUS_MASK(i))
          break
        }
      }
    }

    if (pParm.getParameterType() === Parameter_ParameterType.KIND_OF_PARAM) {
      // Need to change the string to an integer
      const kindofNames = KindOfMaskType.getBitNames()
      if (pParm.m_string !== '') {
        let found = false
        for (let i = 0; kindofNames[i]; ++i) {
          if (compareNoCase(pParm.m_string, kindofNames[i]!) === 0) {
            pParm.setInt(i)
            found = true
            break
          }
          // These no longer exist, and the first kind, OBSTACLE, takes their place.
          if (!compareNoCase(pParm.m_string, 'CRUSHER')) {
            pParm.setInt(i)
            found = true
            break
          } else if (!compareNoCase(pParm.m_string, 'CRUSHABLE')) {
            pParm.setInt(i)
            found = true
            break
          } else if (!compareNoCase(pParm.m_string, 'OVERLAPPABLE')) {
            pParm.setInt(i)
            found = true
            break
          } else if (!compareNoCase(pParm.m_string, 'MISSILE')) {
            // MISSILE was split into two kinds -- SMALL_MISSILE and BALLISTIC_MISSILE.
            pParm.m_string = 'SMALL_MISSILE'
            // The C++ compares the name with itself here, so this ends at 0. The outer loop goes on from there and finds SMALL_MISSILE.
            for (i = 0; kindofNames[i]; ++i) {
              if (compareNoCase(pParm.m_string, 'SMALL_MISSILE') === 0) {
                pParm.setInt(i)
                found = true
                break
              }
            }
          }
        }
        if (!found) throw new Error('ERROR_BUG')
      } else {
        if (pParm.m_int < 0 || pParm.m_int >= KindOfType.KINDOF_COUNT) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
        // Seems weird, but this is so WB will load them into the proper format.
        pParm.m_string = kindofNames[pParm.m_int]!
      }
    }

    return pParm
  }
}

/** A condition.  The parameters for a ConditionType are set up in ConditionTemplates created in ScriptEngine::init. */
export class Condition {
  m_conditionType: Condition_ConditionType = Condition_ConditionType.CONDITION_FALSE
  m_numParms = 0
  m_parms: (Parameter | null)[] = new Array(MAX_PARMS).fill(null)
  m_nextAndCondition: Condition | null = null

  m_hasWarnings = 0 // Runtime flag used by the editor only.
  m_customData = 0 // Custom data for cacheing.
  m_customFrame = 0 // Custom frame count for cacheing.

  /** Without a type it is the constructor for reading. */
  constructor(type?: Condition_ConditionType) {
    if (type !== undefined) this.setConditionType(type)
  }

  destroy(): void {
    for (let i = 0; i < this.m_numParms; i++) {
      this.m_parms[i]?.destroy()
      this.m_parms[i] = null
    }
    if (this.m_nextAndCondition) {
      let cur: Condition | null = this.m_nextAndCondition
      let next: Condition | null
      while (cur) {
        next = cur.getNext()
        cur.setNextCondition(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
  }

  duplicate(): Condition {
    const pNew = new Condition(this.m_conditionType)
    for (let i = 0; i < this.m_numParms && i < pNew.m_numParms; i++) pNew.m_parms[i]!.set(this.m_parms[i]!)
    let pLink = this.m_nextAndCondition
    let pCur = pNew
    while (pLink) {
      pCur.m_nextAndCondition = new Condition(pLink.getConditionType())
      pCur = pCur.m_nextAndCondition
      for (let i = 0; i < pLink.m_numParms; i++) pCur.m_parms[i]!.set(pLink.m_parms[i]!)
      pLink = pLink.m_nextAndCondition
    }
    return pNew
  }

  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): Condition {
    const pNew = new Condition(this.m_conditionType)
    for (let i = 0; i < this.m_numParms && i < pNew.m_numParms; i++) {
      pNew.m_parms[i]!.set(this.m_parms[i]!)
      pNew.m_parms[i]!.qualify(qualifier, playerTemplateName, newPlayerName)
    }
    let pLink = this.m_nextAndCondition
    let pCur = pNew
    while (pLink) {
      pCur.m_nextAndCondition = new Condition(pLink.getConditionType())
      pCur = pCur.m_nextAndCondition
      for (let i = 0; i < pLink.m_numParms; i++) {
        pCur.m_parms[i]!.set(pLink.m_parms[i]!)
        pCur.m_parms[i]!.qualify(qualifier, playerTemplateName, newPlayerName)
      }
      pLink = pLink.m_nextAndCondition
    }
    return pNew
  }

  setConditionType(type: Condition_ConditionType): void {
    for (let i = 0; i < this.m_numParms; i++) {
      this.m_parms[i]?.destroy()
      this.m_parms[i] = null
    }
    this.m_conditionType = type
    const pTemplate = G.TheScriptEngine!.getConditionTemplate(this.m_conditionType)!
    this.m_numParms = pTemplate.getNumParameters()
    for (let i = 0; i < this.m_numParms; i++) this.m_parms[i] = new Parameter(pTemplate.getParameterType(i))
  }

  setNextCondition(pScr: Condition | null): void { this.m_nextAndCondition = pScr }
  setWarnings(warnings: boolean): void { this.m_hasWarnings = warnings ? 1 : 0 }
  getConditionType(): Condition_ConditionType { return this.m_conditionType }
  getNext(): Condition | null { return this.m_nextAndCondition }

  getUiText(): string {
    let uiText = ''
    const strings: string[] = new Array(MAX_PARMS).fill('')
    const numStrings = this.getUiStrings(strings)

    if (this.m_hasWarnings) uiText = '[???]'

    for (let i = 0; i < MAX_PARMS; i++) {
      if (i < numStrings) uiText += strings[i]!
      if (i < this.m_numParms) uiText += this.m_parms[i]!.getUiText()
    }

    return uiText
  }

  getParameter(ndx: number): Parameter | null {
    if (ndx >= 0 && ndx < this.m_numParms) return this.m_parms[ndx]!
    return null
  }

  getNumParameters(): number { return this.m_numParms }

  getUiStrings(strings: string[]): number {
    const pTemplate = G.TheScriptEngine!.getConditionTemplate(this.m_conditionType)!
    return pTemplate.getUiStrings(strings)
  }

  hasWarnings(): boolean { return this.m_hasWarnings !== 0 }
  getCustomData(): number { return this.m_customData }
  setCustomData(val: number): void { this.m_customData = val }

  /** The field is unsigned, what goes in and comes out is not. */
  getCustomFrame(): number { return this.m_customFrame | 0 }
  setCustomFrame(val: number): void { this.m_customFrame = val >>> 0 }

  static WriteConditionDataChunk(chunkWriter: DataChunkOutput, pCondition: Condition | null): void {
    while (pCondition) {
      chunkWriter.openDataChunk('Condition', K_SCRIPT_CONDITION_VERSION_4)
      chunkWriter.writeInt(pCondition.m_conditionType)
      const ct = G.TheScriptEngine!.getConditionTemplate(pCondition.m_conditionType)
      if (ct) chunkWriter.writeNameKey(ct.m_internalNameKey)
      else chunkWriter.writeNameKey(NAMEKEY('Bogus'))
      chunkWriter.writeInt(pCondition.m_numParms)
      for (let i = 0; i < pCondition.m_numParms; i++) pCondition.m_parms[i]!.WriteParameter(chunkWriter)
      chunkWriter.closeDataChunk()
      pCondition = pCondition.getNext()
    }
  }

  static ParseConditionDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pCondition = new Condition()
    const pOr = userData as OrCondition
    pCondition.m_conditionType = file.readInt() as Condition_ConditionType
    let ct = G.TheScriptEngine!.getConditionTemplate(pCondition.m_conditionType)
    if (info.version >= K_SCRIPT_CONDITION_VERSION_4) {
      const key = file.readNameKey()
      let match = false
      if (ct && ct.m_internalNameKey === key) match = true
      if (!match) {
        //  name and id don't match.  Find the name
        for (let i = 0; i < Condition_ConditionType.NUM_ITEMS; i++) {
          ct = G.TheScriptEngine!.getConditionTemplate(i)
          if (key === ct!.m_internalNameKey) {
            match = true
            pCondition.m_conditionType = i as Condition_ConditionType
            break
          }
        }
      }
      if (!match) {
        // Invalid script. `ct` stays the last template, and with as many parameters as that one has the condition keeps them below.
        pCondition.m_conditionType = Condition_ConditionType.CONDITION_FALSE
        pCondition.m_numParms = 0
      }
    }
    pCondition.m_numParms = file.readInt()
    if (pCondition.m_numParms < 0 || pCondition.m_numParms > MAX_PARMS) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    for (let i = 0; i < pCondition.m_numParms; i++) pCondition.m_parms[i] = Parameter.ReadParameter(file)

    if (file.getChunkVersion() < K_SCRIPT_CONDITION_VERSION_2) {
      for (let j = 0; j < ParameterChangesVer2.length; ++j) {
        if (pCondition.m_conditionType === ParameterChangesVer2[j]) {
          if (pCondition.m_numParms !== 2) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
          pCondition.m_parms[pCondition.m_numParms] = new Parameter(Parameter_ParameterType.SURFACES_ALLOWED, 3)
          pCondition.m_numParms = 3
          break
        }
      }
    }
    // heal old files.
    switch (pCondition.getConditionType()) {
      case Condition_ConditionType.SKIRMISH_SPECIAL_POWER_READY:
        if (pCondition.m_numParms === 1) {
          pCondition.m_numParms = 2
          pCondition.m_parms[1] = pCondition.m_parms[0]!
          pCondition.m_parms[0] = new Parameter(Parameter_ParameterType.SIDE, 0)
          pCondition.m_parms[0].friend_setString(THIS_PLAYER)
        }
        break
    }
    if (!RTS.GENERALS && ct!.getNumParameters() !== pCondition.getNumParameters()) {
      // Invalid script
      pCondition.m_conditionType = Condition_ConditionType.CONDITION_FALSE
      pCondition.m_numParms = 0
    }
    let pLast = pOr.getFirstAndCondition()
    while (pLast && pLast.getNext()) pLast = pLast.getNext()
    if (pLast) pLast.setNextCondition(pCondition)
    else pOr.setFirstAndCondition(pCondition)
    return true
  }
}

/** Defines the parameters and ui strings used to display a condition or action. */
export class Template {
  m_uiName = 'UNUSED/(placeholder)/placeholder'
  m_uiName2 = ''
  m_internalName = ''
  m_internalNameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_numUiStrings = 0
  m_uiStrings: string[] = new Array(MAX_PARMS).fill('')
  m_numParameters = 0
  m_parameters: Parameter_ParameterType[] = new Array(MAX_PARMS).fill(Parameter_ParameterType.INT)
  m_helpText = ''

  destroy(): void {}

  getName(): string { return this.m_uiName }
  getName2(): string { return this.m_uiName2 }

  getUiStrings(strings: string[]): number {
    for (let i = 0; i < this.m_numUiStrings; i++) strings[i] = this.m_uiStrings[i]!
    return this.m_numUiStrings
  }

  getNumParameters(): number { return this.m_numParameters }

  getParameterType(ndx: number): Parameter_ParameterType {
    if (ndx >= 0 && ndx < this.m_numParameters) return this.m_parameters[ndx]!
    return Parameter_ParameterType.INT
  }
}

export class ConditionTemplate extends Template {}

export class ActionTemplate extends Template {}

/**
 * A script list belongs to a Player. It contains the heads of the the top level scripts, and the script groups.
 * May have one level of hierarchy in the ScriptGroup list.
 */
export class ScriptList extends Snapshot {
  m_firstGroup: ScriptGroup | null = null
  m_firstScript: Script | null = null
  static m_curId = 0
  static s_readLists: (ScriptList | null)[] = new Array(MAX_PLAYER_COUNT).fill(null)
  static s_numInReadList = 0

  /** Note that dtors for groups and script lists delete the whole list, so don't need to traverse here. */
  override destroy(): void {
    if (this.m_firstGroup) {
      this.m_firstGroup.destroy()
      this.m_firstGroup = null
    }
    if (this.m_firstScript) {
      this.m_firstScript.destroy()
      this.m_firstScript = null
    }
    super.destroy()
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // count of scripts here
    let script: Script | null
    const scriptCount = ref(0)
    for (script = this.getScript(); script; script = script.getNext()) scriptCount.value = (scriptCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(scriptCount)

    // all script data here
    for (script = this.getScript(); script; script = script.getNext()) {
      xfer.xferSnapshot(script)
      scriptCount.value = (scriptCount.value - 1) & 0xffff
      if (scriptCount.value === 0) break
    }
    if (scriptCount.value > 0) {
      if (ScriptsFile.s_mtScript === null) ScriptsFile.s_mtScript = new Script()
      while (scriptCount.value) {
        xfer.xferSnapshot(ScriptsFile.s_mtScript)
        scriptCount.value--
      }
    }

    // count of script groups
    let scriptGroup: ScriptGroup | null
    const scriptGroupCount = ref(0)
    for (scriptGroup = this.getScriptGroup(); scriptGroup; scriptGroup = scriptGroup.getNext()) scriptGroupCount.value = (scriptGroupCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(scriptGroupCount)

    // all script group data
    for (scriptGroup = this.getScriptGroup(); scriptGroup; scriptGroup = scriptGroup.getNext()) {
      xfer.xferSnapshot(scriptGroup)
      scriptGroupCount.value = (scriptGroupCount.value - 1) & 0xffff
      if (scriptGroupCount.value === 0) break
    }
    if (scriptGroupCount.value > 0) {
      if (ScriptsFile.s_mtGroup === null) ScriptsFile.s_mtGroup = new ScriptGroup()
      while (scriptGroupCount.value) {
        xfer.xferSnapshot(ScriptsFile.s_mtGroup)
        scriptGroupCount.value--
      }
    }
  }

  override loadPostProcess(): void {}

  /** Checks for empty script lists, and adds some default stuff so you don't get a totally blank screen in the editor. */
  static updateDefaults(): void {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      let pList = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (pList === null) {
        pList = new ScriptList()
        G.TheSidesList!.getSideInfo(i)!.setScriptList(pList)
      }
    }
  }

  /** Deletes any script lists attached to sides.  Used for editor cleanup. */
  static reset(): void {
    if (G.TheSidesList === null) return
    for (let i = 0; i < G.TheSidesList.getNumSides(); i++) {
      const pList = G.TheSidesList.getSideInfo(i)!.getScriptList()
      G.TheSidesList.getSideInfo(i)!.setScriptList(null)
      pList?.destroy()
    }
  }

  static getNextID(): number {
    ScriptList.m_curId++
    return ScriptList.m_curId
  }

  getScriptGroup(): ScriptGroup | null { return this.m_firstGroup }
  getScript(): Script | null { return this.m_firstScript }

  WriteScriptListDataChunk(chunkWriter: DataChunkOutput): void {
    if (this.m_firstScript) Script.WriteScriptDataChunk(chunkWriter, this.m_firstScript)
    if (this.m_firstGroup) ScriptGroup.WriteGroupDataChunk(chunkWriter, this.m_firstGroup)
  }

  static ParseScriptListDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pInfo = userData as TScriptListReadInfo
    if (pInfo.numLists >= MAX_PLAYER_COUNT) return false
    pInfo.readLists[pInfo.numLists] = new ScriptList()
    const cur = pInfo.numLists
    pInfo.numLists++
    file.registerParser('Script', info.label, Script.ParseScriptFromListDataChunk)
    file.registerParser('ScriptGroup', info.label, ScriptGroup.ParseGroupDataChunk)
    return file.parse(pInfo.readLists[cur])
  }

  /** Add a script group to the current list of groups.  Offset to position ndx. */
  addGroup(pGrp: ScriptGroup, ndx: number): void {
    let pPrev: ScriptGroup | null = null
    let pCur = this.m_firstGroup
    while (ndx && pCur) {
      pPrev = pCur
      pCur = pCur.getNext()
      ndx--
    }
    if (pPrev) {
      // Weave into prev link.
      pGrp.setNextGroup(pPrev.getNext())
      pPrev.setNextGroup(pGrp)
    } else {
      // Goes at head of list.
      pGrp.setNextGroup(this.m_firstGroup)
      this.m_firstGroup = pGrp
    }
  }

  /** Add a script to the current list of scripts.  Offset to position ndx. */
  addScript(pScr: Script, ndx: number): void {
    let pPrev: Script | null = null
    let pCur = this.m_firstScript
    while (ndx && pCur) {
      pPrev = pCur
      pCur = pCur.getNext()
      ndx--
    }
    if (pPrev) {
      pScr.setNextScript(pPrev.getNext())
      pPrev.setNextScript(pScr)
    } else {
      pScr.setNextScript(this.m_firstScript)
      this.m_firstScript = pScr
    }
  }

  /** Delete a script from the current list of scripts. */
  deleteScript(pScr: Script | null): void {
    let pPrev: Script | null = null
    let pCur = this.m_firstScript
    while (pCur !== pScr) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }
    if (pCur === null) return

    if (pPrev) pPrev.setNextScript(pCur.getNext()) // unlink from previous script.
    else this.m_firstScript = pCur.getNext() // Unlink from head of list.
    // Clear the link & delete.
    pCur.setNextScript(null)
    pCur.destroy()
  }

  /** Delete a group from the current list of groups. */
  deleteGroup(pGrp: ScriptGroup | null): void {
    let pPrev: ScriptGroup | null = null
    let pCur = this.m_firstGroup
    while (pCur !== pGrp) {
      pPrev = pCur
      pCur = pCur!.getNext()
    }
    if (pCur === null) return
    if (pPrev) pPrev.setNextGroup(pCur.getNext()) // unlink from previous group.
    else this.m_firstGroup = pCur.getNext() // Unlink from head of list.
    // Clear the link & delete.
    pCur.setNextGroup(null)
    pCur.destroy()
  }

  /** Deletes a script list, but not any children. */
  discard(): void {
    this.m_firstGroup = null
    this.m_firstScript = null
    this.destroy()
  }

  /** Creates a full, "deep" copy of scriptlist. */
  duplicate(): ScriptList {
    const pNew = new ScriptList()

    {
      let src = this.m_firstGroup
      let dst: ScriptGroup | null = null
      while (src) {
        const tmp: ScriptGroup = src.duplicate()

        if (dst) dst.setNextGroup(tmp)
        else pNew.m_firstGroup = tmp

        src = src.getNext()
        dst = tmp
      }
    }

    {
      let src = this.m_firstScript
      let dst: Script | null = null
      while (src) {
        const tmp: Script = src.duplicate()

        if (dst) dst.setNextScript(tmp)
        else pNew.m_firstScript = tmp

        src = src.getNext()
        dst = tmp
      }
    }

    return pNew
  }

  /** Creates a full, "deep" copy of scriptlist, adding the qualifier to names. */
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptList {
    const pNew = new ScriptList()

    {
      let src = this.m_firstGroup
      let dst: ScriptGroup | null = null
      while (src) {
        const tmp: ScriptGroup = src.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)

        if (dst) dst.setNextGroup(tmp)
        else pNew.m_firstGroup = tmp

        src = src.getNext()
        dst = tmp
      }
    }

    {
      let src = this.m_firstScript
      let dst: Script | null = null
      while (src) {
        const tmp: Script = src.duplicateAndQualify(qualifier, playerTemplateName, newPlayerName)

        if (dst) dst.setNextScript(tmp)
        else pNew.m_firstScript = tmp

        src = src.getNext()
        dst = tmp
      }
    }

    return pNew
  }

  /** Reads a set of scripts into s_readLists.  Use getReadScripts to access. */
  static ParseScriptsDataChunk(file: DataChunkInput, info: DataChunkInfo, _userData: unknown): boolean {
    file.registerParser('ScriptList', info.label, ScriptList.ParseScriptListDataChunk)
    for (let i = 0; i < ScriptList.s_numInReadList; i++) {
      ScriptList.s_readLists[i]?.destroy()
      ScriptList.s_readLists[i] = null
    }
    const readInfo = new TScriptListReadInfo()
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) readInfo.readLists[i] = null
    readInfo.numLists = 0
    if (file.parse(readInfo)) {
      ScriptList.s_numInReadList = readInfo.numLists
      for (let i = 0; i < ScriptList.s_numInReadList; i++) ScriptList.s_readLists[i] = readInfo.readLists[i]!
      return true
    }
    return false
  }

  static WriteScriptsDataChunk(chunkWriter: DataChunkOutput, scriptLists: (ScriptList | null)[], numLists: number): void {
    chunkWriter.openDataChunk('PlayerScriptsList', K_SCRIPTS_DATA_VERSION_1)
    for (let i = 0; i < numLists; i++) {
      chunkWriter.openDataChunk('ScriptList', K_SCRIPT_LIST_DATA_VERSION_1)
      const scriptList = scriptLists[i]
      if (scriptList) scriptList.WriteScriptListDataChunk(chunkWriter)
      chunkWriter.closeDataChunk()
    }
    chunkWriter.closeDataChunk()
  }

  /** Fills an array of script lists. This can only be called once after scripts are read, and the caller is responsible for deleting the scripts. */
  static getReadScripts(scriptLists: (ScriptList | null)[]): number {
    const count = ScriptList.s_numInReadList
    ScriptList.s_numInReadList = 0
    for (let i = 0; i < count; i++) {
      scriptLists[i] = ScriptList.s_readLists[i]!
      ScriptList.s_readLists[i] = null
    }
    return count
  }
}
