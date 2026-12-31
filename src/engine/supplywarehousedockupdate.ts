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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SupplyWarehouseDockUpdate.h. Take this line away when the file is translated.

import { DockUpdate, DockUpdateInterface, DockUpdateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class SupplyWarehouseDockUpdateModuleData extends DockUpdateModuleData {
  m_startingBoxesData: number = 0
  m_deleteWhenEmpty: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DockUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SupplyWarehouseDockUpdateModuleData::buildFieldParse') }
}

export class SupplyWarehouseDockUpdate extends DockUpdate {
  m_boxesStored: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DockUpdate>)); untranslated('SupplyWarehouseDockUpdate::SupplyWarehouseDockUpdate') }
  override destroy(): void { return untranslated('SupplyWarehouseDockUpdate::~SupplyWarehouseDockUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SupplyWarehouseDockUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SupplyWarehouseDockUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyWarehouseDockUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyWarehouseDockUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyWarehouseDockUpdate::loadPostProcess') }
  getSupplyWarehouseDockUpdateModuleData(): SupplyWarehouseDockUpdateModuleData | null { return untranslated('SupplyWarehouseDockUpdate::getSupplyWarehouseDockUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SupplyWarehouseDockUpdate::friend_newModuleData') }
  override getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('SupplyWarehouseDockUpdate::getDockUpdateInterface') }
  override setDockCrippled(setting: boolean): void { return untranslated('SupplyWarehouseDockUpdate::setDockCrippled') }
  override action(docker: Object | null, drone?: Object | null): boolean { return untranslated('SupplyWarehouseDockUpdate::action') }
  getBoxesStored(): number { return untranslated('SupplyWarehouseDockUpdate::getBoxesStored') }
  setCashValue(cashValue: number): void { return untranslated('SupplyWarehouseDockUpdate::setCashValue') }
  override onObjectCreated(): void { return untranslated('SupplyWarehouseDockUpdate::onObjectCreated') }
}
