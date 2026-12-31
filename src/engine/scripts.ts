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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Scripts.h. Take this line away when the file is translated.

import { Condition_ConditionType, Coord3D, DataChunkInfo, DataChunkInput, DataChunkOutput, NameKeyType, ObjectStatusMaskType, Parameter_ParameterType, ScriptAction_ScriptActionType, Snapshot, Xfer, blank, untranslated } from './all.ts'

export class ScriptGroup extends Snapshot {
  m_firstScript: Script | null = null
  m_groupName: string = ''
  m_isGroupActive: boolean = false
  m_isGroupSubroutine: boolean = false
  m_nextGroup: ScriptGroup | null = null
  m_hasWarnings: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('ScriptGroup::~ScriptGroup') }
  override crc(xfer: Xfer | null): void { return untranslated('ScriptGroup::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ScriptGroup::xfer') }
  override loadPostProcess(): void { return untranslated('ScriptGroup::loadPostProcess') }
  duplicate(): ScriptGroup | null { return untranslated('ScriptGroup::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptGroup | null { return untranslated('ScriptGroup::duplicateAndQualify') }
  setName(name: string): void { return untranslated('ScriptGroup::setName') }
  setActive(active: boolean): void { return untranslated('ScriptGroup::setActive') }
  setSubroutine(subr: boolean): void { return untranslated('ScriptGroup::setSubroutine') }
  setWarnings(warnings: boolean): void { return untranslated('ScriptGroup::setWarnings') }
  setNextGroup(pGr: ScriptGroup | null): void { return untranslated('ScriptGroup::setNextGroup') }
  getName(): string { return untranslated('ScriptGroup::getName') }
  isActive(): boolean { return untranslated('ScriptGroup::isActive') }
  isSubroutine(): boolean { return untranslated('ScriptGroup::isSubroutine') }
  hasWarnings(): boolean { return untranslated('ScriptGroup::hasWarnings') }
  getNext(): ScriptGroup | null { return untranslated('ScriptGroup::getNext') }
  getScript(): Script | null { return untranslated('ScriptGroup::getScript') }
  addScript(pScr: Script | null, ndx: number): void { return untranslated('ScriptGroup::addScript') }
  deleteScript(pScr: Script | null): void { return untranslated('ScriptGroup::deleteScript') }
  static WriteGroupDataChunk(chunkWriter: DataChunkOutput, pGroup: ScriptGroup | null): void { return untranslated('ScriptGroup::WriteGroupDataChunk') }
  static ParseGroupDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('ScriptGroup::ParseGroupDataChunk') }
}

export class OrCondition {
  m_nextOr: OrCondition | null = null
  m_firstAnd: Condition | null = null
  constructor() {  }
  destroy(): void { return untranslated('OrCondition::~OrCondition') }
  duplicate(): OrCondition | null { return untranslated('OrCondition::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): OrCondition | null { return untranslated('OrCondition::duplicateAndQualify') }
  setNextOrCondition(pOr: OrCondition | null): void { return untranslated('OrCondition::setNextOrCondition') }
  setFirstAndCondition(pAnd: Condition | null): void { return untranslated('OrCondition::setFirstAndCondition') }
  getNextOrCondition(): OrCondition | null { return untranslated('OrCondition::getNextOrCondition') }
  getFirstAndCondition(): Condition | null { return untranslated('OrCondition::getFirstAndCondition') }
  removeCondition(pCond: Condition | null): Condition | null { return untranslated('OrCondition::removeCondition') }
  deleteCondition(pCond: Condition | null): void { return untranslated('OrCondition::deleteCondition') }
  static WriteOrConditionDataChunk(chunkWriter: DataChunkOutput, pCondition: OrCondition | null): void { return untranslated('OrCondition::WriteOrConditionDataChunk') }
  static ParseOrConditionDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('OrCondition::ParseOrConditionDataChunk') }
  findPreviousCondition(curCond: Condition | null): Condition | null { return untranslated('OrCondition::findPreviousCondition') }
}

export class ScriptAction {
  m_actionType: ScriptAction_ScriptActionType = 0 as ScriptAction_ScriptActionType
  m_numParms: number = 0
  m_parms: (Parameter | null)[] = Array.from({ length: 12 }, () => null)
  m_nextAction: ScriptAction | null = null
  m_hasWarnings: boolean = false
  /** The C++ has others: () */
  constructor(type: ScriptAction_ScriptActionType) { untranslated('ScriptAction::ScriptAction') }
  destroy(): void { return untranslated('ScriptAction::~ScriptAction') }
  duplicate(): ScriptAction | null { return untranslated('ScriptAction::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptAction | null { return untranslated('ScriptAction::duplicateAndQualify') }
  setActionType(type: ScriptAction_ScriptActionType): void { return untranslated('ScriptAction::setActionType') }
  setNextAction(pAct: ScriptAction | null): void { return untranslated('ScriptAction::setNextAction') }
  setWarnings(warnings: boolean): void { return untranslated('ScriptAction::setWarnings') }
  getActionType(): ScriptAction_ScriptActionType { return untranslated('ScriptAction::getActionType') }
  getNext(): ScriptAction | null { return untranslated('ScriptAction::getNext') }
  getUiText(): string { return untranslated('ScriptAction::getUiText') }
  getParameter(ndx: number): Parameter | null { return untranslated('ScriptAction::getParameter') }
  hasWarnings(): boolean { return untranslated('ScriptAction::hasWarnings') }
  getNumParameters(): number { return untranslated('ScriptAction::getNumParameters') }
  getUiStrings(strings: string | null): number { return untranslated('ScriptAction::getUiStrings') }
  static WriteActionDataChunk(chunkWriter: DataChunkOutput, pAct: ScriptAction | null): void { return untranslated('ScriptAction::WriteActionDataChunk') }
  static ParseActionDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('ScriptAction::ParseActionDataChunk') }
  static WriteActionFalseDataChunk(chunkWriter: DataChunkOutput, pAct: ScriptAction | null): void { return untranslated('ScriptAction::WriteActionFalseDataChunk') }
  static ParseActionFalseDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('ScriptAction::ParseActionFalseDataChunk') }
  static ParseAction(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): ScriptAction | null { return untranslated('ScriptAction::ParseAction') }
}

export class Script extends Snapshot {
  m_scriptName: string = ''
  m_comment: string = ''
  m_conditionComment: string = ''
  m_actionComment: string = ''
  m_delayEvaluationSeconds: number = 0
  m_isActive: boolean = false
  m_isOneShot: boolean = false
  m_isSubroutine: boolean = false
  m_easy: boolean = false
  m_normal: boolean = false
  m_hard: boolean = false
  m_condition: OrCondition | null = null
  m_action: ScriptAction | null = null
  m_actionFalse: ScriptAction | null = null
  m_nextScript: Script | null = null
  m_frameToEvaluateAt: number = 0
  m_hasWarnings: boolean = false
  m_conditionTeamName: string = ''
  m_conditionTime: number = 0
  m_curTime: number = 0
  m_conditionExecutedCount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('Script::~Script') }
  override crc(xfer: Xfer | null): void { return untranslated('Script::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Script::xfer') }
  override loadPostProcess(): void { return untranslated('Script::loadPostProcess') }
  duplicate(): Script | null { return untranslated('Script::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): Script | null { return untranslated('Script::duplicateAndQualify') }
  setName(name: string): void { return untranslated('Script::setName') }
  setWarnings(warnings: boolean): void { return untranslated('Script::setWarnings') }
  setComment(comment: string): void { return untranslated('Script::setComment') }
  setActionComment(comment: string): void { return untranslated('Script::setActionComment') }
  setConditionComment(comment: string): void { return untranslated('Script::setConditionComment') }
  setActive(active: boolean): void { return untranslated('Script::setActive') }
  setOneShot(one: boolean): void { return untranslated('Script::setOneShot') }
  setEasy(easy: boolean): void { return untranslated('Script::setEasy') }
  setNormal(normal: boolean): void { return untranslated('Script::setNormal') }
  setHard(hard: boolean): void { return untranslated('Script::setHard') }
  setSubroutine(subr: boolean): void { return untranslated('Script::setSubroutine') }
  setNextScript(pScr: Script | null): void { return untranslated('Script::setNextScript') }
  setOrCondition(pCond: OrCondition | null): void { return untranslated('Script::setOrCondition') }
  setAction(pAction: ScriptAction | null): void { return untranslated('Script::setAction') }
  setFalseAction(pAction: ScriptAction | null): void { return untranslated('Script::setFalseAction') }
  updateFrom(pSrc: Script | null): void { return untranslated('Script::updateFrom') }
  setFrameToEvaluate(frame: number): void { return untranslated('Script::setFrameToEvaluate') }
  incrementConditionCount(): void { return untranslated('Script::incrementConditionCount') }
  addToConditionTime(time: number): void { return untranslated('Script::addToConditionTime') }
  setCurTime(time: number): void { return untranslated('Script::setCurTime') }
  setDelayEvalSeconds(delay: number): void { return untranslated('Script::setDelayEvalSeconds') }
  getFrameToEvaluate(): number { return untranslated('Script::getFrameToEvaluate') }
  getConditionCount(): number { return untranslated('Script::getConditionCount') }
  getConditionTime(): number { return untranslated('Script::getConditionTime') }
  getCurTime(): number { return untranslated('Script::getCurTime') }
  getDelayEvalSeconds(): number { return untranslated('Script::getDelayEvalSeconds') }
  getName(): string { return untranslated('Script::getName') }
  getComment(): string { return untranslated('Script::getComment') }
  getActionComment(): string { return untranslated('Script::getActionComment') }
  getConditionComment(): string { return untranslated('Script::getConditionComment') }
  hasWarnings(): boolean { return untranslated('Script::hasWarnings') }
  isActive(): boolean { return untranslated('Script::isActive') }
  isOneShot(): boolean { return untranslated('Script::isOneShot') }
  isEasy(): boolean { return untranslated('Script::isEasy') }
  isNormal(): boolean { return untranslated('Script::isNormal') }
  isHard(): boolean { return untranslated('Script::isHard') }
  isSubroutine(): boolean { return untranslated('Script::isSubroutine') }
  getNext(): Script | null { return untranslated('Script::getNext') }
  getOrCondition(): OrCondition | null { return untranslated('Script::getOrCondition') }
  getAction(): ScriptAction | null { return untranslated('Script::getAction') }
  getFalseAction(): ScriptAction | null { return untranslated('Script::getFalseAction') }
  getUiText(): string { return untranslated('Script::getUiText') }
  deleteOrCondition(pCond: OrCondition | null): void { return untranslated('Script::deleteOrCondition') }
  deleteAction(pAct: ScriptAction | null): void { return untranslated('Script::deleteAction') }
  deleteFalseAction(pAct: ScriptAction | null): void { return untranslated('Script::deleteFalseAction') }
  static WriteScriptDataChunk(chunkWriter: DataChunkOutput, pScript: Script | null): void { return untranslated('Script::WriteScriptDataChunk') }
  static ParseScript(file: DataChunkInput, version: number): Script | null { return untranslated('Script::ParseScript') }
  static ParseScriptFromListDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('Script::ParseScriptFromListDataChunk') }
  static ParseScriptFromGroupDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('Script::ParseScriptFromGroupDataChunk') }
  findPreviousOrCondition(curOr: OrCondition | null): OrCondition | null { return untranslated('Script::findPreviousOrCondition') }
  getConditionTeamName(): string { return untranslated('Script::getConditionTeamName') }
  setConditionTeamName(teamName: string): void { return untranslated('Script::setConditionTeamName') }
}

export class Parameter {
  m_paramType: Parameter_ParameterType = 0 as Parameter_ParameterType
  m_initialized: boolean = false
  m_int: number = 0
  m_real: number = 0
  m_string: string = ''
  m_coord: Coord3D = blank(() => new Coord3D())
  m_objectStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor(type: Parameter_ParameterType, val?: number) { untranslated('Parameter::Parameter') }
  destroy(): void { return untranslated('Parameter::~Parameter') }
  setInt(i: number): void { return untranslated('Parameter::setInt') }
  setReal(r: number): void { return untranslated('Parameter::setReal') }
  setCoord3D(pLoc: Coord3D | null): void { return untranslated('Parameter::setCoord3D') }
  setString(s: string): void { return untranslated('Parameter::setString') }
  setStatus(objectStatus: ObjectStatusMaskType): void { return untranslated('Parameter::setStatus') }
  getInt(): number { return untranslated('Parameter::getInt') }
  getReal(): number { return untranslated('Parameter::getReal') }
  getCoord3D(pLoc: Coord3D | null): void { return untranslated('Parameter::getCoord3D') }
  getParameterType(): Parameter_ParameterType { return untranslated('Parameter::getParameterType') }
  getStatus(): ObjectStatusMaskType { return untranslated('Parameter::getStatus') }
  friend_setInt(i: number): void { return untranslated('Parameter::friend_setInt') }
  friend_setReal(r: number): void { return untranslated('Parameter::friend_setReal') }
  friend_setCoord3D(pLoc: Coord3D | null): void { return untranslated('Parameter::friend_setCoord3D') }
  friend_setString(s: string): void { return untranslated('Parameter::friend_setString') }
  qualify(qualifier: string, playerTemplateName: string, newPlayerName: string): void { return untranslated('Parameter::qualify') }
  getString(): string { return untranslated('Parameter::getString') }
  getUiText(): string { return untranslated('Parameter::getUiText') }
  WriteParameter(chunkWriter: DataChunkOutput): void { return untranslated('Parameter::WriteParameter') }
  static ReadParameter(file: DataChunkInput): Parameter | null { return untranslated('Parameter::ReadParameter') }
}

export class Condition {
  m_conditionType: Condition_ConditionType = 0 as Condition_ConditionType
  m_numParms: number = 0
  m_parms: (Parameter | null)[] = Array.from({ length: 12 }, () => null)
  m_nextAndCondition: Condition | null = null
  m_hasWarnings: number = 0
  m_customData: number = 0
  m_customFrame: number = 0
  /** The C++ has others: () */
  constructor(type: Condition_ConditionType) { untranslated('Condition::Condition') }
  destroy(): void { return untranslated('Condition::~Condition') }
  duplicate(): Condition | null { return untranslated('Condition::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): Condition | null { return untranslated('Condition::duplicateAndQualify') }
  setConditionType(type: Condition_ConditionType): void { return untranslated('Condition::setConditionType') }
  setNextCondition(pScr: Condition | null): void { return untranslated('Condition::setNextCondition') }
  setWarnings(warnings: boolean): void { return untranslated('Condition::setWarnings') }
  getConditionType(): Condition_ConditionType { return untranslated('Condition::getConditionType') }
  getNext(): Condition | null { return untranslated('Condition::getNext') }
  getUiText(): string { return untranslated('Condition::getUiText') }
  getParameter(ndx: number): Parameter | null { return untranslated('Condition::getParameter') }
  getNumParameters(): number { return untranslated('Condition::getNumParameters') }
  getUiStrings(strings: string | null): number { return untranslated('Condition::getUiStrings') }
  hasWarnings(): boolean { return untranslated('Condition::hasWarnings') }
  getCustomData(): number { return untranslated('Condition::getCustomData') }
  setCustomData(val: number): void { return untranslated('Condition::setCustomData') }
  getCustomFrame(): number { return untranslated('Condition::getCustomFrame') }
  setCustomFrame(val: number): void { return untranslated('Condition::setCustomFrame') }
  static WriteConditionDataChunk(chunkWriter: DataChunkOutput, pCond: Condition | null): void { return untranslated('Condition::WriteConditionDataChunk') }
  static ParseConditionDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('Condition::ParseConditionDataChunk') }
}

export class Template {
  m_uiName: string = ''
  m_uiName2: string = ''
  m_internalName: string = ''
  m_internalNameKey: NameKeyType = 0 as NameKeyType
  m_numUiStrings: number = 0
  m_uiStrings: (string)[] = Array.from({ length: 12 }, () => '')
  m_numParameters: number = 0
  m_parameters: (Parameter_ParameterType)[] = Array.from({ length: 12 }, () => 0 as Parameter_ParameterType)
  m_helpText: string = ''
  constructor() {  }
  destroy(): void { return untranslated('Template::~Template') }
  getName(): string { return untranslated('Template::getName') }
  getName2(): string { return untranslated('Template::getName2') }
  getUiStrings(strings: string | null): number { return untranslated('Template::getUiStrings') }
  getNumParameters(): number { return untranslated('Template::getNumParameters') }
  getParameterType(ndx: number): Parameter_ParameterType { return untranslated('Template::getParameterType') }
}

export class ConditionTemplate extends Template {

}

export class ActionTemplate extends Template {

}

export class ScriptList extends Snapshot {
  m_firstGroup: ScriptGroup | null = null
  m_firstScript: Script | null = null
  static m_curId: number = 0
  static s_readLists: (ScriptList | null)[] = Array.from({ length: 16 }, () => null)
  static s_numInReadList: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('ScriptList::~ScriptList') }
  override crc(xfer: Xfer | null): void { return untranslated('ScriptList::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ScriptList::xfer') }
  override loadPostProcess(): void { return untranslated('ScriptList::loadPostProcess') }
  static updateDefaults(): void { return untranslated('ScriptList::updateDefaults') }
  static reset(): void { return untranslated('ScriptList::reset') }
  static getNextID(): number { return untranslated('ScriptList::getNextID') }
  getScriptGroup(): ScriptGroup | null { return untranslated('ScriptList::getScriptGroup') }
  getScript(): Script | null { return untranslated('ScriptList::getScript') }
  WriteScriptListDataChunk(chunkWriter: DataChunkOutput): void { return untranslated('ScriptList::WriteScriptListDataChunk') }
  static ParseScriptListDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('ScriptList::ParseScriptListDataChunk') }
  addGroup(pGrp: ScriptGroup | null, ndx: number): void { return untranslated('ScriptList::addGroup') }
  addScript(pScr: Script | null, ndx: number): void { return untranslated('ScriptList::addScript') }
  deleteScript(pScr: Script | null): void { return untranslated('ScriptList::deleteScript') }
  deleteGroup(pGrp: ScriptGroup | null): void { return untranslated('ScriptList::deleteGroup') }
  discard(): void { return untranslated('ScriptList::discard') }
  duplicate(): ScriptList | null { return untranslated('ScriptList::duplicate') }
  duplicateAndQualify(qualifier: string, playerTemplateName: string, newPlayerName: string): ScriptList | null { return untranslated('ScriptList::duplicateAndQualify') }
  static ParseScriptsDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('ScriptList::ParseScriptsDataChunk') }
  static WriteScriptsDataChunk(chunkWriter: DataChunkOutput, scriptLists: ScriptList | null, numLists: number): void { return untranslated('ScriptList::WriteScriptsDataChunk') }
  static getReadScripts(scriptLists: ScriptList | null): number { return untranslated('ScriptList::getReadScripts') }
}
