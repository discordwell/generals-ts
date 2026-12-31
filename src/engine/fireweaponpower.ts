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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireWeaponPower.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, SpecialPowerModule, SpecialPowerModuleData, Thing, Xfer, untranslated } from './all.ts'

export class FireWeaponPowerModuleData extends SpecialPowerModuleData {
  m_maxShotsToFire: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireWeaponPowerModuleData::buildFieldParse') }
}

export class FireWeaponPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('FireWeaponPower::FireWeaponPower') }
  override destroy(): void { return untranslated('FireWeaponPower::~FireWeaponPower') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireWeaponPower::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireWeaponPower::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireWeaponPower::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireWeaponPower::xfer') }
  override loadPostProcess(): void { return untranslated('FireWeaponPower::loadPostProcess') }
  getFireWeaponPowerModuleData(): FireWeaponPowerModuleData | null { return untranslated('FireWeaponPower::getFireWeaponPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireWeaponPower::friend_newModuleData') }
  override doSpecialPower(commandOptions: number): void { return untranslated('FireWeaponPower::doSpecialPower') }
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('FireWeaponPower::doSpecialPowerAtLocation') }
  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('FireWeaponPower::doSpecialPowerAtObject') }
}
