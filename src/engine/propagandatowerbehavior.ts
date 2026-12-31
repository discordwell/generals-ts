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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PropagandaTowerBehavior.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, DisabledMaskType, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Player, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, Xfer, untranslated } from './all.ts'

export class PropagandaTowerBehaviorModuleData extends UpdateModuleData {
  m_scanRadius: number = 0
  m_scanDelayInFrames: number = 0
  m_autoHealPercentPerSecond: number = 0
  m_pulseFX: FXList | null = null
  m_upgradeRequired: string = ''
  m_upgradedAutoHealPercentPerSecond: number = 0
  m_upgradedPulseFX: FXList | null = null
  m_affectsSelf: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PropagandaTowerBehaviorModuleData::buildFieldParse') }
}

export class PropagandaTowerBehavior extends UpdateModule implements DieModuleInterface {
  m_lastScanFrame: number = 0
  m_insideList: unknown = null
  m_upgradeRequired: UpgradeTemplate | null = null
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PropagandaTowerBehavior::PropagandaTowerBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PropagandaTowerBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PropagandaTowerBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PropagandaTowerBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PropagandaTowerBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('PropagandaTowerBehavior::loadPostProcess') }
  getPropagandaTowerBehaviorModuleData(): PropagandaTowerBehaviorModuleData | null { return untranslated('PropagandaTowerBehavior::getPropagandaTowerBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PropagandaTowerBehavior::friend_newModuleData') }
  override destroy(): void { return untranslated('PropagandaTowerBehavior::~PropagandaTowerBehavior') }
  static override getInterfaceMask(): number { return untranslated('PropagandaTowerBehavior::getInterfaceMask') }
  override onDelete(): void { return untranslated('PropagandaTowerBehavior::onDelete') }
  override onObjectCreated(): void { return untranslated('PropagandaTowerBehavior::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('PropagandaTowerBehavior::update') }
  override getDie(): DieModuleInterface | null { return untranslated('PropagandaTowerBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('PropagandaTowerBehavior::onDie') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('PropagandaTowerBehavior::onCapture') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('PropagandaTowerBehavior::getDisabledTypesToProcess') }
  removeAllInfluence(): void { return untranslated('PropagandaTowerBehavior::removeAllInfluence') }
  doScan(): void { return untranslated('PropagandaTowerBehavior::doScan') }
  effectLogic(obj: Object | null, giving: boolean, modData: PropagandaTowerBehaviorModuleData | null): void { return untranslated('PropagandaTowerBehavior::effectLogic') }
}
