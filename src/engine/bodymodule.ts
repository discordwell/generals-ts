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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BodyModule.h. Take this line away when the file is translated.

import { ArmorSetType, BehaviorModule, BehaviorModuleData, BodyDamageType, DamageInfo, DamageInfoInput, MaxHealthChangeType, ModuleData, MultiIniFieldParse, ObjectID, Thing, VeterancyLevel, Xfer, untranslated } from './all.ts'

export class BodyModuleData extends BehaviorModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BodyModuleData::buildFieldParse') }
}

export class BodyModuleInterface {
  attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('BodyModuleInterface::attemptDamage = 0') }
  attemptHealing(healingInfo: DamageInfo | null): void { return untranslated('BodyModuleInterface::attemptHealing = 0') }
  estimateDamage(damageInfo: DamageInfoInput): number { return untranslated('BodyModuleInterface::estimateDamage = 0') }
  getHealth(): number { return untranslated('BodyModuleInterface::getHealth = 0') }
  getMaxHealth(): number { return untranslated('BodyModuleInterface::getMaxHealth = 0') }
  getInitialHealth(): number { return untranslated('BodyModuleInterface::getInitialHealth = 0') }
  getPreviousHealth(): number { return untranslated('BodyModuleInterface::getPreviousHealth = 0') }
  getSubdualDamageHealRate(): number { return untranslated('BodyModuleInterface::getSubdualDamageHealRate = 0') }
  getSubdualDamageHealAmount(): number { return untranslated('BodyModuleInterface::getSubdualDamageHealAmount = 0') }
  hasAnySubdualDamage(): boolean { return untranslated('BodyModuleInterface::hasAnySubdualDamage = 0') }
  getCurrentSubdualDamageAmount(): number { return untranslated('BodyModuleInterface::getCurrentSubdualDamageAmount = 0') }
  getDamageState(): BodyDamageType { return untranslated('BodyModuleInterface::getDamageState = 0') }
  setDamageState(newState: BodyDamageType): void { return untranslated('BodyModuleInterface::setDamageState = 0') }
  setAflame(setting: boolean): void { return untranslated('BodyModuleInterface::setAflame = 0') }
  onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback: boolean): void { return untranslated('BodyModuleInterface::onVeterancyLevelChanged = 0') }
  setArmorSetFlag(ast: ArmorSetType): void { return untranslated('BodyModuleInterface::setArmorSetFlag = 0') }
  clearArmorSetFlag(ast: ArmorSetType): void { return untranslated('BodyModuleInterface::clearArmorSetFlag = 0') }
  testArmorSetFlag(ast: ArmorSetType): boolean { return untranslated('BodyModuleInterface::testArmorSetFlag = 0') }
  getLastDamageInfo(): DamageInfo | null { return untranslated('BodyModuleInterface::getLastDamageInfo = 0') }
  getLastDamageTimestamp(): number { return untranslated('BodyModuleInterface::getLastDamageTimestamp = 0') }
  getLastHealingTimestamp(): number { return untranslated('BodyModuleInterface::getLastHealingTimestamp = 0') }
  getClearableLastAttacker(): ObjectID { return untranslated('BodyModuleInterface::getClearableLastAttacker = 0') }
  clearLastAttacker(): void { return untranslated('BodyModuleInterface::clearLastAttacker = 0') }
  getFrontCrushed(): boolean { return untranslated('BodyModuleInterface::getFrontCrushed = 0') }
  getBackCrushed(): boolean { return untranslated('BodyModuleInterface::getBackCrushed = 0') }
  setInitialHealth(initialPercent: number): void { return untranslated('BodyModuleInterface::setInitialHealth = 0') }
  setMaxHealth(maxHealth: number, healthChangeType?: MaxHealthChangeType): void { return untranslated('BodyModuleInterface::setMaxHealth = 0') }
  setFrontCrushed(v: boolean): void { return untranslated('BodyModuleInterface::setFrontCrushed = 0') }
  setBackCrushed(v: boolean): void { return untranslated('BodyModuleInterface::setBackCrushed = 0') }
  applyDamageScalar(scalar: number): void { return untranslated('BodyModuleInterface::applyDamageScalar = 0') }
  getDamageScalar(): number { return untranslated('BodyModuleInterface::getDamageScalar = 0') }
  internalChangeHealth(delta: number): void { return untranslated('BodyModuleInterface::internalChangeHealth = 0') }
  setIndestructible(indestructible: boolean): void { return untranslated('BodyModuleInterface::setIndestructible = 0') }
  isIndestructible(): boolean { return untranslated('BodyModuleInterface::isIndestructible = 0') }
  evaluateVisualCondition(): void { return untranslated('BodyModuleInterface::evaluateVisualCondition = 0') }
  updateBodyParticleSystems(): void { return untranslated('BodyModuleInterface::updateBodyParticleSystems = 0') }
}

export class BodyModule extends BehaviorModule implements BodyModuleInterface {
  m_damageScalar: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('BodyModule::BodyModule') }
  override destroy(): void { return untranslated('BodyModule::~BodyModule') }
  static override getInterfaceMask(): number { return untranslated('BodyModule::getInterfaceMask') }
  override getBody(): BodyModuleInterface | null { return untranslated('BodyModule::getBody') }
  attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('BodyModule::attemptDamage = 0') }
  attemptHealing(healingInfo: DamageInfo | null): void { return untranslated('BodyModule::attemptHealing = 0') }
  estimateDamage(damageInfo: DamageInfoInput): number { return untranslated('BodyModule::estimateDamage = 0') }
  getHealth(): number { return untranslated('BodyModule::getHealth = 0') }
  getMaxHealth(): number { return untranslated('BodyModule::getMaxHealth') }
  getPreviousHealth(): number { return untranslated('BodyModule::getPreviousHealth') }
  getSubdualDamageHealRate(): number { return untranslated('BodyModule::getSubdualDamageHealRate') }
  getSubdualDamageHealAmount(): number { return untranslated('BodyModule::getSubdualDamageHealAmount') }
  hasAnySubdualDamage(): boolean { return untranslated('BodyModule::hasAnySubdualDamage') }
  getCurrentSubdualDamageAmount(): number { return untranslated('BodyModule::getCurrentSubdualDamageAmount') }
  getInitialHealth(): number { return untranslated('BodyModule::getInitialHealth') }
  getDamageState(): BodyDamageType { return untranslated('BodyModule::getDamageState = 0') }
  setDamageState(newState: BodyDamageType): void { return untranslated('BodyModule::setDamageState = 0') }
  setAflame(setting: boolean): void { return untranslated('BodyModule::setAflame = 0') }
  onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback?: boolean): void { return untranslated('BodyModule::onVeterancyLevelChanged = 0') }
  setArmorSetFlag(ast: ArmorSetType): void { return untranslated('BodyModule::setArmorSetFlag = 0') }
  clearArmorSetFlag(ast: ArmorSetType): void { return untranslated('BodyModule::clearArmorSetFlag = 0') }
  testArmorSetFlag(ast: ArmorSetType): boolean { return untranslated('BodyModule::testArmorSetFlag = 0') }
  getLastDamageInfo(): DamageInfo | null { return untranslated('BodyModule::getLastDamageInfo') }
  getLastDamageTimestamp(): number { return untranslated('BodyModule::getLastDamageTimestamp') }
  getLastHealingTimestamp(): number { return untranslated('BodyModule::getLastHealingTimestamp') }
  getClearableLastAttacker(): ObjectID { return untranslated('BodyModule::getClearableLastAttacker') }
  clearLastAttacker(): void { return untranslated('BodyModule::clearLastAttacker') }
  getFrontCrushed(): boolean { return untranslated('BodyModule::getFrontCrushed') }
  getBackCrushed(): boolean { return untranslated('BodyModule::getBackCrushed') }
  setInitialHealth(initialPercent: number): void { return untranslated('BodyModule::setInitialHealth') }
  setMaxHealth(maxHealth: number, healthChangeType?: MaxHealthChangeType): void { return untranslated('BodyModule::setMaxHealth') }
  setFrontCrushed(v: boolean): void { return untranslated('BodyModule::setFrontCrushed') }
  setBackCrushed(v: boolean): void { return untranslated('BodyModule::setBackCrushed') }
  setIndestructible(indestructible: boolean): void { return untranslated('BodyModule::setIndestructible') }
  isIndestructible(): boolean { return untranslated('BodyModule::isIndestructible') }
  applyDamageScalar(scalar: number): void { return untranslated('BodyModule::applyDamageScalar') }
  getDamageScalar(): number { return untranslated('BodyModule::getDamageScalar') }
  internalChangeHealth(delta: number): void { return untranslated('BodyModule::internalChangeHealth = 0') }
  evaluateVisualCondition(): void { return untranslated('BodyModule::evaluateVisualCondition') }
  updateBodyParticleSystems(): void { return untranslated('BodyModule::updateBodyParticleSystems') }
  override crc(xfer: Xfer | null): void { return untranslated('BodyModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BodyModule::xfer') }
  override loadPostProcess(): void { return untranslated('BodyModule::loadPostProcess') }
}
