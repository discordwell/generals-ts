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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RailedTransportDockUpdate.h. Take this line away when the file is translated.

import { DockUpdate, DockUpdateInterface, DockUpdateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class RailedTransportDockUpdateModuleData extends DockUpdateModuleData {
  m_pullInsideDurationInFrames: number = 0
  m_pushOutsideDurationInFrames: number = 0
  m_toleranceDistance: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DockUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RailedTransportDockUpdateModuleData::buildFieldParse') }
}

export class RailedTransportDockUpdateInterface {
  isLoadingOrUnloading(): boolean { return untranslated('RailedTransportDockUpdateInterface::isLoadingOrUnloading = 0') }
  unloadAll(): void { return untranslated('RailedTransportDockUpdateInterface::unloadAll = 0') }
  unloadSingleObject(obj: Object | null): void { return untranslated('RailedTransportDockUpdateInterface::unloadSingleObject = 0') }
}

export class RailedTransportDockUpdate extends DockUpdate implements RailedTransportDockUpdateInterface {
  m_dockingObjectID: ObjectID = 0 as ObjectID
  m_pullInsideDistancePerFrame: number = 0
  m_unloadingObjectID: ObjectID = 0 as ObjectID
  m_pushOutsideDistancePerFrame: number = 0
  m_unloadCount: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DockUpdate>)); untranslated('RailedTransportDockUpdate::RailedTransportDockUpdate') }
  override destroy(): void { return untranslated('RailedTransportDockUpdate::~RailedTransportDockUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RailedTransportDockUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RailedTransportDockUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RailedTransportDockUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RailedTransportDockUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('RailedTransportDockUpdate::loadPostProcess') }
  getRailedTransportDockUpdateModuleData(): RailedTransportDockUpdateModuleData | null { return untranslated('RailedTransportDockUpdate::getRailedTransportDockUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RailedTransportDockUpdate::friend_newModuleData') }
  override getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null { return untranslated('RailedTransportDockUpdate::getRailedTransportDockUpdateInterface') }
  override update(): UpdateSleepTime { return untranslated('RailedTransportDockUpdate::update') }
  override getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('RailedTransportDockUpdate::getDockUpdateInterface') }
  override action(docker: Object | null, drone?: Object | null): boolean { return untranslated('RailedTransportDockUpdate::action') }
  override isClearToEnter(docker: Object | null): boolean { return untranslated('RailedTransportDockUpdate::isClearToEnter') }
  isLoadingOrUnloading(): boolean { return untranslated('RailedTransportDockUpdate::isLoadingOrUnloading') }
  unloadAll(): void { return untranslated('RailedTransportDockUpdate::unloadAll') }
  unloadSingleObject(obj: Object | null): void { return untranslated('RailedTransportDockUpdate::unloadSingleObject') }
  doPullInDocking(): void { return untranslated('RailedTransportDockUpdate::doPullInDocking') }
  doPushOutDocking(): void { return untranslated('RailedTransportDockUpdate::doPushOutDocking') }
  unloadNext(): void { return untranslated('RailedTransportDockUpdate::unloadNext') }
}
