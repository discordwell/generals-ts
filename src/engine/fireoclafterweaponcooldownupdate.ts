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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireOCLAfterWeaponCooldownUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeMux, UpgradeMuxData, WeaponSlotType, Xfer, blank, mixin, untranslated } from './all.ts'

export class FireOCLAfterWeaponCooldownUpdateModuleData extends UpdateModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_ocl: ObjectCreationList | null = null
  m_weaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_minShotsRequired: number = 0
  m_oclLifetimePerSecond: number = 0
  m_oclMaxFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireOCLAfterWeaponCooldownUpdateModuleData::buildFieldParse') }
}

export interface FireOCLAfterWeaponCooldownUpdate extends UpgradeMux {}
export class FireOCLAfterWeaponCooldownUpdate extends UpdateModule implements UpgradeMux {
  m_valid: boolean = false
  m_consecutiveShots: number = 0
  m_startFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('FireOCLAfterWeaponCooldownUpdate::FireOCLAfterWeaponCooldownUpdate') }
  override destroy(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::~FireOCLAfterWeaponCooldownUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireOCLAfterWeaponCooldownUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireOCLAfterWeaponCooldownUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::loadPostProcess') }
  getFireOCLAfterWeaponCooldownUpdateModuleData(): FireOCLAfterWeaponCooldownUpdateModuleData | null { return untranslated('FireOCLAfterWeaponCooldownUpdate::getFireOCLAfterWeaponCooldownUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireOCLAfterWeaponCooldownUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('FireOCLAfterWeaponCooldownUpdate::update') }
  upgradeImplementation(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('FireOCLAfterWeaponCooldownUpdate::requiresAllActivationUpgrades') }
  isSubObjectsUpgrade(): boolean { return untranslated('FireOCLAfterWeaponCooldownUpdate::isSubObjectsUpgrade') }
  resetStats(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::resetStats') }
  fireOCL(): void { return untranslated('FireOCLAfterWeaponCooldownUpdate::fireOCL') }
}
mixin(FireOCLAfterWeaponCooldownUpdate, UpgradeMux)
