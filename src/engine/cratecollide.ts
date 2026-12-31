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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CrateCollide.h. Take this line away when the file is translated.

import { CollideModule, CollideModuleData, Coord3D, CrateCollide_SabotageVictimType, FXList, INI, KindOfMaskType, ModuleData, MultiIniFieldParse, Object, ScienceType, Thing, Xfer, untranslated } from './all.ts'

export class CrateCollideModuleData extends CollideModuleData {
  m_kindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_kindofnot: KindOfMaskType = null as unknown as KindOfMaskType
  m_isForbidOwnerPlayer: boolean = false
  m_isBuildingPickup: boolean = false
  m_isHumanOnlyPickup: boolean = false
  m_pickupScience: ScienceType = 0 as ScienceType
  m_executeFX: FXList | null = null
  m_executionAnimationTemplate: string = ''
  m_executeAnimationDisplayTimeInSeconds: number = 0
  m_executeAnimationZRisePerSecond: number = 0
  m_executeAnimationFades: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CrateCollideModuleData::buildFieldParse') }
}

export class CrateCollide extends CollideModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CollideModule>)); untranslated('CrateCollide::CrateCollide') }
  override destroy(): void { return untranslated('CrateCollide::~CrateCollide') }
  override crc(xfer: Xfer | null): void { return untranslated('CrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('CrateCollide::loadPostProcess') }
  getCrateCollideModuleData(): CrateCollideModuleData | null { return untranslated('CrateCollide::getCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CrateCollide::friend_newModuleData') }
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('CrateCollide::onCollide') }
  override wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('CrateCollide::wouldLikeToCollideWith') }
  override isRailroad(): boolean { return untranslated('CrateCollide::isRailroad') }
  override isCarBombCrateCollide(): boolean { return untranslated('CrateCollide::isCarBombCrateCollide') }
  override isHijackedVehicleCrateCollide(): boolean { return untranslated('CrateCollide::isHijackedVehicleCrateCollide') }
  override isSabotageBuildingCrateCollide(): boolean { return untranslated('CrateCollide::isSabotageBuildingCrateCollide') }
  doSabotageFeedbackFX(other: Object | null, type?: CrateCollide_SabotageVictimType): void { return untranslated('CrateCollide::doSabotageFeedbackFX') }
  executeCrateBehavior(other: Object | null): boolean { return untranslated('CrateCollide::executeCrateBehavior = 0') }
  isValidToExecute(other: Object | null): boolean { return untranslated('CrateCollide::isValidToExecute') }
}
