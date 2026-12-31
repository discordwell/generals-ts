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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpyVisionUpdate.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Xfer, blank, mixin, untranslated } from './all.ts'

export class SpyVisionUpdateModuleData extends UpdateModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_needsUpgrade: boolean = false
  m_selfPowered: boolean = false
  m_selfPoweredDuration: number = 0
  m_selfPoweredInterval: number = 0
  m_spyOnKindof: KindOfMaskType = null as unknown as KindOfMaskType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpyVisionUpdateModuleData::buildFieldParse') }
}

export interface SpyVisionUpdate extends UpgradeMux {}
export class SpyVisionUpdate extends UpdateModule implements UpgradeMux {
  m_deactivateFrame: number = 0
  m_disabledUntilFrame: number = 0
  m_currentlyActive: boolean = false
  m_resetTimersNextUpdate: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SpyVisionUpdate::SpyVisionUpdate') }
  override destroy(): void { return untranslated('SpyVisionUpdate::~SpyVisionUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpyVisionUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpyVisionUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpyVisionUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpyVisionUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SpyVisionUpdate::loadPostProcess') }
  getSpyVisionUpdateModuleData(): SpyVisionUpdateModuleData | null { return untranslated('SpyVisionUpdate::getSpyVisionUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpyVisionUpdate::friend_newModuleData') }
  override getSpyVisionUpdate(): SpyVisionUpdate | null { return untranslated('SpyVisionUpdate::getSpyVisionUpdate') }
  static override getInterfaceMask(): number { return untranslated('SpyVisionUpdate::getInterfaceMask') }
  override onDelete(): void { return untranslated('SpyVisionUpdate::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('SpyVisionUpdate::onCapture') }
  override onDisabledEdge(nowDisabled: boolean): void { return untranslated('SpyVisionUpdate::onDisabledEdge') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('SpyVisionUpdate::getUpgrade') }
  override update(): UpdateSleepTime { return untranslated('SpyVisionUpdate::update') }
  activateSpyVision(duration: number): void { return untranslated('SpyVisionUpdate::activateSpyVision') }
  setDisabledUntilFrame(frame: number): void { return untranslated('SpyVisionUpdate::setDisabledUntilFrame') }
  getDisabledUntilFrame(): number { return untranslated('SpyVisionUpdate::getDisabledUntilFrame') }
  upgradeImplementation(): void { return untranslated('SpyVisionUpdate::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('SpyVisionUpdate::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('SpyVisionUpdate::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('SpyVisionUpdate::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('SpyVisionUpdate::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('SpyVisionUpdate::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('SpyVisionUpdate::isSubObjectsUpgrade') }
  doActivationWork(playerToSetFor: Player | null, setting: boolean): void { return untranslated('SpyVisionUpdate::doActivationWork') }
}
mixin(SpyVisionUpdate, UpgradeMux)
