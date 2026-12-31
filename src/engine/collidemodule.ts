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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CollideModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, Coord3D, INI, ModuleData, MultiIniFieldParse, Object, Thing, Xfer, untranslated } from './all.ts'

export class CollideModuleInterface {
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('CollideModuleInterface::onCollide = 0') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('CollideModuleInterface::wouldLikeToCollideWith = 0') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('CollideModuleInterface::isHijackedVehicleCrateCollide = 0') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('CollideModuleInterface::isSabotageBuildingCrateCollide = 0') }
  isCarBombCrateCollide(): boolean { return untranslated('CollideModuleInterface::isCarBombCrateCollide = 0') }
  isRailroad(): boolean { return untranslated('CollideModuleInterface::isRailroad = 0') }
  isSalvageCrateCollide(): boolean { return untranslated('CollideModuleInterface::isSalvageCrateCollide = 0') }
}

export class CollideModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CollideModuleData::buildFieldParse') }
}

export class CollideModule extends BehaviorModule implements CollideModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('CollideModule::CollideModule') }
  override destroy(): void { return untranslated('CollideModule::~CollideModule') }
  override crc(xfer: Xfer | null): void { return untranslated('CollideModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CollideModule::xfer') }
  override loadPostProcess(): void { return untranslated('CollideModule::loadPostProcess') }
  getCollideModuleData(): CollideModuleData | null { return untranslated('CollideModule::getCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CollideModule::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('CollideModule::getInterfaceMask') }
  override getCollide(): CollideModuleInterface | null { return untranslated('CollideModule::getCollide') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('CollideModule::onCollide = 0') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('CollideModule::wouldLikeToCollideWith') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('CollideModule::isHijackedVehicleCrateCollide') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('CollideModule::isSabotageBuildingCrateCollide') }
  isCarBombCrateCollide(): boolean { return untranslated('CollideModule::isCarBombCrateCollide') }
  isRailroad(): boolean { return untranslated('CollideModule::isRailroad') }
  isSalvageCrateCollide(): boolean { return untranslated('CollideModule::isSalvageCrateCollide') }
}
