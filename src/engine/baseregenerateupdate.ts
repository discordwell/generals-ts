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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BaseRegenerateUpdate.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, DisabledMaskType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class BaseRegenerateUpdateModuleData extends UpdateModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BaseRegenerateUpdateModuleData::buildFieldParse') }
}

export class BaseRegenerateUpdate extends UpdateModule implements DamageModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('BaseRegenerateUpdate::BaseRegenerateUpdate') }
  override destroy(): void { return untranslated('BaseRegenerateUpdate::~BaseRegenerateUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BaseRegenerateUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BaseRegenerateUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BaseRegenerateUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BaseRegenerateUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('BaseRegenerateUpdate::loadPostProcess') }
  getBaseRegenerateUpdateModuleData(): BaseRegenerateUpdateModuleData | null { return untranslated('BaseRegenerateUpdate::getBaseRegenerateUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BaseRegenerateUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('BaseRegenerateUpdate::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('BaseRegenerateUpdate::getDamage') }
  override update(): UpdateSleepTime { return untranslated('BaseRegenerateUpdate::update') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('BaseRegenerateUpdate::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('BaseRegenerateUpdate::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('BaseRegenerateUpdate::onBodyDamageStateChange') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('BaseRegenerateUpdate::getDisabledTypesToProcess') }
}
