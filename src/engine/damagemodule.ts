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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DamageModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, BodyDamageType, DamageInfo, INI, ModuleData, MultiIniFieldParse, Thing, Xfer, untranslated } from './all.ts'

export class DamageModuleInterface {
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('DamageModuleInterface::onDamage = 0') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('DamageModuleInterface::onHealing = 0') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('DamageModuleInterface::onBodyDamageStateChange = 0') }
}

export class DamageModuleData extends BehaviorModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DamageModuleData::buildFieldParse') }
}

export class DamageModule extends BehaviorModule implements DamageModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('DamageModule::DamageModule') }
  override destroy(): void { return untranslated('DamageModule::~DamageModule') }
  override crc(xfer: Xfer | null): void { return untranslated('DamageModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DamageModule::xfer') }
  override loadPostProcess(): void { return untranslated('DamageModule::loadPostProcess') }
  getDamageModuleData(): DamageModuleData | null { return untranslated('DamageModule::getDamageModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DamageModule::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('DamageModule::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('DamageModule::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('DamageModule::onDamage = 0') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('DamageModule::onHealing = 0') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('DamageModule::onBodyDamageStateChange = 0') }
}
