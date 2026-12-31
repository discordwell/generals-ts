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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/OverchargeBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class OverchargeBehaviorModuleData extends UpdateModuleData {
  m_healthPercentToDrainPerSecond: number = 0
  m_notAllowedWhenHealthBelowPercent: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('OverchargeBehaviorModuleData::buildFieldParse') }
}

export class OverchargeBehaviorInterface {
  toggle(): void { return untranslated('OverchargeBehaviorInterface::toggle = 0') }
  enable(enable: boolean): void { return untranslated('OverchargeBehaviorInterface::enable = 0') }
  isOverchargeActive(): boolean { return untranslated('OverchargeBehaviorInterface::isOverchargeActive = 0') }
}

export class OverchargeBehavior extends UpdateModule implements DamageModuleInterface, OverchargeBehaviorInterface {
  m_overchargeActive: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('OverchargeBehavior::OverchargeBehavior') }
  override destroy(): void { return untranslated('OverchargeBehavior::~OverchargeBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('OverchargeBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('OverchargeBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('OverchargeBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('OverchargeBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('OverchargeBehavior::loadPostProcess') }
  getOverchargeBehaviorModuleData(): OverchargeBehaviorModuleData | null { return untranslated('OverchargeBehavior::getOverchargeBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('OverchargeBehavior::friend_newModuleData') }
  override getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null { return untranslated('OverchargeBehavior::getOverchargeBehaviorInterface') }
  static override getInterfaceMask(): number { return untranslated('OverchargeBehavior::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('OverchargeBehavior::getDamage') }
  override update(): UpdateSleepTime { return untranslated('OverchargeBehavior::update') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('OverchargeBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('OverchargeBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('OverchargeBehavior::onBodyDamageStateChange') }
  toggle(): void { return untranslated('OverchargeBehavior::toggle') }
  enable(enable: boolean): void { return untranslated('OverchargeBehavior::enable') }
  isOverchargeActive(): boolean { return untranslated('OverchargeBehavior::isOverchargeActive') }
  override onDelete(): void { return untranslated('OverchargeBehavior::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('OverchargeBehavior::onCapture') }
}
