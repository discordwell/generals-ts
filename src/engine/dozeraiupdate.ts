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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DozerAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIUpdateInterface, AIUpdateModuleData, type AudioEventRTS, CommandSourceType, Coord3D, DozerBuildSubTask, DozerDockPoint, DozerTask, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Player, State, StateMachine, Thing, ThingTemplate, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class DozerPrimaryStateMachine extends StateMachine {
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('DozerPrimaryStateMachine::DozerPrimaryStateMachine') }
  override destroy(): void { return untranslated('DozerPrimaryStateMachine::~DozerPrimaryStateMachine') }
  static isBuildMostImportant(thisState: State | null, userData: void | null): boolean { return untranslated('DozerPrimaryStateMachine::isBuildMostImportant') }
  static isRepairMostImportant(thisState: State | null, userData: void | null): boolean { return untranslated('DozerPrimaryStateMachine::isRepairMostImportant') }
  static isFortifyMostImportant(thisState: State | null, userData: void | null): boolean { return untranslated('DozerPrimaryStateMachine::isFortifyMostImportant') }
  override crc(xfer: Xfer | null): void { return untranslated('DozerPrimaryStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DozerPrimaryStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('DozerPrimaryStateMachine::loadPostProcess') }
}

export class DozerAIInterface {
  onDelete(): void { return untranslated('DozerAIInterface::onDelete = 0') }
  getRepairHealthPerSecond(): number { return untranslated('DozerAIInterface::getRepairHealthPerSecond = 0') }
  getBoredTime(): number { return untranslated('DozerAIInterface::getBoredTime = 0') }
  getBoredRange(): number { return untranslated('DozerAIInterface::getBoredRange = 0') }
  construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return untranslated('DozerAIInterface::construct = 0') }
  getMostRecentCommand(): DozerTask { return untranslated('DozerAIInterface::getMostRecentCommand = 0') }
  isTaskPending(task: DozerTask): boolean { return untranslated('DozerAIInterface::isTaskPending = 0') }
  getTaskTarget(task: DozerTask): ObjectID { return untranslated('DozerAIInterface::getTaskTarget = 0') }
  isAnyTaskPending(): boolean { return untranslated('DozerAIInterface::isAnyTaskPending = 0') }
  getCurrentTask(): DozerTask { return untranslated('DozerAIInterface::getCurrentTask = 0') }
  setCurrentTask(task: DozerTask): void { return untranslated('DozerAIInterface::setCurrentTask = 0') }
  getIsRebuild(): boolean { return untranslated('DozerAIInterface::getIsRebuild = 0') }
  newTask(task: DozerTask, target: Object | null): void { return untranslated('DozerAIInterface::newTask = 0') }
  cancelTask(task: DozerTask): void { return untranslated('DozerAIInterface::cancelTask = 0') }
  internalTaskComplete(task: DozerTask): void { return untranslated('DozerAIInterface::internalTaskComplete = 0') }
  internalCancelTask(task: DozerTask): void { return untranslated('DozerAIInterface::internalCancelTask = 0') }
  internalTaskCompleteOrCancelled(task: DozerTask): void { return untranslated('DozerAIInterface::internalTaskCompleteOrCancelled = 0') }
  getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null { return untranslated('DozerAIInterface::getDockPoint = 0') }
  setBuildSubTask(subTask: DozerBuildSubTask): void { return untranslated('DozerAIInterface::setBuildSubTask = 0') }
  getBuildSubTask(): DozerBuildSubTask { return untranslated('DozerAIInterface::getBuildSubTask = 0') }
  canAcceptNewRepair(obj: Object | null): boolean { return untranslated('DozerAIInterface::canAcceptNewRepair = 0') }
  createBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('DozerAIInterface::createBridgeScaffolding = 0') }
  removeBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('DozerAIInterface::removeBridgeScaffolding = 0') }
  startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void { return untranslated('DozerAIInterface::startBuildingSound = 0') }
  finishBuildingSound(): void { return untranslated('DozerAIInterface::finishBuildingSound = 0') }
}

export class DozerAIUpdateModuleData extends AIUpdateModuleData {
  m_repairHealthPercentPerSecond: number = 0
  m_boredTime: number = 0
  m_boredRange: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DozerAIUpdateModuleData::buildFieldParse') }
}

export class DozerAIUpdate extends AIUpdateInterface implements DozerAIInterface {
  m_task: (DozerAIUpdate_DozerTaskInfo)[] = Array.from({ length: 3 }, () => blank(() => new DozerAIUpdate_DozerTaskInfo()))
  m_dozerMachine: DozerPrimaryStateMachine | null = null
  m_currentTask: DozerTask = 0 as DozerTask
  m_buildingSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_isRebuild: boolean = false
  m_dockPoint: ((DozerAIUpdate_DozerDockPointInfo)[])[] = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => blank(() => new DozerAIUpdate_DozerDockPointInfo())))
  m_buildSubTask: DozerBuildSubTask = 0 as DozerBuildSubTask
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('DozerAIUpdate::DozerAIUpdate') }
  override destroy(): void { return untranslated('DozerAIUpdate::~DozerAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DozerAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DozerAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DozerAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DozerAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DozerAIUpdate::loadPostProcess') }
  getDozerAIUpdateModuleData(): DozerAIUpdateModuleData | null { return untranslated('DozerAIUpdate::getDozerAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DozerAIUpdate::friend_newModuleData') }
  static findGoodBuildOrRepairPosition(me: Object | null, target: Object | null, positionOut: Coord3D): boolean { return untranslated('DozerAIUpdate::findGoodBuildOrRepairPosition') }
  static findGoodBuildOrRepairPositionAndTarget(me: Object | null, target: Object | null, positionOut: Coord3D): Object | null { return untranslated('DozerAIUpdate::findGoodBuildOrRepairPositionAndTarget') }
  override getDozerAIInterface(): DozerAIInterface | null { return untranslated('DozerAIUpdate::getDozerAIInterface') }
  override onDelete(): void { return untranslated('DozerAIUpdate::onDelete') }
  getRepairHealthPerSecond(): number { return untranslated('DozerAIUpdate::getRepairHealthPerSecond') }
  getBoredTime(): number { return untranslated('DozerAIUpdate::getBoredTime') }
  getBoredRange(): number { return untranslated('DozerAIUpdate::getBoredRange') }
  override construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return untranslated('DozerAIUpdate::construct') }
  getMostRecentCommand(): DozerTask { return untranslated('DozerAIUpdate::getMostRecentCommand') }
  isTaskPending(task: DozerTask): boolean { return untranslated('DozerAIUpdate::isTaskPending') }
  getTaskTarget(task: DozerTask): ObjectID { return untranslated('DozerAIUpdate::getTaskTarget') }
  isAnyTaskPending(): boolean { return untranslated('DozerAIUpdate::isAnyTaskPending') }
  getCurrentTask(): DozerTask { return untranslated('DozerAIUpdate::getCurrentTask') }
  setCurrentTask(task: DozerTask): void { return untranslated('DozerAIUpdate::setCurrentTask') }
  getIsRebuild(): boolean { return untranslated('DozerAIUpdate::getIsRebuild') }
  newTask(task: DozerTask, target: Object | null): void { return untranslated('DozerAIUpdate::newTask') }
  cancelTask(task: DozerTask): void { return untranslated('DozerAIUpdate::cancelTask') }
  internalTaskComplete(task: DozerTask): void { return untranslated('DozerAIUpdate::internalTaskComplete') }
  internalCancelTask(task: DozerTask): void { return untranslated('DozerAIUpdate::internalCancelTask') }
  internalTaskCompleteOrCancelled(task: DozerTask): void { return untranslated('DozerAIUpdate::internalTaskCompleteOrCancelled') }
  getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null { return untranslated('DozerAIUpdate::getDockPoint') }
  setBuildSubTask(subTask: DozerBuildSubTask): void { return untranslated('DozerAIUpdate::setBuildSubTask') }
  getBuildSubTask(): DozerBuildSubTask { return untranslated('DozerAIUpdate::getBuildSubTask') }
  override update(): UpdateSleepTime { return untranslated('DozerAIUpdate::update') }
  canAcceptNewRepair(obj: Object | null): boolean { return untranslated('DozerAIUpdate::canAcceptNewRepair') }
  createBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('DozerAIUpdate::createBridgeScaffolding') }
  removeBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('DozerAIUpdate::removeBridgeScaffolding') }
  startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void { return untranslated('DozerAIUpdate::startBuildingSound') }
  finishBuildingSound(): void { return untranslated('DozerAIUpdate::finishBuildingSound') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('DozerAIUpdate::aiDoCommand') }
  override privateRepair(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('DozerAIUpdate::privateRepair') }
  override privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('DozerAIUpdate::privateResumeConstruction') }
  createMachines(): void { return untranslated('DozerAIUpdate::createMachines') }
}

export class DozerAIUpdate_DozerTaskInfo {
  m_targetObjectID: ObjectID = 0 as ObjectID
  m_taskOrderFrame: number = 0
}

export class DozerAIUpdate_DozerDockPointInfo {
  valid: boolean = false
  location: Coord3D = blank(() => new Coord3D())
}
