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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PoisonedBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, DeathType, DisabledMaskType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class PoisonedBehaviorModuleData extends UpdateModuleData {
  m_poisonDamageIntervalData: number = 0
  m_poisonDurationData: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PoisonedBehaviorModuleData::buildFieldParse') }
}

export class PoisonedBehavior extends UpdateModule implements DamageModuleInterface {
  m_poisonDamageFrame: number = 0
  m_poisonOverallStopFrame: number = 0
  m_poisonDamageAmount: number = 0
  m_deathType: DeathType = 0 as DeathType
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PoisonedBehavior::PoisonedBehavior') }
  override destroy(): void { return untranslated('PoisonedBehavior::~PoisonedBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PoisonedBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PoisonedBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PoisonedBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PoisonedBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('PoisonedBehavior::loadPostProcess') }
  getPoisonedBehaviorModuleData(): PoisonedBehaviorModuleData | null { return untranslated('PoisonedBehavior::getPoisonedBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PoisonedBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('PoisonedBehavior::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('PoisonedBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('PoisonedBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('PoisonedBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('PoisonedBehavior::onBodyDamageStateChange') }
  override update(): UpdateSleepTime { return untranslated('PoisonedBehavior::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('PoisonedBehavior::getDisabledTypesToProcess') }
  startPoisonedEffects(damageInfo: DamageInfo | null): void { return untranslated('PoisonedBehavior::startPoisonedEffects') }
  stopPoisonedEffects(): void { return untranslated('PoisonedBehavior::stopPoisonedEffects') }
  calcSleepTime(): UpdateSleepTime { return untranslated('PoisonedBehavior::calcSleepTime') }
}
