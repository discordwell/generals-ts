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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DemoTrapUpdate.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class DemoTrapUpdateModuleData extends ModuleData {
  m_detonationWeaponTemplate: WeaponTemplate | null = null
  m_ignoreKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_manualModeWeaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_detonationWeaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_proximityModeWeaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_triggerDetonationRange: number = 0
  m_scanFrames: number = 0
  m_defaultsToProximityMode: boolean = false
  m_friendlyDetonation: boolean = false
  m_detonateWhenKilled: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DemoTrapUpdateModuleData::buildFieldParse') }
}

export class DemoTrapUpdate extends UpdateModule {
  m_nextScanFrames: number = 0
  m_detonated: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('DemoTrapUpdate::DemoTrapUpdate') }
  override destroy(): void { return untranslated('DemoTrapUpdate::~DemoTrapUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DemoTrapUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DemoTrapUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DemoTrapUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DemoTrapUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DemoTrapUpdate::loadPostProcess') }
  getDemoTrapUpdateModuleData(): DemoTrapUpdateModuleData | null { return untranslated('DemoTrapUpdate::getDemoTrapUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DemoTrapUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('DemoTrapUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('DemoTrapUpdate::update') }
  detonate(): void { return untranslated('DemoTrapUpdate::detonate') }
}
