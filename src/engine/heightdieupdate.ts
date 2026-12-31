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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HeightDieUpdate.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class HeightDieUpdateModuleData extends UpdateModuleData {
  m_targetHeightAboveTerrain: number = 0
  m_targetHeightIncludesStructures: boolean = false
  m_onlyWhenMovingDown: boolean = false
  m_destroyAttachedParticlesAtHeight: number = 0
  m_snapToGroundOnDeath: boolean = false
  m_initialDelay: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HeightDieUpdateModuleData::buildFieldParse') }
}

export class HeightDieUpdate extends UpdateModule {
  m_hasDied: boolean = false
  m_particlesDestroyed: boolean = false
  m_lastPosition: Coord3D = blank(() => new Coord3D())
  m_earliestDeathFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('HeightDieUpdate::HeightDieUpdate') }
  override destroy(): void { return untranslated('HeightDieUpdate::~HeightDieUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HeightDieUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HeightDieUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HeightDieUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HeightDieUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('HeightDieUpdate::loadPostProcess') }
  getHeightDieUpdateModuleData(): HeightDieUpdateModuleData | null { return untranslated('HeightDieUpdate::getHeightDieUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HeightDieUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('HeightDieUpdate::update') }
}
