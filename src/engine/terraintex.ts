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

// Translated to TypeScript and changed: TerrainTex.h and TerrainTex.cpp. What Apply of the C++ does under #if 0 is not here: W3DShaderManager does it.

import {
  D3DBLEND_INVSRCALPHA, D3DBLEND_SRCALPHA, D3DFMT_A1R5G5B5, D3DFMT_A8R8G8B8, D3DLOCKED_RECT, D3DRS_ALPHABLENDENABLE, D3DRS_DESTBLEND, D3DRS_SRCBLEND, D3DSURFACE_DESC, D3DTADDRESS_CLAMP, D3DTADDRESS_WRAP,
  D3DTA_ALPHAREPLICATE, D3DTA_COMPLEMENT, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTA_TFACTOR, D3DTEXF_LINEAR, D3DTEXF_POINT, D3DTOP_ADD, D3DTOP_DISABLE, D3DTOP_MODULATE, D3DTOP_SELECTARG1,
  D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_ALPHAARG1, D3DTSS_ALPHAARG2, D3DTSS_ALPHAOP, D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTSS_MAGFILTER, D3DTSS_MINFILTER, D3DTSS_MIPFILTER,
  D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE, D3DXFilterTexture, D3DX_FILTER_BOX, DX8Wrapper, G, MIP_LEVELS_1, MIP_LEVELS_3, MIP_LEVELS_ALL, TEXTURE_WIDTH,
  TILE_BYTES_PER_PIXEL, TILE_PIXEL_EXTENT, TextureClass, TextureFilterClass_FILTER_TYPE_BEST, TextureFilterClass_FILTER_TYPE_FAST, TextureFilterClass_TEXTURE_ADDRESS_REPEAT,
  openTexClass, type IDirect3DTexture8, type WorldHeightMap,
} from './all.ts'
import { D3D8 } from './d3d8.ts'
import { WW3DFormat } from '../formats/dds.ts'

export const TILE_OFFSET = 8

const surface_desc = new D3DSURFACE_DESC()
const locked_rect = new D3DLOCKED_RECT()

/** b, g, r as D3DFMT_A1R5G5B5 */
const packPixel = (bits: Uint8Array, at: number): number => 0x8000 + ((bits[at + 2]! >> 3) << 10) + ((bits[at + 1]! >> 3) << 5) + (bits[at]! >> 3)

export class TerrainTextureClass extends TextureClass {
  /** Creates a 16 bit per pixel D3D texture of the desired size. The one that holds all tiles is TEXTURE_WIDTH wide and has three mip levels. */
  constructor(height: number, width?: number) {
    super(width ?? TEXTURE_WIDTH, height, WW3DFormat.WW3D_FORMAT_A1R5G5B5, width === undefined ? MIP_LEVELS_3 : MIP_LEVELS_ALL)
  }

  /**
   * Sets the tile bitmap data into the texture, and returns the actual height of the texture.  The tiles are placed with 4 pixel borders around them,
   * so that when the tiles are scaled and bilinearly interpolated, you don't get seams between the tiles.
   */
  update(htMap: WorldHeightMap): number {
    const texture = this.Peek_D3D_Texture() as IDirect3DTexture8
    texture.GetLevelDesc(0, surface_desc)
    const { Width, Height, Format } = surface_desc
    if (Width < TEXTURE_WIDTH) {
      return 0
    }

    texture.LockRect(0, locked_rect, null, 0)
    if (Format === D3DFMT_A1R5G5B5) {
      const pBits = locked_rect.u16
      const start = locked_rect.offset >> 1
      for (let tileNdx = 0; tileNdx < htMap.m_numBitmapTiles; tileNdx++) {
        const pTile = htMap.getSourceTile(tileNdx)
        if (!pTile) continue
        const position = pTile.m_tileLocationInTexture
        if (position.x <= 0) continue // all real tile offsets start at 2.  jba.

        const pBGR = pTile.getRGBDataForWidth(TILE_PIXEL_EXTENT)
        for (let j = 0; j < TILE_PIXEL_EXTENT; j++) {
          let from = (TILE_PIXEL_EXTENT - 1 - j) * TILE_BYTES_PER_PIXEL * TILE_PIXEL_EXTENT // invert to match.
          let to = start + (position.y + j) * Width + position.x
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
          const at = start + (origin.y + j) * Width + origin.x
          // copy before
          pBits.copyWithin(at - 4, at + width - 4, at + width)
          // copy after
          pBits.copyWithin(at + width, at, at + 4)
        }

        // Duplicate 4 rows of pixels before and after.
        for (let j = 0; j < 4; j++) {
          // copy before.
          let target = start + (origin.y - j - 1) * Width + origin.x - 4
          pBits.copyWithin(target, target + width * Width, target + width * Width + width + 8)
          // copy after.
          target = start + (origin.y + j) * Width + origin.x - 4
          pBits.copyWithin(target + width * Width, target, target + width + 8)
        }
      }
    }
    texture.UnlockRect(0)
    D3DXFilterTexture(texture, null, 0, D3DX_FILTER_BOX)
    D3D8.ShowsPieces?.(texture, htMap.m_textureClasses.slice(0, htMap.m_numTextureClasses).filter(({ positionInTexture }) => positionInTexture.x > 0).map(texClass => {
      const { width, positionInTexture: { x, y } } = texClass, size = width * TILE_PIXEL_EXTENT, file = openTexClass(texClass), bytes = file?.readEntireAndClose()
      // A Targa file has its width in the twelfth and its height in the fourteenth byte.
      return { from: bytes && bytes[12]! + 256 * bytes[13]! === size && bytes[14]! + 256 * bytes[15]! === size ? bytes : null, x, y, size }
    }))
    const { m_textureReductionFactor } = G.TheWritableGlobalData!
    if (m_textureReductionFactor) {
      texture.SetLOD(m_textureReductionFactor)
    }
    return Height
  }

  /** Sets the lod of the texture to be loaded into the video card. */
  setLOD(LOD: number): void {
    this.Peek_D3D_Texture()?.SetLOD(LOD)
  }

  /** Lays the cells of a square of the map beside each other. */
  updateFlat(htMap: WorldHeightMap, xCell: number, yCell: number, cellWidth: number, pixelsPerCell: number): boolean {
    const texture = this.Peek_D3D_Texture() as IDirect3DTexture8
    texture.GetLevelDesc(0, surface_desc)
    const { Width, Height, Format } = surface_desc
    if (Width !== cellWidth * pixelsPerCell) {
      return false
    }

    texture.LockRect(0, locked_rect, null, 0)
    if (Format === D3DFMT_A1R5G5B5) {
      const pBits = locked_rect.u16
      const start = locked_rect.offset >> 1
      for (let cellX = 0; cellX < cellWidth; cellX++) {
        for (let cellY = 0; cellY < cellWidth; cellY++) {
          const pBGR = htMap.getPointerToTileData(xCell + cellX, yCell + cellY, pixelsPerCell)
          if (pBGR === null) continue // past end of defined terrain. [3/24/2003]
          let from = 0
          for (let k = pixelsPerCell - 1; k >= 0; k--) {
            let to = start + (pixelsPerCell * (cellWidth - cellY - 1) + k) * Width + cellX * pixelsPerCell
            for (let l = 0; l < pixelsPerCell; l++) {
              pBits[to] = packPixel(pBGR, from)
              to++
              from += TILE_BYTES_PER_PIXEL
            }
          }
        }
      }
    }
    texture.UnlockRect(0)
    D3DXFilterTexture(texture, null, 0, D3DX_FILTER_BOX)
    return Height !== 0
  }
}

const set = (stage: number, state: number, value: number): void => DX8Wrapper.Set_DX8_Texture_Stage_State(stage, state, value)

/** Setup bilinear or trilinear filtering as specified in global data. */
function setFilter(stage: number): void {
  const { m_bilinearTerrainTex, m_trilinearTerrainTex } = G.TheWritableGlobalData!
  const filter = m_bilinearTerrainTex || m_trilinearTerrainTex ? D3DTEXF_LINEAR : D3DTEXF_POINT
  set(stage, D3DTSS_MINFILTER, filter)
  set(stage, D3DTSS_MAGFILTER, filter)
  set(stage, D3DTSS_MIPFILTER, m_trilinearTerrainTex ? D3DTEXF_LINEAR : D3DTEXF_POINT)
}
function blendWithAlpha(enable: boolean): void {
  DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHABLENDENABLE, enable ? 1 : 0)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)
  DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_INVSRCALPHA)
}

/**
 * For the pass of the blended edges: a throw away 8x8 texture, which then uses the base texture's D3D texture. This way both share the same texture memory, and there are no seams between
 * blended tiles.
 */
export class AlphaTerrainTextureClass extends TextureClass {
  constructor(pBaseTex: TextureClass) {
    super(8, 8, WW3DFormat.WW3D_FORMAT_A1R5G5B5, MIP_LEVELS_1)
    // Attach the base texture's d3d texture.
    this.Set_D3D_Base_Texture(pBaseTex.Peek_D3D_Texture())
  }

  /**
   * Sets the texture as the current D3D texture, and does some custom setup.
   * This may be applied in either single pass, as the second texture in the pipe,
   * or multipass.  If stage==0, we are doing multipass and we set up the pipe
   * for a single texture.  If stage==1, then we are doing a single pass, and we
   * set up the pipe so that we blend onto the base texture in stage 0.
   */
  override Apply(stage: number): void {
    // Do the base apply.
    super.Apply(stage)
    setFilter(stage)
    // Since we are using multiple distinct tiles, the textures doesn't wrap, so clamp it.
    set(0, D3DTSS_ADDRESSU, D3DTADDRESS_CLAMP)
    set(0, D3DTSS_ADDRESSV, D3DTADDRESS_CLAMP)
    // Now setup the texture pipeline.
    if (stage === 0) {
      // Modulate the diffuse color with the texture as lighting comes from diffuse.
      set(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
      set(0, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
      set(0, D3DTSS_COLOROP, D3DTOP_MODULATE)
      set(0, D3DTSS_ALPHAOP, D3DTOP_MODULATE)
      set(0, D3DTSS_TEXCOORDINDEX, 1)
      // Blend the result using the alpha. (came from diffuse mod texture)
      blendWithAlpha(true)
      // Disable stage 2.
      set(1, D3DTSS_COLOROP, D3DTOP_DISABLE)
      set(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    } else if (stage === 1) {
      if (!G.TheWritableGlobalData!.m_multiPassTerrain) {
        // This method is a backdoor specific to Nvidia based cards.  It will fail on
        // other hardware.  Allows single pass blend of 2 textures and post modulate diffuse.
        for (const [i, colorOp, colorArg1, colorArg2, alphaArg1, alphaArg2] of eightStages) {
          if (i >= 2) DX8Wrapper.Set_DX8_Texture(i, null)
          set(i, D3DTSS_COLOROP, colorOp)
          set(i, D3DTSS_TEXCOORDINDEX, i)
          set(i, D3DTSS_COLORARG1, colorArg1)
          set(i, D3DTSS_COLORARG2, colorArg2)
          set(i, D3DTSS_ALPHAOP, colorOp)
          set(i, D3DTSS_ALPHAARG1, alphaArg1)
          set(i, D3DTSS_ALPHAARG2, alphaArg2)
        }
      } else {
        set(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
        set(0, D3DTSS_COLOROP, D3DTOP_SELECTARG1)
        set(0, D3DTSS_ALPHAARG1, D3DTA_TEXTURE)
        set(0, D3DTSS_ALPHAOP, D3DTOP_SELECTARG1)
        set(1, D3DTSS_COLORARG1, D3DTA_TEXTURE)
        set(1, D3DTSS_COLOROP, D3DTOP_MODULATE)
        set(1, D3DTSS_COLORARG2, D3DTA_CURRENT)
        set(1, D3DTSS_ALPHAARG1, D3DTA_TEXTURE)
        set(1, D3DTSS_ALPHAOP, D3DTOP_SELECTARG1)
      }
    }
  }
}

/** For each stage: number, colour and alpha operation, the colour's two arguments and those of the alpha. */
const eightStages = [
  [0, D3DTOP_MODULATE, D3DTA_TEXTURE, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTA_DIFFUSE],
  [1, D3DTOP_ADD, D3DTA_DIFFUSE | D3DTA_COMPLEMENT | D3DTA_ALPHAREPLICATE, D3DTA_DIFFUSE, D3DTA_TFACTOR | D3DTA_COMPLEMENT, D3DTA_TFACTOR],
  [2, D3DTOP_MODULATE, D3DTA_TEXTURE, D3DTA_TEXTURE, D3DTA_TFACTOR, D3DTA_TFACTOR],
  [3, D3DTOP_SELECTARG1, D3DTA_DIFFUSE | D3DTA_ALPHAREPLICATE, D3DTA_DIFFUSE, D3DTA_TFACTOR, D3DTA_TFACTOR],
  [4, D3DTOP_MODULATE, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_CURRENT, D3DTA_DIFFUSE],
  [5, D3DTOP_ADD, D3DTA_DIFFUSE, D3DTA_DIFFUSE, D3DTA_TFACTOR | D3DTA_COMPLEMENT, D3DTA_TFACTOR],
  [6, D3DTOP_MODULATE, D3DTA_TFACTOR, D3DTA_TFACTOR, D3DTA_TFACTOR, D3DTA_TFACTOR],
  [7, D3DTOP_SELECTARG1, D3DTA_TFACTOR, D3DTA_TFACTOR, D3DTA_TFACTOR, D3DTA_TFACTOR],
] as const

/** Generates the alpha edge blending for terrain. */
export class AlphaEdgeTextureClass extends TextureClass {
  constructor(height: number, mipLevelCount: number = MIP_LEVELS_3) {
    super(TEXTURE_WIDTH, height, WW3DFormat.WW3D_FORMAT_A8R8G8B8, mipLevelCount)
  }

  /** Sets the pixels, and returns the actual height of the texture. */
  update(htMap: WorldHeightMap): number {
    const texture = this.Peek_D3D_Texture() as IDirect3DTexture8
    texture.LockRect(0, locked_rect, null, 0)
    texture.GetLevelDesc(0, surface_desc)
    const { Width, Height, Format } = surface_desc

    if (Format === D3DFMT_A8R8G8B8) {
      const pBits = locked_rect.u8
      const start = locked_rect.offset
      for (let cellX = 0; cellX < Width; cellX++) {
        for (let cellY = 0; cellY < Height; cellY++) {
          const pBGR = start + (cellY * Width + cellX) * 4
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
          let to = start + ((position.y + j) * Width + position.x) * 4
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
    }
    texture.UnlockRect(0)
    D3DXFilterTexture(texture, null, 0, D3DX_FILTER_BOX)
    return Height
  }
}

/** Large scale light and noise over the ground. */
export class LightMapTerrainTextureClass extends TextureClass {
  constructor(name: string, mipLevelCount: number = MIP_LEVELS_ALL) {
    super(name === '' ? 'TSNoiseUrb.tga' : name, name === '' ? 'TSNoiseUrb.tga' : name, mipLevelCount)
    const filter = this.Get_Filter()
    filter.Set_Min_Filter(TextureFilterClass_FILTER_TYPE_BEST)
    filter.Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_BEST)
    filter.Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
    filter.Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  }
}

/** The clouds slide over the ground. */
export class CloudMapTerrainTextureClass extends TextureClass {

  constructor(mipLevelCount: number = MIP_LEVELS_ALL) {
    super('TSCloudMed.tga', 'TSCloudMed.tga', mipLevelCount)
    this.Get_Filter().Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_FAST)
  }

  /** Cleans up any custom settings to the texturing pipeline that may not be understood by w3d. */
  restore(): void {
    for (let i = 0; i < 2; i++) {
      set(i, D3DTSS_COLORARG1, D3DTA_TEXTURE)
      set(i, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
      set(i, D3DTSS_COLOROP, D3DTOP_MODULATE)
      set(i, D3DTSS_ALPHAOP, D3DTOP_DISABLE)

      set(i, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
      set(i, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)
      set(i, D3DTSS_TEXCOORDINDEX, 0)
      set(i, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    }
    blendWithAlpha(false)

    if (!G.TheWritableGlobalData!.m_multiPassTerrain) {
      // The eight stages of AlphaTerrainTextureClass.
      for (let i = 0; i < 8; i++) {
        set(i, D3DTSS_COLOROP, D3DTOP_DISABLE)
        set(i, D3DTSS_TEXCOORDINDEX, i)
        set(i, D3DTSS_COLORARG1, D3DTA_TEXTURE)
        set(i, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
        set(i, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
        set(i, D3DTSS_ALPHAARG1, D3DTA_TEXTURE)
        set(i, D3DTSS_ALPHAARG2, D3DTA_DIFFUSE)
        DX8Wrapper.Set_DX8_Texture(i, null)
      }
    }
  }
}

export class ScorchTextureClass extends TextureClass {
  constructor(mipLevelCount: number = MIP_LEVELS_3) {
    super('EXScorch01.tga', 'EXScorch01.tga', mipLevelCount)
  }

  /** The ScorchTextureClass is applied by iteself, as it's mesh is a subset of the terrain mesh. */
  override Apply(stage: number): void {
    // Do the base apply.
    super.Apply(stage)
    setFilter(stage)
    set(0, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    set(0, D3DTSS_ADDRESSU, D3DTADDRESS_CLAMP)
    set(0, D3DTSS_ADDRESSV, D3DTADDRESS_CLAMP)

    // Now setup the texture pipeline.
    set(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
    set(0, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
    set(0, D3DTSS_COLOROP, D3DTOP_MODULATE)
    set(0, D3DTSS_ALPHAOP, D3DTOP_SELECTARG1)
    set(0, D3DTSS_TEXCOORDINDEX, 0)
    blendWithAlpha(true)
    set(1, D3DTSS_COLOROP, D3DTOP_DISABLE)
    set(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
  }
}
