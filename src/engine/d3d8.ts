// Direct3D 8 as the C++ calls it: the interfaces and structures of d3d8.h and d3d8types.h. The constants are in d3d8types.ts, the helpers of D3DX in d3dx8.ts.
// src/browser/d3d8.ts draws. Without a screen nobody does: then D3D8.Direct3DCreate8 is null, as if D3D8.DLL were missing.
//
// How things are handed over:
//
// - The order of the arguments is that of the C++. `X ** ppX` and `DWORD * pX` are a Ref: `const tex = ref<IDirect3DTexture8 | null>(null); device.CreateTexture(..., tex)`.
//   A structure is filled in place: `surface.GetDesc(desc)`. The device copies what it is given and keeps no structure of the caller.
// - HRESULT is a number, an error is negative: FAILED(hr), SUCCEEDED(hr). BOOL is a number or a boolean.
// - AddRef and Release count as in the C++: the last Release frees the memory of the graphics card, the garbage collector does not.
//   GetSurfaceLevel, GetRenderTarget, GetBackBuffer and the like return one reference more, which the caller releases.
// - D3DMATRIX and D3DXMATRIX are a Float32Array of 16 numbers, _rc at 4 * (r - 1) + (c - 1), for row vectors: v' = v * M, the translation is _41 _42 _43 at 12, 13, 14.
//   `(D3DMATRIX*)&m` of a Matrix4x4 is `m.Row`. As in the C++, WW3D's matrices are for column vectors, so whoever passes one transposes it first.
// - D3DCOLOR is an unsigned number 0xAARRGGBB (`>>> 0`). In a vertex or a texture it is the four bytes b, g, r, a: write it through u32.
// - A render state that holds a float gets its bits: SetRenderState(D3DRS_FOGSTART, FtoDW(start)).
// - Constants of shaders are a Float32Array with four numbers for each register.
// - A vertex is the bytes that the C++'s struct has, in the order of its FVF: position (x y z, or x y z rhw), blending weights, normal, point size,
//   diffuse, specular, then the texture coordinates. FVF codes and vertex declarations (D3DVSD_...) are the C++'s numbers.
// - Memory that was locked is a D3DPOINTER: four views of the whole buffer or mip level, and the byte where the locked part begins. The views stay the same as long as
//   the buffer lives, so a Lock makes no garbage. What stands in them after the Unlock is not looked at.
//
//     const p = new D3DPOINTER()                                  // once
//     buffer.Lock(first * 24, count * 24, p, D3DLOCK_NOOVERWRITE)
//     const { f32, u32 } = p
//     for (let i = 0, o = p.offset >> 2; i < count; i++, o += 6) { f32[o] = x; f32[o + 1] = y; f32[o + 2] = z; u32[o + 3] = diffuse; f32[o + 4] = u; f32[o + 5] = v }
//     buffer.Unlock()
//
// - A locked rectangle is a D3DLOCKED_RECT, which is a D3DPOINTER with a Pitch in bytes: pixel (x, y) stands at `offset + y * Pitch + x * bytes`.
//   A surface in a block format (DXT) has one row of blocks for each Pitch. D3DLOCK_READONLY spares the way back to the graphics card.
// - A DrawPrimitiveUP takes a D3DPOINTER as well: `new D3DPOINTER().alloc(bytes)` makes memory of one's own. Keep it for the next picture.

import type { Ref } from './ref.ts'
import {
  type D3DBACKBUFFER_TYPE, type D3DCUBEMAP_FACES, type D3DDEVTYPE, D3DFVF_TEXTUREFORMAT1, D3DFVF_TEXTUREFORMAT2, D3DFVF_TEXTUREFORMAT3, D3DFVF_TEXTUREFORMAT4,
  type D3DFORMAT, type D3DLIGHTTYPE, type D3DMULTISAMPLE_TYPE, type D3DPOOL, type D3DPRIMITIVETYPE, type D3DRENDERSTATETYPE, type D3DRESOURCETYPE, type D3DSWAPEFFECT,
  type D3DTEXTURESTAGESTATETYPE, type D3DTRANSFORMSTATETYPE, D3DVSD_TOKEN_CONSTMEM, D3DVSD_TOKEN_STREAM, D3DVSD_TOKEN_STREAMDATA,
} from './d3d8types.ts'

export * from './d3d8types.ts'

export type HRESULT = number
export type BOOL = number | boolean
export type DWORD = number
export type UINT = number
export type D3DCOLOR = number

export const FAILED = (hr: HRESULT): boolean => hr < 0
export const SUCCEEDED = (hr: HRESULT): boolean => hr >= 0

const bits = new DataView(new ArrayBuffer(4))
/** `*(DWORD*)&value` of a float */
export const FtoDW = (value: number): DWORD => { bits.setFloat32(0, value); return bits.getUint32(0) }
/** `*(float*)&value` of a DWORD */
export const DWtoF = (value: DWORD): number => { bits.setUint32(0, value); return bits.getFloat32(0) }

export const D3DCOLOR_ARGB = (a: number, r: number, g: number, b: number): D3DCOLOR => (((a & 0xff) << 24) | ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff)) >>> 0
export const D3DCOLOR_RGBA = (r: number, g: number, b: number, a: number): D3DCOLOR => D3DCOLOR_ARGB(a, r, g, b)
export const D3DCOLOR_XRGB = (r: number, g: number, b: number): D3DCOLOR => D3DCOLOR_ARGB(0xff, r, g, b)
export const D3DCOLOR_COLORVALUE = (r: number, g: number, b: number, a: number): D3DCOLOR =>
  D3DCOLOR_ARGB(Math.fround(a * 255), Math.fround(r * 255), Math.fround(g * 255), Math.fround(b * 255))

export const D3DTS_WORLDMATRIX = (index: number): D3DTRANSFORMSTATETYPE => index + 256
export const D3DTS_WORLD = 256, D3DTS_WORLD1 = 257, D3DTS_WORLD2 = 258, D3DTS_WORLD3 = 259

export const D3DFVF_TEXCOORDSIZE1 = (CoordIndex: number): DWORD => (D3DFVF_TEXTUREFORMAT1 << (CoordIndex * 2 + 16)) >>> 0
export const D3DFVF_TEXCOORDSIZE2 = (_CoordIndex: number): DWORD => D3DFVF_TEXTUREFORMAT2
export const D3DFVF_TEXCOORDSIZE3 = (CoordIndex: number): DWORD => (D3DFVF_TEXTUREFORMAT3 << (CoordIndex * 2 + 16)) >>> 0
export const D3DFVF_TEXCOORDSIZE4 = (CoordIndex: number): DWORD => (D3DFVF_TEXTUREFORMAT4 << (CoordIndex * 2 + 16)) >>> 0

const D3DVSD_MAKETOKENTYPE = (tokenType: number): DWORD => tokenType << 29
export const D3DVSD_STREAM = (StreamNumber: number): DWORD => (D3DVSD_MAKETOKENTYPE(D3DVSD_TOKEN_STREAM) | StreamNumber) >>> 0
export const D3DVSD_REG = (VertexRegister: number, Type: number): DWORD => (D3DVSD_MAKETOKENTYPE(D3DVSD_TOKEN_STREAMDATA) | (Type << 16) | VertexRegister) >>> 0
export const D3DVSD_SKIP = (Count: number): DWORD => (D3DVSD_MAKETOKENTYPE(D3DVSD_TOKEN_STREAMDATA) | 0x10000000 | (Count << 16)) >>> 0
/** Count registers of four numbers follow, as FtoDW. */
export const D3DVSD_CONST = (ConstantAddress: number, Count: number): DWORD => (D3DVSD_MAKETOKENTYPE(D3DVSD_TOKEN_CONSTMEM) | (Count << 25) | ConstantAddress) >>> 0
export const D3DVSD_NOP = (): DWORD => 0
export const D3DVSD_END = (): DWORD => 0xffffffff

export const D3DPS_VERSION = (major: number, minor: number): DWORD => (0xffff0000 | (major << 8) | minor) >>> 0
export const D3DVS_VERSION = (major: number, minor: number): DWORD => (0xfffe0000 | (major << 8) | minor) >>> 0

export const D3DSGR_NO_CALIBRATION = 0, D3DSGR_CALIBRATE = 1
export const D3DPRESENT_RATE_DEFAULT = 0
export const D3DCURSOR_IMMEDIATE_UPDATE = 1

// ---- structures

export type D3DMATRIX = Float32Array

export class RECT {
  left: number
  top: number
  right: number
  bottom: number
  constructor(left = 0, top = 0, right = 0, bottom = 0) {
    this.left = left
    this.top = top
    this.right = right
    this.bottom = bottom
  }
}

export class POINT {
  x: number
  y: number
  constructor(x = 0, y = 0) {
    this.x = x
    this.y = y
  }
}

export class D3DRECT {
  x1 = 0
  y1 = 0
  x2 = 0
  y2 = 0
}

export class D3DBOX {
  Left = 0
  Top = 0
  Right = 0
  Bottom = 0
  Front = 0
  Back = 0
}

export class D3DCOLORVALUE {
  r = 0
  g = 0
  b = 0
  a = 0
  set(that: D3DCOLORVALUE): this { return this.init(that.r, that.g, that.b, that.a) }
  init(r: number, g: number, b: number, a: number): this {
    this.r = r
    this.g = g
    this.b = b
    this.a = a
    return this
  }
}

export class D3DVECTOR {
  x = 0
  y = 0
  z = 0
  set(that: D3DVECTOR): this { return this.init(that.x, that.y, that.z) }
  init(x: number, y: number, z: number): this {
    this.x = x
    this.y = y
    this.z = z
    return this
  }
}

export class D3DMATERIAL8 {
  readonly Diffuse = new D3DCOLORVALUE()
  readonly Ambient = new D3DCOLORVALUE()
  readonly Specular = new D3DCOLORVALUE()
  readonly Emissive = new D3DCOLORVALUE()
  Power = 0
  set(that: D3DMATERIAL8): this {
    this.Diffuse.set(that.Diffuse)
    this.Ambient.set(that.Ambient)
    this.Specular.set(that.Specular)
    this.Emissive.set(that.Emissive)
    this.Power = that.Power
    return this
  }
  clone(): D3DMATERIAL8 { return new D3DMATERIAL8().set(this) }
}

export class D3DLIGHT8 {
  Type: D3DLIGHTTYPE = 0
  readonly Diffuse = new D3DCOLORVALUE()
  readonly Specular = new D3DCOLORVALUE()
  readonly Ambient = new D3DCOLORVALUE()
  readonly Position = new D3DVECTOR()
  readonly Direction = new D3DVECTOR()
  Range = 0
  Falloff = 0
  Attenuation0 = 0
  Attenuation1 = 0
  Attenuation2 = 0
  Theta = 0
  Phi = 0
  set(that: D3DLIGHT8): this {
    this.Type = that.Type
    this.Diffuse.set(that.Diffuse)
    this.Specular.set(that.Specular)
    this.Ambient.set(that.Ambient)
    this.Position.set(that.Position)
    this.Direction.set(that.Direction)
    this.Range = that.Range
    this.Falloff = that.Falloff
    this.Attenuation0 = that.Attenuation0
    this.Attenuation1 = that.Attenuation1
    this.Attenuation2 = that.Attenuation2
    this.Theta = that.Theta
    this.Phi = that.Phi
    return this
  }
  clone(): D3DLIGHT8 { return new D3DLIGHT8().set(this) }
}

export class D3DVIEWPORT8 {
  X = 0
  Y = 0
  Width = 0
  Height = 0
  MinZ = 0
  MaxZ = 1
}

export class D3DDISPLAYMODE {
  Width = 0
  Height = 0
  RefreshRate = 0
  Format: D3DFORMAT = 0
}

export class D3DADAPTER_IDENTIFIER8 {
  Driver = ''
  Description = ''
  readonly DriverVersion = { LowPart: 0, HighPart: 0 }
  VendorId = 0
  DeviceId = 0
  SubSysId = 0
  Revision = 0
  WHQLLevel = 0
}

export class D3DPRESENT_PARAMETERS {
  BackBufferWidth = 0
  BackBufferHeight = 0
  BackBufferFormat: D3DFORMAT = 0
  BackBufferCount = 0
  MultiSampleType: D3DMULTISAMPLE_TYPE = 0
  SwapEffect: D3DSWAPEFFECT = 0
  hDeviceWindow: unknown = null
  Windowed: BOOL = false
  EnableAutoDepthStencil: BOOL = false
  AutoDepthStencilFormat: D3DFORMAT = 0
  Flags = 0
  FullScreen_RefreshRateInHz = 0
  FullScreen_PresentationInterval = 0
}

export class D3DSURFACE_DESC {
  Format: D3DFORMAT = 0
  Type: D3DRESOURCETYPE = 0
  Usage = 0
  Pool: D3DPOOL = 0
  Size = 0
  MultiSampleType: D3DMULTISAMPLE_TYPE = 0
  Width = 0
  Height = 0
}

export class D3DVOLUME_DESC {
  Format: D3DFORMAT = 0
  Type: D3DRESOURCETYPE = 0
  Usage = 0
  Pool: D3DPOOL = 0
  Size = 0
  Width = 0
  Height = 0
  Depth = 0
}

export class D3DVERTEXBUFFER_DESC {
  Format: D3DFORMAT = 0
  Type: D3DRESOURCETYPE = 0
  Usage = 0
  Pool: D3DPOOL = 0
  Size = 0
  FVF = 0
}

export class D3DINDEXBUFFER_DESC {
  Format: D3DFORMAT = 0
  Type: D3DRESOURCETYPE = 0
  Usage = 0
  Pool: D3DPOOL = 0
  Size = 0
}

export class D3DGAMMARAMP {
  readonly red = new Uint16Array(256)
  readonly green = new Uint16Array(256)
  readonly blue = new Uint16Array(256)
}

const none = new ArrayBuffer(0)

/** `BYTE *`: memory and a place in it. All four views begin at the start of the memory, so a view of n bytes takes `offset / n`. */
export class D3DPOINTER {
  u8 = new Uint8Array(none)
  u16 = new Uint16Array(none)
  u32 = new Uint32Array(none)
  f32 = new Float32Array(none)
  /** in bytes */
  offset = 0

  /** Memory of one's own: the length in bytes is rounded up to four. */
  alloc(bytes: number): this {
    const memory = new ArrayBuffer((bytes + 3) & ~3)
    this.u8 = new Uint8Array(memory)
    this.u16 = new Uint16Array(memory)
    this.u32 = new Uint32Array(memory)
    this.f32 = new Float32Array(memory)
    this.offset = 0
    return this
  }

  set(that: D3DPOINTER, offset = that.offset): this {
    this.u8 = that.u8
    this.u16 = that.u16
    this.u32 = that.u32
    this.f32 = that.f32
    this.offset = offset
    return this
  }
}

/** `pBits` is the object itself. */
export class D3DLOCKED_RECT extends D3DPOINTER {
  Pitch = 0
}

/** `pBits` is the object itself. */
export class D3DLOCKED_BOX extends D3DPOINTER {
  RowPitch = 0
  SlicePitch = 0
}

export class D3DCAPS8 {
  DeviceType: D3DDEVTYPE = 0
  AdapterOrdinal = 0
  Caps = 0
  Caps2 = 0
  Caps3 = 0
  PresentationIntervals = 0
  CursorCaps = 0
  DevCaps = 0
  PrimitiveMiscCaps = 0
  RasterCaps = 0
  ZCmpCaps = 0
  SrcBlendCaps = 0
  DestBlendCaps = 0
  AlphaCmpCaps = 0
  ShadeCaps = 0
  TextureCaps = 0
  TextureFilterCaps = 0
  CubeTextureFilterCaps = 0
  VolumeTextureFilterCaps = 0
  TextureAddressCaps = 0
  VolumeTextureAddressCaps = 0
  LineCaps = 0
  MaxTextureWidth = 0
  MaxTextureHeight = 0
  MaxVolumeExtent = 0
  MaxTextureRepeat = 0
  MaxTextureAspectRatio = 0
  MaxAnisotropy = 0
  MaxVertexW = 0
  GuardBandLeft = 0
  GuardBandTop = 0
  GuardBandRight = 0
  GuardBandBottom = 0
  ExtentsAdjust = 0
  StencilCaps = 0
  FVFCaps = 0
  TextureOpCaps = 0
  MaxTextureBlendStages = 0
  MaxSimultaneousTextures = 0
  VertexProcessingCaps = 0
  MaxActiveLights = 0
  MaxUserClipPlanes = 0
  MaxVertexBlendMatrices = 0
  MaxVertexBlendMatrixIndex = 0
  MaxPointSize = 0
  MaxPrimitiveCount = 0
  MaxVertexIndex = 0
  MaxStreams = 0
  MaxStreamStride = 0
  VertexShaderVersion = 0
  MaxVertexShaderConst = 0
  PixelShaderVersion = 0
  MaxPixelShaderValue = 0
}

// ---- interfaces

export interface IUnknown {
  AddRef(): number
  Release(): number
}

export interface IDirect3D8 extends IUnknown {
  GetAdapterCount(): number
  GetAdapterIdentifier(Adapter: UINT, Flags: DWORD, pIdentifier: D3DADAPTER_IDENTIFIER8): HRESULT
  GetAdapterModeCount(Adapter: UINT): number
  EnumAdapterModes(Adapter: UINT, Mode: UINT, pMode: D3DDISPLAYMODE): HRESULT
  GetAdapterDisplayMode(Adapter: UINT, pMode: D3DDISPLAYMODE): HRESULT
  CheckDeviceType(Adapter: UINT, CheckType: D3DDEVTYPE, DisplayFormat: D3DFORMAT, BackBufferFormat: D3DFORMAT, Windowed: BOOL): HRESULT
  CheckDeviceFormat(Adapter: UINT, DeviceType: D3DDEVTYPE, AdapterFormat: D3DFORMAT, Usage: DWORD, RType: D3DRESOURCETYPE, CheckFormat: D3DFORMAT): HRESULT
  CheckDeviceMultiSampleType(Adapter: UINT, DeviceType: D3DDEVTYPE, SurfaceFormat: D3DFORMAT, Windowed: BOOL, MultiSampleType: D3DMULTISAMPLE_TYPE): HRESULT
  CheckDepthStencilMatch(Adapter: UINT, DeviceType: D3DDEVTYPE, AdapterFormat: D3DFORMAT, RenderTargetFormat: D3DFORMAT, DepthStencilFormat: D3DFORMAT): HRESULT
  GetDeviceCaps(Adapter: UINT, DeviceType: D3DDEVTYPE, pCaps: D3DCAPS8): HRESULT
  CreateDevice(Adapter: UINT, DeviceType: D3DDEVTYPE, hFocusWindow: unknown, BehaviorFlags: DWORD, pPresentationParameters: D3DPRESENT_PARAMETERS, ppReturnedDeviceInterface: Ref<IDirect3DDevice8 | null>): HRESULT
}

export interface IDirect3DResource8 extends IUnknown {
  SetPriority(PriorityNew: DWORD): DWORD
  GetPriority(): DWORD
  PreLoad(): void
  GetType(): D3DRESOURCETYPE
}

export interface IDirect3DVertexBuffer8 extends IDirect3DResource8 {
  /** SizeToLock 0 is all of it. */
  Lock(OffsetToLock: UINT, SizeToLock: UINT, ppbData: D3DPOINTER, Flags: DWORD): HRESULT
  Unlock(): HRESULT
  GetDesc(pDesc: D3DVERTEXBUFFER_DESC): HRESULT
}

export interface IDirect3DIndexBuffer8 extends IDirect3DResource8 {
  Lock(OffsetToLock: UINT, SizeToLock: UINT, ppbData: D3DPOINTER, Flags: DWORD): HRESULT
  Unlock(): HRESULT
  GetDesc(pDesc: D3DINDEXBUFFER_DESC): HRESULT
}

export interface IDirect3DSurface8 extends IUnknown {
  GetDesc(pDesc: D3DSURFACE_DESC): HRESULT
  LockRect(pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: DWORD): HRESULT
  UnlockRect(): HRESULT
}

export interface IDirect3DVolume8 extends IUnknown {
  GetDesc(pDesc: D3DVOLUME_DESC): HRESULT
  LockBox(pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: DWORD): HRESULT
  UnlockBox(): HRESULT
}

export interface IDirect3DBaseTexture8 extends IDirect3DResource8 {
  SetLOD(LODNew: DWORD): DWORD
  GetLOD(): DWORD
  GetLevelCount(): DWORD
}

export interface IDirect3DTexture8 extends IDirect3DBaseTexture8 {
  GetLevelDesc(Level: UINT, pDesc: D3DSURFACE_DESC): HRESULT
  GetSurfaceLevel(Level: UINT, ppSurfaceLevel: Ref<IDirect3DSurface8 | null>): HRESULT
  LockRect(Level: UINT, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: DWORD): HRESULT
  UnlockRect(Level: UINT): HRESULT
  AddDirtyRect(pDirtyRect: RECT | null): HRESULT
}

export interface IDirect3DCubeTexture8 extends IDirect3DBaseTexture8 {
  GetLevelDesc(Level: UINT, pDesc: D3DSURFACE_DESC): HRESULT
  GetCubeMapSurface(FaceType: D3DCUBEMAP_FACES, Level: UINT, ppCubeMapSurface: Ref<IDirect3DSurface8 | null>): HRESULT
  LockRect(FaceType: D3DCUBEMAP_FACES, Level: UINT, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: DWORD): HRESULT
  UnlockRect(FaceType: D3DCUBEMAP_FACES, Level: UINT): HRESULT
  AddDirtyRect(FaceType: D3DCUBEMAP_FACES, pDirtyRect: RECT | null): HRESULT
}

export interface IDirect3DVolumeTexture8 extends IDirect3DBaseTexture8 {
  GetLevelDesc(Level: UINT, pDesc: D3DVOLUME_DESC): HRESULT
  GetVolumeLevel(Level: UINT, ppVolumeLevel: Ref<IDirect3DVolume8 | null>): HRESULT
  LockBox(Level: UINT, pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: DWORD): HRESULT
  UnlockBox(Level: UINT): HRESULT
  AddDirtyBox(pDirtyBox: D3DBOX | null): HRESULT
}

export interface IDirect3DSwapChain8 extends IUnknown {
  Present(pSourceRect: RECT | null, pDestRect: RECT | null, hDestWindowOverride: unknown, pDirtyRegion: unknown): HRESULT
  GetBackBuffer(BackBuffer: UINT, Type: D3DBACKBUFFER_TYPE, ppBackBuffer: Ref<IDirect3DSurface8 | null>): HRESULT
}

export interface IDirect3DDevice8 extends IUnknown {
  TestCooperativeLevel(): HRESULT
  GetAvailableTextureMem(): UINT
  ResourceManagerDiscardBytes(Bytes: DWORD): HRESULT
  GetDeviceCaps(pCaps: D3DCAPS8): HRESULT
  GetDisplayMode(pMode: D3DDISPLAYMODE): HRESULT
  SetCursorProperties(XHotSpot: UINT, YHotSpot: UINT, pCursorBitmap: IDirect3DSurface8 | null): HRESULT
  SetCursorPosition(XScreenSpace: UINT, YScreenSpace: UINT, Flags: DWORD): void
  ShowCursor(bShow: BOOL): BOOL
  CreateAdditionalSwapChain(pPresentationParameters: D3DPRESENT_PARAMETERS, pSwapChain: Ref<IDirect3DSwapChain8 | null>): HRESULT
  Reset(pPresentationParameters: D3DPRESENT_PARAMETERS): HRESULT
  Present(pSourceRect: RECT | null, pDestRect: RECT | null, hDestWindowOverride: unknown, pDirtyRegion: unknown): HRESULT
  GetBackBuffer(BackBuffer: UINT, Type: D3DBACKBUFFER_TYPE, ppBackBuffer: Ref<IDirect3DSurface8 | null>): HRESULT
  SetGammaRamp(Flags: DWORD, pRamp: D3DGAMMARAMP): void
  GetGammaRamp(pRamp: D3DGAMMARAMP): void
  CreateTexture(Width: UINT, Height: UINT, Levels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppTexture: Ref<IDirect3DTexture8 | null>): HRESULT
  CreateVolumeTexture(Width: UINT, Height: UINT, Depth: UINT, Levels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppVolumeTexture: Ref<IDirect3DVolumeTexture8 | null>): HRESULT
  CreateCubeTexture(EdgeLength: UINT, Levels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppCubeTexture: Ref<IDirect3DCubeTexture8 | null>): HRESULT
  CreateVertexBuffer(Length: UINT, Usage: DWORD, FVF: DWORD, Pool: D3DPOOL, ppVertexBuffer: Ref<IDirect3DVertexBuffer8 | null>): HRESULT
  CreateIndexBuffer(Length: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppIndexBuffer: Ref<IDirect3DIndexBuffer8 | null>): HRESULT
  CreateRenderTarget(Width: UINT, Height: UINT, Format: D3DFORMAT, MultiSample: D3DMULTISAMPLE_TYPE, Lockable: BOOL, ppSurface: Ref<IDirect3DSurface8 | null>): HRESULT
  CreateDepthStencilSurface(Width: UINT, Height: UINT, Format: D3DFORMAT, MultiSample: D3DMULTISAMPLE_TYPE, ppSurface: Ref<IDirect3DSurface8 | null>): HRESULT
  CreateImageSurface(Width: UINT, Height: UINT, Format: D3DFORMAT, ppSurface: Ref<IDirect3DSurface8 | null>): HRESULT
  CopyRects(pSourceSurface: IDirect3DSurface8, pSourceRectsArray: readonly RECT[] | null, cRects: UINT, pDestinationSurface: IDirect3DSurface8, pDestPointsArray: readonly POINT[] | null): HRESULT
  UpdateTexture(pSourceTexture: IDirect3DBaseTexture8, pDestinationTexture: IDirect3DBaseTexture8): HRESULT
  GetFrontBuffer(pDestSurface: IDirect3DSurface8): HRESULT
  SetRenderTarget(pRenderTarget: IDirect3DSurface8 | null, pNewZStencil: IDirect3DSurface8 | null): HRESULT
  GetRenderTarget(ppRenderTarget: Ref<IDirect3DSurface8 | null>): HRESULT
  GetDepthStencilSurface(ppZStencilSurface: Ref<IDirect3DSurface8 | null>): HRESULT
  BeginScene(): HRESULT
  EndScene(): HRESULT
  Clear(Count: DWORD, pRects: readonly D3DRECT[] | null, Flags: DWORD, Color: D3DCOLOR, Z: number, Stencil: DWORD): HRESULT
  SetTransform(State: D3DTRANSFORMSTATETYPE, pMatrix: D3DMATRIX): HRESULT
  GetTransform(State: D3DTRANSFORMSTATETYPE, pMatrix: D3DMATRIX): HRESULT
  SetViewport(pViewport: D3DVIEWPORT8): HRESULT
  GetViewport(pViewport: D3DVIEWPORT8): HRESULT
  SetMaterial(pMaterial: D3DMATERIAL8): HRESULT
  GetMaterial(pMaterial: D3DMATERIAL8): HRESULT
  SetLight(Index: DWORD, pLight: D3DLIGHT8): HRESULT
  GetLight(Index: DWORD, pLight: D3DLIGHT8): HRESULT
  LightEnable(Index: DWORD, Enable: BOOL): HRESULT
  GetLightEnable(Index: DWORD, pEnable: Ref<BOOL>): HRESULT
  /** Four numbers */
  SetClipPlane(Index: DWORD, pPlane: ArrayLike<number>): HRESULT
  SetRenderState(State: D3DRENDERSTATETYPE, Value: DWORD): HRESULT
  GetRenderState(State: D3DRENDERSTATETYPE, pValue: Ref<DWORD>): HRESULT
  GetTexture(Stage: DWORD, ppTexture: Ref<IDirect3DBaseTexture8 | null>): HRESULT
  SetTexture(Stage: DWORD, pTexture: IDirect3DBaseTexture8 | null): HRESULT
  GetTextureStageState(Stage: DWORD, Type: D3DTEXTURESTAGESTATETYPE, pValue: Ref<DWORD>): HRESULT
  SetTextureStageState(Stage: DWORD, Type: D3DTEXTURESTAGESTATETYPE, Value: DWORD): HRESULT
  ValidateDevice(pNumPasses: Ref<DWORD>): HRESULT
  /** 256 colours as D3DCOLOR; PALETTEENTRY of the C++ has them as r, g, b, a. */
  SetPaletteEntries(PaletteNumber: UINT, pEntries: Uint32Array): HRESULT
  SetCurrentTexturePalette(PaletteNumber: UINT): HRESULT
  DrawPrimitive(PrimitiveType: D3DPRIMITIVETYPE, StartVertex: UINT, PrimitiveCount: UINT): HRESULT
  DrawIndexedPrimitive(PrimitiveType: D3DPRIMITIVETYPE, minIndex: UINT, NumVertices: UINT, startIndex: UINT, primCount: UINT): HRESULT
  DrawPrimitiveUP(PrimitiveType: D3DPRIMITIVETYPE, PrimitiveCount: UINT, pVertexStreamZeroData: D3DPOINTER, VertexStreamZeroStride: UINT): HRESULT
  DrawIndexedPrimitiveUP(PrimitiveType: D3DPRIMITIVETYPE, MinVertexIndex: UINT, NumVertexIndices: UINT, PrimitiveCount: UINT, pIndexData: D3DPOINTER, IndexDataFormat: D3DFORMAT, pVertexStreamZeroData: D3DPOINTER, VertexStreamZeroStride: UINT): HRESULT
  /** pDeclaration: D3DVSD_... numbers up to D3DVSD_END(). pFunction: the file's or D3DXAssembleShader's DWORDs, null for the fixed pipeline. */
  CreateVertexShader(pDeclaration: ArrayLike<DWORD>, pFunction: Uint32Array | null, pHandle: Ref<DWORD>, Usage: DWORD): HRESULT
  /** A handle, or an FVF code for the fixed pipeline. */
  SetVertexShader(Handle: DWORD): HRESULT
  GetVertexShader(pHandle: Ref<DWORD>): HRESULT
  DeleteVertexShader(Handle: DWORD): HRESULT
  SetVertexShaderConstant(Register: DWORD, pConstantData: Float32Array, ConstantCount: DWORD): HRESULT
  SetStreamSource(StreamNumber: UINT, pStreamData: IDirect3DVertexBuffer8 | null, Stride: UINT): HRESULT
  SetIndices(pIndexData: IDirect3DIndexBuffer8 | null, BaseVertexIndex: UINT): HRESULT
  GetIndices(ppIndexData: Ref<IDirect3DIndexBuffer8 | null>, pBaseVertexIndex: Ref<UINT>): HRESULT
  CreatePixelShader(pFunction: Uint32Array, pHandle: Ref<DWORD>): HRESULT
  /** 0 is the fixed pipeline. */
  SetPixelShader(Handle: DWORD): HRESULT
  GetPixelShader(pHandle: Ref<DWORD>): HRESULT
  DeletePixelShader(Handle: DWORD): HRESULT
  SetPixelShaderConstant(Register: DWORD, pConstantData: Float32Array, ConstantCount: DWORD): HRESULT
}

/** Who draws. src/browser/d3d8.ts puts itself in before the engine starts. */
export const D3D8 = {
  Direct3DCreate8: null as ((SDKVersion: UINT) => IDirect3D8 | null) | null,
}
