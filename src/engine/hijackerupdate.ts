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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HijackerUpdate.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class HijackerUpdateModuleData extends UpdateModuleData {
  m_attachToBone: string = ''
  m_parachuteName: string = ''
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HijackerUpdateModuleData::buildFieldParse') }
}

export class HijackerUpdate extends UpdateModule {
  m_targetID: ObjectID = 0 as ObjectID
  m_ejectPos: Coord3D = blank(() => new Coord3D())
  m_update: boolean = false
  m_isInVehicle: boolean = false
  m_wasTargetAirborne: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('HijackerUpdate::HijackerUpdate') }
  override destroy(): void { return untranslated('HijackerUpdate::~HijackerUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HijackerUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HijackerUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HijackerUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HijackerUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('HijackerUpdate::loadPostProcess') }
  getHijackerUpdateModuleData(): HijackerUpdateModuleData | null { return untranslated('HijackerUpdate::getHijackerUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HijackerUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('HijackerUpdate::update') }
  setTargetObject(object: Object | null): void { return untranslated('HijackerUpdate::setTargetObject') }
  getTargetObject(): Object | null { return untranslated('HijackerUpdate::getTargetObject') }
  setUpdate(u: boolean): void { return untranslated('HijackerUpdate::setUpdate') }
  setIsInVehicle(i: boolean): void { return untranslated('HijackerUpdate::setIsInVehicle') }
}
