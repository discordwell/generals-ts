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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PowerPlantUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class PowerPlantUpdateModuleData extends UpdateModuleData {
  m_rodsExtendTime: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PowerPlantUpdateModuleData::buildFieldParse') }
}

export class PowerPlantUpdateInterface {
  extendRods(extend: boolean): void { return untranslated('PowerPlantUpdateInterface::extendRods = 0') }
}

export class PowerPlantUpdate extends UpdateModule implements PowerPlantUpdateInterface {
  m_extended: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PowerPlantUpdate::PowerPlantUpdate') }
  override destroy(): void { return untranslated('PowerPlantUpdate::~PowerPlantUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PowerPlantUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PowerPlantUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PowerPlantUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PowerPlantUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('PowerPlantUpdate::loadPostProcess') }
  getPowerPlantUpdateModuleData(): PowerPlantUpdateModuleData | null { return untranslated('PowerPlantUpdate::getPowerPlantUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PowerPlantUpdate::friend_newModuleData') }
  override getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null { return untranslated('PowerPlantUpdate::getPowerPlantUpdateInterface') }
  extendRods(extend: boolean): void { return untranslated('PowerPlantUpdate::extendRods') }
  override update(): UpdateSleepTime { return untranslated('PowerPlantUpdate::update') }
}
