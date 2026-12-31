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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireWeaponWhenDamagedBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, DamageTypeFlags, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Weapon, WeaponTemplate, Xfer, blank, mixin, untranslated } from './all.ts'

export class FireWeaponWhenDamagedBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_initiallyActive: boolean = false
  m_damageTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_damageAmount: number = 0
  m_reactionWeaponPristine: WeaponTemplate | null = null
  m_reactionWeaponDamaged: WeaponTemplate | null = null
  m_reactionWeaponReallyDamaged: WeaponTemplate | null = null
  m_reactionWeaponRubble: WeaponTemplate | null = null
  m_continuousWeaponPristine: WeaponTemplate | null = null
  m_continuousWeaponDamaged: WeaponTemplate | null = null
  m_continuousWeaponReallyDamaged: WeaponTemplate | null = null
  m_continuousWeaponRubble: WeaponTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireWeaponWhenDamagedBehaviorModuleData::buildFieldParse') }
}

export interface FireWeaponWhenDamagedBehavior extends UpgradeMux {}
export class FireWeaponWhenDamagedBehavior extends UpdateModule implements UpgradeMux, DamageModuleInterface {
  m_reactionWeaponPristine: Weapon | null = null
  m_reactionWeaponDamaged: Weapon | null = null
  m_reactionWeaponReallyDamaged: Weapon | null = null
  m_reactionWeaponRubble: Weapon | null = null
  m_continuousWeaponPristine: Weapon | null = null
  m_continuousWeaponDamaged: Weapon | null = null
  m_continuousWeaponReallyDamaged: Weapon | null = null
  m_continuousWeaponRubble: Weapon | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('FireWeaponWhenDamagedBehavior::FireWeaponWhenDamagedBehavior') }
  override destroy(): void { return untranslated('FireWeaponWhenDamagedBehavior::~FireWeaponWhenDamagedBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireWeaponWhenDamagedBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireWeaponWhenDamagedBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireWeaponWhenDamagedBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireWeaponWhenDamagedBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('FireWeaponWhenDamagedBehavior::loadPostProcess') }
  getFireWeaponWhenDamagedBehaviorModuleData(): FireWeaponWhenDamagedBehaviorModuleData | null { return untranslated('FireWeaponWhenDamagedBehavior::getFireWeaponWhenDamagedBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireWeaponWhenDamagedBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('FireWeaponWhenDamagedBehavior::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('FireWeaponWhenDamagedBehavior::getUpgrade') }
  override getDamage(): DamageModuleInterface | null { return untranslated('FireWeaponWhenDamagedBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('FireWeaponWhenDamagedBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('FireWeaponWhenDamagedBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('FireWeaponWhenDamagedBehavior::onBodyDamageStateChange') }
  override update(): UpdateSleepTime { return untranslated('FireWeaponWhenDamagedBehavior::update') }
  upgradeImplementation(): void { return untranslated('FireWeaponWhenDamagedBehavior::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('FireWeaponWhenDamagedBehavior::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('FireWeaponWhenDamagedBehavior::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('FireWeaponWhenDamagedBehavior::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('FireWeaponWhenDamagedBehavior::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('FireWeaponWhenDamagedBehavior::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('FireWeaponWhenDamagedBehavior::isSubObjectsUpgrade') }
}
mixin(FireWeaponWhenDamagedBehavior, UpgradeMux)
