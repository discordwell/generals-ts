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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpecialPowerUpdateModule.h. Take this line away when the file is translated.

import { CommandButton, CommandOption, Coord3D, ModuleData, Object, ScienceType, SpecialPowerTemplate, Thing, UpdateModule, Waypoint, Xfer, untranslated } from './all.ts'

export class SpecialPowerUpdateInterface {
  doesSpecialPowerUpdatePassScienceTest(): boolean { return untranslated('SpecialPowerUpdateInterface::doesSpecialPowerUpdatePassScienceTest = 0') }
  getExtraRequiredScience(): ScienceType { return untranslated('SpecialPowerUpdateInterface::getExtraRequiredScience = 0') }
  initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpecialPowerUpdateInterface::initiateIntentToDoSpecialPower = 0') }
  isSpecialAbility(): boolean { return untranslated('SpecialPowerUpdateInterface::isSpecialAbility = 0') }
  isSpecialPower(): boolean { return untranslated('SpecialPowerUpdateInterface::isSpecialPower = 0') }
  isActive(): boolean { return untranslated('SpecialPowerUpdateInterface::isActive = 0') }
  getCommandOption(): CommandOption { return untranslated('SpecialPowerUpdateInterface::getCommandOption = 0') }
  doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('SpecialPowerUpdateInterface::doesSpecialPowerHaveOverridableDestinationActive = 0') }
  doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('SpecialPowerUpdateInterface::doesSpecialPowerHaveOverridableDestination = 0') }
  setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('SpecialPowerUpdateInterface::setSpecialPowerOverridableDestination = 0') }
  isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('SpecialPowerUpdateInterface::isPowerCurrentlyInUse = 0') }
}

export abstract class SpecialPowerUpdateModule extends UpdateModule implements SpecialPowerUpdateInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SpecialPowerUpdateModule::SpecialPowerUpdateModule') }
  override destroy(): void { return untranslated('SpecialPowerUpdateModule::~SpecialPowerUpdateModule') }
  override crc(xfer: Xfer | null): void { return untranslated('SpecialPowerUpdateModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpecialPowerUpdateModule::xfer') }
  override loadPostProcess(): void { return untranslated('SpecialPowerUpdateModule::loadPostProcess') }
  doesSpecialPowerUpdatePassScienceTest(): boolean { return untranslated('SpecialPowerUpdateModule::doesSpecialPowerUpdatePassScienceTest') }
  getExtraRequiredScience(): ScienceType { return untranslated('SpecialPowerUpdateModule::getExtraRequiredScience') }
  initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpecialPowerUpdateModule::initiateIntentToDoSpecialPower = 0') }
  isSpecialAbility(): boolean { return untranslated('SpecialPowerUpdateModule::isSpecialAbility = 0') }
  isSpecialPower(): boolean { return untranslated('SpecialPowerUpdateModule::isSpecialPower = 0') }
  isActive(): boolean { return untranslated('SpecialPowerUpdateModule::isActive = 0') }
  getCommandOption(): CommandOption { return untranslated('SpecialPowerUpdateModule::getCommandOption = 0') }
  doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('SpecialPowerUpdateModule::doesSpecialPowerHaveOverridableDestinationActive = 0') }
  doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('SpecialPowerUpdateModule::doesSpecialPowerHaveOverridableDestination = 0') }
  setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('SpecialPowerUpdateModule::setSpecialPowerOverridableDestination = 0') }
  isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('SpecialPowerUpdateModule::isPowerCurrentlyInUse = 0') }
}
