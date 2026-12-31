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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CleanupHazardUpdate.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateModule, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class CleanupHazardUpdateModuleData extends ModuleData {
  m_weaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_scanFrames: number = 0
  m_scanRange: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CleanupHazardUpdateModuleData::buildFieldParse') }
}

export class CleanupHazardUpdate extends UpdateModule {
  m_bestTargetID: ObjectID = 0 as ObjectID
  m_inRange: boolean = false
  m_nextScanFrames: number = 0
  m_nextShotAvailableInFrames: number = 0
  m_weaponTemplate: WeaponTemplate | null = null
  m_pos: Coord3D = blank(() => new Coord3D())
  m_moveRange: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('CleanupHazardUpdate::CleanupHazardUpdate') }
  override destroy(): void { return untranslated('CleanupHazardUpdate::~CleanupHazardUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CleanupHazardUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CleanupHazardUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CleanupHazardUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CleanupHazardUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('CleanupHazardUpdate::loadPostProcess') }
  getCleanupHazardUpdateModuleData(): CleanupHazardUpdateModuleData | null { return untranslated('CleanupHazardUpdate::getCleanupHazardUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CleanupHazardUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('CleanupHazardUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('CleanupHazardUpdate::update') }
  scanClosestTarget(): Object | null { return untranslated('CleanupHazardUpdate::scanClosestTarget') }
  fireWhenReady(): void { return untranslated('CleanupHazardUpdate::fireWhenReady') }
  setCleanupAreaParameters(pos: Coord3D | null, range: number): void { return untranslated('CleanupHazardUpdate::setCleanupAreaParameters') }
}
