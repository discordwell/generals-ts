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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AutoHealBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, DisabledMaskType, INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ParticleSystemID, ParticleSystemTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Xfer, blank, mixin, untranslated } from './all.ts'

export class AutoHealBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_initiallyActive: boolean = false
  m_singleBurst: boolean = false
  m_healingAmount: number = 0
  m_healingDelay: number = 0
  m_startHealingDelay: number = 0
  m_radius: number = 0
  m_affectsWholePlayer: boolean = false
  m_skipSelfForHealing: boolean = false
  m_kindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_forbiddenKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_radiusParticleSystemTmpl: ParticleSystemTemplate | null = null
  m_unitHealPulseParticleSystemTmpl: ParticleSystemTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AutoHealBehaviorModuleData::buildFieldParse') }
}

export interface AutoHealBehavior extends UpgradeMux {}
export class AutoHealBehavior extends UpdateModule implements UpgradeMux, DamageModuleInterface {
  m_radiusParticleSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_soonestHealFrame: number = 0
  m_stopped: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('AutoHealBehavior::AutoHealBehavior') }
  override destroy(): void { return untranslated('AutoHealBehavior::~AutoHealBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AutoHealBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AutoHealBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('AutoHealBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AutoHealBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('AutoHealBehavior::loadPostProcess') }
  getAutoHealBehaviorModuleData(): AutoHealBehaviorModuleData | null { return untranslated('AutoHealBehavior::getAutoHealBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AutoHealBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('AutoHealBehavior::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('AutoHealBehavior::getUpgrade') }
  override getDamage(): DamageModuleInterface | null { return untranslated('AutoHealBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('AutoHealBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('AutoHealBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('AutoHealBehavior::onBodyDamageStateChange') }
  override update(): UpdateSleepTime { return untranslated('AutoHealBehavior::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('AutoHealBehavior::getDisabledTypesToProcess') }
  stopHealing(): void { return untranslated('AutoHealBehavior::stopHealing') }
  undoUpgrade(): void { return untranslated('AutoHealBehavior::undoUpgrade') }
  upgradeImplementation(): void { return untranslated('AutoHealBehavior::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('AutoHealBehavior::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('AutoHealBehavior::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('AutoHealBehavior::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('AutoHealBehavior::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('AutoHealBehavior::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('AutoHealBehavior::isSubObjectsUpgrade') }
  pulseHealObject(obj: Object | null): void { return untranslated('AutoHealBehavior::pulseHealObject') }
}
mixin(AutoHealBehavior, UpgradeMux)
