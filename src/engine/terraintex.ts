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


// Translated to TypeScript and changed: what fills the textures of the ground in TerrainTex.h and TerrainTex.cpp, as pixels without a graphics card.
// Whoever draws makes the smaller sizes (D3DXFilterTexture with a box) and does what Apply does. Not here: the textures of light, clouds and scorch marks.

import { untranslated } from './all.ts'
import { G, RefCountClass, TEXTURE_WIDTH, TILE_BYTES_PER_PIXEL, TILE_PIXEL_EXTENT, type WorldHeightMap } from './all.ts'

export const TILE_OFFSET = 8

/** Stands in for the first level of a D3D texture. Its first row is the upper one. */
export class TerrainPixels<T extends Uint8Array | Uint16Array> {
  Width: number
  Height: number
  pBits: T
  /** The largest size that is drawn: 0 is this one, 1 the next smaller. */
  LOD = 0

  constructor(width: number, height: number, bits: T) {
    this.Width = width
    this.Height = height
    this.pBits = bits
  }
}

/** b, g, r as D3DFMT_A1R5G5B5 */
const packPixel = (bits: Uint8Array, at: number): number => 0x8000 + ((bits[at + 2]! >> 3) << 10) + ((bits[at + 1]! >> 3) << 5) + (bits[at]! >> 3)

export class TerrainTextureClass extends RefCountClass {
  /** D3DFMT_A1R5G5B5 */
  D3DTexture: TerrainPixels<Uint16Array>

  constructor(height: number, width = TEXTURE_WIDTH) {
    super()
    this.D3DTexture = new TerrainPixels(width, height, new Uint16Array(width * height))
  }

  /**
   * Sets the tile bitmap data into the texture, and returns the actual height of the texture.  The tiles are placed with 4 pixel borders around them,
   * so that when the tiles are scaled and bilinearly interpolated, you don't get seams between the tiles.
   */
  update(htMap: WorldHeightMap): number {
    const { Width, Height, pBits } = this.D3DTexture
    if (Width < TEXTURE_WIDTH) return 0

    for (let tileNdx = 0; tileNdx < htMap.m_numBitmapTiles; tileNdx++) {
      const pTile = htMap.getSourceTile(tileNdx)
      if (!pTile) continue
      const position = pTile.m_tileLocationInTexture
      if (position.x <= 0) continue // all real tile offsets start at 2.  jba.

      const pBGR = pTile.getRGBDataForWidth(TILE_PIXEL_EXTENT)
      for (let j = 0; j < TILE_PIXEL_EXTENT; j++) {
        let from = (TILE_PIXEL_EXTENT - 1 - j) * TILE_BYTES_PER_PIXEL * TILE_PIXEL_EXTENT // invert to match.
        let to = (position.y + j) * Width + position.x
        for (let i = 0; i < TILE_PIXEL_EXTENT; i++) {
          pBits[to] = packPixel(pBGR, from)
          to++
          from += TILE_BYTES_PER_PIXEL
        }
      }
    }
    // Now draw the 4 pixel border around each tile class.
    for (let texClass = 0; texClass < htMap.m_numTextureClasses; texClass++) {
      let width = htMap.m_textureClasses[texClass]!.width
      const origin = htMap.m_textureClasses[texClass]!.positionInTexture
      if (origin.x <= 0) continue
      width *= TILE_PIXEL_EXTENT
      // Duplicate 4 columns of pixels before and after.
      for (let j = 0; j < width; j++) {
        const at = (origin.y + j) * Width + origin.x
        // copy before
        pBits.copyWithin(at - 4, at + width - 4, at + width)
        // copy after
        pBits.copyWithin(at + width, at, at + 4)
      }

      // Duplicate 4 rows of pixels before and after.
      for (let j = 0; j < 4; j++) {
        // copy before.
        let target = (origin.y - j - 1) * Width + origin.x - 4
        pBits.copyWithin(target, target + width * Width, target + width * Width + width + 8)
        // copy after.
        target = (origin.y + j) * Width + origin.x - 4
        pBits.copyWithin(target + width * Width, target, target + width + 8)
      }
    }

    if (G.TheWritableGlobalData!.m_textureReductionFactor) this.D3DTexture.LOD = G.TheWritableGlobalData!.m_textureReductionFactor
    return Height
  }

  setLOD(LOD: number): void { this.D3DTexture.LOD = LOD }

  /** Lays the cells of a square of the map beside each other. */
  updateFlat(htMap: WorldHeightMap, xCell: number, yCell: number, cellWidth: number, pixelsPerCell: number): boolean {
    const { Width, Height, pBits } = this.D3DTexture
    if (Width !== cellWidth * pixelsPerCell) return false

    for (let cellX = 0; cellX < cellWidth; cellX++) {
      for (let cellY = 0; cellY < cellWidth; cellY++) {
        const pBGR = htMap.getPointerToTileData(xCell + cellX, yCell + cellY, pixelsPerCell)
        if (pBGR === null) continue // past end of defined terrain. [3/24/2003]
        let from = 0
        for (let k = pixelsPerCell - 1; k >= 0; k--) {
          let to = (pixelsPerCell * (cellWidth - cellY - 1) + k) * Width + cellX * pixelsPerCell
          for (let l = 0; l < pixelsPerCell; l++) {
            pBits[to] = packPixel(pBGR, from)
            to++
            from += TILE_BYTES_PER_PIXEL
          }
        }
      }
    }
    return Height !== 0
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('TerrainTextureClass::glueEnforcer') }
  Apply(stage: number): void { return untranslated('TerrainTextureClass::Apply') }
}

/** The base texture once more, for the pass of the blended edges. This way both share the same texture memory, and there are no seams between blended tiles. */
export class AlphaTerrainTextureClass extends RefCountClass {
  D3DTexture: TerrainPixels<Uint16Array>

  constructor(pBaseTex: TerrainTextureClass) {
    super()
    this.D3DTexture = pBaseTex.D3DTexture
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('AlphaTerrainTextureClass::glueEnforcer') }
  Apply(stage: number): void { return untranslated('AlphaTerrainTextureClass::Apply') }
}

export class AlphaEdgeTextureClass extends RefCountClass {
  /** D3DFMT_A8R8G8B8, bytes b, g, r, a */
  D3DTexture: TerrainPixels<Uint8Array>

  constructor(height: number) {
    super()
    this.D3DTexture = new TerrainPixels(TEXTURE_WIDTH, height, new Uint8Array(TEXTURE_WIDTH * height * 4))
  }

  /** Sets the pixels, and returns the actual height of the texture. */
  update(htMap: WorldHeightMap): number {
    const { Width, Height, pBits } = this.D3DTexture

    for (let cellX = 0; cellX < Width; cellX++) {
      for (let cellY = 0; cellY < Height; cellY++) {
        const pBGR = (cellY * Width + cellX) * 4
        pBits[pBGR + 2] = 255 - ((cellY / 2) | 0)
        pBits[pBGR] = (cellX / 2) | 0
        pBits[pBGR + 3] = 128 // alpha.
      }
    }

    for (let tileNdx = 0; tileNdx < htMap.m_numEdgeTiles; tileNdx++) {
      const pTile = htMap.getEdgeTile(tileNdx)
      if (!pTile) continue
      const position = pTile.m_tileLocationInTexture
      if (position.x <= 0) continue // all real edge offsets start at 4.  jba.
      const pBGR = pTile.getRGBDataForWidth(TILE_PIXEL_EXTENT)
      for (let j = 0; j < TILE_PIXEL_EXTENT; j++) {
        let from = (TILE_PIXEL_EXTENT - 1 - j) * TILE_BYTES_PER_PIXEL * TILE_PIXEL_EXTENT // invert to match.
        let to = ((position.y + j) * Width + position.x) * 4
        for (let i = 0; i < TILE_PIXEL_EXTENT; i++) {
          const b = pBGR[from]!
          const g = pBGR[from + 1]!
          const r = pBGR[from + 2]!
          pBits[to] = b
          pBits[to + 1] = g
          pBits[to + 2] = r
          if (b === 0 && g === 0 && r === 0) pBits[to + 3] = 0x80
          else if (b === 0xff && g === 0xff && r === 0xff) pBits[to + 3] = 0x00
          else pBits[to + 3] = 0xff
          to += 4
          from += TILE_BYTES_PER_PIXEL
        }
      }
    }
    return Height
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('AlphaEdgeTextureClass::glueEnforcer') }
  Apply(stage: number): void { return untranslated('AlphaEdgeTextureClass::Apply') }
  update256(htMap: WorldHeightMap | null): number { return untranslated('AlphaEdgeTextureClass::update256') }
}
