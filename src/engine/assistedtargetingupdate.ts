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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AssistedTargetingUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponSlotType, Xfer, untranslated } from './all.ts'

export class AssistedTargetingUpdateModuleData extends UpdateModuleData {
  m_clipSize: number = 0
  m_weaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_laserFromAssistedName: string = ''
  m_laserToTargetName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AssistedTargetingUpdateModuleData::buildFieldParse') }
}

export class AssistedTargetingUpdate extends UpdateModule {
  m_laserFromAssisted: ThingTemplate | null = null
  m_laserToTarget: ThingTemplate | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('AssistedTargetingUpdate::AssistedTargetingUpdate') }
  override destroy(): void { return untranslated('AssistedTargetingUpdate::~AssistedTargetingUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AssistedTargetingUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AssistedTargetingUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('AssistedTargetingUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AssistedTargetingUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('AssistedTargetingUpdate::loadPostProcess') }
  getAssistedTargetingUpdateModuleData(): AssistedTargetingUpdateModuleData | null { return untranslated('AssistedTargetingUpdate::getAssistedTargetingUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AssistedTargetingUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('AssistedTargetingUpdate::update') }
  isFreeToAssist(): boolean { return untranslated('AssistedTargetingUpdate::isFreeToAssist') }
  assistAttack(requestingObject: Object | null, victimObject: Object | null): void { return untranslated('AssistedTargetingUpdate::assistAttack') }
  makeFeedbackLaser(laserTemplate: ThingTemplate | null, from: Object | null, to: Object | null): void { return untranslated('AssistedTargetingUpdate::makeFeedbackLaser') }
}
