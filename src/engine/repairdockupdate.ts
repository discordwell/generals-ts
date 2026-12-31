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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RepairDockUpdate.h. Take this line away when the file is translated.

import { DockUpdate, DockUpdateInterface, DockUpdateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, Xfer, untranslated } from './all.ts'

export class RepairDockUpdateModuleData extends DockUpdateModuleData {
  m_framesForFullHeal: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DockUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RepairDockUpdateModuleData::buildFieldParse') }
}

export class RepairDockUpdate extends DockUpdate {
  m_lastRepair: ObjectID = 0 as ObjectID
  m_healthToAddPerFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DockUpdate>)); untranslated('RepairDockUpdate::RepairDockUpdate') }
  override destroy(): void { return untranslated('RepairDockUpdate::~RepairDockUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RepairDockUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RepairDockUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RepairDockUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RepairDockUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('RepairDockUpdate::loadPostProcess') }
  getRepairDockUpdateModuleData(): RepairDockUpdateModuleData | null { return untranslated('RepairDockUpdate::getRepairDockUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RepairDockUpdate::friend_newModuleData') }
  override getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('RepairDockUpdate::getDockUpdateInterface') }
  override action(docker: Object | null, drone?: Object | null): boolean { return untranslated('RepairDockUpdate::action') }
  override isRallyPointAfterDockType(): boolean { return untranslated('RepairDockUpdate::isRallyPointAfterDockType') }
}
