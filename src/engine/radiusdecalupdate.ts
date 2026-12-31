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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RadiusDecalUpdate.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, RadiusDecal, RadiusDecalTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class RadiusDecalUpdateModuleData extends UpdateModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RadiusDecalUpdateModuleData::buildFieldParse') }
}

export class RadiusDecalUpdate extends UpdateModule {
  m_deliveryDecal: RadiusDecal = blank(() => new RadiusDecal())
  m_killWhenNoLongerAttacking: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('RadiusDecalUpdate::RadiusDecalUpdate') }
  override destroy(): void { return untranslated('RadiusDecalUpdate::~RadiusDecalUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RadiusDecalUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RadiusDecalUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RadiusDecalUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RadiusDecalUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('RadiusDecalUpdate::loadPostProcess') }
  getRadiusDecalUpdateModuleData(): RadiusDecalUpdateModuleData | null { return untranslated('RadiusDecalUpdate::getRadiusDecalUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RadiusDecalUpdate::friend_newModuleData') }
  createRadiusDecal(tmpl: RadiusDecalTemplate, radius: number, pos: Coord3D): void { return untranslated('RadiusDecalUpdate::createRadiusDecal') }
  killWhenNoLongerAttacking(v: boolean): void { return untranslated('RadiusDecalUpdate::killWhenNoLongerAttacking') }
  killRadiusDecal(): void { return untranslated('RadiusDecalUpdate::killRadiusDecal') }
  override update(): UpdateSleepTime { return untranslated('RadiusDecalUpdate::update') }
}
