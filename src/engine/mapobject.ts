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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/MapObject.h. Take this line away when the file is translated.

import { BridgeTowerType, Coord3D, Dict, Shadow, ThingTemplate, WaypointID, blank, untranslated } from './all.ts'

export class WorldHeightMapInterfaceClass {
  getBorderSize(): number { return untranslated('WorldHeightMapInterfaceClass::getBorderSize = 0') }
  getSeismicZVelocity(xIndex: number, yIndex: number): number { return untranslated('WorldHeightMapInterfaceClass::getSeismicZVelocity = 0') }
  setSeismicZVelocity(xIndex: number, yIndex: number, value: number): void { return untranslated('WorldHeightMapInterfaceClass::setSeismicZVelocity = 0') }
  getBilinearSampleSeismicZVelocity(x: number, y: number): number { return untranslated('WorldHeightMapInterfaceClass::getBilinearSampleSeismicZVelocity = 0') }
}

export class MapObject {
  m_location: Coord3D = blank(() => new Coord3D())
  m_objectName: string = ''
  m_thingTemplate: ThingTemplate | null = null
  m_angle: number = 0
  m_nextMapObject: MapObject | null = null
  m_flags: number = 0
  m_properties: Dict = blank(() => new Dict())
  m_color: number = 0
  m_renderObj: unknown = null
  m_shadowObj: Shadow | null = null
  m_bridgeTowers: (unknown)[] = Array.from({ length: 4 }, () => null)
  m_runtimeFlags: number = 0
  static TheMapObjectListPtr: MapObject | null = null
  static TheWorldDict: Dict = blank(() => new Dict())
  constructor(loc: Coord3D, name: string, angle: number, flags: number, props: Dict | null, thingTemplate: ThingTemplate | null) { untranslated('MapObject::MapObject') }
  destroy(): void { return untranslated('MapObject::~MapObject') }
  getProperties(): Dict | null { return untranslated('MapObject::getProperties') }
  setNextMap(nextMap: MapObject | null): void { return untranslated('MapObject::setNextMap') }
  getLocation(): Coord3D | null { return untranslated('MapObject::getLocation') }
  getAngle(): number { return untranslated('MapObject::getAngle') }
  getColor(): number { return untranslated('MapObject::getColor') }
  setColor(color: number): void { return untranslated('MapObject::setColor') }
  getName(): string { return untranslated('MapObject::getName') }
  setName(name: string): void { return untranslated('MapObject::setName') }
  setThingTemplate(thing: ThingTemplate | null): void { return untranslated('MapObject::setThingTemplate') }
  getThingTemplate(): ThingTemplate | null { return untranslated('MapObject::getThingTemplate') }
  getNext(): MapObject | null { return untranslated('MapObject::getNext') }
  duplicate(): MapObject | null { return untranslated('MapObject::duplicate') }
  setAngle(angle: number): void { return untranslated('MapObject::setAngle') }
  setLocation(pLoc: Coord3D | null): void { return untranslated('MapObject::setLocation') }
  setFlag(flag: number): void { return untranslated('MapObject::setFlag') }
  clearFlag(flag: number): void { return untranslated('MapObject::clearFlag') }
  getFlag(flag: number): boolean { return untranslated('MapObject::getFlag') }
  getFlags(): number { return untranslated('MapObject::getFlags') }
  isSelected(): boolean { return untranslated('MapObject::isSelected') }
  setSelected(sel: boolean): void { return untranslated('MapObject::setSelected') }
  isLight(): boolean { return untranslated('MapObject::isLight') }
  isWaypoint(): boolean { return untranslated('MapObject::isWaypoint') }
  isScorch(): boolean { return untranslated('MapObject::isScorch') }
  setIsLight(): void { return untranslated('MapObject::setIsLight') }
  setIsWaypoint(): void { return untranslated('MapObject::setIsWaypoint') }
  setIsScorch(): void { return untranslated('MapObject::setIsScorch') }
  setRenderObj(pObj: unknown): void { return untranslated('MapObject::setRenderObj') }
  getRenderObj(): unknown { return untranslated('MapObject::getRenderObj') }
  setShadowObj(pObj: Shadow | null): void { return untranslated('MapObject::setShadowObj') }
  getShadowObj(): Shadow | null { return untranslated('MapObject::getShadowObj') }
  getBridgeRenderObject(type: BridgeTowerType): unknown { return untranslated('MapObject::getBridgeRenderObject') }
  setBridgeRenderObject(type: BridgeTowerType, renderObj: unknown): void { return untranslated('MapObject::setBridgeRenderObject') }
  getWaypointID(): WaypointID { return untranslated('MapObject::getWaypointID') }
  getWaypointName(): string { return untranslated('MapObject::getWaypointName') }
  setWaypointID(i: number): void { return untranslated('MapObject::setWaypointID') }
  setWaypointName(n: string): void { return untranslated('MapObject::setWaypointName') }
  validate(): void { return untranslated('MapObject::validate') }
  verifyValidTeam(): void { return untranslated('MapObject::verifyValidTeam') }
  verifyValidUniqueID(): void { return untranslated('MapObject::verifyValidUniqueID') }
  static fastAssignAllUniqueIDs(): void { return untranslated('MapObject::fastAssignAllUniqueIDs') }
  static getFirstMapObject(): MapObject | null { return untranslated('MapObject::getFirstMapObject') }
  static getWorldDict(): Dict | null { return untranslated('MapObject::getWorldDict') }
  static countMapObjectsWithOwner(n: string): number { return untranslated('MapObject::countMapObjectsWithOwner') }
}
