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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpecialAbility.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, NameKeyType, Object, SpecialPowerModule, SpecialPowerModuleData, Thing, Xfer, untranslated } from './all.ts'

export class SpecialAbilityModuleData extends SpecialPowerModuleData {

}

export class SpecialAbility extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('SpecialAbility::SpecialAbility') }
  override destroy(): void { return untranslated('SpecialAbility::~SpecialAbility') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpecialAbility::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpecialAbility::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpecialAbility::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpecialAbility::xfer') }
  override loadPostProcess(): void { return untranslated('SpecialAbility::loadPostProcess') }
  getSpecialAbilityModuleData(): SpecialAbilityModuleData | null { return untranslated('SpecialAbility::getSpecialAbilityModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpecialAbility::friend_newModuleData') }
  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('SpecialAbility::doSpecialPowerAtObject') }
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('SpecialAbility::doSpecialPowerAtLocation') }
  override doSpecialPower(commandOptions: number): void { return untranslated('SpecialAbility::doSpecialPower') }
}
