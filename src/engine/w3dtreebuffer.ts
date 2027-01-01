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

// Translated to TypeScript and changed: W3DTreeBuffer.h and W3DTreeBuffer.cpp. Left out: the sort key, since nothing sorts, and the dynamic lights, which light no tree.
// Repairs of the reference: a tree that is not in the buffer is not written into it, new buffers are filled again, the mirror picture of the water moves nothing on,
// a tree that swung back is drawn at its place, and a model that cannot be found gives no tree. As there, what moves keeps its pace however many pictures a second are drawn.
// A repair of ours: a tree that began to fall out of sight goes on falling when it comes into sight.

import {
  AABoxClass, type BreezeInfo, type CameraClass, Coord3D, Cos, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_PROJECTION, D3DTS_VIEW, D3DTS_WORLD, D3DTTFF_DISABLE, D3DVSDT_D3DCOLOR,
  D3DVSDT_FLOAT2, D3DVSDT_FLOAT3, D3DVSD_END, D3DVSD_REG, D3DVSD_STREAM, D3DLOCKED_RECT, D3DFMT_A8R8G8B8, D3DSURFACE_DESC, D3DXFilterTexture, D3DXMATRIX, D3DXMatrixMultiply, D3DXMatrixTranspose,
  D3DX_FILTER_BOX, DX8IndexBufferClass, DX8IndexBufferClass_UsageType, DX8VertexBufferClass, DX8VertexBufferClass_UsageType, DX8Wrapper, DX8_ErrorCode, DX8_FVF_XYZNDUV1, Crate, type DrawableID,
  FAILED, FXList, File_access, File_seekMode, G, GameClientRandomValue, GameClientRandomValueReal, GeometryInfo, GeometryType, type GlobalData_TerrainLighting, ICoord2D, type IDirect3DSurface8,
  type IDirect3DTexture8, IndexBufferClass_WriteLockClass, KindOfType, MAX_GLOBAL_LIGHTS, MIP_LEVELS_ALL, Matrix3D, Matrix4x4, type MeshClass, type Object, ObjectShroudStatus,
  ObjectID, PI, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, Region2D, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_MESH, SHADE_CNST, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType, ShaderClass_DepthCompareType,
  ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType, ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType, ShaderClass_FogFuncType, ShaderClass_PriGradientType,
  ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, Shadow_ShadowTypeInfo, ShadowType, Sin, Snapshot,
  SphereClass, TERRAIN_TGA_DIR_PATH, TGA_DIR_PATH, TILE_BYTES_PER_PIXEL, TILE_PIXEL_EXTENT, TextureClass, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, type TileData, Vector3, VertexBufferClass_AppendLockClass,
  VertexBufferClass_WriteLockClass, VertexFormatXYZNDUV1, W3DShaderManager, type W3DProjectedShadow, type W3DTreeDrawModuleData, WW3DAssetManager, WWMath, WorldHeightMap, type Xfer,
  XferMode, XferType, compareNoCase, ref, refTo,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround
const toInt = Math.trunc

export const W3DToppleState = { TOPPLE_UPRIGHT: 0, TOPPLE_FALLING: 1, TOPPLE_FOGGED: 2, TOPPPLE_SHROUDED: 3, TOPPLE_DOWN: 4 } as const
export type W3DToppleState = (typeof W3DToppleState)[keyof typeof W3DToppleState]
const { TOPPLE_UPRIGHT, TOPPLE_FALLING, TOPPLE_FOGGED, TOPPLE_DOWN } = W3DToppleState

const W3D_TOPPLE_OPTIONS_NONE = 0
/** do not bounce when hit the ground */
const W3D_TOPPLE_OPTIONS_NO_BOUNCE = 1
/** do not play any FX when hit the ground */
const W3D_TOPPLE_OPTIONS_NO_FX = 2

const END_OF_PARTITION = -1
const DELETED_TREE_TYPE = -2

// The C++ has room for 4000 trees and for 30000 of their corners in one picture. A map of our own may have more woods (tools/maps). A place in m_areaPartition has 16 bits.
const MAX_TREE_VERTEX = 60000
const MAX_TREE_INDEX = 120000
const MAX_TREES = 32000
const MAX_TYPES = 64
const MAX_TILES = 512
const NUM_SWAY_ENTRIES = 100
const MAX_SWAY_TYPES = 10
const MAX_BUFFERS = 1
const PARTITION_WIDTH_HEIGHT = 100

/** Value to assume for the tree radius. */
const TREE_RADIUS_APPROX = 7

/** this is our "bounce" limit -- slightly less that 90 degrees, to account for slop. */
const ANGULAR_LIMIT = fround(fround(PI / 2) - fround(PI / 64))

const clamp = (value: number): number => (value > 1 ? 1 : value < 0 ? 0 : value)

/** Place in m_areaPartition along one axis. */
const partition = (value: number, lo: number, hi: number): number =>
  fround(fround((value < lo ? lo : value > hi ? hi : value) / fround(hi - lo)) * fround(PARTITION_WIDTH_HEIGHT - fround(0.1)))

/** The individual data for a tree. */
export class TTree {
  /** Drawing location */
  readonly location = new Vector3()
  scale = 0
  /** Sine and cosine of the rotation angle at location. */
  sin = 0
  cos = 0
  treeType = 0
  /** Visible flag, updated each frame. */
  visible = false
  /** Bounding sphere for culling to set the visible flag. */
  readonly bounds = new SphereClass()
  /** Drawable this tree corresponds to. */
  drawableID: DrawableID = 0

  pushAside = 0
  pushAsideDelta = 0
  pushAsideSin = 0
  pushAsideCos = 0
  /** It moved since it was written into the buffer. */
  pushAsideDirty = false
  /** Unit that is pushing us aside. */
  pushAsideSource: ObjectID = 0

  /** Last frame push aside was updated. */
  lastFrameUpdated = 0

  nextInPartition = 0

  /** Which sway array entry we are using. */
  swayType = 0

  /** First index in the vertex buffer for this tree. */
  firstIndex = 0
  /** Which vertex buffer this is in. */
  bufferNdx = 0

  // Topple parameters.
  /** radians per frame */
  m_angularVelocity = 0
  /** Acceleration angularVelocity is increasing */
  m_angularAcceleration = 0
  /** Z-less direction we are toppling */
  readonly m_toppleDirection = new Coord3D()
  m_toppleState: W3DToppleState = TOPPLE_UPRIGHT
  /** How much have I rotated so I know when to bounce. */
  m_angularAccumulation = 0
  m_options = 0
  readonly m_mtx = new Matrix3D()
  /** Toppled trees sink into the terrain & disappear, how many frames left. Parts of a frame too, with pictures between those of the logic. */
  m_sinkFramesLeft = 0
}

const isMoving = (tree: TTree): boolean => tree.pushAsideDelta !== 0 || tree.m_toppleState !== TOPPLE_UPRIGHT

/** The individual data for a tree type. */
export class TTreeType {
  m_mesh: MeshClass | null = null
  /** Bounding boxes for the base tree models. */
  readonly m_bounds = new SphereClass()
  declare m_data: W3DTreeDrawModuleData
  /** Texture origin in the mega texture. */
  readonly m_textureOrigin = new ICoord2D()
  m_firstTile = 0
  /** Width in tiles of texture */
  m_tileWidth = 0
  /** Tiles are 64x64 pixels, half tile supports a 32x32 bit texture.  Have to adjust the uv values. */
  m_halfTile = false
  readonly m_offset = new Vector3()
  /** Shadow radius. */
  m_shadowSize = 0
  m_doShadow = false
}

export class W3DTreeBuffer_W3DTreeTextureClass extends TextureClass {
  constructor(width: number, height: number) {
    super(width, height, WW3DFormat.WW3D_FORMAT_A8R8G8B8, MIP_LEVELS_ALL)
  }

  /** Sets the tile bitmap data into the texture, and returns the actual height of the texture. */
  update(buffer: W3DTreeBuffer): number {
    // Set to clamp.
    this.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    this.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)

    const texture = this.Peek_D3D_Texture() as IDirect3DTexture8
    const level = ref<IDirect3DSurface8 | null>(null)
    const surface_desc = new D3DSURFACE_DESC()
    const locked_rect = new D3DLOCKED_RECT()
    DX8_ErrorCode(texture.GetSurfaceLevel(0, level))
    const surface_level = level.value!
    DX8_ErrorCode(surface_level.GetDesc(surface_desc))

    DX8_ErrorCode(surface_level.LockRect(locked_rect, null, 0))
    if (surface_desc.Format === D3DFMT_A8R8G8B8) {
      const rowBytes = TILE_PIXEL_EXTENT * TILE_BYTES_PER_PIXEL
      for (let tileNdx = 0; tileNdx < buffer.getNumTiles(); tileNdx++) {
        const pTile = buffer.getSourceTile(tileNdx)
        if (!pTile) continue
        const position = pTile.m_tileLocationInTexture
        if (position.x < 0) continue
        const pBGR = pTile.getRGBDataForWidth(TILE_PIXEL_EXTENT)
        for (let j = 0; j < TILE_PIXEL_EXTENT; j++) {
          const from = (TILE_PIXEL_EXTENT - (1 + j)) * rowBytes // invert to match.
          locked_rect.u8.set(pBGR.subarray(from, from + rowBytes), locked_rect.offset + (position.y + j) * locked_rect.Pitch + position.x * TILE_BYTES_PER_PIXEL)
        }
      }
    }
    DX8_ErrorCode(surface_level.UnlockRect())
    surface_level.Release()
    DX8_ErrorCode(D3DXFilterTexture(texture, null, 0, D3DX_FILTER_BOX))
    if (G.TheWritableGlobalData!.m_textureReductionFactor) this.setLOD(G.TheWritableGlobalData!.m_textureReductionFactor)
    return surface_desc.Height
  }

  /** Sets the lod of the texture to be loaded into the video card. */
  setLOD(LOD: number): void {
    this.Peek_D3D_Texture()?.SetLOD(LOD)
  }
}

const detailAlphaShader = new ShaderClass(SHADE_CNST(
  ShaderClass_DepthCompareType.PASS_LEQUAL, ShaderClass_DepthMaskType.DEPTH_WRITE_ENABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_ONE,
  ShaderClass_DstBlendFuncType.DSTBLEND_ZERO, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_MODULATE, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE,
  ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_ENABLE, ShaderClass_CullModeType.CULL_MODE_DISABLE, ShaderClass_DetailColorFuncType.DETAILCOLOR_DISABLE,
  ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE,
))

// Made once, since they are needed for each picture.
/** Where the light comes from, turned around and of length 1. The C++ makes them anew for each vertex. */
const lightRays = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new Vector3())
const normal = new Vector3()
const emissive = new Vector3()
const vLoc = new Vector3()
const delta = new Coord3D()
const matWorld = new Matrix4x4()
const matView = new Matrix4x4()
const matProj = new Matrix4x4()
const mat = D3DXMATRIX()
/** Registers 8 to 18 of the vertex shader: no sway, then the sway of each type. */
const sway = new Float32Array(4 * (1 + MAX_SWAY_TYPES))
/** For the crate: three numbers for each of these, as they were in the last picture and as they are now. */
const sways = new Float32Array(2 * 3 * (1 + MAX_SWAY_TYPES))
const shroudOffset = new Float32Array(4)
const shroudScale = new Float32Array(4)

/** Draw buffer to handle all the trees in a scene. */
export class W3DTreeBuffer extends Snapshot {
  /** Tree vertex buffer. */
  m_vertexTree: (DX8VertexBufferClass | null)[] = new Array(MAX_BUFFERS).fill(null)
  /** indices defining a triangles for the tree drawing. */
  m_indexTree: (DX8IndexBufferClass | null)[] = new Array(MAX_BUFFERS).fill(null)
  /** handle to D3D pixel shader, which nobody uses */
  m_dwTreePixelShader = 0
  /** handle to D3D vertex shader */
  m_dwTreeVertexShader = 0

  readonly m_areaPartition = new Int16Array(PARTITION_WIDTH_HEIGHT * PARTITION_WIDTH_HEIGHT)
  readonly m_bounds = new Region2D()

  m_treeTexture: TextureClass | null = null
  /** Width and height in pixels m_treeTexture */
  m_textureWidth = 0
  m_textureHeight = 0
  /** Number of vertices used in m_vertexTree. */
  readonly m_curNumTreeVertices: number[] = new Array(MAX_BUFFERS).fill(0)
  /** Number of indices used in m_indexTree */
  readonly m_curNumTreeIndices: number[] = new Array(MAX_BUFFERS).fill(0)
  /** The tree buffer.  All trees are stored here: the first m_numTrees count. */
  readonly m_trees: TTree[] = []
  m_numTrees = 0
  /** Set to true if visibility changed. */
  m_anythingChanged = false
  /** Set to true if push aside is active. */
  m_anyPushChanged = false
  /** Set to true when the view changes. */
  m_updateAllKeys = false
  /** True if the subsystem initialized. */
  m_initialized = false
  /** True if the terrain was drawn in this W3D scene render pass. */
  m_isTerrainPass = false
  /** True if we need to update the texture. */
  m_needToUpdateTexture = false
  /** Info about a kind of tree. */
  readonly m_treeTypes: TTreeType[] = Array.from({ length: MAX_TYPES }, () => new TTreeType())
  /** Number of entries in m_treeTypes. */
  m_numTreeTypes = 0

  m_numTiles = 0
  readonly m_sourceTiles: (TileData | null)[] = new Array(MAX_TILES).fill(null)
  readonly m_swayOffsets: Vector3[] = Array.from({ length: NUM_SWAY_ENTRIES }, () => new Vector3())
  m_curSwayVersion = -1

  readonly m_curSwayOffset: number[] = new Array(MAX_SWAY_TYPES).fill(0)
  readonly m_curSwayStep: number[] = new Array(MAX_SWAY_TYPES).fill(0)
  readonly m_curSwayFactor: number[] = new Array(MAX_SWAY_TYPES).fill(0)

  m_shadow: W3DProjectedShadow | null = null

  /** Not in the C++, which goes through all trees in each picture: those that are pushed aside or fall, by their numbers. */
  readonly m_movingTrees = new Set<number>()
  /** Not in the C++: goes up when all trees are other ones. */
  m_version = 0

  constructor() {
    super()
    this.clearAllTrees()
    this.allocateTreeBuffers()
    this.m_initialized = true
  }

  /** Destructor. Releases w3d assets. */
  override destroy(): void {
    this.freeTreeBuffers()
    this.m_treeTexture?.Release_Ref()
    this.m_treeTexture = null
    for (const type of this.m_treeTypes) type.m_mesh = null
    this.m_shadow?.destroy()
    this.m_shadow = null
    super.destroy()
  }

  setBounds(bounds: Region2D): void { this.m_bounds.set(bounds) }
  /** Called when the view changes, and visibility needs to be recalculated. */
  doFullUpdate(): void { this.m_updateAllKeys = true }
  /** Terrain calls this to tell trees to draw. */
  setIsTerrain(): void { this.m_isTerrainPass = true }
  getNumTiles(): number { return this.m_numTiles }
  getSourceTile(ndx: number): TileData | null { return this.m_sourceTiles[ndx]! }

  /** Culls the trees, marking the visible flag. */
  cull(camera: CameraClass): void {
    for (let curTree = 0; curTree < this.m_numTrees; curTree++) {
      const tree = this.m_trees[curTree]!
      const visible = !camera.Cull_Sphere(tree.bounds)
      if (visible !== tree.visible) {
        tree.visible = visible
        this.m_anythingChanged = true
      }
    }
    this.m_updateAllKeys = false
  }

  /** Returns the bucket index into m_areaPartition for a given location. */
  getPartitionBucket(pos: Coord3D): number {
    const xIndex = REAL_TO_INT_FLOOR(this.partitionX(pos.x))
    const yIndex = REAL_TO_INT_FLOOR(this.partitionY(pos.y))
    return yIndex * PARTITION_WIDTH_HEIGHT + xIndex
  }

  private partitionX(x: number): number { return partition(x, this.m_bounds.lo.x, this.m_bounds.hi.x) }
  private partitionY(y: number): number { return partition(y, this.m_bounds.lo.y, this.m_bounds.hi.y) }

  /** Updates the sway offsets. */
  updateSway(info: BreezeInfo): void {
    for (let i = 0; i < NUM_SWAY_ENTRIES; i++) {
      const factor = Cos(fround(fround(fround(i * 2) * PI) / (NUM_SWAY_ENTRIES + 1)))
      const angle = fround(info.m_lean + fround(info.m_intensity * factor))
      const S = Sin(angle)
      const C = Cos(angle)
      this.m_swayOffsets[i]!.Set(fround(info.m_directionVec.x * S), fround(info.m_directionVec.y * S), fround(C - 1))
    }

    const delta = fround(info.m_randomness * 0.5)
    for (let i = 0; i < this.m_numTrees; i++) this.m_trees[i]!.swayType = 1 + GameClientRandomValue(0, MAX_SWAY_TYPES - 1)
    for (let i = 0; i < MAX_SWAY_TYPES; i++) {
      this.m_curSwayStep[i] = fround(NUM_SWAY_ENTRIES / info.m_breezePeriod)
      this.m_curSwayStep[i] = fround(this.m_curSwayStep[i]! * GameClientRandomValueReal(fround(1 - delta), fround(1 + delta)))
      if (this.m_curSwayStep[i]! < 0) this.m_curSwayStep[i] = 0
      this.m_curSwayOffset[i] = 0
      this.m_curSwayFactor[i] = GameClientRandomValueReal(fround(1 - delta), fround(1 + delta))
    }
    this.m_curSwayVersion = info.m_breezeVersion
  }

  /** Creates a new texture. */
  updateTexture(): void {
    const MAX_TEX_WIDTH = 2048
    const maxTilesPerRow = MAX_TEX_WIDTH / TILE_PIXEL_EXTENT

    this.m_treeTexture?.Release_Ref()
    this.m_treeTexture = null

    const availableGrid = Array.from({ length: maxTilesPerRow }, () => new Array<boolean>(maxTilesPerRow).fill(true))

    this.releaseSourceTiles()
    this.m_numTiles = 0
    const halfTile = ref(false)
    for (let i = 0; i < this.m_numTreeTypes; i++) {
      const type = this.m_treeTypes[i]!
      const access = File_access.READ | File_access.BINARY
      const theFile = G.TheFileSystem!.openFile(TERRAIN_TGA_DIR_PATH + type.m_data.m_textureName, access) ?? G.TheFileSystem!.openFile(TGA_DIR_PATH + type.m_data.m_textureName, access)
      if (theFile !== null) {
        let numTiles = WorldHeightMap.countTiles(theFile, halfTile)
        let width: number
        for (width = 10; width >= 1; width--) {
          if (numTiles >= width * width) {
            numTiles = width * width
            break
          }
        }
        if (this.sameTexture(i)) {
          type.m_firstTile = 0
          type.m_tileWidth = width
          theFile.close()
          continue
        }
        if (this.m_numTiles + numTiles <= MAX_TILES) {
          theFile.seek(0, File_seekMode.START)
          type.m_firstTile = this.m_numTiles
          type.m_tileWidth = width
          type.m_halfTile = halfTile.value
          WorldHeightMap.readTiles(theFile, this.m_sourceTiles, width, type.m_firstTile)
          this.m_numTiles += numTiles
        } else {
          type.m_firstTile = 0
          type.m_tileWidth = 0
        }
        theFile.close()
      } else {
        type.m_firstTile = 0
        type.m_tileWidth = 0
      }
    }

    let tilesPerRow = 8
    while (tilesPerRow * tilesPerRow < this.m_numTiles) tilesPerRow *= 2
    this.m_textureWidth = tilesPerRow * TILE_PIXEL_EXTENT

    if (this.m_textureWidth > MAX_TEX_WIDTH) {
      this.m_textureWidth = 64
      this.m_textureHeight = 64
      this.m_treeTexture = new TextureClass('missing.tga')
      return
    }

    for (let i = 0; i < this.m_numTiles; i++) this.m_sourceTiles[i]?.m_tileLocationInTexture.set_Int_Int(-1, -1)

    // put the tree tiles into the texture
    for (let tileWidth = tilesPerRow; tileWidth > 0; tileWidth--) {
      for (let texClass = 0; texClass < this.m_numTreeTypes; texClass++) {
        const type = this.m_treeTypes[texClass]!
        const width = type.m_tileWidth
        if (width !== tileWidth) continue
        const same = this.sameTexture(texClass)
        if (same) {
          type.m_textureOrigin.set(same.m_textureOrigin)
          continue
        }

        // Find an available block of space. Only the first free tile of a row is tried.
        let found = false
        let row: number
        let column = 0
        for (row = 0; row < tilesPerRow - width + 1; row++) {
          column = availableGrid[row]!.indexOf(true)
          if (column < 0 || column >= tilesPerRow - width + 1) continue
          found = true
          for (let i = 0; i < width && found; i++) {
            for (let j = 0; j < width && found; j++) {
              if (!availableGrid[row + j]![column + i]) found = false
            }
          }
          if (found) break
        }
        if (!found) {
          type.m_textureOrigin.set_Int_Int(0, 0)
          continue
        }

        const xOrigin = column * TILE_PIXEL_EXTENT
        const yOrigin = row * TILE_PIXEL_EXTENT
        type.m_textureOrigin.set_Int_Int(xOrigin, yOrigin)

        for (let i = 0; i < width; i++) {
          for (let j = 0; j < width; j++) {
            availableGrid[row + j]![column + i] = false
            const baseNdx = type.m_firstTile + i + j * width
            this.m_sourceTiles[baseNdx]!.m_tileLocationInTexture.set_Int_Int(xOrigin + i * TILE_PIXEL_EXTENT, yOrigin + (width - j - 1) * TILE_PIXEL_EXTENT)
          }
        }
      }
    }
    const tex = new W3DTreeBuffer_W3DTreeTextureClass(this.m_textureWidth, this.m_textureWidth)
    this.m_textureHeight = tex.update(this)
    this.m_treeTexture = tex

    this.releaseSourceTiles()
  }

  private releaseSourceTiles(): void {
    for (let i = 0; i < this.m_numTiles; i++) {
      this.m_sourceTiles[i]?.Release_Ref()
      this.m_sourceTiles[i] = null
    }
  }

  /** The first type before this one with the same texture. */
  private sameTexture(index: number): TTreeType | null {
    const { m_textureName } = this.m_treeTypes[index]!.m_data
    for (let i = 0; i < index; i++) {
      if (compareNoCase(this.m_treeTypes[i]!.m_data.m_textureName, m_textureName) === 0) return this.m_treeTypes[i]!
    }
    return null
  }

  /** Adjust the resolution of tree texture uploaded to the video card. */
  setTextureLOD(lod: number): void {
    if (this.m_treeTexture instanceof W3DTreeBuffer_W3DTreeTextureClass) this.m_treeTexture.setLOD(lod)
  }

  /** Calculates the diffuse lighting. lightRays belong to objectLighting. */
  doLighting(normal: Vector3, objectLighting: readonly GlobalData_TerrainLighting[], emissive: Vector3, vertDiffuse: number, scale: number): number {
    const { ambient } = objectLighting[0]! // only the first light contributes to ambient
    let shadeR = fround(ambient.red + emissive.X)
    let shadeG = fround(ambient.green + emissive.Y)
    let shadeB = fround(ambient.blue + emissive.Z)

    for (let i = 0; i < MAX_GLOBAL_LIGHTS; i++) {
      const { diffuse } = objectLighting[i]!
      let shade = Vector3.Dot_Product(lightRays[i]!, normal)

      if (shade > 1) shade = 1
      if (shade < 0) shade = 0
      shadeR = fround(shadeR + fround(shade * diffuse.red))
      shadeG = fround(shadeG + fround(shade * diffuse.green))
      shadeB = fround(shadeB + fround(shade * diffuse.blue))
    }

    shadeR = clamp(fround(shadeR * scale))
    shadeG = clamp(fround(shadeG * scale))
    shadeB = clamp(fround(shadeB * scale))

    if (vertDiffuse !== 0xffffffff) {
      shadeB = fround(shadeB * fround((vertDiffuse & 0xff) / 255))
      shadeG = fround(shadeG * fround(((vertDiffuse >> 8) & 0xff) / 255))
      shadeR = fround(shadeR * fround(((vertDiffuse >> 16) & 0xff) / 255))
    }

    return (toInt(fround(shadeB * 255)) | (toInt(fround(shadeG * 255)) << 8) | (toInt(fround(shadeR * 255)) << 16) | (255 << 24)) >>> 0
  }

  /** Fills the index and vertex buffers for drawing. */
  loadTreesInVertexAndIndexBuffers(): void {
    if (!this.m_indexTree[0] || !this.m_vertexTree[0] || !this.m_initialized) return
    if (!this.m_anythingChanged) return

    this.makeShadow()
    this.m_anythingChanged = false
    for (let i = 0; i < this.m_numTrees; i++) this.m_trees[i]!.bufferNdx = -1
    let curTree = 0
    const objectLighting = G.TheWritableGlobalData!.m_terrainObjectsLighting[G.TheWritableGlobalData!.m_timeOfDay]!
    for (let i = 0; i < MAX_GLOBAL_LIGHTS; i++) {
      const { lightPos } = objectLighting[i]!
      lightRays[i]!.Set(-lightPos.x, -lightPos.y, -lightPos.z)
      lightRays[i]!.Normalize()
    }
    for (let bNdx = 0; bNdx < MAX_BUFFERS; bNdx++) {
      this.m_curNumTreeVertices[bNdx] = 0
      this.m_curNumTreeIndices[bNdx] = 0
      if (curTree >= this.m_numTrees) break

      // Lock the buffers.
      const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexTree[bNdx]!, 0)
      const lockVtxBuffer = new VertexBufferClass_WriteLockClass(this.m_vertexTree[bNdx]!, 0)
      const vb = lockVtxBuffer.Get_Vertex_Array()
      const ib = lockIdxBuffer.Get_Index_Array()
      const { f32, u32 } = vb
      const { u16 } = ib
      let curVb = vb.offset >> 2
      let curIb = ib.offset >> 1

      // Add to the index buffer & vertex buffer.
      for (; curTree < this.m_numTrees; curTree++) {
        const tree = this.m_trees[curTree]!
        if (tree.treeType < 0) continue // Deleted tree.
        if (!tree.visible) continue
        const type = this.m_treeTypes[tree.treeType]!
        if (type.m_mesh === null) continue
        const model = type.m_mesh.Peek_Model()

        const startVertex = this.m_curNumTreeVertices[bNdx]!
        const numVertex = model.Get_Vertex_Count()

        // If we happen to have too many trees, stop.
        if (startVertex + numVertex + 2 >= MAX_TREE_VERTEX) break
        const numIndex = model.Get_Polygon_Count()
        if (this.m_curNumTreeIndices[bNdx]! + 3 * numIndex + 6 >= MAX_TREE_INDEX) break
        tree.firstIndex = startVertex
        tree.bufferNdx = bNdx
        tree.pushAsideDirty = false
        // It came into sight while it moves: updateVertexBuffer has passed it over until now.
        if (isMoving(tree)) this.m_anyPushChanged = true

        emissive.Set(0, 0, 0)
        type.m_mesh.Get_Material_Info()?.Peek_Vertex_Material(0)?.Get_Emissive(emissive)

        const uvs = model.Get_UV_Array_By_Index(0)!
        const normals = model.Get_Vertex_Normal_Array()
        const vecDiffuse = model.Get_Color_Array(0, false)

        const tileWidth = type.m_tileWidth * TILE_PIXEL_EXTENT
        let Uscale = fround(tileWidth / this.m_textureWidth)
        let Vscale = fround(tileWidth / this.m_textureHeight)
        const UOffset = fround(type.m_textureOrigin.x / this.m_textureWidth)
        let VOffset = fround(type.m_textureOrigin.y / this.m_textureHeight)
        if (type.m_halfTile) {
          Uscale = fround(Uscale * 0.5)
          Vscale = fround(Vscale * 0.5)
          VOffset = fround(VOffset + fround(TILE_PIXEL_EXTENT / 2 / this.m_textureHeight))
        }
        this.loadPositions(tree, type, f32, curVb)
        for (let i = 0; i < numVertex; i++, curVb += VertexFormatXYZNDUV1.SIZE) {
          // Update the uv values.  The W3D models each have their own texture, and
          // we use one texture with all images in one, so we have to change the uvs to
          // match.
          f32[curVb + VertexFormatXYZNDUV1.u1] = fround(clamp(uvs[2 * i]!) * Uscale) + UOffset
          f32[curVb + VertexFormatXYZNDUV1.v1] = fround(clamp(uvs[2 * i + 1]!) * Vscale) + VOffset
          f32[curVb + VertexFormatXYZNDUV1.nx] = tree.swayType
          f32[curVb + VertexFormatXYZNDUV1.nz] = tree.location.Z

          const nx = normals[3 * i]!
          const ny = normals[3 * i + 1]!
          normal.Set(
            fround(fround(nx * tree.cos) - fround(ny * tree.sin)),
            fround(fround(ny * tree.cos) + fround(nx * tree.sin)),
            normals[3 * i + 2]!,
          )
          u32[curVb + VertexFormatXYZNDUV1.diffuse] = this.doLighting(normal, objectLighting, emissive, vecDiffuse ? vecDiffuse[i]! : 0xffffffff, 1)
        }
        this.m_curNumTreeVertices[bNdx]! += numVertex

        const pPoly = model.Get_Polygon_Array()
        for (let i = 0; i < 3 * numIndex; i++) u16[curIb++] = startVertex + pPoly[i]!
        this.m_curNumTreeIndices[bNdx]! += 3 * numIndex
      }
      lockVtxBuffer.destroy()
      lockIdxBuffer.destroy()
    }
  }

  private makeShadow(): void {
    if (this.m_shadow !== null || !G.TheW3DProjectedShadowManager) return
    const shadowInfo = new Shadow_ShadowTypeInfo()
    shadowInfo.m_type = ShadowType.SHADOW_DECAL
    shadowInfo.m_sizeX = 20
    shadowInfo.m_sizeY = 20
    this.m_shadow = G.TheW3DProjectedShadowManager.createDecalShadow(shadowInfo)
  }

  /** Where the vertices of a tree stand now, and how dark they are. */
  private loadPositions(tree: TTree, type: TTreeType, f32: Float32Array, curVb: number): void {
    const model = type.m_mesh!.Peek_Model()
    const pVert = model.Get_Vertex_Array()
    const { scale, sin: theSin, cos: theCos, location: loc, pushAside } = tree
    const { m_maxOutwardMovement, m_darkening } = type.m_data
    const { m_offset } = type
    const shade = fround(1 - fround(m_darkening * pushAside))
    const numVertex = model.Get_Vertex_Count()
    for (let i = 0; i < numVertex; i++, curVb += VertexFormatXYZNDUV1.SIZE) {
      const x = fround(fround(pVert[3 * i]! + m_offset.X) * scale)
      const y = fround(fround(pVert[3 * i + 1]! + m_offset.Y) * scale)
      const z = pVert[3 * i + 2]!
      vLoc.X = fround(fround(x * theCos) - fround(y * theSin))
      vLoc.Y = fround(fround(y * theCos) + fround(x * theSin))
      vLoc.Z = fround(fround(z * scale) + m_offset.Z)

      if (tree.m_toppleState !== TOPPLE_UPRIGHT) {
        Matrix3D.Transform_Vector(tree.m_mtx, vLoc, vLoc)
      } else {
        if (pushAside > 0) {
          const push = fround(z * pushAside)
          vLoc.X = fround(vLoc.X + fround(fround(push * tree.pushAsideCos) * m_maxOutwardMovement))
          vLoc.Y = fround(vLoc.Y + fround(fround(push * tree.pushAsideSin) * m_maxOutwardMovement))
        }
        vLoc.X = fround(vLoc.X + loc.X)
        vLoc.Y = fround(vLoc.Y + loc.Y)
        vLoc.Z = fround(vLoc.Z + loc.Z)
      }

      f32[curVb] = vLoc.X
      f32[curVb + 1] = vLoc.Y
      f32[curVb + 2] = vLoc.Z
      f32[curVb + VertexFormatXYZNDUV1.ny] = shade
    }
  }

  /** Updates the push aside offset in vertex buffer. */
  updateVertexBuffer(): void {
    if (!this.m_indexTree[0] || !this.m_vertexTree[0] || !this.m_initialized) return
    for (let bNdx = 0; bNdx < MAX_BUFFERS; bNdx++) {
      if (this.m_curNumTreeIndices[bNdx] === 0) break
      for (let curTree = 0; curTree < this.m_numTrees; curTree++) {
        const tree = this.m_trees[curTree]!
        if (tree.bufferNdx !== bNdx) continue
        if (tree.treeType < 0) continue // Deleted tree.
        const moving = isMoving(tree)
        if (!moving && !tree.pushAsideDirty) continue // not toppling or pushed, no need to update.
        tree.pushAsideDirty = false
        if (moving) this.m_anyPushChanged = true
        if (!tree.visible) continue
        // Lock what belongs to this tree. The C++ locks once, and all trees.
        const type = this.m_treeTypes[tree.treeType]!
        const lockVtxBuffer = new VertexBufferClass_AppendLockClass(this.m_vertexTree[bNdx]!, tree.firstIndex, type.m_mesh!.Peek_Model().Get_Vertex_Count())
        const vb = lockVtxBuffer.Get_Vertex_Array()
        this.loadPositions(tree, type, vb.f32, vb.offset >> 2)
        lockVtxBuffer.destroy()
      }
    }
  }

  /** Frees the index and vertex buffers. */
  freeTreeBuffers(): void {
    for (let i = 0; i < MAX_BUFFERS; i++) {
      this.m_vertexTree[i]?.Release_Ref()
      this.m_vertexTree[i] = null
      this.m_indexTree[i]?.Release_Ref()
      this.m_indexTree[i] = null
    }

    if (this.m_dwTreePixelShader) DX8Wrapper._Get_D3D_Device8().DeletePixelShader(this.m_dwTreePixelShader)
    this.m_dwTreePixelShader = 0

    if (this.m_dwTreeVertexShader) DX8Wrapper._Get_D3D_Device8().DeleteVertexShader(this.m_dwTreeVertexShader)
    this.m_dwTreeVertexShader = 0
  }

  /** Check to see if a unit collided with a tree/grass/bush. */
  unitMoved(unit: Object): void {
    if (unit.isKindOf(KindOfType.KINDOF_IMMOBILE)) return // This is the initial positioning of the object, and we don't care.
    const geometry = unit.getGeometryInfo()
    let radius = geometry.getMajorRadius()
    if (geometry.getGeomType() === GeometryType.GEOMETRY_BOX && radius > geometry.getMinorRadius()) radius = geometry.getMinorRadius()
    radius = fround(radius + TREE_RADIUS_APPROX)

    const pos = unit.getPosition()!
    const xIndex = REAL_TO_INT_FLOOR(this.partitionX(fround(pos.x - radius)))
    const yIndex = REAL_TO_INT_FLOOR(this.partitionY(fround(pos.y - radius)))
    const xMax = REAL_TO_INT_CEIL(this.partitionX(fround(pos.x + radius)))
    const yMax = REAL_TO_INT_CEIL(this.partitionY(fround(pos.y + radius)))
    for (let i = xIndex; i < xMax; i++) {
      for (let j = yIndex; j < yMax; j++) {
        let treeNdx = this.m_areaPartition[i + PARTITION_WIDTH_HEIGHT * j]!
        while (treeNdx !== END_OF_PARTITION) {
          const hit = treeNdx, tree = this.m_trees[hit]!
          treeNdx = tree.nextInPartition
          if (tree.treeType < 0) continue // Tree is deleted.
          delta.set_Real_Real_Real(tree.location.X, tree.location.Y, tree.location.Z)
          delta.sub(pos)
          if (fround(radius * radius) > delta.lengthSqr()) {
            const data = this.m_treeTypes[tree.treeType]!.m_data
            const canTopple = unit.getCrusherLevel() > 1
            if (canTopple && data.m_doTopple) {
              // Give a vector with direction to thing.
              this.applyTopplingForce(tree, new Coord3D(fround(tree.location.X - pos.x), fround(tree.location.Y - pos.y), 0), 0, W3D_TOPPLE_OPTIONS_NONE)
              if (isMoving(tree)) this.m_movingTrees.add(hit)
            } else if (data.m_framesToMoveOutward > 1) {
              this.pushAsideTree(tree.drawableID, pos, unit.getUnitDirectionVector2D(), unit.getID())
            }
          }
        }
      }
    }
  }

  /** Allocates the index and vertex buffers. */
  allocateTreeBuffers(): void {
    for (let i = 0; i < MAX_BUFFERS; i++) {
      this.m_vertexTree[i] = new DX8VertexBufferClass(DX8_FVF_XYZNDUV1, MAX_TREE_VERTEX + 4, DX8VertexBufferClass_UsageType.USAGE_DEFAULT)
      this.m_indexTree[i] = new DX8IndexBufferClass(MAX_TREE_INDEX + 4, DX8IndexBufferClass_UsageType.USAGE_DEFAULT)
      this.m_curNumTreeVertices[i] = 0
      this.m_curNumTreeIndices[i] = 0
    }
    this.m_anythingChanged = true

    // shader decleration of DX8_FVF_XYZNDUV1
    const Declaration = [
      D3DVSD_STREAM(0),
      D3DVSD_REG(0, D3DVSDT_FLOAT3), // Position
      D3DVSD_REG(1, D3DVSDT_FLOAT3), // Normal
      D3DVSD_REG(2, D3DVSDT_D3DCOLOR), // Diffuse color
      D3DVSD_REG(7, D3DVSDT_FLOAT2), // Tex coord
      D3DVSD_END(),
    ]

    const hr = W3DShaderManager.LoadAndCreateD3DShader('shaders\\Trees.vso', Declaration, 0, true, refTo(this, 'm_dwTreeVertexShader'))
    if (FAILED(hr)) return

    W3DShaderManager.LoadAndCreateD3DShader('shaders\\Trees.pso', Declaration, 0, false, refTo(this, 'm_dwTreePixelShader'))
  }

  /** Removes all trees. */
  clearAllTrees(): void {
    this.m_numTrees = 0
    this.m_movingTrees.clear()
    this.m_version++
    this.m_bounds.lo.x = this.m_bounds.lo.y = 0
    this.m_bounds.hi.x = this.m_bounds.hi.y = 1
    this.m_treeTexture?.Release_Ref()
    this.m_treeTexture = null
    this.m_curNumTreeIndices[0] = 0
    this.m_anythingChanged = true
    for (const type of this.m_treeTypes) type.m_mesh = null
    this.m_areaPartition.fill(END_OF_PARTITION)
    this.m_numTreeTypes = 0
  }

  /** Removes any trees that would be under a building. */
  removeTreesForConstruction(pos: Coord3D, geom: GeometryInfo, angle: number): void {
    // Just iterate all trees, as even non-collidable ones get removed.
    const info = new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, false, 5 * TREE_RADIUS_APPROX, 2 * TREE_RADIUS_APPROX, 2 * TREE_RADIUS_APPROX)
    const treePos = new Coord3D()
    // Not in the C++: nearly all of them are so far away that nobody has to look closer, and where many players build that is thousands in each frame.
    const reach = geom.getBoundingCircleRadius() + 3 * TREE_RADIUS_APPROX
    for (let i = 0; i < this.m_numTrees; i++) {
      const tree = this.m_trees[i]!
      if (tree.treeType < 0 || Math.abs(tree.location.X - pos.x) > reach || Math.abs(tree.location.Y - pos.y) > reach) continue // already deleted.
      treePos.set_Real_Real_Real(tree.location.X, tree.location.Y, tree.location.Z)
      if (G.ThePartitionManager!.geomCollidesWithGeom(pos, geom, angle, treePos, info, 0)) {
        tree.treeType = DELETED_TREE_TYPE
        this.m_anythingChanged = true
      }
    }
  }

  /** Adds a type of tree (model & texture). */
  addTreeType(data: W3DTreeDrawModuleData): number {
    if (this.m_numTreeTypes >= MAX_TYPES) return 0
    this.m_needToUpdateTexture = true
    const noTree = this.m_numTreeTypes > 0 ? 0 : DELETED_TREE_TYPE

    const type = this.m_treeTypes[this.m_numTreeTypes]!
    type.m_mesh = null

    let robj = WW3DAssetManager.Get_Instance()!.Create_Render_Obj(data.m_modelName)
    if (robj === null) return noTree
    const box = new AABoxClass()
    robj.Get_Obj_Space_Bounding_Box(box)
    type.m_offset.Set(0, 0, 0)
    if (robj.Class_ID() === RenderObjClass_CLASSID_HLOD) {
      robj = robj.Get_Sub_Object(0)!
      robj.Get_Bone_Transform_int(0).Get_Translation(type.m_offset)
    }

    if (robj.Class_ID() !== RenderObjClass_CLASSID_MESH) return noTree
    type.m_mesh = robj as MeshClass

    const numVertex = type.m_mesh.Peek_Model().Get_Vertex_Count()
    const pVert = type.m_mesh.Peek_Model().Get_Vertex_Array()

    type.m_bounds.set(SphereClass.of_Vector3_int(Array.from({ length: numVertex }, (_, i) => new Vector3(pVert[3 * i]!, pVert[3 * i + 1]!, pVert[3 * i + 2]!)), numVertex))
    type.m_bounds.Center.plusEquals(type.m_offset)
    type.m_textureOrigin.set_Int_Int(0, 0)
    type.m_data = data
    type.m_shadowSize = fround(box.Extent.X + box.Extent.Y) // Average extent * 2.
    type.m_doShadow = data.m_doShadow
    this.m_numTreeTypes++
    return this.m_numTreeTypes - 1
  }

  /** The type with this model and texture. */
  private findTreeType(modelName: string, textureName: string): number {
    for (let i = 0; i < this.m_numTreeTypes; i++) {
      const { m_data } = this.m_treeTypes[i]!
      if (compareNoCase(m_data.m_modelName, modelName) === 0 && compareNoCase(m_data.m_textureName, textureName) === 0) return i
    }
    return DELETED_TREE_TYPE
  }

  /** Adds a tree. */
  addTree(id: DrawableID, location: Coord3D, scale: number, angle: number, randomScaleAmount: number, data: W3DTreeDrawModuleData): void {
    if (this.m_numTrees >= MAX_TREES) return
    if (!this.m_initialized) return
    let treeType = this.findTreeType(data.m_modelName, data.m_textureName)
    if (treeType < 0) {
      treeType = this.addTreeType(data)
      if (treeType < 0) return
      this.m_needToUpdateTexture = true
    }
    const tree = (this.m_trees[this.m_numTrees] ??= new TTree())
    if (data.m_framesToMoveOutward > 2 || data.m_doTopple) {
      // Trees/grass that topples or gets pushed aside (outward) gets put in the area partition.
      const bucket = this.getPartitionBucket(location)
      tree.nextInPartition = this.m_areaPartition[bucket]!
      this.m_areaPartition[bucket] = this.m_numTrees
    } else {
      tree.nextInPartition = END_OF_PARTITION
    }

    const randomScale = GameClientRandomValueReal(fround(1 - randomScaleAmount), fround(1 + randomScaleAmount))
    tree.sin = WWMath.Sin(angle)
    tree.cos = WWMath.Cos(angle)
    // Randomizes the scale of trees, or not.
    tree.scale = randomScaleAmount > 0 ? fround(scale * randomScale) : scale
    tree.location.Set(location.x, location.y, location.z)
    tree.treeType = treeType
    this.setBoundsOfTree(tree)
    // Initially set it invisible.  cull will update it's visiblity flag.
    tree.visible = false
    tree.drawableID = id

    tree.firstIndex = 0
    tree.bufferNdx = -1

    tree.swayType = GameClientRandomValue(1, MAX_SWAY_TYPES) // From 0 on in the original: such a tree does not move until the wind changes.
    tree.pushAside = 0
    tree.lastFrameUpdated = 0
    tree.pushAsideSource = ObjectID.INVALID_ID
    tree.pushAsideDelta = 0
    tree.pushAsideDirty = false
    tree.pushAsideCos = 1
    tree.pushAsideSin = 1
    tree.m_toppleState = TOPPLE_UPRIGHT
    this.m_numTrees++
  }

  /** Translate the bounding sphere of the model. */
  private setBoundsOfTree(tree: TTree): void {
    tree.bounds.set(this.m_treeTypes[tree.treeType]!.m_bounds)
    tree.bounds.Center.timesEquals(tree.scale)
    tree.bounds.Radius = fround(tree.bounds.Radius * tree.scale)
    tree.bounds.Center.plusEquals(tree.location)
  }

  /** Push sideways tree or grass. */
  pushAsideTree(id: DrawableID, pusherPos: Coord3D, pusherDirection: Coord3D, pusherID: ObjectID): void {
    for (let i = 0; i < this.m_numTrees; i++) {
      const tree = this.m_trees[i]!
      if (tree.drawableID === id) {
        const lastFrame = tree.lastFrameUpdated
        tree.lastFrameUpdated = G.TheGameLogic!.getFrame()
        if (tree.pushAsideSource === pusherID && tree.lastFrameUpdated - lastFrame < 3) return // already pushing.

        if (tree.pushAside !== 0) return // already pushing.
        tree.pushAsideSource = pusherID
        delta.set_Real_Real_Real(tree.location.X, tree.location.Y, tree.location.Z)
        delta.sub(pusherPos)

        if (fround(fround(pusherDirection.x * delta.y) - fround(pusherDirection.y * delta.x)) > 0) {
          tree.pushAsideCos = -pusherDirection.y
          tree.pushAsideSin = pusherDirection.x
        } else {
          tree.pushAsideCos = pusherDirection.y
          tree.pushAsideSin = -pusherDirection.x
        }
        this.m_anyPushChanged = true
        tree.pushAsideDelta = fround(1 / this.m_treeTypes[tree.treeType]!.m_data.m_framesToMoveOutward)
        this.m_movingTrees.add(i)
      }
    }
  }

  /** Draws the trees.  Uses camera to cull. */
  drawTrees(camera: CameraClass, _pDynamicLights: unknown): void {
    if (!this.m_isTerrainPass) return

    // if breeze changes, always process the full update, even if not visible,
    // so that things offscreen won't 'pop' when first viewed
    const info = G.TheScriptEngine!.getBreezeInfo()
    const isMirrorPass = ShaderClass.Is_Backface_Culling_Inverted()
    const pause = isMirrorPass || G.TheScriptEngine!.isTimeFrozenScript() || G.TheGameLogic!.isGamePaused()
    if (!pause && info.m_breezeVersion !== this.m_curSwayVersion) this.updateSway(info)
    const timeScale = G.TheFramePacer!.getBaseOverUpdateFpsRatio()
    for (let i = 0; i < MAX_SWAY_TYPES; i++) {
      if (!pause) {
        this.m_curSwayOffset[i] = fround(this.m_curSwayOffset[i]! + fround(this.m_curSwayStep[i]! * timeScale))
        if (this.m_curSwayOffset[i]! > NUM_SWAY_ENTRIES - 1) this.m_curSwayOffset[i] = fround(this.m_curSwayOffset[i]! - (NUM_SWAY_ENTRIES - 1))
      }
      const minOffset = REAL_TO_INT_FLOOR(this.m_curSwayOffset[i]!)
      if (minOffset >= 0 && minOffset + 1 < NUM_SWAY_ENTRIES) {
        const f2 = fround(this.m_curSwayOffset[i]! - minOffset)
        const f1 = fround(1 - f2)
        const a = this.m_swayOffsets[minOffset]!
        const b = this.m_swayOffsets[minOffset + 1]!
        const factor = this.m_curSwayFactor[i]!
        const o = 4 * (1 + i)
        sway[o] = fround(fround(f1 * a.X) + fround(f2 * b.X)) * factor
        sway[o + 1] = fround(fround(f1 * a.Y) + fround(f2 * b.Y)) * factor
        sway[o + 2] = fround(fround(f1 * a.Z) + fround(f2 * b.Z)) * factor
      }
    }

    this.m_isTerrainPass = false

    if (this.m_needToUpdateTexture) {
      this.m_needToUpdateTexture = false
      this.updateTexture()
    }
    if (this.m_treeTexture === null) return
    if (!isMirrorPass) {
      if (this.m_updateAllKeys && !Crate.trees) this.cull(camera)
      this.drawShadows()
      if (!pause) this.updateTrees(timeScale)

      if (Crate.trees) {
        this.makeShadow()
        Crate.trees.tell(this)
        this.m_anythingChanged = false
      } else if (this.m_anythingChanged) {
        this.loadTreesInVertexAndIndexBuffers()
        this.m_anythingChanged = false
      } else if (this.m_anyPushChanged) {
        this.m_anyPushChanged = false
        this.updateVertexBuffer()
      }
    }

    if (Crate.trees ? this.m_numTrees === 0 : this.m_curNumTreeIndices[0] === 0) return
    DX8Wrapper.Set_Shader(detailAlphaShader)

    DX8Wrapper.Set_Texture(0, this.m_treeTexture)
    DX8Wrapper.Set_Texture(1, null)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_TEXCOORDINDEX, 0)
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_TEXCOORDINDEX, 1)
    // Draw all the trees.
    DX8Wrapper.Apply_Render_State_Changes()
    W3DShaderManager.setShroudTex(1)
    DX8Wrapper.Apply_Render_State_Changes()

    if (Crate.trees) {
      const now = sways.length / 2
      if (!isMirrorPass) sways.copyWithin(0, now)
      for (let i = 0; i <= MAX_SWAY_TYPES; i++) for (let k = 0; k < 3; k++) sways[now + 3 * i + k] = sway[4 * i + k]!
      Crate.trees.draw(sways)
      DX8Wrapper.Invalidate_Cached_Render_States()
      return
    }
    const device = DX8Wrapper._Get_D3D_Device8()
    if (this.m_dwTreeVertexShader) {
      DX8Wrapper._Get_DX8_Transform(D3DTS_WORLD, matWorld)
      DX8Wrapper._Get_DX8_Transform(D3DTS_VIEW, matView)
      DX8Wrapper._Get_DX8_Transform(D3DTS_PROJECTION, matProj)
      D3DXMatrixMultiply(mat, matView.Row, matProj.Row)
      D3DXMatrixMultiply(mat, matWorld.Row, mat)
      D3DXMatrixTranspose(mat, mat)

      // c4  - Composite World-View-Projection Matrix
      device.SetVertexShaderConstant(4, mat, 4)

      // c8 - c8+MAX_SWAY_TYPES - the sway amount.
      device.SetVertexShaderConstant(8, sway, 1 + MAX_SWAY_TYPES)

      const shroud = G.TheTerrainRenderObject!.getShroud()
      if (shroud) {
        // Setup shroud texture info
        const width = shroud.getCellWidth()
        const height = shroud.getCellHeight()
        shroudOffset[0] = -shroud.getDrawOriginX() + width
        shroudOffset[1] = -shroud.getDrawOriginY() + height
        shroudScale[0] = 1 / fround(width * shroud.getTextureWidth())
        shroudScale[1] = 1 / fround(height * shroud.getTextureHeight())
        shroudScale[2] = shroudScale[3] = 1
      } else {
        shroudOffset.fill(0)
        shroudScale.fill(0)
      }
      device.SetVertexShaderConstant(32, shroudOffset, 1)
      device.SetVertexShaderConstant(33, shroudScale, 1)

      DX8Wrapper.Set_Vertex_Shader(this.m_dwTreeVertexShader)
    } else {
      DX8Wrapper.Set_Vertex_Shader(DX8_FVF_XYZNDUV1)
    }

    for (let bNdx = 0; bNdx < MAX_BUFFERS; bNdx++) {
      if (this.m_curNumTreeIndices[bNdx] === 0) break
      DX8Wrapper.Set_Index_Buffer(this.m_indexTree[bNdx]!, 0)
      DX8Wrapper.Set_Vertex_Buffer(this.m_vertexTree[bNdx]!)
      // Render the waving grass
      DX8Wrapper.Apply_Render_State_Changes()
      if (this.m_dwTreeVertexShader) {
        device.SetVertexShader(this.m_dwTreeVertexShader)
        device.SetTextureStageState(0, D3DTSS_TEXCOORDINDEX, 0)
        device.SetTextureStageState(1, D3DTSS_TEXCOORDINDEX, 1)
        device.SetTextureStageState(1, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
      }
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, this.m_curNumTreeIndices[bNdx]! / 3, 0, this.m_curNumTreeVertices[bNdx]!)
    }

    DX8Wrapper.Set_Vertex_Shader(DX8_FVF_XYZNDUV1)
    DX8Wrapper.Set_Pixel_Shader(0)
    DX8Wrapper.Invalidate_Cached_Render_States() // code above mucks around with W3D states so make sure we reset
  }

  /** Draw tree shadows. */
  private drawShadows(): void {
    const manager = G.TheW3DProjectedShadowManager
    const { m_shadow } = this
    if (!m_shadow || !manager || !G.TheWritableGlobalData!.m_useShadowDecals) return
    if (Crate.trees) {
      manager.setDecalStates(m_shadow.getTexture(0), ShadowType.SHADOW_DECAL)
      Crate.trees.drawSpots()
      return
    }
    for (let curTree = 0; curTree < this.m_numTrees; curTree++) {
      const tree = this.m_trees[curTree]!
      if (tree.treeType < 0) continue // deleted.
      const type = this.m_treeTypes[tree.treeType]!
      if (!tree.visible || !type.m_doShadow) continue
      if (tree.m_toppleState === TOPPLE_FALLING || tree.m_toppleState === TOPPLE_DOWN) continue
      m_shadow.setSize(type.m_shadowSize, -type.m_shadowSize)
      m_shadow.setPosition(tree.location.X, tree.location.Y, tree.location.Z)
      manager.queueDecal(m_shadow)
    }
    manager.flushDecals(m_shadow.getTexture(0), ShadowType.SHADOW_DECAL)
  }

  /** Update pushed aside and toppling trees. */
  private updateTrees(timeScale: number): void {
    for (const curTree of [...this.m_movingTrees].sort((a, b) => a - b)) {
      const tree = this.m_trees[curTree]!
      if (tree.treeType < 0 || !isMoving(tree)) this.m_movingTrees.delete(curTree)
      if (tree.treeType < 0) continue // deleted.
      const { m_data } = this.m_treeTypes[tree.treeType]!
      if (tree.m_toppleState === TOPPLE_DOWN && !m_data.m_killWhenToppled) this.m_movingTrees.delete(curTree)
      if (tree.m_toppleState === TOPPLE_FALLING || tree.m_toppleState === TOPPLE_FOGGED) {
        this.updateTopplingTree(tree, timeScale)
      } else if (tree.m_toppleState === TOPPLE_DOWN) {
        if (m_data.m_killWhenToppled) {
          if (tree.m_sinkFramesLeft <= 0) {
            tree.treeType = DELETED_TREE_TYPE // delete it.
            this.m_anythingChanged = true // need to regenerate trees.
          }
          tree.m_sinkFramesLeft -= timeScale
          tree.location.Z = fround(tree.location.Z - fround(fround(m_data.m_sinkDistance / m_data.m_sinkFrames) * timeScale))
          tree.m_mtx.Set_Translation(tree.location)
        }
      } else if (tree.pushAsideDelta !== 0) {
        tree.pushAsideDirty = true
        tree.pushAside = fround(tree.pushAside + fround(tree.pushAsideDelta * timeScale))
        if (tree.pushAside >= 1) {
          tree.pushAsideDelta = fround(-1 / m_data.m_framesToMoveInward)
        } else if (tree.pushAside <= 0) {
          tree.pushAsideDelta = 0
          tree.pushAside = 0
        }
      }
    }
  }

  /** Start the toppling process by giving a force vector */
  applyTopplingForce(tree: TTree, toppleDirection: Coord3D, toppleSpeed: number, options: number): void {
    if (tree.m_toppleState !== TOPPLE_UPRIGHT) return
    const d = this.m_treeTypes[tree.treeType]!.m_data
    // Having a low toppleSpeed is BAD. In particular, if the toppleSpeed is exactly 0, the
    // tree will stay upright forever, frozen in place (because the sway update is dead)
    // but never dying
    if (toppleSpeed < d.m_minimumToppleSpeed) toppleSpeed = d.m_minimumToppleSpeed

    tree.m_toppleDirection.set(toppleDirection)
    tree.m_toppleDirection.normalize()
    tree.m_angularAccumulation = 0

    tree.m_angularVelocity = fround(toppleSpeed * d.m_initialVelocityPercent)
    tree.m_angularAcceleration = fround(toppleSpeed * d.m_initialAccelPercent)
    tree.m_toppleState = TOPPLE_FALLING
    tree.m_options = options
    FXList.doFXPos(d.m_toppleFX, new Coord3D(tree.location.X, tree.location.Y, tree.location.Z))
    this.m_anyPushChanged = true
    tree.m_mtx.Make_Identity()
    tree.m_mtx.Set_Translation(tree.location)
  }

  /** Keep track of rotational fall distance, bounce and/or stop when needed. */
  updateTopplingTree(tree: TTree, timeScale: number): void {
    if (tree.m_toppleState === TOPPLE_UPRIGHT || tree.m_toppleState === TOPPLE_DOWN) return

    const d = this.m_treeTypes[tree.treeType]!.m_data
    const { m_toppleDirection } = tree
    const localPlayerIndex = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    const ss = G.ThePartitionManager!.getPropShroudStatusForPlayer(localPlayerIndex, new Coord3D(tree.location.X, tree.location.Y, tree.location.Z))
    if (ss === ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
      // Don't update fogged trees.
      tree.m_toppleState = TOPPLE_FOGGED
      return
    } else if (tree.m_toppleState === TOPPLE_FOGGED) {
      // was fogged, now isn't.
      tree.m_angularVelocity = 0
      tree.m_toppleState = TOPPLE_DOWN
      tree.m_mtx.In_Place_Pre_Rotate_X(fround(-ANGULAR_LIMIT * m_toppleDirection.y))
      tree.m_mtx.In_Place_Pre_Rotate_Y(fround(ANGULAR_LIMIT * m_toppleDirection.x))
      if (d.m_killWhenToppled) {
        // If got killed in the fog, just remove.
        tree.m_sinkFramesLeft = 0
      }
      return
    }
    const VELOCITY_BOUNCE_LIMIT = fround(0.01) // if the velocity after a bounce will be this or lower, just stop at zero
    const VELOCITY_BOUNCE_SOUND_LIMIT = fround(0.03) // and if this low, then skip the bounce sound

    let curVelToUse = fround(tree.m_angularVelocity * timeScale)
    if (fround(tree.m_angularAccumulation + curVelToUse) > ANGULAR_LIMIT) curVelToUse = fround(ANGULAR_LIMIT - tree.m_angularAccumulation)

    tree.m_mtx.In_Place_Pre_Rotate_X(fround(-curVelToUse * m_toppleDirection.y))
    tree.m_mtx.In_Place_Pre_Rotate_Y(fround(curVelToUse * m_toppleDirection.x))

    tree.m_angularAccumulation = fround(tree.m_angularAccumulation + curVelToUse)
    if (tree.m_angularAccumulation >= ANGULAR_LIMIT && tree.m_angularVelocity > 0) {
      // Hit so either bounce or stop if too little remaining velocity.
      tree.m_angularVelocity = fround(tree.m_angularVelocity * -d.m_bounceVelocityPercent)

      if ((tree.m_options & W3D_TOPPLE_OPTIONS_NO_BOUNCE) !== 0 || Math.abs(tree.m_angularVelocity) < VELOCITY_BOUNCE_LIMIT) {
        // too slow, just stop
        tree.m_angularVelocity = 0
        tree.m_toppleState = TOPPLE_DOWN
        if (d.m_killWhenToppled) tree.m_sinkFramesLeft = d.m_sinkFrames
      } else if (Math.abs(tree.m_angularVelocity) >= VELOCITY_BOUNCE_SOUND_LIMIT) {
        // fast enough bounce to warrant the bounce fx
        if ((tree.m_options & W3D_TOPPLE_OPTIONS_NO_FX) === 0) {
          const loc = new Vector3(0, 0, 3 * TREE_RADIUS_APPROX) // Kinda towards the top of the tree.
          Matrix3D.Transform_Vector(tree.m_mtx, loc, loc)
          FXList.doFXPos(d.m_bounceFX, new Coord3D(loc.X, loc.Y, loc.Z))
        }
      }
    } else {
      tree.m_angularVelocity = fround(tree.m_angularVelocity + fround(tree.m_angularAcceleration * timeScale))
    }
  }

  override crc(_xfer: Xfer): void {
    // empty. jba [8/11/2003]
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    const load = xfer.getXferMode() === XferMode.XFER_LOAD
    const numTrees = ref(this.m_numTrees)
    xfer.xferInt(numTrees)
    if (load) {
      this.m_numTrees = 0
      this.m_movingTrees.clear()
      this.m_version++
      this.m_areaPartition.fill(END_OF_PARTITION)
    }

    // Save trees.
    for (let i = 0; i < numTrees.value; i++) {
      const tree = load ? new TTree() : this.m_trees[i]!
      const data = load || tree.treeType === DELETED_TREE_TYPE ? null : this.m_treeTypes[tree.treeType]!.m_data
      const modelName = ref(data ? data.m_modelName : '')
      const modelTexture = ref(data ? data.m_textureName : '')
      xfer.xferAsciiString(modelName)
      xfer.xferAsciiString(modelTexture)

      xfer.xferReal(refTo(tree.location, 'X'))
      xfer.xferReal(refTo(tree.location, 'Y'))
      xfer.xferReal(refTo(tree.location, 'Z'))

      xfer.xferReal(refTo(tree, 'scale'))
      xfer.xferReal(refTo(tree, 'sin'))
      xfer.xferReal(refTo(tree, 'cos'))

      xfer.xferDrawableID(refTo(tree, 'drawableID'))

      // Topple parameters.
      xfer.xferReal(refTo(tree, 'm_angularVelocity'))
      xfer.xferReal(refTo(tree, 'm_angularAcceleration'))
      xfer.xferCoord3D(tree.m_toppleDirection)
      xfer.xferUser_Ref(refTo(tree, 'm_toppleState'), XferType.Enum)
      xfer.xferReal(refTo(tree, 'm_angularAccumulation'))
      xfer.xferUnsignedInt(refTo(tree, 'm_options'))
      xfer.xferMatrix3D(tree.m_mtx)
      const sinkFramesLeft = ref(tree.m_sinkFramesLeft >>> 0)
      xfer.xferUnsignedInt(sinkFramesLeft)

      const treeType = load ? this.findTreeType(modelName.value, modelTexture.value) : DELETED_TREE_TYPE
      if (treeType !== DELETED_TREE_TYPE) {
        const pos = new Coord3D(tree.location.X, tree.location.Y, tree.location.Z)
        this.addTree(tree.drawableID, pos, tree.scale, 0, 0, this.m_treeTypes[treeType]!.m_data)
        const curTree = this.m_trees[this.m_numTrees - 1]
        if (curTree) {
          curTree.m_angularAcceleration = tree.m_angularAcceleration
          curTree.m_angularVelocity = tree.m_angularVelocity
          curTree.m_toppleDirection.set(tree.m_toppleDirection)
          curTree.m_toppleState = tree.m_toppleState
          curTree.m_options = tree.m_options
          curTree.m_mtx.set(tree.m_mtx)
          curTree.m_sinkFramesLeft = sinkFramesLeft.value
          if (isMoving(curTree)) this.m_movingTrees.add(this.m_numTrees - 1)
        }
      }
    }
  }

  override loadPostProcess(): void {
    // empty. jba [8/11/2003]
  }
}
