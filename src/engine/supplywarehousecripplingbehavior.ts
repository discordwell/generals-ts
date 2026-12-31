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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SupplyWarehouseCripplingBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class SupplyWarehouseCripplingBehaviorModuleData extends UpdateModuleData {
  m_selfHealSupression: number = 0
  m_selfHealDelay: number = 0
  m_selfHealAmount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SupplyWarehouseCripplingBehaviorModuleData::buildFieldParse') }
}

export class SupplyWarehouseCripplingBehavior extends UpdateModule implements DamageModuleInterface {
  m_healingSupressedUntilFrame: number = 0
  m_nextHealingFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SupplyWarehouseCripplingBehavior::SupplyWarehouseCripplingBehavior') }
  override destroy(): void { return untranslated('SupplyWarehouseCripplingBehavior::~SupplyWarehouseCripplingBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SupplyWarehouseCripplingBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SupplyWarehouseCripplingBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyWarehouseCripplingBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyWarehouseCripplingBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyWarehouseCripplingBehavior::loadPostProcess') }
  getSupplyWarehouseCripplingBehaviorModuleData(): SupplyWarehouseCripplingBehaviorModuleData | null { return untranslated('SupplyWarehouseCripplingBehavior::getSupplyWarehouseCripplingBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SupplyWarehouseCripplingBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('SupplyWarehouseCripplingBehavior::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('SupplyWarehouseCripplingBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('SupplyWarehouseCripplingBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('SupplyWarehouseCripplingBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('SupplyWarehouseCripplingBehavior::onBodyDamageStateChange') }
  override update(): UpdateSleepTime { return untranslated('SupplyWarehouseCripplingBehavior::update') }
  resetSelfHealSupression(): void { return untranslated('SupplyWarehouseCripplingBehavior::resetSelfHealSupression') }
  startCrippledEffects(): void { return untranslated('SupplyWarehouseCripplingBehavior::startCrippledEffects') }
  stopCrippledEffects(): void { return untranslated('SupplyWarehouseCripplingBehavior::stopCrippledEffects') }
}
