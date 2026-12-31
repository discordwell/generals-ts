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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/WorkerAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIUpdateInterface, AIUpdateModuleData, type AudioEventRTS, CommandSourceType, Coord3D, DozerAIInterface, DozerBuildSubTask, DozerDockPoint, DozerPrimaryStateMachine, DozerTask, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Player, State, StateMachine, SupplyTruckAIInterface, SupplyTruckStateMachine, Thing, ThingTemplate, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class WorkerStateMachine extends StateMachine {
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('WorkerStateMachine::WorkerStateMachine') }
  override destroy(): void { return untranslated('WorkerStateMachine::~WorkerStateMachine') }
  static supplyTruckSubMachineWantsToEnter(thisState: State | null, userData: void | null): boolean { return untranslated('WorkerStateMachine::supplyTruckSubMachineWantsToEnter') }
  static supplyTruckSubMachineReadyToLeave(thisState: State | null, userData: void | null): boolean { return untranslated('WorkerStateMachine::supplyTruckSubMachineReadyToLeave') }
  override crc(xfer: Xfer | null): void { return untranslated('WorkerStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WorkerStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('WorkerStateMachine::loadPostProcess') }
}

export class WorkerAIUpdateModuleData extends AIUpdateModuleData {
  m_maxBoxesData: number = 0
  m_repairHealthPercentPerSecond: number = 0
  m_boredTime: number = 0
  m_boredRange: number = 0
  m_centerDelay: number = 0
  m_warehouseDelay: number = 0
  m_warehouseScanDistance: number = 0
  m_suppliesDepletedVoice: AudioEventRTS = null as unknown as AudioEventRTS
  m_upgradedSupplyBoost: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('WorkerAIUpdateModuleData::buildFieldParse') }
}

export class WorkerAIInterface {
  exitingSupplyTruckState(): void { return untranslated('WorkerAIInterface::exitingSupplyTruckState = 0') }
}

export class WorkerAIUpdate extends AIUpdateInterface implements DozerAIInterface, SupplyTruckAIInterface, WorkerAIInterface {
  m_task: (WorkerAIUpdate_DozerTaskInfo)[] = Array.from({ length: 3 }, () => blank(() => new WorkerAIUpdate_DozerTaskInfo()))
  m_currentTask: DozerTask = 0 as DozerTask
  m_dockPoint: ((WorkerAIUpdate_DozerDockPointInfo)[])[] = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => blank(() => new WorkerAIUpdate_DozerDockPointInfo())))
  m_buildSubTask: DozerBuildSubTask = 0 as DozerBuildSubTask
  m_numberBoxes: number = 0
  m_preferredDock: ObjectID = 0 as ObjectID
  m_forcePending: boolean = false
  m_isRebuild: boolean = false
  m_forcedBusyPending: boolean = false
  m_workerMachine: WorkerStateMachine | null = null
  m_dozerMachine: DozerPrimaryStateMachine | null = null
  m_supplyTruckStateMachine: SupplyTruckStateMachine | null = null
  m_buildingSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_suppliesDepletedVoice: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('WorkerAIUpdate::WorkerAIUpdate') }
  override destroy(): void { return untranslated('WorkerAIUpdate::~WorkerAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('WorkerAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('WorkerAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('WorkerAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WorkerAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('WorkerAIUpdate::loadPostProcess') }
  getWorkerAIUpdateModuleData(): WorkerAIUpdateModuleData | null { return untranslated('WorkerAIUpdate::getWorkerAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('WorkerAIUpdate::friend_newModuleData') }
  override getDozerAIInterface(): DozerAIInterface | null { return untranslated('WorkerAIUpdate::getDozerAIInterface') }
  override getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return untranslated('WorkerAIUpdate::getSupplyTruckAIInterface') }
  override getWorkerAIInterface(): WorkerAIInterface | null { return untranslated('WorkerAIUpdate::getWorkerAIInterface') }
  override onDelete(): void { return untranslated('WorkerAIUpdate::onDelete') }
  getRepairHealthPerSecond(): number { return untranslated('WorkerAIUpdate::getRepairHealthPerSecond') }
  getBoredTime(): number { return untranslated('WorkerAIUpdate::getBoredTime') }
  getBoredRange(): number { return untranslated('WorkerAIUpdate::getBoredRange') }
  override construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null { return untranslated('WorkerAIUpdate::construct') }
  getMostRecentCommand(): DozerTask { return untranslated('WorkerAIUpdate::getMostRecentCommand') }
  isTaskPending(task: DozerTask): boolean { return untranslated('WorkerAIUpdate::isTaskPending') }
  getTaskTarget(task: DozerTask): ObjectID { return untranslated('WorkerAIUpdate::getTaskTarget') }
  isAnyTaskPending(): boolean { return untranslated('WorkerAIUpdate::isAnyTaskPending') }
  getCurrentTask(): DozerTask { return untranslated('WorkerAIUpdate::getCurrentTask') }
  setCurrentTask(task: DozerTask): void { return untranslated('WorkerAIUpdate::setCurrentTask') }
  getIsRebuild(): boolean { return untranslated('WorkerAIUpdate::getIsRebuild') }
  newTask(task: DozerTask, target: Object | null): void { return untranslated('WorkerAIUpdate::newTask') }
  cancelTask(task: DozerTask): void { return untranslated('WorkerAIUpdate::cancelTask') }
  internalTaskComplete(task: DozerTask): void { return untranslated('WorkerAIUpdate::internalTaskComplete') }
  internalCancelTask(task: DozerTask): void { return untranslated('WorkerAIUpdate::internalCancelTask') }
  internalTaskCompleteOrCancelled(task: DozerTask): void { return untranslated('WorkerAIUpdate::internalTaskCompleteOrCancelled') }
  getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null { return untranslated('WorkerAIUpdate::getDockPoint') }
  setBuildSubTask(subTask: DozerBuildSubTask): void { return untranslated('WorkerAIUpdate::setBuildSubTask') }
  getBuildSubTask(): DozerBuildSubTask { return untranslated('WorkerAIUpdate::getBuildSubTask') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('WorkerAIUpdate::aiDoCommand') }
  getNumberBoxes(): number { return untranslated('WorkerAIUpdate::getNumberBoxes') }
  loseOneBox(): boolean { return untranslated('WorkerAIUpdate::loseOneBox') }
  gainOneBox(remainingStock: number): boolean { return untranslated('WorkerAIUpdate::gainOneBox') }
  isAvailableForSupplying(): boolean { return untranslated('WorkerAIUpdate::isAvailableForSupplying') }
  isCurrentlyFerryingSupplies(): boolean { return untranslated('WorkerAIUpdate::isCurrentlyFerryingSupplies') }
  getWarehouseScanDistance(): number { return untranslated('WorkerAIUpdate::getWarehouseScanDistance') }
  setForceBusyState(v: boolean): void { return untranslated('WorkerAIUpdate::setForceBusyState') }
  isForcedIntoBusyState(): boolean { return untranslated('WorkerAIUpdate::isForcedIntoBusyState') }
  setForceWantingState(v: boolean): void { return untranslated('WorkerAIUpdate::setForceWantingState') }
  isForcedIntoWantingState(): boolean { return untranslated('WorkerAIUpdate::isForcedIntoWantingState') }
  getPreferredDockID(): ObjectID { return untranslated('WorkerAIUpdate::getPreferredDockID') }
  getActionDelayForDock(dock: Object | null): number { return untranslated('WorkerAIUpdate::getActionDelayForDock') }
  isSupplyTruckBrainActiveAndBusy(): boolean { return untranslated('WorkerAIUpdate::isSupplyTruckBrainActiveAndBusy') }
  resetSupplyTruckBrain(): void { return untranslated('WorkerAIUpdate::resetSupplyTruckBrain') }
  resetDozerBrain(): void { return untranslated('WorkerAIUpdate::resetDozerBrain') }
  exitingSupplyTruckState(): void { return untranslated('WorkerAIUpdate::exitingSupplyTruckState') }
  override update(): UpdateSleepTime { return untranslated('WorkerAIUpdate::update') }
  canAcceptNewRepair(obj: Object | null): boolean { return untranslated('WorkerAIUpdate::canAcceptNewRepair') }
  createBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('WorkerAIUpdate::createBridgeScaffolding') }
  removeBridgeScaffolding(bridgeTower: Object | null): void { return untranslated('WorkerAIUpdate::removeBridgeScaffolding') }
  startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void { return untranslated('WorkerAIUpdate::startBuildingSound') }
  finishBuildingSound(): void { return untranslated('WorkerAIUpdate::finishBuildingSound') }
  getUpgradedSupplyBoost(): number { return untranslated('WorkerAIUpdate::getUpgradedSupplyBoost') }
  override privateRepair(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('WorkerAIUpdate::privateRepair') }
  override privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('WorkerAIUpdate::privateResumeConstruction') }
  override privateDock(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('WorkerAIUpdate::privateDock') }
  override privateIdle(cmdSource: CommandSourceType): void { return untranslated('WorkerAIUpdate::privateIdle') }
  createMachines(): void { return untranslated('WorkerAIUpdate::createMachines') }
}

export class WorkerAIUpdate_DozerTaskInfo {
  m_targetObjectID: ObjectID = 0 as ObjectID
  m_taskOrderFrame: number = 0
}

export class WorkerAIUpdate_DozerDockPointInfo {
  valid: boolean = false
  location: Coord3D = blank(() => new Coord3D())
}
