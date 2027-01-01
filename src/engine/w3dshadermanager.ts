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
// Translated to TypeScript and changed: W3DShaderManager.h, W3DShaderManager.cpp.
//
// Of several versions of a shader only the one for cards with pixel shaders is here, since src/browser/d3d8.ts runs pixel shaders 1.1. Left out:
// - TerrainShader8Stage (TNT to GeForce 2) and TerrainShader2Stage::set (three passes), FlatTerrainShader2Stage: TerrainShaderPixelShader and FlatTerrainShaderPixelShader do it in one pass.
// - RoadShader2Stage for clouds and noise together: RoadShaderPixelShader. The other roads have no pixel shader in the original either.
// - ScreenBWFilterDOT3: ScreenBWFilter.
// - What asks for the graphics card and its driver: getChipset gives the best card. getCurrentVendor, getCurrentDriverVersion, getGPUPerformanceIndex and GetCPUBenchTime have no caller.
// The shaders themselves (shaders\*.pso) are files of the player's game.

import {
  ChipsetType, Coord2D, Coord3D, CustomScenePassModes, D3DBLEND_INVSRCALPHA, D3DBLEND_ONE, D3DBLEND_SRCALPHA, D3DCMP_ALWAYS, D3DCMP_EQUAL, D3DCMP_LESSEQUAL,
  D3DCOLORWRITEENABLE_ALPHA, D3DCOLORWRITEENABLE_BLUE, D3DCOLORWRITEENABLE_GREEN, D3DCOLORWRITEENABLE_RED, D3DERR_NOTFOUND, D3DFVF_DIFFUSE, D3DFVF_TEX1, D3DFVF_TEX2, D3DFVF_XYZRHW,
  D3DMULTISAMPLE_NONE, D3DPOINTER, D3DPOOL_DEFAULT, D3DPT_TRIANGLESTRIP, D3DRS_ALPHABLENDENABLE, D3DRS_COLORWRITEENABLE, D3DRS_DESTBLEND, D3DRS_LIGHTING, D3DRS_SRCBLEND, D3DRS_ZFUNC,
  D3DRS_ZWRITEENABLE, D3DSURFACE_DESC, D3DTADDRESS_CLAMP, D3DTADDRESS_WRAP, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTEXF_LINEAR, D3DTEXF_NONE, D3DTEXF_POINT, D3DTOP_DISABLE,
  D3DTOP_MODULATE, D3DTOP_SELECTARG1, D3DTOP_SELECTARG2, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_ADDRESSW, D3DTSS_ALPHAARG1, D3DTSS_ALPHAARG2, D3DTSS_ALPHAOP, D3DTSS_COLORARG1,
  D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTSS_MAGFILTER, D3DTSS_MINFILTER, D3DTSS_MIPFILTER, D3DTSS_TCI_CAMERASPACEPOSITION, D3DTSS_TCI_PASSTHRU, D3DTSS_TEXCOORDINDEX,
  D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_TEXTURE0, D3DTS_VIEW, D3DTTFF_COUNT2, D3DTTFF_DISABLE, D3DUSAGE_RENDERTARGET, D3DXMATRIX, D3DXMatrixInverse, D3DXMatrixMultiply, D3DXMatrixScaling,
  D3DXMatrixTranslation, D3DXVECTOR4, D3D_OK, DX8Wrapper, FAILED, File_access, FilterModes, FilterTypes, G, ICoord2D, MAP_XY_FACTOR, Matrix4x4, ShaderClass, ShaderClass_DepthCompareType,
  ShaderClass_DepthMaskType, ShaderClass_PriGradientType, TextureFilterClass_FILTER_TYPE_NONE, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, Vector3, VertexMaterialClass,
  VertexMaterialClass_PresetType, WW3D, WW3DAssetManager, ref,
  type DWORD, type HRESULT, type IDirect3DDevice8, type IDirect3DSurface8, type IDirect3DTexture8, type Ref, type TextureClass, type W3DShroud, type WaterTransparencySetting,
} from './all.ts'

/** Shaders that can do more than those of WW3D2. W3DShaderManager::ShaderTypes */
export const W3DShaderManager_ShaderTypes = {
  /** invalid shader type. */
  ST_INVALID: 0,
  /** shader to apply base terrain texture only */
  ST_TERRAIN_BASE: 1,
  /** base texture and clouds */
  ST_TERRAIN_BASE_NOISE1: 2,
  /** base texture and noise */
  ST_TERRAIN_BASE_NOISE2: 3,
  ST_TERRAIN_BASE_NOISE12: 4,
  /** shader to apply shroud texture projection. */
  ST_SHROUD_TEXTURE: 5,
  /** shader to apply alpha mask texture projection. */
  ST_MASK_TEXTURE: 6,
  ST_ROAD_BASE: 7,
  ST_ROAD_BASE_NOISE1: 8,
  ST_ROAD_BASE_NOISE2: 9,
  ST_ROAD_BASE_NOISE12: 10,
  /** shader to project clouds. */
  ST_CLOUD_TEXTURE: 11,
  ST_FLAT_TERRAIN_BASE: 12,
  ST_FLAT_TERRAIN_BASE_NOISE1: 13,
  ST_FLAT_TERRAIN_BASE_NOISE2: 14,
  ST_FLAT_TERRAIN_BASE_NOISE12: 15,
  ST_FLAT_SHROUD_TEXTURE: 16,
  ST_MAX: 17,
} as const
export type W3DShaderManager_ShaderTypes = (typeof W3DShaderManager_ShaderTypes)[keyof typeof W3DShaderManager_ShaderTypes]

const ST = W3DShaderManager_ShaderTypes
const { DC_GENERIC_PIXEL_SHADER_2_0 } = ChipsetType

const device = (): IDirect3DDevice8 => DX8Wrapper._Get_D3D_Device8()!
const stageState = (stage: number, state: number, value: number): void => DX8Wrapper.Set_DX8_Texture_Stage_State(stage, state, value)
const renderState = (state: number, value: number): void => DX8Wrapper.Set_DX8_Render_State(state, value)

// ---- what the shaders have in common

function address(stage: number, mode: number): void {
  stageState(stage, D3DTSS_ADDRESSU, mode)
  stageState(stage, D3DTSS_ADDRESSV, mode)
}

function filter(stage: number, min: number, mag: number): void {
  stageState(stage, D3DTSS_MINFILTER, min)
  stageState(stage, D3DTSS_MAGFILTER, mag)
}

/** The filter that the player has chosen for the ground */
function terrainFilter(stage: number): void {
  const TheGlobalData = G.TheWritableGlobalData!
  const type = TheGlobalData.m_bilinearTerrainTex || TheGlobalData.m_trilinearTerrainTex ? D3DTEXF_LINEAR : D3DTEXF_POINT
  filter(stage, type, type)
}

const terrainMipFilter = (): number => (G.TheWritableGlobalData!.m_trilinearTerrainTex ? D3DTEXF_LINEAR : D3DTEXF_POINT)

/** The place in the world gives the place in the texture. Two output coordinates are used. */
function projected(stage: number): void {
  stageState(stage, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_CAMERASPACEPOSITION)
  stageState(stage, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_COUNT2)
}

function notProjected(stage: number): void {
  stageState(stage, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
  stageState(stage, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | stage)
}

function modulate(stage: number, colorArg2: number, alphaOp: number): void {
  stageState(stage, D3DTSS_COLORARG1, D3DTA_TEXTURE)
  stageState(stage, D3DTSS_COLORARG2, colorArg2)
  stageState(stage, D3DTSS_COLOROP, D3DTOP_MODULATE)
  if (alphaOp !== D3DTOP_DISABLE) {
    stageState(stage, D3DTSS_ALPHAARG1, D3DTA_TEXTURE)
    stageState(stage, D3DTSS_ALPHAARG2, colorArg2)
  }
  stageState(stage, D3DTSS_ALPHAOP, alphaOp)
}

function setPrelitMaterial(): void {
  const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)!
  DX8Wrapper.Set_Material(vmat)
  vmat.Release_Ref() // no need to keep a reference since it's a preset.
}

const setShaderTexture = (stage: number, texture: number): void => {
  device().SetTexture(stage, W3DShaderManager.getShaderTexture(texture)!.Peek_D3D_Texture())
}

const curView = new Matrix4x4()
const inv = D3DXMATRIX()
const scale = D3DXMATRIX()
const offset = D3DXMATRIX()

/** Out of the space of the camera and back into the world */
function getViewInverse(): D3DXMATRIX {
  DX8Wrapper._Get_DX8_Transform(D3DTS_VIEW, curView)
  D3DXMatrixInverse(inv, null, curView.Row)
  return inv
}

/** One texel of the shroud over one of its cells */
function projectShroud(stage: number, shroud: W3DShroud): void {
  const width = shroud.getCellWidth()
  const height = shroud.getCellHeight()

  // We need to make all world coordinates be relative to the heightmap data origin since that is where the shroud begins.
  // Origin is shifted by 1 cell width/height to allow for unused border texels.
  if (G.TheTerrainRenderObject!.getMap()) D3DXMatrixTranslation(offset, width - shroud.getDrawOriginX(), height - shroud.getDrawOriginY(), 0)
  else D3DXMatrixTranslation(offset, 0, 0, 0)
  D3DXMatrixScaling(scale, 1 / (width * shroud.getTextureWidth()), 1 / (height * shroud.getTextureHeight()), 1)
  D3DXMatrixMultiply(curView.Row, getViewInverse(), offset)
  D3DXMatrixMultiply(curView.Row, curView.Row, scale)
  DX8Wrapper._Set_DX8_Transform(D3DTS_TEXTURE0 + stage, curView)
}

const xpos = ref(0)
const ypos = ref(0)
const quad = new D3DPOINTER().alloc(4 * 9 * 4)

/** Two triangles that cover the view: x y z rhw, diffuse and u v as a part of the whole screen. The corners are bottom right, top right, bottom left, top left. */
function setQuad(color: number, words = 7): void {
  const { f32, u32 } = quad
  const TheTacticalView = G.TheTacticalView!
  TheTacticalView.getOrigin(xpos, ypos)
  for (let i = 0, o = 0; i < 4; i++, o += words) {
    const x = xpos.value + (i < 2 ? TheTacticalView.getWidth() : 0)
    const y = ypos.value + (i & 1 ? 0 : TheTacticalView.getHeight())
    f32[o] = x - 0.5
    f32[o + 1] = y - 0.5
    f32[o + 2] = 0
    f32[o + 3] = 1
    u32[o + 4] = color
    f32[o + 5] = x / G.TheDisplay!.getWidth()
    f32[o + 6] = y / G.TheDisplay!.getHeight()
  }
}

function drawQuad(words = 7): void {
  device().SetVertexShader(D3DFVF_XYZRHW | D3DFVF_DIFFUSE | (words === 7 ? D3DFVF_TEX1 : D3DFVF_TEX2))
  device().DrawPrimitiveUP(D3DPT_TRIANGLESTRIP, 2, quad, words * 4)
}

/** A picture over the whole view, without the depth buffer */
function setScreenStates(shader: ShaderClass): void {
  // force WW3D2 system to set it's states so it won't later overwrite our custom settings.
  setPrelitMaterial()
  DX8Wrapper.Set_Shader(shader)
  DX8Wrapper.Set_Texture(0, null)
  DX8Wrapper.Set_Texture(1, null)
  DX8Wrapper.Apply_Render_State_Changes()

  renderState(D3DRS_ZFUNC, D3DCMP_ALWAYS)
  renderState(D3DRS_ZWRITEENABLE, 0)
}

// ---- Screen Shaders

export class W3DFilterInterface {
  /** perform any one time initialization and validation */
  init(): boolean { return false }
  /** release resources used by shader */
  shutdown(): void {}
  /** Set up at start of render. */
  preRender(skipRender: Ref<boolean>, _scenePassMode: Ref<CustomScenePassModes>): boolean {
    skipRender.value = false
    return false
  }
  /** Called after render. */
  postRender(_mode: FilterModes, _scrollDelta: Coord2D, _doExtraRender: Ref<boolean>): boolean { return false }
  /** In the place of both for a frame of which no picture is drawn: what counts pictures goes on. Whether the effect does. */
  passFrame(_mode: FilterModes): boolean { return true }
  /** Called when the filter is started, one time before the first prerender. */
  setup(_mode: FilterModes): boolean { return false }
  /** setup shader for the specified rendering pass. */
  protected set(_mode: FilterModes): boolean { return true }
  /** do any custom resetting necessary to bring W3D in sync. */
  protected reset(): void {
    device().SetTexture(0, null) // previously rendered frame inside this texture
    DX8Wrapper.Invalidate_Cached_Render_States()
  }
}

/**
 * The original draws the scene into a texture while there is hot air, and that reads from the texture into which it draws. WebGL cannot do so. As in the reference the smudges copy
 * the picture themselves, and this filter does nothing.
 */
export class ScreenDefaultFilter extends W3DFilterInterface {
  override init(): boolean {
    W3DFilters[FilterTypes.FT_VIEW_DEFAULT] = this
    return true
  }
  override setup(): boolean { return true }
}

/** How far a filter has come that is turned on or off over some frames */
class Fade {
  m_fadeFrames = 0
  /** 1 on, -1 off, 0 done */
  m_fadeDirection = 0
  m_curFadeFrame = 0
  m_curFadeValue = 0
  setFadeParameters(fadeFrames: number, direction: number): void {
    this.m_curFadeFrame = 0
    this.m_fadeFrames = fadeFrames
    this.m_fadeDirection = direction
  }
}

function endFilter(): void {
  G.TheTacticalView!.setViewFilterMode(FilterModes.FM_NULL_MODE)
  G.TheTacticalView!.setViewFilter(FilterTypes.FT_NULL_FILTER)
}

/** converts viewport to black & white. */
export class ScreenBWFilter extends W3DFilterInterface {
  /** D3D handle to pixel shader which tints texture to black & white. */
  private m_dwBWPixelShader = 0
  static readonly fade = new Fade()
  static setFadeParameters(fadeFrames: number, direction: number): void { ScreenBWFilter.fade.setFadeParameters(fadeFrames, direction) }

  override init(): boolean {
    ScreenBWFilter.fade.m_curFadeFrame = 0
    // Have to be able to render to texture.
    if (!W3DShaderManager.canRenderToTexture()) return false

    this.m_dwBWPixelShader = loadPixelShader('shaders\\monochrome.pso')
    if (!this.m_dwBWPixelShader) return false

    W3DFilters[FilterTypes.FT_VIEW_BW_FILTER] = this
    return true
  }

  override shutdown(): void {
    if (this.m_dwBWPixelShader) device().DeletePixelShader(this.m_dwBWPixelShader)
    this.m_dwBWPixelShader = 0
  }

  override setup(): boolean { return true }

  override preRender(skipRender: Ref<boolean>): boolean {
    skipRender.value = false
    W3DShaderManager.startRenderToTexture()
    return true
  }

  override postRender(mode: FilterModes): boolean {
    const tex = W3DShaderManager.endRenderToTexture()
    if (!tex) return false
    if (!this.set(mode)) return false

    device().SetTexture(0, tex) // previously rendered frame inside this texture
    setQuad(0xffffffff)
    drawQuad()

    this.reset()
    return true
  }

  override passFrame(): boolean {
    const { fade } = ScreenBWFilter
    if (fade.m_fadeDirection > 0) {
      // turning effect on
      fade.m_curFadeFrame++
      if (fade.m_curFadeFrame < fade.m_fadeFrames) fade.m_curFadeValue = fade.m_curFadeFrame / fade.m_fadeFrames
      else {
        fade.m_curFadeFrame = 0
        fade.m_curFadeValue = 1
        fade.m_fadeDirection = 0
      }
    } else if (fade.m_fadeDirection < 0) {
      // turning effect off
      fade.m_curFadeFrame++
      if (fade.m_curFadeFrame < fade.m_fadeFrames) fade.m_curFadeValue = 1 - fade.m_curFadeFrame / fade.m_fadeFrames
      else {
        fade.m_curFadeValue = 0
        endFilter()
        fade.m_curFadeFrame = 0
        fade.m_fadeDirection = 0
      }
    }
    return true
  }

  private static readonly luminance = D3DXVECTOR4(0.3, 0.59, 0.11, 1)
  private static readonly color = D3DXVECTOR4()
  private static readonly fadeValue = D3DXVECTOR4()

  protected override set(mode: FilterModes): boolean {
    if (mode <= FilterModes.FM_NULL_MODE) return false

    this.passFrame()
    const { fade, luminance, color, fadeValue } = ScreenBWFilter
    setScreenStates(ShaderClass._PresetOpaqueShader)
    DX8Wrapper.Apply_Render_State_Changes()

    device().SetPixelShader(this.m_dwBWPixelShader)
    device().SetPixelShaderConstant(0, luminance, 1)
    color.fill(1) // multiply color
    if (mode === FilterModes.FM_VIEW_BW_RED_AND_WHITE) color[1] = color[2] = 0
    if (mode === FilterModes.FM_VIEW_BW_GREEN_AND_WHITE) color[0] = color[2] = 0
    device().SetPixelShaderConstant(1, color, 1)
    fadeValue.fill(fade.m_curFadeValue, 0, 3)
    fadeValue[3] = 1
    device().SetPixelShaderConstant(2, fadeValue, 1)
    return true
  }

  protected override reset(): void {
    device().SetPixelShader(0) // turn off pixel shader
    super.reset()
  }
}

/** Fades screen between 2 different views of the scene with both being visible at once. */
export class ScreenCrossFadeFilter extends W3DFilterInterface {
  static readonly fade = new Fade()
  private static m_skipRender = false
  /** shape/pattern of the fade */
  private static m_fadePatternTexture: TextureClass | null = null
  static setFadeParameters(fadeFrames: number, direction: number): void { ScreenCrossFadeFilter.fade.setFadeParameters(fadeFrames, direction) }
  static getCurrentFadeValue(): number { return ScreenCrossFadeFilter.fade.m_curFadeValue }
  static getCurrentMaskTexture(): TextureClass | null { return ScreenCrossFadeFilter.m_fadePatternTexture }

  override init(): boolean {
    if (!G.TheDisplay) return false
    ScreenCrossFadeFilter.fade.m_curFadeFrame = 0

    // Have to be able to render to texture.
    if (!W3DShaderManager.canRenderToTexture()) return false

    // Load an alpha mask texture that will mix foreground/background views.
    const texture = (ScreenCrossFadeFilter.m_fadePatternTexture = WW3DAssetManager.Get_Instance()!.Get_Texture('exmask_g.tga'))
    if (!texture) return false
    texture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    texture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    texture.Get_Filter().Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)

    W3DFilters[FilterTypes.FT_VIEW_CROSSFADE] = this
    return true
  }

  override shutdown(): void {
    ScreenCrossFadeFilter.m_fadePatternTexture?.Release_Ref()
    ScreenCrossFadeFilter.m_fadePatternTexture = null
  }

  override setup(): boolean { return true }

  /** updated current state of fade and return true if not finished. */
  private updateFadeLevel(): boolean {
    const { fade } = ScreenCrossFadeFilter
    if (fade.m_fadeDirection > 0) {
      // turning effect on
      fade.m_curFadeFrame++
      if (fade.m_curFadeFrame < fade.m_fadeFrames) fade.m_curFadeValue = fade.m_curFadeFrame / fade.m_fadeFrames
      else {
        fade.m_curFadeFrame = 0
        fade.m_curFadeValue = 1
        fade.m_fadeDirection = 0
        return false
      }
    } else if (fade.m_fadeDirection < 0) {
      // turning effect off
      if (fade.m_curFadeFrame < fade.m_fadeFrames) {
        fade.m_curFadeValue = 1 - fade.m_curFadeFrame / fade.m_fadeFrames
        fade.m_curFadeFrame++
      } else {
        fade.m_curFadeValue = 0
        endFilter()
        fade.m_curFadeFrame = 0
        fade.m_fadeDirection = 0
        return false
      }
    }
    return true
  }

  override passFrame(): boolean {
    this.updateFadeLevel()
    return true
  }

  override preRender(skipRender: Ref<boolean>, scenePassMode: Ref<CustomScenePassModes>): boolean {
    if (this.updateFadeLevel()) {
      // if fade has not completed
      W3DShaderManager.startRenderToTexture()
      scenePassMode.value = CustomScenePassModes.SCENE_PASS_ALPHA_MASK
      skipRender.value = false
      ScreenCrossFadeFilter.m_skipRender = true // tell the postRender function not to draw into framebuffer yet.
    }
    return true
  }

  override postRender(mode: FilterModes, _scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean {
    if (ScreenCrossFadeFilter.m_skipRender) {
      // don't render anything to frame buffer because we still need to draw the new scene
      // that we're fading into.  Okay to render on the next call.
      ScreenCrossFadeFilter.m_skipRender = false
      doExtraRender.value = true
      W3DShaderManager.endRenderToTexture()
      return true
    }

    const tex = W3DShaderManager.getRenderTexture()
    if (!tex) return false
    if (!this.set(mode)) return false

    let radius = 0
    device().SetTexture(0, tex) // previously rendered frame inside this texture
    if (mode === FilterModes.FM_VIEW_CROSSFADE_CIRCLE) {
      device().SetTexture(1, ScreenCrossFadeFilter.m_fadePatternTexture!.Peek_D3D_Texture())
      // Use the current fade level to scale the mask texture, for other modes the texture
      // comes pre-scaled so doesn't require uv scaling.
      radius = maskRadius()
    }

    setQuad(0xffffffff, 9)
    for (let i = 0; i < 4; i++) {
      quad.f32[i * 9 + 7] = i < 2 ? 0.5 + radius : 0.5 - radius
      quad.f32[i * 9 + 8] = i & 1 ? 0.5 - radius : 0.5 + radius
    }
    drawQuad(9)

    this.reset()
    return true
  }

  protected override set(mode: FilterModes): boolean {
    if (mode <= FilterModes.FM_NULL_MODE) return false
    setScreenStates(ShaderClass._PresetAlphaShader)
    address(0, D3DTADDRESS_CLAMP)
    if (mode === FilterModes.FM_VIEW_CROSSFADE_CIRCLE) {
      // cross-fading using circle mask stored in stage 1
      modulate(1, D3DTA_CURRENT, D3DTOP_MODULATE)
      stageState(1, D3DTSS_TEXCOORDINDEX, 1)
      address(1, D3DTADDRESS_CLAMP)
      stageState(1, D3DTSS_MIPFILTER, D3DTEXF_NONE)
    }
    return true
  }

  protected override reset(): void {
    stageState(1, D3DTSS_COLOROP, D3DTOP_DISABLE)
    stageState(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
    super.reset()
  }
}

/** Half of the mask that is seen, in parts of the mask */
function maskRadius(): number {
  let radius = (1 - ScreenCrossFadeFilter.getCurrentFadeValue()) * 2
  if (radius <= 0) radius = 0.01
  return 0.5 / radius
}

const MAX_COUNT = 60
const COUNT_STEP = 5
const DEFAULT_PAN_FACTOR = 30

/** applies motion blur to viewport. */
export class ScreenMotionBlurFilter extends W3DFilterInterface {
  private m_maxCount = 0
  private m_lastFrame = 0
  private m_decrement = false
  private m_skipRender = false
  /** What lies in the texture is from before the camera jumped, or from before the effect. */
  private m_isSceneOld = true
  private m_additive = false
  private m_doZoomTo = false
  private readonly m_priorDelta = new Coord2D()
  private m_panFactor = 0
  private static readonly m_zoomToPos = new Coord3D()
  private static m_zoomToValid = false
  static setZoomToPos(pos: Coord3D | null): void {
    ScreenMotionBlurFilter.m_zoomToPos.set(pos!)
    ScreenMotionBlurFilter.m_zoomToValid = true
  }

  override init(): boolean {
    // Have to be able to render to texture.
    if (!W3DShaderManager.canRenderToTexture()) return false
    W3DFilters[FilterTypes.FT_VIEW_MOTION_BLUR_FILTER] = this
    return true
  }

  override preRender(skipRender: Ref<boolean>): boolean {
    skipRender.value = this.m_skipRender && !this.m_isSceneOld
    this.m_isSceneOld = false
    W3DShaderManager.startRenderToTexture()
    return true
  }

  override postRender(mode: FilterModes, scrollDelta: Coord2D): boolean {
    const tex = W3DShaderManager.endRenderToTexture()
    if (!tex) return false
    this.set(mode)

    let continueEffect = true
    device().SetTexture(0, tex) // previously rendered frame inside this texture
    setQuad(0xffffffff)

    renderState(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)
    renderState(D3DRS_DESTBLEND, this.m_additive ? D3DBLEND_ONE : D3DBLEND_INVSRCALPHA)
    renderState(D3DRS_ALPHABLENDENABLE, 0)
    DX8Wrapper.Apply_Render_State_Changes()

    let centerX = 0.5, centerY = 0.5
    let pan = false
    if (mode >= FilterModes.FM_VIEW_MB_PAN_ALPHA) {
      const len = Math.sqrt(scrollDelta.x * scrollDelta.x + scrollDelta.y * scrollDelta.y)
      centerY -= 0.5
      this.m_decrement = false
      this.m_maxCount = Math.trunc((len * 200 * this.m_panFactor) / DEFAULT_PAN_FACTOR)
      this.m_maxCount = Math.min(Math.max(this.m_maxCount, this.m_panFactor >> 1), this.m_panFactor)
      pan = true
      this.m_priorDelta.set(scrollDelta)
    } else if (mode === FilterModes.FM_VIEW_MB_END_PAN_ALPHA) {
      const len = Math.sqrt(this.m_priorDelta.x * this.m_priorDelta.x + this.m_priorDelta.y * this.m_priorDelta.y)
      if (len) {
        centerX += (0.5 * this.m_priorDelta.x) / len
        centerY -= (0.5 * this.m_priorDelta.y) / len
      }
      continueEffect = this.countPan()
      pan = true
    }

    if (pan) this.m_skipRender = false
    else continueEffect = this.count()

    if (!pan) this.shrink(centerX, centerY, Math.sqrt(1 - (this.m_maxCount / MAX_COUNT) * 0.9))
    device().SetTextureStageState(0, D3DTSS_ALPHAARG1, D3DTA_CURRENT)
    device().SetTextureStageState(0, D3DTSS_ALPHAARG2, D3DTA_TEXTURE)
    device().SetTextureStageState(0, D3DTSS_ALPHAOP, D3DTOP_SELECTARG1)
    drawQuad()
    renderState(D3DRS_ALPHABLENDENABLE, 1)
    DX8Wrapper.Apply_Render_State_Changes()

    const limit = Math.min(this.m_maxCount, 30)
    const factor = this.m_additive ? 0.98 : 0.99
    let alpha = 0x15
    if (this.m_additive) {
      alpha = 0x09
      if (this.m_maxCount > limit) alpha += Math.trunc((this.m_maxCount - limit) / 5)
      if (this.m_maxCount === MAX_COUNT) alpha += 60
    }
    for (let i = 0; i < 4; i++) quad.u32[i * 7 + 4] = (alpha << 24) | 0x00ffffff
    for (let j = 0; j < limit; j++) {
      this.shrink(centerX, centerY, pan ? factor + 0.006 : factor, factor)
      drawQuad()
    }

    this.m_lastFrame = G.TheGameLogic!.getFrame()
    this.reset()
    if (!continueEffect) ScreenMotionBlurFilter.m_zoomToValid = false
    return continueEffect
  }

  /** As many steps as there are frames. Whether the effect goes on */
  private count(): boolean {
    this.m_skipRender = false
    const frame = G.TheGameLogic!.getFrame()
    if (this.m_lastFrame === frame) return true
    this.m_lastFrame = frame
    this.m_maxCount += this.m_decrement ? -COUNT_STEP : COUNT_STEP
    if (this.m_decrement ? this.m_maxCount >= 1 : this.m_maxCount < MAX_COUNT) {
      this.m_skipRender = true
      return true
    }
    this.m_decrement = !this.m_decrement
    if (!this.m_decrement || !this.m_doZoomTo || !ScreenMotionBlurFilter.m_zoomToValid) return false
    G.TheTacticalView!.lookAt(ScreenMotionBlurFilter.m_zoomToPos)
    this.m_isSceneOld = true
    return true
  }
  private countPan(): boolean {
    this.m_decrement = false
    this.m_maxCount--
    return this.m_maxCount >= 2
  }
  override passFrame(mode: FilterModes): boolean {
    const goesOn = mode === FilterModes.FM_VIEW_MB_END_PAN_ALPHA ? this.countPan() : mode >= FilterModes.FM_VIEW_MB_PAN_ALPHA || this.count()
    if (!goesOn) ScreenMotionBlurFilter.m_zoomToValid = false
    return goesOn
  }

  /** The part of the picture that the quad shows, around a center */
  private shrink(centerX: number, centerY: number, factorX: number, factorY = factorX): void {
    const { f32 } = quad
    for (let o = 5; o < 4 * 7; o += 7) {
      f32[o] = (f32[o]! - centerX) * factorX + centerX
      f32[o + 1] = (f32[o + 1]! - centerY) * factorY + centerY
    }
  }

  override setup(mode: FilterModes): boolean {
    this.m_additive = mode === FilterModes.FM_VIEW_MB_IN_AND_OUT_SATURATE || mode === FilterModes.FM_VIEW_MB_IN_SATURATE || mode === FilterModes.FM_VIEW_MB_OUT_SATURATE
    this.m_doZoomTo = mode === FilterModes.FM_VIEW_MB_IN_AND_OUT_SATURATE || mode === FilterModes.FM_VIEW_MB_IN_AND_OUT_ALPHA
    if (mode >= FilterModes.FM_VIEW_MB_PAN_ALPHA) {
      this.m_panFactor = mode - FilterModes.FM_VIEW_MB_PAN_ALPHA
      if (this.m_panFactor < 1) this.m_panFactor = DEFAULT_PAN_FACTOR
    }
    if (mode !== FilterModes.FM_VIEW_MB_END_PAN_ALPHA) this.m_maxCount = 0
    this.m_decrement = false
    this.m_skipRender = false
    this.m_isSceneOld = true
    if (mode === FilterModes.FM_VIEW_MB_OUT_SATURATE || mode === FilterModes.FM_VIEW_MB_OUT_ALPHA) {
      this.m_maxCount = MAX_COUNT
      this.m_decrement = true
    }
    return true
  }

  protected override set(mode: FilterModes): boolean {
    if (mode > FilterModes.FM_NULL_MODE) {
      setScreenStates(ShaderClass._PresetOpaqueShader)
      DX8Wrapper.Apply_Render_State_Changes()
    }
    return true
  }
}

// ---- Shaders for things in the world

/** Shaders that can do more than those of WW3D2 */
abstract class W3DShaderInterface {
  /** perform any one time initialization and validation */
  abstract init(): boolean
  /** setup shader for the specified rendering pass. */
  abstract set(pass: number): void
  /** do any custom resetting necessary to bring W3D in sync. */
  abstract reset(): void
  /** release resources used by shader */
  shutdown(): void {}

  protected use(...shaders: W3DShaderManager_ShaderTypes[]): boolean {
    for (const shader of shaders) W3DShaders[shader] = this
    return true
  }
}

/** Shroud layer rendering shader */
class ShroudTextureShader extends W3DShaderInterface {
  private m_stageOfSet = 0
  override init(): boolean { return this.use(ST.ST_SHROUD_TEXTURE) }

  /** Setup a texture projection in the given stage that applies our shroud. */
  override set(stage: number): void {
    setPrelitMaterial()
    DX8Wrapper.Set_Texture(stage, W3DShaderManager.getShaderTexture(0)) // shroud always stored in texture 0
    if (stage === 0) DX8Wrapper.Set_Shader(ShaderClass._PresetMultiplicativeSpriteShader)
    DX8Wrapper.Apply_Render_State_Changes()

    projected(stage)
    renderState(D3DRS_ZFUNC, D3DCMP_EQUAL)
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) projectShroud(stage, shroud)
    this.m_stageOfSet = stage
  }

  override reset(): void {
    DX8Wrapper.Set_Texture(this.m_stageOfSet, null)
    renderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
    notProjected(this.m_stageOfSet)
  }
}

class FlatShroudTextureShader extends W3DShaderInterface {
  private m_stageOfSet = 0
  override init(): boolean { return this.use(ST.ST_FLAT_SHROUD_TEXTURE) }

  override set(stage: number): void {
    if (stage < 2) DX8Wrapper.Set_Texture(stage, W3DShaderManager.getShaderTexture(stage))
    else DX8Wrapper.Set_DX8_Texture(stage, W3DShaderManager.getShaderTexture(stage)!.Peek_D3D_Texture())
    modulate(stage, D3DTA_CURRENT, D3DTOP_DISABLE)
    projected(stage)
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) projectShroud(stage, shroud)
    this.m_stageOfSet = stage
  }

  override reset(): void {
    DX8Wrapper.Set_Texture(this.m_stageOfSet, null)
    renderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
    notProjected(this.m_stageOfSet)
  }
}

/** Mask layer rendering shader */
class MaskTextureShader extends W3DShaderInterface {
  private readonly centerPos = new Coord3D()
  private readonly screenPos = new ICoord2D()
  override init(): boolean { return this.use(ST.ST_MASK_TEXTURE) }

  override set(): void {
    const fadeLevel = ScreenCrossFadeFilter.getCurrentFadeValue()
    const { centerPos, screenPos } = this

    setPrelitMaterial()
    // For now we're always going to project the texture coming from the crossfade effect
    DX8Wrapper.Set_Texture(0, ScreenCrossFadeFilter.getCurrentMaskTexture())
    const shader = ShaderClass._PresetOpaqueShader.clone()
    shader.Set_Primary_Gradient(ShaderClass_PriGradientType.GRADIENT_DISABLE)
    DX8Wrapper.Set_Shader(shader)
    DX8Wrapper.Apply_Render_State_Changes()
    projected(0)

    // Find center of projection: for now assume terrain location at center of screen.
    const { TheTacticalView } = G
    if (TheTacticalView) {
      screenPos.x = TheTacticalView.getWidth() >> 1
      screenPos.y = TheTacticalView.getHeight() >> 1
      TheTacticalView.screenToTerrain(screenPos, centerPos)
    }

    D3DXMatrixTranslation(offset, -centerPos.x, -centerPos.y, 0)
    D3DXMatrixMultiply(curView.Row, getViewInverse(), offset)
    const worldTexel = (1 - fadeLevel) * 25 // 9 worked well for circle but weird shape requires more stretch to cover.
    if (worldTexel !== 0) {
      D3DXMatrixScaling(scale, 1 / (worldTexel * 128), 1 / (worldTexel * 128), 1)
      D3DXMatrixMultiply(curView.Row, curView.Row, scale)
      D3DXMatrixTranslation(offset, 0.5, 0.5, 0) // shift coordinates so center of projection falls at uv 0.5,0.5
      D3DXMatrixMultiply(curView.Row, curView.Row, offset)
    } else {
      D3DXMatrixScaling(scale, 0, 0, 1) // scaling by 0 will set uv coordinates to 0,0
      D3DXMatrixMultiply(curView.Row, curView.Row, scale)
    }
    DX8Wrapper._Set_DX8_Transform(D3DTS_TEXTURE0, curView)
  }

  override reset(): void {
    DX8Wrapper.Set_Texture(0, null)
    notProjected(0)
  }
}

/** covers 63/2 tiles */
const STRETCH_FACTOR = 1 / ((63 * MAP_XY_FACTOR) / 2)

/** Of the shader for all cards only what moves the clouds is left. */
const terrainShader2Stage = {
  /** How far the clouds move per second. */
  m_xSlidePerSecond: -0.02,
  m_ySlidePerSecond: 1.5 * -0.02,
  m_curTick: 0,
  m_xOffset: 0,
  m_yOffset: 0,

  init(): void {
    this.m_curTick = WW3D.Get_Sync_Time()
    this.m_xOffset = 0
    this.m_yOffset = 0
  },

  /** generate the uv coordinates for Noise1 (i.e clouds) */
  updateNoise1(stage: number): void {
    const now = WW3D.Get_Sync_Time()
    const delta = (now - this.m_curTick) | 0
    this.m_curTick = now
    this.m_xOffset = (this.m_xOffset + (this.m_xSlidePerSecond * delta) / 1000) % 1
    this.m_yOffset = (this.m_yOffset + (this.m_ySlidePerSecond * delta) / 1000) % 1
    this.project(stage, this.m_xOffset, this.m_yOffset)
  },

  /** generate the uv coordinates for Noise2 (i.e lightmap) */
  updateNoise2(stage: number): void { this.project(stage, 0, 0) },

  project(stage: number, x: number, y: number): void {
    D3DXMatrixScaling(scale, STRETCH_FACTOR, STRETCH_FACTOR, 1)
    D3DXMatrixTranslation(offset, x, y, 0)
    D3DXMatrixMultiply(curView.Row, getViewInverse(), scale)
    D3DXMatrixMultiply(curView.Row, curView.Row, offset)
    DX8Wrapper._Set_DX8_Transform(D3DTS_TEXTURE0 + stage, curView)
  },
}

/** Clouds, texture 2 of the ground */
function setTerrainClouds(stage: number): void {
  projected(stage)
  address(stage, D3DTADDRESS_WRAP)
  setShaderTexture(stage, 2)
  terrainShader2Stage.updateNoise1(stage)
  filter(stage, D3DTEXF_LINEAR, D3DTEXF_LINEAR)
}

/** Noise, texture 3 of the ground */
function setTerrainNoise(stage: number, min: number): void {
  projected(stage)
  address(stage, D3DTADDRESS_WRAP)
  setShaderTexture(stage, 3)
  terrainShader2Stage.updateNoise2(stage)
  filter(stage, min, D3DTEXF_LINEAR)
}

function resetTerrain(): void {
  // release references to textures
  for (let stage = 0; stage < 4; stage++) device().SetTexture(stage, null)
  device().SetPixelShader(0) // turn off pixel shader
  for (let stage = 0; stage < 4; stage++) notProjected(stage)
  DX8Wrapper.Invalidate_Cached_Render_States()
}

/** Pixel shader based terrain shader - fastest method for the newest cards. */
class TerrainShaderPixelShader extends W3DShaderInterface {
  /** handles to the pixel shaders: the ground alone, with one noise, with both */
  private m_dwBasePixelShader = 0
  private m_dwBaseNoise1PixelShader = 0
  private m_dwBaseNoise2PixelShader = 0

  override init(): boolean {
    terrainShader2Stage.init()
    this.m_dwBasePixelShader = loadPixelShader('shaders\\terrain.pso')
    this.m_dwBaseNoise1PixelShader = loadPixelShader('shaders\\terrainnoise.pso')
    this.m_dwBaseNoise2PixelShader = loadPixelShader('shaders\\terrainnoise2.pso')
    if (!this.m_dwBasePixelShader || !this.m_dwBaseNoise1PixelShader || !this.m_dwBaseNoise2PixelShader) return false
    return this.use(ST.ST_TERRAIN_BASE, ST.ST_TERRAIN_BASE_NOISE1, ST.ST_TERRAIN_BASE_NOISE2, ST.ST_TERRAIN_BASE_NOISE12)
  }

  override set(): void {
    // force WW3D2 system to set it's states so it won't later overwrite our custom settings.
    DX8Wrapper.Apply_Render_State_Changes()

    // setup base pass
    for (let stage = 0; stage < 2; stage++) {
      setShaderTexture(stage, stage)
      address(stage, D3DTADDRESS_CLAMP)
      stageState(stage, D3DTSS_TEXCOORDINDEX, stage) // tell pixel shader which UV set to use for each stage
      terrainFilter(stage)
    }
    stageState(0, D3DTSS_MIPFILTER, terrainMipFilter())
    stageState(1, D3DTSS_MIPFILTER, D3DTEXF_LINEAR)

    const shader = W3DShaderManager.getCurrentShader()
    if (shader === ST.ST_TERRAIN_BASE_NOISE12) {
      setTerrainClouds(2)
      setTerrainNoise(3, D3DTEXF_POINT)
      device().SetPixelShader(this.m_dwBaseNoise2PixelShader)
    } else if (shader === ST.ST_TERRAIN_BASE_NOISE1) {
      setTerrainClouds(2)
      device().SetPixelShader(this.m_dwBaseNoise1PixelShader)
    } else if (shader === ST.ST_TERRAIN_BASE_NOISE2) {
      setTerrainNoise(2, D3DTEXF_POINT)
      device().SetPixelShader(this.m_dwBaseNoise1PixelShader)
    } else device().SetPixelShader(this.m_dwBasePixelShader)
  }

  override reset(): void { resetTerrain() }

  override shutdown(): void {
    if (this.m_dwBasePixelShader) device().DeletePixelShader(this.m_dwBasePixelShader)
    if (this.m_dwBaseNoise1PixelShader) device().DeletePixelShader(this.m_dwBaseNoise1PixelShader)
    if (this.m_dwBaseNoise2PixelShader) device().DeletePixelShader(this.m_dwBaseNoise2PixelShader)
    this.m_dwBasePixelShader = this.m_dwBaseNoise1PixelShader = this.m_dwBaseNoise2PixelShader = 0
  }
}

/** The flat ground has one large texture for each of its tiles, and the shroud in the same pass. */
class FlatTerrainShaderPixelShader extends W3DShaderInterface {
  /** handles to the pixel shaders: the ground alone, with one more texture, with two, with three */
  private readonly m_dwPixelShaders = [0, 0, 0, 0]

  override init(): boolean {
    for (const [i, name] of ['fterrain0', 'fterrain', 'fterrainnoise', 'fterrainnoise2'].entries()) this.m_dwPixelShaders[i] = loadPixelShader(`shaders\\${name}.pso`)
    if (this.m_dwPixelShaders.includes(0)) return false
    return this.use(ST.ST_FLAT_TERRAIN_BASE, ST.ST_FLAT_TERRAIN_BASE_NOISE1, ST.ST_FLAT_TERRAIN_BASE_NOISE2, ST.ST_FLAT_TERRAIN_BASE_NOISE12)
  }

  override set(): void {
    address(0, D3DTADDRESS_CLAMP)
    DX8Wrapper.Set_Texture(0, W3DShaderManager.getShaderTexture(2))
    DX8Wrapper.Set_Texture(1, W3DShaderManager.getShaderTexture(2))
    // force WW3D2 system to set it's states so it won't later overwrite our custom settings.
    DX8Wrapper.Apply_Render_State_Changes()

    // The ground is in stage 1, the tile sets its texture later.
    address(1, D3DTADDRESS_CLAMP)
    stageState(1, D3DTSS_TEXCOORDINDEX, 0)
    stageState(1, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    terrainFilter(1)
    stageState(1, D3DTSS_MIPFILTER, terrainMipFilter())

    // The others are in stages 0, 2 and 3.
    let count = 0
    const stage = (): number => (count ? count + 1 : 0)
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (shroud) {
      projected(0)
      projectShroud(0, shroud)
      address(0, D3DTADDRESS_CLAMP)
      filter(0, D3DTEXF_LINEAR, D3DTEXF_LINEAR)
      device().SetTexture(0, shroud.getShroudTexture()!.Peek_D3D_Texture())
      count++
    }
    const shader = W3DShaderManager.getCurrentShader()
    if (shader === ST.ST_FLAT_TERRAIN_BASE_NOISE1 || shader === ST.ST_FLAT_TERRAIN_BASE_NOISE12) {
      setTerrainClouds(stage())
      count++
    }
    if (shader === ST.ST_FLAT_TERRAIN_BASE_NOISE2 || shader === ST.ST_FLAT_TERRAIN_BASE_NOISE12) {
      setTerrainNoise(stage(), D3DTEXF_LINEAR)
      count++
    }
    device().SetPixelShader(this.m_dwPixelShaders[count]!)
    renderState(D3DRS_ALPHABLENDENABLE, 0)
    DX8Wrapper.Apply_Render_State_Changes()
  }

  override reset(): void { resetTerrain() }

  override shutdown(): void {
    for (const handle of this.m_dwPixelShaders) if (handle) device().DeletePixelShader(handle)
    this.m_dwPixelShaders.fill(0)
  }
}

/** Cloud layer rendering shader - used for objects similar to terrain which only need the cloud layer. */
class CloudTextureShader extends W3DShaderInterface {
  private m_stageOfSet = 0
  override init(): boolean { return this.use(ST.ST_CLOUD_TEXTURE) }

  /** Setup a certain texture stage to project our cloud texture */
  override set(stage: number): void {
    projected(stage)
    terrainShader2Stage.updateNoise1(stage)
    filter(stage, D3DTEXF_LINEAR, D3DTEXF_LINEAR)
    address(stage, D3DTADDRESS_WRAP)
    modulate(stage, D3DTA_CURRENT, D3DTOP_MODULATE)
    setShaderTexture(stage, stage)
    this.m_stageOfSet = stage
  }

  override reset(): void {
    device().SetTexture(this.m_stageOfSet, null)
    notProjected(this.m_stageOfSet)
    stageState(this.m_stageOfSet, D3DTSS_COLOROP, D3DTOP_DISABLE)
    stageState(this.m_stageOfSet, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
  }
}

function setRoadStates(): void {
  // First stage always contains base texture.
  DX8Wrapper.Set_Texture(0, W3DShaderManager.getShaderTexture(0))
  // Force system to apply world/view transforms.
  DX8Wrapper.Apply_Render_State_Changes()
  stageState(0, D3DTSS_TEXCOORDINDEX, 0)

  renderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
  renderState(D3DRS_ZWRITEENABLE, 0)
  renderState(D3DRS_LIGHTING, 0)
  // blend roads into terrain
  renderState(D3DRS_ALPHABLENDENABLE, 1)
  renderState(D3DRS_SRCBLEND, D3DBLEND_SRCALPHA)
  renderState(D3DRS_DESTBLEND, D3DBLEND_INVSRCALPHA)
}

/** Clouds are texture 1 of a road, noise is texture 2. */
function setRoadNoise(stage: number, texture: 1 | 2): void {
  projected(stage)
  address(stage, D3DTADDRESS_WRAP)
  DX8Wrapper.Set_Texture(stage, W3DShaderManager.getShaderTexture(texture))
  if (texture === 1) terrainShader2Stage.updateNoise1(stage)
  else terrainShader2Stage.updateNoise2(stage)
  filter(stage, texture === 1 ? D3DTEXF_LINEAR : D3DTEXF_POINT, D3DTEXF_LINEAR)
}

/** Roads with clouds and noise */
class RoadShaderPixelShader extends W3DShaderInterface {
  private m_dwBaseNoise2PixelShader = 0

  override init(): boolean {
    this.m_dwBaseNoise2PixelShader = loadPixelShader('shaders\\roadnoise2.pso')
    return this.m_dwBaseNoise2PixelShader !== 0 && this.use(ST.ST_ROAD_BASE_NOISE12)
  }

  override set(): void {
    setRoadStates()
    stageState(0, D3DTSS_MIPFILTER, terrainMipFilter())
    stageState(1, D3DTSS_MIPFILTER, terrainMipFilter())
    setRoadNoise(1, 1)
    setRoadNoise(2, 2)
    device().SetPixelShader(this.m_dwBaseNoise2PixelShader)
  }

  override reset(): void {
    device().SetPixelShader(0) // turn off pixel shader
    for (let stage = 0; stage < 4; stage++) notProjected(stage)
    DX8Wrapper.Invalidate_Cached_Render_States()
  }

  override shutdown(): void {
    if (this.m_dwBaseNoise2PixelShader) device().DeletePixelShader(this.m_dwBaseNoise2PixelShader)
    this.m_dwBaseNoise2PixelShader = 0
  }
}

/** Roads with clouds or noise or without both */
class RoadShader2Stage extends W3DShaderInterface {
  override init(): boolean { return this.use(ST.ST_ROAD_BASE, ST.ST_ROAD_BASE_NOISE1, ST.ST_ROAD_BASE_NOISE2) }

  override set(): void {
    setRoadStates()
    // Modulate the diffuse color with the texture as lighting comes from diffuse.
    modulate(0, D3DTA_DIFFUSE, D3DTOP_MODULATE)
    const shader = W3DShaderManager.getCurrentShader()
    if (shader === ST.ST_ROAD_BASE) {
      stageState(1, D3DTSS_COLOROP, D3DTOP_DISABLE)
      stageState(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
      return
    }
    stageState(1, D3DTSS_MIPFILTER, terrainMipFilter())
    modulate(1, D3DTA_CURRENT, D3DTOP_MODULATE)
    setRoadNoise(1, shader === ST.ST_ROAD_BASE_NOISE1 ? 1 : 2)
  }

  override reset(): void {
    ShaderClass.Invalidate()
    notProjected(0)
    notProjected(1)
  }
}

/** Returns a handle, 0 if the file is missing. */
function loadPixelShader(strFilePath: string): number {
  const handle = ref(0)
  W3DShaderManager.LoadAndCreateD3DShader(strFilePath, null, 0, false, handle)
  return handle.value
}

const W3DShaders: (W3DShaderInterface | null)[] = new Array(ST.ST_MAX).fill(null)
const W3DFilters: (W3DFilterInterface | null)[] = new Array(FilterTypes.FT_MAX).fill(null)

const MasterShaderList: readonly W3DShaderInterface[] = [
  new TerrainShaderPixelShader(), new ShroudTextureShader(), new FlatShroudTextureShader(), new RoadShaderPixelShader(), new RoadShader2Stage(), new MaskTextureShader(),
  new CloudTextureShader(), new FlatTerrainShaderPixelShader(),
]
const MasterFilterList: readonly W3DFilterInterface[] = [new ScreenDefaultFilter(), new ScreenBWFilter(), new ScreenMotionBlurFilter(), new ScreenCrossFadeFilter()]

/** System for managing complex rendering settings which are either not handled by WW3D2 or need custom paths. */
export class W3DShaderManager {
  /** textures assigned to each of the possible stages */
  private static readonly m_Textures: (TextureClass | null)[] = new Array(8).fill(null)
  /** last shader that was set, and its pass */
  private static m_currentShader: W3DShaderManager_ShaderTypes = ST.ST_INVALID
  private static m_currentShaderPass = 0
  /** Last filter that was set. */
  private static m_currentFilter: FilterTypes = FilterTypes.FT_NULL_FILTER

  // Info for a render to texture surface for special effects.
  private static m_renderingToTexture = false
  /** previous render target */
  private static m_oldRenderSurface: IDirect3DSurface8 | null = null
  /** texture into which rendering will be redirected. */
  private static m_renderTexture: IDirect3DTexture8 | null = null
  /** new render target inside m_renderTexture */
  private static m_newRenderSurface: IDirect3DSurface8 | null = null
  /** previous depth buffer surface */
  private static m_oldDepthSurface: IDirect3DSurface8 | null = null

  static init(): void {
    // Some of our effects require an offscreen render target, so try creating it here.
    const surface = ref<IDirect3DSurface8 | null>(null)
    if (device().GetRenderTarget(surface) === D3D_OK) W3DShaderManager.m_oldRenderSurface = surface.value
    if (!W3DShaderManager.createRenderTexture()) W3DShaderManager.releaseRenderTexture()

    for (const shader of MasterShaderList) shader.init()
    for (const filter of MasterFilterList) filter.init()
  }

  private static createRenderTexture(): boolean {
    const self = W3DShaderManager
    if (!self.m_oldRenderSurface) return false
    const desc = new D3DSURFACE_DESC()
    self.m_oldRenderSurface.GetDesc(desc)
    // A depth buffer with several samples does not go with a texture.
    if (desc.MultiSampleType !== D3DMULTISAMPLE_NONE) return false

    const texture = ref<IDirect3DTexture8 | null>(null)
    if (device().CreateTexture(desc.Width, desc.Height, 1, D3DUSAGE_RENDERTARGET, desc.Format, D3DPOOL_DEFAULT, texture) !== D3D_OK) return false
    self.m_renderTexture = texture.value
    const surface = ref<IDirect3DSurface8 | null>(null)
    if (self.m_renderTexture!.GetSurfaceLevel(0, surface) !== D3D_OK) return false
    self.m_newRenderSurface = surface.value
    if (device().GetDepthStencilSurface(surface) !== D3D_OK) return false
    self.m_oldDepthSurface = surface.value
    return true
  }

  private static releaseRenderTexture(): void {
    const self = W3DShaderManager
    self.m_newRenderSurface?.Release()
    self.m_renderTexture?.Release()
    self.m_oldRenderSurface?.Release()
    self.m_oldDepthSurface?.Release()
    self.m_newRenderSurface = self.m_renderTexture = self.m_oldRenderSurface = self.m_oldDepthSurface = null
  }

  /** Any shaders which allocate resources will be allowed to free them */
  static shutdown(): void {
    W3DShaderManager.releaseRenderTexture()
    W3DShaderManager.m_currentShader = ST.ST_INVALID
    W3DShaderManager.m_currentFilter = FilterTypes.FT_NULL_FILTER
    // release any assets associated with a shader (vertex/pixel shaders, textures, etc.)
    for (const shader of MasterShaderList) shader.shutdown()
    for (const filter of MasterFilterList) filter.shutdown()
  }

  static getChipset(): ChipsetType { return (G.TheWritableGlobalData!.m_chipSetType || DC_GENERIC_PIXEL_SHADER_2_0) as ChipsetType }

  /** Specify all textures (up to 8) which can be accessed by the shaders. */
  static setTexture(stage: number, texture: TextureClass | null): void { W3DShaderManager.m_Textures[stage] = texture }
  static getShaderTexture(stage: number): TextureClass | null { return W3DShaderManager.m_Textures[stage]! }
  /** Return last activated shader. */
  static getCurrentShader(): W3DShaderManager_ShaderTypes { return W3DShaderManager.m_currentShader }

  /** rendering passes required for shader: all that are left need one. */
  static getShaderPasses(shader: W3DShaderManager_ShaderTypes): number { return W3DShaders[shader] ? 1 : 0 }

  /** Must call this method before each rendering pass in order to perform proper D3D setup for each shader. */
  static setShader(shader: W3DShaderManager_ShaderTypes, pass: number): void {
    if (shader === W3DShaderManager.m_currentShader && pass === W3DShaderManager.m_currentShaderPass) return // shader is already set
    W3DShaderManager.m_currentShader = shader
    W3DShaderManager.m_currentShaderPass = pass
    W3DShaders[shader]?.set(pass)
  }

  /** Must call this method after all polygons and rendering passes have been submitted. */
  static resetShader(shader: W3DShaderManager_ShaderTypes): void {
    if (W3DShaderManager.m_currentShader === ST.ST_INVALID) return // last shader is already reset.
    W3DShaders[shader]?.reset()
    W3DShaderManager.m_currentShader = ST.ST_INVALID
  }

  /** Set shroud in a texture stage. */
  static setShroudTex(stage: number): boolean {
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (!shroud) return false
    DX8Wrapper.Set_Texture(stage, shroud.getShroudTexture())
    projected(stage)
    modulate(stage, D3DTA_CURRENT, D3DTOP_SELECTARG2)
    projectShroud(stage, shroud)
    return true
  }

  /** Loads a .vso or a .pso file and creates a vertex or a pixel shader for it */
  static LoadAndCreateD3DShader(strFilePath: string, pDeclaration: ArrayLike<DWORD> | null, Usage: DWORD, vertexShader: boolean, pHandle: Ref<DWORD>): HRESULT {
    const file = G.TheFileSystem!.openFile(strFilePath, File_access.READ | File_access.BINARY)
    if (!file) return D3DERR_NOTFOUND
    const bytes = file.readEntireAndClose()
    const shader = new Uint32Array(bytes.slice(0, bytes.length & ~3).buffer)
    const hr = vertexShader ? device().CreateVertexShader(pDeclaration!, shader, pHandle, Usage) : device().CreatePixelShader(shader, pHandle)
    if (FAILED(hr)) pHandle.value = 0
    return hr
  }

  // Filter methods

  /** Call to view filter shaders before rendering starts. */
  static filterPreRender(filter: FilterTypes, skipRender: Ref<boolean>, scenePassMode: Ref<CustomScenePassModes>): boolean {
    const result = W3DFilters[filter]?.preRender(skipRender, scenePassMode) ?? false
    if (result) W3DShaderManager.m_currentFilter = filter
    return result
  }

  /** Call to view filter shaders after rendering is complete. */
  static filterPostRender(filter: FilterTypes, mode: FilterModes, scrollDelta: Coord2D, doExtraRender: Ref<boolean>): boolean {
    if (W3DFilters[filter]) return W3DFilters[filter].postRender(mode, scrollDelta, doExtraRender)
    W3DShaderManager.m_currentFilter = FilterTypes.FT_NULL_FILTER
    return false
  }

  static filterPassFrame(filter: FilterTypes, mode: FilterModes): boolean { return W3DFilters[filter]?.passFrame(mode) ?? false }

  static filterSetup(filter: FilterTypes, mode: FilterModes): boolean { return W3DFilters[filter]?.setup(mode) ?? false }

  // Support routines for filter methods.

  static canRenderToTexture(): boolean { return W3DShaderManager.m_oldRenderSurface !== null && W3DShaderManager.m_newRenderSurface !== null }

  /** Draws 2 triangles covering the viewport given the current render states */
  static drawViewport(color: number): void {
    setQuad(color)
    drawQuad()
  }

  static startRenderToTexture(): void {
    const self = W3DShaderManager
    if (self.m_renderingToTexture || !self.m_newRenderSurface || !self.m_oldDepthSurface) return
    if (device().SetRenderTarget(self.m_newRenderSurface, self.m_oldDepthSurface) !== D3D_OK) return
    self.m_renderingToTexture = true
    if (!G.TheWritableGlobalData!.m_showSoftWaterEdge) return

    // Soft water edges use frame buffer destination alpha so we must clear it to a known value.
    const { m_minWaterOpacity } = G.TheWaterTransparency!.getFinalOverride() as WaterTransparencySetting
    if (self.m_currentFilter === FilterTypes.FT_VIEW_MOTION_BLUR_FILTER || self.m_currentFilter === FilterTypes.FT_VIEW_CROSSFADE) {
      // these filters rely on the previous frame being visible so we must be careful about clearing frame buffer.  Only clear the alpha channel
      renderState(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_ALPHA)
      const shader = ShaderClass._PresetOpaqueSolidShader.clone()
      shader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_ALWAYS)
      shader.Set_Depth_Mask(ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE)
      DX8Wrapper.Set_Shader(shader)
      setPrelitMaterial()
      self.drawViewport((0x00ffffff | (Math.trunc(m_minWaterOpacity * 255) << 24)) >>> 0)
      renderState(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_RED | D3DCOLORWRITEENABLE_GREEN | D3DCOLORWRITEENABLE_BLUE) // disable writes to alpha
    } else DX8Wrapper.Clear(true, false, new Vector3(0, 0, 0), m_minWaterOpacity) // normal clear that overwrites everything.
  }

  /** Ends render to texture, & returns texture. */
  static endRenderToTexture(): IDirect3DTexture8 | null {
    const self = W3DShaderManager
    if (!self.m_renderingToTexture) return null
    if (device().SetRenderTarget(self.m_oldRenderSurface, self.m_oldDepthSurface) === D3D_OK) {
      // assume render target texure will be in stage 0.  Most hardware has "conditional" support for
      // non-power-of-2 textures so we must force some required states:
      address(0, D3DTADDRESS_CLAMP)
      stageState(0, D3DTSS_ADDRESSW, D3DTADDRESS_CLAMP)
      filter(0, D3DTEXF_LINEAR, D3DTEXF_LINEAR)
      stageState(0, D3DTSS_MIPFILTER, D3DTEXF_NONE)
      self.m_renderingToTexture = false
    }
    return self.m_renderTexture
  }

  /** returns last used render target texture. It does not survive a reset of the device. */
  static getRenderTexture(): IDirect3DTexture8 | null { return W3DShaderManager.m_renderTexture }
}
