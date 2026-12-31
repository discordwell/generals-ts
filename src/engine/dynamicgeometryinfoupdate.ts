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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DynamicGeometryInfoUpdate.h. Take this line away when the file is translated.

import { DynamicGeometryInfoUpdate_DynamicGeometryDirection, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class DynamicGeometryInfoUpdateModuleData extends ModuleData {
  m_initialDelay: number = 0
  m_initialHeight: number = 0
  m_initialMajorRadius: number = 0
  m_initialMinorRadius: number = 0
  m_finalHeight: number = 0
  m_finalMajorRadius: number = 0
  m_finalMinorRadius: number = 0
  m_transitionTime: number = 0
  m_reverseAtTransitionTime: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DynamicGeometryInfoUpdateModuleData::buildFieldParse') }
}

export class DynamicGeometryInfoUpdate extends UpdateModule {
  m_startingDelayCountdown: number = 0
  m_timeActive: number = 0
  m_started: boolean = false
  m_finished: boolean = false
  m_reverseAtTransitionTime: boolean = false
  m_direction: DynamicGeometryInfoUpdate_DynamicGeometryDirection = 0 as DynamicGeometryInfoUpdate_DynamicGeometryDirection
  m_switchedDirections: boolean = false
  m_initialHeight: number = 0
  m_initialMajorRadius: number = 0
  m_initialMinorRadius: number = 0
  m_finalHeight: number = 0
  m_finalMajorRadius: number = 0
  m_finalMinorRadius: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('DynamicGeometryInfoUpdate::DynamicGeometryInfoUpdate') }
  override destroy(): void { return untranslated('DynamicGeometryInfoUpdate::~DynamicGeometryInfoUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DynamicGeometryInfoUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DynamicGeometryInfoUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DynamicGeometryInfoUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DynamicGeometryInfoUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DynamicGeometryInfoUpdate::loadPostProcess') }
  getDynamicGeometryInfoUpdateModuleData(): DynamicGeometryInfoUpdateModuleData | null { return untranslated('DynamicGeometryInfoUpdate::getDynamicGeometryInfoUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DynamicGeometryInfoUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('DynamicGeometryInfoUpdate::update') }
}
