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

// Translated to TypeScript and changed: DrawModule.h and DrawModule.cpp. Bones are given in lists whose elements the caller makes.

import { type Coord3D, DrawableModule, type FXList, type Matrix3D, type ModelConditionFlags, type ModuleData, ModuleInterfaceType, ModuleType, type OBBoxClass, type RGBColor, type Ref, type ShadowType, type TerrainDecalType, type Thing, type WeaponSlotType, type WhichTurretType, type Xfer, ref } from './all.ts'

export abstract class DrawModule extends DrawableModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }
  override crc(xfer: Xfer | null): void { super.crc(xfer) }
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
  static getModuleType(): ModuleType { return ModuleType.MODULETYPE_DRAW }
  static getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_DRAW }
  abstract doDrawModule(transformMtx: Matrix3D | null): void
  abstract setShadowsEnabled(enable: boolean): void
  abstract releaseShadows(): void
  abstract allocateShadows(): void
  setTerrainDecal(type: TerrainDecalType): void {}
  setTerrainDecalSize(x: number, y: number): void {}
  setTerrainDecalOpacity(o: number): void {}
  abstract setFullyObscuredByShroud(fullyObscured: boolean): void
  isVisible(): boolean { return true }
  abstract reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void
  abstract reactToGeometryChange(): void
  isLaser(): boolean { return false }
  getObjectDrawInterface(): ObjectDrawInterface | null { return null }
  getDebrisDrawInterface(): DebrisDrawInterface | null { return null }
  getTracerDrawInterface(): TracerDrawInterface | null { return null }
  getRopeDrawInterface(): RopeDrawInterface | null { return null }
  getLaserDrawInterface(): LaserDrawInterface | null { return null }
}

export abstract class DebrisDrawInterface {
  abstract setModelName(name: string, color: number, t: ShadowType): void
  abstract setAnimNames(initial: string, flying: string, final: string, finalFX: FXList | null): void
}

export abstract class TracerDrawInterface {
  abstract setTracerParms(speed: number, length: number, width: number, color: RGBColor, initialOpacity: number): void
}

export abstract class RopeDrawInterface {
  abstract initRopeParms(length: number, width: number, color: RGBColor, wobbleLen: number, wobbleAmp: number, wobbleRate: number): void
  abstract setRopeCurLen(length: number): void
  abstract setRopeSpeed(curSpeed: number, maxSpeed: number, accel: number): void
}

export abstract class LaserDrawInterface {
  abstract getLaserTemplateWidth(): number
}

export abstract class ObjectDrawInterface {
  abstract clientOnly_getRenderObjInfo(pos: Coord3D | null, boundingSphereRadius: Ref<number> | null, transform: Matrix3D | null): boolean
  abstract clientOnly_getRenderObjBoundBox(boundbox: OBBoxClass): boolean
  abstract clientOnly_getRenderObjBoneTransform(boneName: string, set_tm: Matrix3D | null): boolean
  abstract getPristineBonePositionsForConditionState(condition: ModelConditionFlags, boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number
  abstract getCurrentBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number
  abstract getCurrentWorldspaceClientBonePositions(boneName: string | null, transform: Matrix3D): boolean
  abstract getProjectileLaunchOffset(condition: ModelConditionFlags, wslot: WeaponSlotType, specificBarrelToUse: number, launchPos: Matrix3D | null, tur: WhichTurretType, turretRotPos: Coord3D | null, turretPitchPos: Coord3D | null): boolean
  abstract updateProjectileClipStatus(shotsRemaining: number, maxShots: number, slot: WeaponSlotType): void
  abstract updateDrawModuleSupplyStatus(maxSupply: number, currentSupply: number): void
  abstract notifyDrawModuleDependencyCleared(): void
  abstract setHidden(h: boolean): void
  abstract replaceModelConditionState(a: ModelConditionFlags): void
  abstract replaceIndicatorColor(color: number): void
  abstract handleWeaponFireFX(wslot: WeaponSlotType, specificBarrelToUse: number, fxl: FXList | null, weaponSpeed: number, victimPos: Coord3D | null, damageRadius: number): boolean
  abstract getBarrelCount(wslot: WeaponSlotType): number
  abstract setSelectable(selectable: boolean): void
  abstract setAnimationLoopDuration(numFrames: number): void
  abstract setAnimationCompletionTime(numFrames: number): void
  abstract updateBonesForClientParticleSystems(): boolean
  abstract setAnimationFrame(frame: number): void
  abstract setPauseAnimation(pauseAnim: boolean): void
  abstract updateSubObjects(): void
  abstract showSubObject(name: string, show: boolean): void
}

export class RenderCost {
  m_drawCallCount: number = 0
  m_sortedMeshCount: number = 0
  m_skinMeshCount: number = 0
  m_boneCount: number = 0
  m_shadowDrawCount: number = 0
  constructor() { this.clear() }
  destroy(): void {}
  clear(): void { this.m_drawCallCount = this.m_sortedMeshCount = this.m_boneCount = this.m_skinMeshCount = this.m_shadowDrawCount = 0 }
  addDrawCalls(count: number): void { this.m_drawCallCount += count }
  addSortedMeshes(count: number): void { this.m_sortedMeshCount += count }
  addSkinMeshes(count: number): void { this.m_skinMeshCount += count }
  addBones(count: number): void { this.m_boneCount += count }
  addShadowDrawCalls(count: number): void { this.m_shadowDrawCount += count }
  getDrawCallCount(): number { return this.m_drawCallCount }
  getSortedMeshCount(): number { return this.m_sortedMeshCount }
  getSkinMeshCount(): number { return this.m_skinMeshCount }
  getBoneCount(): number { return this.m_boneCount }
  getShadowDrawCount(): number { return this.m_shadowDrawCount }
}
