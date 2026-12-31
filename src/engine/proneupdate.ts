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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ProneUpdate.h. Take this line away when the file is translated.

import { DamageInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class ProneUpdateModuleData extends ModuleData {
  m_damageToFramesRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ProneUpdateModuleData::buildFieldParse') }
}

export class ProneUpdate extends UpdateModule {
  m_proneFrames: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ProneUpdate::ProneUpdate') }
  override destroy(): void { return untranslated('ProneUpdate::~ProneUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ProneUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ProneUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ProneUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ProneUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ProneUpdate::loadPostProcess') }
  getProneUpdateModuleData(): ProneUpdateModuleData | null { return untranslated('ProneUpdate::getProneUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ProneUpdate::friend_newModuleData') }
  goProne(damageInfo: DamageInfo | null): void { return untranslated('ProneUpdate::goProne') }
  override update(): UpdateSleepTime { return untranslated('ProneUpdate::update') }
  startProneEffects(): void { return untranslated('ProneUpdate::startProneEffects') }
  stopProneEffects(): void { return untranslated('ProneUpdate::stopProneEffects') }
}
