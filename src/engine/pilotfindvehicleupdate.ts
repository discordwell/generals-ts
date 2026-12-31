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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PilotFindVehicleUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class PilotFindVehicleUpdateModuleData extends ModuleData {
  m_scanFrames: number = 0
  m_scanRange: number = 0
  m_minHealth: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PilotFindVehicleUpdateModuleData::buildFieldParse') }
}

export class PilotFindVehicleUpdate extends UpdateModule {
  m_didMoveToBase: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PilotFindVehicleUpdate::PilotFindVehicleUpdate') }
  override destroy(): void { return untranslated('PilotFindVehicleUpdate::~PilotFindVehicleUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PilotFindVehicleUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PilotFindVehicleUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PilotFindVehicleUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PilotFindVehicleUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('PilotFindVehicleUpdate::loadPostProcess') }
  getPilotFindVehicleUpdateModuleData(): PilotFindVehicleUpdateModuleData | null { return untranslated('PilotFindVehicleUpdate::getPilotFindVehicleUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PilotFindVehicleUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('PilotFindVehicleUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('PilotFindVehicleUpdate::update') }
  scanClosestTarget(): Object | null { return untranslated('PilotFindVehicleUpdate::scanClosestTarget') }
}
