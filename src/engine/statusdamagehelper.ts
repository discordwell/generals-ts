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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StatusDamageHelper.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, NameKeyType, ObjectHelper, ObjectStatusTypes, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class StatusDamageHelperModuleData extends ModuleData {

}

export class StatusDamageHelper extends ObjectHelper {
  m_statusToHeal: ObjectStatusTypes = 0 as ObjectStatusTypes
  m_frameToHeal: number = 0
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ObjectHelper>)); untranslated('StatusDamageHelper::StatusDamageHelper') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StatusDamageHelper::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StatusDamageHelper::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StatusDamageHelper::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StatusDamageHelper::xfer') }
  override loadPostProcess(): void { return untranslated('StatusDamageHelper::loadPostProcess') }
  getStatusDamageHelperModuleData(): StatusDamageHelperModuleData | null { return untranslated('StatusDamageHelper::getStatusDamageHelperModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StatusDamageHelper::friend_newModuleData') }
  override destroy(): void { return untranslated('StatusDamageHelper::~StatusDamageHelper') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('StatusDamageHelper::getDisabledTypesToProcess') }
  override update(): UpdateSleepTime { return untranslated('StatusDamageHelper::update') }
  doStatusDamage(status: ObjectStatusTypes, duration: number): void { return untranslated('StatusDamageHelper::doStatusDamage') }
  clearStatusCondition(): void { return untranslated('StatusDamageHelper::clearStatusCondition') }
}
