// Direct3D 8 on WebGL 2: the device behind src/engine/d3d8.ts. installDirect3D puts it in before the engine starts.
//
// A call of the C++ only notes what it says. A draw looks at what has changed since the last one, and only that goes to WebGL: d3d8shaders.ts makes the program of a new
// combination of states, and each program knows which of its uniforms are out of date. Everything is drawn into textures whose first row is the upper one, as in
// Direct3D; Present turns the picture over into the canvas.

import {
  type BOOL, D3D8, D3DBLENDOP_ADD, D3DBLENDOP_MAX, D3DBLENDOP_MIN, D3DBLENDOP_REVSUBTRACT, D3DBLENDOP_SUBTRACT, D3DBLEND_BOTHINVSRCALPHA, D3DBLEND_BOTHSRCALPHA, D3DBLEND_DESTALPHA,
  D3DBLEND_DESTCOLOR, D3DBLEND_INVDESTALPHA, D3DBLEND_INVDESTCOLOR, D3DBLEND_INVSRCALPHA, D3DBLEND_INVSRCCOLOR, D3DBLEND_ONE, D3DBLEND_SRCALPHA, D3DBLEND_SRCALPHASAT,
  D3DBLEND_SRCCOLOR, D3DBLEND_ZERO, D3DCAPS2_CANMANAGERESOURCE, D3DCAPS2_CANRENDERWINDOWED, D3DCAPS2_DYNAMICTEXTURES, D3DCAPS2_FULLSCREENGAMMA, type D3DCAPS8, D3DCLEAR_STENCIL,
  D3DCLEAR_TARGET, D3DCLEAR_ZBUFFER, D3DCMP_ALWAYS, D3DCMP_LESSEQUAL, type D3DCOLOR, D3DCOLORWRITEENABLE_ALPHA, D3DCULL_CCW, D3DCULL_CW, D3DCULL_NONE, D3DCURSORCAPS_COLOR, D3DDEVCAPS_DRAWPRIMITIVES2,
  D3DDEVCAPS_DRAWPRIMITIVES2EX, D3DDEVCAPS_DRAWPRIMTLVERTEX, D3DDEVCAPS_EXECUTESYSTEMMEMORY, D3DDEVCAPS_EXECUTEVIDEOMEMORY, D3DDEVCAPS_HWRASTERIZATION,
  D3DDEVCAPS_HWTRANSFORMANDLIGHT, D3DDEVCAPS_PUREDEVICE, D3DDEVCAPS_TEXTUREVIDEOMEMORY, D3DDEVCAPS_TLVERTEXSYSTEMMEMORY, D3DDEVCAPS_TLVERTEXVIDEOMEMORY, D3DDEVTYPE_HAL,
  type D3DDISPLAYMODE, D3DERR_DEVICELOST, D3DERR_DEVICENOTRESET, D3DERR_INVALIDCALL, D3DERR_NOTAVAILABLE, D3DFILL_POINT, D3DFILL_SOLID, D3DFMT_A1R5G5B5, D3DFMT_A4R4G4B4,
  D3DFMT_A8R8G8B8, D3DFMT_D16, D3DFMT_D24S8, D3DFMT_D24X8, D3DFMT_R5G6B5, D3DFMT_R8G8B8, D3DFMT_X1R5G5B5, D3DFMT_X4R4G4B4, D3DFMT_X8R8G8B8, D3DFOG_NONE, type D3DFORMAT,
  D3DFVFCAPS_PSIZE, D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_POSITION_MASK, D3DFVF_PSIZE, D3DFVF_RESERVED0, D3DFVF_SPECULAR, D3DFVF_XYZ, D3DFVF_XYZRHW, type D3DADAPTER_IDENTIFIER8,
  type D3DGAMMARAMP, D3DLIGHT8, D3DLIGHT_DIRECTIONAL, D3DLIGHT_POINT, D3DLIGHT_SPOT, type D3DMATRIX, D3DMATERIAL8, D3DMCS_COLOR1, D3DMCS_COLOR2, D3DMCS_MATERIAL, D3DPOINTER,
  type D3DPOOL, D3DPOOL_DEFAULT, D3DPOOL_SYSTEMMEM, D3DPS_VERSION, D3DPT_LINELIST, D3DPT_LINESTRIP, D3DPT_POINTLIST, D3DPT_TRIANGLEFAN, D3DPT_TRIANGLELIST, D3DPT_TRIANGLESTRIP,
  D3DPRESENT_INTERVAL_IMMEDIATE, D3DPRESENT_INTERVAL_ONE, type D3DPRESENT_PARAMETERS, type D3DRECT, D3DRS_ALPHABLENDENABLE, D3DRS_ALPHAFUNC, D3DRS_ALPHAREF, D3DRS_ALPHATESTENABLE,
  D3DRS_AMBIENT, D3DRS_AMBIENTMATERIALSOURCE, D3DRS_BLENDOP, D3DRS_CLIPPING, D3DRS_COLORVERTEX, D3DRS_COLORWRITEENABLE, D3DRS_CULLMODE, D3DRS_DESTBLEND,
  D3DRS_DIFFUSEMATERIALSOURCE, D3DRS_EMISSIVEMATERIALSOURCE, D3DRS_FILLMODE, D3DRS_FOGCOLOR, D3DRS_FOGDENSITY, D3DRS_FOGENABLE, D3DRS_FOGEND, D3DRS_FOGSTART, D3DRS_FOGTABLEMODE,
  D3DRS_FOGVERTEXMODE, D3DRS_LASTPIXEL, D3DRS_LIGHTING, D3DRS_LOCALVIEWER, D3DRS_MULTISAMPLEANTIALIAS, D3DRS_MULTISAMPLEMASK, D3DRS_NORMALIZENORMALS, D3DRS_POINTSCALEENABLE,
  D3DRS_POINTSCALE_A, D3DRS_POINTSCALE_B, D3DRS_POINTSCALE_C, D3DRS_POINTSIZE, D3DRS_POINTSIZE_MAX, D3DRS_POINTSIZE_MIN, D3DRS_POINTSPRITEENABLE, D3DRS_RANGEFOGENABLE,
  D3DRS_SHADEMODE, D3DRS_SPECULARENABLE, D3DRS_SPECULARMATERIALSOURCE, D3DRS_SRCBLEND, D3DRS_STENCILENABLE, D3DRS_STENCILFAIL, D3DRS_STENCILFUNC, D3DRS_STENCILMASK,
  D3DRS_STENCILPASS, D3DRS_STENCILREF, D3DRS_STENCILWRITEMASK, D3DRS_STENCILZFAIL, D3DRS_TEXTUREFACTOR, D3DRS_ZBIAS, D3DRS_ZENABLE, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE,
  type D3DRESOURCETYPE, D3DRTYPE_SURFACE, D3DSHADE_FLAT, D3DSHADE_GOURAUD, D3DSTENCILOP_KEEP, D3DTADDRESS_MIRROR, D3DTADDRESS_WRAP, D3DTA_CURRENT, D3DTA_TEMP, D3DTA_TEXTURE,
  D3DTEXF_ANISOTROPIC, D3DTEXF_LINEAR, D3DTEXF_NONE, D3DTEXF_POINT, D3DTOP_DISABLE, D3DTOP_MODULATE, D3DTOP_PREMODULATE, D3DTOP_SELECTARG1, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV,
  D3DTSS_ADDRESSW, D3DTSS_ALPHAARG0, D3DTSS_ALPHAARG1, D3DTSS_ALPHAARG2, D3DTSS_ALPHAOP, D3DTSS_BUMPENVLOFFSET, D3DTSS_BUMPENVLSCALE, D3DTSS_BUMPENVMAT00, D3DTSS_COLORARG0,
  D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTSS_MAGFILTER, D3DTSS_MAXANISOTROPY, D3DTSS_MAXMIPLEVEL, D3DTSS_MINFILTER, D3DTSS_MIPFILTER, D3DTSS_MIPMAPLODBIAS,
  D3DTSS_RESULTARG, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_PROJECTION, D3DTS_TEXTURE0, D3DTS_VIEW, D3DTS_WORLD, D3DTTFF_PROJECTED, D3DUSAGE_DEPTHSTENCIL,
  D3DUSAGE_RENDERTARGET, D3DVIEWPORT8, D3DVS_VERSION, D3D_OK, DWtoF, FtoDW, type HRESULT, type IDirect3D8, type IDirect3DBaseTexture8, type IDirect3DCubeTexture8,
  type IDirect3DDevice8, type IDirect3DIndexBuffer8, type IDirect3DSurface8, type IDirect3DTexture8, type IDirect3DVertexBuffer8, type IDirect3DVolumeTexture8, type POINT,
  type RECT,
} from '../engine/d3d8.ts'
import { formatInfo } from '../engine/d3dformat.ts'
import type { Ref } from '../engine/ref.ts'
import { type PixelShader, pixelShader, type VertexShader, vertexShader } from './d3d8asm.ts'
import { Card, CubeTexture, depthFormat, type GL, isTextureFormat, IndexBuffer, PlaneTexture, Stream, Surface, type Texture, VertexArray, VertexBuffer, VolumeTexture } from './d3d8resources.ts'
import { BLURS } from './larger.ts'
import { hearOfProgram } from './newprograms.ts'
import {
  AIR, ALPHAFUNC_SHIFT, AMBIENT_SHIFT, COUNT_SHIFT, DIFFUSE, DIFFUSE_SHIFT, DIRECTIONAL_SHIFT, EMISSIVE_SHIFT, fixedPixel, fixedStages, fixedVertex, FLAT, FOG, FOGTABLE_SHIFT,
  FOGVERTEX_SHIFT, GENERATE_SHIFT, KEY, LIGHTING, LIGHT_VECTORS, LOCALVIEWER, LODBIAS, NORMAL, NORMALIZE, POINTS, POINTSCALE, POINT_SHIFT, POSITION, PROJECTED, PSIZE, RANGEFOG,
  RESULT_TEMP, samples, SPECULAR, SPECULAR_COLOR, SPECULAR_SHIFT, SPOT_SHIFT, SPRITE, STAGES, stageWord, TEXCOORD0, texcoordSizes, TEXTURE_SHIFT, WFOG,
} from './d3d8shaders.ts'

export interface Screen {
  canvas: OffscreenCanvas | HTMLCanvasElement
  /** A picture is complete and stands in the canvas. */
  present(): void
  /** The sizes that the game offers to choose from, and the one that the screen has. */
  modes?: readonly { Width: number; Height: number }[]
  desktop?: { Width: number; Height: number }
  /** The browser has taken the graphics card away, or given it back. */
  lost?(isLost: boolean): void
  /** The pointer of the mouse as r, g, b, a, or null for none; the page shows it. */
  cursor?(picture: { width: number; height: number; pixels: Uint8ClampedArray; x: number; y: number } | null): void
}

export function installDirect3D(screen: Screen): void {
  D3D8.Direct3DCreate8 = () => new Direct3D8(screen)
}

const MODES = [[640, 480], [800, 600], [1024, 768], [1280, 720], [1280, 1024], [1366, 768], [1440, 900], [1600, 900], [1680, 1050], [1920, 1080], [1920, 1200], [2560, 1440], [3840, 2160]]
  .map(([Width, Height]) => ({ Width: Width!, Height: Height! }))

/** What can be drawn into */
const TARGETS: readonly D3DFORMAT[] = [D3DFMT_A8R8G8B8, D3DFMT_X8R8G8B8, D3DFMT_R5G6B5, D3DFMT_A1R5G5B5, D3DFMT_X1R5G5B5, D3DFMT_A4R4G4B4, D3DFMT_X4R4G4B4]

/** The name that WebGL gives the graphics card. Chrome and Safari tell it only through an extension, and Firefox warns of that one. */
export function graphicsOf(canvas: OffscreenCanvas | undefined): string {
  const gl = canvas?.getContext('webgl2')
  if (!gl) return ''
  const name = String(gl.getParameter(gl.RENDERER))
  const hidden = name.startsWith('WebKit') ? gl.getExtension('WEBGL_debug_renderer_info') : null
  return `${hidden ? gl.getParameter(hidden.UNMASKED_RENDERER_WEBGL) : name}, ${gl.getParameter(gl.VERSION)}`
}

export class Direct3D8 implements IDirect3D8 {
  private refs = 1
  declare readonly screen: Screen
  declare readonly gl: GL

  /** With `gl` null it is that of d3d8record.ts, which has no card. */
  constructor(screen: Screen, gl: GL | null | undefined = screen.canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' }) as GL | null ?? undefined) {
    this.screen = screen
    if (gl === undefined) throw new Error('WebGL 2 is not available')
    this.gl = gl!
  }
  AddRef(): number { return ++this.refs }
  Release(): number { return --this.refs }

  private get modes(): readonly { Width: number; Height: number }[] { return this.screen.modes ?? MODES }
  GetAdapterCount(): number { return 1 }
  GetAdapterIdentifier(_Adapter: number, _Flags: number, pIdentifier: D3DADAPTER_IDENTIFIER8): HRESULT {
    pIdentifier.Driver = 'WebGL'
    pIdentifier.Description = 'WebGL 2'
    pIdentifier.DriverVersion.LowPart = pIdentifier.DriverVersion.HighPart = 0
    pIdentifier.VendorId = pIdentifier.DeviceId = pIdentifier.SubSysId = pIdentifier.Revision = 0
    pIdentifier.WHQLLevel = 0
    return D3D_OK
  }
  GetAdapterModeCount(_Adapter: number): number { return this.modes.length }
  EnumAdapterModes(_Adapter: number, Mode: number, pMode: D3DDISPLAYMODE): HRESULT {
    const mode = this.modes[Mode]
    if (!mode) return D3DERR_INVALIDCALL
    pMode.Width = mode.Width
    pMode.Height = mode.Height
    pMode.RefreshRate = 60
    pMode.Format = D3DFMT_X8R8G8B8
    return D3D_OK
  }
  GetAdapterDisplayMode(_Adapter: number, pMode: D3DDISPLAYMODE): HRESULT {
    const { Width, Height } = this.screen.desktop ?? this.modes[this.modes.length - 1]!
    pMode.Width = Width
    pMode.Height = Height
    pMode.RefreshRate = 60
    pMode.Format = D3DFMT_X8R8G8B8
    return D3D_OK
  }
  CheckDeviceType(_Adapter: number, _CheckType: number, DisplayFormat: D3DFORMAT, BackBufferFormat: D3DFORMAT, _Windowed: BOOL): HRESULT {
    return TARGETS.includes(DisplayFormat) && TARGETS.includes(BackBufferFormat) ? D3D_OK : D3DERR_NOTAVAILABLE
  }
  CheckDeviceFormat(_Adapter: number, _DeviceType: number, _AdapterFormat: D3DFORMAT, Usage: number, RType: D3DRESOURCETYPE, CheckFormat: D3DFORMAT): HRESULT {
    const depth = CheckFormat === D3DFMT_D16 || CheckFormat === D3DFMT_D24S8 || CheckFormat === D3DFMT_D24X8
    // A depth buffer is no texture here.
    if (Usage & D3DUSAGE_DEPTHSTENCIL) return depth && RType === D3DRTYPE_SURFACE ? D3D_OK : D3DERR_NOTAVAILABLE
    if (Usage & D3DUSAGE_RENDERTARGET) return TARGETS.includes(CheckFormat) ? D3D_OK : D3DERR_NOTAVAILABLE
    // No graphics card had textures with three bytes for a pixel, and SurfaceClass::DrawPixel cannot write into one.
    return CheckFormat === D3DFMT_R8G8B8 || !isTextureFormat(CheckFormat) ? D3DERR_NOTAVAILABLE : D3D_OK
  }
  CheckDepthStencilMatch(_Adapter: number, _DeviceType: number, _AdapterFormat: D3DFORMAT, RenderTargetFormat: D3DFORMAT, DepthStencilFormat: D3DFORMAT): HRESULT {
    return TARGETS.includes(RenderTargetFormat) && (DepthStencilFormat === D3DFMT_D16 || DepthStencilFormat === D3DFMT_D24S8 || DepthStencilFormat === D3DFMT_D24X8) ? D3D_OK : D3DERR_NOTAVAILABLE
  }

  GetDeviceCaps(_Adapter: number, _DeviceType: number, pCaps: D3DCAPS8): HRESULT {
    const { gl } = this
    const size = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    const max = anisotropy ? (gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) : 1
    const filters = 0x03030300 | (max > 1 ? 0x04000400 : 0)
    Object.assign(pCaps, {
      DeviceType: D3DDEVTYPE_HAL, AdapterOrdinal: 0, Caps: 0, Caps3: 0,
      Caps2: D3DCAPS2_FULLSCREENGAMMA | D3DCAPS2_CANRENDERWINDOWED | D3DCAPS2_CANMANAGERESOURCE | D3DCAPS2_DYNAMICTEXTURES,
      PresentationIntervals: (D3DPRESENT_INTERVAL_ONE | D3DPRESENT_INTERVAL_IMMEDIATE) >>> 0, CursorCaps: D3DCURSORCAPS_COLOR,
      DevCaps:
        D3DDEVCAPS_EXECUTESYSTEMMEMORY | D3DDEVCAPS_EXECUTEVIDEOMEMORY | D3DDEVCAPS_TLVERTEXSYSTEMMEMORY | D3DDEVCAPS_TLVERTEXVIDEOMEMORY | D3DDEVCAPS_TEXTUREVIDEOMEMORY |
        D3DDEVCAPS_DRAWPRIMTLVERTEX | D3DDEVCAPS_DRAWPRIMITIVES2 | D3DDEVCAPS_DRAWPRIMITIVES2EX | D3DDEVCAPS_HWTRANSFORMANDLIGHT | D3DDEVCAPS_HWRASTERIZATION | D3DDEVCAPS_PUREDEVICE,
      // masks: depth, the three ways to cull, colour writes, transformed vertices are clipped, D3DTA_TEMP, blend operations
      PrimitiveMiscCaps: 0x2 | 0x10 | 0x20 | 0x40 | 0x80 | 0x200 | 0x400 | 0x800,
      // depth test, fog of vertices and of pixels, bias of mip levels and of depth, fog by distance, anisotropy, fog by w and by z
      RasterCaps: 0x10 | 0x80 | 0x100 | 0x2000 | 0x4000 | 0x10000 | (max > 1 ? 0x20000 : 0) | 0x100000 | 0x200000,
      ZCmpCaps: 0xff, SrcBlendCaps: 0x1fff, DestBlendCaps: 0x1fff, AlphaCmpCaps: 0xff,
      ShadeCaps: 0x8 | 0x200 | 0x4000 | 0x80000,
      // perspective, alpha, projected, cubes, volumes, mip levels of all three
      TextureCaps: 0x1 | 0x4 | 0x400 | 0x800 | 0x2000 | 0x4000 | 0x8000 | 0x10000,
      TextureFilterCaps: filters, CubeTextureFilterCaps: filters, VolumeTextureFilterCaps: filters,
      // wrap, mirror, clamp, each direction on its own
      TextureAddressCaps: 0x1 | 0x2 | 0x4 | 0x10, VolumeTextureAddressCaps: 0x1 | 0x2 | 0x4 | 0x10,
      LineCaps: 0x1f, MaxTextureWidth: size, MaxTextureHeight: size, MaxVolumeExtent: 256, MaxTextureRepeat: 8192, MaxTextureAspectRatio: size, MaxAnisotropy: max, MaxVertexW: 1e10,
      GuardBandLeft: -32768, GuardBandTop: -32768, GuardBandRight: 32768, GuardBandBottom: 32768, ExtentsAdjust: 0, StencilCaps: 0xff,
      FVFCaps: 8 | D3DFVFCAPS_PSIZE,
      // all operations but D3DTOP_PREMODULATE
      TextureOpCaps: 0x3ffffff & ~(1 << (D3DTOP_PREMODULATE - 1)),
      MaxTextureBlendStages: STAGES, MaxSimultaneousTextures: STAGES,
      // coordinates that are made, sources of the material's colours, lights of all kinds, a viewer at a place
      VertexProcessingCaps: 0x1 | 0x2 | 0x8 | 0x10 | 0x20,
      MaxActiveLights: 8, MaxUserClipPlanes: 0, MaxVertexBlendMatrices: 0, MaxVertexBlendMatrixIndex: 0,
      MaxPointSize: Math.min(256, (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1]!),
      MaxPrimitiveCount: 0x555555, MaxVertexIndex: 0xffffff, MaxStreams: 16, MaxStreamStride: 255, VertexShaderVersion: D3DVS_VERSION(1, 1), MaxVertexShaderConst: 96,
      PixelShaderVersion: D3DPS_VERSION(1, 4), MaxPixelShaderValue: 1e10,
    } satisfies D3DCAPS8)
    return D3D_OK
  }

  CreateDevice(_Adapter: number, _DeviceType: number, _hFocusWindow: unknown, _BehaviorFlags: number, pPresentationParameters: D3DPRESENT_PARAMETERS, ppReturnedDeviceInterface: Ref<IDirect3DDevice8 | null>): HRESULT {
    ppReturnedDeviceInterface.value = new Device(this, pPresentationParameters)
    return D3D_OK
  }
}

// ---- programs

/** What the uniforms of a program hold. Each has a version that goes up when the state changes. */
const TRANSFORM = 0, LIGHT = 1, MATERIAL = 2, PLACEMENT = 3, SCREEN = 4, FOGRANGE = 5, FOGCOLOR = 6, POINTSIZE = 7, FACTOR = 8, BUMP = 9, BIAS = 10, ALPHAREF = 11, VERTEXCONSTANTS = 12,
  PIXELCONSTANTS = 13, TEXTUREMATRIX = 14
const GROUPS = TEXTUREMATRIX + STAGES
const NAMES = ['T', 'L', 'M', 'V', 'R', 'F', 'G', 'Z', 'K', 'B', 'Y', 'E', 'C', 'Q', ...Array.from({ length: STAGES }, (_, i) => `X${i}`)]

class Program {
  declare readonly key: Int32Array
  declare readonly program: WebGLProgram
  declare readonly groups: Uint8Array
  readonly locations: WebGLUniformLocation[] = []
  /** how many vectors of four each group takes, by group */
  readonly sizes = new Uint8Array(GROUPS)
  /** the version of each group that it has, by group */
  readonly seen = new Float64Array(GROUPS).fill(-1)
  /** a bit for each stage whose texture it reads */
  declare readonly textures: number

  constructor(gl: GL, key: Int32Array, program: WebGLProgram, textures: number) {
    this.key = key
    this.program = program
    this.textures = textures
    const groups: number[] = []
    for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number); i++) {
      const { name, size, type } = gl.getActiveUniform(program, i)!
      const plain = name.replace(/\[0\]$/, ''), location = gl.getUniformLocation(program, name)!
      const group = NAMES.indexOf(plain)
      if (group < 0) gl.uniform1i(location, Number(plain.slice(1)))
      else {
        groups.push(group)
        this.locations.push(location)
        this.sizes[group] = type === gl.FLOAT_VEC4 ? size : Math.ceil(size / 4)
      }
    }
    this.groups = Uint8Array.from(groups)
  }
}

// ---- vertices

interface Pointer { location: number; size: number; type: number; normalized: boolean; stream: number; offset: number }
/** How the vertices of an FVF or a shader lie with a certain stride */
interface Layout { id: number; pointers: Pointer[]; stride: number; streams: boolean; own: VertexArray }

interface Shader { handle: number; vertex: VertexShader | null; fvf: number }
/** Before the first SetVertexShader */
const NONE: Shader = { handle: 0, vertex: null, fvf: D3DFVF_XYZ }

const DIRTY_KEY = 1, DIRTY_BLEND = 2, DIRTY_DEPTH = 4, DIRTY_STENCIL = 8, DIRTY_CULL = 16, DIRTY_TARGET = 32, DIRTY_VIEWPORT = 64, DIRTY_LAYOUT = 128
const ALL_DIRTY = 255
/** `Device.depthRests` */
const DEPTH_RESTS = 60

/** What a render state touches: a part of WebGL's state, and a group of uniforms. */
const touched = new Uint8Array(256), touchedGroup = new Int8Array(256).fill(-1)
for (const state of [
  D3DRS_FOGENABLE, D3DRS_FOGTABLEMODE, D3DRS_FOGVERTEXMODE, D3DRS_RANGEFOGENABLE, D3DRS_SPECULARENABLE, D3DRS_SHADEMODE, D3DRS_ALPHATESTENABLE, D3DRS_ALPHAFUNC, D3DRS_LIGHTING,
  D3DRS_COLORVERTEX, D3DRS_LOCALVIEWER, D3DRS_NORMALIZENORMALS, D3DRS_DIFFUSEMATERIALSOURCE, D3DRS_SPECULARMATERIALSOURCE, D3DRS_AMBIENTMATERIALSOURCE, D3DRS_EMISSIVEMATERIALSOURCE,
  D3DRS_POINTSPRITEENABLE, D3DRS_POINTSCALEENABLE,
]) touched[state] = DIRTY_KEY
for (const state of [D3DRS_ALPHABLENDENABLE, D3DRS_SRCBLEND, D3DRS_DESTBLEND, D3DRS_BLENDOP, D3DRS_COLORWRITEENABLE]) touched[state] = DIRTY_BLEND
for (const state of [D3DRS_ZENABLE, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE]) touched[state] = DIRTY_DEPTH
for (const state of [
  D3DRS_STENCILENABLE, D3DRS_STENCILFAIL, D3DRS_STENCILFUNC, D3DRS_STENCILMASK, D3DRS_STENCILPASS, D3DRS_STENCILREF, D3DRS_STENCILWRITEMASK, D3DRS_STENCILZFAIL,
]) touched[state] = DIRTY_STENCIL
touched[D3DRS_CULLMODE] = DIRTY_CULL
touchedGroup[D3DRS_AMBIENT] = MATERIAL
touchedGroup[D3DRS_FOGSTART] = touchedGroup[D3DRS_FOGEND] = touchedGroup[D3DRS_FOGDENSITY] = FOGRANGE
touchedGroup[D3DRS_FOGCOLOR] = FOGCOLOR
touchedGroup[D3DRS_ALPHAREF] = ALPHAREF
touchedGroup[D3DRS_TEXTUREFACTOR] = FACTOR
touchedGroup[D3DRS_ZBIAS] = touchedGroup[D3DRS_COLORWRITEENABLE] = PLACEMENT
for (const state of [D3DRS_POINTSIZE, D3DRS_POINTSIZE_MIN, D3DRS_POINTSIZE_MAX, D3DRS_POINTSCALE_A, D3DRS_POINTSCALE_B, D3DRS_POINTSCALE_C]) touchedGroup[state] = POINTSIZE

/** How much nearer one step of D3DRS_ZBIAS is, twice because WebGL's depth goes from -1 to 1. The number is that of the reference's Direct3D. */
const ZBIAS = 2 * 0.000005

const same = (a: Float32Array, b: Float32Array, n: number): boolean => {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false
  return true
}

/** out = a * b for row vectors: a comes first. */
function multiply(out: Float32Array, a: Float32Array, b: Float32Array): void {
  for (let i = 0; i < 16; i += 4) {
    const x = a[i]!, y = a[i + 1]!, z = a[i + 2]!, w = a[i + 3]!
    out[i] = x * b[0]! + y * b[4]! + z * b[8]! + w * b[12]!
    out[i + 1] = x * b[1]! + y * b[5]! + z * b[9]! + w * b[13]!
    out[i + 2] = x * b[2]! + y * b[6]! + z * b[10]! + w * b[14]!
    out[i + 3] = x * b[3]! + y * b[7]! + z * b[11]! + w * b[15]!
  }
}

const identity = (): Float32Array => {
  const m = new Float32Array(16)
  m[0] = m[5] = m[10] = m[15] = 1
  return m
}

function color(to: Float32Array, at: number, c: D3DCOLOR): void {
  to[at] = ((c >>> 16) & 255) / 255
  to[at + 1] = ((c >>> 8) & 255) / 255
  to[at + 2] = (c & 255) / 255
  to[at + 3] = (c >>> 24) / 255
}

/** What a device begins with. */
export function defaultStates(rs: Uint32Array, tss: Uint32Array, parameters: D3DPRESENT_PARAMETERS): void {
  rs.fill(0)
  const floats: [number, number][] = [[D3DRS_FOGEND, 1], [D3DRS_FOGDENSITY, 1], [D3DRS_POINTSIZE, 1], [D3DRS_POINTSIZE_MIN, 0], [D3DRS_POINTSIZE_MAX, 64], [D3DRS_POINTSCALE_A, 1]]
  for (const [state, value] of floats) rs[state] = FtoDW(value)
  const numbers: [number, number][] = [
    [D3DRS_ZENABLE, parameters.EnableAutoDepthStencil ? 1 : 0], [D3DRS_FILLMODE, D3DFILL_SOLID], [D3DRS_SHADEMODE, D3DSHADE_GOURAUD], [D3DRS_ZWRITEENABLE, 1], [D3DRS_LASTPIXEL, 1],
    [D3DRS_SRCBLEND, D3DBLEND_ONE], [D3DRS_DESTBLEND, D3DBLEND_ZERO], [D3DRS_CULLMODE, D3DCULL_CCW], [D3DRS_ZFUNC, D3DCMP_LESSEQUAL], [D3DRS_ALPHAFUNC, D3DCMP_ALWAYS],
    [D3DRS_STENCILFAIL, D3DSTENCILOP_KEEP], [D3DRS_STENCILZFAIL, D3DSTENCILOP_KEEP], [D3DRS_STENCILPASS, D3DSTENCILOP_KEEP], [D3DRS_STENCILFUNC, D3DCMP_ALWAYS],
    [D3DRS_STENCILMASK, 0xffffffff], [D3DRS_STENCILWRITEMASK, 0xffffffff], [D3DRS_TEXTUREFACTOR, 0xffffffff], [D3DRS_CLIPPING, 1], [D3DRS_LIGHTING, 1], [D3DRS_COLORVERTEX, 1],
    [D3DRS_LOCALVIEWER, 1], [D3DRS_DIFFUSEMATERIALSOURCE, D3DMCS_COLOR1], [D3DRS_SPECULARMATERIALSOURCE, D3DMCS_COLOR2], [D3DRS_MULTISAMPLEANTIALIAS, 1],
    [D3DRS_MULTISAMPLEMASK, 0xffffffff], [D3DRS_COLORWRITEENABLE, 15], [D3DRS_BLENDOP, D3DBLENDOP_ADD],
  ]
  for (const [state, value] of numbers) rs[state] = value
  for (let i = 0; i < STAGES; i++) {
    const at = 32 * i
    tss.fill(0, at, at + 32)
    tss[at + D3DTSS_COLOROP] = i ? D3DTOP_DISABLE : D3DTOP_MODULATE
    tss[at + D3DTSS_ALPHAOP] = i ? D3DTOP_DISABLE : D3DTOP_SELECTARG1
    tss[at + D3DTSS_COLORARG1] = tss[at + D3DTSS_ALPHAARG1] = D3DTA_TEXTURE
    for (const argument of [D3DTSS_COLORARG2, D3DTSS_ALPHAARG2, D3DTSS_COLORARG0, D3DTSS_ALPHAARG0, D3DTSS_RESULTARG]) tss[at + argument] = D3DTA_CURRENT
    tss[at + D3DTSS_TEXCOORDINDEX] = i
    tss[at + D3DTSS_ADDRESSU] = tss[at + D3DTSS_ADDRESSV] = tss[at + D3DTSS_ADDRESSW] = D3DTADDRESS_WRAP
    tss[at + D3DTSS_MAGFILTER] = tss[at + D3DTSS_MINFILTER] = D3DTEXF_POINT
    tss[at + D3DTSS_MAXANISOTROPY] = 1
  }
}

export const usable = (format: D3DFORMAT, usage: number): boolean => isTextureFormat(format) && !(usage & D3DUSAGE_DEPTHSTENCIL) && (!(usage & D3DUSAGE_RENDERTARGET) || TARGETS.includes(format))

export class Device implements IDirect3DDevice8 {
  declare readonly d3d: Direct3D8
  declare readonly gl: GL
  declare readonly card: Card
  declare readonly screen: Screen
  private refs = 1
  private lost = false

  // what the C++ has said
  private readonly rs = new Uint32Array(256)
  private readonly tss = new Uint32Array(32 * STAGES)
  private readonly textures: (Texture | null)[] = Array.from({ length: STAGES }, () => null)
  private readonly world = identity()
  private readonly view = identity()
  private readonly projection = identity()
  private readonly textureMatrices = Array.from({ length: STAGES }, identity)
  private readonly otherMatrices = new Map<number, Float32Array>()
  private readonly material = new D3DMATERIAL8()
  private readonly lights: { light: D3DLIGHT8; on: boolean }[] = []
  private readonly viewport = new D3DVIEWPORT8()
  private readonly vertexConstants = new Float32Array(96 * 4)
  private readonly pixelConstants = new Float32Array(8 * 4)
  private shader = NONE
  private pixel: { handle: number; shader: PixelShader } | null = null
  private readonly streams: { buffer: VertexBuffer | null; stride: number }[] = Array.from({ length: 16 }, () => ({ buffer: null, stride: 0 }))
  private indices: IndexBuffer | null = null
  private baseVertex = 0
  private declare backBuffer: Surface
  private backDepth: Surface | null = null
  private declare target: Surface
  private depth: Surface | null = null

  // the shaders that it made; a handle is odd, an FVF code even
  private readonly vertexShaders = new Map<number, Shader>()
  private readonly pixelShaders = new Map<number, PixelShader>()
  private readonly fvfs = new Map<number, Shader>()
  private nextHandle = 1

  // what WebGL has
  private dirty = ALL_DIRTY
  private samplersDirty = 0xff
  private readonly versions = new Float64Array(GROUPS)
  private readonly key = new Int32Array(KEY.WORDS)
  private readonly programs = new Map<number, Program[]>()
  private readonly halves = new Map<string, WebGLShader>()
  private program: Program | null = null
  private readonly bound: (WebGLTexture | null)[] = Array.from({ length: STAGES }, () => null)
  private unit = 0
  private readonly samplers = new Map<number, WebGLSampler>()
  private readonly boundSamplers: (WebGLSampler | null)[] = Array.from({ length: STAGES }, () => null)
  private readonly layouts = new Map<number, Layout[]>()
  private layoutCount = 0
  private layout: Layout | null = null
  private boundArray: VertexArray | null = null
  private declare readonly vertexStream: Stream
  private declare readonly indexStream: Stream
  private declare black: WebGLTexture
  private pointsNow = false
  private rhwNow = false
  private anisotropy: EXT_texture_filter_anisotropic | null = null
  private masks: OES_draw_buffers_indexed | null = null
  private hasDepth = false
  private hasStencil = false

  // on the way to the uniforms
  private readonly transform = new Float32Array(40)
  private readonly worldView = new Float32Array(16)
  private readonly product = new Float32Array(16)
  private readonly lightData = new Float32Array(8 * LIGHT_VECTORS * 4)
  private readonly small = new Float32Array(16 * 4)

  private gamma: { program: WebGLProgram; ramp: WebGLTexture; array: WebGLVertexArrayObject } | null = null
  private gammaRamp: Uint8Array | null = null
  private cursor: Parameters<NonNullable<Screen['cursor']>>[0] = null

  /** Counts since the last Present, and those of the picture before, for whoever measures. */
  counts = { draws: 0, triangles: 0, programs: 0 }

  constructor(d3d: Direct3D8, parameters: D3DPRESENT_PARAMETERS) {
    this.d3d = d3d
    this.gl = d3d.gl
    this.screen = d3d.screen
    this.card = new Card(d3d.gl)
    this.card.bindings = () => {
      this.bound[this.unit] = null
    }
    this.card.arrays = () => {
      this.boundArray = null
    }
    this.vertexStream = new Stream(this.card, false)
    this.indexStream = new Stream(this.card, true)
    const canvas = this.screen.canvas as EventTarget
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.lost = true
      this.screen.lost?.(true)
    })
    canvas.addEventListener('webglcontextrestored', () => {
      this.restore()
      this.screen.lost?.(false)
    })
    this.begin()
    this.setUp(parameters)
  }

  AddRef(): number { return ++this.refs }
  Release(): number { return --this.refs }

  /** What the device itself has on the card */
  private begin(): void {
    const { gl } = this
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1)
    this.anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    this.masks = gl.getExtension('OES_draw_buffers_indexed')
    // Flat shading takes the colour of the first corner.
    const provoking = gl.getExtension('WEBGL_provoking_vertex') as { provokingVertexWEBGL(mode: number): void; FIRST_VERTEX_CONVENTION_WEBGL: number } | null
    provoking?.provokingVertexWEBGL(provoking.FIRST_VERTEX_CONVENTION_WEBGL)
    this.black = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.black)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  }

  private restore(): void {
    this.card.extensions()
    for (const thing of this.card.live) thing.forget()
    this.vertexStream.name = this.indexStream.name = null
    this.programs.clear()
    this.halves.clear()
    this.coming.clear()
    this.samplers.clear()
    this.layouts.clear()
    this.program = this.layout = this.boundArray = this.gamma = this.parallel = null
    this.bound.fill(null)
    this.boundSamplers.fill(null)
    this.unit = 0
    this.begin()
    this.dirty = ALL_DIRTY
    this.samplersDirty = 0xff
    this.lost = false
    // The C++ makes its pictures anew when it hears of this.
    this.reset = true
  }
  private reset = false

  /** The screen and all states as they are at the start */
  private setUp(parameters: D3DPRESENT_PARAMETERS): void {
    const { canvas } = this.screen
    const width = parameters.BackBufferWidth || canvas.width, height = parameters.BackBufferHeight || canvas.height
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    parameters.BackBufferWidth = width
    parameters.BackBufferHeight = height
    parameters.BackBufferFormat ||= D3DFMT_X8R8G8B8
    for (const surface of [this.backBuffer, this.backDepth, this.target, this.depth]) surface?.Release()
    this.backBuffer = this.makeTarget(width, height, parameters.BackBufferFormat)
    this.backDepth = parameters.EnableAutoDepthStencil ? this.makeDepth(width, height, parameters.AutoDepthStencilFormat) : null
    this.isDepthSpared = false
    this.depthRests = 0
    this.target = this.backBuffer
    this.target.AddRef()
    this.depth = this.backDepth
    this.depth?.AddRef()

    defaultStates(this.rs, this.tss, parameters)
    for (let i = 0; i < STAGES; i++) this.SetTexture(i, null)
    for (const stream of this.streams) {
      stream.buffer?.Release()
      stream.buffer = null
    }
    this.indices?.Release()
    this.indices = null
    this.shader = NONE
    this.pixel = null
    this.vertexConstants.fill(0)
    this.pixelConstants.fill(0)
    this.lights.length = 0
    for (const matrix of [this.world, this.view, this.projection, ...this.textureMatrices]) matrix.set(identity())
    this.wholeViewport()
    this.dirty = ALL_DIRTY
    this.samplersDirty = 0xff
    for (let i = 0; i < GROUPS; i++) this.versions[i]!++
  }

  private makeTarget(width: number, height: number, format: D3DFORMAT): Surface { return new PlaneTexture(this.card, width, height, 1, D3DUSAGE_RENDERTARGET, format, D3DPOOL_DEFAULT).surfaces[0]! }
  private makeDepth(width: number, height: number, format: D3DFORMAT): Surface { return new Surface(this.card, null, 0, 0, width, height, 1, format, D3DUSAGE_DEPTHSTENCIL, D3DPOOL_DEFAULT) }
  private wholeViewport(): void {
    const { viewport, target } = this
    viewport.X = viewport.Y = viewport.MinZ = 0
    viewport.Width = target.width
    viewport.Height = target.height
    viewport.MaxZ = 1
    this.dirty |= DIRTY_VIEWPORT
  }

  // ---- the device as such

  TestCooperativeLevel(): HRESULT { return this.lost || this.gl.isContextLost() ? D3DERR_DEVICELOST : this.reset ? D3DERR_DEVICENOTRESET : D3D_OK }
  ResourceManagerDiscardBytes(_Bytes: number): HRESULT { return D3D_OK }
  GetDeviceCaps(pCaps: D3DCAPS8): HRESULT { return this.d3d.GetDeviceCaps(0, D3DDEVTYPE_HAL, pCaps) }
  GetDisplayMode(pMode: D3DDISPLAYMODE): HRESULT {
    this.d3d.GetAdapterDisplayMode(0, pMode)
    pMode.Width = this.backBuffer.width
    pMode.Height = this.backBuffer.height
    return D3D_OK
  }
  Reset(pPresentationParameters: D3DPRESENT_PARAMETERS): HRESULT {
    if (this.lost) return D3DERR_DEVICELOST
    this.setUp(pPresentationParameters)
    this.reset = false
    return D3D_OK
  }

  Present(_pSourceRect: RECT | null, _pDestRect: RECT | null, _hDestWindowOverride: unknown, _pDirtyRegion: unknown): HRESULT {
    if (this.TestCooperativeLevel() === D3DERR_DEVICELOST) return D3DERR_DEVICELOST
    const { gl, backBuffer: { width, height } } = this
    if (this.gammaRamp) this.showThrough(this.gammaRamp)
    else {
      this.card.readFrom(this.backBuffer)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
      gl.disable(gl.SCISSOR_TEST)
      gl.blitFramebuffer(0, 0, width, height, 0, height, width, 0, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
    this.dirty |= DIRTY_TARGET
    this.screen.present()
    this.counts = { draws: 0, triangles: 0, programs: 0 }
    return D3D_OK
  }

  SetGammaRamp(_Flags: number, pRamp: D3DGAMMARAMP): void {
    const bytes = new Uint8Array(256 * 4)
    let plain = true
    // A ramp that changes nothing has 257 times the colour, or, as the game makes it, one less than 256 times.
    const byte = (value: number): number => Math.min(255, (value + 1) >> 8)
    for (let i = 0; i < 256; i++) {
      const rgb = [byte(pRamp.red[i]!), byte(pRamp.green[i]!), byte(pRamp.blue[i]!)]
      bytes.set([...rgb, 255], 4 * i)
      if (rgb.some(c => c !== i)) plain = false
    }
    this.gammaRamp = plain ? null : bytes
    this.gammaSent = false
  }
  private gammaSent = false

  /** Shows the picture with each colour looked up in the ramp, as the screen's own ramp did it. */
  private showThrough(ramp: Uint8Array): void {
    const { gl } = this
    if (!this.gamma) {
      const program = this.link(
        '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',
        `#version 300 es\nprecision highp float;uniform highp sampler2D s0,s1;out vec4 O;void main(){ivec2 z=textureSize(s0,0),p=ivec2(gl_FragCoord.xy);
vec3 c=floor(texelFetch(s0,ivec2(p.x,z.y-1-p.y),0).rgb*255.+.5);O=vec4(texelFetch(s1,ivec2(c.r,0),0).r,texelFetch(s1,ivec2(c.g,0),0).g,texelFetch(s1,ivec2(c.b,0),0).b,1.);}`,
      )
      gl.useProgram(program)
      gl.uniform1i(gl.getUniformLocation(program, 's0'), 0)
      gl.uniform1i(gl.getUniformLocation(program, 's1'), 1)
      this.gamma = { program, ramp: gl.createTexture(), array: gl.createVertexArray() }
      this.gammaSent = false
    }
    this.useUnit(1)
    gl.bindTexture(gl.TEXTURE_2D, this.gamma.ramp)
    if (!this.gammaSent) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, ramp)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      this.gammaSent = true
    }
    this.bound[1] = null
    gl.bindSampler(1, null)
    this.useUnit(0)
    gl.bindTexture(gl.TEXTURE_2D, this.backBuffer.container!.ready())
    this.bound[0] = null
    gl.bindSampler(0, null)
    this.boundSamplers[0] = this.boundSamplers[1] = null
    this.samplersDirty |= 3
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    gl.viewport(0, 0, this.backBuffer.width, this.backBuffer.height)
    for (const what of [gl.SCISSOR_TEST, gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.CULL_FACE]) gl.disable(what)
    gl.colorMask(true, true, true, true)
    gl.useProgram(this.gamma.program)
    gl.bindVertexArray(this.gamma.array)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.program = this.boundArray = null
    this.dirty = ALL_DIRTY
  }

  SetCursorProperties(XHotSpot: number, YHotSpot: number, pCursorBitmap: IDirect3DSurface8 | null): HRESULT {
    const surface = pCursorBitmap as Surface | null
    if (!surface || surface.format !== D3DFMT_A8R8G8B8) return D3DERR_INVALIDCALL
    const { width, height } = surface, { u32 } = surface.bytes()
    const pixels = new Uint8ClampedArray(width * height * 4), out = new Uint32Array(pixels.buffer)
    for (let i = 0; i < out.length; i++) out[i] = (u32[i]! & 0xff00ff00) | ((u32[i]! >>> 16) & 255) | ((u32[i]! & 255) << 16)
    this.cursor = { width, height, pixels, x: XHotSpot, y: YHotSpot }
    if (this.cursorShown) this.screen.cursor?.(this.cursor)
    return D3D_OK
  }
  private cursorShown = false
  SetCursorPosition(_XScreenSpace: number, _YScreenSpace: number, _Flags: number): void {}
  ShowCursor(bShow: BOOL): BOOL {
    const before = this.cursorShown
    this.cursorShown = !!bShow
    if (before !== this.cursorShown) this.screen.cursor?.(this.cursorShown ? this.cursor : null)
    return before
  }

  // ---- memory

  private made<T>(pp: Ref<T | null>, make: () => T): HRESULT {
    pp.value = make()
    return D3D_OK
  }
  CreateTexture(Width: number, Height: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: D3DPOOL, ppTexture: Ref<IDirect3DTexture8 | null>): HRESULT {
    if (!usable(Format, Usage)) return D3DERR_NOTAVAILABLE
    return this.made(ppTexture, () => new PlaneTexture(this.card, Width, Height, Levels, Usage, Format, Pool))
  }
  CreateVolumeTexture(Width: number, Height: number, Depth: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: D3DPOOL, ppVolumeTexture: Ref<IDirect3DVolumeTexture8 | null>): HRESULT {
    if (!usable(Format, Usage) || formatInfo(Format).block) return D3DERR_NOTAVAILABLE
    return this.made(ppVolumeTexture, () => new VolumeTexture(this.card, Width, Height, Depth, Levels, Usage, Format, Pool))
  }
  CreateCubeTexture(EdgeLength: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: D3DPOOL, ppCubeTexture: Ref<IDirect3DCubeTexture8 | null>): HRESULT {
    if (!usable(Format, Usage)) return D3DERR_NOTAVAILABLE
    return this.made(ppCubeTexture, () => new CubeTexture(this.card, EdgeLength, Levels, Usage, Format, Pool))
  }
  CreateVertexBuffer(Length: number, Usage: number, FVF: number, Pool: D3DPOOL, ppVertexBuffer: Ref<IDirect3DVertexBuffer8 | null>): HRESULT {
    return this.made(ppVertexBuffer, () => new VertexBuffer(this.card, Length, Usage, FVF, Pool))
  }
  CreateIndexBuffer(Length: number, Usage: number, Format: D3DFORMAT, Pool: D3DPOOL, ppIndexBuffer: Ref<IDirect3DIndexBuffer8 | null>): HRESULT {
    return this.made(ppIndexBuffer, () => new IndexBuffer(this.card, Length, Usage, Format, Pool))
  }
  CreateImageSurface(Width: number, Height: number, Format: D3DFORMAT, ppSurface: Ref<IDirect3DSurface8 | null>): HRESULT {
    return this.made(ppSurface, () => new Surface(this.card, null, 0, 0, Width, Height, 1, Format, 0, D3DPOOL_SYSTEMMEM))
  }

  CopyRects(pSourceSurface: IDirect3DSurface8, pSourceRectsArray: readonly RECT[] | null, cRects: number, pDestinationSurface: IDirect3DSurface8, pDestPointsArray: readonly POINT[] | null): HRESULT {
    const from = pSourceSurface as Surface, to = pDestinationSurface as Surface
    if (from.format !== to.format && !(from.isTarget && to.isTarget)) return D3DERR_INVALIDCALL
    const { gl } = this
    for (let i = 0; i < Math.max(1, pSourceRectsArray ? cRects : 1); i++) {
      const rect = pSourceRectsArray?.[i], point = pDestPointsArray?.[i]
      const left = rect?.left ?? 0, top = rect?.top ?? 0, width = (rect?.right ?? from.width) - left, height = (rect?.bottom ?? from.height) - top
      const x = point?.x ?? left, y = point?.y ?? top
      if (width <= 0 || height <= 0 || x + width > to.width || y + height > to.height) return D3DERR_INVALIDCALL
      if (from.isTarget && (from.drawn || to.isTarget) && to.container && to.pool !== D3DPOOL_SYSTEMMEM && TARGETS.includes(to.format)) {
        // from one picture of the card to another
        if (from === this.backBuffer) this.resolve()
        this.useUnit(0)
        this.card.readFrom(from)
        gl.bindTexture(to.container.target, to.container.ready())
        gl.copyTexSubImage2D(to.face, to.level, x, y, left, top, width, height)
        this.bound[0] = null
        to.drawn = true
        continue
      }
      const { info } = from, unit = info.block ? 4 : 1
      const source = from.bytes(), goal = to.bytes(), bytes = Math.ceil(width / unit) * info.bytes
      for (let row = 0; row < height; row += unit) {
        const at = ((top + row) / unit) * from.pitch + (left / unit) * info.bytes
        goal.u8.set(source.u8.subarray(at, at + bytes), ((y + row) / unit) * to.pitch + (x / unit) * info.bytes)
      }
      to.touch(x, y, x + width, y + height)
    }
    return D3D_OK
  }

  GetFrontBuffer(pDestSurface: IDirect3DSurface8): HRESULT {
    const to = pDestSurface as Surface, from = this.backBuffer
    if (to.format !== D3DFMT_A8R8G8B8) return D3DERR_INVALIDCALL
    const source = from.bytes(), goal = to.bytes()
    const width = Math.min(from.width, to.width), height = Math.min(from.height, to.height)
    if (from.info.bytes !== 4) return D3DERR_NOTAVAILABLE
    for (let y = 0; y < height; y++) goal.u32.set(source.u32.subarray((y * from.pitch) >> 2, ((y * from.pitch) >> 2) + width), (y * to.pitch) >> 2)
    return D3D_OK
  }

  // ---- where it draws

  GetRenderTarget(ppRenderTarget: Ref<IDirect3DSurface8 | null>): HRESULT { return this.lend(this.target, ppRenderTarget) }
  GetDepthStencilSurface(ppZStencilSurface: Ref<IDirect3DSurface8 | null>): HRESULT { return this.depth ? this.lend(this.depth, ppZStencilSurface) : D3DERR_INVALIDCALL }
  private lend(surface: Surface, pp: Ref<IDirect3DSurface8 | null>): HRESULT {
    surface.AddRef()
    pp.value = surface
    return D3D_OK
  }
  SetRenderTarget(pRenderTarget: IDirect3DSurface8 | null, pNewZStencil: IDirect3DSurface8 | null): HRESULT {
    const target = pRenderTarget as Surface | null, depth = pNewZStencil as Surface | null
    if (target && !target.isTarget) return D3DERR_INVALIDCALL
    depth?.AddRef()
    this.depth?.Release()
    this.depth = depth
    if (target) {
      target.AddRef()
      this.target.Release()
      this.target = target
    }
    this.wholeViewport()
    this.dirty |= DIRTY_TARGET | DIRTY_DEPTH | DIRTY_STENCIL | DIRTY_BLEND
    return D3D_OK
  }
  BeginScene(): HRESULT { return D3D_OK }
  EndScene(): HRESULT { return D3D_OK }

  SetViewport(pViewport: D3DVIEWPORT8): HRESULT {
    const { viewport, target } = this
    if (pViewport.X + pViewport.Width > target.width || pViewport.Y + pViewport.Height > target.height) return D3DERR_INVALIDCALL
    Object.assign(viewport, pViewport)
    this.dirty |= DIRTY_VIEWPORT
    return D3D_OK
  }

  get width(): number { return this.backBuffer.width }
  get height(): number { return this.backBuffer.height }
  /** Meanwhile what goes into the picture goes into this framebuffer, which has its size, several samples for a point, and a depth and a stencil of its own: the crate's, for the better light. */
  get instead(): WebGLFramebuffer | null { return this.other }
  set instead(frame: WebGLFramebuffer | null) {
    if (frame && !this.other && ++this.depthRests === DEPTH_RESTS) this.spareDepth()
    this.other = frame
    this.dirty |= DIRTY_TARGET | DIRTY_KEY | DIRTY_BLEND
  }
  private other: WebGLFramebuffer | null = null
  /** So many worlds went there since somebody needed the picture's own depth, which is as large as the picture itself. Windows and texts need none. */
  private depthRests = 0
  private isDepthSpared = false
  private spareDepth(): void {
    const { gl, backDepth, backBuffer: { framebuffers } } = this
    if (!backDepth?.spare()) return
    for (let i = framebuffers.length - 1; i >= 0; i--) if (framebuffers[i]!.depth === backDepth) gl.deleteFramebuffer(framebuffers.splice(i, 1)[0]!.framebuffer)
    this.isDepthSpared = true
    this.dirty |= DIRTY_TARGET
  }
  /** Somebody clears it or looks into it now. */
  private needDepth(): void {
    if (this.depth !== this.backDepth || this.isInstead) return
    this.depthRests = 0
    if (!this.isDepthSpared) return
    this.isDepthSpared = false
    this.bindTarget()
  }

  /** Whether what is drawn now goes there. */
  get isInstead(): boolean { return this.other !== null && this.target === this.backBuffer && this.depth === this.backDepth }
  /** What is there so far comes into the picture itself, for whoever reads it. */
  private resolve(): void {
    if (!this.other) return
    const { gl, other, width, height } = this
    this.other = null
    this.withTarget(this.backBuffer, this.backDepth, () => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, other)
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    })
    this.other = other
    this.dirty |= DIRTY_TARGET
  }
  private withTarget(target: Surface, depth: Surface | null, act: () => void): void {
    const { target: ownTarget, depth: ownDepth } = this
    this.target = target
    this.depth = depth
    this.bindTarget()
    act()
    this.target = ownTarget
    this.depth = ownDepth
  }

  /** The framebuffer of the target, which is bound. */
  private frame: WebGLFramebuffer | null = null
  /** Binds the framebuffer of the target and its depth buffer. */
  private bindTarget(): void {
    const { gl, target } = this
    if (this.isInstead) {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, (this.frame = this.other))
      this.hasDepth = this.hasStencil = true
      this.dirty &= ~DIRTY_TARGET
      return
    }
    let depth = this.isDepthSpared && this.depth === this.backDepth ? null : this.depth
    if (depth && (depth.width !== target.width || depth.height !== target.height)) {
      // A framebuffer of WebGL wants both of one size. Whoever draws into a smaller picture clears its depth first, so one of its own does.
      if (target.ownDepth?.format !== depth.format) {
        target.ownDepth?.free()
        target.ownDepth = this.makeDepth(target.width, target.height, depth.format)
      }
      depth = target.ownDepth!
    }
    let entry = target.framebuffers.find(f => f.depth === depth)
    if (!entry) {
      entry = { depth, framebuffer: gl.createFramebuffer() }
      target.framebuffers.push(entry)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, entry.framebuffer)
      target.attach(gl.DRAW_FRAMEBUFFER)
      depth?.attach(gl.DRAW_FRAMEBUFFER)
      const status = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)
      if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error(`Direct3D: framebuffer 0x${status.toString(16)}`)
    } else {
      target.container!.ready()
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, entry.framebuffer)
    }
    this.frame = entry.framebuffer
    this.hasDepth = depth !== null
    this.hasStencil = depth !== null && depthFormat(gl, depth.format).stencil
    this.dirty &= ~DIRTY_TARGET
  }

  Clear(Count: number, pRects: readonly D3DRECT[] | null, Flags: number, Color: D3DCOLOR, Z: number, Stencil: number): HRESULT {
    const { gl, viewport, target } = this
    if (this.dirty & DIRTY_TARGET) this.bindTarget()
    if (Flags & (D3DCLEAR_ZBUFFER | D3DCLEAR_STENCIL)) this.needDepth()
    let bits = 0
    if (Flags & D3DCLEAR_TARGET) {
      bits |= gl.COLOR_BUFFER_BIT
      const c = Color >>> 0
      gl.clearColor(((c >>> 16) & 255) / 255, ((c >>> 8) & 255) / 255, (c & 255) / 255, formatInfo(target.format).channels![3][1] ? (c >>> 24) / 255 : 1)
      gl.colorMask(true, true, true, true)
      target.drawn = true
    }
    if (Flags & D3DCLEAR_ZBUFFER && this.hasDepth) {
      bits |= gl.DEPTH_BUFFER_BIT
      gl.clearDepth(Z)
      gl.depthMask(true)
    }
    if (Flags & D3DCLEAR_STENCIL && this.hasStencil) {
      bits |= gl.STENCIL_BUFFER_BIT
      gl.clearStencil(Stencil & 255)
      gl.stencilMask(255)
    }
    const { X, Y, Width, Height } = viewport
    if (pRects && Count) {
      gl.enable(gl.SCISSOR_TEST)
      for (let i = 0; i < Count; i++) {
        const { x1, y1, x2, y2 } = pRects[i]!
        const left = Math.max(x1, X), top = Math.max(y1, Y), width = Math.min(x2, X + Width) - left, height = Math.min(y2, Y + Height) - top
        if (width <= 0 || height <= 0) continue
        gl.scissor(left, top, width, height)
        gl.clear(bits)
      }
      gl.disable(gl.SCISSOR_TEST)
    } else if (X || Y || Width !== target.width || Height !== target.height) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(X, Y, Width, Height)
      gl.clear(bits)
      gl.disable(gl.SCISSOR_TEST)
    } else gl.clear(bits)
    this.dirty |= DIRTY_BLEND | DIRTY_DEPTH | DIRTY_STENCIL
    return D3D_OK
  }

  // ---- states

  private matrix(State: number): Float32Array {
    switch (State) {
      case D3DTS_VIEW: return this.view
      case D3DTS_PROJECTION: return this.projection
      case D3DTS_WORLD: return this.world
    }
    if (State >= D3DTS_TEXTURE0 && State < D3DTS_TEXTURE0 + STAGES) return this.textureMatrices[State - D3DTS_TEXTURE0]!
    let matrix = this.otherMatrices.get(State)
    if (!matrix) this.otherMatrices.set(State, (matrix = identity()))
    return matrix
  }
  SetTransform(State: number, pMatrix: D3DMATRIX): HRESULT {
    const matrix = this.matrix(State)
    if (same(matrix, pMatrix, 16)) return D3D_OK
    for (let i = 0; i < 16; i++) matrix[i] = pMatrix[i]!
    if (State >= D3DTS_TEXTURE0 && State < D3DTS_TEXTURE0 + STAGES) this.versions[TEXTUREMATRIX + State - D3DTS_TEXTURE0]!++
    else {
      this.versions[TRANSFORM]!++
      if (State === D3DTS_VIEW) this.versions[LIGHT]!++
      if (State === D3DTS_PROJECTION && this.rs[D3DRS_FOGTABLEMODE] !== D3DFOG_NONE) this.dirty |= DIRTY_KEY
    }
    return D3D_OK
  }
  GetTransform(State: number, pMatrix: D3DMATRIX): HRESULT {
    pMatrix.set(this.matrix(State))
    return D3D_OK
  }

  SetMaterial(pMaterial: D3DMATERIAL8): HRESULT {
    this.material.set(pMaterial)
    this.versions[MATERIAL]!++
    return D3D_OK
  }
  private light(index: number): { light: D3DLIGHT8; on: boolean } {
    while (this.lights.length <= index) {
      const light = new D3DLIGHT8()
      light.Type = D3DLIGHT_DIRECTIONAL
      light.Diffuse.init(1, 1, 1, 0)
      light.Direction.init(0, 0, 1)
      this.lights.push({ light, on: false })
    }
    return this.lights[index]!
  }
  SetLight(Index: number, pLight: D3DLIGHT8): HRESULT {
    const entry = this.light(Index)
    if (entry.light.Type !== pLight.Type && entry.on) this.dirty |= DIRTY_KEY
    entry.light.set(pLight)
    this.versions[LIGHT]!++
    return D3D_OK
  }
  LightEnable(Index: number, Enable: BOOL): HRESULT {
    const entry = this.light(Index), on = !!Enable
    if (entry.on !== on) {
      entry.on = on
      this.dirty |= DIRTY_KEY
      this.versions[LIGHT]!++
    }
    return D3D_OK
  }

  SetRenderState(State: number, Value: number): HRESULT {
    Value = Value >>> 0
    if (this.rs[State] === Value) return D3D_OK
    this.rs[State] = Value
    this.dirty |= touched[State]!
    const group = touchedGroup[State]!
    if (group >= 0) this.versions[group]!++
    return D3D_OK
  }
  GetRenderState(State: number, pValue: Ref<number>): HRESULT {
    pValue.value = this.rs[State]!
    return D3D_OK
  }

  SetTexture(Stage: number, pTexture: IDirect3DBaseTexture8 | null): HRESULT {
    if (Stage >= STAGES) return D3D_OK
    const texture = pTexture as Texture | null, old = this.textures[Stage]
    if (texture === old) return D3D_OK
    texture?.AddRef()
    old?.Release()
    this.textures[Stage] = texture
    if (texture?.kind !== old?.kind) this.dirty |= DIRTY_KEY
    return D3D_OK
  }
  SetTextureStageState(Stage: number, Type: number, Value: number): HRESULT {
    if (Stage >= STAGES) return D3D_OK
    const at = 32 * Stage + Type
    Value = Value >>> 0
    if (this.tss[at] === Value) return D3D_OK
    this.tss[at] = Value
    if (Type >= D3DTSS_ADDRESSU && Type <= D3DTSS_MAXANISOTROPY || Type === D3DTSS_ADDRESSW) {
      this.samplersDirty |= 1 << Stage
      if (Type === D3DTSS_MIPMAPLODBIAS) {
        this.dirty |= DIRTY_KEY
        this.versions[BIAS]!++
      }
    } else if (Type >= D3DTSS_BUMPENVMAT00 && Type < D3DTSS_BUMPENVMAT00 + 4 || Type === D3DTSS_BUMPENVLSCALE || Type === D3DTSS_BUMPENVLOFFSET) this.versions[BUMP]!++
    else this.dirty |= DIRTY_KEY
    return D3D_OK
  }

  // ---- shaders and buffers

  CreateVertexShader(pDeclaration: ArrayLike<number>, pFunction: Uint32Array | null, pHandle: Ref<number>, _Usage: number): HRESULT {
    if (!pFunction) return D3DERR_NOTAVAILABLE
    try {
      const handle = (this.nextHandle += 2)
      const shader = vertexShader(pDeclaration, pFunction)
      this.vertexShaders.set(handle, { handle, vertex: shader, fvf: 0 })
      pHandle.value = handle
      return D3D_OK
    } catch (e) {
      console.error(e)
      return D3DERR_INVALIDCALL
    }
  }
  SetVertexShader(Handle: number): HRESULT {
    if (Handle === this.shader.handle) return D3D_OK
    let shader: Shader | undefined
    if (Handle & D3DFVF_RESERVED0) {
      shader = this.vertexShaders.get(Handle)
      if (!shader) return D3DERR_INVALIDCALL
      for (const { first, values } of shader.vertex!.constants) this.SetVertexShaderConstant(first, values, values.length / 4)
    } else {
      shader = this.fvfs.get(Handle)
      if (!shader) this.fvfs.set(Handle, (shader = { handle: Handle, vertex: null, fvf: Handle }))
    }
    this.shader = shader
    this.dirty |= DIRTY_KEY | DIRTY_LAYOUT
    return D3D_OK
  }
  DeleteVertexShader(Handle: number): HRESULT {
    this.vertexShaders.delete(Handle)
    return D3D_OK
  }
  SetVertexShaderConstant(Register: number, pConstantData: Float32Array, ConstantCount: number): HRESULT {
    const { vertexConstants } = this
    for (let i = 0, at = 4 * Register; i < 4 * ConstantCount; i++, at++) vertexConstants[at] = pConstantData[i]!
    this.versions[VERTEXCONSTANTS]!++
    return D3D_OK
  }
  CreatePixelShader(pFunction: Uint32Array, pHandle: Ref<number>): HRESULT {
    try {
      const shader = pixelShader(pFunction), handle = (this.nextHandle += 2)
      this.pixelShaders.set(handle, shader)
      pHandle.value = handle
      return D3D_OK
    } catch (e) {
      console.error(e)
      return D3DERR_INVALIDCALL
    }
  }
  SetPixelShader(Handle: number): HRESULT {
    if (Handle === (this.pixel?.handle ?? 0)) return D3D_OK
    const shader = this.pixelShaders.get(Handle)
    if (Handle && !shader) return D3DERR_INVALIDCALL
    this.pixel = shader ? { handle: Handle, shader } : null
    this.dirty |= DIRTY_KEY
    return D3D_OK
  }
  GetPixelShader(pHandle: Ref<number>): HRESULT {
    pHandle.value = this.pixel?.handle ?? 0
    return D3D_OK
  }
  DeletePixelShader(Handle: number): HRESULT {
    this.pixelShaders.delete(Handle)
    return D3D_OK
  }
  /** The constants of ps.1.1 go from -1 to 1. */
  SetPixelShaderConstant(Register: number, pConstantData: Float32Array, ConstantCount: number): HRESULT {
    for (let i = 0; i < 4 * ConstantCount; i++) this.pixelConstants[4 * Register + i] = Math.max(-1, Math.min(1, pConstantData[i]!))
    this.versions[PIXELCONSTANTS]!++
    return D3D_OK
  }

  SetStreamSource(StreamNumber: number, pStreamData: IDirect3DVertexBuffer8 | null, Stride: number): HRESULT {
    const stream = this.streams[StreamNumber]!, buffer = pStreamData as VertexBuffer | null
    if (stream.buffer !== buffer) {
      buffer?.AddRef()
      stream.buffer?.Release()
      stream.buffer = buffer
    }
    if (stream.stride !== Stride) {
      stream.stride = Stride
      if (StreamNumber === 0) this.dirty |= DIRTY_LAYOUT
    }
    return D3D_OK
  }
  SetIndices(pIndexData: IDirect3DIndexBuffer8 | null, BaseVertexIndex: number): HRESULT {
    const buffer = pIndexData as IndexBuffer | null
    if (this.indices !== buffer) {
      buffer?.AddRef()
      this.indices?.Release()
      this.indices = buffer
    }
    this.baseVertex = BaseVertexIndex
    return D3D_OK
  }

  // ---- drawing

  DrawPrimitive(PrimitiveType: number, StartVertex: number, PrimitiveCount: number): HRESULT {
    const { buffer } = this.streams[0]!
    if (!PrimitiveCount || !buffer) return D3D_OK
    if (this.onlyPrograms) return this.expect(PrimitiveType)
    this.prepare(PrimitiveType)
    const count = vertices(PrimitiveType, PrimitiveCount)
    if (this.outlined(PrimitiveType)) this.outline(PrimitiveType, PrimitiveCount, null, 0)
    this.point(buffer, StartVertex, count)
    if (this.outlined(PrimitiveType)) this.drawOutline()
    else this.gl.drawArrays(this.mode(PrimitiveType), 0, count)
    this.count(PrimitiveType, PrimitiveCount)
    return D3D_OK
  }

  DrawIndexedPrimitive(PrimitiveType: number, _minIndex: number, _NumVertices: number, startIndex: number, primCount: number): HRESULT {
    const { gl, indices } = this, { buffer } = this.streams[0]!
    if (!primCount || !indices || !buffer) return D3D_OK
    if (this.onlyPrograms) return this.expect(PrimitiveType)
    this.prepare(PrimitiveType)
    const count = vertices(PrimitiveType, primCount), wide = indices.bytes === 4, numbers = wide ? indices.memory.u32 : indices.memory.u16
    let most = 0
    // What the C++ says of the range is not always true, and the graphics card never minded. So the indices are asked, unless the card has or gets all vertices anyway.
    if (buffer.dynamic && !buffer.covers(this.baseVertex * this.streams[0]!.stride)) for (let i = startIndex, end = startIndex + count; i < end; i++) if (numbers[i]! > most) most = numbers[i]!
    // The indices come first: a new buffer of theirs takes the vertex array away.
    if (this.outlined(PrimitiveType)) {
      this.outline(PrimitiveType, primCount, numbers, startIndex)
      this.point(buffer, this.baseVertex, most + 1)
      this.drawOutline()
    } else {
      const start = startIndex * indices.bytes, at = indices.ready(start, start + count * indices.bytes)
      this.point(buffer, this.baseVertex, most + 1)
      this.useIndices(indices.name!)
      gl.drawElements(this.mode(PrimitiveType), count, wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, at + start)
    }
    this.count(PrimitiveType, primCount)
    return D3D_OK
  }

  DrawPrimitiveUP(PrimitiveType: number, PrimitiveCount: number, pVertexStreamZeroData: D3DPOINTER, VertexStreamZeroStride: number): HRESULT {
    if (!PrimitiveCount) return D3D_OK
    this.given(VertexStreamZeroStride)
    if (this.onlyPrograms) return this.expect(PrimitiveType)
    this.prepare(PrimitiveType)
    const count = vertices(PrimitiveType, PrimitiveCount)
    this.vertexStream.put(pVertexStreamZeroData.u8, pVertexStreamZeroData.offset, count * VertexStreamZeroStride)
    if (this.outlined(PrimitiveType)) this.outline(PrimitiveType, PrimitiveCount, null, 0)
    this.point(null, 0, count)
    if (this.outlined(PrimitiveType)) this.drawOutline()
    else this.gl.drawArrays(this.mode(PrimitiveType), 0, count)
    this.count(PrimitiveType, PrimitiveCount)
    return D3D_OK
  }

  /** Vertices from the caller take the place of stream 0, which is empty afterwards. */
  private given(stride: number): void { this.SetStreamSource(0, null, stride) }

  private count(type: number, primitives: number): void {
    this.counts.draws++
    if (type >= D3DPT_TRIANGLELIST) this.counts.triangles += primitives
  }

  private mode(type: number): number {
    const { gl } = this
    switch (type) {
      case D3DPT_POINTLIST: return gl.POINTS
      case D3DPT_LINELIST: return gl.LINES
      case D3DPT_LINESTRIP: return gl.LINE_STRIP
      case D3DPT_TRIANGLESTRIP: return gl.TRIANGLE_STRIP
      case D3DPT_TRIANGLEFAN: return gl.TRIANGLE_FAN
    }
    return gl.TRIANGLES
  }

  private outlined(type: number): boolean { return this.rs[D3DRS_FILLMODE] !== D3DFILL_SOLID && type >= D3DPT_TRIANGLELIST }
  private outlineCount = 0
  /** Triangles as their edges or corners, as indices for drawOutline: those of `from` from `start` on, or the vertices one after the other. */
  private outline(type: number, primitives: number, from: Uint16Array | Uint32Array | null, start: number): void {
    const points = this.rs[D3DRS_FILLMODE] === D3DFILL_POINT
    const out = new Uint32Array(primitives * (points ? 3 : 6))
    const at = (i: number): number => (from ? from[start + i]! : i)
    for (let i = 0, o = 0; i < primitives; i++) {
      const a = at(type === D3DPT_TRIANGLELIST ? 3 * i : type === D3DPT_TRIANGLESTRIP ? i : 0)
      const b = at(type === D3DPT_TRIANGLELIST ? 3 * i + 1 : i + 1), c = at(type === D3DPT_TRIANGLELIST ? 3 * i + 2 : i + 2)
      for (const index of points ? [a, b, c] : [a, b, b, c, c, a]) out[o++] = index
    }
    this.outlineCount = out.length
    this.indexStream.put(new Uint8Array(out.buffer), 0, out.byteLength)
  }
  private drawOutline(): void {
    const { gl } = this
    this.useIndices(this.indexStream.name!)
    gl.drawElements(this.rs[D3DRS_FILLMODE] === D3DFILL_POINT ? gl.POINTS : gl.LINES, this.outlineCount, gl.UNSIGNED_INT, 0)
  }

  /**
   * Lets somebody else draw into the same picture with WebGL itself: the crate rust/draw. He finds the target of this device and all else as at the start of a context, but that what was clockwise is not, since pictures are upside
   * down here, and that he does not write the fourth part of a colour: there stands how clear the water is. He need not put anything back. `frame` is the framebuffer of the target.
   */
  lendCard<T>(draw: (frame: WebGLFramebuffer) => T): T {
    const { gl } = this
    if (this.dirty & DIRTY_TARGET) this.bindTarget()
    this.target.drawn = true
    for (const what of [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST, gl.POLYGON_OFFSET_FILL, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(what)
    gl.blendEquation(gl.FUNC_ADD)
    gl.colorMask(true, true, true, false)
    gl.cullFace(gl.BACK)
    gl.depthMask(true)
    gl.depthRange(0, 1)
    gl.stencilMask(0xff)
    gl.frontFace(gl.CW)
    for (let i = 0; i < STAGES; i++) gl.bindSampler(i, null)
    // What it copies out of the picture, for hot air, comes from there too, and not from where somebody has read before: larger.ts reads the game's pictures back.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.frame)
    const answer = draw(this.frame!)
    gl.frontFace(gl.CCW)
    this.forgetBindings()
    this.boundSamplers.fill(null)
    this.samplersDirty = 0xff
    this.dirty = ALL_DIRTY
    return answer
  }
  /**
   * Lets somebody else draw as this device would now, with its target, its states and the textures of its first stages: he brings only a program and vertices. `Turn` of rust/draw/src/ground.rs says what he is told, and that
   * is good until the next call: `own` textures have coordinates of his, the `thrown` ones behind them lie where the camera's own coordinates and the matrix of their stage put them.
   */
  lendDraw(own: number, thrown: number, draw: (turn: Float32Array) => void): void {
    const { gl, turn, turnCounts, worldView, product } = this
    if (this.rhwNow) {
      this.rhwNow = false
      this.dirty |= DIRTY_VIEWPORT
    }
    this.settle()
    for (let i = 0; i < STAGES; i++) {
      if (i < own + thrown) this.useTexture(i)
      else if (this.boundSamplers[i]) {
        gl.bindSampler(i, null)
        this.boundSamplers[i] = null
        this.samplersDirty |= 1 << i
      }
    }
    turn.set(this.transforms(4).subarray(0, 16))
    turn.set(this.placement(), 16)
    turn[19] = -1
    for (let i = 0; i < thrown; i++) {
      multiply(product, worldView, this.textureMatrices[own + i]!)
      for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++) turn[20 + 8 * i + 4 * c + r] = product[4 * r + c]!
    }
    turnCounts[36] = thrown
    draw(turn)
    this.target.drawn = true
    this.forgetBindings()
  }
  private readonly turn = new Float32Array(39)
  private readonly turnCounts = new Uint32Array(this.turn.buffer)
  /** Somebody else has bound textures, buffers or programs. */
  forgetBindings(): void {
    const { gl } = this
    gl.bindVertexArray(null)
    this.program = this.boundArray = null
    this.dirty |= DIRTY_KEY
    this.bound.fill(null)
    gl.activeTexture(gl.TEXTURE0 + (this.unit = 0))
  }

  /** What is drawn now has the light of the map painted in, and this, for red, green and blue, is what clear air leaves of it (rust/draw/src/enhance_snow.rs), and in the fourth place so much is left of how it covers. */
  set air(air: ArrayLike<number> | null) {
    if (!air && !this.airNow) return
    this.airNow = air
    this.versions[FOGCOLOR]!++
    this.dirty |= DIRTY_KEY
  }
  private airNow: ArrayLike<number> | null = null

  private useUnit(i: number): void {
    if (this.unit !== i) this.gl.activeTexture(this.gl.TEXTURE0 + (this.unit = i))
  }

  /** What would draw has its program built beside this thread, and draws nothing: for a picture that comes soon. */
  onlyPrograms = false
  private expect(type: number): HRESULT {
    this.asPoints(type)
    this.choose()
    this.program = null
    this.dirty |= DIRTY_KEY
    return D3D_OK
  }
  private readonly coming = new Map<string, WebGLProgram>()
  private parallel: KHR_parallel_shader_compile | null = null
  /** How many of them are still being built, as far as the browser tells. */
  get programsToCome(): number {
    const { gl } = this
    this.parallel ??= gl.getExtension('KHR_parallel_shader_compile')
    return this.parallel ? [...this.coming.values()].filter(program => !gl.getProgramParameter(program, this.parallel!.COMPLETION_STATUS_KHR)).length : 0
  }

  private asPoints(type: number): void {
    const points = type === D3DPT_POINTLIST || (type >= D3DPT_TRIANGLELIST && this.rs[D3DRS_FILLMODE] === D3DFILL_POINT)
    if (points === this.pointsNow) return
    this.pointsNow = points
    this.dirty |= DIRTY_KEY
  }
  /** Brings WebGL to where the states are. */
  private prepare(type: number): void {
    this.asPoints(type)
    if (this.dirty & DIRTY_KEY) {
      if (this.dirty & DIRTY_TARGET) this.bindTarget()
      this.choose()
      this.dirty &= ~(DIRTY_TARGET | DIRTY_KEY)
    }
    this.settle()
    const program = this.program!
    const { groups, seen } = program
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i]!, version = this.versions[group]!
      if (seen[group] === version) continue
      seen[group] = version
      this.send(group, program.locations[i]!, program.sizes[group]!)
    }
    for (let stages = program.textures, i = 0; stages; stages >>= 1, i++) if (stages & 1) this.useTexture(i)
    this.target.drawn = true
  }
  /** Everything but program and vertices */
  private settle(): void {
    const { gl } = this
    if (this.dirty) {
      if (this.dirty & DIRTY_TARGET) this.bindTarget()
      if (this.dirty & DIRTY_BLEND) this.setBlend()
      if (this.dirty & DIRTY_DEPTH) this.setDepth()
      if (this.dirty & DIRTY_STENCIL) this.setStencil()
      if (this.dirty & DIRTY_CULL) {
        // Pictures are upside down for WebGL, so what is clockwise for Direct3D is not for WebGL.
        const cull = this.rs[D3DRS_CULLMODE]
        if (cull === D3DCULL_NONE) gl.disable(gl.CULL_FACE)
        else {
          gl.enable(gl.CULL_FACE)
          gl.cullFace(cull === D3DCULL_CW ? gl.FRONT : gl.BACK)
        }
      }
      if (this.dirty & DIRTY_VIEWPORT) {
        const { X, Y, Width, Height, MinZ, MaxZ } = this.viewport
        gl.viewport(X, Y, Width, Height)
        // The depth of transformed vertices is final.
        if (this.rhwNow) gl.depthRange(0, 1)
        else gl.depthRange(MinZ, MaxZ)
        this.versions[PLACEMENT]!++
        this.versions[SCREEN]!++
        this.versions[POINTSIZE]!++
      }
      this.dirty &= DIRTY_LAYOUT | DIRTY_KEY
    }
  }

  private useTexture(i: number): void {
    const { gl } = this
    let texture = this.textures[i]
    // What is drawn into cannot be read at the same time.
    const { larger } = this.card
    if (texture && texture === this.target.container) texture = null
    let name = this.black, target = gl.TEXTURE_2D as number
    if (texture) {
      if (texture.stale || !texture.name) {
        this.useUnit(i)
        texture.ready()
      }
      name = texture.name!
      target = texture.target
      // What is drawn without a look at the depth lies on the screen: windows and what stands in them.
      if (texture.source && larger) name = larger.of(texture, texture.source, this.rs[D3DRS_ZFUNC] === D3DCMP_ALWAYS)
    }
    const blur = larger?.blurOf(name) ?? 0
    if (this.blurs[i] !== blur) {
      this.blurs[i] = blur
      this.samplersDirty |= 1 << i
    }
    if (this.bound[i] !== name) {
      this.useUnit(i)
      gl.bindTexture(target, name)
      this.bound[i] = name
    }
    if (this.samplersDirty & (1 << i)) {
      this.samplersDirty &= ~(1 << i)
      const sampler = this.sampler(i, blur)
      if (this.boundSamplers[i] !== sampler) {
        gl.bindSampler(i, sampler)
        this.boundSamplers[i] = sampler
      }
    }
  }

  /** Of the textures that are bound: Larger.blurOf. */
  private readonly blurs = new Uint8Array(STAGES)
  private sampler(i: number, blur: number): WebGLSampler {
    const { gl, tss, anisotropy } = this
    const at = 32 * i
    const mag = tss[at + D3DTSS_MAGFILTER]!, min = tss[at + D3DTSS_MINFILTER]!, mip = tss[at + D3DTSS_MIPFILTER]!
    const aniso = min === D3DTEXF_ANISOTROPIC ? Math.min(16, tss[at + D3DTSS_MAXANISOTROPY]!) : 1
    const u = tss[at + D3DTSS_ADDRESSU]!, v = tss[at + D3DTSS_ADDRESSV]!, w = tss[at + D3DTSS_ADDRESSW]!, most = Math.min(15, tss[at + D3DTSS_MAXMIPLEVEL]!)
    const key = u | (v << 3) | (w << 6) | (mag << 9) | (min << 12) | (mip << 15) | (aniso << 18) | (most << 23) | (blur << 27)
    let sampler = this.samplers.get(key)
    if (sampler) return sampler
    this.samplers.set(key, (sampler = gl.createSampler()))
    // A border has no colour of its own in WebGL: the edge of the picture goes on.
    const address = (a: number): number => (a === D3DTADDRESS_WRAP ? gl.REPEAT : a === D3DTADDRESS_MIRROR ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE)
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, address(u))
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, address(v))
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_R, address(w))
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, mag >= D3DTEXF_LINEAR ? gl.LINEAR : gl.NEAREST)
    const smooth = min >= D3DTEXF_LINEAR
    gl.samplerParameteri(
      sampler, gl.TEXTURE_MIN_FILTER,
      mip === D3DTEXF_NONE ? (smooth ? gl.LINEAR : gl.NEAREST) : mip === D3DTEXF_POINT ? (smooth ? gl.LINEAR_MIPMAP_NEAREST : gl.NEAREST_MIPMAP_NEAREST) : smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_LINEAR,
    )
    if (most) gl.samplerParameterf(sampler, gl.TEXTURE_MIN_LOD, most)
    if (blur) {
      gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.samplerParameterf(sampler, gl.TEXTURE_MIN_LOD, blur / BLURS)
    }
    if (aniso > 1 && anisotropy) gl.samplerParameterf(sampler, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, aniso)
    return sampler
  }

  private setBlend(): void {
    const { gl, rs } = this
    if (rs[D3DRS_ALPHABLENDENABLE]) {
      gl.enable(gl.BLEND)
      let source = this.factor(rs[D3DRS_SRCBLEND]!), destination = this.factor(rs[D3DRS_DESTBLEND]!)
      if (rs[D3DRS_SRCBLEND] === D3DBLEND_BOTHSRCALPHA) {
        source = gl.SRC_ALPHA
        destination = gl.ONE_MINUS_SRC_ALPHA
      } else if (rs[D3DRS_SRCBLEND] === D3DBLEND_BOTHINVSRCALPHA) {
        source = gl.ONE_MINUS_SRC_ALPHA
        destination = gl.SRC_ALPHA
      }
      gl.blendFunc(source, destination)
      const op = rs[D3DRS_BLENDOP]
      gl.blendEquation(op === D3DBLENDOP_SUBTRACT ? gl.FUNC_SUBTRACT : op === D3DBLENDOP_REVSUBTRACT ? gl.FUNC_REVERSE_SUBTRACT : op === D3DBLENDOP_MIN ? gl.MIN : op === D3DBLENDOP_MAX ? gl.MAX : gl.FUNC_ADD)
    } else gl.disable(gl.BLEND)
    const write = rs[D3DRS_COLORWRITEENABLE]!
    // A format without alpha reads as 1, which Clear has written.
    if (this.water) gl.colorMask(false, false, false, false)
    else gl.colorMask((write & 1) !== 0, (write & 2) !== 0, (write & 4) !== 0, (write & 8) !== 0 && this.target.info.channels![3][1] > 0)
    // There is a second picture in that framebuffer, and only the crate has something for it.
    if (this.isInstead) this.masks?.colorMaskiOES(1, false, false, false, false)
  }
  private factor(blend: number): number {
    const { gl } = this
    switch (blend) {
      case D3DBLEND_ZERO: return gl.ZERO
      case D3DBLEND_SRCCOLOR: return gl.SRC_COLOR
      case D3DBLEND_INVSRCCOLOR: return gl.ONE_MINUS_SRC_COLOR
      case D3DBLEND_SRCALPHA: return gl.SRC_ALPHA
      case D3DBLEND_INVSRCALPHA: return gl.ONE_MINUS_SRC_ALPHA
      case D3DBLEND_DESTALPHA: return gl.DST_ALPHA
      case D3DBLEND_INVDESTALPHA: return gl.ONE_MINUS_DST_ALPHA
      case D3DBLEND_DESTCOLOR: return gl.DST_COLOR
      case D3DBLEND_INVDESTCOLOR: return gl.ONE_MINUS_DST_COLOR
      case D3DBLEND_SRCALPHASAT: return gl.SRC_ALPHA_SATURATE
    }
    return gl.ONE
  }

  private setDepth(): void {
    const { gl, rs } = this
    if (rs[D3DRS_ZENABLE] && (rs[D3DRS_ZFUNC] !== D3DCMP_ALWAYS || rs[D3DRS_ZWRITEENABLE])) this.needDepth()
    if (rs[D3DRS_ZENABLE] && this.hasDepth) {
      gl.enable(gl.DEPTH_TEST)
      // D3DCMP_NEVER to D3DCMP_ALWAYS are 1 to 8, WebGL's are in the same order.
      gl.depthFunc(gl.NEVER + rs[D3DRS_ZFUNC]! - 1)
      gl.depthMask(rs[D3DRS_ZWRITEENABLE] !== 0 || this.water)
    } else gl.disable(gl.DEPTH_TEST)
  }

  /**
   * So many steps of D3DRS_ZBIAS nearer is whatever writes nothing but how clear the water is: the two triangles of each cell at a shore. Round ground has more triangles there, which in the same plane do not come to the
   * same depths, and where theirs are nearer the water would stay dark.
   */
  set shoreBias(steps: number) {
    if (steps === this.shore) return
    this.shore = steps
    this.versions[PLACEMENT]!++
  }
  private shore = 0

  /** What is drawn now is the surface of water once more, without its colours: it writes its depth and marks itself in the stencil buffer, for the better light. */
  get isWater(): boolean { return this.water }
  set isWater(is: boolean) {
    this.water = is
    this.dirty |= DIRTY_DEPTH | DIRTY_STENCIL | DIRTY_BLEND
  }
  private water = false

  /** What is given back sets all but matrices, constants and lights as it is now, so that the same commands can come twice. */
  remember(): () => void {
    const { indices, baseVertex } = this, rs = this.rs.slice(), tss = this.tss.slice(), textures = [...this.textures], streams = this.streams.map(stream => ({ ...stream })), shader = this.shader.handle, pixel = this.pixel?.handle ?? 0
    return () => {
      rs.forEach((value, state) => this.SetRenderState(state, value))
      tss.forEach((value, at) => this.SetTextureStageState(at >> 5, at & 31, value))
      textures.forEach((texture, stage) => this.SetTexture(stage, texture))
      streams.forEach(({ buffer, stride }, number) => this.SetStreamSource(number, buffer, stride))
      this.SetIndices(indices, baseVertex)
      this.SetVertexShader(shader)
      this.SetPixelShader(pixel)
    }
  }

  private setStencil(): void {
    const { gl, rs } = this
    if (rs[D3DRS_STENCILENABLE]) this.needDepth()
    if (this.water && this.hasStencil) {
      gl.enable(gl.STENCIL_TEST)
      gl.stencilFunc(gl.ALWAYS, 1, 255)
      gl.stencilMask(255)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
      return
    }
    if (!rs[D3DRS_STENCILENABLE] || !this.hasStencil) {
      gl.disable(gl.STENCIL_TEST)
      return
    }
    gl.enable(gl.STENCIL_TEST)
    gl.stencilFunc(gl.NEVER + rs[D3DRS_STENCILFUNC]! - 1, rs[D3DRS_STENCILREF]! & 255, rs[D3DRS_STENCILMASK]! & 255)
    gl.stencilMask(rs[D3DRS_STENCILWRITEMASK]! & 255)
    const ops = [gl.KEEP, gl.KEEP, gl.ZERO, gl.REPLACE, gl.INCR, gl.DECR, gl.INVERT, gl.INCR_WRAP, gl.DECR_WRAP]
    gl.stencilOp(ops[rs[D3DRS_STENCILFAIL]!]!, ops[rs[D3DRS_STENCILZFAIL]!]!, ops[rs[D3DRS_STENCILPASS]!]!)
  }

  // ---- the program

  /** Writes the key of what is set, and takes the program of that key. */
  private choose(): void {
    const { rs, tss, key, shader, pixel, gl } = this
    const { fvf, vertex } = shader
    for (let i = 0; i < key.length; i++) key[i] = 0
    const rhw = !vertex && (fvf & D3DFVF_POSITION_MASK) === D3DFVF_XYZRHW
    if (rhw !== this.rhwNow) {
      this.rhwNow = rhw
      this.dirty |= DIRTY_VIEWPORT
    }
    const fog = rs[D3DRS_FOGENABLE] !== 0, points = this.pointsNow
    const flat = rs[D3DRS_SHADEMODE] === D3DSHADE_FLAT ? FLAT : 0
    let flags = flat | (points ? POINTS : 0), lit = false
    if (vertex) key[KEY.VERTEX_SHADER] = shader.handle
    else {
      key[KEY.FVF] = fvf
      if (fog) flags |= FOG | (rs[D3DRS_FOGVERTEXMODE]! << FOGVERTEX_SHIFT) | (rs[D3DRS_RANGEFOGENABLE] ? RANGEFOG : 0)
      if (points && rs[D3DRS_POINTSCALEENABLE]) flags |= POINTSCALE
      lit = rs[D3DRS_LIGHTING] !== 0 && !rhw
      if (rs[D3DRS_NORMALIZENORMALS]) flags |= NORMALIZE
      if (lit) {
        flags |= LIGHTING
        if (rs[D3DRS_SPECULARENABLE]) flags |= SPECULAR | (rs[D3DRS_LOCALVIEWER] ? LOCALVIEWER : 0)
        if (rs[D3DRS_COLORVERTEX]) {
          const source = (state: number): number => {
            const from = rs[state]!
            return (from === D3DMCS_COLOR1 && fvf & D3DFVF_DIFFUSE) || (from === D3DMCS_COLOR2 && fvf & D3DFVF_SPECULAR) ? from : D3DMCS_MATERIAL
          }
          flags |= source(D3DRS_DIFFUSEMATERIALSOURCE) << DIFFUSE_SHIFT
          if (flags & SPECULAR) flags |= source(D3DRS_SPECULARMATERIALSOURCE) << SPECULAR_SHIFT
          flags |= (source(D3DRS_AMBIENTMATERIALSOURCE) << AMBIENT_SHIFT) | (source(D3DRS_EMISSIVEMATERIALSOURCE) << EMISSIVE_SHIFT)
        }
        for (const { light, on } of this.lights) if (on) flags += 1 << (light.Type === D3DLIGHT_DIRECTIONAL ? DIRECTIONAL_SHIFT : light.Type === D3DLIGHT_POINT ? POINT_SHIFT : SPOT_SHIFT)
      }
    }
    key[KEY.VERTEX] = flags

    let pixels = flat
    if (fog) {
      const table = rs[D3DRS_FOGTABLEMODE]!
      pixels |= FOG | (table << FOGTABLE_SHIFT)
      if (table !== D3DFOG_NONE && !rhw && this.projection[11] !== 0) pixels |= WFOG
    }
    if (!pixel && rs[D3DRS_SPECULARENABLE] && (lit || vertex || fvf & D3DFVF_SPECULAR)) pixels |= SPECULAR
    pixels |= (rs[D3DRS_ALPHATESTENABLE] ? (rs[D3DRS_ALPHAFUNC]! - 1) & 7 : 7) << ALPHAFUNC_SHIFT
    if (points && rs[D3DRS_POINTSPRITEENABLE]) pixels |= SPRITE
    if (this.airNow && !(pixels & FOG)) pixels |= AIR
    key[KEY.PIXEL] = pixels
    if (pixel) key[KEY.PIXEL_SHADER] = pixel.handle

    for (let i = 0; i < STAGES; i++) {
      const at = 32 * i, to = KEY.STAGE + 3 * i, texture = this.textures[i]
      let sampled: boolean
      if (pixel) {
        sampled = ((pixel.shader.textures | pixel.shader.coords) & (1 << i)) !== 0
        if (sampled) key[to] = (texture?.kind ?? 0) << TEXTURE_SHIFT
      } else {
        const op = tss[at + D3DTSS_COLOROP]!
        if (op <= D3DTOP_DISABLE) break
        const color = stageWord(op, tss[at + D3DTSS_COLORARG1]!, tss[at + D3DTSS_COLORARG2]!, tss[at + D3DTSS_COLORARG0]!)
        if (!texture && samples(color, 0)) break // A stage that reads a texture and has none is off, and all behind it.
        const alpha = stageWord(tss[at + D3DTSS_ALPHAOP]!, tss[at + D3DTSS_ALPHAARG1]!, tss[at + D3DTSS_ALPHAARG2]!, tss[at + D3DTSS_ALPHAARG0]!)
        sampled = texture !== null && samples(color, alpha)
        key[to] = color | (tss[at + D3DTSS_RESULTARG] === D3DTA_TEMP ? RESULT_TEMP : 0) | (sampled ? texture!.kind << TEXTURE_SHIFT : 0)
        key[to + KEY.ALPHA] = alpha
      }
      if (!sampled) continue
      const transform = tss[at + D3DTSS_TEXTURETRANSFORMFLAGS]!, index = tss[at + D3DTSS_TEXCOORDINDEX]!
      let coord = transform & D3DTTFF_PROJECTED ? PROJECTED : 0
      if (!vertex) coord |= (index & 7) | (((index >>> 16) & 3) << GENERATE_SHIFT) | (Math.min(4, transform & 255) << COUNT_SHIFT)
      if (tss[at + D3DTSS_MIPMAPLODBIAS]) coord |= LODBIAS
      key[to + KEY.COORD] = coord
    }

    let hash = 0
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key[i]!, 0x01000193)
    hash = (hash ^ (hash >>> 15)) & 0x3fffffff
    let list = this.programs.get(hash)
    if (!list) this.programs.set(hash, (list = []))
    let program: Program | undefined
    search: for (let i = 0; i < list.length; i++) {
      const other = list[i]!.key
      for (let j = 0; j < key.length; j++) if (other[j] !== key[j]) continue search
      program = list[i]!
      break
    }
    if (program) {
      if (program !== this.program) gl.useProgram(program.program)
    } else {
      const key = this.key.slice(), sources = this.sourcesOf(key)
      if (this.onlyPrograms) {
        const name = sources.vertex + sources.fragment
        if (!this.coming.has(name)) this.coming.set(name, this.build(sources.vertex, sources.fragment))
        return
      }
      list.push((program = this.compile(key, sources)))
    }
    this.program = program
  }

  private sourcesOf(key: Int32Array): { vertex: string; fragment: string; textures: number } {
    const { shader, pixel } = this
    const { textures, coords } = pixel ? { textures: pixel.shader.textures, coords: key[KEY.PIXEL]! & SPRITE ? 0 : pixel.shader.coords } : fixedStages(key)
    return { vertex: shader.vertex ? shader.vertex.source(coords, key[KEY.VERTEX]!) : fixedVertex(key, coords), fragment: pixel ? pixel.shader.source(key) : fixedPixel(key), textures }
  }
  private compile(key: Int32Array, { vertex, fragment, textures }: { vertex: string; fragment: string; textures: number }): Program {
    const { gl } = this, program = this.link(vertex, fragment)
    gl.useProgram(program)
    this.counts.programs++
    return new Program(gl, key, program, textures)
  }

  /** It goes on beside this thread until somebody asks for it. The halves are kept: many programs share one. */
  private build(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this
    const half = (type: number, source: string): WebGLShader => {
      let shader = this.halves.get(source)
      if (!shader) {
        this.halves.set(source, (shader = gl.createShader(type)!))
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
      }
      return shader
    }
    hearOfProgram(vertex, fragment)
    const program = gl.createProgram()
    for (const part of [half(gl.VERTEX_SHADER, vertex), half(gl.FRAGMENT_SHADER, fragment)]) gl.attachShader(program, part)
    gl.linkProgram(program)
    return program
  }
  private link(vertex: string, fragment: string): WebGLProgram {
    const { gl, coming } = this, program = coming.get(vertex + fragment) ?? this.build(vertex, fragment)
    coming.delete(vertex + fragment)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Direct3D: ${gl.getProgramInfoLog(program)}\n${[vertex, fragment].map(part => gl.getShaderInfoLog(this.halves.get(part)!)).join('\n')}\n${vertex}\n${fragment}`)
    }
    return program
  }

  // ---- uniforms

  private send(group: number, location: WebGLUniformLocation, vectors: number): void {
    const { gl, rs, small } = this
    let data = small
    switch (group) {
      case TRANSFORM: data = this.transforms(vectors); break
      case LIGHT: data = this.lightVectors(); break
      case MATERIAL: {
        const { Diffuse, Ambient, Specular, Emissive, Power } = this.material
        small[0] = Diffuse.r; small[1] = Diffuse.g; small[2] = Diffuse.b; small[3] = Diffuse.a
        small[4] = Ambient.r; small[5] = Ambient.g; small[6] = Ambient.b
        small[8] = Specular.r; small[9] = Specular.g; small[10] = Specular.b; small[11] = Power
        small[12] = Emissive.r; small[13] = Emissive.g; small[14] = Emissive.b
        color(small, 16, rs[D3DRS_AMBIENT]!)
        break
      }
      case PLACEMENT: this.placement(); break
      case SCREEN: {
        const { X, Y, Width, Height } = this.viewport
        small[0] = 2 / Width
        small[1] = 2 / Height
        small[2] = (-2 * X) / Width - 1
        small[3] = (-2 * Y) / Height - 1
        break
      }
      case FOGRANGE: {
        const start = DWtoF(rs[D3DRS_FOGSTART]!), end = DWtoF(rs[D3DRS_FOGEND]!)
        small[0] = end
        small[1] = end === start ? 1e30 : 1 / (end - start)
        small[2] = DWtoF(rs[D3DRS_FOGDENSITY]!)
        break
      }
      case FOGCOLOR:
        if (this.airNow) small.set(this.airNow)
        else color(small, 0, rs[D3DRS_FOGCOLOR]!)
        break
      case POINTSIZE:
        small[0] = DWtoF(rs[D3DRS_POINTSIZE]!)
        small[1] = DWtoF(rs[D3DRS_POINTSIZE_MIN]!)
        small[2] = DWtoF(rs[D3DRS_POINTSIZE_MAX]!)
        small[3] = this.viewport.Height
        small[4] = DWtoF(rs[D3DRS_POINTSCALE_A]!)
        small[5] = DWtoF(rs[D3DRS_POINTSCALE_B]!)
        small[6] = DWtoF(rs[D3DRS_POINTSCALE_C]!)
        break
      case FACTOR: color(small, 0, rs[D3DRS_TEXTUREFACTOR]!); break
      case BUMP:
        for (let i = 0; i < STAGES; i++) {
          for (let k = 0; k < 4; k++) small[8 * i + k] = DWtoF(this.tss[32 * i + D3DTSS_BUMPENVMAT00 + k]!)
          small[8 * i + 4] = DWtoF(this.tss[32 * i + D3DTSS_BUMPENVLSCALE]!)
          small[8 * i + 5] = DWtoF(this.tss[32 * i + D3DTSS_BUMPENVLOFFSET]!)
        }
        break
      case BIAS:
        for (let i = 0; i < STAGES; i++) small[i] = DWtoF(this.tss[32 * i + D3DTSS_MIPMAPLODBIAS]!)
        gl.uniform1fv(location, small, 0, STAGES)
        return
      case ALPHAREF: small[0] = rs[D3DRS_ALPHAREF]! & 255; break
      case VERTEXCONSTANTS: data = this.vertexConstants; break
      case PIXELCONSTANTS: data = this.pixelConstants; break
      default: {
        // the columns, as the shader multiplies a row vector
        const matrix = this.textureMatrices[group - TEXTUREMATRIX]!
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) small[4 * c + r] = matrix[4 * r + c]!
      }
    }
    gl.uniform4fv(location, data, 0, 4 * vectors)
  }

  /** The middle of a point, and what brings nearer */
  private placement(): Float32Array {
    const { small } = this
    small[0] = 1 / this.viewport.Width
    small[1] = 1 / this.viewport.Height
    small[2] = ZBIAS * (this.rs[D3DRS_ZBIAS]! + (this.rs[D3DRS_COLORWRITEENABLE] === D3DCOLORWRITEENABLE_ALPHA ? this.shore : 0))
    return small.subarray(0, 4)
  }

  /** World * view * projection in the first four vectors, world * view in the next three, what turns normals in the last three: each a column. */
  private transforms(vectors: number): Float32Array {
    const { transform: t, worldView: m, product: p } = this
    multiply(m, this.world, this.view)
    multiply(p, m, this.projection)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[4 * c + r] = p[4 * r + c]!
    if (vectors <= 4) return t
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) t[16 + 4 * c + r] = m[4 * r + c]!
    if (vectors <= 7) return t
    const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!
    const x = e * i - f * h, y = f * g - d * i, z = d * h - e * g
    const determinant = a * x + b * y + c * z, k = determinant ? 1 / determinant : 0
    t[28] = x * k; t[29] = (h * c - i * b) * k; t[30] = (b * f - c * e) * k
    t[32] = y * k; t[33] = (i * a - g * c) * k; t[34] = (c * d - a * f) * k
    t[36] = z * k; t[37] = (g * b - h * a) * k; t[38] = (a * e - b * d) * k
    return t
  }

  /** The lights that are on as the camera sees them: first the directional ones, then the points, then the spots. */
  private lightVectors(): Float32Array {
    const { lightData: to, view: v, lights } = this
    let o = 0
    for (let kind = 0; kind < 3; kind++) {
      const type = kind === 0 ? D3DLIGHT_DIRECTIONAL : kind === 1 ? D3DLIGHT_POINT : D3DLIGHT_SPOT
      for (let i = 0; i < lights.length; i++) {
        const { light, on } = lights[i]!
        if (!on || light.Type !== type || o >= to.length) continue
        const { Diffuse, Specular, Ambient, Position: p, Direction: d } = light
        to[o] = Diffuse.r; to[o + 1] = Diffuse.g; to[o + 2] = Diffuse.b; to[o + 3] = Math.cos(light.Phi / 2)
        to[o + 4] = Specular.r; to[o + 5] = Specular.g; to[o + 6] = Specular.b
        to[o + 8] = Ambient.r; to[o + 9] = Ambient.g; to[o + 10] = Ambient.b
        for (let k = 0; k < 3; k++) to[o + 12 + k] = p.x * v[k]! + p.y * v[4 + k]! + p.z * v[8 + k]! + v[12 + k]!
        to[o + 15] = light.Range
        const x = d.x * v[0]! + d.y * v[4]! + d.z * v[8]!, y = d.x * v[1]! + d.y * v[5]! + d.z * v[9]!, z = d.x * v[2]! + d.y * v[6]! + d.z * v[10]!
        // For a directional light the way to it, for a spot the way that it shines
        const length = (Math.hypot(x, y, z) || 1) * (kind === 0 ? -1 : 1)
        to[o + 16] = x / length; to[o + 17] = y / length; to[o + 18] = z / length; to[o + 19] = light.Falloff
        to[o + 20] = light.Attenuation0; to[o + 21] = light.Attenuation1; to[o + 22] = light.Attenuation2; to[o + 23] = Math.cos(light.Theta / 2)
        o += 4 * LIGHT_VECTORS
      }
    }
    return to
  }

  // ---- vertices

  private chooseLayout(): Layout {
    const { shader, gl } = this
    const { stride } = this.streams[0]!
    this.dirty &= ~DIRTY_LAYOUT
    let list = this.layouts.get(shader.handle)
    if (!list) this.layouts.set(shader.handle, (list = []))
    const known = list.find(l => l.stride === stride)
    if (known) return known
    const pointers: Pointer[] = []
    if (shader.vertex) {
      for (const { register, stream, offset, type } of shader.vertex.attributes) {
        const [size, kind, normalized] = ([[1, gl.FLOAT, false], [2, gl.FLOAT, false], [3, gl.FLOAT, false], [4, gl.FLOAT, false], [4, gl.UNSIGNED_BYTE, true], [4, gl.UNSIGNED_BYTE, false], [2, gl.SHORT, false], [4, gl.SHORT, false]] as const)[type]!
        pointers.push({ location: register, size, type: kind, normalized, stream, offset })
      }
    } else {
      const { fvf } = shader
      let offset = 0
      const add = (location: number, size: number, type: number, there: boolean): void => {
        if (!there) return
        pointers.push({ location, size, type, normalized: type !== gl.FLOAT, stream: 0, offset })
        offset += type === gl.FLOAT ? 4 * size : 4
      }
      const position = fvf & D3DFVF_POSITION_MASK
      add(POSITION, position === D3DFVF_XYZRHW ? 4 : 3, gl.FLOAT, true)
      // Weights of blended matrices: nothing here blends, the vertex goes on behind them.
      if (position > D3DFVF_XYZRHW) offset += 4 * ((position - D3DFVF_XYZRHW) >> 1)
      add(NORMAL, 3, gl.FLOAT, (fvf & D3DFVF_NORMAL) !== 0)
      add(PSIZE, 1, gl.FLOAT, (fvf & D3DFVF_PSIZE) !== 0)
      add(DIFFUSE, 4, gl.UNSIGNED_BYTE, (fvf & D3DFVF_DIFFUSE) !== 0)
      add(SPECULAR_COLOR, 4, gl.UNSIGNED_BYTE, (fvf & D3DFVF_SPECULAR) !== 0)
      texcoordSizes(fvf).forEach((size, i) => add(TEXCOORD0 + i, size, gl.FLOAT, size > 0))
    }
    const layout = { id: this.layoutCount++, pointers, stride, streams: pointers.some(p => p.stream !== 0), own: new VertexArray(gl) }
    list.push(layout)
    return layout
  }

  /** Leads the attributes to the vertices: `count` of them from `first` on in stream 0, or what the caller has given when `buffer` is null. */
  private point(buffer: VertexBuffer | null, first: number, count: number): void {
    const { gl } = this
    if (this.dirty & DIRTY_LAYOUT || !this.layout) this.layout = this.chooseLayout()
    const { layout } = this
    let array: VertexArray | undefined, base = 0
    if (buffer) {
      base = first * layout.stride
      base += buffer.ready(base, base + count * layout.stride)
      const key = (buffer.dynamic ? 0 : base * 256) + layout.id
      array = buffer.arrays.get(key)
      if (!array) buffer.arrays.set(key, (array = new VertexArray(gl)))
    } else array = layout.own
    if (this.boundArray !== array) {
      gl.bindVertexArray(array.vao)
      this.boundArray = array
    }
    if (array.base === base && !layout.streams) return
    array.base = base
    let bound = 0
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer ? buffer.name : this.vertexStream.name)
    for (const { location, size, type, normalized, stream, offset } of layout.pointers) {
      let { stride } = layout, from = base
      if (stream) {
        const other = this.streams[stream]!
        if (!other.buffer) continue
        ;({ stride } = other)
        from = first * stride
        from += other.buffer.ready(0, other.buffer.size)
        if (stream !== bound) gl.bindBuffer(gl.ARRAY_BUFFER, other.buffer.name)
        bound = stream
      }
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, type, normalized, stride, from + offset)
    }
  }
  private useIndices(buffer: WebGLBuffer): void {
    const array = this.boundArray!
    if (array.indices === buffer) return
    array.indices = buffer
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffer)
  }
}

/** How many vertices so many primitives have */
function vertices(type: number, primitives: number): number {
  switch (type) {
    case D3DPT_POINTLIST: return primitives
    case D3DPT_LINELIST: return 2 * primitives
    case D3DPT_LINESTRIP: return primitives + 1
    case D3DPT_TRIANGLELIST: return 3 * primitives
  }
  return primitives + 2
}
