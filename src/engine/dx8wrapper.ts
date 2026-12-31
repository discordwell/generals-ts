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

// Translated to TypeScript and changed: dx8wrapper.cpp and dx8wrapper.h, reduced to what a page has: one graphics card, whose picture is as large as it is told. Left out, since the game does
// not use them: the settings of the render device in the registry, further windows (swap chains), the search for display modes, the names of states, the counters of calls, and what
// nobody asks for. DX8CALL(f(x)) is DX8Wrapper._Get_D3D_Device8().f(x): whether it worked was only looked at in a debug build.

import {
  D3D8, D3DADAPTER_DEFAULT, D3DBACKBUFFER_TYPE_MONO, D3DCAPS8, D3DCLEAR_STENCIL, D3DCLEAR_TARGET, D3DCLEAR_ZBUFFER, type D3DCOLOR,
  D3DCREATE_MIXED_VERTEXPROCESSING, D3DCREATE_SOFTWARE_VERTEXPROCESSING, D3DDEVCAPS_HWTRANSFORMANDLIGHT, D3DDEVTYPE_HAL, D3DDISPLAYMODE, D3DENUM_NO_WHQL_LEVEL, D3DERR_DEVICELOST,
  D3DERR_DEVICENOTRESET, D3DERR_OUTOFVIDEOMEMORY, D3DFMT_A1R5G5B5, D3DFMT_A4R4G4B4, D3DFMT_A8R8G8B8, D3DFMT_D15S1, D3DFMT_D16, D3DFMT_D24S8, D3DFMT_D24X4S4, D3DFMT_D24X8,
  D3DFMT_D32, D3DFMT_R5G6B5, D3DFMT_R8G8B8, D3DFMT_UNKNOWN, D3DFMT_X1R5G5B5, D3DFMT_X8R8G8B8, D3DFOG_LINEAR, D3DFOG_NONE, type D3DFORMAT, D3DFormat_To_WW3DFormat, D3DGAMMARAMP,
  D3DLIGHT8, D3DLIGHT_DIRECTIONAL, D3DLIGHT_POINT, D3DLIGHT_SPOT, type D3DMATERIAL8, D3DMCS_MATERIAL, D3DMULTISAMPLE_NONE, type D3DPOOL, D3DPOOL_DEFAULT, D3DPOOL_MANAGED,
  D3DPRASTERCAPS_FOGRANGE, D3DPRESENT_INTERVAL_DEFAULT, D3DPRESENT_PARAMETERS, D3DPRESENT_RATE_DEFAULT, type D3DPRIMITIVETYPE, D3DPT_TRIANGLELIST, D3DPT_TRIANGLESTRIP,
  type D3DRENDERSTATETYPE, D3DRS_AMBIENT, D3DRS_COLORVERTEX, D3DRS_FOGEND, D3DRS_FOGSTART, D3DRS_FOGTABLEMODE, D3DRS_FOGVERTEXMODE, D3DRS_RANGEFOGENABLE,
  D3DRS_SPECULARMATERIALSOURCE, D3DRS_ZBIAS, D3DRTYPE_SURFACE, D3DSGR_CALIBRATE, D3DSGR_NO_CALIBRATION, D3DSURFACE_DESC, D3DSWAPEFFECT_DISCARD, type D3DTEXTURESTAGESTATETYPE,
  type D3DTRANSFORMSTATETYPE, D3DTSS_BUMPENVLOFFSET, D3DTSS_BUMPENVLSCALE, D3DTSS_BUMPENVMAT00, D3DTSS_BUMPENVMAT01, D3DTSS_BUMPENVMAT10, D3DTSS_BUMPENVMAT11, D3DTS_PROJECTION,
  D3DTS_VIEW, D3DTS_WORLD, D3DUSAGE_DEPTHSTENCIL, D3DUSAGE_RENDERTARGET, type D3DVIEWPORT8, D3DXCreateTexture, D3DXFilterTexture, D3DXLoadSurfaceFromSurface, D3DX_FILTER_BOX,
  D3D_OK, D3D_SDK_VERSION, DX8Caps, DX8IndexBufferClass, DX8TextureManagerClass, DX8VertexBufferClass, Debug_Statistics, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass,
  DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, FAILED, Find_POT, FtoDW, type HRESULT, type IDirect3D8, type IDirect3DBaseTexture8, type IDirect3DDevice8,
  type IDirect3DSurface8, type IDirect3DTexture8, type IndexBufferClass, type LightClass, LightClass_LightType, type LightEnvironmentClass, MIP_LEVELS_1, type Matrix3D, Matrix4x4,
  MissingTexture, type POINT, PointGroupClass, type RECT, RectClass, type Ref, Render2DClass, RenderDeviceDescClass, SUCCEEDED, ShaderClass, SortingIndexBufferClass,
  SortingRendererClass, SortingVertexBufferClass, SurfaceClass, TextureBaseClass, TextureClass, TextureFilterClass, TextureLoader, TheDX8MeshRenderer, To_D3DMATRIX,
  To_D3DMATRIX_Matrix4x4, Vector3, Vector4, type VertexBufferClass, VertexMaterialClass, WW3D, WW3DFormat, WW3DFormat_To_D3DFormat, type WW3DZFormat, WW3DZFormat_To_D3DFormat,
  WinMainFile, ZTextureClass, dynamic_fvf_type, gm_powf, ref,
} from './all.ts'

export const BUFFER_TYPE_DX8 = 0
export const BUFFER_TYPE_SORTING = 1
export const BUFFER_TYPE_DYNAMIC_DX8 = 2
export const BUFFER_TYPE_DYNAMIC_SORTING = 3
export const BUFFER_TYPE_INVALID = 4

export const MAX_TEXTURE_STAGES = 8
export const MAX_VERTEX_STREAMS = 2
export const MAX_VERTEX_SHADER_CONSTANTS = 96
export const MAX_PIXEL_SHADER_CONSTANTS = 8

// DX8Wrapper::ChangedStates
const WORLD_CHANGED = 1 << 0
const VIEW_CHANGED = 1 << 1
const LIGHT0_CHANGED = 1 << 2
const TEXTURE0_CHANGED = 1 << 6
const MATERIAL_CHANGED = 1 << 14
const SHADER_CHANGED = 1 << 15
const VERTEX_BUFFER_CHANGED = 1 << 16
const INDEX_BUFFER_CHANGED = 1 << 17
const WORLD_IDENTITY = 1 << 18
const VIEW_IDENTITY = 1 << 19
const LIGHTS_CHANGED = 15 * LIGHT0_CHANGED

const DEFAULT_RESOLUTION_WIDTH = 640
const DEFAULT_RESOLUTION_HEIGHT = 480
const DEFAULT_BIT_DEPTH = 32
const DEFAULT_TEXTURE_BIT_DEPTH = 16

// This virtual interface was added for the Generals RTS.
// It is called before resetting the dx8 device to ensure
// that all dx8 resources are released.  Otherwise reset fails. jba.
export interface DX8_CleanupHook {
  ReleaseResources(): void
  ReAcquireResources(): void
}

/** What a draw needs. An object that is sorted keeps one until it is drawn. */
export class RenderStateStruct {
  readonly shader = new ShaderClass()
  material: VertexMaterialClass | null = null
  readonly Textures: (TextureBaseClass | null)[] = new Array(MAX_TEXTURE_STAGES).fill(null)
  readonly Lights = [new D3DLIGHT8(), new D3DLIGHT8(), new D3DLIGHT8(), new D3DLIGHT8()]
  readonly LightEnable = [false, false, false, false]
  /** Both as Direct3D has them: transposed. */
  readonly world = new Matrix4x4()
  readonly view = new Matrix4x4()
  readonly vertex_buffer_types: number[] = new Array(MAX_VERTEX_STREAMS).fill(0)
  index_buffer_type = 0
  vba_offset = 0
  vba_count = 0
  iba_offset = 0
  readonly vertex_buffers: (VertexBufferClass | null)[] = new Array(MAX_VERTEX_STREAMS).fill(null)
  index_buffer: IndexBufferClass | null = null
  index_base_offset = 0

  destroy(): void {
    this.material?.Release_Ref()
    this.material = null
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) {
      this.vertex_buffers[i]?.Release_Ref()
      this.vertex_buffers[i] = null
    }
    this.index_buffer?.Release_Ref()
    this.index_buffer = null
    for (let i = 0; i < MAX_TEXTURE_STAGES; ++i) {
      this.Textures[i]?.Release_Ref()
      this.Textures[i] = null
    }
  }

  set(src: RenderStateStruct): this {
    src.material?.Add_Ref()
    this.material?.Release_Ref()
    this.material = src.material
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) {
      src.vertex_buffers[i]?.Add_Ref()
      this.vertex_buffers[i]?.Release_Ref()
      this.vertex_buffers[i] = src.vertex_buffers[i]!
    }
    src.index_buffer?.Add_Ref()
    this.index_buffer?.Release_Ref()
    this.index_buffer = src.index_buffer

    for (let i = 0; i < MAX_TEXTURE_STAGES; ++i) {
      src.Textures[i]?.Add_Ref()
      this.Textures[i]?.Release_Ref()
      this.Textures[i] = src.Textures[i]!
    }

    for (let i = 0; i < 4; ++i) this.LightEnable[i] = src.LightEnable[i]!
    for (let i = 0; i < 4 && this.LightEnable[i]; ++i) this.Lights[i]!.set(src.Lights[i]!)

    this.shader.ShaderBits = src.shader.ShaderBits
    this.world.set(src.world)
    this.view.set(src.view)
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) this.vertex_buffer_types[i] = src.vertex_buffer_types[i]!
    this.index_buffer_type = src.index_buffer_type
    this.vba_offset = src.vba_offset
    this.vba_count = src.vba_count
    this.iba_offset = src.iba_offset
    this.index_base_offset = src.index_base_offset
    return this
  }
}

const told = new Set<HRESULT>()
/** Says once in the console what Direct3D refused. The C++ does it in a debug build. */
export function DX8_ErrorCode(res: HRESULT): void {
  if (!FAILED(res) || told.has(res)) return
  told.add(res)
  console.error(new Error(`Direct3D: ${(res >>> 0).toString(16)}`))
}

let _Hwnd: unknown = null
const _PresentParameters = new D3DPRESENT_PARAMETERS()
const _RenderDeviceDescriptionTable: RenderDeviceDescClass[] = []

const render_state = new RenderStateStruct()
let render_state_changed = 0
/** 0x12345678 is a value that no state has: whatever is set next goes to the graphics card. */
const RenderStates = new Uint32Array(256).fill(0x12345678)
const TextureStageStates = new Uint32Array(32 * MAX_TEXTURE_STAGES).fill(0x12345678)
const Textures: (IDirect3DBaseTexture8 | null)[] = new Array(MAX_TEXTURE_STAGES).fill(null)
const Vertex_Shader_Constants = new Float32Array(4 * MAX_VERTEX_SHADER_CONSTANTS)
const Pixel_Shader_Constants = new Float32Array(4 * MAX_PIXEL_SHADER_CONSTANTS)
const CurrentDX8LightEnables = [false, false, false, false]

// What a function needs for a moment.
const matrix = new Matrix4x4()
const color3 = new Vector3()
const light8 = new D3DLIGHT8()
const attenuation_start = ref(0)
const attenuation_end = ref(0)
const surface_desc = new D3DSURFACE_DESC()
const depth_surface = ref<IDirect3DSurface8 | null>(null)

/** The graphics card says that its memory is full: throw away what nobody has used of late, and try again. */
function Retry_If_Out_Of_Memory(create: () => HRESULT): HRESULT {
  const result = create()
  if (result !== D3DERR_OUTOFVIDEOMEMORY) return result
  // Free all textures that haven't been used in the last 5 seconds
  TextureBaseClass.Invalidate_Old_Unused_Textures(5000)
  // Invalidate the mesh cache
  WW3D._Invalidate_Mesh_Cache()
  return create()
}

/** Direct3D 8 with a memory: a state that is set to what it is already does not go to the graphics card. */
export class DX8Wrapper {
  private static m_pCleanupHook: DX8_CleanupHook | null = null
  private static IsInitted = false
  private static _EnableTriangleDraw = true
  private static CurRenderDevice = -1
  private static ResolutionWidth = DEFAULT_RESOLUTION_WIDTH
  private static ResolutionHeight = DEFAULT_RESOLUTION_HEIGHT
  private static BitDepth = DEFAULT_BIT_DEPTH
  private static TextureBitDepth = DEFAULT_TEXTURE_BIT_DEPTH
  private static IsWindowed = false
  private static DisplayFormat: D3DFORMAT = D3DFMT_UNKNOWN
  private static Pixel_Shader = 0
  private static FogEnable = false
  private static FogColor: D3DCOLOR = 0
  private static CurrentCaps: DX8Caps | null = null
  private static D3DInterface: IDirect3D8 | null = null
  static D3DDevice: IDirect3DDevice8 | null = null
  private static CurrentRenderTarget: IDirect3DSurface8 | null = null
  private static CurrentDepthBuffer: IDirect3DSurface8 | null = null
  private static DefaultRenderTarget: IDirect3DSurface8 | null = null
  private static DefaultDepthBuffer: IDirect3DSurface8 | null = null
  private static ZBias = 0
  private static ZNear = 0
  private static ZFar = 0
  /** As Direct3D has it: transposed. */
  private static readonly ProjectionMatrix = new Matrix4x4()

  // ---- the graphics card

  /** False without a graphics card, as without D3D8.DLL. */
  static Init(hwnd: unknown, lite = false): boolean {
    Textures.fill(null)
    Vertex_Shader_Constants.fill(0)
    Pixel_Shader_Constants.fill(0)

    _Hwnd = hwnd
    DX8Wrapper.CurRenderDevice = -1
    DX8Wrapper.ResolutionWidth = DEFAULT_RESOLUTION_WIDTH
    DX8Wrapper.ResolutionHeight = DEFAULT_RESOLUTION_HEIGHT
    // Initialize Render2DClass Screen Resolution
    Render2DClass.Set_Screen_Resolution(new RectClass(0, 0, DX8Wrapper.ResolutionWidth, DX8Wrapper.ResolutionHeight))
    DX8Wrapper.BitDepth = DEFAULT_BIT_DEPTH
    DX8Wrapper.IsWindowed = false
    CurrentDX8LightEnables.fill(false)
    DX8Wrapper.D3DInterface = null
    DX8Wrapper.D3DDevice = null

    DX8Wrapper.Invalidate_Cached_Render_States()

    if (!lite) {
      DX8Wrapper.D3DInterface = D3D8.Direct3DCreate8?.(D3D_SDK_VERSION) ?? null
      if (!DX8Wrapper.D3DInterface) return false
      DX8Wrapper.IsInitted = true
      DX8Wrapper.Enumerate_Devices()
    }
    return true
  }

  static Shutdown(): void {
    if (DX8Wrapper.D3DDevice) {
      DX8Wrapper.Set_Render_Target(null)
      DX8Wrapper.Release_Device()
    }

    for (let i = 0; i < MAX_TEXTURE_STAGES; i++) {
      Textures[i]?.Release()
      Textures[i] = null
    }

    DX8Wrapper.D3DInterface?.Release()
    DX8Wrapper.D3DInterface = null
    _RenderDeviceDescriptionTable.length = 0
    DX8Wrapper.IsInitted = false
  }

  static SetCleanupHook(pCleanupHook: DX8_CleanupHook | null): void { DX8Wrapper.m_pCleanupHook = pCleanupHook }

  /** Some WW3D sub-systems need to be initialized after the device is created and shutdown before the device is released. */
  static Do_Onetime_Device_Dependent_Inits(): void {
    // Set Global render states (some of which depend on caps)
    DX8Wrapper.Compute_Caps(D3DFormat_To_WW3DFormat(DX8Wrapper.DisplayFormat))

    // Initalize any other subsystems inside of WW3D
    MissingTexture._Init()
    TextureFilterClass._Init_Filters(WW3D.Get_Texture_Filter())
    TheDX8MeshRenderer.Init()
    VertexMaterialClass.Init()
    PointGroupClass._Init() // This needs the VertexMaterialClass to be initted
    TextureLoader.Init()

    DX8Wrapper.Set_Default_Global_Render_States()
  }

  static Do_Onetime_Device_Dependent_Shutdowns(): void {
    DX8Wrapper.Release_Render_State()

    TextureLoader.Deinit()
    SortingRendererClass.Deinit()
    DynamicVBAccessClass._Deinit()
    DynamicIBAccessClass._Deinit()
    PointGroupClass._Shutdown()
    VertexMaterialClass.Shutdown()
    TheDX8MeshRenderer.Shutdown()
    MissingTexture._Deinit()

    DX8Wrapper.CurrentCaps = null
  }

  static Is_Initted(): boolean { return DX8Wrapper.IsInitted }

  static Has_Stencil(): boolean {
    return _PresentParameters.AutoDepthStencilFormat === D3DFMT_D24S8 || _PresentParameters.AutoDepthStencilFormat === D3DFMT_D24X4S4
  }

  private static Set_Default_Global_Render_States(): void {
    const caps = DX8Wrapper.Get_Current_Caps().Get_DX8_Caps()

    DX8Wrapper.Set_DX8_Render_State(D3DRS_RANGEFOGENABLE, caps.RasterCaps & D3DPRASTERCAPS_FOGRANGE ? 1 : 0)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGTABLEMODE, D3DFOG_NONE)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGVERTEXMODE, D3DFOG_LINEAR)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_SPECULARMATERIALSOURCE, D3DMCS_MATERIAL)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORVERTEX, 1)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, 0)
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_BUMPENVLSCALE, FtoDW(1))
    DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_BUMPENVLOFFSET, FtoDW(0))
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_BUMPENVMAT00, FtoDW(1))
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_BUMPENVMAT01, FtoDW(0))
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_BUMPENVMAT10, FtoDW(0))
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_BUMPENVMAT11, FtoDW(1))
  }

  /** For whoever sets states without the wrapper: it knows none of them any more. */
  static Invalidate_Cached_Render_States(): void {
    render_state_changed = 0

    RenderStates.fill(0x12345678)
    TextureStageStates.fill(0x12345678)
    for (let a = 0; a < MAX_TEXTURE_STAGES; ++a) {
      //Need to explicitly set texture to NULL, otherwise app will not be able to
      //set it to null because of redundant state checker. MW
      DX8Wrapper.D3DDevice?.SetTexture(a, null)
      Textures[a]?.Release()
      Textures[a] = null
    }

    ShaderClass.Invalidate()

    //Need to explicitly set render_state texture pointers to NULL. MW
    DX8Wrapper.Release_Render_State()
  }

  private static Create_Device(): boolean {
    const D3DInterface = DX8Wrapper.D3DInterface!
    const caps = new D3DCAPS8()
    if (FAILED(D3DInterface.GetDeviceCaps(DX8Wrapper.CurRenderDevice, D3DDEVTYPE_HAL, caps))) return false

    const behavior = caps.DevCaps & D3DDEVCAPS_HWTRANSFORMANDLIGHT ? D3DCREATE_MIXED_VERTEXPROCESSING : D3DCREATE_SOFTWARE_VERTEXPROCESSING

    const device = ref<IDirect3DDevice8 | null>(null)
    if (FAILED(D3DInterface.CreateDevice(DX8Wrapper.CurRenderDevice, D3DDEVTYPE_HAL, _Hwnd, behavior, _PresentParameters, device))) return false
    DX8Wrapper.D3DDevice = device.value

    // Initialize all subsystems
    DX8Wrapper.Do_Onetime_Device_Dependent_Inits()
    return true
  }

  static Reset_Device(reload_assets = true): boolean {
    const device = DX8Wrapper.D3DDevice
    if (!DX8Wrapper.IsInitted || !device) return false

    // Release all non-MANAGED stuff
    WW3D._Invalidate_Textures()

    // The reference also takes everything off the device: Reset fails as long as something is in use.
    DX8Wrapper.Unbind()
    DX8Wrapper.Set_Render_Target(null)

    DX8Wrapper.m_pCleanupHook?.ReleaseResources()
    DynamicVBAccessClass._Deinit()
    DynamicIBAccessClass._Deinit()
    DX8TextureManagerClass.Release_Textures()

    Vertex_Shader_Constants.fill(0)
    Pixel_Shader_Constants.fill(0)

    if (device.TestCooperativeLevel() === D3DERR_DEVICELOST) return false //device is lost and can't be reset.
    if (device.Reset(_PresentParameters) !== D3D_OK) return false //reset failed.

    if (reload_assets) {
      DX8TextureManagerClass.Recreate_Textures()
      DX8Wrapper.m_pCleanupHook?.ReAcquireResources()
    }
    DX8Wrapper.Invalidate_Cached_Render_States()
    DX8Wrapper.Set_Default_Global_Render_States()
    return true
  }

  /** Nothing of the last draw stays on the device. */
  private static Unbind(): void {
    const device = DX8Wrapper._Get_D3D_Device8()
    for (let a = 0; a < MAX_TEXTURE_STAGES; ++a) {
      device.SetTexture(a, null)
      Textures[a]?.Release()
      Textures[a] = null
    }
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) {
      device.SetStreamSource(i, null, 0)
      DX8Wrapper.Set_Vertex_Buffer(null, i)
    }
    device.SetIndices(null, 0)
    DX8Wrapper.Set_Index_Buffer(null, 0)
  }

  private static Release_Device(): void {
    if (!DX8Wrapper.D3DDevice) return
    DX8Wrapper.Unbind()

    // Shutdown all subsystems
    DX8Wrapper.Do_Onetime_Device_Dependent_Shutdowns()

    // Release the device
    DX8Wrapper.D3DDevice.Release()
    DX8Wrapper.D3DDevice = null
  }

  private static Enumerate_Devices(): void {
    const D3DInterface = DX8Wrapper.D3DInterface!
    const adapter_count = D3DInterface.GetAdapterCount()
    for (let adapter_index = 0; adapter_index < adapter_count; adapter_index++) {
      const desc = new RenderDeviceDescClass()
      const id = desc.AdapterIdentifier
      if (D3DInterface.GetAdapterIdentifier(adapter_index, D3DENUM_NO_WHQL_LEVEL, id) !== D3D_OK) continue

      desc.set_device_name(id.Description)
      desc.set_driver_name(id.Driver)
      const { HighPart, LowPart } = id.DriverVersion
      desc.set_driver_version(`${HighPart >>> 16}.${HighPart & 0xffff}.${LowPart >>> 16}.${LowPart & 0xffff}`)
      D3DInterface.GetDeviceCaps(adapter_index, D3DDEVTYPE_HAL, desc.Caps)

      // Enumerate the resolutions
      desc.reset_resolution_list()
      const mode_count = D3DInterface.GetAdapterModeCount(adapter_index)
      const d3dmode = new D3DDISPLAYMODE()
      for (let mode_index = 0; mode_index < mode_count; mode_index++) {
        if (D3DInterface.EnumAdapterModes(adapter_index, mode_index, d3dmode) !== D3D_OK) continue
        // If we recognize the format, add it to the list
        const bits = Bit_Depth(d3dmode.Format)
        if (bits !== 0) desc.add_resolution(d3dmode.Width, d3dmode.Height, bits)
      }

      // IML: If the device has one or more valid resolutions add it to the device list.
      // NOTE: Testing has shown that there are drivers with zero resolutions.
      if (desc.Enumerate_Resolutions().length > 0) _RenderDeviceDescriptionTable.push(desc)
    }
  }

  /** resize_window has no meaning here: the picture takes the size of the back buffer, and the page shows it in its window. */
  static Set_Render_Device(dev = -1, width = -1, height = -1, bits = -1, windowed = -1, _resize_window = false, reset_device = false, restore_assets = true): boolean {
    // If user has never selected a render device, start out with device 0
    if (DX8Wrapper.CurRenderDevice === -1 && dev === -1) DX8Wrapper.CurRenderDevice = 0
    else if (dev !== -1) DX8Wrapper.CurRenderDevice = dev

    // If user doesn't want to change res, set the res variables to match the
    // current resolution
    if (width !== -1) DX8Wrapper.ResolutionWidth = width
    if (height !== -1) DX8Wrapper.ResolutionHeight = height

    // Initialize Render2DClass Screen Resolution
    Render2DClass.Set_Screen_Resolution(new RectClass(0, 0, DX8Wrapper.ResolutionWidth, DX8Wrapper.ResolutionHeight))

    if (bits !== -1) DX8Wrapper.BitDepth = bits
    if (windowed !== -1) DX8Wrapper.IsWindowed = windowed !== 0

    // Initialize values for D3DPRESENT_PARAMETERS members.
    const p = _PresentParameters
    p.BackBufferWidth = DX8Wrapper.ResolutionWidth
    p.BackBufferHeight = DX8Wrapper.ResolutionHeight
    p.BackBufferCount = DX8Wrapper.IsWindowed ? 1 : 2
    p.MultiSampleType = D3DMULTISAMPLE_NONE
    //I changed this to discard all the time (even when full-screen) since that the most efficient. 07-16-03 MW:
    p.SwapEffect = D3DSWAPEFFECT_DISCARD
    p.hDeviceWindow = _Hwnd
    p.Windowed = DX8Wrapper.IsWindowed
    p.EnableAutoDepthStencil = true // Driver will attempt to match Z-buffer depth
    p.Flags = 0 // We're not going to lock the backbuffer
    p.FullScreen_PresentationInterval = D3DPRESENT_INTERVAL_DEFAULT
    p.FullScreen_RefreshRateInHz = D3DPRESENT_RATE_DEFAULT

    // Set up the buffer formats: the backbuffer must use the current display format, also in full screen, since a page cannot change it.
    const D3DInterface = DX8Wrapper.D3DInterface!
    const desktop_mode = new D3DDISPLAYMODE()
    D3DInterface.GetAdapterDisplayMode(DX8Wrapper.CurRenderDevice, desktop_mode)
    DX8Wrapper.DisplayFormat = p.BackBufferFormat = desktop_mode.Format
    DX8Wrapper.BitDepth = Bit_Depth(p.BackBufferFormat)
    // Unknown backbuffer format probably means the device can't do windowed
    if (DX8Wrapper.BitDepth === 0) return false

    //promote 32-bit modes to include destination alpha
    if (DX8Wrapper.BitDepth === 32 && D3DInterface.CheckDeviceType(0, D3DDEVTYPE_HAL, desktop_mode.Format, D3DFMT_A8R8G8B8, true) === D3D_OK) p.BackBufferFormat = D3DFMT_A8R8G8B8

    // Find a appropriate Z buffer
    p.AutoDepthStencilFormat = DX8Wrapper.Find_Z_Mode(DX8Wrapper.DisplayFormat, p.BackBufferFormat)

    // Time to actually create the device.
    // With restore_assets false: reset device without restoring data - we're likely switching out of the app.
    return reset_device ? DX8Wrapper.Reset_Device(restore_assets) : DX8Wrapper.Create_Device()
  }

  static Get_Render_Device_Count(): number { return _RenderDeviceDescriptionTable.length }
  static Get_Render_Device(): number { return DX8Wrapper.CurRenderDevice }

  /** -1 is the current device. */
  static Get_Render_Device_Desc(deviceidx = -1): RenderDeviceDescClass {
    if (deviceidx === -1 && DX8Wrapper.CurRenderDevice === -1) DX8Wrapper.CurRenderDevice = 0
    return _RenderDeviceDescriptionTable[deviceidx === -1 ? DX8Wrapper.CurRenderDevice : deviceidx]!
  }
  static Get_Render_Device_Name(device_index: number): string {
    return _RenderDeviceDescriptionTable[device_index % _RenderDeviceDescriptionTable.length]!.Get_Device_Name()
  }

  static Set_Device_Resolution(width = -1, height = -1, _bits = -1, _windowed = -1, resize_window = false): boolean {
    if (!DX8Wrapper.D3DDevice) return false
    if (width !== -1) _PresentParameters.BackBufferWidth = DX8Wrapper.ResolutionWidth = width
    if (height !== -1) _PresentParameters.BackBufferHeight = DX8Wrapper.ResolutionHeight = height
    if (resize_window) {
      // SetWindowPos: WndProc leaves out where the mouse is outside of the window.
      WinMainFile.clientWidth = DX8Wrapper.ResolutionWidth
      WinMainFile.clientHeight = DX8Wrapper.ResolutionHeight
    }
    return DX8Wrapper.Reset_Device()
  }

  static Get_Device_Resolution(set_w: Ref<number>, set_h: Ref<number>, set_bits: Ref<number>, set_windowed: Ref<boolean>): void {
    set_w.value = DX8Wrapper.ResolutionWidth
    set_h.value = DX8Wrapper.ResolutionHeight
    set_bits.value = DX8Wrapper.BitDepth
    set_windowed.value = DX8Wrapper.IsWindowed
  }

  static Get_Render_Target_Resolution(set_w: Ref<number>, set_h: Ref<number>, set_bits: Ref<number>, set_windowed: Ref<boolean>): void {
    DX8Wrapper.Get_Device_Resolution(set_w, set_h, set_bits, set_windowed)
    if (!DX8Wrapper.CurrentRenderTarget) return
    DX8Wrapper.CurrentRenderTarget.GetDesc(surface_desc)
    set_w.value = surface_desc.Width
    set_h.value = surface_desc.Height
  }
  static Is_Windowed(): boolean { return DX8Wrapper.IsWindowed }

  static Set_Texture_Bitdepth(depth: number): void { DX8Wrapper.TextureBitDepth = depth }
  static Get_Texture_Bitdepth(): number { return DX8Wrapper.TextureBitDepth }

  /** Will look for greatest Z precision */
  private static Find_Z_Mode(colorbuffer: D3DFORMAT, backbuffer: D3DFORMAT): D3DFORMAT {
    //MW: Swapped the next 2 tests so that Stencil modes get tested first.
    for (const zmode of [D3DFMT_D24S8, D3DFMT_D32, D3DFMT_D24X8, D3DFMT_D24X4S4, D3DFMT_D16, D3DFMT_D15S1]) if (DX8Wrapper.Test_Z_Mode(colorbuffer, backbuffer, zmode)) return zmode
    return DX8Wrapper.BitDepth === 32 ? D3DFMT_D32 : D3DFMT_D16
  }

  private static Test_Z_Mode(colorbuffer: D3DFORMAT, backbuffer: D3DFORMAT, zmode: D3DFORMAT): boolean {
    const D3DInterface = DX8Wrapper.D3DInterface!
    // See if we have this mode first, then see if it matches the color buffer
    return SUCCEEDED(D3DInterface.CheckDeviceFormat(D3DADAPTER_DEFAULT, D3DDEVTYPE_HAL, colorbuffer, D3DUSAGE_DEPTHSTENCIL, D3DRTYPE_SURFACE, zmode)) &&
      SUCCEEDED(D3DInterface.CheckDepthStencilMatch(D3DADAPTER_DEFAULT, D3DDEVTYPE_HAL, colorbuffer, backbuffer, zmode))
  }

  private static Compute_Caps(display_format: WW3DFormat): void {
    DX8Wrapper.CurrentCaps = new DX8Caps(DX8Wrapper._Get_D3D8(), DX8Wrapper._Get_D3D_Device8(), display_format)
  }

  /** null until there is one, as for all three. */
  static _Get_D3D_Device8(): IDirect3DDevice8 { return DX8Wrapper.D3DDevice! }
  static _Get_D3D8(): IDirect3D8 { return DX8Wrapper.D3DInterface! }
  static Get_Current_Caps(): DX8Caps { return DX8Wrapper.CurrentCaps! }

  /** Returns the display format - added by TR for video playback - not part of W3D */
  static getBackBufferFormat(): WW3DFormat { return D3DFormat_To_WW3DFormat(_PresentParameters.BackBufferFormat) }

  // ---- a picture

  static Begin_Scene(): void { DX8Wrapper._Get_D3D_Device8().BeginScene() }

  static End_Scene(flip_frames = true): void {
    const device = DX8Wrapper._Get_D3D_Device8()
    device.EndScene()

    if (flip_frames) {
      const hr = device.Present(null, null, null, null)
      // If the device was lost we need to check for cooperative level and possibly reset the device
      if (hr === D3DERR_DEVICELOST && device.TestCooperativeLevel() === D3DERR_DEVICENOTRESET) DX8Wrapper.Reset_Device()
    }

    // Each frame, release all of the buffers and textures.
    DX8Wrapper.Set_Vertex_Buffer(null)
    DX8Wrapper.Set_Index_Buffer(null, 0)
    for (let i = 0; i < DX8Wrapper.Get_Current_Caps().Get_Max_Textures_Per_Pass(); ++i) DX8Wrapper.Set_Texture(i, null)
    DX8Wrapper.Set_Material(null)
  }

  static Clear(clear_color: boolean, clear_z_stencil: boolean, color: Vector3, dest_alpha = 0, z = 1, stencil = 0): void {
    const device = DX8Wrapper._Get_D3D_Device8()
    let flags = 0
    if (clear_color) flags |= D3DCLEAR_TARGET
    if (clear_z_stencil) {
      flags |= D3DCLEAR_ZBUFFER
      // If we try to clear a stencil buffer which is not there, the entire call will fail
      depth_surface.value = null
      device.GetDepthStencilSurface(depth_surface)
      if (depth_surface.value) {
        const depthbuffer: IDirect3DSurface8 = depth_surface.value
        depthbuffer.GetDesc(surface_desc)
        const { Format } = surface_desc
        if (Format === D3DFMT_D15S1 || Format === D3DFMT_D24S8 || Format === D3DFMT_D24X4S4) flags |= D3DCLEAR_STENCIL
        depthbuffer.Release()
      }
    }
    if (flags) device.Clear(0, null, flags, DX8Wrapper.Convert_Color_Vector3_float(color, dest_alpha), z, stencil)
  }

  static Set_Viewport(pViewport: D3DVIEWPORT8): void { DX8Wrapper._Get_D3D_Device8().SetViewport(pViewport) }

  // ---- what is drawn: it goes to the graphics card in Apply_Render_State_Changes

  /** A reference to the previous vertex buffer is released and this one is assigned the current vertex buffer. */
  static Set_Vertex_Buffer(vb: VertexBufferClass | null, stream = 0): void {
    render_state.vba_offset = 0
    render_state.vba_count = 0
    const old = render_state.vertex_buffers[stream]
    vb?.Add_Ref()
    vb?.Add_Engine_Ref()
    old?.Release_Engine_Ref()
    old?.Release_Ref()
    render_state.vertex_buffers[stream] = vb
    render_state.vertex_buffer_types[stream] = vb ? vb.Type() : BUFFER_TYPE_INVALID
    render_state_changed |= VERTEX_BUFFER_CHANGED
  }

  static Set_Index_Buffer(ib: IndexBufferClass | null, index_base_offset: number): void {
    render_state.iba_offset = 0
    const old = render_state.index_buffer
    ib?.Add_Ref()
    ib?.Add_Engine_Ref()
    old?.Release_Engine_Ref()
    old?.Release_Ref()
    render_state.index_buffer = ib
    render_state.index_base_offset = index_base_offset
    render_state.index_buffer_type = ib ? ib.Type() : BUFFER_TYPE_INVALID
    render_state_changed |= INDEX_BUFFER_CHANGED
  }

  static Set_Vertex_Buffer_DynamicVBAccessClass(vba: DynamicVBAccessClass): void {
    // Release all streams (only one stream allowed in the legacy pipeline)
    for (let i = 1; i < MAX_VERTEX_STREAMS; ++i) DX8Wrapper.Set_Vertex_Buffer(null, i)
    DX8Wrapper.Set_Vertex_Buffer(vba.VertexBuffer)
    render_state.vertex_buffer_types[0] = vba.Get_Type()
    render_state.vba_offset = vba.VertexBufferOffset
    render_state.vba_count = vba.Get_Vertex_Count()
    render_state_changed |= INDEX_BUFFER_CHANGED // vba_offset changes so index buffer needs to be reset as well.
  }

  static Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(iba: DynamicIBAccessClass, index_base_offset: number): void {
    DX8Wrapper.Set_Index_Buffer(iba.IndexBuffer, index_base_offset)
    render_state.index_buffer_type = iba.Get_Type()
    render_state.iba_offset = iba.IndexBufferOffset
  }

  static Set_Index_Buffer_Index_Offset(offset: number): void {
    if (render_state.index_base_offset === offset) return
    render_state.index_base_offset = offset
    render_state_changed |= INDEX_BUFFER_CHANGED
  }

  static Get_Render_State(state: RenderStateStruct): void { state.set(render_state) }

  static Set_Render_State(state: RenderStateStruct): void {
    render_state.index_buffer?.Release_Engine_Ref()
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) render_state.vertex_buffers[i]?.Release_Engine_Ref()

    render_state.set(state)
    render_state_changed = 0xffffffff | 0

    render_state.index_buffer?.Add_Engine_Ref()
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) render_state.vertex_buffers[i]?.Add_Engine_Ref()
  }

  static Release_Render_State(): void {
    render_state.index_buffer?.Release_Engine_Ref()
    for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) render_state.vertex_buffers[i]?.Release_Engine_Ref()
    render_state.destroy()
  }

  static Set_Shader(shader: ShaderClass): void {
    if (!ShaderClass.ShaderDirty && shader.ShaderBits === render_state.shader.ShaderBits) return
    render_state.shader.ShaderBits = shader.ShaderBits
    render_state_changed |= SHADER_CHANGED
  }

  static Set_Texture(stage: number, texture: TextureBaseClass | null): void {
    const old = render_state.Textures[stage]
    if (texture === old) return
    texture?.Add_Ref()
    old?.Release_Ref()
    render_state.Textures[stage] = texture
    render_state_changed |= TEXTURE0_CHANGED << stage
  }

  static Set_Material(material: VertexMaterialClass | null): void {
    material?.Add_Ref()
    render_state.material?.Release_Ref()
    render_state.material = material
    render_state_changed |= MATERIAL_CHANGED
  }

  /** The light is copied. null turns it off. */
  static Set_Light(index: number, light: D3DLIGHT8 | null): void {
    if (light) render_state.Lights[index]!.set(light)
    render_state.LightEnable[index] = light !== null
    render_state_changed |= LIGHT0_CHANGED << index
  }

  static Set_Light_unsignedint_LightClass(index: number, light: LightClass): void {
    const dlight = light8
    const type = light.Get_Type()
    dlight.Type = type === LightClass_LightType.POINT ? D3DLIGHT_POINT : type === LightClass_LightType.DIRECTIONAL ? D3DLIGHT_DIRECTIONAL : D3DLIGHT_SPOT

    const intensity = light.Get_Intensity()
    light.Get_Diffuse(color3)
    dlight.Diffuse.init(color3.X * intensity, color3.Y * intensity, color3.Z * intensity, 1)
    light.Get_Specular(color3)
    dlight.Specular.init(color3.X * intensity, color3.Y * intensity, color3.Z * intensity, 1)
    light.Get_Ambient(color3)
    dlight.Ambient.init(color3.X * intensity, color3.Y * intensity, color3.Z * intensity, 1)

    const position = light.Get_Position()
    dlight.Position.init(position.X, position.Y, position.Z)
    light.Get_Spot_Direction(color3)
    dlight.Direction.init(color3.X, color3.Y, color3.Z)

    dlight.Range = light.Get_Attenuation_Range()
    dlight.Falloff = light.Get_Spot_Exponent()
    dlight.Theta = light.Get_Spot_Angle()
    dlight.Phi = light.Get_Spot_Angle()

    // Inverse linear light 1/(1+D)
    light.Get_Far_Attenuation_Range(attenuation_start, attenuation_end)
    const a = attenuation_start.value
    dlight.Attenuation0 = 1
    // if the attenuation range is too small assume uniform with cutoff
    // otherwise this will cause the light to drop to half intensity at the first far attenuation
    dlight.Attenuation1 = Math.abs(a - attenuation_end.value) < 1e-5 ? 0 : 1 / a
    dlight.Attenuation2 = 0

    DX8Wrapper.Set_Light(index, dlight)
  }

  /** This is a lighting model which used up to four directional lights to produce the lighting. */
  static Set_Light_Environment(light_env: LightEnvironmentClass | null): void {
    if (!light_env) return

    const light_count = light_env.Get_Light_Count()
    const color = DX8Wrapper.Convert_Color_Vector3_float(light_env.Get_Equivalent_Ambient(), 0)
    if (RenderStates[D3DRS_AMBIENT] !== color) {
      DX8Wrapper.Set_DX8_Render_State(D3DRS_AMBIENT, color)
      //buggy Radeon 9700 driver doesn't apply new ambient unless the material also changes.
      render_state_changed |= MATERIAL_CHANGED
    }

    const light = light8
    for (let l = 0; l < light_count; ++l) {
      const diffuse = light_env.isPointLight(l) ? light_env.getPointDiffuse(l) : light_env.Get_Light_Diffuse(l)
      light.Diffuse.init(diffuse.X, diffuse.Y, diffuse.Z, 0)
      const dir = light_env.Get_Light_Direction(l)
      light.Direction.init(-dir.X, -dir.Y, -dir.Z)

      // (gth) TODO: put specular into LightEnvironment?  Much work to be done on lights :-)'
      const specular = l === 0 ? 1 : 0
      light.Specular.init(specular, specular, specular, 0)
      light.Falloff = light.Theta = light.Phi = 0

      if (light_env.isPointLight(l)) {
        light.Type = D3DLIGHT_POINT
        const ambient = light_env.getPointAmbient(l)
        light.Ambient.init(ambient.X, ambient.Y, ambient.Z, 0)
        const center = light_env.getPointCenter(l)
        light.Position.init(center.X, center.Y, center.Z)
        const b = light_env.getPointOrad(l)
        const a = light_env.getPointIrad(l)
        light.Range = b

        // Inverse linear light 1/(1+D)
        //(gth) CNC3 Generals code for the attenuation factors is causing the lights to over-brighten
        //I'm changing the Attenuation0 parameter to 1.0 to avoid this problem.
        light.Attenuation0 = 1
        light.Attenuation1 = Math.abs(a - b) < 1e-5 ? 0 : 0.1 / a
        light.Attenuation2 = 8 / (b * b)
      } else {
        light.Type = D3DLIGHT_DIRECTIONAL
        light.Ambient.init(0, 0, 0, 0)
        light.Position.init(0, 0, 0)
        light.Range = light.Attenuation0 = light.Attenuation1 = light.Attenuation2 = 0
      }

      DX8Wrapper.Set_Light(l, light)
    }
    for (let l = light_count; l < 4; ++l) DX8Wrapper.Set_Light(l, null)
  }

  // ---- matrices. Set_ and Get_Transform() take them as WW3D has them, for column vectors.

  static Set_Transform(transform: D3DTRANSFORMSTATETYPE, m: Matrix4x4): void {
    switch (transform) {
      case D3DTS_WORLD:
        To_D3DMATRIX_Matrix4x4(render_state.world.Row, m)
        render_state_changed = (render_state_changed | WORLD_CHANGED) & ~WORLD_IDENTITY
        break
      case D3DTS_VIEW:
        To_D3DMATRIX_Matrix4x4(render_state.view.Row, m)
        render_state_changed = (render_state_changed | VIEW_CHANGED) & ~VIEW_IDENTITY
        break
      case D3DTS_PROJECTION:
        DX8Wrapper.ZFar = 0
        DX8Wrapper.ZNear = 0
      // falls through
      default:
        DX8Wrapper._Get_D3D_Device8().SetTransform(transform, To_D3DMATRIX_Matrix4x4(matrix.Row, m))
    }
  }

  static Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(transform: D3DTRANSFORMSTATETYPE, m: Matrix3D): void {
    switch (transform) {
      case D3DTS_WORLD:
        To_D3DMATRIX(render_state.world.Row, m)
        render_state_changed = (render_state_changed | WORLD_CHANGED) & ~WORLD_IDENTITY
        break
      case D3DTS_VIEW:
        To_D3DMATRIX(render_state.view.Row, m)
        render_state_changed = (render_state_changed | VIEW_CHANGED) & ~VIEW_IDENTITY
        break
      default:
        DX8Wrapper._Get_D3D_Device8().SetTransform(transform, To_D3DMATRIX(matrix.Row, m))
    }
  }

  static Get_Transform(transform: D3DTRANSFORMSTATETYPE, m: Matrix4x4): void {
    switch (transform) {
      case D3DTS_WORLD:
        if (render_state_changed & WORLD_IDENTITY) m.Make_Identity()
        else To_D3DMATRIX_Matrix4x4(m.Row, render_state.world)
        break
      case D3DTS_VIEW:
        if (render_state_changed & VIEW_IDENTITY) m.Make_Identity()
        else To_D3DMATRIX_Matrix4x4(m.Row, render_state.view)
        break
      default:
        DX8Wrapper._Get_D3D_Device8().GetTransform(transform, matrix.Row)
        To_D3DMATRIX_Matrix4x4(m.Row, matrix)
    }
  }

  static Set_World_Identity(): void {
    if (render_state_changed & WORLD_IDENTITY) return
    render_state.world.Make_Identity()
    render_state_changed |= WORLD_CHANGED | WORLD_IDENTITY
  }
  static Set_View_Identity(): void {
    if (render_state_changed & VIEW_IDENTITY) return
    render_state.view.Make_Identity()
    render_state_changed |= VIEW_CHANGED | VIEW_IDENTITY
  }

  static Set_Projection_Transform_With_Z_Bias(m: Matrix4x4, znear: number, zfar: number): void {
    DX8Wrapper.ZFar = zfar
    DX8Wrapper.ZNear = znear
    To_D3DMATRIX_Matrix4x4(DX8Wrapper.ProjectionMatrix.Row, m)
    if (!DX8Wrapper.Get_Current_Caps().Support_ZBias() && znear !== zfar) DX8Wrapper.Set_Biased_Projection()
    else DX8Wrapper._Get_D3D_Device8().SetTransform(D3DTS_PROJECTION, DX8Wrapper.ProjectionMatrix.Row)
  }

  /** From 0 to 15: how much nearer to the eye it is drawn. */
  static Set_DX8_ZBias(zbias: number): void {
    if (zbias === DX8Wrapper.ZBias) return
    DX8Wrapper.ZBias = Math.max(0, Math.min(15, zbias))
    if (!DX8Wrapper.Get_Current_Caps().Support_ZBias() && DX8Wrapper.ZNear !== DX8Wrapper.ZFar) DX8Wrapper.Set_Biased_Projection()
    else DX8Wrapper.Set_DX8_Render_State(D3DRS_ZBIAS, DX8Wrapper.ZBias)
  }

  private static Set_Biased_Projection(): void {
    const tmp = matrix.set(DX8Wrapper.ProjectionMatrix).Row
    const tmp_zbias = (DX8Wrapper.ZBias * (1 / 16)) / (DX8Wrapper.ZFar - DX8Wrapper.ZNear)
    tmp[10] = tmp[10]! - tmp_zbias * tmp[14]!
    DX8Wrapper._Get_D3D_Device8().SetTransform(D3DTS_PROJECTION, tmp)
  }

  // Note that *_DX8_Transform() functions take the matrix in DX8 format - transposed from Westwood convention.

  static _Set_DX8_Transform(transform: D3DTRANSFORMSTATETYPE, m: Matrix4x4): void { DX8Wrapper._Get_D3D_Device8().SetTransform(transform, m.Row) }
  static _Get_DX8_Transform(transform: D3DTRANSFORMSTATETYPE, m: Matrix4x4): void { DX8Wrapper._Get_D3D_Device8().GetTransform(transform, m.Row) }

  // ---- states that go to the graphics card at once

  static Set_DX8_Material(mat: D3DMATERIAL8): void { DX8Wrapper._Get_D3D_Device8().SetMaterial(mat) }

  static Set_DX8_Light(index: number, light: D3DLIGHT8 | null): void {
    const device = DX8Wrapper._Get_D3D_Device8()
    if (light) {
      device.SetLight(index, light)
      device.LightEnable(index, true)
      CurrentDX8LightEnables[index] = true
    } else if (CurrentDX8LightEnables[index]) {
      CurrentDX8LightEnables[index] = false
      device.LightEnable(index, false)
    }
  }

  static Set_DX8_Render_State(state: D3DRENDERSTATETYPE, value: number): void {
    value >>>= 0
    if (RenderStates[state] === value) return
    RenderStates[state] = value
    DX8Wrapper._Get_D3D_Device8().SetRenderState(state, value)
  }
  static Get_DX8_Render_State(state: D3DRENDERSTATETYPE): number { return RenderStates[state]! }

  /** Four numbers */
  static Set_DX8_Clip_Plane(Index: number, pPlane: ArrayLike<number>): void { DX8Wrapper._Get_D3D_Device8().SetClipPlane(Index, pPlane) }

  static Set_DX8_Texture_Stage_State(stage: number, state: D3DTEXTURESTAGESTATETYPE, value: number): void {
    if (stage < MAX_TEXTURE_STAGES) {
      value >>>= 0
      const index = 32 * stage + state
      if (TextureStageStates[index] === value) return
      TextureStageStates[index] = value
    }
    DX8Wrapper._Get_D3D_Device8().SetTextureStageState(stage, state, value)
  }

  static Set_DX8_Texture(stage: number, texture: IDirect3DBaseTexture8 | null): void {
    if (stage < MAX_TEXTURE_STAGES) {
      if (Textures[stage] === texture) return
      Textures[stage]?.Release()
      Textures[stage] = texture
      texture?.AddRef()
    }
    DX8Wrapper._Get_D3D_Device8().SetTexture(stage, texture)
  }

  // This function should be used, rather than setting the
  // appropriate renderstates directly, because the shader sets some of the
  // renderstates on a per-mesh / per-pass basis depending on global fog states
  // (stored in the wrapper) as well as the shader settings.
  // This function should be called rarely - once per scene would be appropriate.
  static Set_Fog(enable: boolean, color: Vector3, start: number, end: number): void {
    // Set global states
    DX8Wrapper.FogEnable = enable
    DX8Wrapper.FogColor = DX8Wrapper.Convert_Color_Vector3_float(color, 0)

    // Invalidate the current shader (since the renderstates set by the shader
    // depend on the global fog settings as well as the actual shader settings)
    ShaderClass.Invalidate()

    // Set renderstates which are not affected by the shader
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGSTART, FtoDW(start))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGEND, FtoDW(end))
  }
  static Get_Fog_Enable(): boolean { return DX8Wrapper.FogEnable }
  static Get_Fog_Color(): D3DCOLOR { return DX8Wrapper.FogColor }

  static Set_Ambient(color: Vector3): void {
    DX8Wrapper.Set_DX8_Render_State(D3DRS_AMBIENT, DX8Wrapper.Convert_Color_Vector3_float(color, 0))
  }

  static Set_Vertex_Shader(vertex_shader: number): void {
    DX8Wrapper._Get_D3D_Device8().SetVertexShader(vertex_shader)
  }
  static Set_Pixel_Shader(pixel_shader: number): void {
    // may be incorrect if shaders are created and destroyed dynamically
    if (DX8Wrapper.Pixel_Shader === pixel_shader) return
    DX8Wrapper.Pixel_Shader = pixel_shader
    DX8Wrapper._Get_D3D_Device8().SetPixelShader(pixel_shader)
  }

  /** Four numbers for each register. */
  static Set_Vertex_Shader_Constant(reg: number, data: Float32Array, count: number): void {
    if (Remember(Vertex_Shader_Constants, reg, data, count)) DX8Wrapper._Get_D3D_Device8().SetVertexShaderConstant(reg, data, count)
  }
  static Set_Pixel_Shader_Constant(reg: number, data: Float32Array, count: number): void {
    if (Remember(Pixel_Shader_Constants, reg, data, count)) DX8Wrapper._Get_D3D_Device8().SetPixelShaderConstant(reg, data, count)
  }

  // Converts a linear gamma ramp to one that is controlled by:
  // Gamma - controls the curvature of the middle of the curve
  // Bright - controls the minimum value of the curve
  // Contrast - controls the difference between the maximum and the minimum of the curve
  static Set_Gamma(gamma: number, bright: number, contrast: number, calibrate = true, uselimit = true): void {
    const bound = (x: number, min: number, max: number): number => Math.max(min, Math.min(max, x))
    gamma = bound(gamma, 0.6, 6)
    bright = bound(bright, -0.5, 0.5)
    contrast = bound(contrast, 0.5, 2)

    // IML: I'm not really sure what the intent of the 'limit' variable is. It does not produce useful results for my purposes.
    const limit = uselimit ? ((contrast - 1) / 2) * contrast : 0

    // HY - arrived at this equation after much trial and error.
    const ramp = new D3DGAMMARAMP()
    for (let i = 0; i < 256; i++) {
      const x = gm_powf(Math.fround(bound(i / 256 - limit, 0, 1)), Math.fround(1 / gamma))
      ramp.red[i] = ramp.green[i] = ramp.blue[i] = bound(contrast * x + bright, 0, 1) * 65535
    }
    DX8Wrapper._Get_D3D_Device8().SetGammaRamp(calibrate ? D3DSGR_CALIBRATE : D3DSGR_NO_CALIBRATION, ramp)
  }

  // ---- drawing

  static _Enable_Triangle_Draw(enable: boolean): void { DX8Wrapper._EnableTriangleDraw = enable }
  static _Is_Triangle_Draw_Enabled(): boolean { return DX8Wrapper._EnableTriangleDraw }

  /** buffer_type is the vertex buffer's: the vertices of a sorting one are drawn later, from the back to the front. */
  static Draw_Triangles(buffer_type: number, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    if (buffer_type === BUFFER_TYPE_SORTING || buffer_type === BUFFER_TYPE_DYNAMIC_SORTING) {
      SortingRendererClass.Insert_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index, polygon_count, min_vertex_index, vertex_count)
    } else DX8Wrapper.Draw(D3DPT_TRIANGLELIST, start_index, polygon_count, min_vertex_index, vertex_count)
  }
  static Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    DX8Wrapper.Draw(D3DPT_TRIANGLELIST, start_index, polygon_count, min_vertex_index, vertex_count)
  }
  static Draw_Strip(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    DX8Wrapper.Draw(D3DPT_TRIANGLESTRIP, start_index, polygon_count, min_vertex_index, vertex_count)
  }

  static Draw(primitive_type: D3DPRIMITIVETYPE, start_index: number, polygon_count: number, min_vertex_index = 0, vertex_count = 0): void {
    DX8Wrapper.Apply_Render_State_Changes()

    // Debug feature to disable triangle drawing...
    if (!DX8Wrapper._EnableTriangleDraw) return

    const type = render_state.vertex_buffer_types[0]
    if (vertex_count < 3) {
      min_vertex_index = 0
      if (type === BUFFER_TYPE_DX8 || type === BUFFER_TYPE_SORTING) {
        vertex_count = render_state.vertex_buffers[0]!.Get_Vertex_Count() - render_state.index_base_offset - render_state.vba_offset - min_vertex_index
      } else if (type === BUFFER_TYPE_DYNAMIC_DX8 || type === BUFFER_TYPE_DYNAMIC_SORTING) vertex_count = render_state.vba_count
    }

    // VB and IB must of same type (sorting or dx8)
    const sorting = type === BUFFER_TYPE_SORTING || type === BUFFER_TYPE_DYNAMIC_SORTING
    const index_type = render_state.index_buffer_type
    if (type === BUFFER_TYPE_INVALID || index_type === BUFFER_TYPE_INVALID || sorting !== (index_type === BUFFER_TYPE_SORTING || index_type === BUFFER_TYPE_DYNAMIC_SORTING)) return
    if (sorting) DX8Wrapper.Draw_Sorting_IB_VB(primitive_type, start_index, polygon_count, min_vertex_index, vertex_count)
    else {
      DX8Wrapper._Get_D3D_Device8().DrawIndexedPrimitive(primitive_type, min_vertex_index, vertex_count, start_index + render_state.iba_offset, polygon_count)
      Debug_Statistics.Record_DX8_Polys_And_Vertices(polygon_count, vertex_count)
    }
  }

  /** The special case of rendering polygons from sorting index and vertex buffers: they are copied into the dynamic ones. */
  private static Draw_Sorting_IB_VB(primitive_type: D3DPRIMITIVETYPE, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    const { vertex_buffers: [vertex_buffer], index_buffer } = render_state
    if (!(vertex_buffer instanceof SortingVertexBufferClass) || !(index_buffer instanceof SortingIndexBufferClass)) return
    const device = DX8Wrapper._Get_D3D_Device8()

    // Fill dynamic vertex buffer with sorting vertex buffer vertices
    const dyn_vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, vertex_count)
    const stride = dyn_vb_access.FVF_Info().Get_FVF_Size()
    {
      const lock = new DynamicVBAccessClass_WriteLockClass(dyn_vb_access)
      const dest = lock.Get_Formatted_Vertex_Array()
      const src = (stride * (render_state.vba_offset + render_state.index_base_offset + min_vertex_index)) >> 2
      dest.u32.set(vertex_buffer.VertexBuffer.u32.subarray(src, src + ((stride * vertex_count) >> 2)), dest.offset >> 2)
      lock.destroy()
    }
    const dynamic_vertex_buffer = dyn_vb_access.VertexBuffer as DX8VertexBufferClass
    device.SetStreamSource(0, dynamic_vertex_buffer.Get_DX8_Vertex_Buffer(), stride)
    // If using FVF format VB, set the FVF as vertex shader (may not be needed here KM)
    device.SetVertexShader(dyn_vb_access.FVF_Info().Get_FVF())

    const index_count = primitive_type === D3DPT_TRIANGLELIST ? polygon_count * 3 : polygon_count + 2

    // Fill dynamic index buffer with sorting index buffer vertices
    const dyn_ib_access = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, index_count)
    {
      const lock = new DynamicIBAccessClass_WriteLockClass(dyn_ib_access)
      const { u16: dest, offset } = lock.Get_Index_Array()
      const src = index_buffer.index_buffer.u16
      for (let i = 0, to = offset >> 1, from = render_state.iba_offset + start_index; i < index_count; ++i) dest[to++] = src[from++]! - min_vertex_index
      lock.destroy()
    }
    device.SetIndices((dyn_ib_access.IndexBuffer as DX8IndexBufferClass).Get_DX8_Index_Buffer(), dyn_vb_access.VertexBufferOffset)

    // The C++ draws a list also where it was asked for a strip. Nobody asks.
    device.DrawIndexedPrimitive(D3DPT_TRIANGLELIST, 0, vertex_count, dyn_ib_access.IndexBufferOffset, polygon_count)
    Debug_Statistics.Record_DX8_Polys_And_Vertices(polygon_count, vertex_count)

    dyn_ib_access.destroy()
    dyn_vb_access.destroy()
  }

  /** Apply deferred render state changes (will be called automatically by Draw...) */
  static Apply_Render_State_Changes(): void {
    if (!render_state_changed) return
    const changed = render_state_changed
    const device = DX8Wrapper._Get_D3D_Device8()
    if (changed & SHADER_CHANGED) render_state.shader.Apply()

    const max = DX8Wrapper.CurrentCaps!.Get_Max_Textures_Per_Pass()
    for (let i = 0; i < max; ++i) {
      if (!(changed & (TEXTURE0_CHANGED << i))) continue
      const texture = render_state.Textures[i]
      if (texture) texture.Apply(i)
      else TextureBaseClass.Apply_Null(i)
    }

    if (changed & MATERIAL_CHANGED) {
      if (render_state.material) render_state.material.Apply()
      else VertexMaterialClass.Apply_Null()
    }

    if (changed & LIGHTS_CHANGED) {
      for (let index = 0; index < 4; ++index) {
        if (changed & (LIGHT0_CHANGED << index)) DX8Wrapper.Set_DX8_Light(index, render_state.LightEnable[index] ? render_state.Lights[index]! : null)
      }
    }

    if (changed & WORLD_CHANGED) DX8Wrapper._Set_DX8_Transform(D3DTS_WORLD, render_state.world)
    if (changed & VIEW_CHANGED) DX8Wrapper._Set_DX8_Transform(D3DTS_VIEW, render_state.view)
    if (changed & VERTEX_BUFFER_CHANGED) {
      for (let i = 0; i < MAX_VERTEX_STREAMS; ++i) {
        const buffer = render_state.vertex_buffers[i]
        if (buffer instanceof DX8VertexBufferClass) {
          device.SetStreamSource(i, buffer.Get_DX8_Vertex_Buffer(), buffer.FVF_Info().Get_FVF_Size())
          // If the VB format is FVF, set the FVF as a vertex shader
          const fvf = buffer.FVF_Info().Get_FVF()
          if (fvf !== 0) DX8Wrapper.Set_Vertex_Shader(fvf)
        } else if (!buffer) device.SetStreamSource(i, null, 0)
      }
    }
    if (changed & INDEX_BUFFER_CHANGED) {
      const buffer = render_state.index_buffer
      if (buffer instanceof DX8IndexBufferClass) device.SetIndices(buffer.Get_DX8_Index_Buffer(), render_state.index_base_offset + render_state.vba_offset)
      else if (!buffer) device.SetIndices(null, 0)
    }

    render_state_changed &= WORLD_IDENTITY | VIEW_IDENTITY
  }

  // ---- textures and surfaces

  /** mip_level_count is MIP_LEVELS_... null if the graphics card cannot draw into this format. */
  static _Create_DX8_Texture(width: number, height: number, format: WW3DFormat, mip_level_count: number, pool: D3DPOOL = D3DPOOL_MANAGED, rendertarget = false): IDirect3DTexture8 | null {
    const texture = ref<IDirect3DTexture8 | null>(null)
    Retry_If_Out_Of_Memory(() =>
      D3DXCreateTexture(DX8Wrapper._Get_D3D_Device8(), width, height, mip_level_count, rendertarget ? D3DUSAGE_RENDERTARGET : 0, WW3DFormat_To_D3DFormat(format), pool, texture))
    return texture.value
  }

  static _Create_DX8_Texture_IDirect3DSurface8_MipCountType(surface: IDirect3DSurface8, mip_level_count: number): IDirect3DTexture8 | null {
    // This function will create a texture with a different (but similar) format if the surface is
    // not in a supported texture format.
    surface.GetDesc(surface_desc)
    const texture = DX8Wrapper._Create_DX8_Texture(surface_desc.Width, surface_desc.Height, D3DFormat_To_WW3DFormat(surface_desc.Format), mip_level_count)
    if (!texture) return null

    // Copy the surface to the texture
    const tex_surface = ref<IDirect3DSurface8 | null>(null)
    texture.GetSurfaceLevel(0, tex_surface)
    D3DXLoadSurfaceFromSurface(tex_surface.value!, null, null, surface, null, null, D3DX_FILTER_BOX, 0)
    tex_surface.value!.Release()

    // Create mipmaps if needed
    if (mip_level_count !== MIP_LEVELS_1) D3DXFilterTexture(texture, null, 0, D3DX_FILTER_BOX)
    return texture
  }

  /** The C++ counts one reference too many, so that the texture never goes: the reference repaired that. */
  static _Create_DX8_ZTexture(width: number, height: number, zformat: WW3DZFormat, mip_level_count: number, pool: D3DPOOL = D3DPOOL_MANAGED): IDirect3DTexture8 | null {
    const texture = ref<IDirect3DTexture8 | null>(null)
    Retry_If_Out_Of_Memory(() =>
      DX8Wrapper._Get_D3D_Device8().CreateTexture(width, height, mip_level_count, D3DUSAGE_DEPTHSTENCIL, WW3DZFormat_To_D3DFormat(zformat), pool, texture))
    return texture.value
  }

  static _Create_DX8_Surface(width: number, height: number, format: WW3DFormat): IDirect3DSurface8 {
    const surface = ref<IDirect3DSurface8 | null>(null)
    DX8Wrapper._Get_D3D_Device8().CreateImageSurface(width, height, WW3DFormat_To_D3DFormat(format), surface)
    return surface.value!
  }

  /** What is on the screen. */
  static _Get_DX8_Front_Buffer(): IDirect3DSurface8 {
    const mode = new D3DDISPLAYMODE()
    DX8Wrapper._Get_D3D_Device8().GetDisplayMode(mode)
    const fb = ref<IDirect3DSurface8 | null>(null)
    DX8Wrapper._Get_D3D_Device8().CreateImageSurface(mode.Width, mode.Height, D3DFMT_A8R8G8B8, fb)
    DX8Wrapper._Get_D3D_Device8().GetFrontBuffer(fb.value!)
    return fb.value!
  }

  static _Get_DX8_Back_Buffer(num = 0): SurfaceClass | null {
    const bb = ref<IDirect3DSurface8 | null>(null)
    DX8Wrapper._Get_D3D_Device8().GetBackBuffer(num, D3DBACKBUFFER_TYPE_MONO, bb)
    if (!bb.value) return null
    const surf = new SurfaceClass(bb.value)
    bb.value.Release()
    return surf
  }

  static _Copy_DX8_Rects(pSourceSurface: IDirect3DSurface8, pSourceRectsArray: readonly RECT[] | null, cRects: number, pDestinationSurface: IDirect3DSurface8, pDestPointsArray: readonly POINT[] | null): void {
    DX8Wrapper._Get_D3D_Device8().CopyRects(pSourceSurface, pSourceRectsArray, cRects, pDestinationSurface, pDestPointsArray)
  }

  // ---- pictures that are drawn into a texture

  /** A square whose side is a power of two, the smaller of width and height rounded up. */
  private static Render_Target_Size(width: number, height: number): number {
    const { MaxTextureWidth, MaxTextureHeight } = DX8Wrapper.Get_Current_Caps().Get_DX8_Caps()
    return Math.min(Find_POT(height > 0 && height < width ? height : width), MaxTextureWidth, MaxTextureHeight)
  }

  /** If render target format is WW3D_FORMAT_UNKNOWN, current display format is used. */
  static Create_Render_Target(width: number, height: number, format: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN): TextureClass | null {
    // Use the current display format if format isn't specified
    if (format === WW3DFormat.WW3D_FORMAT_UNKNOWN) {
      const mode = new D3DDISPLAYMODE()
      DX8Wrapper._Get_D3D_Device8().GetDisplayMode(mode)
      format = D3DFormat_To_WW3DFormat(mode.Format)
    }

    // If render target format isn't supported return NULL
    if (!DX8Wrapper.Get_Current_Caps().Support_Render_To_Texture_Format(format)) return null

    const size = DX8Wrapper.Render_Target_Size(width, height)
    const tex = new TextureClass(size, size, format, MIP_LEVELS_1, D3DPOOL_DEFAULT, true)
    if (tex.Peek_D3D_Base_Texture()) return tex
    tex.Release_Ref()
    return null
  }

  static Set_Render_Target_With_Z(texture: TextureClass, ztexture: ZTextureClass | null = null): void {
    const d3d_surf = texture.Get_D3D_Surface_Level()!
    if (ztexture) {
      const d3d_zbuf = ztexture.Get_D3D_Surface_Level()!
      DX8Wrapper.Set_Render_Target_IDirect3DSurface8_IDirect3DSurface8(d3d_surf, d3d_zbuf)
      d3d_zbuf.Release()
    } else DX8Wrapper.Set_Render_Target(d3d_surf, true)
    d3d_surf.Release()
  }

  /** null is the screen. */
  static Set_Render_Target(render_target: IDirect3DSurface8 | null, use_default_depth_buffer = false): void {
    if (DX8Wrapper.Is_Other_Target(render_target)) {
      DX8Wrapper.CurrentRenderTarget = render_target
      render_target.AddRef()
      DX8Wrapper._Get_D3D_Device8().SetRenderTarget(render_target, use_default_depth_buffer ? DX8Wrapper.DefaultDepthBuffer : null)
    }
  }

  static Set_Render_Target_IDirect3DSurface8_IDirect3DSurface8(render_target: IDirect3DSurface8 | null, depth_buffer: IDirect3DSurface8): void {
    if (DX8Wrapper.Is_Other_Target(render_target)) {
      DX8Wrapper.CurrentRenderTarget = render_target
      DX8Wrapper.CurrentDepthBuffer = depth_buffer
      render_target.AddRef()
      depth_buffer.AddRef()
      DX8Wrapper._Get_D3D_Device8().SetRenderTarget(render_target, depth_buffer)
    }
  }

  /** The common part of both: goes back to the screen if it is meant, and otherwise says whether the target changes, and remembers the screen. */
  private static Is_Other_Target(render_target: IDirect3DSurface8 | null): render_target is IDirect3DSurface8 {
    const device = DX8Wrapper._Get_D3D_Device8()
    const back = render_target === null || render_target === DX8Wrapper.DefaultRenderTarget
    if (!back && render_target === DX8Wrapper.CurrentRenderTarget) return false

    if (back) {
      // Restore the default render target
      if (DX8Wrapper.DefaultRenderTarget) {
        device.SetRenderTarget(DX8Wrapper.DefaultRenderTarget, DX8Wrapper.DefaultDepthBuffer)
        DX8Wrapper.DefaultRenderTarget.Release()
        DX8Wrapper.DefaultRenderTarget = null
        DX8Wrapper.DefaultDepthBuffer?.Release()
        DX8Wrapper.DefaultDepthBuffer = null
      }
    } else {
      // We'll need the depth buffer later...
      const surface = ref<IDirect3DSurface8 | null>(null)
      if (!DX8Wrapper.DefaultDepthBuffer) {
        device.GetDepthStencilSurface(surface)
        DX8Wrapper.DefaultDepthBuffer = surface.value
      }
      if (!DX8Wrapper.DefaultRenderTarget) {
        device.GetRenderTarget(surface)
        DX8Wrapper.DefaultRenderTarget = surface.value
      }
    }

    // Release our hold on the "current" render target
    DX8Wrapper.CurrentRenderTarget?.Release()
    DX8Wrapper.CurrentRenderTarget = null
    DX8Wrapper.CurrentDepthBuffer?.Release()
    DX8Wrapper.CurrentDepthBuffer = null
    return !back
  }

  // ---- colours

  static Convert_Color(color: number): Vector4 {
    return new Vector4(((color >>> 16) & 255) / 255, ((color >>> 8) & 255) / 255, (color & 255) / 255, (color >>> 24) / 255)
  }
  /** Note: Color vector needs to be clamped to [0...1] range! */
  static Convert_Color_Vector3_float(color: Vector3, alpha: number): D3DCOLOR {
    return (((alpha * 255) << 24) | ((color.X * 255) << 16) | ((color.Y * 255) << 8) | (color.Z * 255)) >>> 0
  }
  static Convert_Color_Vector4(color: Vector4): D3DCOLOR {
    return (((color.W * 255) << 24) | ((color.X * 255) << 16) | ((color.Y * 255) << 8) | (color.Z * 255)) >>> 0
  }

  static Convert_Color_Clamp(color: Vector4): D3DCOLOR {
    const clamp = (x: number): number => Math.max(0, Math.min(1, x)) * 255
    return ((clamp(color.W) << 24) | (clamp(color.X) << 16) | (clamp(color.Y) << 8) | clamp(color.Z)) >>> 0
  }

}

/** 0 for a format that no screen has. */
function Bit_Depth(format: D3DFORMAT): number {
  switch (format) {
    case D3DFMT_R8G8B8:
    case D3DFMT_A8R8G8B8:
    case D3DFMT_X8R8G8B8: return 32
    case D3DFMT_A4R4G4B4:
    case D3DFMT_A1R5G5B5:
    case D3DFMT_X1R5G5B5:
    case D3DFMT_R5G6B5: return 16
    default: return 0
  }
}

/** False if the registers hold these numbers already. */
function Remember(constants: Float32Array, reg: number, data: Float32Array, count: number): boolean {
  let changed = false
  for (let i = 0, k = 4 * reg; i < 4 * count; i++, k++) {
    if (constants[k] === data[i]) continue
    constants[k] = data[i]!
    changed = true
  }
  return changed
}
