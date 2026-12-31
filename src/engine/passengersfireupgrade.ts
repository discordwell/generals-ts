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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PassengersFireUpgrade.h. Take this line away when the file is translated.

import { Module, ModuleData, NameKeyType, Thing, UpgradeModule, Xfer, untranslated } from './all.ts'

export class PassengersFireUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('PassengersFireUpgrade::PassengersFireUpgrade') }
  override destroy(): void { return untranslated('PassengersFireUpgrade::~PassengersFireUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PassengersFireUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PassengersFireUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PassengersFireUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PassengersFireUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('PassengersFireUpgrade::loadPostProcess') }
  override upgradeImplementation(): void { return untranslated('PassengersFireUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('PassengersFireUpgrade::isSubObjectsUpgrade') }
}
