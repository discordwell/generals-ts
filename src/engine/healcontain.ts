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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HealContain.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, OpenContain, OpenContainModuleData, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class HealContainModuleData extends OpenContainModuleData {
  m_framesForFullHeal: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HealContainModuleData::buildFieldParse') }
}

export class HealContain extends OpenContain {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('HealContain::HealContain') }
  override destroy(): void { return untranslated('HealContain::~HealContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HealContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HealContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HealContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HealContain::xfer') }
  override loadPostProcess(): void { return untranslated('HealContain::loadPostProcess') }
  getHealContainModuleData(): HealContainModuleData | null { return untranslated('HealContain::getHealContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HealContain::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('HealContain::update') }
  override isHealContain(): boolean { return untranslated('HealContain::isHealContain') }
  override isTunnelContain(): boolean { return untranslated('HealContain::isTunnelContain') }
  doHeal(obj: Object | null, framesForFullHeal: number): boolean { return untranslated('HealContain::doHeal') }
}
