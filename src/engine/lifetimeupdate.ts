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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/LifetimeUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class LifetimeUpdateModuleData extends UpdateModuleData {
  m_minFrames: number = 0
  m_maxFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('LifetimeUpdateModuleData::buildFieldParse') }
}

export class LifetimeUpdate extends UpdateModule {
  m_dieFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('LifetimeUpdate::LifetimeUpdate') }
  override destroy(): void { return untranslated('LifetimeUpdate::~LifetimeUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('LifetimeUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('LifetimeUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('LifetimeUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('LifetimeUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('LifetimeUpdate::loadPostProcess') }
  getLifetimeUpdateModuleData(): LifetimeUpdateModuleData | null { return untranslated('LifetimeUpdate::getLifetimeUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('LifetimeUpdate::friend_newModuleData') }
  setLifetimeRange(minFrames: number, maxFrames: number): void { return untranslated('LifetimeUpdate::setLifetimeRange') }
  getDieFrame(): number { return untranslated('LifetimeUpdate::getDieFrame') }
  override update(): UpdateSleepTime { return untranslated('LifetimeUpdate::update') }
  calcSleepDelay(minFrames: number, maxFrames: number): number { return untranslated('LifetimeUpdate::calcSleepDelay') }
}
