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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CashHackSpecialPower.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ScienceType, SpecialPowerModule, SpecialPowerModuleData, Thing, Xfer, untranslated } from './all.ts'

export class CashHackSpecialPowerModuleData extends SpecialPowerModuleData {
  m_upgrades: (CashHackSpecialPowerModuleData_Upgrades)[] = []
  m_defaultAmountToSteal: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CashHackSpecialPowerModuleData::buildFieldParse') }
}

export class CashHackSpecialPowerModuleData_Upgrades {
  m_science: ScienceType = 0 as ScienceType
  m_amountToSteal: number = 0
  constructor() {  }
}

export class CashHackSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('CashHackSpecialPower::CashHackSpecialPower') }
  override destroy(): void { return untranslated('CashHackSpecialPower::~CashHackSpecialPower') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CashHackSpecialPower::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CashHackSpecialPower::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CashHackSpecialPower::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CashHackSpecialPower::xfer') }
  override loadPostProcess(): void { return untranslated('CashHackSpecialPower::loadPostProcess') }
  getCashHackSpecialPowerModuleData(): CashHackSpecialPowerModuleData | null { return untranslated('CashHackSpecialPower::getCashHackSpecialPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CashHackSpecialPower::friend_newModuleData') }
  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('CashHackSpecialPower::doSpecialPowerAtObject') }
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('CashHackSpecialPower::doSpecialPowerAtLocation') }
  findAmountToSteal(): number { return untranslated('CashHackSpecialPower::findAmountToSteal') }
}
