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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/VeterancyGainCreate.h. Take this line away when the file is translated.

import { CreateModule, CreateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ScienceType, Thing, VeterancyLevel, Xfer, untranslated } from './all.ts'

export class VeterancyGainCreateModuleData extends CreateModuleData {
  m_startingLevel: VeterancyLevel = 0 as VeterancyLevel
  m_scienceRequired: ScienceType = 0 as ScienceType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CreateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('VeterancyGainCreateModuleData::buildFieldParse') }
}

export class VeterancyGainCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CreateModule>)); untranslated('VeterancyGainCreate::VeterancyGainCreate') }
  override destroy(): void { return untranslated('VeterancyGainCreate::~VeterancyGainCreate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('VeterancyGainCreate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('VeterancyGainCreate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('VeterancyGainCreate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('VeterancyGainCreate::xfer') }
  override loadPostProcess(): void { return untranslated('VeterancyGainCreate::loadPostProcess') }
  getVeterancyGainCreateModuleData(): VeterancyGainCreateModuleData | null { return untranslated('VeterancyGainCreate::getVeterancyGainCreateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('VeterancyGainCreate::friend_newModuleData') }
  override onCreate(): void { return untranslated('VeterancyGainCreate::onCreate') }
}
