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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SmartBombTargetHomingUpdate.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class SmartBombTargetHomingUpdateModuleData extends UpdateModuleData {
  m_courseCorrectionScalar: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SmartBombTargetHomingUpdateModuleData::buildFieldParse') }
}

export class SmartBombTargetHomingUpdate extends UpdateModule {
  m_targetReceived: boolean = false
  m_target: Coord3D = blank(() => new Coord3D())
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SmartBombTargetHomingUpdate::SmartBombTargetHomingUpdate') }
  override destroy(): void { return untranslated('SmartBombTargetHomingUpdate::~SmartBombTargetHomingUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SmartBombTargetHomingUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SmartBombTargetHomingUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SmartBombTargetHomingUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SmartBombTargetHomingUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SmartBombTargetHomingUpdate::loadPostProcess') }
  getSmartBombTargetHomingUpdateModuleData(): SmartBombTargetHomingUpdateModuleData | null { return untranslated('SmartBombTargetHomingUpdate::getSmartBombTargetHomingUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SmartBombTargetHomingUpdate::friend_newModuleData') }
  SetTargetPosition(target: Coord3D): void { return untranslated('SmartBombTargetHomingUpdate::SetTargetPosition') }
  override update(): UpdateSleepTime { return untranslated('SmartBombTargetHomingUpdate::update') }
}
