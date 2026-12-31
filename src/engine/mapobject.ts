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

// Translated to TypeScript and changed: Common/MapObject.h, and MapObject from WorldHeightMap.cpp.

import {
  BridgeTowerType, Coord3D, Dict, MapObject_MO_LIGHT, MapObject_MO_SCORCH, MapObject_MO_SELECTED, MapObject_MO_WAYPOINT, type Shadow, TheKey_objectEnabled,
  TheKey_objectIndestructible, TheKey_objectInitialHealth, TheKey_objectPowered, TheKey_objectRecruitableAI, TheKey_objectTargetable, TheKey_objectUnsellable, TheKey_waypointID,
  TheKey_waypointName, type ThingTemplate, type WaypointID, normalizeAngle,
} from './all.ts'

export abstract class WorldHeightMapInterfaceClass {
  abstract getBorderSize(): number
}

const validateName = (n: string, _flags: number): string => n

/** An object that is written in the map's file, in one linked list. Do not store pointers to this class. */
export class MapObject {
  // This data is currently written out into the map data file.
  /** Location of the center of the object. */
  readonly m_location = new Coord3D()
  declare m_objectName: string
  /** thing template for map object */
  declare m_thingTemplate: ThingTemplate | null
  /** positive x is 0 degrees, angle is counterclockwise */
  declare m_angle: number
  m_nextMapObject: MapObject | null = null
  /** Bit flags. */
  declare m_flags: number
  /** general property sheet. */
  readonly m_properties = new Dict()
  // This data is runtime data, not saved in the map file.
  /** Display color. */
  m_color = 0xff << 8 // Bright green.
  /** object that renders in the 3d scene, a RenderObjClass. Only the World Builder sets it and the towers. */
  m_renderObj: unknown = null
  m_shadowObj: Shadow | null = null
  m_bridgeTowers: unknown[] = Array.from({ length: BridgeTowerType.BRIDGE_MAX_TOWERS }, () => null)
  m_runtimeFlags = 0

  static TheMapObjectListPtr: MapObject | null = null
  static readonly TheWorldDict = new Dict()

  constructor(loc: Coord3D, name: string, angle: number, flags: number, props: Dict | null, thingTemplate: ThingTemplate | null) {
    this.m_objectName = validateName(name, flags)
    this.m_thingTemplate = thingTemplate
    this.m_location.set(loc)
    this.m_angle = normalizeAngle(angle)
    this.m_flags = flags
    // Note - do NOT set TheKey_objectSelectable on creation - allow it to follow the .ini value unless specified by user action.  jba. [3/20/2003]
    if (props) {
      this.m_properties.set(props)
    } else {
      this.m_properties.setInt(TheKey_objectInitialHealth.key(), 100)
      this.m_properties.setBool(TheKey_objectEnabled.key(), true)
      this.m_properties.setBool(TheKey_objectIndestructible.key(), false)
      this.m_properties.setBool(TheKey_objectUnsellable.key(), false)
      this.m_properties.setBool(TheKey_objectPowered.key(), true)
      this.m_properties.setBool(TheKey_objectRecruitableAI.key(), true)
      this.m_properties.setBool(TheKey_objectTargetable.key(), false)
    }

    for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) this.setBridgeRenderObject(i as BridgeTowerType, null)
  }

  /** Note that deleting the head of a list deletes all linked objects in the list. */
  destroy(): void {
    this.setRenderObj(null)
    this.setShadowObj(null)
    if (this.m_nextMapObject) {
      let cur: MapObject | null = this.m_nextMapObject
      while (cur) {
        const next: MapObject | null = cur.getNext()
        cur.setNextMap(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
    for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) this.setBridgeRenderObject(i as BridgeTowerType, null)
  }

  /** return the object's property sheet. */
  getProperties(): Dict { return this.m_properties }

  /** Link the next map object. */
  setNextMap(nextMap: MapObject | null): void { this.m_nextMapObject = nextMap }
  /** The object itself: read only. */
  getLocation(): Coord3D { return this.m_location }
  getAngle(): number { return this.m_angle }
  getColor(): number { return this.m_color }
  setColor(color: number): void { this.m_color = color }
  getName(): string { return this.m_objectName }
  setName(name: string): void { this.m_objectName = name }
  setThingTemplate(thing: ThingTemplate | null): void {
    this.m_thingTemplate = thing
    if (thing) this.m_objectName = thing.getName()
  }
  getThingTemplate(): ThingTemplate | null {
    if (this.m_thingTemplate) return this.m_thingTemplate.getFinalOverride()
    return null
  }
  /** Next map object in the list.  Not a copy, don't delete it. */
  getNext(): MapObject | null { return this.m_nextMapObject }
  duplicate(): MapObject {
    const pObj = new MapObject(this.m_location, this.m_objectName, this.m_angle, this.m_flags, this.m_properties, this.m_thingTemplate)
    pObj.setColor(this.getColor())
    pObj.m_runtimeFlags = this.m_runtimeFlags
    return pObj
  }

  getFlag(flag: number): boolean { return (this.m_flags & flag) !== 0 }

  isSelected(): boolean { return (this.m_runtimeFlags & MapObject_MO_SELECTED) !== 0 }

  isLight(): boolean { return (this.m_runtimeFlags & MapObject_MO_LIGHT) !== 0 }
  isWaypoint(): boolean { return (this.m_runtimeFlags & MapObject_MO_WAYPOINT) !== 0 }
  isScorch(): boolean { return (this.m_runtimeFlags & MapObject_MO_SCORCH) !== 0 }

  setIsLight(): void { this.m_runtimeFlags |= MapObject_MO_LIGHT }
  setIsWaypoint(): void { this.m_runtimeFlags |= MapObject_MO_WAYPOINT }
  setIsScorch(): void { this.m_runtimeFlags |= MapObject_MO_SCORCH }

  setRenderObj(pObj: unknown): void { this.m_renderObj = pObj }
  setShadowObj(pObj: Shadow | null): void { this.m_shadowObj = pObj }

  setBridgeRenderObject(type: BridgeTowerType, renderObj: unknown): void {
    if (type >= 0 && type < BridgeTowerType.BRIDGE_MAX_TOWERS) this.m_bridgeTowers[type] = renderObj
  }

  getWaypointID(): WaypointID { return this.getProperties().getInt(TheKey_waypointID.key()) as WaypointID }
  getWaypointName(): string { return this.getProperties().getAsciiString(TheKey_waypointName.key()) }

  static getFirstMapObject(): MapObject | null { return MapObject.TheMapObjectListPtr }
  static getWorldDict(): Dict { return MapObject.TheWorldDict }
}
