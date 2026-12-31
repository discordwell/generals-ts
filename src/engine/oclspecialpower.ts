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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/OCLSpecialPower.h. Take this line away when the file is translated.

import { Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, OCLCreateLocType, Object, ObjectCreationList, ScienceType, SpecialPowerModule, SpecialPowerModuleData, Thing, ThingTemplate, Xfer, untranslated } from './all.ts'

export class OCLSpecialPowerModuleData extends SpecialPowerModuleData {
  m_upgradeOCL: (OCLSpecialPowerModuleData_Upgrades)[] = []
  m_defaultOCL: ObjectCreationList | null = null
  m_createLoc: OCLCreateLocType = 0 as OCLCreateLocType
  m_isOCLAdjustPositionToPassable: boolean = false
  m_referenceThingName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('OCLSpecialPowerModuleData::buildFieldParse') }
}

export class OCLSpecialPowerModuleData_Upgrades {
  m_science: ScienceType = 0 as ScienceType
  m_ocl: ObjectCreationList | null = null
  constructor() {  }
}

export class OCLSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerModule>)); untranslated('OCLSpecialPower::OCLSpecialPower') }
  override destroy(): void { return untranslated('OCLSpecialPower::~OCLSpecialPower') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('OCLSpecialPower::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('OCLSpecialPower::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('OCLSpecialPower::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('OCLSpecialPower::xfer') }
  override loadPostProcess(): void { return untranslated('OCLSpecialPower::loadPostProcess') }
  getOCLSpecialPowerModuleData(): OCLSpecialPowerModuleData | null { return untranslated('OCLSpecialPower::getOCLSpecialPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('OCLSpecialPower::friend_newModuleData') }
  override doSpecialPower(commandOptions: number): void { return untranslated('OCLSpecialPower::doSpecialPower') }
  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('OCLSpecialPower::doSpecialPowerAtObject') }
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('OCLSpecialPower::doSpecialPowerAtLocation') }
  override getReferenceThingTemplate(): ThingTemplate | null { return untranslated('OCLSpecialPower::getReferenceThingTemplate') }
  findOCL(): ObjectCreationList | null { return untranslated('OCLSpecialPower::findOCL') }
}
