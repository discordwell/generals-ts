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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/InternetHackContain.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, TransportContain, TransportContainModuleData, Xfer, untranslated } from './all.ts'

export class InternetHackContainModuleData extends TransportContainModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TransportContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('InternetHackContainModuleData::buildFieldParse') }
  static parseRiderInfo(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('InternetHackContainModuleData::parseRiderInfo') }
}

export class InternetHackContain extends TransportContain {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof TransportContain>)); untranslated('InternetHackContain::InternetHackContain') }
  override destroy(): void { return untranslated('InternetHackContain::~InternetHackContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('InternetHackContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('InternetHackContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('InternetHackContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('InternetHackContain::xfer') }
  override loadPostProcess(): void { return untranslated('InternetHackContain::loadPostProcess') }
  getInternetHackContainModuleData(): InternetHackContainModuleData | null { return untranslated('InternetHackContain::getInternetHackContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('InternetHackContain::friend_newModuleData') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('InternetHackContain::onContaining') }
}
