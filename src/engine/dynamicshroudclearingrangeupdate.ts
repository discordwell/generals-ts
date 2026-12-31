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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DynamicShroudClearingRangeUpdate.h. Take this line away when the file is translated.

import { Coord3D, DynamicShroudClearingRangeUpdate_DSCRU_STATE, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, RadiusDecal, RadiusDecalTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class DynamicShroudClearingRangeUpdateModuleData extends UpdateModuleData {
  m_shrinkDelay: number = 0
  m_shrinkTime: number = 0
  m_growDelay: number = 0
  m_growTime: number = 0
  m_finalVision: number = 0
  m_changeInterval: number = 0
  m_growInterval: number = 0
  m_doSpySatFX: boolean = false
  m_gridDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DynamicShroudClearingRangeUpdateModuleData::buildFieldParse') }
}

export class DynamicShroudClearingRangeUpdate extends UpdateModule {
  m_state: DynamicShroudClearingRangeUpdate_DSCRU_STATE = 0 as DynamicShroudClearingRangeUpdate_DSCRU_STATE
  m_stateCountDown: number = 0
  m_totalFrames: number = 0
  m_growStartDeadline: number = 0
  m_sustainDeadline: number = 0
  m_shrinkStartDeadline: number = 0
  m_doneForeverFrame: number = 0
  m_changeIntervalCountdown: number = 0
  m_decalsCreated: boolean = false
  m_visionChangePerInterval: number = 0
  m_nativeClearingRange: number = 0
  m_currentClearingRange: number = 0
  m_gridDecal: (RadiusDecal)[] = Array.from({ length: 30 }, () => blank(() => new RadiusDecal()))
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('DynamicShroudClearingRangeUpdate::DynamicShroudClearingRangeUpdate') }
  override destroy(): void { return untranslated('DynamicShroudClearingRangeUpdate::~DynamicShroudClearingRangeUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DynamicShroudClearingRangeUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DynamicShroudClearingRangeUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DynamicShroudClearingRangeUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DynamicShroudClearingRangeUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DynamicShroudClearingRangeUpdate::loadPostProcess') }
  getDynamicShroudClearingRangeUpdateModuleData(): DynamicShroudClearingRangeUpdateModuleData | null { return untranslated('DynamicShroudClearingRangeUpdate::getDynamicShroudClearingRangeUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DynamicShroudClearingRangeUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('DynamicShroudClearingRangeUpdate::update') }
  createGridDecals(tmpl: RadiusDecalTemplate, radius: number, pos: Coord3D): void { return untranslated('DynamicShroudClearingRangeUpdate::createGridDecals') }
  killGridDecals(): void { return untranslated('DynamicShroudClearingRangeUpdate::killGridDecals') }
  animateGridDecals(): void { return untranslated('DynamicShroudClearingRangeUpdate::animateGridDecals') }
}
