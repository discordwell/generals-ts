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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpyVisionSpecialPower.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, SpecialPowerModule, SpecialPowerModuleData, Thing, Xfer, untranslated } from './all.ts'

export class SpyVisionSpecialPowerModuleData extends SpecialPowerModuleData {
  m_baseDurationInFrames: number = 0
  m_bonusDurationPerCapturedInFrames: number = 0
  m_maxDurationInFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpyVisionSpecialPowerModuleData::buildFieldParse') }
}

export class SpyVisionSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('SpyVisionSpecialPower::SpyVisionSpecialPower') }
  override destroy(): void { return untranslated('SpyVisionSpecialPower::~SpyVisionSpecialPower') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpyVisionSpecialPower::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpyVisionSpecialPower::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpyVisionSpecialPower::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpyVisionSpecialPower::xfer') }
  override loadPostProcess(): void { return untranslated('SpyVisionSpecialPower::loadPostProcess') }
  getSpyVisionSpecialPowerModuleData(): SpyVisionSpecialPowerModuleData | null { return untranslated('SpyVisionSpecialPower::getSpyVisionSpecialPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpyVisionSpecialPower::friend_newModuleData') }
  override doSpecialPower(commandOptions: number): void { return untranslated('SpyVisionSpecialPower::doSpecialPower') }
}
