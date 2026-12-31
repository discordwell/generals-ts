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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/UpgradeModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, FXList, type FieldParse, INI, ModuleData, MultiIniFieldParse, Object, Thing, UpgradeMaskType, Xfer, blank, mixin, untranslated } from './all.ts'

export class UpgradeModuleInterface {
  isAlreadyUpgraded(): boolean { return untranslated('UpgradeModuleInterface::isAlreadyUpgraded = 0') }
  attemptUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeModuleInterface::attemptUpgrade = 0') }
  wouldUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeModuleInterface::wouldUpgrade = 0') }
  resetUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeModuleInterface::resetUpgrade = 0') }
  isSubObjectsUpgrade(): boolean { return untranslated('UpgradeModuleInterface::isSubObjectsUpgrade = 0') }
  forceRefreshUpgrade(): void { return untranslated('UpgradeModuleInterface::forceRefreshUpgrade = 0') }
  testUpgradeConditions(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeModuleInterface::testUpgradeConditions = 0') }
}

export class UpgradeMuxData {
  m_triggerUpgradeNames: (string)[] = []
  m_activationUpgradeNames: (string)[] = []
  m_conflictingUpgradeNames: (string)[] = []
  m_removalUpgradeNames: (string)[] = []
  m_fxListUpgrade: FXList | null = null
  m_activationMask: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_conflictingMask: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_requiresAllTriggers: boolean = false
  constructor() {  }
  static getFieldParse(): readonly FieldParse<UpgradeMuxData>[] { return untranslated('UpgradeMuxData::getFieldParse') }
  requiresAllActivationUpgrades(): boolean { return untranslated('UpgradeMuxData::requiresAllActivationUpgrades') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('UpgradeMuxData::getUpgradeActivationMasks') }
  performUpgradeFX(obj: Object | null): void { return untranslated('UpgradeMuxData::performUpgradeFX') }
  muxDataProcessUpgradeRemoval(obj: Object | null): void { return untranslated('UpgradeMuxData::muxDataProcessUpgradeRemoval') }
  isTriggeredBy(upgrade: string): boolean { return untranslated('UpgradeMuxData::isTriggeredBy') }
}

export class UpgradeMux extends UpgradeModuleInterface {
  m_upgradeExecuted: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleInterface>));  }
  override isAlreadyUpgraded(): boolean { return untranslated('UpgradeMux::isAlreadyUpgraded') }
  override forceRefreshUpgrade(): void { return untranslated('UpgradeMux::forceRefreshUpgrade') }
  override attemptUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeMux::attemptUpgrade') }
  override wouldUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeMux::wouldUpgrade') }
  override resetUpgrade(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeMux::resetUpgrade') }
  override testUpgradeConditions(keyMask: UpgradeMaskType): boolean { return untranslated('UpgradeMux::testUpgradeConditions') }
  setUpgradeExecuted(e: boolean): void { return untranslated('UpgradeMux::setUpgradeExecuted') }
  upgradeImplementation(): void { return untranslated('UpgradeMux::upgradeImplementation = 0') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('UpgradeMux::getUpgradeActivationMasks = 0') }
  performUpgradeFX(): void { return untranslated('UpgradeMux::performUpgradeFX = 0') }
  requiresAllActivationUpgrades(): boolean { return untranslated('UpgradeMux::requiresAllActivationUpgrades = 0') }
  override isSubObjectsUpgrade(): boolean { return untranslated('UpgradeMux::isSubObjectsUpgrade = 0') }
  processUpgradeRemoval(): void { return untranslated('UpgradeMux::processUpgradeRemoval = 0') }
  giveSelfUpgrade(): void { return untranslated('UpgradeMux::giveSelfUpgrade') }
  upgradeMuxCRC(xfer: Xfer | null): void { return untranslated('UpgradeMux::upgradeMuxCRC') }
  upgradeMuxXfer(xfer: Xfer | null): void { return untranslated('UpgradeMux::upgradeMuxXfer') }
  upgradeMuxLoadPostProcess(): void { return untranslated('UpgradeMux::upgradeMuxLoadPostProcess') }
}

export class UpgradeModuleData extends BehaviorModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('UpgradeModuleData::buildFieldParse') }
}

export interface UpgradeModule extends UpgradeMux {}
export class UpgradeModule extends BehaviorModule implements UpgradeMux {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('UpgradeModule::UpgradeModule') }
  override destroy(): void { return untranslated('UpgradeModule::~UpgradeModule') }
  override crc(xfer: Xfer | null): void { return untranslated('UpgradeModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('UpgradeModule::xfer') }
  override loadPostProcess(): void { return untranslated('UpgradeModule::loadPostProcess') }
  getUpgradeModuleData(): UpgradeModuleData | null { return untranslated('UpgradeModule::getUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('UpgradeModule::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('UpgradeModule::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('UpgradeModule::getUpgrade') }
  isTriggeredBy(upgrade: string): boolean { return untranslated('UpgradeModule::isTriggeredBy') }
  processUpgradeRemoval(): void { return untranslated('UpgradeModule::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('UpgradeModule::requiresAllActivationUpgrades') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('UpgradeModule::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('UpgradeModule::performUpgradeFX') }
  upgradeImplementation(): void { return untranslated('UpgradeMux::upgradeImplementation = 0') }
  isSubObjectsUpgrade(): boolean { return untranslated('UpgradeMux::isSubObjectsUpgrade = 0') }
}
mixin(UpgradeModule, UpgradeMux)
