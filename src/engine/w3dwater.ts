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

// Translated to TypeScript and changed: W3DWater.cpp and W3DWater.h.
//
// Left out: the bump maps, which Zero Hour does not load any more (the C++ has them behind #if 0; m_pBumpTexture stays null), and what the C++ makes and never draws with: a light, two
// materials, a ShaderClass and a pixel shader. Not taken over: the reflection of the reference, which Electronic Arts' water of type 0 does not have.
//
// The simulation asks for the height of the grid, so that is rounded as everywhere. What is only drawn is rounded where it stands in the vertices.

import {
  AABoxClass, BUFFER_TYPE_DYNAMIC_DX8, ChipsetType, ClipPolyClass, CustomScenePassModes, D3DBLEND_DESTALPHA, D3DBLEND_INVDESTALPHA, D3DBLEND_INVSRCALPHA, D3DBLEND_ONE, D3DBLEND_SRCALPHA,
  D3DCMP_EQUAL, D3DCMP_LESSEQUAL, D3DCULL_NONE, D3DFMT_INDEX16, D3DLOCK_DISCARD, D3DPOINTER, D3DPOOL_DEFAULT, D3DPOOL_MANAGED, D3DPT_TRIANGLESTRIP, D3DRS_ALPHABLENDENABLE,
  D3DRS_CULLMODE, D3DRS_DESTBLEND, D3DRS_SRCBLEND, D3DRS_WRAP0, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE, D3DTADDRESS_CLAMP, D3DTADDRESS_WRAP, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTEXF_LINEAR,
  D3DTEXF_POINT, D3DTOP_ADD, D3DTOP_DISABLE, D3DTOP_MODULATE, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_ALPHAOP, D3DTSS_BUMPENVLOFFSET, D3DTSS_BUMPENVLSCALE, D3DTSS_BUMPENVMAT00,
  D3DTSS_BUMPENVMAT01, D3DTSS_BUMPENVMAT10, D3DTSS_BUMPENVMAT11, D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTSS_MAGFILTER, D3DTSS_MINFILTER, D3DTSS_MIPFILTER, D3DTSS_TCI_CAMERASPACEPOSITION,
  D3DTSS_TCI_PASSTHRU, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_PROJECTION, D3DTS_TEXTURE2, D3DTS_VIEW, D3DTS_WORLD, D3DTTFF_COUNT2, D3DTTFF_DISABLE, D3DUSAGE_DYNAMIC,
  D3DUSAGE_WRITEONLY, D3DVSDT_D3DCOLOR, D3DVSDT_FLOAT2, D3DVSDT_FLOAT3, D3DVSD_END, D3DVSD_REG, D3DVSD_STREAM, D3DWRAP_U, D3DWRAP_V, D3DXAssembleShader, D3DXMATRIX, D3DXMatrixInverse,
  D3DXMatrixMultiply, D3DXMatrixScaling, D3DXMatrixTranslation, D3DXMatrixTranspose, D3DXVECTOR4, D3D_OK, DX8IndexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV1, DX8_FVF_XYZDUV2,
  DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, FAILED, FtoDW, G, ICoord3D, IndexBufferClass_WriteLockClass,
  MAP_XY_FACTOR, MIP_LEVELS_1, Matrix3D, Matrix4x4, PI, PolygonTrigger, REAL_TO_INT, REAL_TO_INT_FLOOR, RenderObjClass, RenderObjClass_CLASSID_MESH,
  SceneClass_ExtraPassPolyRenderType, ShaderClass, ShaderClass_CullModeType, ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, SurfaceClass_SurfaceDescription, TextureClass,
  TextureFilterClass_FILTER_TYPE_BEST, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TimeOfDay, Vector2, Vector3, VertexMaterialClass, VertexMaterialClass_PresetType, W3DShaderManager,
  W3DShaderManager_ShaderTypes, WW3D, WW3DAssetManager, WWMath, WaterSettings, WaterTracksRenderSystem, dynamic_fvf_type, ref, stricmp,
  type CameraClass, type HRESULT, type ID3DXBuffer, type IDirect3DDevice8, type IDirect3DIndexBuffer8, type IDirect3DTexture8, type IDirect3DVertexBuffer8, type MeshClass, type RTS3DScene, type Ref,
  type RenderInfoClass, type SceneClass, type Snapshot, type SphereClass, type W3DAssetManager, type WaterHandle, type WaterTransparencySetting, type Xfer, Clock,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'
import { SORT_LEVEL_NONE } from '../formats/w3d_file.ts'

const fround = Math.fround

/** water height guaranteed to be below all terrain. */
export const INVALID_WATER_HEIGHT = 0

/** number of animation frames in bump map */
const NUM_BUMP_FRAMES = 32
// Offsets in constant register file to Vertex shader constants
const CV_ZERO = 0
const CV_ONE = 1
const CV_WORLDVIEWPROJ_0 = 2
const CV_TEXPROJ_0 = 6

const SKYPLANE_SIZE = 384 * MAP_XY_FACTOR
const SKYPLANE_HEIGHT = 30

const SKYBODY_TEXTURE = 'TSMoonLarg.tga'
/** extent or radius of sky body */
const SKYBODY_SIZE = 45
// location of skybody
const SKYBODY_X = 150
const SKYBODY_Y = 550
/** altitude of sky body (z-buffer disabled, so can equal sky height). */
const SKYBODY_HEIGHT = SKYPLANE_HEIGHT

// GeForce3 water system defines
/** number of vertices on patch edge.  Large patches may waste vertices off edge of screen. */
const PATCH_SIZE = 15
/** number of times the bump map texture is tiled across patch (must be integer!). */
const PATCH_UV_TILES = 42
/** horizontal scale factor. Adjust this and size to get desired vertex density. */
const PATCH_SCALE = 4 * MAP_XY_FACTOR
/** dimensions of reflection texture */
const SEA_REFLECTION_SIZE = 256
/** scales the du/dv offsets stored in bump map (~ amount to perturb) */
const SEA_BUMP_SCALE = fround(0.06)
const BUMP_SIZE = 50
const REFLECTION_FACTOR = D3DXVECTOR4(0.1, 0.1, 0.1, 1)

const PATCH_WIDTH = PATCH_SIZE - 1
const PATCH_UV_SCALE = PATCH_UV_TILES / PATCH_WIDTH
const PATCH_WORLD_SIZE = PATCH_WIDTH * PATCH_SCALE

// 3D Grid Mesh Water defines.
const WATER_MESH_X_VERTICES = 128
const WATER_MESH_Y_VERTICES = 128
/** same as terrain */
const WATER_MESH_SPACING = MAP_XY_FACTOR
const WATER_MESH_FVF = DX8_FVF_XYZDUV2
const WATER_MESH_VERTEX_SIZE = 32
/** SEA_PATCH_VERTEX: x, y, z, c, tu, tv */
const SEA_PATCH_VERTEX_SIZE = 24

const NOISE_REPEAT_FACTOR = 1 / 16
const FEATHER_THICKNESS = 4

export const WaterRenderObjClass_WaterType = {
  WATER_TYPE_0_TRANSLUCENT: 0, // translucent water, no reflection
  WATER_TYPE_1_FB_REFLECTION: 1, // legacy frame buffer reflection (non translucent)
  WATER_TYPE_2_PVSHADER: 2, // pixel/vertex shader, texture reflection
  WATER_TYPE_3_GRIDMESH: 3, // 3D Mesh based water
  WATER_TYPE_MAX: 4, // end of enumeration
} as const
export type WaterRenderObjClass_WaterType = (typeof WaterRenderObjClass_WaterType)[keyof typeof WaterRenderObjClass_WaterType]
const { WATER_TYPE_0_TRANSLUCENT, WATER_TYPE_1_FB_REFLECTION, WATER_TYPE_2_PVSHADER, WATER_TYPE_3_GRIDMESH } = WaterRenderObjClass_WaterType

// WaterMeshStatus
const AT_REST = 0x00
const IN_MOTION = 0x01

const RIVER_WATER_PIXEL_SHADER = `ps.1.1
  tex t0
  tex t1
  tex t2
  tex t3
  mul r0,v0,t0 ; blend vertex color into t0.
  mul r1, t1, t2 ; mul
  add r0.rgb, r0, t3
  +mul r0.a, r0, t3
  add r0.rgb, r0, r1
`
const TRAPEZOID_WATER_PIXEL_SHADER = `ps.1.1
  tex t0 ;get water texture
  tex t1 ;get white highlights on black background
  tex t2 ;get white highlights with more tiling
  tex t3	; get black shroud
  mul r0,v0,t0 ; blend vertex color and alpha into base texture.
  mad r0.rgb, t1, t2, r0	; blend sparkles and noise
  mul r0.rgb, r0, t3 ; blend in black shroud
`

/** The points of a grid that moves up and down, one array for each field of the C++'s struct. */
export class WaterRenderObjClass_WaterMeshData {
  /** height of the 3D mesh at this point */
  readonly height: Float32Array
  /** velocity in Z that this point is moving up and down */
  readonly velocity: Float32Array
  /** status for this grid point */
  readonly status: Uint8Array
  /** the hight we prefer to be */
  readonly preferredHeight: Uint8Array
  constructor(size: number) {
    this.height = new Float32Array(size)
    this.velocity = new Float32Array(size)
    this.status = new Uint8Array(size)
    this.preferredHeight = new Uint8Array(size)
  }
}

export class WaterRenderObjClass_Setting {
  skyTexture: TextureClass | null = null
  waterTexture: TextureClass | null = null
  waterRepeatCount: number = 0
  /** texel density of sky plane (higher value repeats texture more). */
  skyTexelsPerUnit: number = 0
  vertex00Diffuse: number = 0
  vertex10Diffuse: number = 0
  vertex11Diffuse: number = 0
  vertex01Diffuse: number = 0
  waterDiffuse: number = 0
  transparentWaterDiffuse: number = 0
  uScrollPerMs: number = 0
  vScrollPerMs: number = 0
}

const getWaterTransparency = (): WaterTransparencySetting => G.TheWaterTransparency!.getFinalOverride() as WaterTransparencySetting

const vertices = new D3DPOINTER()
const identity = new Matrix3D(true)
const oldValue = ref(0)
// of setupNoise and drawSea
const curView = new Matrix4x4()
const curProjection = new Matrix4x4()
const inv = D3DXMATRIX()
const scale = D3DXMATRIX()
const destMatrix = new Matrix4x4()
const points = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const
const uVec1 = new Vector3()
const uVec2 = new Vector3()
const vVec1 = new Vector3()
const vVec2 = new Vector3()

/** The camera as the mirror of the water at this height sees it. */
function reflectTransform(transform: Matrix3D, level: number): Matrix3D {
  // The normal of the water is (0,0,1), so only the last row changes.
  const reflected = transform.clone()
  const { Row } = reflected
  Row[8] = -Row[8]!
  Row[9] = -Row[9]!
  Row[10] = -Row[10]!
  Row[11] = 2 * level - Row[11]!
  return reflected
}

function clampSkybox(skyBox: RenderObjClass | null): void {
  // Enable clamping on all textures used by the skybox (to reduce corner seams).
  if (!skyBox || skyBox.Class_ID() !== RenderObjClass_CLASSID_MESH) return
  const material = (skyBox as MeshClass).Get_Material_Info()
  if (!material) return
  for (let i = 0; i < material.Texture_Count(); i++) {
    const filter = material.Peek_Texture(i)?.Get_Filter()
    filter?.Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    filter?.Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
  }
}

/**
 * Custom render object that draws mirrors, water, and skies. It is all water of a map: flat areas and rivers, and a grid of points that move up and down. Since skies are only visible in
 * reflections, this code will also render clouds and sky bodies. Without a screen there is none: G.TheWaterRenderObj is null.
 */
export class WaterRenderObjClass extends RenderObjClass implements Snapshot {
  /** indices defining quad */
  m_indexBuffer: DX8IndexBufferClass | null = null
  /** scene to be reflected */
  m_parentScene: SceneClass | null = null
  /** used for faked clipping using alpha */
  m_alphaClippingTexture: TextureClass | null = null
  // extent of water surface (offset from local center)
  m_dx: number = 0
  m_dy: number = 0
  /** level of water (hack for water) */
  m_level: number = 0
  // current texture offset on u and v axis
  m_uOffset: number = 0
  m_vOffset: number = 0
  /** time of last cloud update */
  m_LastUpdateTime: number = 0
  /** flag if clouds are on/off */
  m_useCloudLayer: boolean = true
  /** type of water being used */
  m_waterType: WaterRenderObjClass_WaterType = WATER_TYPE_0_TRANSLUCENT
  /** sort order after main scene is rendered */
  m_sortLevel: number = 0

  // Data used in GeForce3 bump-mapped water and in the grid (uses direct D3D resources for better
  // performance and compatibility (most of these featues are not supported by W3D).
  m_pDev: IDirect3DDevice8 | null = null
  m_vertexBufferD3D: IDirect3DVertexBuffer8 | null = null
  m_indexBufferD3D: IDirect3DIndexBuffer8 | null = null
  /** handle to D3D pixel shader */
  m_dwWavePixelShader: Ref<number> = ref(0)
  /** handle to D3D vertex shader */
  m_dwWaveVertexShader: Ref<number> = ref(0)
  /** number of vertices in D3D vertex buffer */
  m_numVertices: number = 0
  /** number of indices in D3D index buffer */
  m_numIndices: number = 0
  /** animation frames */
  m_pBumpTexture: (IDirect3DTexture8 | null)[] = Array.from({ length: NUM_BUMP_FRAMES }, () => null)
  /** current animation frame */
  m_iBumpFrame: number = 0
  /** scales bump map uv perturbation */
  m_fBumpScale: number = 0
  /** render target for reflection */
  m_pReflectionTexture: TextureClass | null = null
  /** box around level */
  m_skyBox: RenderObjClass | null = null
  /** object responsible for rendering water wakes */
  m_waterTrackSystem: WaterTracksRenderSystem | null = null

  /** heightmap data for 3D Mesh based water. */
  m_meshData: WaterRenderObjClass_WaterMeshData | null = null
  /** size of m_meshData */
  m_meshDataSize: number = 0
  /** TRUE once we've messed with velocities and are in motion */
  m_meshInMotion: boolean = false
  /** allows/prevents water grid rendering. */
  m_doWaterGrid: boolean = false

  /** vector along water grid's x-axis (scaled to world-space) */
  m_gridDirectionX: Vector2 = new Vector2(1, 0)
  /** vector along water grid's y-axis (scaled to world-space) */
  m_gridDirectionY: Vector2 = new Vector2(1, 0)
  m_gridOrigin: Vector2 = new Vector2(0, 0)
  /** minimum height value allowed for water mesh */
  m_minGridHeight: number = 0
  /** maximum height value allowed for water mesh */
  m_maxGridHeight: number = 0
  /** maximum range of changeGridHeight() method */
  m_gridChangeMaxRange: number = 0
  m_gridChangeAtt0: number = 0
  m_gridChangeAtt1: number = 0
  m_gridChangeAtt2: number = 0
  /** world-space width/height of each cell. */
  m_gridCellSize: number = WATER_MESH_SPACING
  /** number of cells along width */
  m_gridCellsX: number = WATER_MESH_X_VERTICES
  /** number of cells along height */
  m_gridCellsY: number = WATER_MESH_Y_VERTICES

  m_riverVOrigin: number = 0
  m_riverTexture: TextureClass | null = null
  /** a texture containing only white used for NULL pixel shader stages. */
  m_whiteTexture: TextureClass | null = null
  m_waterNoiseTexture: TextureClass | null = null
  m_riverWaterPixelShader: Ref<number> = ref(0)
  m_trapezoidWaterPixelShader: Ref<number> = ref(0)
  m_waterSparklesTexture: TextureClass | null = null
  m_drawingRiver: boolean = false
  m_disableRiver: boolean = false
  m_riverAlphaEdge: TextureClass | null = null

  /** time of day setting for reflected cloud layer */
  m_tod: TimeOfDay = TimeOfDay.TIME_OF_DAY_AFTERNOON
  /** settings for each time of day */
  m_settings: WaterRenderObjClass_Setting[] = Array.from({ length: TimeOfDay.TIME_OF_DAY_COUNT }, () => new WaterRenderObjClass_Setting())
  /** A static of update() in the C++. */
  static lastLogicFrame = 0

  /** Releases w3d assets. */
  override destroy(): void {
    this.m_alphaClippingTexture?.Release_Ref()
    this.m_skyBox?.destroy()

    this.m_riverTexture?.Release_Ref()
    this.m_whiteTexture?.Release_Ref()
    this.m_waterNoiseTexture?.Release_Ref()
    this.m_riverAlphaEdge?.Release_Ref()
    this.m_waterSparklesTexture?.Release_Ref()
    this.m_skyBox = null
    this.m_alphaClippingTexture = this.m_riverTexture = this.m_whiteTexture = this.m_waterNoiseTexture = this.m_riverAlphaEdge = this.m_waterSparklesTexture = null

    for (const setting of this.m_settings) {
      setting.skyTexture?.Release_Ref()
      setting.waterTexture?.Release_Ref()
      setting.skyTexture = setting.waterTexture = null
    }

    this.m_meshData = null
    this.m_meshDataSize = 0

    // Release strings allocated inside global water settings.
    for (const setting of WaterSettings) setting.m_skyTextureFile = setting.m_waterTextureFile = ''
    G.TheWaterTransparency?.destroy()
    G.TheWaterTransparency = null
    this.ReleaseResources()

    this.m_waterTrackSystem?.destroy()
    this.m_waterTrackSystem = null
    super.destroy()
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    // Since this object is more of a system (containing lots of water pieces),
    // let's disable culling by making bounds huge.  Let each piece do it's own cull.
    sphere.Init(new Vector3(0, 0, 0), new Vector3(50000, 50000, 0).Length())
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    // since mirror is a plane, it has no thickness. Set to m_dy/1000.
    box.Init(new Vector3(0, 0, 0), new Vector3(50000, 50000, fround(fround(0.001) * this.m_dy)))
  }

  /** Not used, but required virtual method. */
  override Clone(): RenderObjClass { throw new Error('WaterRenderObjClass::Clone') }

  override Get_Sort_Level(): number { return this.m_sortLevel }
  override Set_Sort_Level(level: number): void { this.m_sortLevel = level }

  /** enables/disables the cloud layer */
  toggleCloudLayer(state: boolean): void { this.m_useCloudLayer = state }

  /** Create and fill a D3D vertex buffer with water surface vertices */
  generateVertexBuffer(sizeX: number, sizeY: number, vertexSize: number, doStatic: boolean): HRESULT {
    this.m_numVertices = sizeX * sizeY

    if (this.m_vertexBufferD3D === null) {
      const buffer: Ref<IDirect3DVertexBuffer8 | null> = ref(null)
      // DX8 Docs confusing on this. Say no FVF for vertex shaders.
      const hr = doStatic
        ? this.m_pDev!.CreateVertexBuffer(this.m_numVertices * vertexSize, D3DUSAGE_WRITEONLY, 0, D3DPOOL_MANAGED, buffer)
        : this.m_pDev!.CreateVertexBuffer(this.m_numVertices * vertexSize, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC, WATER_MESH_FVF, D3DPOOL_DEFAULT, buffer)
      if (FAILED(hr)) return hr
      this.m_vertexBufferD3D = buffer.value
    }

    if (!doStatic) return D3D_OK // only create the buffer, other code will fill it.

    // load results into buffer
    const hr = this.m_vertexBufferD3D!.Lock(0, this.m_numVertices * SEA_PATCH_VERTEX_SIZE, vertices, 0)
    if (FAILED(hr)) return hr

    const { f32, u32 } = vertices
    const diffuse = this.m_settings[this.m_tod]!.transparentWaterDiffuse // vertex alpha/color
    let o = vertices.offset >> 2
    for (let z = 0; z < sizeY; z++) {
      for (let x = 0; x < sizeX; x++, o += 6) {
        f32[o] = x
        f32[o + 1] = this.m_level
        f32[o + 2] = z
        u32[o + 3] = diffuse
        f32[o + 4] = x * PATCH_UV_SCALE
        f32[o + 5] = z * PATCH_UV_SCALE
      }
    }
    return this.m_vertexBufferD3D!.Unlock()
  }

  /** Create and fill a D3D index buffer with water surface strip indices */
  generateIndexBuffer(sizeX: number, sizeY: number): HRESULT {
    // Will need SizeY-1 strips, each of length SizeX*2 (2 indices per strip segment).
    // Will also need 2 extra indices to connect each strip to next one (except last strip)
    // Total index buffer size = (SizeY-1)*(SizeX*2+2) - 2 (drop the extra 2 indices from last strip)
    this.m_numIndices = (sizeY - 1) * (sizeX * 2 + 2) - 2

    // Create index buffer
    const buffer: Ref<IDirect3DIndexBuffer8 | null> = ref(null)
    let hr = this.m_pDev!.CreateIndexBuffer((this.m_numIndices + 2) * 2, D3DUSAGE_WRITEONLY, D3DFMT_INDEX16, D3DPOOL_MANAGED, buffer)
    if (FAILED(hr)) return hr
    this.m_indexBufferD3D = buffer.value!

    hr = this.m_indexBufferD3D.Lock(0, this.m_numIndices * 2, vertices, 0)
    if (FAILED(hr)) return hr
    fillStripIndices(vertices, sizeX, this.m_numIndices)
    return this.m_indexBufferD3D.Unlock()
  }

  private releaseD3DBuffers(): void {
    this.m_vertexBufferD3D?.Release()
    this.m_vertexBufferD3D = null
    this.m_indexBufferD3D?.Release()
    this.m_indexBufferD3D = null
  }

  /** Releases all w3d assets, to prepare for Reset device call. */
  ReleaseResources(): void {
    this.m_indexBuffer?.Release_Ref()
    this.m_indexBuffer = null

    this.m_pReflectionTexture?.Release_Ref()
    this.m_pReflectionTexture = null
    this.releaseD3DBuffers()

    this.m_waterTrackSystem?.ReleaseResources()

    for (const shader of [this.m_dwWavePixelShader, this.m_trapezoidWaterPixelShader, this.m_riverWaterPixelShader]) {
      if (shader.value) this.m_pDev!.DeletePixelShader(shader.value)
      shader.value = 0
    }
    if (this.m_dwWaveVertexShader.value) this.m_pDev!.DeleteVertexShader(this.m_dwWaveVertexShader.value)
    this.m_dwWaveVertexShader.value = 0
  }

  /** (Re)allocates all W3D assets after a reset.. */
  ReAcquireResources(): void {
    this.m_indexBuffer = new DX8IndexBufferClass(6)
    // Fill up the IB
    // quad of 2 triangles:
    //	3-----2
    //  |    /|
    //  |  /  |
    //	|/    |
    //  0-----1
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
    const ib = lockIdxBuffer.Get_Index_Array()!
    ib.u16.set([3, 0, 2, 2, 0, 1], ib.offset >> 1)
    lockIdxBuffer.destroy()

    this.m_pDev = DX8Wrapper._Get_D3D_Device8()!

    // We're using the same grid for either 3D Water Mesh or Pixel/Vertex shader.  Just
    // allocate the right size depending on usage
    if (this.m_meshData) {
      if (!this.createGrid()) return
    } else if (this.m_waterType === WATER_TYPE_2_PVSHADER) {
      // pixel/vertex shader based water assets.
      if (FAILED(this.generateIndexBuffer(PATCH_SIZE, PATCH_SIZE))) return
      if (FAILED(this.generateVertexBuffer(PATCH_SIZE, PATCH_SIZE, SEA_PATCH_VERTEX_SIZE, true))) return

      // shader decleration
      const Declaration = [
        D3DVSD_STREAM(0),
        D3DVSD_REG(0, D3DVSDT_FLOAT3), // Position
        D3DVSD_REG(1, D3DVSDT_D3DCOLOR), // Diffuse
        D3DVSD_REG(2, D3DVSDT_FLOAT2), // Bump map texture
        D3DVSD_END(),
      ]

      if (FAILED(W3DShaderManager.LoadAndCreateD3DShader('shaders\\wave.pso', Declaration, 0, false, this.m_dwWavePixelShader))) return
      if (FAILED(W3DShaderManager.LoadAndCreateD3DShader('shaders\\wave.vso', Declaration, 0, true, this.m_dwWaveVertexShader))) return

      // Create reflection texture
      this.m_pReflectionTexture = DX8Wrapper.Create_Render_Target(SEA_REFLECTION_SIZE, SEA_REFLECTION_SIZE)
    }

    this.m_waterTrackSystem?.ReAcquireResources()

    if (W3DShaderManager.getChipset() >= ChipsetType.DC_GENERIC_PIXEL_SHADER_1_1) {
      this.assemblePixelShader(RIVER_WATER_PIXEL_SHADER, this.m_riverWaterPixelShader)
      this.assemblePixelShader(TRAPEZOID_WATER_PIXEL_SHADER, this.m_trapezoidWaterPixelShader)
    }

    // W3D Invalidate textures after losing the device and since we peek at the textures directly, it won't
    // know to reinit them for us.  Do it here manually:
    for (const texture of [this.m_riverTexture, this.m_waterNoiseTexture, this.m_riverAlphaEdge, this.m_waterSparklesTexture]) {
      if (texture && !texture.Is_Initialized()) texture.Init()
    }
    if (this.m_whiteTexture && !this.m_whiteTexture.Is_Initialized()) this.initWhiteTexture()
  }

  private assemblePixelShader(shader: string, handle: Ref<number>): void {
    const compiledShader: Ref<ID3DXBuffer | null> = ref(null)
    if (D3DXAssembleShader(shader, shader.length, 0, null, compiledShader, null) !== D3D_OK) return
    this.m_pDev!.CreatePixelShader(compiledShader.value!.GetBufferPointer(), handle)
    compiledShader.value!.Release()
  }

  private initWhiteTexture(): void {
    this.m_whiteTexture!.Init()
    this.whitenTexture()
  }
  private whitenTexture(): void {
    const surface = this.m_whiteTexture!.Get_Surface_Level()!
    surface.DrawPixel(0, 0, 0xffffffff)
    surface.Release_Ref()
  }

  /** load/setup any map dependent features */
  load(): void {
    this.m_waterTrackSystem?.loadTracks()
  }

  /**
   * Initializes water with dimensions and parent scene. During rendering, we will render a water surface of given dimensions and reflect the parent scene in its surface. For now, waters
   * are forced to be rectangles.
   */
  init(waterLevel: number, dx: number, dy: number, parentScene: SceneClass | null, type: number): number {
    this.m_iBumpFrame = 0
    this.m_fBumpScale = SEA_BUMP_SCALE

    this.m_dx = dx
    this.m_dy = dy
    this.m_level = waterLevel

    this.m_LastUpdateTime = Clock.timeGetTime()
    this.m_uOffset = 0
    this.m_vOffset = 0

    this.m_parentScene = parentScene
    this.m_waterType = type as WaterRenderObjClass_WaterType

    // assign the data from the WaterSettings[] global to the data for this
    // render object (we at present only have one water plane)
    for (let tod: TimeOfDay = TimeOfDay.TIME_OF_DAY_MORNING; tod <= TimeOfDay.TIME_OF_DAY_NIGHT; tod++) this.loadSetting(this.m_settings[tod]!, tod as TimeOfDay)

    this.Set_Sort_Level(2) // force water to be drawn after all other non translucent objects in scene.
    this.Set_Force_Visible(true) // water is always visible since it's a composite object made of multiple planes all over the map.

    this.ReAcquireResources()

    const TheGlobalData = G.TheWritableGlobalData!
    const assetManager = WW3DAssetManager.Get_Instance() as W3DAssetManager
    // Assets used for all types of water
    this.m_alphaClippingTexture = assetManager.Get_Texture(SKYBODY_TEXTURE)

    this.m_skyBox = assetManager.Create_Render_Obj_char_float_int_char_char('new_skybox', TheGlobalData.m_skyBoxScale, 0)
    clampSkybox(this.m_skyBox)

    this.m_riverTexture = assetManager.Get_Texture(getWaterTransparency().m_standingWaterTexture)

    // For some reason setting a NULL texture does not result in 0xffffffff for pixel shaders so using explicit "white" texture.
    this.m_whiteTexture = new TextureClass(1, 1, WW3DFormat.WW3D_FORMAT_A4R4G4B4, MIP_LEVELS_1)
    this.whitenTexture()

    this.m_waterNoiseTexture = assetManager.Get_Texture('Noise0000.tga')
    this.m_riverAlphaEdge = assetManager.Get_Texture('TWAlphaEdge.tga')
    this.m_waterSparklesTexture = assetManager.Get_Texture('WaterSurfaceBubbles.tga')
    this.m_waterTrackSystem = new WaterTracksRenderSystem()
    this.m_waterTrackSystem.init()

    return 0
  }

  /** used to update any map specific map overrides for water appearance. */
  updateMapOverrides(): void {
    const { m_standingWaterTexture } = getWaterTransparency()
    if (this.m_riverTexture && stricmp(m_standingWaterTexture, this.m_riverTexture.Get_Texture_Name()) !== 0) {
      this.m_riverTexture.Release_Ref()
      this.m_riverTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(m_standingWaterTexture)
    }
  }

  reset(): void {
    // for vertex animated water mesh reset the values
    if (this.m_meshData) {
      this.m_meshData.velocity.fill(0)
      this.m_meshData.height.fill(0)
      this.m_meshData.preferredHeight.fill(0)
      this.m_meshData.status.fill(AT_REST)
      // mesh data is no longer in motion
      this.m_meshInMotion = false
    }

    this.m_waterTrackSystem?.reset()
  }

  /** used to active custom water for special maps. (i.e DAM). */
  enableWaterGrid(state: boolean): void {
    this.m_doWaterGrid = state

    this.m_drawingRiver = false
    this.m_disableRiver = false

    if (state && this.m_meshData === null) {
      // water type has changed, must allocate necessary assets for new water.
      // contains the current deformed water surface z(height) values.  With 1 vertex invisible border
      // around surface to speed up normal calculations.
      this.m_meshDataSize = (this.m_gridCellsX + 1 + 2) * (this.m_gridCellsY + 1 + 2)
      this.m_meshData = new WaterRenderObjClass_WaterMeshData(this.m_meshDataSize)
      this.reset()

      // Release existing grid data
      this.releaseD3DBuffers()
      this.createGrid()
    }
  }
  /** Create new grid data */
  private createGrid(): boolean {
    return !FAILED(this.generateIndexBuffer(this.m_gridCellsX + 1, this.m_gridCellsY + 1))
      && !FAILED(this.generateVertexBuffer(this.m_gridCellsX + 1, this.m_gridCellsY + 1, WATER_MESH_VERTEX_SIZE, false))
  }

  /** Update phase for water if we need it.  This called once per client frame reguardless of how fast the logic framerate is running */
  update(): void {
    const currLogicFrame = G.TheGameLogic ? G.TheGameLogic.getFrame() : 0

    this.m_riverVOrigin = fround(this.m_riverVOrigin + fround(0.002))
    this.m_iBumpFrame++
    if (this.m_iBumpFrame >= NUM_BUMP_FRAMES) this.m_iBumpFrame = 0

    // we only process some things if the logic frame has changed
    if (WaterRenderObjClass.lastLogicFrame === currLogicFrame) return

    // for vertex animated water we need to update the vector field
    if (this.m_doWaterGrid && this.m_meshInMotion) {
      const PREFERRED_HEIGHT_FUDGE = 1 // this is close enough to at rest
      const AT_REST_VELOCITY_FUDGE = 1 // when we're close enought to at rest height and velocity we will stop
      const WATER_DAMPENING = fround(0.93) // use with up force of 15.0
      const force = fround(G.TheWritableGlobalData!.m_gravity * 3)
      const { height, velocity, status, preferredHeight } = this.m_meshData!

      // we will mark the mesh as clean now ... if any of the fields are still in motion
      // they will continue to mark the mesh as dirty so processing continues next frame
      this.m_meshInMotion = false

      // go through each mesh point and adjust the height according to the velocity
      for (let i = 0; i < this.m_meshDataSize; i++) {
        // only pay attention to mesh points that are in motion
        if (!(status[i]! & IN_MOTION)) continue

        // DAMPENING to slow the changes down
        velocity[i]! *= WATER_DAMPENING

        // if the height here is below our preferred height, we want to add upward force to counteract it
        if (height[i]! < preferredHeight[i]!) velocity[i]! -= force
        else velocity[i]! += force

        // adjust the height at this grid location according to the current velocity
        height[i]! += velocity[i]!

        // if we are close enough to our preferred height and our velocity is small enough
        // this will be our resting location
        if (Math.abs(fround(height[i]! - preferredHeight[i]!)) < PREFERRED_HEIGHT_FUDGE && Math.abs(velocity[i]!) < AT_REST_VELOCITY_FUDGE) {
          status[i]! &= ~IN_MOTION
          height[i] = preferredHeight[i]!
          velocity[i] = 0
        } else {
          // there is still motion in the mesh, we need to process next frame
          this.m_meshInMotion = true
        }
      }
    }

    // mark the last logic frame we processed on
    WaterRenderObjClass.lastLogicFrame = currLogicFrame
  }

  replaceSkyboxTexture(oldTexName: string, newTextName: string): void {
    if (this.m_skyBox === null) return // a repair of the reference
    ;(WW3DAssetManager.Get_Instance() as W3DAssetManager).replacePrototypeTexture(this.m_skyBox, oldTexName, newTextName)
    clampSkybox(this.m_skyBox)
  }

  /** Adjusts various water/sky rendering settings that depend on time of day. */
  setTimeOfDay(tod: TimeOfDay): void {
    this.m_tod = tod
    if (this.m_waterType === WATER_TYPE_2_PVSHADER) this.generateVertexBuffer(PATCH_SIZE, PATCH_SIZE, SEA_PATCH_VERTEX_SIZE, true) // update the water mesh with new lighting/alpha
  }

  /** Copies GDF settings dealing with a particular time of day into our own structures.  Also allocates any required W3D assets (textures). */
  loadSetting(setting: WaterRenderObjClass_Setting, timeOfDay: TimeOfDay): void {
    const from = WaterSettings[timeOfDay]!

    // textures
    const assetManager = WW3DAssetManager.Get_Instance()!
    setting.skyTexture = assetManager.Get_Texture(from.m_skyTextureFile)
    setting.waterTexture = assetManager.Get_Texture(from.m_waterTextureFile)

    // texelss per unit
    const surfaceDesc = new SurfaceClass_SurfaceDescription()
    setting.waterTexture!.Get_Level_Description(surfaceDesc, 0)
    setting.skyTexelsPerUnit = fround(from.m_skyTexelsPerUnit / surfaceDesc.Width)

    // water repeat
    setting.waterRepeatCount = from.m_waterRepeatCount

    // U and V scroll per ms
    setting.uScrollPerMs = from.m_uScrollPerMs
    setting.vScrollPerMs = from.m_vScrollPerMs

    // vertex colors: bottom left, top left, bottom right, top right
    setting.vertex00Diffuse = (from.m_vertex00Diffuse.red << 16) | (from.m_vertex00Diffuse.green << 8) | from.m_vertex00Diffuse.blue
    setting.vertex01Diffuse = (from.m_vertex01Diffuse.red << 16) | (from.m_vertex01Diffuse.green << 8) | from.m_vertex01Diffuse.blue
    setting.vertex10Diffuse = (from.m_vertex10Diffuse.red << 16) | (from.m_vertex10Diffuse.green << 8) | from.m_vertex10Diffuse.blue
    setting.vertex11Diffuse = (from.m_vertex11Diffuse.red << 16) | (from.m_vertex11Diffuse.green << 8) | from.m_vertex11Diffuse.blue

    // diffuse water color
    const water = from.m_waterDiffuseColor
    setting.waterDiffuse = ((water.alpha << 24) | (water.red << 16) | (water.green << 8) | water.blue) >>> 0

    // transparent water color
    const transparent = from.m_transparentWaterDiffuse
    setting.transparentWaterDiffuse = ((transparent.alpha << 24) | (transparent.red << 16) | (transparent.green << 8) | transparent.blue) >>> 0
  }

  /**
   * Our water may use effects that require run-time rendered textures.  These textures need to be updated before we start rendering to the main screen render target because D3D doesn't
   * multiple render targets.
   */
  updateRenderTargetTextures(cam: CameraClass): void {
    // generate texture containing reflected scene
    if (this.m_waterType === WATER_TYPE_2_PVSHADER && this.getClippedWaterPlane(cam, null) && G.TheTerrainRenderObject && G.TheTerrainRenderObject.getMap()) this.renderMirror(cam)
  }

  /** Renders the reflected scene into an offscreen texture. */
  renderMirror(cam: CameraClass): void {
    if (!this.m_pReflectionTexture) return // a repair of the reference
    const OldCameraMatrix = cam.Get_Transform().clone()
    const reflectedTransform = reflectTransform(OldCameraMatrix, this.m_level)

    DX8Wrapper.Set_Render_Target_With_Z(this.m_pReflectionTexture)

    // Clear the backbuffer
    WW3D.Begin_Render(false, true, new Vector3(0, 0, 0)) // clearing only z-buffer since background always filled with clouds

    cam.Set_Transform(reflectedTransform)

    // Force reflected image to be drawn into full texture size - not a viewport inside texture.
    const vOldMin = new Vector2()
    const vOldMax = new Vector2()
    cam.Get_Viewport(vOldMin, vOldMax)
    cam.Set_Viewport(new Vector2(0, 0), new Vector2(1, 1))

    cam.Apply() // force an update of all the camera dependent parameters like frustum clip planes

    // flip the winding order of polygons to draw the reflected back sides.
    ShaderClass.Invert_Backface_Culling(true)

    // Render the scene
    this.renderSky()
    if (this.m_tod === TimeOfDay.TIME_OF_DAY_NIGHT) this.renderSkyBody(reflectedTransform)

    WW3D.Render_SceneClass_CameraClass_bool_bool_Vector3(this.m_parentScene!, cam)

    cam.Set_Transform(OldCameraMatrix) // restore original non-reflected matrix
    cam.Set_Viewport(vOldMin, vOldMax)

    cam.Apply() // force an update of all the camera dependent parameters like frustum clip planes

    ShaderClass.Invert_Backface_Culling(false)

    WW3D.End_Render(false)

    // Change the rendertarget back to the main backbuffer
    DX8Wrapper.Set_Render_Target(null)
  }

  /**
   * Renders (draws) the water.
   *
   * Algorithm: Draw reflected scene. Draw reflected sky layer(s) and bodies. Clear Zbuffer. Fill Zbuffer by drawing water surface (allows proper sorting into regular scene). Draw
   * non-reflected scene (done in regular app render loop).
   *
   * This algorithm doesn't apply to translucent water, which is rendered into a texture and rendered at end of scene.
   */
  Render(rinfo: RenderInfoClass): void {
    if (G.TheTerrainRenderObject && !G.TheTerrainRenderObject.getMap()) return // no map has been loaded yet.

    const scene = rinfo.Camera.Get_User_Data() as RTS3DScene
    // water is not drawn in wireframe or custom scene passes
    if (scene.getCustomPassMode() === CustomScenePassModes.SCENE_PASS_ALPHA_MASK || scene.Get_Extra_Pass_Polygon_Mode() === SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_CLEAR_LINE) return

    if (ShaderClass.Is_Backface_Culling_Inverted()) return // the water object will not reflect in itself, so don't do anything if rendering a mirror.

    // this water type needs to rendered after the rest of scene, so buffer it up for later

    // If static sort lists are enabled and this mesh has a sort level, put it on the list instead
    // of rendering it.
    const sort_level = this.Get_Sort_Level()
    if (WW3D.Are_Static_Sort_Lists_Enabled() && sort_level !== SORT_LEVEL_NONE) {
      WW3D.Add_To_Static_Sort_List(this, sort_level)
      return
    }

    switch (this.m_waterType) {
      case WATER_TYPE_0_TRANSLUCENT:
      case WATER_TYPE_3_GRIDMESH:
        // Draw the water surface as a bunch of alpha blended tiles covering areas where water is visible
        this.renderWater()
        if (!this.m_drawingRiver || this.m_disableRiver) this.renderWaterMesh() // Draw water surface as 3D deforming mesh if it's enabled on this map.
        break

      case WATER_TYPE_2_PVSHADER:
        // Pixel/Vertex Shader based water which uses an off-screen rendered reflection texture
        this.drawSea(rinfo) // draw water surface
        break

      case WATER_TYPE_1_FB_REFLECTION:
        // Normal frame buffer reflection water type. Non translucent.  Legacy code: nothing is left of the reflection.
        ShaderClass.Invalidate() // reset shading system so it forces full state set.
        this.renderWater()
        break
    }

    if (G.TheWritableGlobalData!.m_drawSkyBox && this.m_skyBox) {
      // center skybox around camera
      const pos = rinfo.Camera.Get_Position()
      pos.Z = G.TheWritableGlobalData!.m_skyBoxPositionZ
      this.m_skyBox.Set_Position(pos)
      this.m_skyBox.Render(rinfo)
    }

    // Clean up after any pixel shaders.
    // Force render state apply so that the "NULL" texture gets applied to D3D, thus releasing shroud reference count.
    DX8Wrapper.Apply_Render_State_Changes()
    DX8Wrapper.Invalidate_Cached_Render_States()

    this.m_waterTrackSystem?.flush(rinfo)
  }

  /** Clips the water plane to the current camera frustum and returns a bounding box enclosing the clipped plane.  Returns false if water plane is not visible. */
  getClippedWaterPlane(cam: CameraClass, box: AABoxClass | null): boolean {
    const { Planes } = cam.Get_Frustum()

    let ClippedPoly0 = new ClipPolyClass()
    let ClippedPoly1 = new ClipPolyClass()

    ClippedPoly0.Reset()
    ClippedPoly0.Add_Vertex(new Vector3(0, 0, this.m_level))
    ClippedPoly0.Add_Vertex(new Vector3(0, this.m_dy, this.m_level))
    ClippedPoly0.Add_Vertex(new Vector3(this.m_dx, this.m_dy, this.m_level))
    ClippedPoly0.Add_Vertex(new Vector3(this.m_dx, 0, this.m_level))

    // clip against all 6 frustum planes
    for (let i = 0; i < 6; i++) {
      ClippedPoly0.Clip(Planes[i]!, ClippedPoly1)
      ;[ClippedPoly0, ClippedPoly1] = [ClippedPoly1, ClippedPoly0]
    }

    const final_vcount = ClippedPoly0.Count

    // make sure the polygon is visible
    if (final_vcount < 3) return false
    // find axis aligned bounding box around visible polygon
    if (box) box.Init_Vector3_int(ClippedPoly0.Verts, final_vcount)
    return true
  }

  /** Draws the water surface using a custom D3D vertex/pixel shader and a reflection texture.  Only tested to work on GeForce3. */
  drawSea(rinfo: RenderInfoClass): void {
    const seaBox = new AABoxClass()
    if (!this.m_pReflectionTexture || !this.getClippedWaterPlane(rinfo.Camera, seaBox)) return // the sea is not visible

    const m_pDev = this.m_pDev!
    // create a transform which will flip the y and z coordinates to fit our system
    const matWW3D = D3DXMATRIX()
    matWW3D[0] = matWW3D[9] = matWW3D[6] = matWW3D[15] = 1

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform) // position the water surface
    DX8Wrapper.Set_Texture(0, null) // we'll be setting our own textures, so reset W3D
    DX8Wrapper.Set_Texture(1, null) // we'll be setting our own textures, so reset W3D

    DX8Wrapper.Apply_Render_State_Changes() // force update of view and projection matrices

    DX8Wrapper._Get_DX8_Transform(D3DTS_VIEW, curView)
    DX8Wrapper._Get_DX8_Transform(D3DTS_PROJECTION, curProjection)

    // default setup from Kenny's demo
    m_pDev.SetTextureStageState(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
    m_pDev.SetTextureStageState(0, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
    m_pDev.SetTextureStageState(0, D3DTSS_COLOROP, D3DTOP_MODULATE)
    m_pDev.SetTextureStageState(0, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    m_pDev.SetTextureStageState(0, D3DTSS_TEXCOORDINDEX, 0)

    m_pDev.SetTextureStageState(1, D3DTSS_COLORARG1, D3DTA_TEXTURE)
    m_pDev.SetTextureStageState(1, D3DTSS_COLORARG2, D3DTA_CURRENT)
    m_pDev.SetTextureStageState(1, D3DTSS_COLOROP, D3DTOP_MODULATE)
    m_pDev.SetTextureStageState(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    m_pDev.SetTextureStageState(1, D3DTSS_TEXCOORDINDEX, 1)

    m_pDev.SetTextureStageState(2, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    m_pDev.SetTextureStageState(2, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | 2)

    m_pDev.SetTextureStageState(3, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    m_pDev.SetTextureStageState(3, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | 3)
    // end of default setup

    m_pDev.SetTextureStageState(0, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
    m_pDev.SetTextureStageState(0, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)
    m_pDev.SetRenderState(D3DRS_WRAP0, D3DWRAP_U | D3DWRAP_V)

    m_pDev.SetTextureStageState(1, D3DTSS_ADDRESSU, D3DTADDRESS_CLAMP)
    m_pDev.SetTextureStageState(1, D3DTSS_ADDRESSV, D3DTADDRESS_CLAMP)

    m_pDev.SetTexture(0, this.m_pBumpTexture[this.m_iBumpFrame]!)
    m_pDev.SetTextureStageState(0, D3DTSS_MIPFILTER, D3DTEXF_POINT)
    m_pDev.SetTextureStageState(0, D3DTSS_MINFILTER, D3DTEXF_LINEAR)
    m_pDev.SetTextureStageState(0, D3DTSS_MAGFILTER, D3DTEXF_LINEAR)
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVMAT00, FtoDW(this.m_fBumpScale))
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVMAT01, FtoDW(0))
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVMAT10, FtoDW(0))
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVMAT11, FtoDW(this.m_fBumpScale))
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVLSCALE, FtoDW(1))
    m_pDev.SetTextureStageState(1, D3DTSS_BUMPENVLOFFSET, FtoDW(0))

    m_pDev.SetTextureStageState(2, D3DTSS_COLOROP, D3DTOP_DISABLE)
    m_pDev.SetTextureStageState(2, D3DTSS_ALPHAOP, D3DTOP_DISABLE)

    m_pDev.SetRenderState(D3DRS_ZWRITEENABLE, 0)

    m_pDev.SetVertexShaderConstant(CV_TEXPROJ_0, Float32Array.of(0.5, -0.5, 0.5, 0.5, 0.5, 0.5, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1), 4)

    // Setup constants
    m_pDev.SetVertexShaderConstant(CV_ZERO, D3DXVECTOR4(0, 0, 0, 0), 1)
    m_pDev.SetVertexShaderConstant(CV_ONE, D3DXVECTOR4(1, 1, 1, 1), 1)

    m_pDev.SetVertexShader(this.m_dwWaveVertexShader.value)
    m_pDev.SetPixelShader(this.m_dwWavePixelShader.value)

    m_pDev.SetRenderState(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)
    m_pDev.SetRenderState(D3DRS_DESTBLEND, D3DBLEND_INVSRCALPHA)

    m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 1)
    m_pDev.SetTexture(1, this.m_pReflectionTexture.Peek_D3D_Texture())

    const patchMatrix = D3DXMATRIX()
    patchMatrix[0] = patchMatrix[10] = PATCH_SCALE
    patchMatrix[5] = patchMatrix[15] = 1

    const matTemp = new Matrix4x4()
    const matWorldViewProj = D3DXMATRIX()
    const drawPatches = (setMatrix: () => void): void => {
      m_pDev.SetStreamSource(0, this.m_vertexBufferD3D, SEA_PATCH_VERTEX_SIZE)
      m_pDev.SetIndices(this.m_indexBufferD3D, 0)
      const { Center, Extent } = seaBox
      for (let patchY = Math.trunc((Center.Y - Extent.Y) / PATCH_WORLD_SIZE); patchY * PATCH_WORLD_SIZE < Center.Y + Extent.Y; patchY++) {
        for (let patchX = Math.trunc((Center.X - Extent.X) / PATCH_WORLD_SIZE); patchX * PATCH_WORLD_SIZE < Center.X + Extent.X; patchX++) {
          patchMatrix[12] = patchX * PATCH_WORLD_SIZE
          patchMatrix[14] = patchY * PATCH_WORLD_SIZE
          // convert the default D3D coordinate system into ours
          D3DXMatrixMultiply(matTemp.Row, patchMatrix, matWW3D)
          setMatrix()
          m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLESTRIP, 0, this.m_numVertices, 0, this.m_numIndices)
        }
      }
    }

    drawPatches(() => {
      D3DXMatrixMultiply(matWorldViewProj, matTemp.Row, curView.Row)
      D3DXMatrixMultiply(matWorldViewProj, matWorldViewProj, curProjection.Row)
      // matrices must be transposed before loading into vertex shader registers
      D3DXMatrixTranspose(matWorldViewProj, matWorldViewProj)
      m_pDev.SetVertexShaderConstant(CV_WORLDVIEWPROJ_0, matWorldViewProj, 4) // pass transform matrix into shader
    })

    m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 0)
    m_pDev.SetTexture(0, null) // release reference to bump texture
    m_pDev.SetTexture(1, null) // release reference to reflection texture
    m_pDev.SetTexture(2, null) // release reference to reflection texture

    m_pDev.SetTextureStageState(0, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    m_pDev.SetTextureStageState(0, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | 0)
    m_pDev.SetTextureStageState(1, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    m_pDev.SetTextureStageState(1, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | 1)
    m_pDev.SetRenderState(D3DRS_ZWRITEENABLE, 1)

    m_pDev.SetTextureStageState(1, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
    m_pDev.SetTextureStageState(1, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)

    m_pDev.SetRenderState(D3DRS_WRAP0, 0) // turn off texture wrapping

    for (let stage = 0; stage < 3; stage++) {
      m_pDev.SetTextureStageState(stage, D3DTSS_COLOROP, D3DTOP_DISABLE)
      m_pDev.SetTextureStageState(stage, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    }

    // Restore old transforms
    DX8Wrapper._Set_DX8_Transform(D3DTS_VIEW, curView)
    DX8Wrapper._Set_DX8_Transform(D3DTS_PROJECTION, curProjection)

    m_pDev.SetPixelShader(0) // turn off pixel shader
    m_pDev.SetVertexShader(DX8_FVF_XYZDUV1) // turn off custom vertex shader

    DX8Wrapper.Invalidate_Cached_Render_States()

    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) {
      // do second pass to apply the shroud on water plane
      W3DShaderManager.setTexture(0, shroud.getShroudTexture())
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 0)
      drawPatches(() => DX8Wrapper._Set_DX8_Transform(D3DTS_WORLD, matTemp))
      W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
    }
  }

  /** Renders (draws) the water surface. */
  renderWater(): void {
    const { m_featherWater } = G.TheWritableGlobalData!
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
      if (!pTrig.isWaterArea() || pTrig.getNumPoints() <= 2) continue
      if (pTrig.isRiver()) {
        this.drawRiverWater(pTrig)
        continue
      }
      for (let k = 1; k < pTrig.getNumPoints() - 1; k += 2) {
        const pt3 = pTrig.getPoint(0)!
        const pt2 = pTrig.getPoint(k)!
        const pt1 = pTrig.getPoint(k + 1)!
        const pt0 = k + 2 < pTrig.getNumPoints() ? pTrig.getPoint(k + 2)! : pt1
        points[0].Set(pt0.x, pt0.y, pt0.z)
        points[1].Set(pt1.x, pt1.y, pt1.z)
        points[2].Set(pt2.x, pt2.y, pt2.z)
        points[3].Set(pt3.x, pt3.y, pt3.z)

        if (m_featherWater) {
          for (let r = 0; r < m_featherWater; ++r) {
            this.drawTrapezoidWater(points)
            points[0].Z += FEATHER_THICKNESS / m_featherWater
          }
        } else this.drawTrapezoidWater(points)
      }
    }
  }

  /** Renders (draws) the sky plane.  Will apply current time-of-day settings including some simple UV scrolling animation. */
  renderSky(): void {
    const setting = this.m_settings[this.m_tod]!

    const timeNow = Clock.timeGetTime()
    const timeDiff = timeNow - this.m_LastUpdateTime
    this.m_LastUpdateTime = timeNow

    // clamp uv coordinate into 0,1 range
    this.m_uOffset = fround((this.m_uOffset + timeDiff * setting.uScrollPerMs * setting.skyTexelsPerUnit) % 1)
    this.m_vOffset = fround((this.m_vOffset + timeDiff * setting.vScrollPerMs * setting.skyTexelsPerUnit) % 1)

    const fu = this.m_uOffset + SKYPLANE_SIZE * 2 * setting.skyTexelsPerUnit
    const fv = this.m_vOffset + SKYPLANE_SIZE * 2 * setting.skyTexelsPerUnit

    this.setSkyState(ShaderClass._PresetOpaqueShader, setting.skyTexture)
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, identity)

    // draw an infinite sky plane
    this.drawQuad(SKYPLANE_SIZE, SKYPLANE_HEIGHT, 7, this.m_uOffset, this.m_vOffset, fu, fv, setting.vertex01Diffuse, setting.vertex11Diffuse, setting.vertex10Diffuse, setting.vertex00Diffuse)
  }

  /**
   * Renders (draws) the sky body.  Used for moon and sun.  We rotate the image so that it always faces the camera.  This removes perspective and helps hide that it's a flat image.
   */
  renderSkyBody(mat: Matrix3D): void {
    const pPos = new Vector3(SKYBODY_X, SKYBODY_Y, SKYBODY_HEIGHT)
    const pView = mat.Get_Translation().minus(pPos) // billboard to camera
    pView.Normalize()

    const WorldUp = new Vector3(0, 0, -1) // hacked so only works for reflections across xy plane

    const rotAxis = new Vector3() // axis of rotation.
    Vector3.Normalized_Cross_Product(WorldUp, pView, rotAxis)

    const tm = new Matrix3D(true)
    tm.Set_Vector3_float(rotAxis, WWMath.Acosf(Vector3.Dot_Product(WorldUp, pView)))
    tm.Adjust_Translation(pPos)

    this.setSkyState(ShaderClass._PresetAlphaShader, this.m_alphaClippingTexture)
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, tm)
    this.drawQuad(SKYBODY_SIZE, 0, 9, 0, 0, 1, 1, 0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff)
  }

  private setSkyState(shader: ShaderClass, texture: TextureClass | null): void {
    this.setPrelitMaterial()

    const m_shader2 = shader.clone()
    m_shader2.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE)
    m_shader2.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_ALWAYS) // no need to check against z-buffer, sky always rendered first.
    m_shader2.Set_Depth_Mask(ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE) // sky is always behind everything so no need to update z-buffer
    DX8Wrapper.Set_Shader(m_shader2)

    DX8Wrapper.Set_Texture(0, texture)
  }

  private setPrelitMaterial(): void {
    const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
    DX8Wrapper.Set_Material(vmat)
    vmat?.Release_Ref()
  }

  /** A square from -size to size. uv is the place of u1 or u2 in the vertex; the colours go from top left with the clock. */
  private drawQuad(size: number, z: number, uv: number, u0: number, v0: number, u1: number, v1: number, topLeft: number, topRight: number, bottomRight: number, bottomLeft: number): void {
    const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, 4)
    const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
    const verts = lock.Get_Formatted_Vertex_Array()
    if (verts) {
      const { f32, u32 } = verts
      const start = verts.offset >> 2
      f32.fill(0, start, start + 44)
      f32.set([-size, size, z], start)
      f32.set([size, size, z], start + 11)
      f32.set([size, -size, z], start + 22)
      f32.set([-size, -size, z], start + 33)
      u32[start + 6] = topLeft
      u32[start + 17] = topRight
      u32[start + 28] = bottomRight
      u32[start + 39] = bottomLeft
      f32.set([u0, v1], start + uv)
      f32.set([u1, v1], start + 11 + uv)
      f32.set([u1, v0], start + 22 + uv)
      f32.set([u0, v0], start + 33 + uv)
    }
    lock.destroy()

    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)

    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, 2, 0, 4) // draw a quad, 2 triangles, 4 verts
    vb_access.destroy()
  }

  /** Renders (draws) the water surface mesh geometry. */
  renderWaterMesh(): void {
    if (!this.m_doWaterGrid) return // the water grid is disabled.
    if (!this.m_meshData || !this.m_vertexBufferD3D) return // a repair of the reference

    const setting = this.m_settings[this.m_tod]!
    const mx = this.m_gridCellsX + 1
    const my = this.m_gridCellsY + 1
    const cellSize = this.m_gridCellSize

    // Old waterRepeatCount settings in INI were based on 128x128 water grid of cellsize=10
    // Scale values to correct size.
    const uvScale = ((setting.waterRepeatCount / 128) * cellSize * 0.2) / 10

    // A new buffer for each picture: according to Nvidia there's a D3D bug that happens if you don't start with a new dynamic VB each frame.
    if (this.m_vertexBufferD3D.Lock(0, mx * my * WATER_MESH_VERTEX_SIZE, vertices, D3DLOCK_DISCARD) !== D3D_OK) return

    // Reduce alpha for wave mesh
    const alpha = (setting.waterDiffuse >>> 24) - 0x20
    const diffuse = (setting.waterDiffuse & 0x00ffffff) | (alpha << 24)

    // I pulled some of these constants out of the loops for speed:
    const uvCosScale = 0.02 * WWMath.Cos(3 * this.m_riverVOrigin)
    const sinOffset = 25 * this.m_riverVOrigin
    const originScale = this.m_riverVOrigin / uvScale
    const bumpSizeDiv = cellSize / BUMP_SIZE

    const { f32, u32 } = vertices
    const { height } = this.m_meshData
    let o = vertices.offset >> 2
    // Data has a 1 vertex padding all around it so we don't need to special-case edges.  Improves performance
    for (let j = 0, pData = mx + 2 + 1; j < my; j++, pData += 2) {
      const y = j * cellSize
      const v1Offset = this.m_riverVOrigin + j * uvScale + uvCosScale * WWMath.Fast_Sin(sinOffset + (y * PI) / (8 * MAP_XY_FACTOR))
      const v2Offset = (j + originScale) * bumpSizeDiv + j * 0.3 * bumpSizeDiv

      for (let i = 0; i < mx; i++, o += 8, pData++) {
        f32[o] = i * cellSize
        f32[o + 1] = y
        f32[o + 2] = height[pData]!
        u32[o + 3] = diffuse
        f32[o + 4] = i * uvScale
        f32[o + 5] = v1Offset
        f32[o + 6] = i * bumpSizeDiv
        f32[o + 7] = v2Offset
      }
    }
    this.m_vertexBufferD3D.Unlock()

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform) // position the water surface
    this.setupFlatWaterShader()

    const m_pDev = this.m_pDev!
    m_pDev.SetIndices(this.m_indexBufferD3D, 0)
    m_pDev.SetStreamSource(0, this.m_vertexBufferD3D, WATER_MESH_VERTEX_SIZE)
    m_pDev.SetVertexShader(WATER_MESH_FVF)

    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud && !this.m_trapezoidWaterPixelShader.value) {
      // we have a shroud to apply and can't do it inside the pixel shader.
      // so do it in stage1
      W3DShaderManager.setTexture(0, shroud.getShroudTexture())
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 1)

      // modulate with shroud texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG1, D3DTA_TEXTURE) // stage 1 texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG2, D3DTA_CURRENT) // previous stage texture
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLOROP, D3DTOP_MODULATE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAOP, D3DTOP_MODULATE)

      // Shroud shader uses z-compare of EQUAL which wouldn't work on water because it doesn't
      // write to the zbuffer.  Change to LESSEQUAL.
      m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
      m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLESTRIP, 0, mx * my, 0, this.m_numIndices - 2)
      m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_EQUAL)
      W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
    } else m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLESTRIP, 0, mx * my, 0, this.m_numIndices - 2)

    if (this.m_trapezoidWaterPixelShader.value) m_pDev.SetPixelShader(0)

    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    ShaderClass.Invalidate()
  }

  /** set min/max height values alllowed in grid */
  setGridHeightClamps(minz: number, maxz: number): void {
    this.m_minGridHeight = minz
    this.m_maxGridHeight = maxz
  }

  /** Calls it for each point of the grid that lies no farther than m_gridChangeMaxRange from (gx, gy), in both directions. */
  private forGridRange(gx: number, gy: number, change: (point: number, x: number, y: number) => void): void {
    // find extents of influence, clamp extent to fall within box
    const range = this.m_gridChangeMaxRange
    const minX = Math.max(0, Math.floor(fround(gx - range)))
    const maxX = Math.min(this.m_gridCellsX, Math.ceil(fround(gx + range)))
    const minY = Math.max(0, Math.floor(fround(gy - range)))
    const maxY = Math.min(this.m_gridCellsY, Math.ceil(fround(gy + range)))
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) change((y + 1) * (this.m_gridCellsX + 1 + 2) + x + 1, x, y)
    }
  }

  /** add velocity value */
  addVelocity(worldX: number, worldY: number, zVelocity: number, preferredHeight: number): void {
    if (!this.m_doWaterGrid) return
    this.m_disableRiver = true

    // check if center falls within grid bounds
    if (!this.worldToGridSpace(worldX, worldY, gridX, gridY)) return

    const m_meshData = this.m_meshData!
    this.forGridRange(gridX.value, gridY.value, point => {
      // we now have a new preferred height
      m_meshData.preferredHeight[point] = preferredHeight
      m_meshData.velocity[point]! += zVelocity
      // this point is now "in motion"
      m_meshData.status[point]! |= IN_MOTION
    })

    // the mesh data is now dirty, we need to pass through the velocity field
    // during an update phase to update the positions
    this.m_meshInMotion = true
  }

  /** change height of grid at world point including neighbors within falloff. */
  changeGridHeight(wx: number, wy: number, delta: number): void {
    // check if center falls within grid bounds
    if (!this.m_meshData || !this.worldToGridSpace(wx, wy, gridX, gridY)) return

    const { height } = this.m_meshData
    const gx = gridX.value
    const gy = gridY.value
    this.forGridRange(gx, gy, (point, x, y) => {
      const dx = fround(gx - x)
      const dy = fround(gy - y)
      const distance = fround(Math.sqrt(fround(fround(dx * dx) + fround(dy * dy))))
      const falloff = fround(fround(this.m_gridChangeAtt0 + fround(this.m_gridChangeAtt1 * distance)) + fround(fround(distance * distance) * this.m_gridChangeAtt2))
      const newData = fround(height[point]! + fround(fround(1 / falloff) * delta))
      // Clamp to min/max values
      height[point] = Math.min(this.m_maxGridHeight, Math.max(this.m_minGridHeight, newData))
    })
  }

  /** adjust falloff parameters for grid change method. */
  setGridChangeAttenuationFactors(a: number, b: number, c: number, range: number): void {
    this.m_gridChangeAtt0 = a
    this.m_gridChangeAtt1 = b
    this.m_gridChangeAtt2 = c
    this.m_gridChangeMaxRange = fround(range / this.m_gridCellSize) // convert range to grid space
  }

  /** position/orientation of grid in space */
  setGridTransform(angle: number, x: number, y: number, z: number): void {
    this.m_gridOrigin.Set(x, y)

    const xform = new Matrix3D(true)
    xform.Rotate_Z(angle)

    const X = xform.Get_X_Vector()
    const Y = xform.Get_Y_Vector()
    this.m_gridDirectionX.Set(X.X, X.Y)
    this.m_gridDirectionY.Set(Y.X, Y.Y)

    xform.Set_Translation(new Vector3(x, y, z))
    this.Set_Transform(xform)
  }
  setGridTransform_Matrix3D(transform: Matrix3D | null): void {
    if (transform) this.Set_Transform(transform)
  }
  getGridTransform(transform: Matrix3D | null): void {
    if (transform) transform.set(this.Get_Transform())
  }

  /** grid resolution and spacing */
  setGridResolution(gridCellsX: number, gridCellsY: number, cellSize: number): void {
    this.m_gridCellSize = cellSize

    // resolution has changed (Electronic Arts' code compares m_gridCellsY with itself; repaired as in the reference)
    if (this.m_gridCellsX === gridCellsX && this.m_gridCellsY === gridCellsY) return
    this.m_gridCellsX = REAL_TO_INT(gridCellsX)
    this.m_gridCellsY = REAL_TO_INT(gridCellsY)

    if (this.m_meshData) {
      this.m_meshData = null // must set to NULL so that we properly re-allocate
      this.m_meshDataSize = 0

      const enable = this.m_doWaterGrid
      this.enableWaterGrid(true) // allocates buffers.
      this.m_doWaterGrid = enable
    }
  }
  getGridResolution(gridCellsX: Ref<number> | null, gridCellsY: Ref<number> | null, cellSize: Ref<number> | null): void {
    if (gridCellsX) gridCellsX.value = this.m_gridCellsX
    if (gridCellsY) gridCellsY.value = this.m_gridCellsY
    if (cellSize) cellSize.value = this.m_gridCellSize
  }

  getGridVertexHeight(x: number, y: number, value: Ref<number> | null): void {
    if (this.m_meshData) value!.value = fround(this.m_meshData.height[(y + 1) * (this.m_gridCellsX + 1 + 2) + x + 1]! + this.Get_Transform().Get_Z_Translation())
  }

  /** convert from world coordinates to grid's local coordinate system. False if the point is not on the grid. */
  worldToGridSpace(worldX: number, worldY: number, gridX: Ref<number>, gridY: Ref<number>): boolean {
    const { m_gridDirectionX, m_gridDirectionY } = this
    const ooGridCellSize = fround(1 / this.m_gridCellSize)
    const dx = fround(worldX - this.m_gridOrigin.X)
    const dy = fround(worldY - this.m_gridOrigin.Y)
    const x = (gridX.value = fround(ooGridCellSize * fround(fround(dx * m_gridDirectionX.X) + fround(dy * m_gridDirectionX.Y))))
    const y = (gridY.value = fround(ooGridCellSize * fround(fround(dx * m_gridDirectionY.X) + fround(dy * m_gridDirectionY.Y))))
    return !(x < 0 || x > this.m_gridCellsX - 1 || y < 0 || y > this.m_gridCellsY - 1)
  }

  /** The colour of flat water and rivers: that of the map, or the light of the ground. */
  private getDiffuse(): number {
    const { m_standingWaterColor } = getWaterTransparency()
    const { waterDiffuse } = this.m_settings[this.m_tod]!
    let shadeR = m_standingWaterColor.red
    let shadeG = m_standingWaterColor.green
    let shadeB = m_standingWaterColor.blue

    // If the water color is not overridden, use legacy lighting code.
    if (shadeR === 1 && shadeG === 1 && shadeB === 1) {
      const { m_terrainAmbient, m_terrainDiffuse, m_terrainLightPos, m_numGlobalLights } = G.TheWritableGlobalData!
      shadeR = m_terrainAmbient[0]!.red
      shadeG = m_terrainAmbient[0]!.green
      shadeB = m_terrainAmbient[0]!.blue

      // Add in diffuse lighting from each terrain light
      for (let lightIndex = 0; lightIndex < m_numGlobalLights; lightIndex++) {
        const light = -m_terrainLightPos[lightIndex]!.z
        if (light > 0) {
          shadeR = fround(shadeR + fround(light * m_terrainDiffuse[lightIndex]!.red))
          shadeG = fround(shadeG + fround(light * m_terrainDiffuse[lightIndex]!.green))
          shadeB = fround(shadeB + fround(light * m_terrainDiffuse[lightIndex]!.blue))
        }
      }

      // Water material colors, red and blue the wrong way round as in the C++
      shadeR = fround(fround(shadeR * fround((waterDiffuse & 0xff) / 255)) * 255)
      shadeG = fround(fround(shadeG * fround(((waterDiffuse >> 8) & 0xff) / 255)) * 255)
      shadeB = fround(fround(shadeB * fround(((waterDiffuse >> 16) & 0xff) / 255)) * 255)
    } else {
      shadeR = fround(shadeR * 255)
      shadeG = fround(shadeG * 255)
      shadeB = fround(shadeB * 255)

      // special case where we disable lighting
      if (shadeR === 0 && shadeG === 0 && shadeB === 0) shadeR = shadeG = shadeB = 255
    }

    // Keep diffuse from lighting calculations but substitute custom alpha: copy alpha/opacity from ini setting
    return REAL_TO_INT(shadeB) | (REAL_TO_INT(shadeG) << 8) | (REAL_TO_INT(shadeR) << 16) | (waterDiffuse & 0xff000000)
  }

  /** Draw a many sided river polygon. */
  drawRiverWater(pTrig: PolygonTrigger): void {
    DX8Wrapper.Invalidate_Cached_Render_States() // rivers don't draw without reset of all states.

    if (this.m_disableRiver) return
    this.m_drawingRiver = true

    const numPoints = pTrig.getNumPoints()
    const rectangleCount = (numPoints >> 1) - 1
    let innerNdx = pTrig.getRiverStart()
    let outerNdx = innerNdx + 1
    if (innerNdx >= numPoints - 1) return

    // allocate 2 triangles per side with 3 indices per triangle
    const ib_access = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, (rectangleCount + 1) * 2 * 3)
    const lockib = new DynamicIBAccessClass_WriteLockClass(ib_access)
    const curIb = lockib.Get_Index_Array()!
    for (let i = 0, o = curIb.offset >> 1; i < rectangleCount; i++, o += 6) {
      const { u16 } = curIb
      // triangle 1
      u16[o] = i * 2
      u16[o + 1] = i * 2 + 1
      u16[o + 2] = i * 2 + 3
      // triangle 2
      u16[o + 3] = i * 2
      u16[o + 4] = i * 2 + 3
      u16[o + 5] = i * 2 + 2
    }
    lockib.destroy()

    const diffuse = this.getDiffuse()

    let endLen = 0
    let totalLen = 0
    for (let i = 0; i < numPoints - 1; i++) {
      const innerPt = pTrig.getPoint(i)!
      const outerPt = pTrig.getPoint(i + 1)!
      const dx = innerPt.x - outerPt.x
      const dy = innerPt.y - outerPt.y
      const curLen = Math.sqrt(dx * dx + dy * dy)
      totalLen += curLen
      if (i === innerNdx) endLen = curLen
    }

    const lengthOfRiver = totalLen / 2 - endLen
    const repeatCount = lengthOfRiver / endLen
    const vScale = repeatCount / rectangleCount

    // allocate 2 vertices per side
    const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, (rectangleCount + 1) * 2)
    const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
    const vb = lock.Get_Formatted_Vertex_Array()!
    const constA = 3 * this.m_riverVOrigin
    for (let i = 0, o = vb.offset >> 2; i <= rectangleCount; i++) {
      const wobbleConst = -this.m_riverVOrigin + vScale * i + WWMath.Fast_Sin(2 * PI * (vScale * i) - constA) / 22
      o = writeVertex(vb, o, pTrig.getPoint(outerNdx)!, diffuse, 0.5, wobbleConst, 1, wobbleConst)
      o = writeVertex(vb, o, pTrig.getPoint(innerNdx)!, diffuse, 0, wobbleConst, 0, wobbleConst)
      outerNdx++
      innerNdx--
      if (innerNdx < 0) innerNdx = numPoints - 1
      if (outerNdx >= numPoints) outerNdx = 0
    }
    lock.destroy()

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, identity) // position the water surface
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib_access, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
    DX8Wrapper.Set_Texture(0, this.m_riverTexture) // set to blue

    this.setupJbaWaterShader()

    // In additive blending we need to use the alpha at the edges of river to darken
    // rgb instead.
    const { m_additiveBlend } = getWaterTransparency()
    if (m_additiveBlend) DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)

    const m_pDev = this.m_pDev!
    m_pDev.GetRenderState(D3DRS_CULLMODE, oldValue)
    const cull = oldValue.value
    m_pDev.SetRenderState(D3DRS_CULLMODE, D3DCULL_NONE)

    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, rectangleCount * 2, 0, (rectangleCount + 1) * 2)

    if (this.m_riverWaterPixelShader.value) m_pDev.SetPixelShader(0)

    // restore blend mode to what W3D expects.
    if (m_additiveBlend) DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_ONE)

    // do second pass to apply the shroud on water plane
    this.drawShroud(rectangleCount)
    m_pDev.SetRenderState(D3DRS_CULLMODE, cull)

    ib_access.destroy()
    vb_access.destroy()
  }

  /** The water that is set up now once more, under the shroud. */
  private drawShroud(rectangleCount: number): void {
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (!shroud) return
    const m_pDev = this.m_pDev!
    W3DShaderManager.setTexture(0, shroud.getShroudTexture())
    W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 0)
    m_pDev.SetRenderState(D3DRS_CULLMODE, D3DCULL_NONE)
    // Shroud shader uses z-compare of EQUAL which wouldn't work on water because it doesn't
    // write to the zbuffer.  Change to LESSEQUAL.
    m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, rectangleCount * 2, 0, (rectangleCount + 1) * 2)
    m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_EQUAL)
    W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
  }

  /** What both kinds of water begin with. */
  private setWaterState(): void {
    DX8Wrapper.Set_Shader(getWaterTransparency().m_additiveBlend ? ShaderClass._PresetAdditiveShader : ShaderClass._PresetAlphaShader)
    this.setPrelitMaterial()

    const filter = this.m_riverTexture!.Get_Filter()
    filter.Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_BEST)
    filter.Set_Min_Filter(TextureFilterClass_FILTER_TYPE_BEST)
    filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_BEST)

    DX8Wrapper.Apply_Render_State_Changes() // force update of view and projection matrices
  }

  /** Sparkles in stage 1, and in stage 2 noise that lies on the world and moves over it. */
  private setupNoise(): void {
    const m_pDev = this.m_pDev!
    const m_waterSparklesTexture = this.m_waterSparklesTexture!
    if (!m_waterSparklesTexture.Is_Initialized()) m_waterSparklesTexture.Init()
    m_pDev.SetTexture(1, m_waterSparklesTexture.Peek_D3D_Texture())

    const m_waterNoiseTexture = this.m_waterNoiseTexture!
    if (!m_waterNoiseTexture.Is_Initialized()) m_waterNoiseTexture.Init()
    m_pDev.SetTexture(2, m_waterNoiseTexture.Peek_D3D_Texture())

    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)

    DX8Wrapper.Set_DX8_Texture_Stage_State(2, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_CAMERASPACEPOSITION)
    // Two output coordinates are used.
    DX8Wrapper.Set_DX8_Texture_Stage_State(2, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_COUNT2)
    DX8Wrapper.Set_DX8_Texture_Stage_State(2, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(2, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)

    DX8Wrapper._Get_DX8_Transform(D3DTS_VIEW, curView)
    D3DXMatrixInverse(inv, null, curView.Row)
    D3DXMatrixScaling(scale, NOISE_REPEAT_FACTOR, NOISE_REPEAT_FACTOR, 1)
    D3DXMatrixMultiply(destMatrix.Row, inv, scale)
    D3DXMatrixTranslation(scale, this.m_riverVOrigin, this.m_riverVOrigin, 0)
    D3DXMatrixMultiply(destMatrix.Row, destMatrix.Row, scale)
    DX8Wrapper._Set_DX8_Transform(D3DTS_TEXTURE2, destMatrix)
  }

  private finishWaterShader(stages: number, pixelShader: number): void {
    const m_pDev = this.m_pDev!
    for (let stage = 0; stage < stages; stage++) {
      m_pDev.SetTextureStageState(stage, D3DTSS_MINFILTER, D3DTEXF_LINEAR)
      m_pDev.SetTextureStageState(stage, D3DTSS_MAGFILTER, D3DTEXF_LINEAR)
    }
    if (pixelShader) {
      m_pDev.SetPixelShaderConstant(0, REFLECTION_FACTOR, 1)
      m_pDev.SetPixelShader(pixelShader)
    }
  }

  setupJbaWaterShader(): void {
    this.setWaterState()

    const m_riverAlphaEdge = this.m_riverAlphaEdge!
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAOP, D3DTOP_ADD)
    if (!m_riverAlphaEdge.Is_Initialized()) m_riverAlphaEdge.Init()
    this.m_pDev!.SetTexture(3, m_riverAlphaEdge.Peek_D3D_Texture())
    DX8Wrapper.Set_DX8_Texture_Stage_State(3, D3DTSS_ADDRESSU, D3DTADDRESS_WRAP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(3, D3DTSS_ADDRESSV, D3DTADDRESS_WRAP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_TEXCOORDINDEX, 0)
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_TEXCOORDINDEX, 0)
    DX8Wrapper.Set_DX8_Texture_Stage_State(3, D3DTSS_TEXCOORDINDEX, 1)

    if (this.m_riverWaterPixelShader.value) this.setupNoise()
    this.finishWaterShader(4, this.m_riverWaterPixelShader.value)
  }

  setupFlatWaterShader(): void {
    DX8Wrapper.Set_Texture(0, this.m_riverTexture)
    this.setWaterState()

    // Setup shroud to render in same pass as water
    if (this.m_trapezoidWaterPixelShader.value) {
      const shroud = G.TheTerrainRenderObject!.getShroud()
      if (shroud) {
        W3DShaderManager.setTexture(0, shroud.getShroudTexture())
        // Use stage 3 to apply the shroud
        W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 3)
        // Shroud shader uses z-compare of EQUAL which wouldn't work on water because it doesn't
        // write to the zbuffer.  Change to LESSEQUAL.
        this.m_pDev!.SetRenderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
      } else {
        // Assume no shroud, so stage 3 will be "NULL" texture but using actual white because
        // pixel shader on GF4 generates random colors with SetTexture(3,NULL).
        const m_whiteTexture = this.m_whiteTexture!
        if (!m_whiteTexture.Is_Initialized()) this.initWhiteTexture()
        this.m_pDev!.SetTexture(3, m_whiteTexture.Peek_D3D_Texture())
      }
    }

    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAOP, D3DTOP_ADD)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_TEXCOORDINDEX, 0)
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_TEXCOORDINDEX, 0)

    if (this.m_trapezoidWaterPixelShader.value) this.setupNoise()
    this.finishWaterShader(3, this.m_trapezoidWaterPixelShader.value)
  }

  /** Draw a 4 sided flat water area. */
  drawTrapezoidWater(points: readonly Vector3[]): void {
    const { m_featherWater, m_showSoftWaterEdge } = G.TheWritableGlobalData!
    const transparency = getWaterTransparency()
    const origin = points[0]!
    uVec1.set(points[1]!)
    vVec1.set(points[3]!)
    uVec2.set(points[2]!).minusEquals(vVec1)
    vVec2.set(points[2]!).minusEquals(uVec1)
    uVec1.minusEquals(origin)
    vVec1.minusEquals(origin)
    let uCount = Math.min(50, Math.max(1, Math.trunc((uVec1.Length() + uVec2.Length()) / (8 * MAP_XY_FACTOR))))
    let vCount = Math.min(50, Math.max(1, Math.trunc((vVec1.Length() + vVec2.Length()) / (8 * MAP_XY_FACTOR))))

    const rectangleCount = uCount * vCount

    uCount++
    vCount++

    // allocate 2 triangles per side with 3 indices per triangle
    const ib_access = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, (rectangleCount + 1) * 2 * 3)
    const lockib = new DynamicIBAccessClass_WriteLockClass(ib_access)
    const curIb = lockib.Get_Index_Array()!
    const { u16 } = curIb
    for (let j = 0, o = curIb.offset >> 1; j < vCount - 1; j++) {
      for (let i = 0; i < uCount - 1; i++, o += 6) {
        // triangle 1
        u16[o] = j * uCount + i
        u16[o + 1] = (j + 1) * uCount + i + 1
        u16[o + 2] = (j + 1) * uCount + i
        // triangle 2
        u16[o + 3] = j * uCount + i
        u16[o + 4] = j * uCount + i + 1
        u16[o + 5] = (j + 1) * uCount + i + 1
      }
    }
    lockib.destroy()

    let diffuse = this.getDiffuse()

    const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, (rectangleCount + 1) * 2)
    const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
    const vb = lock.Get_Formatted_Vertex_Array()!

    const waterFactor = 150
    const waveU = 0.02 * WWMath.Cos(11 * this.m_riverVOrigin)
    const waveV = 0.02 * WWMath.Cos(5 * this.m_riverVOrigin)
    const phase = 25 * this.m_riverVOrigin
    const mapCoeff = PI / (4 * MAP_XY_FACTOR)
    // The first (high order) byte is the Alpha value for this patch. It needs to be set proportional to the number of feather layers
    if (m_featherWater) diffuse = (diffuse & 0x00ffffff) | ((FEATHER_ALPHA[m_featherWater] ?? 0) << 24)

    const cornerX = vVec2.X - vVec1.X
    const cornerY = vVec2.Y - vVec1.Y
    const cornerZ = vVec2.Z - vVec1.Z
    const vertex = vertexPosition
    for (let j = 0, o = vb.offset >> 2; j < vCount; j++) {
      const dv = j / (vCount - 1)
      for (let i = 0; i < uCount; i++) {
        const du = i / (uCount - 1)
        const X = (vertex.x = origin.X + uVec1.X * du + vVec1.X * dv + dv * du * cornerX)
        const Y = (vertex.y = origin.Y + uVec1.Y * du + vVec1.Y * dv + dv * du * cornerY)
        vertex.z = origin.Z + uVec1.Z * du + vVec1.Z * dv + dv * du * cornerZ
        let u = X / waterFactor
        let v = Y / waterFactor
        if (m_featherWater) {
          const wave = (WWMath.Sin(phase + X * mapCoeff) - 1) * 0.5
          vertex.z += wave
          u += waveU * wave
          v += waveV * wave
        } else {
          u += waveU * WWMath.Fast_Sin(phase + X * mapCoeff)
          v += waveV * WWMath.Fast_Sin(phase + Y * mapCoeff)
        }
        o = writeVertex(vb, o, vertex, diffuse, u, v, X / BUMP_SIZE, (Y + 0.3 * X) / BUMP_SIZE)
      }
    }
    lock.destroy()

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, identity) // position the water surface
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib_access, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)

    this.setupFlatWaterShader()

    // If video card supports it and it's enabled, feather the water edge using destination alpha
    if (DX8Wrapper.getBackBufferFormat() === WW3DFormat.WW3D_FORMAT_A8R8G8B8 && m_showSoftWaterEdge && transparency.m_transparentWaterDepth !== 0) {
      DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_DESTALPHA)
      if (!transparency.m_additiveBlend) DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_INVDESTALPHA)
    }

    const m_pDev = this.m_pDev!
    m_pDev.GetRenderState(D3DRS_CULLMODE, oldValue)
    const cull = oldValue.value
    m_pDev.SetRenderState(D3DRS_CULLMODE, D3DCULL_NONE)

    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, rectangleCount * 2, 0, (rectangleCount + 1) * 2)

    if (this.m_trapezoidWaterPixelShader.value) m_pDev.SetPixelShader(0)
    // Restore alpha blend to default values since we may have changed them to feather edges.
    DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, transparency.m_additiveBlend ? D3DBLEND_ONE : D3DBLEND_SRCALPHA)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, transparency.m_additiveBlend ? D3DBLEND_ONE : D3DBLEND_INVSRCALPHA)

    if (this.m_trapezoidWaterPixelShader.value) {
      if (G.TheTerrainRenderObject!.getShroud()) {
        // shroud was applied in stage3 of main pass so just need to restore state here.
        // resetShader leaves ZFUNC at LESSEQUAL. Electronic Arts' code sets EQUAL behind the back of DX8Wrapper after it, which the sky box and the grid would meet; repaired as in the reference.
        W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
        m_pDev.SetTexture(3, null) // free possible reference to shroud texture
      }
    } else this.drawShroud(rectangleCount) // do second pass to apply the shroud on water plane for cards that can't do it in main pass.
    m_pDev.SetRenderState(D3DRS_CULLMODE, cull)

    ib_access.destroy()
    vb_access.destroy()
  }

  // snapshot methods for save/load
  crc(_xfer: Xfer): void {}
  /** Version Info: 1: Initial version */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    // grid cells
    for (const cells of [this.m_gridCellsX, this.m_gridCellsY]) {
      const cellsRef = ref(cells)
      xfer.xferInt(cellsRef)
      if (cellsRef.value !== cells) throw new Error('SC_INVALID_DATA')
    }

    // xfer each of the mesh data points
    if (!this.m_meshData) return
    const real = ref(0)
    const byte = ref(0)
    const { height, velocity, status, preferredHeight } = this.m_meshData
    for (let i = 0; i < this.m_meshDataSize; ++i) {
      for (const values of [height, velocity]) {
        real.value = values[i]!
        xfer.xferReal(real)
        values[i] = real.value
      }
      for (const values of [status, preferredHeight]) {
        byte.value = values[i]!
        xfer.xferUnsignedByte(byte)
        values[i] = byte.value
      }
    }
  }
  loadPostProcess(): void {}
}

/** The indices of a grid as one strip of triangles, for a grid with sizeX vertices in a row. */
function fillStripIndices(ib: D3DPOINTER, sizeX: number, idxCount: number): void {
  const { u16 } = ib
  const o = ib.offset >> 1
  for (let i = 0, j = 0, k = 0; i < idxCount; j++) {
    for (; k < sizeX * (j + 1); k++, i += 2) {
      u16[o + i] = k + sizeX
      u16[o + i + 1] = k
    }
    // Generate 4 degenerate triangle to connect current strip to next strip/row of map
    // To do this, we just repeat the last index of first strip and first index of new strip.
    // Any triangles with repeated vertices will be skipped during rendering.
    // check if there is at least 1 more strip to go
    if (i < idxCount) {
      u16[o + i] = k - 1
      u16[o + i + 1] = k + sizeX
      i += 2
    }
  }
}

const gridX = ref(0)
const gridY = ref(0)
const vertexPosition = { x: 0, y: 0, z: 0 }
/** The alpha of one layer, by the number of layers */
const FEATHER_ALPHA: readonly number[] = [0, 255, 200, 140, 110, 80]

/** One VertexFormatXYZNDUV2, whose normal points up. Returns where the next one stands. */
function writeVertex({ f32, u32 }: D3DPOINTER, o: number, { x, y, z }: { x: number; y: number; z: number }, diffuse: number, u1: number, v1: number, u2: number, v2: number): number {
  f32[o] = x
  f32[o + 1] = y
  f32[o + 2] = z
  f32[o + 3] = 0
  f32[o + 4] = 0
  f32[o + 5] = 1
  u32[o + 6] = diffuse
  f32[o + 7] = u1
  f32[o + 8] = v1
  f32[o + 9] = u2
  f32[o + 10] = v2
  return o + 11
}

const iLoc = new ICoord3D()

/** Water height at a point. The C++ calls it through TheWaterRenderObj, also when that is NULL: it uses nothing of the object. */
export function WaterRenderObjClass_getWaterHeight(x: number, y: number): number {
  let waterHandle: WaterHandle | null = null
  let waterZ = 0

  iLoc.x = REAL_TO_INT_FLOOR(fround(x + 0.5))
  iLoc.y = REAL_TO_INT_FLOOR(fround(y + 0.5))
  iLoc.z = 0

  for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
    if (!pTrig.isWaterArea()) continue

    // See if point is in a water area
    if (pTrig.pointInTrigger(iLoc)) {
      if (fround(pTrig.getPoint(0)!.z) >= waterZ) {
        waterZ = fround(pTrig.getPoint(0)!.z)
        waterHandle = pTrig.getWaterHandle()
      }
    }
  }

  if (waterHandle) return fround(waterHandle.m_polygon!.getPoint(0)!.z)
  return INVALID_WATER_HEIGHT // point not underwater
}
