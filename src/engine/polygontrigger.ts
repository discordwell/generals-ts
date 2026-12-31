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

// Translated to TypeScript from GameLogic/Map/PolygonTrigger.cpp and GameLogic/PolygonTrigger.h, and changed.

import {
  type Coord3D, type DataChunkInfo, type DataChunkInput, type DataChunkOutput, G, ICoord3D, IRegion2D, K_TRIGGERS_VERSION_1, K_TRIGGERS_VERSION_2, K_TRIGGERS_VERSION_3, K_TRIGGERS_VERSION_4,
  MAP_XY_FACTOR, Snapshot, type Xfer, ref, refTo, toInt, RTS,
} from './all.ts'

const fround = Math.fround

const newPoints = (count: number): ICoord3D[] => Array.from({ length: count }, () => new ICoord3D())

/** An area of water, no matter whether it is a grid or a trigger area. */
export class WaterHandle {
  m_polygon: PolygonTrigger | null = null // valid when water is a polygon area, null if water is a grid
}

/** The areas of a map that scripts ask about, and its areas of water: see m_isWaterArea. */
export class PolygonTrigger extends Snapshot {
  m_nextPolygonTrigger: PolygonTrigger | null = null // linked list.
  m_triggerName = '' // The name of this polygon area.
  m_triggerID: number // Unique int id for the trigger.
  readonly m_waterHandle = new WaterHandle() // handle to use this polygon as a water table
  m_points: ICoord3D[] | null = null // Points that are the polygon.
  m_numPoints = 0 // Num points in m_points.
  m_sizePoints = 0 // Space allocated for m_points.
  readonly m_bounds = new IRegion2D() // 2D bounding box for quick checks.
  m_radius = 0
  m_riverStart = 0 // Identifies the start point of the river.
  m_boundsNeedsUpdate = false
  m_exportWithScripts = false
  m_isWaterArea = false // Used to specify water areas in the map.
  m_isRiver = false // Used to specify that a water area is a river.
  m_layerName = '' // Used to specify the layer in the World Builder.
  m_shouldRender = true
  m_selected = false

  static ThePolygonTriggerListPtr: PolygonTrigger | null = null
  static s_currentID = 1 // Current id for new triggers.

  constructor(initialAllocation: number) {
    super()
    if (initialAllocation < 2) initialAllocation = 2
    this.m_points = newPoints(initialAllocation)
    this.m_sizePoints = initialAllocation
    this.m_triggerID = PolygonTrigger.s_currentID++

    this.m_waterHandle.m_polygon = this
  }

  /** note - if linked, deletes linked items. */
  override destroy(): void {
    this.m_points = null

    if (this.m_nextPolygonTrigger) {
      let cur: PolygonTrigger | null = this.m_nextPolygonTrigger
      while (cur) {
        const next: PolygonTrigger | null = cur.getNext()
        cur.setNextPoly(null) // prevents recursion.
        cur.destroy()
        cur = next
      }
    }
    super.destroy()
  }

  /** increases the size of the points list. */
  reallocate(): void {
    if (this.m_numPoints === this.m_sizePoints) {
      if (this.m_sizePoints > toInt(0x7fffffff / 2)) return
      // Reallocate.
      this.m_sizePoints += this.m_sizePoints
      const newPts = newPoints(this.m_sizePoints)
      for (let i = 0; i < this.m_numPoints; i++) newPts[i]!.set(this.m_points![i]!)
      this.m_points = newPts
    }
  }

  /** Find the polygon trigger with the matching ID */
  static getPolygonTriggerByID(triggerID: number): PolygonTrigger | null {
    for (let poly = PolygonTrigger.getFirstPolygonTrigger(); poly; poly = poly.getNext()) if (poly.getID() === triggerID) return poly

    // not found
    return null
  }

  /** read a polygon triggers chunk. */
  static ParsePolygonTriggersDataChunk(file: DataChunkInput, info: DataChunkInfo, _userData: unknown): boolean {
    let maxTriggerId = 0
    let layerName = ''
    // Remove any existing polygon triggers, if any.
    PolygonTrigger.deleteTriggers() // just in case.
    let pPrevTrig: PolygonTrigger | null = null
    const loc = new ICoord3D()
    let count = file.readInt()
    while (count > 0) {
      count--
      const triggerName = file.readAsciiString()
      if (info.version >= K_TRIGGERS_VERSION_4) layerName = file.readAsciiString()
      const triggerID = file.readInt()
      let isWater = false
      if (info.version >= K_TRIGGERS_VERSION_2) isWater = file.readByte() !== 0
      let isRiver = false
      let riverStart = 0
      if (info.version >= K_TRIGGERS_VERSION_3) {
        isRiver = file.readByte() !== 0
        riverStart = file.readInt()
      }

      const numPoints = file.readInt()
      const pTrig = new PolygonTrigger((numPoints + 1) | 0)
      pTrig.setTriggerName(triggerName)
      if (info.version >= K_TRIGGERS_VERSION_4) pTrig.setLayerName(layerName)
      pTrig.setWaterArea(isWater)
      pTrig.setRiver(isRiver)
      pTrig.setRiverStart(riverStart)
      pTrig.m_triggerID = triggerID
      if (triggerID > maxTriggerId) maxTriggerId = triggerID
      for (let i = 0; i < numPoints; i++) {
        loc.x = file.readInt()
        loc.y = file.readInt()
        loc.z = file.readInt()
        pTrig.addPoint(loc)
      }
      if (!RTS.GENERALS && numPoints < 2) {
        pTrig.destroy()
        continue
      }
      if (pPrevTrig) pPrevTrig.setNextPoly(pTrig)
      else PolygonTrigger.addPolygonTrigger(pTrig)
      pPrevTrig = pTrig
    }
    if (info.version === K_TRIGGERS_VERSION_1) {
      // before water areas existed, so create a default one.
      const pTrig = new PolygonTrigger(4)
      pTrig.setWaterArea(true)
      pTrig.m_triggerID = maxTriggerId++ // the last trigger has this ID too, as in the original
      loc.x = toInt(fround(-30 * MAP_XY_FACTOR))
      loc.y = toInt(fround(-30 * MAP_XY_FACTOR))
      loc.z = 7 // The old water position.
      pTrig.addPoint(loc)
      loc.x = toInt(fround(fround(30 * MAP_XY_FACTOR) + G.TheWritableGlobalData!.m_waterExtentX))
      pTrig.addPoint(loc)
      loc.y = toInt(fround(fround(30 * MAP_XY_FACTOR) + G.TheWritableGlobalData!.m_waterExtentY))
      pTrig.addPoint(loc)
      loc.x = toInt(fround(-30 * MAP_XY_FACTOR))
      pTrig.addPoint(loc)
      if (pPrevTrig) pPrevTrig.setNextPoly(pTrig)
      else PolygonTrigger.addPolygonTrigger(pTrig)
      pPrevTrig = pTrig
    }
    PolygonTrigger.s_currentID = (maxTriggerId + 1) | 0
    return true
  }

  /** Writes a Polygon triggers chunk. */
  static WritePolygonTriggersDataChunk(chunkWriter: DataChunkOutput): void {
    chunkWriter.openDataChunk('PolygonTriggers', K_TRIGGERS_VERSION_4)

    let count = 0
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) count++
    chunkWriter.writeInt(count)
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
      chunkWriter.writeAsciiString(pTrig.getTriggerName())
      chunkWriter.writeAsciiString(pTrig.getLayerName())
      chunkWriter.writeInt(pTrig.getID())
      chunkWriter.writeByte(pTrig.isWaterArea() ? 1 : 0)
      chunkWriter.writeByte(pTrig.isRiver() ? 1 : 0)
      chunkWriter.writeInt(pTrig.getRiverStart())
      chunkWriter.writeInt(pTrig.getNumPoints())
      for (let i = 0; i < pTrig.getNumPoints(); i++) {
        const loc = pTrig.getPoint(i)!
        chunkWriter.writeInt(loc.x)
        chunkWriter.writeInt(loc.y)
        chunkWriter.writeInt(loc.z)
      }
    }

    chunkWriter.closeDataChunk()
  }

  /** Updates the bounds. */
  updateBounds(): void {
    const BIG_INT = 0x7ffff0
    const { lo, hi } = this.m_bounds
    lo.x = lo.y = BIG_INT
    hi.x = hi.y = -BIG_INT
    for (let i = 0; i < this.m_numPoints; i++) {
      const point = this.m_points![i]!
      if (point.x < lo.x) lo.x = point.x
      if (point.y < lo.y) lo.y = point.y
      if (point.x > hi.x) hi.x = point.x
      if (point.y > hi.y) hi.y = point.y
    }
    this.m_boundsNeedsUpdate = false
    const halfWidth = fround(fround((hi.x - lo.x) | 0) / 2)
    const halfHeight = fround(fround((hi.y + lo.y) | 0) / 2) // + as in the original: so the radius depends on where the area lies

    this.m_radius = fround(Math.sqrt(fround(fround(halfHeight * halfHeight) + fround(halfWidth * halfWidth))))
  }

  /** adds a trigger to the list of triggers. */
  static addPolygonTrigger(pTrigger: PolygonTrigger | null): void {
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) if (pTrig === pTrigger) return
    pTrigger!.m_nextPolygonTrigger = PolygonTrigger.ThePolygonTriggerListPtr
    PolygonTrigger.ThePolygonTriggerListPtr = pTrigger
  }

  /** removes a trigger from the list of triggers. note - does NOT delete pTrigger. */
  static removePolygonTrigger(pTrigger: PolygonTrigger | null): void {
    let pPrev: PolygonTrigger | null = null
    let pTrig = PolygonTrigger.getFirstPolygonTrigger()
    for (; pTrig; pTrig = pTrig.getNext()) {
      if (pTrig === pTrigger) break
      pPrev = pTrig
    }
    if (pTrig) {
      if (pPrev) pPrev.m_nextPolygonTrigger = pTrig.m_nextPolygonTrigger
      else PolygonTrigger.ThePolygonTriggerListPtr = pTrig.m_nextPolygonTrigger
    }
    pTrigger!.m_nextPolygonTrigger = null
  }

  /** Deletes list of triggers. */
  static deleteTriggers(): void {
    const pList = PolygonTrigger.ThePolygonTriggerListPtr
    PolygonTrigger.ThePolygonTriggerListPtr = null
    PolygonTrigger.s_currentID = 1
    pList?.destroy()
  }

  /** adds a point at the end of the polygon. */
  addPoint(point: ICoord3D): void {
    if (this.m_numPoints === this.m_sizePoints) this.reallocate()
    this.m_points![this.m_numPoints]!.set(point)
    this.m_numPoints++
    this.m_boundsNeedsUpdate = true
  }

  /** sets the point at index ndx. */
  setPoint(point: ICoord3D, ndx: number): void {
    if (ndx < 0) return
    if (ndx === this.m_numPoints) { // we are setting first available unused point
      this.addPoint(point)
      return
    }
    if (ndx > this.m_numPoints) return // Can't skip points.
    this.m_points![ndx]!.set(point)
    this.m_boundsNeedsUpdate = true
  }

  insertPoint(point: ICoord3D, ndx: number): void {
    if (ndx < 0) return
    if (ndx === this.m_numPoints) { // we are setting first available unused point
      this.addPoint(point)
      return
    }
    if (this.m_numPoints === this.m_sizePoints) this.reallocate()
    for (let i = this.m_numPoints; i > ndx; i--) this.m_points![i]!.set(this.m_points![i - 1]!)
    this.m_points![ndx]!.set(point)
    this.m_numPoints++
    this.m_boundsNeedsUpdate = true
  }

  deletePoint(ndx: number): void {
    if (ndx < 0 || ndx >= this.m_numPoints) return
    for (let i = ndx; i < this.m_numPoints - 1; i++) this.m_points![i]!.set(this.m_points![i + 1]!)
    this.m_numPoints--
    this.m_boundsNeedsUpdate = true
  }

  getCenterPoint(pOutCoord: Coord3D | null): void {
    if (!pOutCoord) return

    if (this.m_boundsNeedsUpdate) this.updateBounds()
    pOutCoord.x = fround(fround((this.m_bounds.lo.x + this.m_bounds.hi.x) | 0) / 2)
    pOutCoord.y = fround(fround((this.m_bounds.lo.y + this.m_bounds.hi.y) | 0) / 2)

    pOutCoord.z = G.TheTerrainLogic!.getGroundHeight(pOutCoord.x, pOutCoord.y)
  }

  getRadius(): number {
    if (this.m_boundsNeedsUpdate) this.updateBounds()
    return this.m_radius
  }

  pointInTrigger(point: ICoord3D): boolean {
    if (this.m_boundsNeedsUpdate) this.updateBounds()
    if (point.x < this.m_bounds.lo.x) return false
    if (point.y < this.m_bounds.lo.y) return false
    if (point.x > this.m_bounds.hi.x) return false
    if (point.y > this.m_bounds.hi.y) return false

    let inside = false
    for (let i = 0; i < this.m_numPoints; i++) {
      const pt1 = this.m_points![i]!
      const pt2 = i === this.m_numPoints - 1 ? this.m_points![0]! : this.m_points![i + 1]!
      if (pt1.y === pt2.y) continue // ignore horizontal lines.
      if (pt1.y < point.y && pt2.y < point.y) continue
      if (pt1.y >= point.y && pt2.y >= point.y) continue
      if (pt1.x < point.x && pt2.x < point.x) continue
      // Line segment crosses ray from point x->infinity.
      const dy = (pt2.y - pt1.y) | 0
      const dx = (pt2.x - pt1.x) | 0

      const intersectionX = fround(fround(pt1.x) + fround(fround(Math.imul(dx, (point.y - pt1.y) | 0)) / fround(dy)))
      if (intersectionX >= fround(point.x)) inside = !inside
    }
    return inside
  }

  getWaterHandle(): WaterHandle | null {
    if (this.isWaterArea()) return this.m_waterHandle

    return null // this polygon trigger is not a water area
  }

  isValid(): boolean {
    if (this.m_numPoints === 0) return false

    return true
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // number of data points
    xfer.xferInt(refTo(this, 'm_numPoints'))

    // xfer all data points
    for (let i = 0; i < this.m_numPoints; ++i) {
      // xfer point
      xfer.xferICoord3D(this.m_points![i]!)
    }

    // bounds
    xfer.xferIRegion2D(this.m_bounds)

    // radius
    xfer.xferReal(refTo(this, 'm_radius'))

    // bounds need update
    xfer.xferBool(refTo(this, 'm_boundsNeedsUpdate'))
  }

  override loadPostProcess(): void {}

  static getFirstPolygonTrigger(): PolygonTrigger | null { return PolygonTrigger.ThePolygonTriggerListPtr }
  setNextPoly(nextPoly: PolygonTrigger | null): void { this.m_nextPolygonTrigger = nextPoly } // Link the next map object.
  setTriggerName(name: string): void { this.m_triggerName = name }

  setLayerName(name: string): void { this.m_layerName = name }
  getLayerName(): string { return this.m_layerName }

  setShouldRender(toggle: boolean): void { this.m_shouldRender = toggle }
  getShouldRender(): boolean { return this.m_shouldRender }

  setSelected(toggle: boolean): void { this.m_selected = toggle }
  getSelected(): boolean { return this.m_selected }

  /** Get a point. */
  getPoint(ndx: number): ICoord3D | null {
    if (ndx < 0) ndx = 0
    if (ndx >= this.m_numPoints) ndx = this.m_numPoints - 1
    return this.m_points![ndx]!
  }
  getNumPoints(): number { return this.m_numPoints }
  getID(): number { return this.m_triggerID }
  getNext(): PolygonTrigger | null { return this.m_nextPolygonTrigger }
  getTriggerName(): string { return this.m_triggerName } // Gets the trigger name.
  doExportWithScripts(): boolean { return this.m_exportWithScripts }
  setDoExportWithScripts(val: boolean): void { this.m_exportWithScripts = val }
  isWaterArea(): boolean { return this.m_isWaterArea }
  setWaterArea(val: boolean): void { this.m_isWaterArea = val }
  isRiver(): boolean { return this.m_isRiver }
  setRiver(val: boolean): void { this.m_isRiver = val }
  getRiverStart(): number { return this.m_riverStart }
  setRiverStart(val: number): void { this.m_riverStart = val }
}
