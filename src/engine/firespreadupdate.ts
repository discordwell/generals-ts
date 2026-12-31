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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireSpreadUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class FireSpreadUpdateModuleData extends UpdateModuleData {
  m_oclEmbers: ObjectCreationList | null = null
  m_minSpreadTryDelayData: number = 0
  m_maxSpreadTryDelayData: number = 0
  m_spreadTryRange: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireSpreadUpdateModuleData::buildFieldParse') }
}

export class FireSpreadUpdate extends UpdateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('FireSpreadUpdate::FireSpreadUpdate') }
  override destroy(): void { return untranslated('FireSpreadUpdate::~FireSpreadUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireSpreadUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireSpreadUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireSpreadUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireSpreadUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('FireSpreadUpdate::loadPostProcess') }
  getFireSpreadUpdateModuleData(): FireSpreadUpdateModuleData | null { return untranslated('FireSpreadUpdate::getFireSpreadUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireSpreadUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('FireSpreadUpdate::update') }
  startFireSpreading(): void { return untranslated('FireSpreadUpdate::startFireSpreading') }
  calcNextSpreadDelay(): number { return untranslated('FireSpreadUpdate::calcNextSpreadDelay') }
}
