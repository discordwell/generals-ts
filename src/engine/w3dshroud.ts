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

// Translated to TypeScript and changed: W3DShroud.h, W3DShroud.cpp.
//
// As in the reference the shroud lies in an array of its own and goes straight into a texture that can be locked, and only when it has changed.
// Left out, because no release has them: the fog of war with a colour of its own (m_fogOfWarOn), and the slow change of the fog (DO_FOG_INTERPOLATION).

import {
  G, MAP_XY_FACTOR, MIP_LEVELS_1, MaterialPassClass, REAL_TO_INT_CEIL, TextureBaseClass_PoolType, TextureClass, TextureFilterClass_FILTER_TYPE_DEFAULT, TextureFilterClass_FILTER_TYPE_NONE,
  TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TextureLoader, W3DShaderManager, W3DShaderManager_ShaderTypes, ref, type CameraClass, type SurfaceClass, type WorldHeightMap,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround

/** Custom W3D material pass which has been modified to apply a shroud texture projection. */
export class W3DShroudMaterialPassClass extends MaterialPassClass {
  override Install_Materials(): void {
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) {
      W3DShaderManager.setTexture(0, shroud.getShroudTexture())
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 0)
    }
  }
  /** Restore render states that W3D doesn't know about. */
  override UnInstall_Materials(): void { W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE) }
}

/** The same with the mask of the cross fade */
export class W3DMaskMaterialPassClass extends MaterialPassClass {
  /** flag which allows uninstalling this material. */
  private m_allowUninstall = true
  setAllowUninstall(state: boolean): void { this.m_allowUninstall = state }
  override Install_Materials(): void { W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_MASK_TEXTURE, 0) }
  override UnInstall_Materials(): void { if (this.m_allowUninstall) W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_MASK_TEXTURE) }
}

/** The pixel, R5G6B5, of a level from 0 (black) to 255 (fully lit) */
function shroudPixel(level: number): number {
  const { m_shroudAlpha, m_shroudColor } = G.TheWritableGlobalData!
  level = Math.max(level, m_shroudAlpha)
  if (level === 255) return 0xffff // unshrouded pixels should be fully lit
  const color = m_shroudColor.getAsInt()
  const blue = Math.trunc(fround(level * fround((color & 0xff) / 255)))
  const green = Math.trunc(fround(level * fround(((color >> 8) & 0xff) / 255)))
  const red = Math.trunc(fround(level * fround(((color >> 16) & 0xff) / 255)))
  return ((blue & 0xf8) >> 3) | ((green & 0xfc) << 3) | ((red & 0xf8) << 8)
}

/** Terrain shroud rendering class */
export class W3DShroud {
  /** number of cells covering entire map */
  private m_numCellsX = 0
  private m_numCellsY = 0
  /** spacing between adjacent cells */
  private m_cellWidth: number = MAP_XY_FACTOR
  private m_cellHeight: number = MAP_XY_FACTOR
  /** holds amount of shroud per cell. */
  private m_shroudData: Uint16Array | null = null
  /** It has changed since the last picture. */
  private m_shroudDirty = true
  /** stores vidmem copy of visible shroud. The first row and column, and what is left over, have the colour of the border. */
  private m_pDstTexture: TextureClass | null = null
  private m_dstTextureWidth = 0
  private m_dstTextureHeight = 0
  private m_shroudFilter: number = TextureFilterClass_FILTER_TYPE_DEFAULT
  /** flag indicating we must clear video memory destination texture */
  private m_clearDstTexture = true
  /** color used to clear the shroud border */
  private m_boderShroudLevel = G.TheWritableGlobalData!.m_shroudAlpha

  destroy(): void {
    this.ReleaseResources()
    this.m_shroudData = null
  }

  /**
   * Called to initialize a new shroud for a new map.  Should be done after the map is loaded into the terrain object.  worldCellSize is the world-space dimensions of each shroud
   * cell. The system will generate enough cells to cover the full map.
   */
  init(pMap: WorldHeightMap | null, worldCellSizeX: number, worldCellSizeY: number): void {
    const width = ref(0), height = ref(0)
    this.m_cellWidth = worldCellSizeX
    this.m_cellHeight = worldCellSizeY
    if (pMap) {
      const border = pMap.getBorderSizeInline() * 2
      this.m_numCellsX = REAL_TO_INT_CEIL(fround(((pMap.getXExtent() - 1 - border) * MAP_XY_FACTOR) / worldCellSizeX))
      this.m_numCellsY = REAL_TO_INT_CEIL(fround(((pMap.getYExtent() - 1 - border) * MAP_XY_FACTOR) / worldCellSizeY))

      // enlarge by 2 pixels so we can have a border color all the way around.
      width.value = this.m_numCellsX + 2
      height.value = this.m_numCellsY + 2
      TextureLoader.Validate_Texture_Size(width, height, ref(1))
    }

    this.m_shroudData = new Uint16Array(this.m_numCellsX * this.m_numCellsY)

    if (width.value !== this.m_dstTextureWidth || height.value !== this.m_dstTextureHeight) this.ReleaseResources() // need a new sized shroud
    if (!this.m_pDstTexture) {
      this.m_dstTextureWidth = width.value
      this.m_dstTextureHeight = height.value
      this.ReAcquireResources() // allocate video memory surface
    }

    // Force a refresh of shroud data since we just created a new source texture.
    this.m_shroudDirty = true
    G.ThePartitionManager?.refreshShroudForLocalPlayer()
  }

  /** Called on map reset. */
  reset(): void {
    // Free old shroud data since it may no longer fit new map.
    this.m_shroudData = null
    this.m_clearDstTexture = true // always refill the destination texture after a reset
  }

  /** Release any resources that can't survive a D3D device reset. */
  ReleaseResources(): void {
    this.m_pDstTexture?.Release_Ref()
    this.m_pDstTexture = null
  }

  /** Restore resources that are lost on D3D device reset. */
  ReAcquireResources(): boolean {
    if (!this.m_dstTextureWidth) return true // nothing to reaquire since shroud was never initialized with valid data

    this.m_pDstTexture = new TextureClass(this.m_dstTextureWidth, this.m_dstTextureHeight, WW3DFormat.WW3D_FORMAT_R5G6B5, MIP_LEVELS_1, TextureBaseClass_PoolType.POOL_MANAGED)
    const filter = this.m_pDstTexture.Get_Filter()
    filter.Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    filter.Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)
    this.m_clearDstTexture = true // force clearing of destination texture first time it's used.
    return true
  }

  /** shroud projection texture. */
  getShroudTexture(): TextureClass | null { return this.m_pDstTexture }
  getNumShroudCellsX(): number { return this.m_numCellsX }
  getNumShroudCellsY(): number { return this.m_numCellsY }
  /** world-space width (x) of each shroud cell. */
  getCellWidth(): number { return this.m_cellWidth }
  /** world-space height (y) of each shroud cell. */
  getCellHeight(): number { return this.m_cellHeight }
  /** internal use by the shader system. */
  getTextureWidth(): number { return this.m_dstTextureWidth }
  getTextureHeight(): number { return this.m_dstTextureHeight }
  /** ws origin of first pixel in shroud texture: it holds the whole map. */
  getDrawOriginX(): number { return 0 }
  getDrawOriginY(): number { return 0 }

  getShroudLevel(x: number, y: number): number {
    if (!this.m_shroudData || x < 0 || y < 0 || x >= this.m_numCellsX || y >= this.m_numCellsY) return 0
    // green has the best precision at 6 bits.
    return Math.trunc(fround(fround(((this.m_shroudData[x + y * this.m_numCellsX]! >> 5) & 0x3f) / 63) * 255))
  }

  setShroudLevel(x: number, y: number, level: number): void {
    if (!this.m_shroudData || x >= this.m_numCellsX || y >= this.m_numCellsY) return
    const pixel = shroudPixel(level)
    const at = x + y * this.m_numCellsX
    if (this.m_shroudData[at] === pixel) return
    this.m_shroudData[at] = pixel
    this.m_shroudDirty = true
  }

  /** Quickly sets the shroud level of entire map to a single value */
  fillShroudData(level: number): void {
    this.m_shroudData?.fill(shroudPixel(level))
    this.m_shroudDirty = true
  }

  /** Set the shroud color within the border area of the map */
  setBorderShroudLevel(level: number): void {
    this.m_boderShroudLevel = level
    this.m_clearDstTexture = true
  }

  /** turns on bilinear filtering of shroud cells. */
  setShroudFilter(enable: boolean): void { this.m_shroudFilter = enable ? TextureFilterClass_FILTER_TYPE_DEFAULT : TextureFilterClass_FILTER_TYPE_NONE }

  /** Updates video memory surface with currently visible shroud data */
  render(_cam: CameraClass | null): void {
    if (!this.m_shroudData || !this.m_pDstTexture) return // nothing to update from.  Must be in reset state.
    const filter = this.m_pDstTexture.Get_Filter()
    if (filter.Get_Mag_Filter() !== this.m_shroudFilter) {
      filter.Set_Mag_Filter(this.m_shroudFilter)
      filter.Set_Min_Filter(this.m_shroudFilter)
    }
    if (!this.m_shroudDirty && !this.m_clearDstTexture) return

    const pDestSurface: SurfaceClass = this.m_pDstTexture.Get_Surface_Level(0)!
    const rect = pDestSurface.Lock()
    const { u16 } = rect
    const start = rect.offset >> 1, pitch = rect.Pitch >> 1
    // The map border keeps the state that we want.
    if (this.m_clearDstTexture) u16.fill(shroudPixel(this.m_boderShroudLevel), start, start + pitch * this.m_dstTextureHeight)
    const { m_numCellsX, m_shroudData } = this
    for (let y = 0, from = 0, to = start + pitch + 1; y < this.m_numCellsY; y++, to += pitch) for (let x = 0; x < m_numCellsX; x++) u16[to + x] = m_shroudData[from++]!
    pDestSurface.Unlock()
    pDestSurface.Release_Ref()
    this.m_clearDstTexture = false
    this.m_shroudDirty = false
  }
}
