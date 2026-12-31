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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Geometry.h. Take this line away when the file is translated.

import { Coord3D, GeometryType, INI, type Ref, Region2D, Snapshot, Xfer, untranslated } from './all.ts'

export class GeometryInfo extends Snapshot {
  m_type: GeometryType = 0 as GeometryType
  m_isSmall: boolean = false
  m_height: number = 0
  m_majorRadius: number = 0
  m_minorRadius: number = 0
  m_boundingCircleRadius: number = 0
  m_boundingSphereRadius: number = 0
  constructor(type: GeometryType, isSmall: boolean, height: number, majorRadius: number, minorRadius: number) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('GeometryInfo::GeometryInfo') }
  /** operator= */
  assign(that: GeometryInfo): this {
    this.m_type = that.m_type
    this.m_isSmall = that.m_isSmall
    this.m_height = that.m_height
    this.m_majorRadius = that.m_majorRadius
    this.m_minorRadius = that.m_minorRadius
    this.m_boundingCircleRadius = that.m_boundingCircleRadius
    this.m_boundingSphereRadius = that.m_boundingSphereRadius
    return this
  }
  clone(): GeometryInfo { return new GeometryInfo(this.m_type, this.m_isSmall, this.m_height, this.m_majorRadius, this.m_minorRadius).assign(this) }
  calcBoundingStuff(): void { return untranslated('GeometryInfo::calcBoundingStuff') }
  override crc(xfer: Xfer | null): void { return untranslated('GeometryInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GeometryInfo::xfer') }
  override loadPostProcess(): void { return untranslated('GeometryInfo::loadPostProcess') }
  static parseGeometryType(ini: INI, arg1: unknown, store: Ref<GeometryInfo>, arg3: unknown): void { return untranslated('GeometryInfo::parseGeometryType') }
  static parseGeometryIsSmall(ini: INI, arg1: unknown, store: Ref<GeometryInfo>, arg3: unknown): void { return untranslated('GeometryInfo::parseGeometryIsSmall') }
  static parseGeometryHeight(ini: INI, arg1: unknown, store: Ref<GeometryInfo>, arg3: unknown): void { return untranslated('GeometryInfo::parseGeometryHeight') }
  static parseGeometryMajorRadius(ini: INI, arg1: unknown, store: Ref<GeometryInfo>, arg3: unknown): void { return untranslated('GeometryInfo::parseGeometryMajorRadius') }
  static parseGeometryMinorRadius(ini: INI, arg1: unknown, store: Ref<GeometryInfo>, arg3: unknown): void { return untranslated('GeometryInfo::parseGeometryMinorRadius') }
  set(type: GeometryType, isSmall: boolean, height: number, majorRadius: number, minorRadius: number): void { return untranslated('GeometryInfo::set') }
  setMajorRadius(majorRadius: number): void { return untranslated('GeometryInfo::setMajorRadius') }
  setMinorRadius(minorRadius: number): void { return untranslated('GeometryInfo::setMinorRadius') }
  getGeomType(): GeometryType { return untranslated('GeometryInfo::getGeomType') }
  getIsSmall(): boolean { return untranslated('GeometryInfo::getIsSmall') }
  getMajorRadius(): number { return untranslated('GeometryInfo::getMajorRadius') }
  getMinorRadius(): number { return untranslated('GeometryInfo::getMinorRadius') }
  getBoundingCircleRadius(): number { return untranslated('GeometryInfo::getBoundingCircleRadius') }
  getBoundingSphereRadius(): number { return untranslated('GeometryInfo::getBoundingSphereRadius') }
  isIntersectedByLineSegment(loc: Coord3D, from: Coord3D, to: Coord3D): boolean { return untranslated('GeometryInfo::isIntersectedByLineSegment') }
  getFootprintArea(): number { return untranslated('GeometryInfo::getFootprintArea') }
  getMaxHeightAbovePosition(): number { return untranslated('GeometryInfo::getMaxHeightAbovePosition') }
  getMaxHeightBelowPosition(): number { return untranslated('GeometryInfo::getMaxHeightBelowPosition') }
  getZDeltaToCenterPosition(): number { return untranslated('GeometryInfo::getZDeltaToCenterPosition') }
  getCenterPosition(pos: Coord3D, center: Coord3D): void { return untranslated('GeometryInfo::getCenterPosition') }
  calcPitches(thisPos: Coord3D, that: GeometryInfo, thatPos: Coord3D, minPitch: Ref<number>, maxPitch: Ref<number>): void { return untranslated('GeometryInfo::calcPitches') }
  expandFootprint(radius: number): void { return untranslated('GeometryInfo::expandFootprint') }
  get2DBounds(geomCenter: Coord3D, angle: number, bounds: Region2D): void { return untranslated('GeometryInfo::get2DBounds') }
  makeRandomOffsetWithinFootprint(pt: Coord3D): void { return untranslated('GeometryInfo::makeRandomOffsetWithinFootprint') }
  makeRandomOffsetOnPerimeter(pt: Coord3D): void { return untranslated('GeometryInfo::makeRandomOffsetOnPerimeter') }
  clipPointToFootprint(geomCenter: Coord3D, ptToClip: Coord3D): void { return untranslated('GeometryInfo::clipPointToFootprint') }
  isPointInFootprint(geomCenter: Coord3D, pt: Coord3D): boolean { return untranslated('GeometryInfo::isPointInFootprint') }
  setMaxHeightAbovePosition(z: number): void { return untranslated('GeometryInfo::setMaxHeightAbovePosition') }
}
