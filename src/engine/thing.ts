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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Thing.h. Take this line away when the file is translated.

import { Coord3D, Drawable, KindOfMaskType, KindOfType, Matrix3D, Object, ThingTemplate, blank, untranslated } from './all.ts'

export class Thing {
  m_template: ThingTemplate | null = null
  m_transform: Matrix3D = blank(() => new Matrix3D())
  m_cachedPos: Coord3D = blank(() => new Coord3D())
  m_cachedAngle: number = 0
  m_cachedDirVector: Coord3D = blank(() => new Coord3D())
  m_cachedAltitudeAboveTerrain: number = 0
  m_cachedAltitudeAboveTerrainOrWater: number = 0
  m_cacheFlags: number = 0
  constructor(thingTemplate: ThingTemplate | null) { untranslated('Thing::Thing') }
  destroy(): void { return untranslated('Thing::~Thing') }
  getTemplate(): ThingTemplate | null { return untranslated('Thing::getTemplate') }
  isKindOf(t: KindOfType): boolean { return untranslated('Thing::isKindOf') }
  isKindOfMulti(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): boolean { return untranslated('Thing::isKindOfMulti') }
  isAnyKindOf(anyKindOf: KindOfMaskType): boolean { return untranslated('Thing::isAnyKindOf') }
  setPosition(pos: Coord3D | null): void { return untranslated('Thing::setPosition') }
  setPositionZ(z: number): void { return untranslated('Thing::setPositionZ') }
  setOrientation(angle: number): void { return untranslated('Thing::setOrientation') }
  getPosition(): Coord3D | null { return untranslated('Thing::getPosition') }
  getOrientation(): number { return untranslated('Thing::getOrientation') }
  getUnitDirectionVector2D(): Coord3D | null { return untranslated('Thing::getUnitDirectionVector2D') }
  getUnitDirectionVector2D_Coord3D(dir: Coord3D): void { return untranslated('Thing::getUnitDirectionVector2D(Coord3D &)') }
  getUnitDirectionVector3D(dir: Coord3D): void { return untranslated('Thing::getUnitDirectionVector3D') }
  getHeightAboveTerrain(): number { return untranslated('Thing::getHeightAboveTerrain') }
  getHeightAboveTerrainOrWater(): number { return untranslated('Thing::getHeightAboveTerrainOrWater') }
  isAboveTerrain(): boolean { return untranslated('Thing::isAboveTerrain') }
  isAboveTerrainOrWater(): boolean { return untranslated('Thing::isAboveTerrainOrWater') }
  isSignificantlyAboveTerrain(): boolean { return untranslated('Thing::isSignificantlyAboveTerrain') }
  convertBonePosToWorldPos(bonePos: Coord3D | null, boneTransform: Matrix3D | null, worldPos: Coord3D | null, worldTransform: Matrix3D | null): void { return untranslated('Thing::convertBonePosToWorldPos') }
  setTransformMatrix(mx: Matrix3D | null): void { return untranslated('Thing::setTransformMatrix') }
  getTransformMatrix(): Matrix3D | null { return untranslated('Thing::getTransformMatrix') }
  transformPoint(in_: Coord3D | null, out: Coord3D | null): void { return untranslated('Thing::transformPoint') }
  calculateHeightAboveTerrain(): number { return untranslated('Thing::calculateHeightAboveTerrain') }
  asObjectMeth(): Object | null { return untranslated('Thing::asObjectMeth') }
  asDrawableMeth(): Drawable | null { return untranslated('Thing::asDrawableMeth') }
  reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void { return untranslated('Thing::reactToTransformChange = 0') }
}
