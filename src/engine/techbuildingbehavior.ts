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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TechBuildingBehavior.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class TechBuildingBehaviorModuleData extends UpdateModuleData {
  m_pulseFX: FXList | null = null
  m_pulseFXRate: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TechBuildingBehaviorModuleData::buildFieldParse') }
}

export class TechBuildingBehavior extends UpdateModule implements DieModuleInterface {
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('TechBuildingBehavior::TechBuildingBehavior') }
  override destroy(): void { return untranslated('TechBuildingBehavior::~TechBuildingBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TechBuildingBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TechBuildingBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TechBuildingBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TechBuildingBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('TechBuildingBehavior::loadPostProcess') }
  getTechBuildingBehaviorModuleData(): TechBuildingBehaviorModuleData | null { return untranslated('TechBuildingBehavior::getTechBuildingBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('TechBuildingBehavior::friend_newModuleData') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('TechBuildingBehavior::onCapture') }
  static override getInterfaceMask(): number { return untranslated('TechBuildingBehavior::getInterfaceMask') }
  override update(): UpdateSleepTime { return untranslated('TechBuildingBehavior::update') }
  override getDie(): DieModuleInterface | null { return untranslated('TechBuildingBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('TechBuildingBehavior::onDie') }
}
