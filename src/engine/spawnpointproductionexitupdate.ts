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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpawnPointProductionExitUpdate.h. Take this line away when the file is translated.

import { Coord3D, ExitDoorType, ExitInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, mixin, untranslated } from './all.ts'

export class SpawnPointProductionExitUpdateModuleData extends UpdateModuleData {
  m_spawnPointBoneNameData: string = ''
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpawnPointProductionExitUpdateModuleData::buildFieldParse') }
}

export interface SpawnPointProductionExitUpdate extends ExitInterface {}
export class SpawnPointProductionExitUpdate extends UpdateModule implements ExitInterface {
  m_bonesInitialized: boolean = false
  m_spawnPointCount: number = 0
  m_worldCoordSpawnPoints: (Coord3D)[] = Array.from({ length: 10 }, () => blank(() => new Coord3D()))
  m_worldAngleSpawnPoints: (number)[] = Array.from({ length: 10 }, () => 0)
  m_spawnPointOccupier: (ObjectID)[] = Array.from({ length: 10 }, () => 0 as ObjectID)
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SpawnPointProductionExitUpdate::SpawnPointProductionExitUpdate') }
  override destroy(): void { return untranslated('SpawnPointProductionExitUpdate::~SpawnPointProductionExitUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpawnPointProductionExitUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpawnPointProductionExitUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpawnPointProductionExitUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpawnPointProductionExitUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SpawnPointProductionExitUpdate::loadPostProcess') }
  getSpawnPointProductionExitUpdateModuleData(): SpawnPointProductionExitUpdateModuleData | null { return untranslated('SpawnPointProductionExitUpdate::getSpawnPointProductionExitUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpawnPointProductionExitUpdate::friend_newModuleData') }
  override getUpdateExitInterface(): ExitInterface | null { return untranslated('SpawnPointProductionExitUpdate::getUpdateExitInterface') }
  isExitBusy(): boolean { return untranslated('SpawnPointProductionExitUpdate::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('SpawnPointProductionExitUpdate::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('SpawnPointProductionExitUpdate::exitObjectViaDoor') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('SpawnPointProductionExitUpdate::unreserveDoorForExit') }
  setRallyPoint(arg0: Coord3D | null): void { return untranslated('SpawnPointProductionExitUpdate::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('SpawnPointProductionExitUpdate::getRallyPoint') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('SpawnPointProductionExitUpdate::exitObjectByBudding') }
  override update(): UpdateSleepTime { return untranslated('SpawnPointProductionExitUpdate::update') }
  initializeBonePositions(): void { return untranslated('SpawnPointProductionExitUpdate::initializeBonePositions') }
  revalidateOccupiers(): void { return untranslated('SpawnPointProductionExitUpdate::revalidateOccupiers') }
}
mixin(SpawnPointProductionExitUpdate, ExitInterface)
