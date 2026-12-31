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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CashBountyPower.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, SpecialPowerModule, SpecialPowerModuleData, Thing, Xfer, untranslated } from './all.ts'

export class CashBountyPowerModuleData extends SpecialPowerModuleData {
  m_defaultBounty: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CashBountyPowerModuleData::buildFieldParse') }
}

export class CashBountyPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('CashBountyPower::CashBountyPower') }
  override destroy(): void { return untranslated('CashBountyPower::~CashBountyPower') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CashBountyPower::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CashBountyPower::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CashBountyPower::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CashBountyPower::xfer') }
  override loadPostProcess(): void { return untranslated('CashBountyPower::loadPostProcess') }
  getCashBountyPowerModuleData(): CashBountyPowerModuleData | null { return untranslated('CashBountyPower::getCashBountyPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CashBountyPower::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('CashBountyPower::onObjectCreated') }
  override onSpecialPowerCreation(): void { return untranslated('CashBountyPower::onSpecialPowerCreation') }
  override doSpecialPower(commandOptions: number): void { return untranslated('CashBountyPower::doSpecialPower') }
  findBounty(): number { return untranslated('CashBountyPower::findBounty') }
}
