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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/WeaponBonusUpdate.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponBonusConditionType, Xfer, untranslated } from './all.ts'

export class WeaponBonusUpdateModuleData extends UpdateModuleData {
  m_requiredAffectKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_forbiddenAffectKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_bonusDuration: number = 0
  m_bonusDelay: number = 0
  m_bonusRange: number = 0
  m_bonusConditionType: WeaponBonusConditionType = 0 as WeaponBonusConditionType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('WeaponBonusUpdateModuleData::buildFieldParse') }
}

export class WeaponBonusUpdate extends UpdateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('WeaponBonusUpdate::WeaponBonusUpdate') }
  override destroy(): void { return untranslated('WeaponBonusUpdate::~WeaponBonusUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('WeaponBonusUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('WeaponBonusUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('WeaponBonusUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WeaponBonusUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('WeaponBonusUpdate::loadPostProcess') }
  getWeaponBonusUpdateModuleData(): WeaponBonusUpdateModuleData | null { return untranslated('WeaponBonusUpdate::getWeaponBonusUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('WeaponBonusUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('WeaponBonusUpdate::update') }
}
