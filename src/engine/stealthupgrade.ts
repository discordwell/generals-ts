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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StealthUpgrade.h. Take this line away when the file is translated.

import { Module, ModuleData, NameKeyType, Thing, UpgradeModule, Xfer, untranslated } from './all.ts'

export class StealthUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('StealthUpgrade::StealthUpgrade') }
  override destroy(): void { return untranslated('StealthUpgrade::~StealthUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StealthUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StealthUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StealthUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StealthUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('StealthUpgrade::loadPostProcess') }
  override upgradeImplementation(): void { return untranslated('StealthUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('StealthUpgrade::isSubObjectsUpgrade') }
}
