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

// Translated to TypeScript and changed: W3DTerrainLogic.h and W3DTerrainLogic.cpp.

import {
  type Bridge, CachedFileInputStream, Coord3D, G, LOAD_PROGRESS_MAP_READ, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, PathfindLayerEnum, type Region3D, TerrainLogic, WorldHeightMap, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const loc = new Coord3D() // of getLayerHeight

/**
 * W3D specific implementation details for logical terrain ... we have this because the logic and visual terrain are closely tied together in that
 * they represent the same thing, but need to be broken up into logical and graphical representations
 */
export class W3DTerrainLogic extends TerrainLogic {
  /** Minimum terrain z value. */
  m_mapMinZ = 0
  /** Maximum terrain z value. */
  m_mapMaxZ = 1

  override init(): void {
    // enhancing functionality
    super.init()
    this.m_mapDX = 0
    this.m_mapDY = 0
    this.m_mapMinZ = 0
    this.m_mapMaxZ = 1
  }

  override reset(): void {
    super.reset()
    this.m_mapDX = 0
    this.m_mapDY = 0
    this.m_mapMinZ = 0
    this.m_mapMaxZ = 1
    WorldHeightMap.freeListOfMapObjects()
  }

  override newMap(saveGame: boolean): void {
    G.TheTerrainRenderObject!.loadRoadsAndBridges(this, saveGame)
    super.newMap(saveGame)
  }

  /** Device DEPENDENT implementation for load details of logical terrain. */
  override loadMap(filename: string, query: boolean): boolean {
    if (!G.TheMapCache) return false

    const fileStrm = new CachedFileInputStream()
    if (!fileStrm.open(filename)) return false

    const pStrm = fileStrm

    // allocate new height map data to read from file
    // this will be a dummy object only containing logical map data
    const terrainHeightMap = new WorldHeightMap(pStrm, true)

    // copy loaded data
    // Get the whole map, because we don't know which boundary is active yet
    this.m_mapDX = terrainHeightMap.getXExtent()
    this.m_mapDY = terrainHeightMap.getYExtent()

    // now, get all the boudnaries, and set the current active boundary to boundary 0.
    this.m_boundaries = terrainHeightMap.getAllBoundaries().map(boundary => boundary.clone())
    this.m_activeBoundary = 0

    let minHt = WorldHeightMap.getMaxHeightValue()
    let maxHt = 0

    for (let j = 0; j < this.m_mapDY; j++) {
      for (let i = 0; i < this.m_mapDX; i++) {
        const cur = terrainHeightMap.getHeight(i, j)
        if (cur < minHt) minHt = cur
        if (maxHt < cur) maxHt = cur
      }
    }
    this.m_mapMinZ = fround(minHt * MAP_HEIGHT_SCALE)
    this.m_mapMaxZ = fround(maxHt * MAP_HEIGHT_SCALE)
    // release temporary object used for loading height values
    terrainHeightMap.Release_Ref()

    if (!query) G.TheGameLogic?.updateLoadProgress(LOAD_PROGRESS_MAP_READ)

    // Note - It is very important that this get called AFTER the map is read in.  jba.
    // enhancing functionality
    if (super.loadMap(filename, query) === false) return false

    // Map file now contains lighting & time of day info.
    if (G.TheWritableGlobalData!.setTimeOfDay(G.TheWritableGlobalData!.m_timeOfDay)) G.TheGameClient!.setTimeOfDay(G.TheWritableGlobalData!.m_timeOfDay)

    return true // success
  }

  /** Get the 3D extent of the terrain in world coordinates */
  override getExtent(extent: Region3D): void {
    extent.lo.x = 0

    extent.lo.y = 0

    // Note - m_boundaries are stored in height map grids wide, so we have to
    // multiply by the grid width.
    if (this.m_boundaries.length > 0) {
      const boundary = this.m_boundaries[this.m_activeBoundary]!
      extent.hi.x = fround(boundary.x * MAP_XY_FACTOR)
      extent.hi.y = fround(boundary.y * MAP_XY_FACTOR)
    } else {
      extent.hi.x = 0
      extent.hi.y = 0
    }

    // Note - m_mapMin and Max Z are already in real coord space.
    extent.lo.z = this.m_mapMinZ
    extent.hi.z = this.m_mapMaxZ
  }

  /** Get the 3D largest bounds defined in the map. */
  override getMaximumPathfindExtent(extent: Region3D): void {
    extent.lo.x = 0

    extent.lo.y = 0
    extent.hi.x = 0
    extent.hi.y = 0

    // Note - m_boundaries are stored in height map grids wide, so we have to
    // multiply by the grid width.
    for (let i = 0; i < this.m_boundaries.length; i++) {
      const boundary = this.m_boundaries[i]!
      if (extent.hi.x < fround(boundary.x * MAP_XY_FACTOR)) extent.hi.x = fround(boundary.x * MAP_XY_FACTOR)
      if (extent.hi.y < fround(boundary.y * MAP_XY_FACTOR)) extent.hi.y = fround(boundary.y * MAP_XY_FACTOR)
    }

    // Note - m_mapMin and Max Z are already in real coord space.
    extent.lo.z = this.m_mapMinZ
    extent.hi.z = this.m_mapMaxZ
  }

  /** Leaves z as it is. */
  override getExtentIncludingBorder(extent: Region3D): void {
    extent.lo.x = 0
    extent.lo.y = 0

    const border = fround(G.TheTerrainRenderObject!.getMap()!.getBorderSizeInline() * MAP_XY_FACTOR)
    extent.lo.x = fround(extent.lo.x - border)
    extent.lo.y = fround(extent.lo.y - border)
    extent.hi.x = fround(fround(this.m_mapDX * MAP_XY_FACTOR) - border)
    extent.hi.y = fround(fround(this.m_mapDY * MAP_XY_FACTOR) - border)
  }

  override isClearLineOfSight(pos: Coord3D, posOther: Coord3D): boolean {
    if (G.TheTerrainRenderObject) return G.TheTerrainRenderObject.isClearLineOfSight(pos, posOther)
    else return false
  }

  /** W3D specific get height function for logical terrain */
  override getGroundHeight(x: number, y: number, normal: Coord3D | null = null): number {
    if (G.TheTerrainRenderObject) return G.TheTerrainRenderObject.getHeightMapHeight(x, y, normal)
    else {
      // return a default normal pointing up
      if (normal) normal.set_Real_Real_Real(0, 0, 1)
      return 0
    }
  }

  override getCornerHeights(x: number, y: number, width: number, height: number): Uint8Array {
    return G.TheTerrainRenderObject?.getCornerHeights(x, y, width, height) ?? super.getCornerHeights(x, y, width, height)
  }

  /** Get the height considering the layer. */
  override getLayerHeight(x: number, y: number, layer: PathfindLayerEnum, normal: Coord3D | null = null, clip = true): number {
    if (!G.TheTerrainRenderObject) {
      // return a default normal pointing up
      if (normal) normal.set_Real_Real_Real(0, 0, 1)
      return 0
    }

    const height = G.TheTerrainRenderObject.getHeightMapHeight(x, y, normal)

    if (layer !== PathfindLayerEnum.LAYER_GROUND) {
      loc.x = x
      loc.y = y
      loc.z = height
      if (layer === PathfindLayerEnum.LAYER_WALL) {
        if (!clip || G.TheAI!.pathfinder()!.isPointOnWall(loc)) return G.TheAI!.pathfinder()!.getWallHeight()
        else return height
      }
      let pBridge: Bridge | null
      if ((pBridge = this.findBridgeLayerAt(loc, layer, clip)) !== null) {
        const bridgeHeight = pBridge.getBridgeHeight(loc, normal)
        if (bridgeHeight > height) return bridgeHeight // Don't return bridge height if it's in the ground.
      }
    }

    return height
  }

  override isCliffCell(x: number, y: number): boolean {
    return G.TheTerrainRenderObject!.isCliffCell(x, y)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
