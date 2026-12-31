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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/DrawModule.h. Take this line away when the file is translated.

import { Coord3D, DrawableModule, FXList, Matrix3D, ModelConditionFlags, ModuleData, ModuleType, RGBColor, type Ref, ShadowType, TerrainDecalType, Thing, WeaponSlotType, WhichTurretType, Xfer, untranslated } from './all.ts'

export class DrawModule extends DrawableModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DrawableModule>)); untranslated('DrawModule::DrawModule') }
  override destroy(): void { return untranslated('DrawModule::~DrawModule') }
  override crc(xfer: Xfer | null): void { return untranslated('DrawModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DrawModule::xfer') }
  override loadPostProcess(): void { return untranslated('DrawModule::loadPostProcess') }
  static getModuleType(): ModuleType { return untranslated('DrawModule::getModuleType') }
  static getInterfaceMask(): number { return untranslated('DrawModule::getInterfaceMask') }
  doDrawModule(transformMtx: Matrix3D | null): void { return untranslated('DrawModule::doDrawModule = 0') }
  setShadowsEnabled(enable: boolean): void { return untranslated('DrawModule::setShadowsEnabled = 0') }
  releaseShadows(): void { return untranslated('DrawModule::releaseShadows = 0') }
  allocateShadows(): void { return untranslated('DrawModule::allocateShadows = 0') }
  setTerrainDecal(type: TerrainDecalType): void { return untranslated('DrawModule::setTerrainDecal') }
  setTerrainDecalSize(x: number, y: number): void { return untranslated('DrawModule::setTerrainDecalSize') }
  setTerrainDecalOpacity(o: number): void { return untranslated('DrawModule::setTerrainDecalOpacity') }
  setFullyObscuredByShroud(fullyObscured: boolean): void { return untranslated('DrawModule::setFullyObscuredByShroud = 0') }
  isVisible(): boolean { return untranslated('DrawModule::isVisible') }
  reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void { return untranslated('DrawModule::reactToTransformChange = 0') }
  reactToGeometryChange(): void { return untranslated('DrawModule::reactToGeometryChange = 0') }
  isLaser(): boolean { return untranslated('DrawModule::isLaser') }
  getObjectDrawInterface(): ObjectDrawInterface | null { return untranslated('DrawModule::getObjectDrawInterface') }
  getDebrisDrawInterface(): DebrisDrawInterface | null { return untranslated('DrawModule::getDebrisDrawInterface') }
  getTracerDrawInterface(): TracerDrawInterface | null { return untranslated('DrawModule::getTracerDrawInterface') }
  getRopeDrawInterface(): RopeDrawInterface | null { return untranslated('DrawModule::getRopeDrawInterface') }
  getLaserDrawInterface(): LaserDrawInterface | null { return untranslated('DrawModule::getLaserDrawInterface') }
}

export class DebrisDrawInterface {
  setModelName(name: string, color: number, t: ShadowType): void { return untranslated('DebrisDrawInterface::setModelName = 0') }
  setAnimNames(initial: string, flying: string, final: string, finalFX: FXList | null): void { return untranslated('DebrisDrawInterface::setAnimNames = 0') }
}

export class TracerDrawInterface {
  setTracerParms(speed: number, length: number, width: number, color: RGBColor, initialOpacity: number): void { return untranslated('TracerDrawInterface::setTracerParms = 0') }
}

export class RopeDrawInterface {
  initRopeParms(length: number, width: number, color: RGBColor, wobbleLen: number, wobbleAmp: number, wobbleRate: number): void { return untranslated('RopeDrawInterface::initRopeParms = 0') }
  setRopeCurLen(length: number): void { return untranslated('RopeDrawInterface::setRopeCurLen = 0') }
  setRopeSpeed(curSpeed: number, maxSpeed: number, accel: number): void { return untranslated('RopeDrawInterface::setRopeSpeed = 0') }
}

export class LaserDrawInterface {
  getLaserTemplateWidth(): number { return untranslated('LaserDrawInterface::getLaserTemplateWidth = 0') }
}

export class ObjectDrawInterface {
  clientOnly_getRenderObjInfo(pos: Coord3D | null, boundingSphereRadius: Ref<number> | null, transform: Matrix3D | null): boolean { return untranslated('ObjectDrawInterface::clientOnly_getRenderObjInfo = 0') }
  clientOnly_getRenderObjBoundBox(boundbox: unknown): boolean { return untranslated('ObjectDrawInterface::clientOnly_getRenderObjBoundBox = 0') }
  clientOnly_getRenderObjBoneTransform(boneName: string, set_tm: Matrix3D | null): boolean { return untranslated('ObjectDrawInterface::clientOnly_getRenderObjBoneTransform = 0') }
  getPristineBonePositionsForConditionState(condition: ModelConditionFlags, boneNamePrefix: string | null, startIndex: number, positions: Coord3D | null, transforms: Matrix3D | null, maxBones: number): number { return untranslated('ObjectDrawInterface::getPristineBonePositionsForConditionState = 0') }
  getCurrentBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D | null, transforms: Matrix3D | null, maxBones: number): number { return untranslated('ObjectDrawInterface::getCurrentBonePositions = 0') }
  getCurrentWorldspaceClientBonePositions(boneName: string | null, transform: Matrix3D): boolean { return untranslated('ObjectDrawInterface::getCurrentWorldspaceClientBonePositions = 0') }
  getProjectileLaunchOffset(condition: ModelConditionFlags, wslot: WeaponSlotType, specificBarrelToUse: number, launchPos: Matrix3D | null, tur: WhichTurretType, turretRotPos: Coord3D | null, turretPitchPos: Coord3D | null): boolean { return untranslated('ObjectDrawInterface::getProjectileLaunchOffset = 0') }
  updateProjectileClipStatus(shotsRemaining: number, maxShots: number, slot: WeaponSlotType): void { return untranslated('ObjectDrawInterface::updateProjectileClipStatus = 0') }
  updateDrawModuleSupplyStatus(maxSupply: number, currentSupply: number): void { return untranslated('ObjectDrawInterface::updateDrawModuleSupplyStatus = 0') }
  notifyDrawModuleDependencyCleared(): void { return untranslated('ObjectDrawInterface::notifyDrawModuleDependencyCleared = 0') }
  setHidden(h: boolean): void { return untranslated('ObjectDrawInterface::setHidden = 0') }
  replaceModelConditionState(a: ModelConditionFlags): void { return untranslated('ObjectDrawInterface::replaceModelConditionState = 0') }
  replaceIndicatorColor(color: number): void { return untranslated('ObjectDrawInterface::replaceIndicatorColor = 0') }
  handleWeaponFireFX(wslot: WeaponSlotType, specificBarrelToUse: number, fxl: FXList | null, weaponSpeed: number, victimPos: Coord3D | null, damageRadius: number): boolean { return untranslated('ObjectDrawInterface::handleWeaponFireFX = 0') }
  getBarrelCount(wslot: WeaponSlotType): number { return untranslated('ObjectDrawInterface::getBarrelCount = 0') }
  setSelectable(selectable: boolean): void { return untranslated('ObjectDrawInterface::setSelectable = 0') }
  setAnimationLoopDuration(numFrames: number): void { return untranslated('ObjectDrawInterface::setAnimationLoopDuration = 0') }
  setAnimationCompletionTime(numFrames: number): void { return untranslated('ObjectDrawInterface::setAnimationCompletionTime = 0') }
  updateBonesForClientParticleSystems(): boolean { return untranslated('ObjectDrawInterface::updateBonesForClientParticleSystems = 0') }
  setAnimationFrame(frame: number): void { return untranslated('ObjectDrawInterface::setAnimationFrame = 0') }
  setPauseAnimation(pauseAnim: boolean): void { return untranslated('ObjectDrawInterface::setPauseAnimation = 0') }
  updateSubObjects(): void { return untranslated('ObjectDrawInterface::updateSubObjects = 0') }
  showSubObject(name: string, show: boolean): void { return untranslated('ObjectDrawInterface::showSubObject = 0') }
}

export class RenderCost {
  m_drawCallCount: number = 0
  m_sortedMeshCount: number = 0
  m_skinMeshCount: number = 0
  m_boneCount: number = 0
  m_shadowDrawCount: number = 0
  constructor() {  }
  destroy(): void { return untranslated('RenderCost::~RenderCost') }
  clear(): void { return untranslated('RenderCost::clear') }
  addDrawCalls(count: number): void { return untranslated('RenderCost::addDrawCalls') }
  addSortedMeshes(count: number): void { return untranslated('RenderCost::addSortedMeshes') }
  addSkinMeshes(count: number): void { return untranslated('RenderCost::addSkinMeshes') }
  addBones(count: number): void { return untranslated('RenderCost::addBones') }
  addShadowDrawCalls(count: number): void { return untranslated('RenderCost::addShadowDrawCalls') }
  getDrawCallCount(): number { return untranslated('RenderCost::getDrawCallCount') }
  getSortedMeshCount(): number { return untranslated('RenderCost::getSortedMeshCount') }
  getSkinMeshCount(): number { return untranslated('RenderCost::getSkinMeshCount') }
  getBoneCount(): number { return untranslated('RenderCost::getBoneCount') }
  getShadowDrawCount(): number { return untranslated('RenderCost::getShadowDrawCount') }
}
