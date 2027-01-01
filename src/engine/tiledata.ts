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

// Translated to TypeScript and changed: TileData.h and TileData.cpp.

import { ICoord2D, RefCountClass } from './all.ts'

/** AND this with TBlendTileInfo.inverted to get actual inverted state */
export const INVERTED_MASK = 0x1
/** AND this with TBlendTileInfo.inverted to get forced flip state (for horizontal/vertical flips). */
export const FLIPPED_MASK = 0x2
export const TILE_PIXEL_EXTENT = 64
export const TILE_BYTES_PER_PIXEL = 4
export const DATA_LEN_BYTES = TILE_PIXEL_EXTENT * TILE_PIXEL_EXTENT * TILE_BYTES_PER_PIXEL
export const TILE_PIXEL_EXTENT_MIP1 = 32
export const TILE_PIXEL_EXTENT_MIP2 = 16
export const TILE_PIXEL_EXTENT_MIP3 = 8
export const TILE_PIXEL_EXTENT_MIP4 = 4
export const TILE_PIXEL_EXTENT_MIP5 = 2
export const TILE_PIXEL_EXTENT_MIP6 = 1
export const TEXTURE_WIDTH = 2048

/** The six flags are bytes, and `inverted` holds two bits. */
export class TBlendTileInfo {
  blendNdx = 0
  horiz = 0
  vert = 0
  rightDiagonal = 0
  leftDiagonal = 0
  inverted = 0
  longDiagonal = 0
  /** Class of texture for a blend edge.  -1 means use alpha. */
  customBlendEdgeClass = 0
}

const newMip = (extent: number): Uint8Array => new Uint8Array(extent * extent * TILE_BYTES_PER_PIXEL)

/** This class holds the bitmap data from the .tga texture files: bytes b, g, r, a, and the first pixel is the lower left one. */
export class TileData extends RefCountClass {
  declare m_tileData: Uint8Array
  /** Mipped down copies of the tile data. */
  declare m_tileDataMip32: Uint8Array
  declare m_tileDataMip16: Uint8Array
  declare m_tileDataMip8: Uint8Array
  declare m_tileDataMip4: Uint8Array
  declare m_tileDataMip2: Uint8Array
  declare m_tileDataMip1: Uint8Array

  readonly m_tileLocationInTexture = new ICoord2D()

  /** Not in the C++: `like` is a tile of the same picture for another map, which gave it another place. Nobody writes into the pictures behind updateMips. */
  constructor(like: TileData | null = null) {
    super()
    this.m_tileData = like?.m_tileData ?? newMip(TILE_PIXEL_EXTENT)
    this.m_tileDataMip32 = like?.m_tileDataMip32 ?? newMip(TILE_PIXEL_EXTENT_MIP1)
    this.m_tileDataMip16 = like?.m_tileDataMip16 ?? newMip(TILE_PIXEL_EXTENT_MIP2)
    this.m_tileDataMip8 = like?.m_tileDataMip8 ?? newMip(TILE_PIXEL_EXTENT_MIP3)
    this.m_tileDataMip4 = like?.m_tileDataMip4 ?? newMip(TILE_PIXEL_EXTENT_MIP4)
    this.m_tileDataMip2 = like?.m_tileDataMip2 ?? newMip(TILE_PIXEL_EXTENT_MIP5)
    this.m_tileDataMip1 = like?.m_tileDataMip1 ?? newMip(TILE_PIXEL_EXTENT_MIP6)
  }

  getDataPtr(): Uint8Array { return this.m_tileData }

  hasRGBDataForWidth(width: number): boolean {
    if (width === TILE_PIXEL_EXTENT) return true
    if (width === TILE_PIXEL_EXTENT_MIP1) return true
    if (width === TILE_PIXEL_EXTENT_MIP2) return true
    if (width === TILE_PIXEL_EXTENT_MIP3) return true
    if (width === TILE_PIXEL_EXTENT_MIP4) return true
    if (width === TILE_PIXEL_EXTENT_MIP5) return true
    if (width === TILE_PIXEL_EXTENT_MIP6) return true
    return false
  }

  getRGBDataForWidth(width: number): Uint8Array {
    if (width === TILE_PIXEL_EXTENT_MIP1) return this.m_tileDataMip32
    if (width === TILE_PIXEL_EXTENT_MIP2) return this.m_tileDataMip16
    if (width === TILE_PIXEL_EXTENT_MIP3) return this.m_tileDataMip8
    if (width === TILE_PIXEL_EXTENT_MIP4) return this.m_tileDataMip4
    if (width === TILE_PIXEL_EXTENT_MIP5) return this.m_tileDataMip2
    if (width === TILE_PIXEL_EXTENT_MIP6) return this.m_tileDataMip1
    return this.m_tileData
  }

  updateMips(): void {
    TileData.doMip(this.m_tileData, TILE_PIXEL_EXTENT, this.m_tileDataMip32)
    TileData.doMip(this.m_tileDataMip32, TILE_PIXEL_EXTENT_MIP1, this.m_tileDataMip16)
    TileData.doMip(this.m_tileDataMip16, TILE_PIXEL_EXTENT_MIP2, this.m_tileDataMip8)
    TileData.doMip(this.m_tileDataMip8, TILE_PIXEL_EXTENT_MIP3, this.m_tileDataMip4)
    TileData.doMip(this.m_tileDataMip4, TILE_PIXEL_EXTENT_MIP4, this.m_tileDataMip2)
    TileData.doMip(this.m_tileDataMip2, TILE_PIXEL_EXTENT_MIP5, this.m_tileDataMip1)
  }

  /** generates the next mip level mipping pHiRes down to pLoRes. pLoRes is 1/2 the width of pHiRes, and both are square. */
  static doMip(pHiRes: Uint8Array, hiRow: number, pLoRes: Uint8Array): void {
    for (let i = 0; i < hiRow; i += 2) {
      for (let j = 0; j < hiRow; j += 2) {
        let ndx = (j * hiRow + i) * TILE_BYTES_PER_PIXEL
        let loNdx = ((j / 2) | 0) * ((hiRow / 2) | 0) + ((i / 2) | 0)
        loNdx *= TILE_BYTES_PER_PIXEL
        for (let p = 0; p < TILE_BYTES_PER_PIXEL; p++, ndx++, loNdx++) {
          const pxl = pHiRes[ndx]! + pHiRes[ndx + TILE_BYTES_PER_PIXEL]! + pHiRes[ndx + TILE_BYTES_PER_PIXEL * hiRow]! + pHiRes[ndx + TILE_BYTES_PER_PIXEL * hiRow + TILE_BYTES_PER_PIXEL]! + 2
          pLoRes[loNdx] = (pxl / 4) | 0
        }
      }
    }
  }
}
