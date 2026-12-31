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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/QueueProductionExitUpdate.h. Take this line away when the file is translated.

import { Coord3D, ExitDoorType, ExitInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, mixin, untranslated } from './all.ts'

export class QueueProductionExitUpdateModuleData extends UpdateModuleData {
  m_unitCreatePoint: Coord3D = blank(() => new Coord3D())
  m_naturalRallyPoint: Coord3D = blank(() => new Coord3D())
  m_exitDelayData: number = 0
  m_allowAirborneCreationData: boolean = false
  m_initialBurst: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('QueueProductionExitUpdateModuleData::buildFieldParse') }
}

export interface QueueProductionExitUpdate extends ExitInterface {}
export class QueueProductionExitUpdate extends UpdateModule implements ExitInterface {
  m_currentDelay: number = 0
  m_rallyPoint: Coord3D = blank(() => new Coord3D())
  m_rallyPointExists: boolean = false
  m_creationClearDistance: number = 0
  m_currentBurstCount: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('QueueProductionExitUpdate::QueueProductionExitUpdate') }
  override destroy(): void { return untranslated('QueueProductionExitUpdate::~QueueProductionExitUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('QueueProductionExitUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('QueueProductionExitUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('QueueProductionExitUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('QueueProductionExitUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('QueueProductionExitUpdate::loadPostProcess') }
  getQueueProductionExitUpdateModuleData(): QueueProductionExitUpdateModuleData | null { return untranslated('QueueProductionExitUpdate::getQueueProductionExitUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('QueueProductionExitUpdate::friend_newModuleData') }
  override getUpdateExitInterface(): ExitInterface | null { return untranslated('QueueProductionExitUpdate::getUpdateExitInterface') }
  isExitBusy(): boolean { return untranslated('QueueProductionExitUpdate::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('QueueProductionExitUpdate::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('QueueProductionExitUpdate::exitObjectViaDoor') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('QueueProductionExitUpdate::exitObjectByBudding') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('QueueProductionExitUpdate::unreserveDoorForExit') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('QueueProductionExitUpdate::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('QueueProductionExitUpdate::getRallyPoint') }
  getExitPosition(exitPosition: Coord3D): boolean { return untranslated('QueueProductionExitUpdate::getExitPosition') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('QueueProductionExitUpdate::getNaturalRallyPoint') }
  override update(): UpdateSleepTime { return untranslated('QueueProductionExitUpdate::update') }
  isFreeToExit(): boolean { return untranslated('QueueProductionExitUpdate::isFreeToExit') }
}
mixin(QueueProductionExitUpdate, ExitInterface)
