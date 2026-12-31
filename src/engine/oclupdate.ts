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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/OCLUpdate.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class OCLUpdateModuleData extends UpdateModuleData {
  m_ocl: ObjectCreationList | null = null
  m_factionOCL: (OCLUpdateModuleData_FactionOCLInfo)[] = []
  m_minDelay: number = 0
  m_maxDelay: number = 0
  m_isCreateAtEdge: boolean = false
  m_isFactionTriggered: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('OCLUpdateModuleData::buildFieldParse') }
}

export class OCLUpdateModuleData_FactionOCLInfo {
  m_factionName: string = ''
  m_ocl: ObjectCreationList | null = null
}

export class OCLUpdate extends UpdateModule {
  m_nextCreationFrame: number = 0
  m_timerStartedFrame: number = 0
  m_isFactionNeutral: boolean = false
  m_currentPlayerColor: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('OCLUpdate::OCLUpdate') }
  override destroy(): void { return untranslated('OCLUpdate::~OCLUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('OCLUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('OCLUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('OCLUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('OCLUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('OCLUpdate::loadPostProcess') }
  getOCLUpdateModuleData(): OCLUpdateModuleData | null { return untranslated('OCLUpdate::getOCLUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('OCLUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('OCLUpdate::update') }
  getCountdownPercent(): number { return untranslated('OCLUpdate::getCountdownPercent') }
  getRemainingFrames(): number { return untranslated('OCLUpdate::getRemainingFrames') }
  resetTimer(): void { return untranslated('OCLUpdate::resetTimer') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('OCLUpdate::getDisabledTypesToProcess') }
  shouldCreate(): boolean { return untranslated('OCLUpdate::shouldCreate') }
  setNextCreationFrame(): void { return untranslated('OCLUpdate::setNextCreationFrame') }
}
