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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireWeaponWhenDeadBehavior.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, DamageInfo, DieModuleInterface, DieMuxData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, WeaponTemplate, Xfer, blank, mixin, untranslated } from './all.ts'

export class FireWeaponWhenDeadBehaviorModuleData extends BehaviorModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_initiallyActive: boolean = false
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  m_deathWeapon: WeaponTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireWeaponWhenDeadBehaviorModuleData::buildFieldParse') }
}

export interface FireWeaponWhenDeadBehavior extends UpgradeMux {}
export class FireWeaponWhenDeadBehavior extends BehaviorModule implements UpgradeMux, DieModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('FireWeaponWhenDeadBehavior::FireWeaponWhenDeadBehavior') }
  override destroy(): void { return untranslated('FireWeaponWhenDeadBehavior::~FireWeaponWhenDeadBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireWeaponWhenDeadBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireWeaponWhenDeadBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireWeaponWhenDeadBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireWeaponWhenDeadBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('FireWeaponWhenDeadBehavior::loadPostProcess') }
  getFireWeaponWhenDeadBehaviorModuleData(): FireWeaponWhenDeadBehaviorModuleData | null { return untranslated('FireWeaponWhenDeadBehavior::getFireWeaponWhenDeadBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireWeaponWhenDeadBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('FireWeaponWhenDeadBehavior::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('FireWeaponWhenDeadBehavior::getUpgrade') }
  override getDie(): DieModuleInterface | null { return untranslated('FireWeaponWhenDeadBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('FireWeaponWhenDeadBehavior::onDie') }
  upgradeImplementation(): void { return untranslated('FireWeaponWhenDeadBehavior::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('FireWeaponWhenDeadBehavior::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('FireWeaponWhenDeadBehavior::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('FireWeaponWhenDeadBehavior::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('FireWeaponWhenDeadBehavior::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('FireWeaponWhenDeadBehavior::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('FireWeaponWhenDeadBehavior::isSubObjectsUpgrade') }
}
mixin(FireWeaponWhenDeadBehavior, UpgradeMux)
