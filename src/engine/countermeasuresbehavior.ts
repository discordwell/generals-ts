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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CountermeasuresBehavior.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Xfer, blank, mixin, untranslated } from './all.ts'

export class CountermeasuresBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData: UpgradeMuxData = blank(() => new UpgradeMuxData())
  m_flareTemplateName: string = ''
  m_flareBoneBaseName: string = ''
  m_evasionRate: number = 0
  m_volleySize: number = 0
  m_volleyArcAngle: number = 0
  m_volleyVelocityFactor: number = 0
  m_framesBetweenVolleys: number = 0
  m_numberOfVolleys: number = 0
  m_reloadFrames: number = 0
  m_missileDecoyFrames: number = 0
  m_countermeasureReactionFrames: number = 0
  m_mustReloadAtAirfield: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CountermeasuresBehaviorModuleData::buildFieldParse') }
}

export class CountermeasuresBehaviorInterface {
  reportMissileForCountermeasures(missile: Object | null): void { return untranslated('CountermeasuresBehaviorInterface::reportMissileForCountermeasures = 0') }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID { return untranslated('CountermeasuresBehaviorInterface::calculateCountermeasureToDivertTo = 0') }
  reloadCountermeasures(): void { return untranslated('CountermeasuresBehaviorInterface::reloadCountermeasures = 0') }
  isActive(): boolean { return untranslated('CountermeasuresBehaviorInterface::isActive = 0') }
}

export interface CountermeasuresBehavior extends UpgradeMux {}
export class CountermeasuresBehavior extends UpdateModule implements UpgradeMux, CountermeasuresBehaviorInterface {
  m_counterMeasures: (ObjectID)[] = []
  m_availableCountermeasures: number = 0
  m_activeCountermeasures: number = 0
  m_divertedMissiles: number = 0
  m_incomingMissiles: number = 0
  m_reactionFrame: number = 0
  m_nextVolleyFrame: number = 0
  m_reloadFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('CountermeasuresBehavior::CountermeasuresBehavior') }
  override destroy(): void { return untranslated('CountermeasuresBehavior::~CountermeasuresBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CountermeasuresBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CountermeasuresBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CountermeasuresBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CountermeasuresBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('CountermeasuresBehavior::loadPostProcess') }
  getCountermeasuresBehaviorModuleData(): CountermeasuresBehaviorModuleData | null { return untranslated('CountermeasuresBehavior::getCountermeasuresBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CountermeasuresBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('CountermeasuresBehavior::getInterfaceMask') }
  override getUpgrade(): UpgradeModuleInterface | null { return untranslated('CountermeasuresBehavior::getUpgrade') }
  override getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return untranslated('CountermeasuresBehavior::getCountermeasuresBehaviorInterface') }
  override update(): UpdateSleepTime { return untranslated('CountermeasuresBehavior::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('CountermeasuresBehavior::getDisabledTypesToProcess') }
  reportMissileForCountermeasures(missile: Object | null): void { return untranslated('CountermeasuresBehavior::reportMissileForCountermeasures') }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID { return untranslated('CountermeasuresBehavior::calculateCountermeasureToDivertTo') }
  reloadCountermeasures(): void { return untranslated('CountermeasuresBehavior::reloadCountermeasures') }
  isActive(): boolean { return untranslated('CountermeasuresBehavior::isActive') }
  upgradeImplementation(): void { return untranslated('CountermeasuresBehavior::upgradeImplementation') }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { return untranslated('CountermeasuresBehavior::getUpgradeActivationMasks') }
  performUpgradeFX(): void { return untranslated('CountermeasuresBehavior::performUpgradeFX') }
  processUpgradeRemoval(): void { return untranslated('CountermeasuresBehavior::processUpgradeRemoval') }
  requiresAllActivationUpgrades(): boolean { return untranslated('CountermeasuresBehavior::requiresAllActivationUpgrades') }
  isUpgradeActive(): boolean { return untranslated('CountermeasuresBehavior::isUpgradeActive') }
  isSubObjectsUpgrade(): boolean { return untranslated('CountermeasuresBehavior::isSubObjectsUpgrade') }
  launchVolley(): void { return untranslated('CountermeasuresBehavior::launchVolley') }
}
mixin(CountermeasuresBehavior, UpgradeMux)
