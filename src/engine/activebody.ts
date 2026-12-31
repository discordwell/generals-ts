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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ActiveBody.h. Take this line away when the file is translated.

import { Armor, ArmorSetFlags, ArmorSetType, ArmorTemplateSet, BodyDamageType, BodyModule, BodyModuleData, DamageFX, DamageInfo, DamageInfoInput, DamageType, INI, MaxHealthChangeType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemTemplate, Thing, VeterancyLevel, Xfer, blank, untranslated } from './all.ts'

export class ActiveBodyModuleData extends BodyModuleData {
  m_maxHealth: number = 0
  m_initialHealth: number = 0
  m_subdualDamageCap: number = 0
  m_subdualDamageHealRate: number = 0
  m_subdualDamageHealAmount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BodyModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ActiveBodyModuleData::buildFieldParse') }
}

export class ActiveBody extends BodyModule {
  m_currentHealth: number = 0
  m_prevHealth: number = 0
  m_maxHealth: number = 0
  m_initialHealth: number = 0
  m_currentSubdualDamage: number = 0
  m_curDamageState: BodyDamageType = 0 as BodyDamageType
  m_nextDamageFXTime: number = 0
  m_lastDamageFXDone: DamageType = 0 as DamageType
  m_lastDamageInfo: DamageInfo = blank(() => new DamageInfo())
  m_lastDamageTimestamp: number = 0
  m_lastHealingTimestamp: number = 0
  m_frontCrushed: boolean = false
  m_backCrushed: boolean = false
  m_lastDamageCleared: boolean = false
  m_indestructible: boolean = false
  m_particleSystems: unknown = null
  m_curArmorSetFlags: ArmorSetFlags = null as unknown as ArmorSetFlags
  m_curArmorSet: ArmorTemplateSet | null = null
  m_curArmor: Armor = blank(() => new Armor())
  m_curDamageFX: DamageFX | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BodyModule>)); untranslated('ActiveBody::ActiveBody') }
  override destroy(): void { return untranslated('ActiveBody::~ActiveBody') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ActiveBody::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ActiveBody::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ActiveBody::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ActiveBody::xfer') }
  override loadPostProcess(): void { return untranslated('ActiveBody::loadPostProcess') }
  getActiveBodyModuleData(): ActiveBodyModuleData | null { return untranslated('ActiveBody::getActiveBodyModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ActiveBody::friend_newModuleData') }
  override onDelete(): void { return untranslated('ActiveBody::onDelete') }
  override attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('ActiveBody::attemptDamage') }
  override estimateDamage(damageInfo: DamageInfoInput): number { return untranslated('ActiveBody::estimateDamage') }
  override attemptHealing(damageInfo: DamageInfo | null): void { return untranslated('ActiveBody::attemptHealing') }
  override getHealth(): number { return untranslated('ActiveBody::getHealth') }
  override getDamageState(): BodyDamageType { return untranslated('ActiveBody::getDamageState') }
  override setDamageState(newState: BodyDamageType): void { return untranslated('ActiveBody::setDamageState') }
  override setAflame(setting: boolean): void { return untranslated('ActiveBody::setAflame') }
  override getSubdualDamageHealRate(): number { return untranslated('ActiveBody::getSubdualDamageHealRate') }
  override getSubdualDamageHealAmount(): number { return untranslated('ActiveBody::getSubdualDamageHealAmount') }
  override hasAnySubdualDamage(): boolean { return untranslated('ActiveBody::hasAnySubdualDamage') }
  override getCurrentSubdualDamageAmount(): number { return untranslated('ActiveBody::getCurrentSubdualDamageAmount') }
  override getLastDamageInfo(): DamageInfo | null { return untranslated('ActiveBody::getLastDamageInfo') }
  override getLastDamageTimestamp(): number { return untranslated('ActiveBody::getLastDamageTimestamp') }
  override getLastHealingTimestamp(): number { return untranslated('ActiveBody::getLastHealingTimestamp') }
  override getClearableLastAttacker(): ObjectID { return untranslated('ActiveBody::getClearableLastAttacker') }
  override clearLastAttacker(): void { return untranslated('ActiveBody::clearLastAttacker') }
  override onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback?: boolean): void { return untranslated('ActiveBody::onVeterancyLevelChanged') }
  override setArmorSetFlag(ast: ArmorSetType): void { return untranslated('ActiveBody::setArmorSetFlag') }
  override clearArmorSetFlag(ast: ArmorSetType): void { return untranslated('ActiveBody::clearArmorSetFlag') }
  override testArmorSetFlag(ast: ArmorSetType): boolean { return untranslated('ActiveBody::testArmorSetFlag') }
  override setInitialHealth(initialPercent: number): void { return untranslated('ActiveBody::setInitialHealth') }
  override setMaxHealth(maxHealth: number, healthChangeType?: MaxHealthChangeType): void { return untranslated('ActiveBody::setMaxHealth') }
  override getFrontCrushed(): boolean { return untranslated('ActiveBody::getFrontCrushed') }
  override getBackCrushed(): boolean { return untranslated('ActiveBody::getBackCrushed') }
  override setFrontCrushed(v: boolean): void { return untranslated('ActiveBody::setFrontCrushed') }
  override setBackCrushed(v: boolean): void { return untranslated('ActiveBody::setBackCrushed') }
  override getMaxHealth(): number { return untranslated('ActiveBody::getMaxHealth') }
  override getInitialHealth(): number { return untranslated('ActiveBody::getInitialHealth') }
  override getPreviousHealth(): number { return untranslated('ActiveBody::getPreviousHealth') }
  override setIndestructible(indestructible: boolean): void { return untranslated('ActiveBody::setIndestructible') }
  override isIndestructible(): boolean { return untranslated('ActiveBody::isIndestructible') }
  override internalChangeHealth(delta: number): void { return untranslated('ActiveBody::internalChangeHealth') }
  override evaluateVisualCondition(): void { return untranslated('ActiveBody::evaluateVisualCondition') }
  override updateBodyParticleSystems(): void { return untranslated('ActiveBody::updateBodyParticleSystems') }
  isSubdued(): boolean { return untranslated('ActiveBody::isSubdued') }
  canBeSubdued(): boolean { return untranslated('ActiveBody::canBeSubdued') }
  onSubdualChange(isNowSubdued: boolean): void { return untranslated('ActiveBody::onSubdualChange') }
  validateArmorAndDamageFX(): void { return untranslated('ActiveBody::validateArmorAndDamageFX') }
  doDamageFX(damageInfo: DamageInfo | null): void { return untranslated('ActiveBody::doDamageFX') }
  createParticleSystems(boneBaseName: string, systemTemplate: ParticleSystemTemplate | null, maxSystems: number): void { return untranslated('ActiveBody::createParticleSystems') }
  deleteAllParticleSystems(): void { return untranslated('ActiveBody::deleteAllParticleSystems') }
  setCorrectDamageState(): void { return untranslated('ActiveBody::setCorrectDamageState') }
  shouldRetaliate(obj: Object | null): boolean { return untranslated('ActiveBody::shouldRetaliate') }
  shouldRetaliateAgainstAggressor(obj: Object | null, damager: Object | null): boolean { return untranslated('ActiveBody::shouldRetaliateAgainstAggressor') }
  internalAddSubdualDamage(delta: number): void { return untranslated('ActiveBody::internalAddSubdualDamage') }
}
