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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SubdualDamageHelper.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, NameKeyType, ObjectHelper, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class SubdualDamageHelperModuleData extends ModuleData {

}

export class SubdualDamageHelper extends ObjectHelper {
  m_healingStepCountdown: number = 0
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ObjectHelper>)); untranslated('SubdualDamageHelper::SubdualDamageHelper') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SubdualDamageHelper::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SubdualDamageHelper::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SubdualDamageHelper::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SubdualDamageHelper::xfer') }
  override loadPostProcess(): void { return untranslated('SubdualDamageHelper::loadPostProcess') }
  getSubdualDamageHelperModuleData(): SubdualDamageHelperModuleData | null { return untranslated('SubdualDamageHelper::getSubdualDamageHelperModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SubdualDamageHelper::friend_newModuleData') }
  override destroy(): void { return untranslated('SubdualDamageHelper::~SubdualDamageHelper') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('SubdualDamageHelper::getDisabledTypesToProcess') }
  override update(): UpdateSleepTime { return untranslated('SubdualDamageHelper::update') }
  notifySubdualDamage(amount: number): void { return untranslated('SubdualDamageHelper::notifySubdualDamage') }
}
