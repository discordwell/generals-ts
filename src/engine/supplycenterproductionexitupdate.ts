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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SupplyCenterProductionExitUpdate.h. Take this line away when the file is translated.

import { Coord3D, ExitDoorType, ExitInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, mixin, untranslated } from './all.ts'

export class SupplyCenterProductionExitUpdateModuleData extends UpdateModuleData {
  m_unitCreatePoint: Coord3D = blank(() => new Coord3D())
  m_naturalRallyPoint: Coord3D = blank(() => new Coord3D())
  m_grantTemporaryStealthFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SupplyCenterProductionExitUpdateModuleData::buildFieldParse') }
}

export interface SupplyCenterProductionExitUpdate extends ExitInterface {}
export class SupplyCenterProductionExitUpdate extends UpdateModule implements ExitInterface {
  m_rallyPoint: Coord3D = blank(() => new Coord3D())
  m_rallyPointExists: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SupplyCenterProductionExitUpdate::SupplyCenterProductionExitUpdate') }
  override destroy(): void { return untranslated('SupplyCenterProductionExitUpdate::~SupplyCenterProductionExitUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SupplyCenterProductionExitUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SupplyCenterProductionExitUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyCenterProductionExitUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyCenterProductionExitUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyCenterProductionExitUpdate::loadPostProcess') }
  getSupplyCenterProductionExitUpdateModuleData(): SupplyCenterProductionExitUpdateModuleData | null { return untranslated('SupplyCenterProductionExitUpdate::getSupplyCenterProductionExitUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SupplyCenterProductionExitUpdate::friend_newModuleData') }
  override getUpdateExitInterface(): ExitInterface | null { return untranslated('SupplyCenterProductionExitUpdate::getUpdateExitInterface') }
  isExitBusy(): boolean { return untranslated('SupplyCenterProductionExitUpdate::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('SupplyCenterProductionExitUpdate::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('SupplyCenterProductionExitUpdate::exitObjectViaDoor') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('SupplyCenterProductionExitUpdate::unreserveDoorForExit') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('SupplyCenterProductionExitUpdate::exitObjectByBudding') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('SupplyCenterProductionExitUpdate::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('SupplyCenterProductionExitUpdate::getRallyPoint') }
  getExitPosition(exitPosition: Coord3D): boolean { return untranslated('SupplyCenterProductionExitUpdate::getExitPosition') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('SupplyCenterProductionExitUpdate::getNaturalRallyPoint') }
  override update(): UpdateSleepTime { return untranslated('SupplyCenterProductionExitUpdate::update') }
}
mixin(SupplyCenterProductionExitUpdate, ExitInterface)
