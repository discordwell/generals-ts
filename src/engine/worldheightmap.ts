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


// Translated to TypeScript and changed: WorldHeightMap.h and WorldHeightMap.cpp, but for MapObject, which is in mapobject.ts.
// Texture coordinates and tiles are data here. The textures themselves are in terraintex.ts.
// The limits of isValidTotalMapSize and isValidHeightDataSize come from the reference: they keep it from reading a broken file.

import {
  AlphaEdgeTextureClass, AlphaTerrainTextureClass, type ChunkInputStream, Coord3D, DATA_LEN_BYTES, type DataChunkInfo, DataChunkInput, Dict, Dict_DataType, FLIPPED_MASK, type File,
  File_access, File_seekMode, G, GlobalData_TerrainLighting, ICoord2D, INVERTED_MASK, type InputStream, K_BLEND_TILE_VERSION_1, K_BLEND_TILE_VERSION_3, K_BLEND_TILE_VERSION_4,
  K_BLEND_TILE_VERSION_5, K_BLEND_TILE_VERSION_6, K_BLEND_TILE_VERSION_7, K_HEIGHT_MAP_VERSION_1, K_HEIGHT_MAP_VERSION_3, K_HEIGHT_MAP_VERSION_4, K_LIGHTING_VERSION_2, K_LIGHTING_VERSION_3,
  K_OBJECTS_VERSION_2, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MAX_GLOBAL_LIGHTS, MapObject, PolygonTrigger, REAL_TO_INT_FLOOR, type RGBColor, type Ref, RefCountClass, type Region2D, SidesList,
  TBlendTileInfo, TERRAIN_TGA_DIR_PATH, TEXTURE_WIDTH, TILE_BYTES_PER_PIXEL, TILE_OFFSET, TILE_PIXEL_EXTENT, TerrainTextureClass, TheKey_lightHeightAboveTerrain, TheKey_scorchType,
  TheKey_waypointID, TheKey_weather, TileData, TimeOfDay, type Weather, type WorldHeightMapInterfaceClass, ref,
} from './all.ts'

const fround = Math.fround
const toShort = (n: number): number => (n << 16) >> 16

export const K_MIN_HEIGHT = 0
export const K_MAX_HEIGHT = 255

export const NUM_SOURCE_TILES = 1024
export const NUM_BLEND_TILES = 16192
export const NUM_CLIFF_INFO = 32384
export const FLAG_VAL = 0x7ada0000
export const NUM_TEXTURE_CLASSES = 256
export const NUM_ALPHA_TILES = 12

export const WorldHeightMap_NORMAL_DRAW_WIDTH = 129
export const WorldHeightMap_NORMAL_DRAW_HEIGHT = 129
export const WorldHeightMap_STRETCH_DRAW_WIDTH = 65
export const WorldHeightMap_STRETCH_DRAW_HEIGHT = 65

const PATHFIND_CLIFF_SLOPE_LIMIT_F = fround(9.8)

/** Of the reference: 8192, since "The shroud texture spans the map and shoreline tiles pack each coordinate into 16 bits". */
const MAX_MAP_DIMENSION = 8192
const MAX_MAP_AREA = 4096 * 4096

export class TXTextureClass {
  globalTextureClass = 0
  firstTile = 0
  numTiles = 0
  width = 0
  /** True if the texture contains blend edges. */
  isBlendEdgeTile = 0
  name = ''
  readonly positionInTexture = new ICoord2D()

  clone(): TXTextureClass {
    const that = new TXTextureClass()
    that.globalTextureClass = this.globalTextureClass
    that.firstTile = this.firstTile
    that.numTiles = this.numTiles
    that.width = this.width
    that.isBlendEdgeTile = this.isBlendEdgeTile
    that.name = this.name
    that.positionInTexture.set(this.positionInTexture)
    return that
  }
}

export class TCliffInfo {
  /** Upper left uv */
  u0 = 0
  v0 = 0
  /** Lower left uv */
  u1 = 0
  v1 = 0
  /** Lower right uv */
  u2 = 0
  v2 = 0
  /** Upper right uv */
  u3 = 0
  v3 = 0
  flip = false
  /** Mutant mapping needed to get this to fit. */
  mutant = false
  /** Tile texture. */
  tileIndex = 0
}

class GDIFileStream implements InputStream {
  m_file: File
  constructor(pFile: File) { this.m_file = pFile }
  read(pData: Uint8Array, numBytes: number): number { return this.m_file.read(pData, numBytes) }
}

function isValidHeightDataSize(file: DataChunkInput, dataSize: number, width: number, height: number): boolean {
  return dataSize > 0 && dataSize === width * height && dataSize <= file.getChunkDataSizeLeft()
}

function readTerrainLighting(file: DataChunkInput, lighting: GlobalData_TerrainLighting): void {
  lighting.ambient.red = file.readReal()
  lighting.ambient.green = file.readReal()
  lighting.ambient.blue = file.readReal()
  lighting.diffuse.red = file.readReal()
  lighting.diffuse.green = file.readReal()
  lighting.diffuse.blue = file.readReal()
  lighting.lightPos.x = file.readReal()
  lighting.lightPos.y = file.readReal()
  lighting.lightPos.z = file.readReal()
}

/** Targa format:  Header, 18 bytes. Followed by idLength bytes of ascii data, by pixel data and by optional data. */
class TTargaHeader {
  /** 0 = rgb, 1 = indexed. */
  colorMapType = 0
  /** 0x1 = indexed, 0x2 = rgb, 0x8 = rle. */
  imageType = 0
  imageWidth = 0
  imageHeight = 0
  pixelDepth = 0

  /** Returns the number of bytes read. */
  read(pStr: InputStream): number {
    const bytes = new Uint8Array(18)
    const len = pStr.read(bytes, 18)
    const view = new DataView(bytes.buffer)
    this.colorMapType = bytes[1]!
    this.imageType = bytes[2]!
    this.imageWidth = view.getInt16(12, true)
    this.imageHeight = view.getInt16(14, true)
    this.pixelDepth = bytes[16]!
    return len
  }
}

/** What the blend tile gives to the four corners of a cell. Returns whether the diagonal has to be flipped. */
function setBlendAlpha(blend: TBlendTileInfo, alpha: Uint8Array): boolean {
  let needFlip = false
  alpha[0] = alpha[1] = alpha[2] = alpha[3] = 0
  if (blend.horiz) {
    // Horizontals don't need flipping unless forced because of 3way blend
    // and a diagonal in base blend layer.
    needFlip = (blend.inverted & FLIPPED_MASK) !== 0
    if (blend.inverted & INVERTED_MASK) alpha[0] = alpha[3] = 255
    else alpha[1] = alpha[2] = 255
  }
  if (blend.vert) {
    // Verticals don't need flipping unless forced because of 3way blend
    // and a diagonal in base blend layer.
    needFlip = (blend.inverted & FLIPPED_MASK) !== 0
    if (blend.inverted & INVERTED_MASK) alpha[0] = alpha[1] = 255
    else alpha[2] = alpha[3] = 255
  }
  if (blend.rightDiagonal) {
    if (blend.inverted & INVERTED_MASK) {
      alpha[1] = 255
      if (blend.longDiagonal) {
        alpha[0] = 255
        alpha[2] = 255
      }
    } else {
      // Uninverted right diagonals need flipping.
      needFlip = true
      alpha[2] = 255
      if (blend.longDiagonal) {
        alpha[1] = 255
        alpha[3] = 255
      }
    }
  }
  if (blend.leftDiagonal) {
    if (blend.inverted & INVERTED_MASK) {
      // Inverted left diagonals need flipping.
      needFlip = true
      alpha[0] = 255
      if (blend.longDiagonal) {
        alpha[1] = 255
        alpha[3] = 255
      }
    } else {
      alpha[3] = 255
      if (blend.longDiagonal) {
        alpha[0] = 255
        alpha[2] = 255
      }
    }
  }
  if (blend.customBlendEdgeClass >= 0) {
    alpha[0] = alpha[1] = alpha[2] = alpha[3] = 0
    // No alpha blend, so never need to flip.
    needFlip = false
  }
  return needFlip
}

/** If it is stretching less than this, don't adjust. */
const STRETCH_LIMIT = 1.5
/** Our tiles are currently 4 cells wide & tall, so dont' adjust to more than 4.0. */
const TILE_LIMIT = 4
const TALL_STRETCH_LIMIT = 2
const DIAMOND_STRETCH_LIMIT = fround(2.4)
const HEIGHT_SCALE = fround(MAP_HEIGHT_SCALE / MAP_XY_FACTOR)

// What getUVForNdx gives to getUVForTileIndex.
const minU = ref(0)
const minV = ref(0)
const maxU = ref(0)
const maxV = ref(0)

const s_buffer = new Uint8Array(DATA_LEN_BYTES)
const s_blendBuffer = new Uint8Array(DATA_LEN_BYTES)

const K_HORIZ = 0
const K_VERT = 1
const K_LDIAG = 2
const K_RDIAG = 3
const K_LLDIAG = 4
const K_LRDIAG = 5
const K_INV = 6

const tilesPerRow = (TEXTURE_WIDTH / (TILE_PIXEL_EXTENT + TILE_OFFSET)) | 0

/**
 * Looks for an available block of space of `width` by `width` tiles in the texture. Of each row it tries only the first place that is free.
 * Returns row and column in one number, or -1.
 */
function findSpace(availableGrid: Uint8Array, width: number): number {
  for (let row = 0; row < tilesPerRow - width + 1; row++) {
    for (let column = 0; column < tilesPerRow - width + 1; column++) {
      if (availableGrid[row * tilesPerRow + column]) {
        let open = true
        for (let i = 0; i < width && open; i++) {
          for (let j = 0; j < width && open; j++) {
            if (!availableGrid[(row + j) * tilesPerRow + column + i]) open = false
          }
        }
        if (open) return row * tilesPerRow + column
        break
      }
    }
  }
  return -1
}

/** Gives the tiles of a class their place in the texture. Returns the height that the texture needs for them, 0 if there is no place. */
function placeTiles(availableGrid: Uint8Array, texClass: TXTextureClass, tiles: (TileData | null)[]): number {
  const width = texClass.width
  const space = findSpace(availableGrid, width)
  if (space < 0) {
    texClass.positionInTexture.x = 0
    texClass.positionInTexture.y = 0
    return 0
  }
  const row = (space / tilesPerRow) | 0
  const column = space % tilesPerRow

  const xOrigin = TILE_OFFSET / 2 + column * (TILE_PIXEL_EXTENT + TILE_OFFSET)
  const yOrigin = TILE_OFFSET / 2 + row * (TILE_PIXEL_EXTENT + TILE_OFFSET)
  texClass.positionInTexture.x = xOrigin
  texClass.positionInTexture.y = yOrigin

  for (let i = 0; i < width; i++) {
    for (let j = 0; j < width; j++) {
      availableGrid[(row + j) * tilesPerRow + column + i] = 0
      const tile = tiles[texClass.firstTile + i + j * width]
      // In case we are just checking for room...
      if (!tile) continue
      tile.m_tileLocationInTexture.x = xOrigin + i * TILE_PIXEL_EXTENT
      tile.m_tileLocationInTexture.y = yOrigin + (width - j - 1) * TILE_PIXEL_EXTENT
    }
  }
  return yOrigin + width * TILE_PIXEL_EXTENT + TILE_OFFSET / 2
}

/** The heights of a map and the tiles on it. The logic reads a map once with `logicalDataOnly`, for its size, objects, areas and sides. */
export class WorldHeightMap extends RefCountClass implements WorldHeightMapInterfaceClass {
  /** Height map width. */
  m_width = 0
  /** Height map height (y size of array). */
  m_height = 0
  /** Non-playable border area. */
  m_borderSize = 0
  /** the in-game boundaries */
  m_boundaries: ICoord2D[] = []
  /** size of m_data. */
  m_dataSize = 0
  /** array of z(height) values in the height map. */
  m_data: Uint8Array | null = null

  /** array of bits to prevent ovelapping physics-update regions from doubling effects on shared cells */
  m_seismicUpdateFlag: Uint8Array | null = null
  /** width of the array holding SeismicUpdateFlags */
  m_seismicUpdateWidth = 0
  /** how fast is the dirt rising/falling at this location */
  m_seismicZVelocities: Float32Array | null = null

  /** array of bits to indicate the flip state of each cell. */
  m_cellFlipState: Uint8Array | null = null
  /** with of the array holding cellFlipState */
  m_flipStateWidth = 0
  /** array of bits to indicate the cliff state of each cell. */
  m_cellCliffState: Uint8Array | null = null

  // Texture indices.
  /** matches m_Data, indexes into m_SourceTiles. */
  m_tileNdxes: Int16Array | null = null
  /** matches m_Data, indexes into m_blendedTiles.  0 means no blend info. */
  m_blendTileNdxes: Int16Array | null = null
  /** matches m_Data, indexes into m_cliffInfo.  0 means no cliff info. */
  m_cliffInfoNdxes: Int16Array | null = null
  /** matches m_Data, indexes into m_blendedTiles.  0 means no blend info. */
  m_extraBlendTileNdxes: Int16Array | null = null

  /** Number of tiles initialized from bitmaps in m_SourceTiles. */
  m_numBitmapTiles = 0
  /** Number of tiles initialized from bitmaps in m_edgeTiles. */
  m_numEdgeTiles = 0
  /** Number of blended tiles created from bitmap tiles. There is 1, which is the implied transparent tile for non-blended tiles. */
  m_numBlendedTiles = 1

  /** Tiles for m_textureClasses */
  m_sourceTiles: (TileData | null)[] = Array.from({ length: NUM_SOURCE_TILES }, () => null)
  /** Tiles for m_edgeTextureClasses */
  m_edgeTiles: (TileData | null)[] = Array.from({ length: NUM_SOURCE_TILES }, () => null)

  /** m_numBlendedTiles of them. The C++ has NUM_BLEND_TILES, and m_extraBlendedTiles, which nobody reads. */
  m_blendedTiles: TBlendTileInfo[] = [new TBlendTileInfo()]

  /** m_numCliffInfo of them. The C++ has NUM_CLIFF_INFO. */
  m_cliffInfo: TCliffInfo[] = [new TCliffInfo()]
  /** Number of cliffInfo's used in m_cliffInfo. */
  m_numCliffInfo = 1

  // Texture classes.  There is one texture class for each bitmap read in.
  // A class may have more than one tile.  For example, if the grass bitmap is
  // 128x128, it creates 4 64x64 tiles, so the grass texture class will have 4 tiles.
  m_numTextureClasses = 0
  m_textureClasses: TXTextureClass[] = Array.from({ length: NUM_TEXTURE_CLASSES }, () => new TXTextureClass())

  // Edge Texture classes.  There is one texture class for each bitmap read in.
  // An edge class will normally have 4 tiles.
  m_numEdgeTextureClasses = 0
  m_edgeTextureClasses: TXTextureClass[] = Array.from({ length: NUM_TEXTURE_CLASSES }, () => new TXTextureClass())

  /**
   * The actual texture used to render the 3d mesh.  Note that it is basically m_SourceTiles laid out in rows, so by itself it is not useful.
   * Use GetUVData to get the mapping info for height cells to map into the texture.
   */
  m_terrainTex: TerrainTextureClass | null = null
  /** Height of m_terrainTex allocated. */
  m_terrainTexHeight = 1
  /** The texture that contains the alpha edge tiles that get blended on top of the base texture. getAlphaUVData does the mapping. */
  m_alphaTerrainTex: AlphaTerrainTextureClass | null = null
  /** Height of m_alphaTerrainTex allocated. */
  m_alphaTexHeight = 1

  /** The texture that contains custom blend edge tiles. */
  m_alphaEdgeTex: AlphaEdgeTextureClass | null = null
  /** Height of m_alphaEdgeTex allocated. */
  m_alphaEdgeHeight = 0

  // Drawing info - re the part of the map that is being drawn.
  m_drawOriginX = 0
  m_drawOriginY = 0
  m_drawWidthX = WorldHeightMap_NORMAL_DRAW_WIDTH
  m_drawHeightY = WorldHeightMap_NORMAL_DRAW_HEIGHT

  /** Tiles that hold the alpha channel info. */
  static m_alphaTiles: (TileData | null)[] = Array.from({ length: NUM_ALPHA_TILES }, () => null)

  /** Reads a height map from a file. Without a file it is the constructor for an empty map. */
  constructor(pStrm: ChunkInputStream | null = null, logicalDataOnly = false) {
    super()
    if (pStrm === null) {
      G.TheSidesList!.validateSides()
      WorldHeightMap.setupAlphaTiles()
      return
    }
    const TheGlobalData = G.TheWritableGlobalData

    if (TheGlobalData && TheGlobalData.m_stretchTerrain) {
      this.m_drawWidthX = WorldHeightMap_STRETCH_DRAW_WIDTH
      this.m_drawHeightY = WorldHeightMap_STRETCH_DRAW_HEIGHT
    }

    const file = new DataChunkInput(pStrm)

    if (logicalDataOnly) {
      file.registerParser('HeightMapData', '', WorldHeightMap.ParseSizeOnlyInChunk)
      file.registerParser('WorldInfo', '', WorldHeightMap.ParseWorldDictDataChunk)
      file.registerParser('ObjectsList', '', WorldHeightMap.ParseObjectsDataChunk)
      WorldHeightMap.freeListOfMapObjects() // just in case.
      file.registerParser('PolygonTriggers', '', PolygonTrigger.ParsePolygonTriggersDataChunk)
      PolygonTrigger.deleteTriggers() // just in case.
      G.TheSidesList!.emptySides()
      file.registerParser('SidesList', '', SidesList.ParseSidesDataChunk)
    } else {
      file.registerParser('HeightMapData', '', WorldHeightMap.ParseHeightMapDataChunk)
      file.registerParser('BlendTileData', '', WorldHeightMap.ParseBlendTileDataChunk)
      file.registerParser('GlobalLighting', '', WorldHeightMap.ParseLightingDataChunk)
    }
    if (!file.parse(this)) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    // patch bad maps.
    if (!logicalDataOnly) {
      const m_cliffInfoNdxes = this.m_cliffInfoNdxes!
      const m_blendTileNdxes = this.m_blendTileNdxes!
      const m_extraBlendTileNdxes = this.m_extraBlendTileNdxes!
      for (let i = 0; i < this.m_dataSize; i++) {
        if (m_cliffInfoNdxes[i]! < 0 || m_cliffInfoNdxes[i]! >= this.m_numCliffInfo) m_cliffInfoNdxes[i] = 0
        if (m_blendTileNdxes[i]! < 0 || m_blendTileNdxes[i]! >= this.m_numBlendedTiles) m_blendTileNdxes[i] = 0
        if (m_extraBlendTileNdxes[i]! < 0 || m_extraBlendTileNdxes[i]! >= this.m_numBlendedTiles) m_extraBlendTileNdxes[i] = 0
      }
    }
    if (TheGlobalData && TheGlobalData.m_drawEntireTerrain) {
      this.m_drawWidthX = this.m_width
      this.m_drawHeightY = this.m_height
    }
    if (this.m_drawWidthX > this.m_width) this.m_drawWidthX = this.m_width
    if (this.m_drawHeightY > this.m_height) this.m_drawHeightY = this.m_height

    G.TheSidesList!.validateSides()
    WorldHeightMap.setupAlphaTiles()
  }

  override destroy(): void {
    this.m_data = null
    this.m_tileNdxes = null
    this.m_blendTileNdxes = null
    this.m_extraBlendTileNdxes = null
    this.m_cliffInfoNdxes = null
    this.m_cellFlipState = null
    this.m_seismicUpdateFlag = null
    this.m_seismicZVelocities = null
    this.m_cellCliffState = null
    for (let i = 0; i < NUM_SOURCE_TILES; i++) {
      this.m_sourceTiles[i]?.Release_Ref()
      this.m_sourceTiles[i] = null
      this.m_edgeTiles[i]?.Release_Ref()
      this.m_edgeTiles[i] = null
    }
    // They belong to all maps. The next map that is made sets them up again.
    for (let i = 0; i < NUM_ALPHA_TILES; i++) {
      WorldHeightMap.m_alphaTiles[i]?.Release_Ref()
      WorldHeightMap.m_alphaTiles[i] = null
    }
    this.m_terrainTex?.Release_Ref()
    this.m_terrainTex = null
    this.m_alphaTerrainTex?.Release_Ref()
    this.m_alphaTerrainTex = null
    this.m_alphaEdgeTex?.Release_Ref()
    this.m_alphaEdgeTex = null
    super.destroy()
  }

  static freeListOfMapObjects(): void {
    if (MapObject.TheMapObjectListPtr) {
      MapObject.TheMapObjectListPtr.destroy()
      MapObject.TheMapObjectListPtr = null
    }
    MapObject.getWorldDict().clear()
  }

  getSourceTile(ndx: number): TileData | null {
    if (ndx >>> 0 < NUM_SOURCE_TILES) return this.m_sourceTiles[ndx]!
    return null
  }
  getEdgeTile(ndx: number): TileData | null {
    if (ndx >>> 0 < NUM_SOURCE_TILES) return this.m_edgeTiles[ndx]!
    return null
  }

  getAllBoundaries(): readonly ICoord2D[] { return this.m_boundaries }

  static getMinHeightValue(): number { return K_MIN_HEIGHT }
  static getMaxHeightValue(): number { return K_MAX_HEIGHT }

  getDataPtr(): Uint8Array | null { return this.m_data }

  /** number of vertices in x */
  getXExtent(): number { return this.m_width }
  /** number of vertices in y */
  getYExtent(): number { return this.m_height }

  getDrawOrgX(): number { return this.m_drawOriginX }
  getDrawOrgY(): number { return this.m_drawOriginY }

  getDrawWidth(): number { return this.m_drawWidthX }
  getDrawHeight(): number { return this.m_drawHeightY }
  setDrawWidth(width: number): void {
    this.m_drawWidthX = width
    if (this.m_drawWidthX > this.m_width) this.m_drawWidthX = this.m_width
  }
  setDrawHeight(height: number): void {
    this.m_drawHeightY = height
    if (this.m_drawHeightY > this.m_height) this.m_drawHeightY = this.m_height
  }
  getBorderSize(): number { return this.m_borderSize }
  getBorderSizeInline(): number { return this.m_borderSize }
  /** Get height with the offset that HeightMapRenderObjClass uses built in. */
  getDisplayHeight(x: number, y: number): number { return this.m_data![x + this.m_drawOriginX + this.m_width * (y + this.m_drawOriginY)]! }

  /** Get height in normal coordinates. */
  getHeight(xIndex: number, yIndex: number): number {
    const ndx = yIndex * this.m_width + xIndex
    if (ndx >= 0 && ndx < this.m_dataSize && this.m_data) return this.m_data[ndx]!
    else return 0
  }

  setRawHeight(xIndex: number, yIndex: number, height: number): void {
    const ndx = yIndex * this.m_width + xIndex
    if (ndx >= 0 && ndx < this.m_dataSize && this.m_data) this.m_data[ndx] = height
  }

  /** Optimized version of method to get triangle flip state of a terrain cell.  Use this instead of getAlphaUVData() whenever possible. */
  getFlipState(xIndex: number, yIndex: number): boolean {
    if (xIndex < 0 || yIndex < 0) return false
    if (yIndex >= this.m_height) return false
    if (xIndex >= this.m_width) return false
    if (!this.m_cellFlipState) return false
    return (this.m_cellFlipState[yIndex * this.m_flipStateWidth + (xIndex >> 3)]! & (1 << (xIndex & 0x7))) !== 0
  }

  /** Faster version of above function without all the safety checks - For people that do checks externally. */
  getQuickFlipState(xIndex: number, yIndex: number): boolean {
    return (this.m_cellFlipState![yIndex * this.m_flipStateWidth + (xIndex >> 3)]! & (1 << (xIndex & 0x7))) !== 0
  }

  /** Sets the value of the flip state bit. */
  setFlipState(xIndex: number, yIndex: number, value: boolean): void {
    if (xIndex < 0 || yIndex < 0) return
    if (yIndex >= this.m_height) return
    if (xIndex >= this.m_width) return
    if (!this.m_cellFlipState) return
    const curVal = yIndex * this.m_flipStateWidth + (xIndex >> 3)
    if (value) this.m_cellFlipState[curVal]! |= 1 << (xIndex & 0x7)
    else this.m_cellFlipState[curVal]! &= ~(1 << (xIndex & 0x7))
  }

  /** Clears all flip state bits. */
  clearFlipStates(): void {
    if (this.m_cellFlipState) this.m_cellFlipState.fill(0, 0, this.m_flipStateWidth * this.m_height) // clear all flags
  }

  getSeismicUpdateFlag(xIndex: number, yIndex: number): boolean {
    if (xIndex < 0 || yIndex < 0) return false
    if (yIndex >= this.m_height) return false
    if (xIndex >= this.m_width) return false
    if (!this.m_seismicUpdateFlag) return false
    return (this.m_seismicUpdateFlag[yIndex * this.m_seismicUpdateWidth + (xIndex >> 3)]! & (1 << (xIndex & 0x7))) !== 0
  }
  setSeismicUpdateFlag(xIndex: number, yIndex: number, value: boolean): void {
    if (xIndex < 0 || yIndex < 0) return
    if (yIndex >= this.m_height) return
    if (xIndex >= this.m_width) return
    if (!this.m_seismicUpdateFlag) return
    const curVal = yIndex * this.m_seismicUpdateWidth + (xIndex >> 3)
    if (value) this.m_seismicUpdateFlag[curVal]! |= 1 << (xIndex & 0x7)
    else this.m_seismicUpdateFlag[curVal]! &= ~(1 << (xIndex & 0x7))
  }
  clearSeismicUpdateFlags(): void {
    if (this.m_seismicUpdateFlag) this.m_seismicUpdateFlag.fill(0, 0, this.m_seismicUpdateWidth * this.m_height) // clear all flags
  }

  getSeismicZVelocity(xIndex: number, yIndex: number): number {
    if (xIndex < 0 || yIndex < 0) return 0
    if (yIndex >= this.m_height) return 0
    if (xIndex >= this.m_width) return 0
    if (!this.m_seismicZVelocities) return 0
    return this.m_seismicZVelocities[yIndex * this.m_width + xIndex]!
  }
  setSeismicZVelocity(xIndex: number, yIndex: number, value: number): void {
    if (xIndex < 0 || yIndex < 0) return
    if (yIndex >= this.m_height) return
    if (xIndex >= this.m_width) return
    if (!this.m_seismicZVelocities) return
    this.m_seismicZVelocities[yIndex * this.m_width + xIndex] = value
  }
  fillSeismicZVelocities(value: number): void {
    if (!this.m_seismicZVelocities) return
    for (let idx = 0; idx < this.m_width * this.m_height; ++idx) this.m_seismicZVelocities[idx] = value
  }

  getBilinearSampleSeismicZVelocity(x: number, y: number): number {
    if (x < 0 || y < 0) return 0
    if (y >= this.m_height) return 0
    if (x >= this.m_width) return 0
    if (!this.m_seismicZVelocities) return 0
    const { m_width, m_height, m_seismicZVelocities } = this

    let collector = 0
    let divisor = 0

    collector = fround(collector + m_seismicZVelocities[y * m_width + x]!)
    ++divisor

    if (y > 0) {
      collector = fround(collector + m_seismicZVelocities[(y - 1) * m_width + x]!) // bottom
      ++divisor

      if (x > 0) {
        collector = fround(collector + m_seismicZVelocities[(y - 1) * m_width + (x - 1)]!) // lower left
        ++divisor
      }
      if (x < m_width - 1) {
        collector = fround(collector + m_seismicZVelocities[(y - 1) * m_width + (x + 1)]!) // lower right
        ++divisor
      }
    }
    if (y < m_height - 1) {
      collector = fround(collector + m_seismicZVelocities[(y + 1) * m_width + x]!) // top
      ++divisor

      if (x > 0) {
        collector = fround(collector + m_seismicZVelocities[(y + 1) * m_width + (x - 1)]!) // upper left
        ++divisor
      }
      if (x < m_width - 1) {
        collector = fround(collector + m_seismicZVelocities[(y + 1) * m_width + (x + 1)]!) // upper right
        ++divisor
      }
    }
    if (x > 0) {
      collector = fround(collector + m_seismicZVelocities[y * m_width + (x - 1)]!) // left
      ++divisor
    }
    if (x < m_width - 1) {
      collector = fround(collector + m_seismicZVelocities[y * m_width + (x + 1)]!) // right
      ++divisor
    }

    collector = fround(collector / divisor)

    return collector
  }

  /** Get whether the cell is a cliff cell (impassable to ground vehicles). */
  getCliffState(xIndex: number, yIndex: number): boolean {
    if (xIndex < 0 || yIndex < 0) return false
    if (yIndex >= this.m_height) return false
    if (xIndex >= this.m_width) return false
    if (!this.m_cellCliffState) return false
    return (this.m_cellCliffState[yIndex * this.m_flipStateWidth + (xIndex >> 3)]! & (1 << (xIndex & 0x7))) !== 0
  }

  /** Sets the cliff state for a given cell. */
  setCliffState(xIndex: number, yIndex: number, state: boolean): void {
    if (xIndex < 0 || yIndex < 0) return
    if (yIndex >= this.m_height) return
    if (xIndex >= this.m_width) return
    if (!this.m_cellCliffState) return
    let flagByte = this.m_cellCliffState[yIndex * this.m_flipStateWidth + (xIndex >> 3)]!
    const flagMask = 1 << (xIndex & 0x7)
    if (state) flagByte |= flagMask
    else flagByte &= ~flagMask
    this.m_cellCliffState[yIndex * this.m_flipStateWidth + (xIndex >> 3)] = flagByte
  }

  // ----------------------------------------------------------- file reader callbacks

  static ParseWorldDictDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const d = file.readDict()
    MapObject.getWorldDict().set(d)
    const exists = ref(false)
    const theWeather = MapObject.getWorldDict().getInt(TheKey_weather.key(), exists)
    if (exists.value) G.TheWritableGlobalData!.m_weather = theWeather as Weather
    return true
  }

  /** read a global lights chunk. */
  static ParseLightingDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const { m_terrainObjectsLighting, m_terrainLighting } = G.TheWritableGlobalData!
    const { TIME_OF_DAY_FIRST } = TimeOfDay
    G.TheWritableGlobalData!.m_timeOfDay = file.readInt() as TimeOfDay

    // initialize the directions of the lights to not be totally invalid, in case old maps are read
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < MAX_GLOBAL_LIGHTS; j++) {
        for (const lighting of [m_terrainObjectsLighting[i + TIME_OF_DAY_FIRST]![j]!, m_terrainLighting[i + TIME_OF_DAY_FIRST]![j]!]) {
          lighting.ambient.red = lighting.ambient.green = lighting.ambient.blue = 0
          lighting.diffuse.red = lighting.diffuse.green = lighting.diffuse.blue = 0
          lighting.lightPos.set_Real_Real_Real(0, 0, -1)
        }
      }
    }

    for (let i = 0; i < 4; i++) {
      readTerrainLighting(file, m_terrainLighting[i + TIME_OF_DAY_FIRST]![0]!)

      readTerrainLighting(file, m_terrainObjectsLighting[i + TIME_OF_DAY_FIRST]![0]!)

      if (info.version >= K_LIGHTING_VERSION_2) {
        for (let j = 1; j < 3; j++) readTerrainLighting(file, m_terrainObjectsLighting[i + TIME_OF_DAY_FIRST]![j]!) // added support for 2 extra object lights
      }
      if (info.version >= K_LIGHTING_VERSION_3) {
        for (let j = 1; j < 3; j++) readTerrainLighting(file, m_terrainLighting[i + TIME_OF_DAY_FIRST]![j]!) // added support for 2 extra terrain lights
      }
    }
    if (!file.atEndOfChunk()) {
      const shadowColor = file.readInt() >>> 0
      if (G.TheW3DShadowManager) G.TheW3DShadowManager.setShadowColor(shadowColor)
    }
    return true
  }

  /** read the objects, each a chunk inside this one. */
  static ParseObjectsDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    file.m_currentObject = null
    file.registerParser('Object', info.label, WorldHeightMap.ParseObjectDataChunk)
    return file.parse(userData)
  }

  /** Width and height include the border. */
  static isValidTotalMapSize(width: number, height: number, borderSize: number): boolean {
    if (width <= 0 || width > MAX_MAP_DIMENSION) return false
    if (height <= 0 || height > MAX_MAP_DIMENSION) return false

    if (borderSize < 0 || borderSize > (((width - 1) / 2) | 0) || borderSize > (((height - 1) / 2) | 0)) return false

    if (width * height > MAX_MAP_AREA) return false

    return true
  }

  static ParseHeightMapDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pThis = userData as WorldHeightMap
    return pThis.ParseHeightMapData(file, info, userData)
  }

  /** What ParseHeightMapData and ParseSizeOnly have in common: size, border, boundaries and the size of the heights */
  private parseSizes(file: DataChunkInput, info: DataChunkInfo): void {
    this.m_width = file.readInt()
    this.m_height = file.readInt()
    if (info.version >= K_HEIGHT_MAP_VERSION_3) this.m_borderSize = file.readInt()
    else this.m_borderSize = 0

    if (!WorldHeightMap.isValidTotalMapSize(this.m_width, this.m_height, this.m_borderSize)) throw new Error('ERROR_CORRUPT_FILE_FORMAT')

    this.m_boundaries = []
    if (info.version >= K_HEIGHT_MAP_VERSION_4) {
      const numBorders = file.readInt()
      for (let i = 0; i < numBorders; ++i) {
        const boundary = new ICoord2D()
        boundary.x = file.readInt()
        boundary.y = file.readInt()
        this.m_boundaries.push(boundary)
      }
    } else {
      const boundary = new ICoord2D()
      boundary.x = this.m_width - 2 * this.m_borderSize
      boundary.y = this.m_height - 2 * this.m_borderSize
      this.m_boundaries.push(boundary)
    }

    this.m_dataSize = file.readInt()
    if (!isValidHeightDataSize(file, this.m_dataSize, this.m_width, this.m_height)) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    this.m_data = new Uint8Array(this.m_dataSize)
  }

  ParseHeightMapData(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    this.parseSizes(file, info)

    const numBytesX = ((this.m_width + 7) / 8) | 0 // how many bytes to fit all bitflags
    const numBytesY = this.m_height
    this.m_seismicUpdateWidth = numBytesX
    this.m_seismicUpdateFlag = new Uint8Array(numBytesX * numBytesY)
    this.clearSeismicUpdateFlags()
    this.m_seismicZVelocities = new Float32Array(this.m_dataSize)
    this.fillSeismicZVelocities(0)

    const m_data = this.m_data!
    file.readArrayOfBytes(m_data, this.m_dataSize)
    // Resize me. Width and height follow in ParseBlendTileData.
    if (info.version === K_HEIGHT_MAP_VERSION_1) {
      const newWidth = ((this.m_width + 1) / 2) | 0
      const newHeight = ((this.m_height + 1) / 2) | 0
      for (let i = 0; i < newHeight; i++) {
        for (let j = 0; j < newWidth; j++) m_data[i * newWidth + j] = m_data[2 * i * this.m_width + 2 * j]!
      }
    }
    return true
  }

  static ParseSizeOnlyInChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pThis = userData as WorldHeightMap
    return pThis.ParseSizeOnly(file, info, userData)
  }

  ParseSizeOnly(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    this.parseSizes(file, info)
    const m_data = this.m_data!
    file.readArrayOfBytes(m_data, this.m_dataSize)
    // Resize me.
    if (info.version === K_HEIGHT_MAP_VERSION_1) {
      const newWidth = ((this.m_width + 1) / 2) | 0
      const newHeight = ((this.m_height + 1) / 2) | 0
      for (let i = 0; i < newHeight; i++) {
        for (let j = 0; j < newWidth; j++) m_data[i * newWidth + j] = m_data[2 * i * this.m_width + 2 * j]!
      }
      this.m_width = newWidth
      this.m_height = newHeight
    }
    return true
  }

  static ParseBlendTileDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const pThis = userData as WorldHeightMap
    return pThis.ParseBlendTileData(file, info, userData)
  }

  /** Function to read in the tiles for a texture class. */
  readTexClass(texClass: TXTextureClass, tileData: (TileData | null)[]): void {
    let theFile: File | null = null

    // get the file from the description in TheTerrainTypes
    const terrain = G.TheTerrainTypes!.findTerrain(texClass.name)
    if (terrain === null) {
      // LOAD_TEST_ASSETS, which Electronic Arts left in the release
      theFile = G.TheFileSystem!.openFile(texClass.name, File_access.READ | File_access.BINARY)
    } else {
      const texturePath = `${TERRAIN_TGA_DIR_PATH}${terrain.getTexture()}`
      theFile = G.TheFileSystem!.openFile(texturePath, File_access.READ | File_access.BINARY)
    }

    if (theFile !== null) {
      const pStr = new GDIFileStream(theFile)
      let numTiles = WorldHeightMap.countTiles(pStr)
      theFile.seek(0, File_seekMode.START)
      if (numTiles >= texClass.numTiles) {
        numTiles = texClass.numTiles
        let width: number
        for (width = 10; width >= 1; width--) {
          if (numTiles >= width * width) {
            numTiles = width * width
            break
          }
        }
        WorldHeightMap.readTiles(pStr, tileData, width, texClass.firstTile)
      }
      theFile.close()
    }
  }

  ParseBlendTileData(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    const TheGlobalData = G.TheWritableGlobalData!
    const len = file.readInt()
    if (this.m_dataSize !== len) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    const m_dataSize = this.m_dataSize
    const m_tileNdxes = (this.m_tileNdxes = new Int16Array(m_dataSize))
    const m_cliffInfoNdxes = (this.m_cliffInfoNdxes = new Int16Array(m_dataSize))
    const m_blendTileNdxes = (this.m_blendTileNdxes = new Int16Array(m_dataSize))
    const m_extraBlendTileNdxes = (this.m_extraBlendTileNdxes = new Int16Array(m_dataSize))
    // Note - we have one less cell than the width & height. But for paranoia, allocate
    // extra row. jba.
    const numBytesX = ((this.m_width + 7) / 8) | 0 // how many bytes to fit all bitflags
    const numBytesY = this.m_height

    this.m_flipStateWidth = numBytesX

    this.m_cellFlipState = new Uint8Array(numBytesX * numBytesY)
    this.m_cellCliffState = new Uint8Array(numBytesX * numBytesY)

    file.readArrayOfBytes(new Uint8Array(m_tileNdxes.buffer), m_dataSize * 2)
    file.readArrayOfBytes(new Uint8Array(m_blendTileNdxes.buffer), m_dataSize * 2)
    if (info.version >= K_BLEND_TILE_VERSION_6) {
      file.readArrayOfBytes(new Uint8Array(m_extraBlendTileNdxes.buffer), m_dataSize * 2)
      // Allow clearing of extra blend tiles via ini and resaving of map.
      // Useful for flushing out initial maps made with buggy 3-way blending.
      if (!TheGlobalData.m_use3WayTerrainBlends) m_extraBlendTileNdxes.fill(0)
    }
    if (info.version >= K_BLEND_TILE_VERSION_5) file.readArrayOfBytes(new Uint8Array(m_cliffInfoNdxes.buffer), m_dataSize * 2)
    if (info.version >= K_BLEND_TILE_VERSION_7) {
      if (info.version === K_BLEND_TILE_VERSION_7) {
        // previous incorrect length that got used to save the file.  jba. [4/3/2003]
        const byteWidth = ((this.m_width + 1) / 8) | 0
        const data = new Uint8Array(this.m_height * byteWidth)
        file.readArrayOfBytes(data, this.m_height * byteWidth)
        for (let j = 0; j < this.m_height; j++) {
          for (let i = 0; i < byteWidth; i++) this.m_cellCliffState[j * this.m_flipStateWidth + i] = data[j * byteWidth + i]!
        }
      } else {
        file.readArrayOfBytes(this.m_cellCliffState, this.m_height * this.m_flipStateWidth)
      }
    } else {
      this.initCliffFlagsFromHeights()
    }
    this.m_numBitmapTiles = file.readInt()
    this.m_numBlendedTiles = file.readInt()
    if (info.version >= K_BLEND_TILE_VERSION_5) this.m_numCliffInfo = file.readInt()
    else this.m_numCliffInfo = 1 // cliffInfo[0] is the default info.
    // --> file loading here
    this.m_numTextureClasses = file.readInt()
    for (let i = 0; i < this.m_numTextureClasses; i++) {
      const texClass = this.m_textureClasses[i]!
      texClass.globalTextureClass = -1
      texClass.firstTile = file.readInt()
      texClass.numTiles = file.readInt()
      texClass.width = file.readInt()

      // legacy GDF data
      // used to read "m_textureClasses[i].isGDF = file.readInt();"
      file.readInt()

      texClass.name = file.readAsciiString()
      this.readTexClass(texClass, this.m_sourceTiles)
    }
    this.m_numEdgeTextureClasses = 0
    this.m_numEdgeTiles = 0
    if (info.version >= K_BLEND_TILE_VERSION_4) {
      this.m_numEdgeTiles = file.readInt()
      this.m_numEdgeTextureClasses = file.readInt()
      for (let i = 0; i < this.m_numEdgeTextureClasses; i++) {
        const texClass = this.m_edgeTextureClasses[i]!
        texClass.globalTextureClass = -1
        texClass.firstTile = file.readInt()
        texClass.numTiles = file.readInt()
        texClass.width = file.readInt()
        texClass.name = file.readAsciiString()
        this.readTexClass(texClass, this.m_edgeTiles)
      }
    }
    for (let i = 1; i < this.m_numBlendedTiles; i++) {
      const blend = (this.m_blendedTiles[i] = new TBlendTileInfo())
      blend.blendNdx = file.readInt()
      blend.horiz = file.readByte() & 0xff
      blend.vert = file.readByte() & 0xff
      blend.rightDiagonal = file.readByte() & 0xff
      blend.leftDiagonal = file.readByte() & 0xff
      blend.inverted = file.readByte() & 0xff
      // Allow clearing of extra blend tiles via ini and resaving of map.
      // Useful for flushing out initial maps made with buggy 3-way blending.
      if (!TheGlobalData.m_use3WayTerrainBlends) blend.inverted &= ~FLIPPED_MASK // filter out extra flips from 3-way

      if (info.version >= K_BLEND_TILE_VERSION_3) blend.longDiagonal = file.readByte() & 0xff
      else blend.longDiagonal = 0
      if (info.version >= K_BLEND_TILE_VERSION_4) blend.customBlendEdgeClass = file.readInt()
      else blend.customBlendEdgeClass = -1

      const flag = file.readInt()
      if (flag !== FLAG_VAL) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    }
    if (info.version >= K_BLEND_TILE_VERSION_5) {
      for (let i = 1; i < this.m_numCliffInfo; i++) {
        const cliff = (this.m_cliffInfo[i] = new TCliffInfo())
        cliff.tileIndex = toShort(file.readInt())
        cliff.u0 = file.readReal()
        cliff.v0 = file.readReal()
        cliff.u1 = file.readReal()
        cliff.v1 = file.readReal()
        cliff.u2 = file.readReal()
        cliff.v2 = file.readReal()
        cliff.u3 = file.readReal()
        cliff.v3 = file.readReal()
        cliff.flip = file.readByte() !== 0
        cliff.mutant = file.readByte() !== 0
      }
    }
    // Resize me.
    if (info.version === K_BLEND_TILE_VERSION_1) {
      const newWidth = ((this.m_width + 1) / 2) | 0
      const newHeight = ((this.m_height + 1) / 2) | 0
      for (let i = 0; i < newHeight; i++) {
        for (let j = 0; j < newWidth; j++) {
          m_tileNdxes[i * newWidth + j] = m_tileNdxes[2 * i * this.m_width + 2 * j]!
          m_blendTileNdxes[i * newWidth + j] = 0
          m_extraBlendTileNdxes[i * newWidth + j] = 0
          m_cliffInfoNdxes[i * newWidth + j] = 0
        }
      }
      this.m_numBlendedTiles = 1
      this.m_numCliffInfo = 1
      this.m_width = newWidth
      this.m_height = newHeight
      this.m_dataSize = this.m_width * this.m_height
    }
    return true
  }

  static ParseObjectDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
    // Nobody sets m_userData, so there is no map here. ParseObjectData does not ask for it.
    const pThis = file.m_userData as WorldHeightMap
    return WorldHeightMap.prototype.ParseObjectData.call(pThis, file, info, userData, info.version >= K_OBJECTS_VERSION_2)
  }

  /** read a object info chunk. */
  ParseObjectData(file: DataChunkInput, info: DataChunkInfo, userData: unknown, readDict: boolean): boolean {
    const pPrevious = file.m_currentObject as MapObject | null

    const loc = new Coord3D()
    loc.x = file.readReal()
    loc.y = file.readReal()
    loc.z = file.readReal()

    const minZ = fround(-100 * MAP_XY_FACTOR)
    const maxZ = fround(255 * 10 * MAP_HEIGHT_SCALE)

    if (info.version <= K_OBJECTS_VERSION_2) loc.z = 0

    const angle = file.readReal()
    const flags = file.readInt()
    const name = file.readAsciiString()
    let d = new Dict()
    if (readDict) d = file.readDict()

    if (loc.z < minZ || loc.z > maxZ) return true

    // create the map object
    const pThisOne = new MapObject(loc, name, angle, flags, d, G.TheThingFactory!.findTemplate(name, false))

    if (pThisOne.getProperties().getType(TheKey_waypointID.key()) === Dict_DataType.DICT_INT) pThisOne.setIsWaypoint()

    if (pThisOne.getProperties().getType(TheKey_lightHeightAboveTerrain.key()) === Dict_DataType.DICT_REAL) pThisOne.setIsLight()

    if (pThisOne.getProperties().getType(TheKey_scorchType.key()) === Dict_DataType.DICT_INT) pThisOne.setIsScorch()

    if (pPrevious) pPrevious.setNextMap(pThisOne)
    else MapObject.TheMapObjectListPtr = pThisOne
    file.m_currentObject = pThisOne
    return true
  }

  // ----------------------------------------------------------- tiles of a texture file

  /** Count how many tiles come in from a targa file. */
  static countTiles(pStr: InputStream, halfTile: Ref<boolean> | null = null): number {
    const hdr = new TTargaHeader()
    if (halfTile) halfTile.value = false
    const len = hdr.read(pStr)
    if (len !== 18) return 0
    const tileWidth = (hdr.imageWidth / TILE_PIXEL_EXTENT) | 0
    const tileHeight = (hdr.imageHeight / TILE_PIXEL_EXTENT) | 0

    if (hdr.colorMapType !== 0) return 0 // we don't do indexed at this time. jba.
    if (hdr.imageType !== 0x2 && hdr.imageType !== 0xa) return 0 // we don't do indexed at this time. jba.

    if (hdr.pixelDepth < 24) return 0
    if (hdr.pixelDepth > 32) return 0
    // 3x3 gives 9,
    // 2x2 gives 4,
    // 1x1 gives 1,
    // else 0;
    if (tileWidth > 10 || tileHeight > 10) return 0 // don't do huge images, or bad files.
    for (let width = 10; width >= 1; width--) {
      if (tileWidth >= width && tileHeight >= width) return width * width
    }
    if (halfTile && hdr.imageHeight === TILE_PIXEL_EXTENT / 2 && hdr.imageWidth === TILE_PIXEL_EXTENT / 2) {
      halfTile.value = true
      return 1
    }
    return 0
  }

  /** Break down a .tga file into a collection of tiles.  numRows * numRows total tiles, which go to `tiles` from `firstTile` on. */
  static readTiles(pStr: InputStream, tiles: (TileData | null)[], numRows: number, firstTile = 0): boolean {
    const hdr = new TTargaHeader()
    hdr.read(pStr)
    let tileWidth = (hdr.imageWidth / TILE_PIXEL_EXTENT) | 0
    let tileHeight = (hdr.imageHeight / TILE_PIXEL_EXTENT) | 0

    if (hdr.imageHeight === TILE_PIXEL_EXTENT / 2) tileHeight = 1
    if (hdr.imageWidth === TILE_PIXEL_EXTENT / 2) tileWidth = 1

    if (tileWidth < numRows && tileHeight < numRows) return false
    let compressed = false
    if (hdr.imageType & 0x08) compressed = true
    const bytesPerPixel = ((hdr.pixelDepth + 7) / 8) | 0
    if (bytesPerPixel < 3) return false
    if (bytesPerPixel > 4) return false
    for (let i = 0; i < numRows * numRows; i++) tiles[firstTile + i] ??= new TileData()
    const flag = new Uint8Array(1)
    const buf = new Uint8Array(4)
    let repeatCount = 0
    let running = false
    for (let row = 0; row < numRows * TILE_PIXEL_EXTENT; row++) {
      for (let column = 0; column < hdr.imageWidth; column++) {
        let r: number, g: number, b: number, a: number
        if (row < hdr.imageHeight) {
          if (compressed && repeatCount === 0) {
            pStr.read(flag, 1)
            repeatCount = flag[0]! & 0x7f
            repeatCount++
            if (flag[0]! & 0x80) {
              running = true
              pStr.read(buf, bytesPerPixel)
            } else {
              running = false
            }
          }
          if (compressed) repeatCount--
          if (!running) pStr.read(buf, bytesPerPixel)
          r = buf[2]!
          g = buf[1]!
          b = buf[0]!
          if (bytesPerPixel === 4) a = buf[3]!
          else a = 255 // solid alpha.
        } else {
          r = g = b = a = 0
        }
        if (column >= numRows * TILE_PIXEL_EXTENT) continue
        const tileNdx = ((column / TILE_PIXEL_EXTENT) | 0) + numRows * ((row / TILE_PIXEL_EXTENT) | 0)
        const pixelNdx = (column % TILE_PIXEL_EXTENT) + TILE_PIXEL_EXTENT * (row % TILE_PIXEL_EXTENT)

        const data = tiles[firstTile + tileNdx]!.getDataPtr()

        const pixel = pixelNdx * TILE_BYTES_PER_PIXEL
        data[pixel] = b
        data[pixel + 1] = g
        data[pixel + 2] = r
        data[pixel + 3] = a
      }
    }
    for (let i = 0; i < numRows * numRows; i++) tiles[firstTile + i]!.updateMips()
    return true
  }

  /** assigns each tile a location in the texture. */
  updateTileTexturePositions(edgeHeight: Ref<number> | null): number {
    let maxHeight = 0
    const availableGrid = new Uint8Array(tilesPerRow * tilesPerRow).fill(1)

    for (let i = 0; i < this.m_numBitmapTiles; i++) {
      const tile = this.m_sourceTiles[i]
      if (tile) {
        tile.m_tileLocationInTexture.x = 0
        tile.m_tileLocationInTexture.y = 0
      }
    }

    // put the normal tiles into the terrain texture
    for (let tileWidth = tilesPerRow; tileWidth > 0; tileWidth--) {
      for (let texClass = 0; texClass < this.m_numTextureClasses; texClass++) {
        if (this.m_textureClasses[texClass]!.width !== tileWidth) continue
        const classHeight = placeTiles(availableGrid, this.m_textureClasses[texClass]!, this.m_sourceTiles)
        if (maxHeight < classHeight) maxHeight = classHeight
      }
    }

    for (let i = 0; i < this.m_numBitmapTiles; i++) {
      const tile = this.m_edgeTiles[i]
      if (tile) {
        tile.m_tileLocationInTexture.x = 0
        tile.m_tileLocationInTexture.y = 0
      }
    }

    // put the blend edge tiles into the blend edges texture
    let maxEdgeHeight = 0
    // Reset the grid, cause we're using a different texture now.
    availableGrid.fill(1)
    for (let texClass = 0; texClass < this.m_numEdgeTextureClasses; texClass++) {
      const classHeight = placeTiles(availableGrid, this.m_edgeTextureClasses[texClass]!, this.m_edgeTiles)
      if (maxEdgeHeight < classHeight) maxEdgeHeight = classHeight
    }
    if (edgeHeight) edgeHeight.value = maxEdgeHeight
    return maxHeight
  }

  // ----------------------------------------------------------- texture coordinates

  /** Gets the texture coordinates to use.  See getTerrainTexture. */
  getUVForNdx(tileNdx: number, minU: Ref<number>, minV: Ref<number>, maxU: Ref<number>, maxV: Ref<number>, fullTile: boolean): void {
    const baseNdx = toShort(tileNdx >> 2)
    const tile = this.m_sourceTiles[baseNdx]
    if (!tile) {
      // Missing texture.
      minU.value = minV.value = maxU.value = maxV.value = 0
      return
    }
    const pos = tile.m_tileLocationInTexture
    minU.value = pos.x
    minV.value = pos.y
    maxU.value = fround(minU.value + TILE_PIXEL_EXTENT)
    maxV.value = fround(minV.value + TILE_PIXEL_EXTENT)
    minU.value = fround(minU.value / TEXTURE_WIDTH)
    minV.value = fround(minV.value / this.m_terrainTexHeight)
    maxU.value = fround(maxU.value / TEXTURE_WIDTH)
    maxV.value = fround(maxV.value / this.m_terrainTexHeight)
    if (!fullTile) {
      // Tiles are 64x64 pixels, height grids map to 32x32.
      // So get the proper quadrant of the tile.
      const midX = fround(fround(minU.value + maxU.value) / 2)
      const midY = fround(fround(minV.value + maxV.value) / 2)
      if (tileNdx & 2) maxV.value = midY // y's are flipped.
      else minV.value = midY
      if (tileNdx & 1) minU.value = midX
      else maxU.value = midX
    }
  }

  getUVForBlend(edgeClass: number, range: Region2D): void {
    const pos = this.m_edgeTextureClasses[edgeClass]!.positionInTexture
    const width = this.m_edgeTextureClasses[edgeClass]!.width
    range.lo.x = fround(pos.x / TEXTURE_WIDTH)
    range.lo.y = fround(pos.y / this.m_alphaEdgeHeight)
    range.hi.x = fround(fround(pos.x + width * TILE_PIXEL_EXTENT) / TEXTURE_WIDTH)
    range.hi.y = fround(fround(pos.y + width * TILE_PIXEL_EXTENT) / this.m_alphaEdgeHeight)
  }

  /** Get whether something is cliff indexed with the offset that HeightMapRenderObjClass uses built in. */
  isCliffMappedTexture(x: number, y: number): boolean {
    const ndx = x + this.m_drawOriginX + this.m_width * (y + this.m_drawOriginY)
    if (ndx >= 0 && ndx < this.m_dataSize) return this.m_cliffInfoNdxes![ndx] !== 0
    return false
  }

  /**
   * Gets the texture coordinates to use.  See getTerrainTexture.
   * xIndex and yIndex are the integer coorddinates into the height map.
   * U and V are the texture coordiantes for the 4 corners of a height map cell.
   * fullTile is true if we are doing 1/2 resolution height map, and require a full tile to texture  a cell.  Otherwise, we use quarter tiles per cell.
   * Returns true if the textures had to be stretched for cliffs.
   */
  getUVData(xIndex: number, yIndex: number, U: Float32Array, V: Float32Array, fullTile: boolean): boolean {
    xIndex += this.m_drawOriginX
    yIndex += this.m_drawOriginY
    const ndx = yIndex * this.m_width + xIndex
    if (ndx < this.m_dataSize && this.m_tileNdxes) {
      const tileNdx = this.m_tileNdxes[ndx]!
      return this.getUVForTileIndex(ndx, tileNdx, U, V, fullTile)
    }
    return false
  }

  /** ndx is the index into the linear height array. tileNdx is the index into the texture tiles array. The rest is as in getUVData. */
  getUVForTileIndex(ndx: number, tileNdx: number, U: Float32Array, V: Float32Array, fullTile: boolean): boolean {
    if (ndx < this.m_dataSize && this.m_tileNdxes) {
      const { m_textureClasses, m_numTextureClasses, m_terrainTexHeight } = this
      this.getUVForNdx(tileNdx, minU, minV, maxU, maxV, fullTile)
      const nU = minU.value
      const nV = minV.value
      const xU = maxU.value
      const xV = maxV.value
      U[0] = nU
      U[1] = xU
      U[2] = xU
      U[3] = nU
      V[0] = xV
      V[1] = xV
      V[2] = nV
      V[3] = nV
      if (G.TheWritableGlobalData && !G.TheWritableGlobalData.m_adjustCliffTextures) return false
      if (nU === 0) return false // missing texture.
      if (fullTile) return false
      if (this.m_cliffInfoNdxes![ndx]) {
        const info = this.m_cliffInfo[this.m_cliffInfoNdxes![ndx]!]!
        let tilesMatch = false
        const ndx1 = tileNdx >> 2
        const ndx2 = info.tileIndex >> 2
        let i: number
        for (i = 0; i < m_numTextureClasses; i++) {
          const texClass = m_textureClasses[i]!
          if (ndx1 >= texClass.firstTile && ndx1 < texClass.firstTile + texClass.numTiles) {
            tilesMatch = ndx2 >= texClass.firstTile && ndx2 < texClass.firstTile + texClass.numTiles
            break
          }
        }
        if (tilesMatch) {
          const texClass = m_textureClasses[i]!
          let minU = fround(texClass.positionInTexture.x)
          let maxV = fround(texClass.positionInTexture.y + texClass.width * TILE_PIXEL_EXTENT)
          minU = fround(minU / TEXTURE_WIDTH)
          maxV = fround(maxV / m_terrainTexHeight)
          const vFactor = (TEXTURE_WIDTH / m_terrainTexHeight) | 0
          U[0] = fround(info.u0 + minU)
          U[1] = fround(info.u1 + minU)
          U[2] = fround(info.u2 + minU)
          U[3] = fround(info.u3 + minU)
          V[0] = fround(fround(info.v0 * vFactor) + maxV)
          V[1] = fround(fround(info.v1 * vFactor) + maxV)
          V[2] = fround(fround(info.v2 * vFactor) + maxV)
          V[3] = fround(fround(info.v3 * vFactor) + maxV)
          return info.flip
        }
      }
      // old uv adjustment for cliffs. The C++ does all of the above up to m_cliffInfoNdxes once more here, with the same result.
      // check for excessive heights.
      if (ndx < this.m_dataSize - this.m_width - 1) {
        const m_data = this.m_data!
        const h0 = m_data[ndx]!
        const h1 = m_data[ndx + 1]!
        const h2 = m_data[ndx + this.m_width + 1]!
        const h3 = m_data[ndx + this.m_width]!
        const minH = Math.min(h0, h1, h2, h3)
        const maxH = Math.max(h0, h1, h2, h3)
        const deltaH = maxH - minH
        let below = 0
        let above = 0
        const belowLimit = minH + (((2 * deltaH + 1) / 3) | 0)
        const aboveLimit = minH + (((deltaH + 1) / 3) | 0)
        if (h0 < belowLimit) below++
        if (h1 < belowLimit) below++
        if (h2 < belowLimit) below++
        if (h3 < belowLimit) below++
        if (h0 > aboveLimit) above++
        if (h1 > aboveLimit) above++
        if (h2 > aboveLimit) above++
        if (h3 > aboveLimit) above++
        if (fround(deltaH * HEIGHT_SCALE) < STRETCH_LIMIT) return false

        const baseNdx = toShort(tileNdx >> 2)
        let texClass: number
        for (texClass = 0; texClass < m_numTextureClasses; texClass++) {
          const { firstTile, numTiles } = m_textureClasses[texClass]!
          if (firstTile < 0) continue
          // see if the blend tile is in a texture class, and get the right tile for xIndex, yIndex.
          if (baseNdx >= firstTile && baseNdx < firstTile + numTiles) break
        }
        if (texClass >= m_numTextureClasses) return false
        const { positionInTexture, width } = m_textureClasses[texClass]!
        let nVb = fround(positionInTexture.y)
        let xUb = fround(fround(positionInTexture.x) + width * TILE_PIXEL_EXTENT)
        let xVb = fround(nVb + width * TILE_PIXEL_EXTENT)
        nVb = fround(nVb / m_terrainTexHeight)
        xUb = fround(xUb / TEXTURE_WIDTH)
        xVb = fround(xVb / m_terrainTexHeight)
        // Now covers texture bounds.
        // too much stretch.
        let divisor = fround(TILE_LIMIT / fround(deltaH * HEIGHT_SCALE))
        if (divisor > TILE_LIMIT) divisor = TILE_LIMIT
        if (divisor < 1) divisor = 1
        const deltaV = fround(xVb - nVb)

        if (above !== 1 && below !== 1 && (above !== 2 || below !== 2)) {
          // diamond shaped.  Use default if it is not too stretched, as
          // the fix is not that appealing either.
          if (fround(deltaH * HEIGHT_SCALE) < DIAMOND_STRETCH_LIMIT) return false
        }

        if (below === 1 || above > below) {
          // we got one low guy.
          if (h0 === minH) V[0] = fround(nV + fround(deltaV / divisor))
          else if (h1 === minH) V[1] = fround(nV + fround(deltaV / divisor))
          else if (h2 === minH) V[2] = fround(xV - fround(deltaV / divisor))
          else if (h3 === minH) V[3] = fround(xV - fround(deltaV / divisor))
        } else if (above === 1 || below > above) {
          // we got one high guy
          if (h0 === maxH) V[0] = fround(nV + fround(deltaV / divisor))
          else if (h1 === maxH) V[1] = fround(nV + fround(deltaV / divisor))
          else if (h2 === maxH) V[2] = fround(xV - fround(deltaV / divisor))
          else if (h3 === maxH) V[3] = fround(xV - fround(deltaV / divisor))
        } else {
          // we got two up and two down.
          if (fround(deltaH * HEIGHT_SCALE) < TALL_STRETCH_LIMIT) return false
          let dx = fround((h3 - h2) * HEIGHT_SCALE)
          dx = fround(Math.sqrt(fround(1 + fround(dx * dx)))) // lenght of the bottom of the cell
          let dy = fround((h3 - h0) * HEIGHT_SCALE)
          dy = fround(Math.sqrt(fround(1 + fround(dy * dy)))) // length of the left side.
          if (dx < STRETCH_LIMIT) dx = 1 // don't make a seam unless there is great stretch.
          if (dy < STRETCH_LIMIT) dy = 1 // don't make a seam unless there is great stretch.
          if (dx > TILE_LIMIT) dx = TILE_LIMIT // don't tile past the texture's edge.
          if (dy > TILE_LIMIT) dy = TILE_LIMIT // don't tile past the texture's edge.
          dx = fround(dx * fround(xU - nU))
          dy = fround(dy * fround(xV - nV))
          U[0] = nU
          U[1] = fround(nU + dx)
          U[2] = fround(nU + dx)
          U[3] = nU
          V[0] = fround(nV + dy)
          V[1] = fround(nV + dy)
          V[2] = nV
          V[3] = nV
          // recalc for point 1.
          dx = fround((h1 - h0) * HEIGHT_SCALE)
          dx = fround(Math.sqrt(fround(1 + fround(dx * dx)))) // lenght of the bottom of the cell
          dy = fround((h2 - h1) * HEIGHT_SCALE)
          dy = fround(Math.sqrt(fround(1 + fround(dy * dy)))) // length of the left side.
          if (dx < STRETCH_LIMIT) dx = 1 // don't make a seam unless there is great stretch.
          if (dy < STRETCH_LIMIT) dy = 1 // don't make a seam unless there is great stretch.
          if (dx > TILE_LIMIT) dx = TILE_LIMIT // don't tile past the texture's edge.
          if (dy > TILE_LIMIT) dy = TILE_LIMIT // don't tile past the texture's edge.
          dx = fround(dx * fround(xU - nU))
          dy = fround(dy * fround(xV - nV))
          U[1] = fround(U[0] + dx)
          V[1] = fround(V[3] + dy)
        }
        // Make sure we are within the texture;
        let adjU = 0
        let adjV = 0
        for (let i = 0; i < 4; i++) {
          if (fround(nVb - V[i]!) > adjV) adjV = fround(nVb - V[i]!)
        }
        for (let i = 0; i < 4; i++) V[i] = fround(V[i]! + adjV)
        adjV = 0
        for (let i = 0; i < 4; i++) {
          if (fround(U[i]! - xUb) > adjU) adjU = fround(U[i]! - xUb)
          if (fround(V[i]! - xVb) > adjV) adjV = fround(V[i]! - xVb)
        }
        for (let i = 0; i < 4; i++) {
          U[i] = fround(U[i]! - adjU)
          V[i] = fround(V[i]! - adjV)
        }
      }
      return true
    }
    return false
  }

  /** The third texture of a cell. Here xIndex and yIndex are without the draw origin. */
  getExtraAlphaUVData(xIndex: number, yIndex: number, U: Float32Array, V: Float32Array, alpha: Uint8Array, needFlip: Ref<boolean>, cliff: Ref<boolean>): boolean {
    const ndx = yIndex * this.m_width + xIndex
    needFlip.value = false
    cliff.value = false

    if (ndx >= 0 && ndx < this.m_dataSize && this.m_tileNdxes) {
      const blendNdx = this.m_extraBlendTileNdxes![ndx]!
      if (blendNdx === 0) return false
      const blend = this.m_blendedTiles[blendNdx]!
      cliff.value = this.getUVForTileIndex(ndx, toShort(blend.blendNdx), U, V, false)
      needFlip.value = setBlendAlpha(blend, alpha)
    }

    return true
  }

  /**
   * Gets the texture coordinates to use with the alpha texture. The arguments are those of getUVData, and:
   * flip is set if we need to flip the diagonal across the cell to make the alpha coordinates blend properly.  Filling a square with 2 triangles is not symmetrical :)
   */
  getAlphaUVData(xIndex: number, yIndex: number, U: Float32Array, V: Float32Array, alpha: Uint8Array, flip: Ref<boolean>, fullTile: boolean): void {
    xIndex += this.m_drawOriginX
    yIndex += this.m_drawOriginY
    const ndx = yIndex * this.m_width + xIndex
    let stretchedForCliff = false
    let needFlip = false

    if (ndx < this.m_dataSize && this.m_tileNdxes) {
      let blendNdx = this.m_blendTileNdxes![ndx]!
      if (fullTile) blendNdx = 0
      if (blendNdx === 0) {
        stretchedForCliff = this.getUVForTileIndex(ndx, this.m_tileNdxes[ndx]!, U, V, fullTile)
        alpha[0] = alpha[1] = alpha[2] = alpha[3] = 0
        // No alpha blend, so never need to flip.
        needFlip = false
      } else {
        const blend = this.m_blendedTiles[blendNdx]!
        stretchedForCliff = this.getUVForTileIndex(ndx, toShort(blend.blendNdx), U, V, fullTile)
        needFlip = setBlendAlpha(blend, alpha)
      }
    }
    if (stretchedForCliff) {
      // If we had to stretch for clif, check heights.
      const p0 = this.getHeight(xIndex, yIndex)
      const p1 = this.getHeight(xIndex + 1, yIndex)
      const p2 = this.getHeight(xIndex + 1, yIndex + 1)
      const p3 = this.getHeight(xIndex, yIndex + 1)
      const dz1 = Math.abs(p0 - p2)
      const dz2 = Math.abs(p1 - p3)
      needFlip = dz1 > dz2
    }
    flip.value = needFlip
  }

  // ----------------------------------------------------------- textures

  /** set maximum lod level sent to the hardware. */
  setTextureLOD(lod: number): void {
    if (this.m_terrainTex) this.m_terrainTex.setLOD(lod)
  }

  /** generates if needed and returns the terrain texture */
  getTerrainTexture(): TerrainTextureClass {
    if (this.m_terrainTex === null) {
      const edgeHeight = ref(0)
      const height = this.updateTileTexturePositions(edgeHeight)
      let pow2Height = 1
      while (pow2Height < height) pow2Height *= 2
      this.m_terrainTex = new TerrainTextureClass(pow2Height)
      this.m_terrainTexHeight = this.m_terrainTex.update(this)
      this.m_alphaTerrainTex?.Release_Ref()
      this.m_alphaTerrainTex = new AlphaTerrainTextureClass(this.m_terrainTex)

      pow2Height = 1
      while (pow2Height < edgeHeight.value) pow2Height *= 2
      this.m_alphaEdgeTex?.Release_Ref()
      this.m_alphaEdgeTex = new AlphaEdgeTextureClass(pow2Height)
      this.m_alphaEdgeHeight = this.m_alphaEdgeTex.update(this)

      // Generate lookup table for determining triangle order in each terrain cell.
      // Not the best place to put this but getAlphaUVData() requires a valid terrain
      // texture to return valid values.
      const alpha = new Uint8Array(4)
      const UA = new Float32Array(4)
      const VA = new Float32Array(4)
      const flipForBlend = ref(false)
      for (let y = 0; y < this.m_height - 1; y++) {
        for (let x = 0; x < this.m_width - 1; x++) {
          this.getAlphaUVData(x, y, UA, VA, alpha, flipForBlend, false)

          this.m_cellFlipState![y * this.m_flipStateWidth + (x >> 3)]! |= (flipForBlend.value ? 1 : 0) << (x & 0x7)
        }
      }
    }

    return this.m_terrainTex
  }

  /** generates if needed and returns alpha terrain texture */
  getAlphaTerrainTexture(): AlphaTerrainTextureClass | null {
    if (this.m_alphaTerrainTex === null) this.getTerrainTexture()
    return this.m_alphaTerrainTex
  }

  /** generates if needed and returns blend edge texture */
  getEdgeTerrainTexture(): AlphaEdgeTextureClass | null {
    if (this.m_alphaEdgeTex === null) this.getTerrainTexture()
    return this.m_alphaEdgeTex
  }

  /** generates and returns the texture of a square of cells, seen from above */
  getFlatTexture(xCell: number, yCell: number, cellWidth: number, pixelsPerCell: number): TerrainTextureClass {
    if (G.TheWritableGlobalData!.m_textureReductionFactor) {
      if (G.TheWritableGlobalData!.m_textureReductionFactor > 1) pixelsPerCell = (pixelsPerCell / 4) | 0
      else pixelsPerCell = (pixelsPerCell / 2) | 0
    }
    let pow2Height = 1
    while (pow2Height < cellWidth * pixelsPerCell) pow2Height *= 2
    const newTexture = new TerrainTextureClass(pow2Height, pow2Height)
    newTexture.updateFlat(this, xCell, yCell, cellWidth, pixelsPerCell)
    return newTexture
  }

  setDrawOrg(xOrg: number, yOrg: number): boolean {
    const TheGlobalData = G.TheWritableGlobalData
    let newX = xOrg
    let newY = yOrg
    let newWidth = this.m_drawWidthX
    let newHeight = this.m_drawHeightY
    if (TheGlobalData && TheGlobalData.m_stretchTerrain) {
      newWidth = WorldHeightMap_STRETCH_DRAW_WIDTH
      newHeight = WorldHeightMap_STRETCH_DRAW_HEIGHT
    }
    if (TheGlobalData && TheGlobalData.m_drawEntireTerrain) {
      newWidth = this.m_width
      newHeight = this.m_height
    }
    if (newWidth > this.m_width) newWidth = this.m_width
    if (newHeight > this.m_height) newHeight = this.m_height
    if (newX > this.m_width - newWidth) newX = this.m_width - newWidth
    if (newX < 0) newX = 0
    if (newY > this.m_height - newHeight) newY = this.m_height - newHeight
    if (newY < 0) newY = 0
    const anythingDifferent = this.m_drawOriginX !== newX || this.m_drawOriginY !== newY || this.m_drawWidthX !== newWidth || this.m_drawHeightY !== newHeight

    if (anythingDifferent) {
      this.m_drawOriginX = newX
      this.m_drawOriginY = newY
      this.m_drawWidthX = newWidth
      this.m_drawHeightY = newHeight
      return true
    }
    return false
  }

  /** Gets global texture class. */
  getTextureClass(xIndex: number, yIndex: number, baseClass = false): number {
    const ndx = yIndex * this.m_width + xIndex
    if (ndx < 0 || ndx >= this.m_dataSize) return -1
    const textureNdx = this.m_tileNdxes![ndx]!
    if (!baseClass && (this.m_blendTileNdxes![ndx] !== 0 || this.m_extraBlendTileNdxes![ndx] !== 0)) return -1 // blended, so not of the original class.
    return this.getTextureClassFromNdx(textureNdx)
  }

  /** Sets all the cliff flags in map based on height. */
  initCliffFlagsFromHeights(): void {
    for (let xIndex = 0; xIndex < this.m_width - 1; xIndex++) {
      for (let yIndex = 0; yIndex < this.m_height - 1; yIndex++) this.setCellCliffFlagFromHeights(xIndex, yIndex)
    }
  }

  /** Sets the cliff flag for a cell based on height. */
  setCellCliffFlagFromHeights(xIndex: number, yIndex: number): void {
    const height1 = fround(this.getHeight(xIndex, yIndex) * MAP_HEIGHT_SCALE)
    const height2 = fround(this.getHeight(xIndex + 1, yIndex) * MAP_HEIGHT_SCALE)
    const height3 = fround(this.getHeight(xIndex, yIndex + 1) * MAP_HEIGHT_SCALE)
    const height4 = fround(this.getHeight(xIndex + 1, yIndex + 1) * MAP_HEIGHT_SCALE)
    let minZ = height1
    if (minZ > height2) minZ = height2
    if (minZ > height3) minZ = height3
    if (minZ > height4) minZ = height4
    let maxZ = height1
    if (maxZ < height2) maxZ = height2
    if (maxZ < height3) maxZ = height3
    if (maxZ < height4) maxZ = height4
    const cliffRange = PATHFIND_CLIFF_SLOPE_LIMIT_F
    const isCliff = fround(maxZ - minZ) > cliffRange
    this.setCliffState(xIndex, yIndex, isCliff)
  }

  /** Gets global texture class. */
  getTextureClassFromNdx(tileNdx: number): number {
    tileNdx = tileNdx >> 2
    for (let i = 0; i < this.m_numTextureClasses; i++) {
      const texClass = this.m_textureClasses[i]!
      if (texClass.firstTile < 0) continue
      // see if the blend tile is in a texture class, and get the right tile for xIndex, yIndex.
      if (tileNdx >= texClass.firstTile && tileNdx < texClass.firstTile + texClass.numTiles) return texClass.globalTextureClass
    }
    return -1
  }

  getTextureFromIndex(textureIndex: number): TXTextureClass {
    return this.m_textureClasses[textureIndex]!.clone()
  }

  getTerrainColorAt(x: number, y: number, pColor: RGBColor): void {
    let xIndex = REAL_TO_INT_FLOOR(fround(x / MAP_XY_FACTOR))
    let yIndex = REAL_TO_INT_FLOOR(fround(y / MAP_XY_FACTOR))
    xIndex += this.m_borderSize
    yIndex += this.m_borderSize
    pColor.red = pColor.green = pColor.blue = 0
    if (xIndex < 0) xIndex = 0
    if (yIndex < 0) yIndex = 0
    if (xIndex >= this.m_width) xIndex = this.m_width - 1
    if (yIndex >= this.m_height) yIndex = this.m_height - 1
    const ndx = yIndex * this.m_width + xIndex
    if (ndx < 0 || ndx >= this.m_dataSize) return
    let tileNdx = this.m_tileNdxes![ndx]!
    tileNdx = tileNdx >> 2 // We pack 4 grids into a tile.

    const pTile = this.getSourceTile(tileNdx)
    if (pTile) {
      // pTile contains the bitmap data for 4 squares.
      // Get the data mipped down to one pixel for the tile.
      const pData = pTile.getRGBDataForWidth(1)
      // Data is in microsoft bgra format.
      pColor.red = fround(pData[2]! / 255)
      pColor.green = fround(pData[1]! / 255)
      pColor.blue = fround(pData[0]! / 255)
    }
  }

  getTerrainNameAt(x: number, y: number): string {
    let xIndex = REAL_TO_INT_FLOOR(fround(x / MAP_XY_FACTOR))
    let yIndex = REAL_TO_INT_FLOOR(fround(y / MAP_XY_FACTOR))
    xIndex += this.m_borderSize
    yIndex += this.m_borderSize
    if (xIndex < 0) xIndex = 0
    if (yIndex < 0) yIndex = 0
    if (xIndex >= this.m_width) xIndex = this.m_width - 1
    if (yIndex >= this.m_height) yIndex = this.m_height - 1
    const ndx = yIndex * this.m_width + xIndex
    if (ndx < 0 || ndx >= this.m_dataSize) return ''
    let tileNdx = this.m_tileNdxes![ndx]!
    tileNdx = tileNdx >> 2 // We pack 4 grids into a tile.

    for (let i = 0; i < this.m_numTextureClasses; i++) {
      const texClass = this.m_textureClasses[i]!
      if (tileNdx >= texClass.firstTile && tileNdx < texClass.firstTile + texClass.numTiles) return texClass.name
    }
    return ''
  }

  // ----------------------------------------------------------- pixels of a cell

  /** The pixels of a cell with its blend. They stay until the next call. */
  getPointerToTileData(xIndex: number, yIndex: number, width: number): Uint8Array | null {
    const ndx = yIndex * this.m_width + xIndex
    if (yIndex < 0 || xIndex < 0 || xIndex >= this.m_width || yIndex >= this.m_height) return null
    if (ndx < 0 || ndx >= this.m_dataSize) return null
    const tileNdx = this.m_tileNdxes![ndx]!
    if (this.getRawTileData(tileNdx, width, s_buffer, DATA_LEN_BYTES)) {
      const blendTileNdx = this.m_blendTileNdxes![ndx]!
      if (blendTileNdx > 0 && blendTileNdx < NUM_BLEND_TILES) {
        const pBlend = this.m_blendedTiles[blendTileNdx]!
        if (this.getRawTileData(toShort(pBlend.blendNdx), width, s_blendBuffer, DATA_LEN_BYTES)) {
          const pAlpha = this.getRGBAlphaDataForWidth(width, pBlend)
          const limit = width * width
          for (let i = 0; i < limit; i++) {
            const at = i * 4
            const b = s_blendBuffer[at]!
            const g = s_blendBuffer[at + 1]!
            const r = s_blendBuffer[at + 2]!
            const a = pAlpha[at + 3]!
            s_buffer[at] = (((b * a) / 255) | 0) + (((s_buffer[at]! * (255 - a)) / 255) | 0)
            s_buffer[at + 1] = (((g * a) / 255) | 0) + (((s_buffer[at + 1]! * (255 - a)) / 255) | 0)
            s_buffer[at + 2] = (((r * a) / 255) | 0) + (((s_buffer[at + 2]! * (255 - a)) / 255) | 0)
            s_buffer[at + 3] = 255 // just skip alpha.  not really used. jba.
          }
        }
      }
      return s_buffer
    }

    return null
  }

  getRGBAlphaDataForWidth(width: number, pBlend: TBlendTileInfo): Uint8Array {
    let alphaTileNdx = 0
    if (pBlend.horiz) {
      alphaTileNdx = K_HORIZ
    } else if (pBlend.vert) {
      alphaTileNdx = K_VERT
    } else if (pBlend.rightDiagonal) {
      alphaTileNdx = K_RDIAG
      if (pBlend.longDiagonal) alphaTileNdx = K_LRDIAG
    } else if (pBlend.leftDiagonal) {
      alphaTileNdx = K_LDIAG
      if (pBlend.longDiagonal) alphaTileNdx = K_LLDIAG
    }
    if (pBlend.inverted) alphaTileNdx += K_INV
    return WorldHeightMap.m_alphaTiles[alphaTileNdx]!.getRGBDataForWidth(width)
  }

  static setupAlphaTiles(): void {
    if (WorldHeightMap.m_alphaTiles[0] !== null) return
    for (let k = 0; k < NUM_ALPHA_TILES; k++) {
      const blendInfo = new TBlendTileInfo()
      let baseK = k
      if (k >= K_INV) {
        blendInfo.inverted = 1
        baseK -= K_INV
      }
      switch (baseK) {
        case K_HORIZ: blendInfo.horiz = 1; break
        case K_VERT: blendInfo.vert = 1; break
        case K_LDIAG: blendInfo.leftDiagonal = 1; break
        case K_RDIAG: blendInfo.rightDiagonal = 1; break
        case K_LLDIAG: blendInfo.leftDiagonal = 1; blendInfo.longDiagonal = 1; break
        case K_LRDIAG: blendInfo.rightDiagonal = 1; blendInfo.longDiagonal = 1; break
      }
      const pTile = (WorldHeightMap.m_alphaTiles[k] = new TileData())

      const data = pTile.getDataPtr()
      let pDest = 0
      for (let j = 0; j < TILE_PIXEL_EXTENT; j++) {
        for (let i = 0; i < TILE_PIXEL_EXTENT; i++) {
          let h = i
          let v = j
          let alpha = 255 // 0 - 255.
          if (blendInfo.horiz) {
            if (!blendInfo.inverted) h = TILE_PIXEL_EXTENT - h - 1
            alpha = ((alpha * h) / (TILE_PIXEL_EXTENT - 1)) | 0
          } else if (blendInfo.vert) {
            if (!blendInfo.inverted) v = TILE_PIXEL_EXTENT - v - 1
            alpha = ((alpha * v) / (TILE_PIXEL_EXTENT - 1)) | 0
          } else if (blendInfo.rightDiagonal) {
            h = TILE_PIXEL_EXTENT - h - 1
            if (!blendInfo.inverted) v = TILE_PIXEL_EXTENT - v - 1
            v += h // angled
            if (blendInfo.longDiagonal) v -= TILE_PIXEL_EXTENT
            alpha = ((alpha * v) / (TILE_PIXEL_EXTENT - 1)) | 0
          } else if (blendInfo.leftDiagonal) {
            if (!blendInfo.inverted) v = TILE_PIXEL_EXTENT - v - 1
            v += h // angled
            if (blendInfo.longDiagonal) v -= TILE_PIXEL_EXTENT
            alpha = ((alpha * v) / (TILE_PIXEL_EXTENT - 1)) | 0
          }

          if (alpha > 255) alpha = 255
          if (alpha < 0) alpha = 0
          alpha = 255 - alpha

          pDest += 3 // skip blue, green & red bytes.
          data[pDest] = alpha // alpha.
          pDest++
        }
      }
      pTile.updateMips()
    }
  }

  /** Copies a quarter of a tile, width by width pixels, to the buffer. */
  getRawTileData(tileNdx: number, width: number, buffer: Uint8Array, bufLen: number): boolean {
    let pSrc: TileData | null = null
    if (((tileNdx / 4) | 0) < NUM_SOURCE_TILES) pSrc = this.m_sourceTiles[((tileNdx / 4) | 0)] ?? null
    if (bufLen < width * width * TILE_BYTES_PER_PIXEL) return false
    if (pSrc && pSrc.hasRGBDataForWidth(2 * width)) {
      const pSrcData = pSrc.getRGBDataForWidth(2 * width)
      let xOffset = 0
      let yOffset = 0
      if (tileNdx & 1) xOffset = width
      if (tileNdx & 2) yOffset = width
      for (let j = 0; j < width; j++) {
        const pDestData = j * width * TILE_BYTES_PER_PIXEL
        let from = (j + yOffset) * width * TILE_BYTES_PER_PIXEL * 2
        from += xOffset * TILE_BYTES_PER_PIXEL
        for (let i = 0; i < width * TILE_BYTES_PER_PIXEL; i++) buffer[pDestData + i] = pSrcData[from + i]!
      }
      return true
    }
    return false
  }
}
