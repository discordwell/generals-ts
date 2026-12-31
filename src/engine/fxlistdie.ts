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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FXListDie.h. Take this line away when the file is translated.

import { DamageInfo, DieModule, DieModuleData, DieModuleInterface, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Xfer, blank, mixin, untranslated } from './all.ts'

export class FXListDieModuleData extends DieModuleData {
  m_defaultDeathFX: FXList | null = null
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_orientToObject: boolean = false
  m_initiallyActive: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DieModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FXListDieModuleData::buildFieldParse') }
}

export interface FXListDie extends UpgradeMux {}
export class FXListDie extends DieModule implements UpgradeMux {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('FXListDie::FXListDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FXListDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FXListDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FXListDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FXListDie::xfer') }
  override loadPostProcess(): void { return untranslated('FXListDie::loadPostProcess') }
  getFXListDieModuleData(): FXListDieModuleData | null { return untranslated('FXListDie::getFXListDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FXListDie::friend_newModuleData') }
  override destroy(): void { return untranslated('FXListDie::~FXListDie') }
  static override getInterfaceMask(): number { return untranslated('FXListDie::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('FXListDie::getUpgrade') }
  override getDie(): DieModuleInterface | null { return untranslated('FXListDie::getDie') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('FXListDie::onDie') }
  upgradeImplementation(): void { return untranslated('FXListDie::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('FXListDie::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('FXListDie::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('FXListDie::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('FXListDie::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('FXListDie::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('FXListDie::isSubObjectsUpgrade') }
}
mixin(FXListDie, UpgradeMux)
