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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ParachuteContain.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, DamageInfo, INI, Matrix3D, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, OpenContain, OpenContainModuleData, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class ParachuteContainModuleData extends OpenContainModuleData {
  m_pitchRateMax: number = 0
  m_rollRateMax: number = 0
  m_lowAltitudeDamping: number = 0
  m_paraOpenDist: number = 0
  m_freeFallDamagePercent: number = 0
  m_killWhenLandingInWaterSlop: number = 0
  m_parachuteOpenSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ParachuteContainModuleData::buildFieldParse') }
}

export class ParachuteContain extends OpenContain {
  m_pitch: number = 0
  m_roll: number = 0
  m_pitchRate: number = 0
  m_rollRate: number = 0
  m_startZ: number = 0
  m_isLandingOverrideSet: boolean = false
  m_landingOverride: Coord3D = blank(() => new Coord3D())
  m_riderAttachBone: Coord3D = blank(() => new Coord3D())
  m_riderSwayBone: Coord3D = blank(() => new Coord3D())
  m_paraAttachBone: Coord3D = blank(() => new Coord3D())
  m_paraSwayBone: Coord3D = blank(() => new Coord3D())
  m_riderAttachOffset: Coord3D = blank(() => new Coord3D())
  m_riderSwayOffset: Coord3D = blank(() => new Coord3D())
  m_paraAttachOffset: Coord3D = blank(() => new Coord3D())
  m_paraSwayOffset: Coord3D = blank(() => new Coord3D())
  m_needToUpdateRiderBones: boolean = false
  m_needToUpdateParaBones: boolean = false
  m_opened: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('ParachuteContain::ParachuteContain') }
  override destroy(): void { return untranslated('ParachuteContain::~ParachuteContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ParachuteContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ParachuteContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ParachuteContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParachuteContain::xfer') }
  override loadPostProcess(): void { return untranslated('ParachuteContain::loadPostProcess') }
  getParachuteContainModuleData(): ParachuteContainModuleData | null { return untranslated('ParachuteContain::getParachuteContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ParachuteContain::friend_newModuleData') }
  override onDrawableBoundToObject(): void { return untranslated('ParachuteContain::onDrawableBoundToObject') }
  isValidContainerFor_Object_bool(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('ParachuteContain::isValidContainerFor(const Object *, bool)') }
  override isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('ParachuteContain::isEnclosingContainerFor') }
  override isSpecialZeroSlotContainer(): boolean { return untranslated('ParachuteContain::isSpecialZeroSlotContainer') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('ParachuteContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('ParachuteContain::onRemoving') }
  override update(): UpdateSleepTime { return untranslated('ParachuteContain::update') }
  override containReactToTransformChange(): void { return untranslated('ParachuteContain::containReactToTransformChange') }
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('ParachuteContain::onCollide') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('ParachuteContain::onDie') }
  override setOverrideDestination(override: Coord3D | null): void { return untranslated('ParachuteContain::setOverrideDestination') }
  isFullyEnclosingContainer(): boolean { return untranslated('ParachuteContain::isFullyEnclosingContainer') }
  override positionContainedObjectsRelativeToContainer(): void { return untranslated('ParachuteContain::positionContainedObjectsRelativeToContainer') }
  positionRider(obj: Object | null): void { return untranslated('ParachuteContain::positionRider') }
  updateBonePositions(): void { return untranslated('ParachuteContain::updateBonePositions') }
  updateOffsetsFromBones(): void { return untranslated('ParachuteContain::updateOffsetsFromBones') }
  calcSwayMtx(offset: Coord3D | null, mtx: Matrix3D | null): void { return untranslated('ParachuteContain::calcSwayMtx') }
  setSwayMatrices(): void { return untranslated('ParachuteContain::setSwayMatrices') }
}
