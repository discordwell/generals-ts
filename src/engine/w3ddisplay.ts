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

// Translated to TypeScript and changed: W3DDisplay.h and W3DDisplay.cpp, and what the draw modules need of W3DScene.h, W3DDynamicLight.h, W3DShadow.h, W3DTerrainTracks.h, line3d.h and segline.h.
//
// Render objects, bones and animations exist without a screen as well, since the simulation reads them: m_assetManager is always there. What only draws is an interface
// here. A run without a screen leaves these null, as the reference does with -headless: m_3DScene, m_lines, G.TheW3DShadowManager, G.TheProjectedShadowManager and
// G.TheTerrainTracksRenderObjClassSystem.
//
// Left out: what only a debug build or its command line shows (W3DDebugDisplay, gatherDebugStats, drawDebugStats, drawFPSStats, drawFramerateBar, the counts of Debug_Statistics, dumpModelAssets,
// dumpAssetUsage), the browser window of DX8WebBrowser, and Reset_D3D_Device, since a browser takes no device away when another window comes to the front.
//
// Taken over from the reference: one string for the text of a film scene and not a new one for each picture, and modes of the display that are not 4:3.

import {
  CellShroudStatus, ClipLine2D, Clock, type Coord3D, D3DLOCKED_RECT, D3DLOCK_READONLY, D3DSURFACE_DESC, D3D_OK, DX8Wrapper, Display, Display_DrawImageMode, type DisplayString, type Drawable, DynamicGameLODLevel, File_access, G, GameMakeColor, type HoldsResources,
  ICoord2D, type IDirect3DDevice8, type IDirect3DSurface8, IRegion2D, type Image, ImageStatus, LightClass, LightClass_FlagsType, LightClass_LightType, type LightClass_StandIn, Matrix3D, PATHFIND_CELL_SIZE_F, PredictiveLODOptimizerClass, type RGBColor,
  RTS2DScene, RTS3DInterfaceScene, RTS3DScene, RectClass, type Ref, Render2DClass, type RenderObjClass, type ResolutionDescClass, type SceneClass, type Shadow, type Shadow_ShadowTypeInfo, SortingRendererClass, StaticGameLODLevel, TerrainLOD,
  type TextureClass, type TimeOfDay, Vector2, Vector3, type VideoBuffer, VideoBuffer_Type, W3DAssetManager, W3DFileSystem, type W3DProjectedShadowManager, W3DShaderManager, W3DVideoBuffer, type W3DView, W3DViewFile,
  WW3D, WW3DErrorType, WWMath, _AggregateLoader, _ParticleEmitterLoader, ref, toInt, translate_AsciiString,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround

export interface W3DDynamicLight_StandIn {
  setEnabled(enabled: boolean): void
  Set_Ambient(color: Vector3): void
  Set_Diffuse(color: Vector3): void
  Set_Position(pos: Vector3): void
  Set_Far_Attenuation_Range(fStart: number, fEnd: number): void
  /** Cause the light to fade out over a period of frames. */
  setFrameFade(frameIncreaseTime: number, decayFrameTime: number): void
  setDecayRange(): void
  setDecayColor(): void
}

export interface RTS3DScene_StandIn extends SceneClass {
  getADynamicLight(): W3DDynamicLight_StandIn | null
  /** All lights but the dynamic ones: the C++ has createLightsIterator. */
  getLightList(): readonly LightClass_StandIn[]
  getDynamicLights(): readonly LightClass_StandIn[]
}

export interface W3DShadowManager_StandIn extends HoldsResources {
  init(): void
  Reset(): void
  setTimeOfDay(tod: TimeOfDay): void
  destroy(): void
  /** sets the shadow color and alpha, value in ARGB format. */
  setShadowColor(color: number): void
  addShadow(robj: RenderObjClass | null, shadowInfo?: Shadow_ShadowTypeInfo | null, draw?: Drawable | null): Shadow | null
  removeShadow(shadow: Shadow): void
}

export interface TerrainTracksRenderObjClass_StandIn {
  addEdgeToTrack(x: number, y: number): void
  addCapEdgeToTrack(x: number, y: number): void
  setAirborne(): void
  setOwnerDrawable(owner: Drawable | null): void
}

export interface TerrainTracksRenderObjClassSystem_StandIn extends HoldsResources {
  init(TerrainTracksScene: SceneClass): void
  Reset(): void
  destroy(): void
  update(): void
  setDetail(): void
  bindTrack(renderObject: RenderObjClass, length: number, texturename: string): TerrainTracksRenderObjClass_StandIn | null
  unbindTrack(mod: TerrainTracksRenderObjClass_StandIn): void
}

/** A straight beam (line3d.h). It keeps no Vector3 that it is given. */
export interface Line3DClass_StandIn extends RenderObjClass {
  Reset(new_start: Vector3, new_end: Vector3): void
  Reset_Vector3_Vector3_float(new_start: Vector3, new_end: Vector3, new_width: number): void
  Re_Color(r: number, g: number, b: number): void
  Set_Opacity(opacity: number): void
}

/** SegLineRendererClass::TextureMapMode: tiled continuously over the line. */
export const SegLineRendererClass_TILED_TEXTURE_MAP = 2

/** A thick line through several points (segline.h). It keeps no Vector3 that it is given. */
export interface SegmentedLineClass_StandIn extends RenderObjClass {
  Set_Points(num_points: number, locs: readonly Vector3[]): void
  Set_Texture(texture: TextureClass | null): void
  /** One of the presets of ShaderClass_StandIn, by its name. */
  Set_Shader(shader: '_PresetAdditiveShader' | '_PresetAdditiveSpriteShader'): void
  Set_Width(width: number): void
  Set_Color(color: Vector3): void
  Set_Texture_Mapping_Mode(mode: number): void
  /** Number of times to tile the texture across each segment. */
  Set_Texture_Tile_Factor(factor: number): void
  Set_UV_Offset_Rate(rate: Vector2): void
}

/** `new Line3DClass_StandIn(...)` and `new SegmentedLineClass_StandIn` of the C++. */
export interface W3DLines {
  newLine3DClass(start: Vector3, end: Vector3, width: number, r: number, g: number, b: number, opacity: number): Line3DClass_StandIn
  newSegmentedLineClass(): SegmentedLineClass_StandIn
}

const W3D_DISPLAY_DEFAULT_BIT_DEPTH = 32
/** LightEnvironmentClass::MAX_LIGHTS */
const MAX_LIGHTS = 4
const MIN_DISPLAY_RESOLUTION_X = 800
/** WW3D::PrelitModeEnum */
const PRELIT_MODE_LIGHTMAP_MULTI_PASS = 1
/** 1000 ms. */
const LETTER_BOX_FADE_TIME = 1000

/** the last 30 frames */
const FPS_HISTORY_SIZE = 30
/** largest frame interval (seconds) we accept before ignoring it as a momentary "spike" */
const MaximumFrameTimeCutoff = 0.5

/** The variables of W3DDisplay.cpp and those that its functions keep from call to call. */
export const W3DDisplayFile = {
  lastUpdateTime: 0,
  historyOffset: 0,
  numSamples: 0,
  fpsHistory: new Float64Array(FPS_HISTORY_SIZE),
  syncTime: 0,
  lastFrame: 0xffffffff,
  prevTime: 0,
  timeMultiplierCounter: 1,
  frame_number: 1,
}

const black = new Vector3(0, 0, 0)
const noUV = new Vector2(0, 0)
const rect = new RectClass()
const clipped_rect = new RectClass()
const uv_rect = new RectClass()
const clipped_uv_rect = new RectClass()
const v0 = new Vector2()
const v1 = new Vector2()
const v2 = new Vector2()
const uv0 = new Vector2()
const uv1 = new Vector2()
const uv2 = new Vector2()
const xAxis = new Vector3(1, 0, 0)
const yAxis = new Vector3(0, 1, 0)
const color3 = new Vector3()
const vector = new Vector3()
const lineStart = new ICoord2D()
const lineEnd = new ICoord2D()
const clippedStart = new ICoord2D()
const clippedEnd = new ICoord2D()
const sizeX = ref(0)
const sizeY = ref(0)

const { DRAW_IMAGE_ALPHA, DRAW_IMAGE_GRAYSCALE, DRAW_IMAGE_ADDITIVE, DRAW_IMAGE_SOLID } = Display_DrawImageMode

/** W3D implementation of the game display which is responsible for creating all interaction with the screen and updating the display */
export class W3DDisplay extends Display {
  /** our 3d scene representation */
  static m_3DScene: (RTS3DScene & RTS3DScene_StandIn) | null = null
  /** our 2d scene representation */
  static m_2DScene: RTS2DScene | null = null
  /** our 3d interface scene that draws last (for 3d mouse cursor, etc) */
  static m_3DInterfaceScene: RTS3DInterfaceScene | null = null
  static m_assetManager: W3DAssetManager | null = null
  /** What makes the lines of the draw modules. */
  static m_lines: W3DLines | null = null

  m_initialized: boolean = false
  m_myLight: (LightClass | null)[] = Array.from({ length: MAX_LIGHTS }, () => null)
  /** interface for common 2D functions */
  m_2DRender: Render2DClass | null = null
  /** the clipping region for images */
  readonly m_clipRegion: IRegion2D = new IRegion2D()
  /** used by 2D drawing operations to define clip re */
  m_isClippedEnabled: boolean = false
  /** average fps over the last 30 frames. */
  m_averageFPS: number
  /** Of the reference. */
  m_cinematicDisplayString: DisplayString | null = null
  private m_TheW3DFileSystem: W3DFileSystem | null = null

  constructor() {
    super()
    W3DDisplay.m_assetManager = null
    W3DDisplay.m_3DScene = null
    W3DDisplay.m_2DScene = null
    W3DDisplay.m_3DInterfaceScene = null
    this.m_averageFPS = G.TheWritableGlobalData!.m_framesPerSecondLimit
  }

  override destroy(): void {
    if (this.m_cinematicDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_cinematicDisplayString)
    this.m_cinematicDisplayString = null

    // delete 2D renderer
    if (this.m_2DRender) {
      this.m_2DRender.Reset()
      this.m_2DRender.destroy()
      this.m_2DRender = null
    }

    // delete all our views now since they are W3D views and we need to free them BEFORE we shutdown W3D
    Display.prototype.deleteViews.call(this)

    W3DDisplay.m_3DScene?.Release_Ref()
    W3DDisplay.m_3DScene = null
    W3DDisplay.m_2DScene?.Release_Ref()
    W3DDisplay.m_2DScene = null
    W3DDisplay.m_3DInterfaceScene?.Release_Ref()
    W3DDisplay.m_3DInterfaceScene = null
    for (let j = 0; j < this.m_myLight.length; j++) {
      this.m_myLight[j]?.destroy()
      this.m_myLight[j] = null
    }

    PredictiveLODOptimizerClass.Free()

    // shutdown
    W3DShaderManager.shutdown()
    W3DDisplay.m_assetManager?.destroy()
    W3DDisplay.m_assetManager = null
    WW3D.Shutdown()
    WWMath.Shutdown()
    this.m_TheW3DFileSystem?.destroy()
    this.m_TheW3DFileSystem = null
    super.destroy()
  }

  /** Return number of screen modes supported by the current device */
  override getDisplayModeCount(): number {
    let numResolutions = 0
    for (const res of (WW3D.Get_Render_Device_Desc(0).Enumerate_Resolutions() as readonly ResolutionDescClass[])) if (isResolutionSupported(res)) numResolutions++
    return numResolutions
  }

  override getDisplayModeDescription(modeIndex: number, xres: Ref<number>, yres: Ref<number>, bitDepth: Ref<number>): void {
    let numResolutions = 0
    for (const res of (WW3D.Get_Render_Device_Desc(0).Enumerate_Resolutions() as readonly ResolutionDescClass[])) {
      // Is this the resolution we are looking for?
      if (isResolutionSupported(res) && numResolutions++ === modeIndex) {
        // found the mode
        xres.value = res.Width
        yres.value = res.Height
        bitDepth.value = res.BitDepth
        return
      }
    }
  }

  override setGamma(gamma: number, bright: number, contrast: number, calibrate: boolean): void {
    if (this.m_windowed) return // we don't allow gamma to change in window because it would affect desktop.

    DX8Wrapper.Set_Gamma(gamma, bright, contrast, calibrate, false)
  }

  /** Set resolution of display */
  override setDisplayMode(xres: number, yres: number, bitdepth: number, windowed: boolean): boolean {
    if (WW3D.Set_Device_Resolution(xres, yres, bitdepth, windowed ? 1 : 0, true) === WW3DErrorType.WW3D_ERROR_OK) {
      Render2DClass.Set_Screen_Resolution(new RectClass(0, 0, xres, yres))
      super.setDisplayMode(xres, yres, bitdepth, windowed)
      return true
    }

    // set back to the original mode.
    WW3D.Set_Device_Resolution(this.getWidth(), this.getHeight(), this.getBitDepth(), this.getWindowed() ? 1 : 0, true)
    Render2DClass.Set_Screen_Resolution(new RectClass(0, 0, this.getWidth(), this.getHeight()))
    super.setDisplayMode(this.getWidth(), this.getHeight(), this.getBitDepth(), this.getWindowed())
    return false // did not change to a new mode.
  }

  /** Set width of display */
  override setWidth(width: number): void {
    // extending functionality
    super.setWidth(width)

    // our 2D renderer will use mapping coords to make (0,0) the upper left of the screen with (width,height) at the lower right
    this.m_2DRender!.Set_Coordinate_Range(new RectClass(0, 0, this.getWidth(), this.getHeight()))
  }

  /** Set height of display */
  override setHeight(height: number): void {
    // extending functionality
    super.setHeight(height)

    // our 2D renderer will use mapping coords to make (0,0) the upper left of the screen with (width,height) at the lower right
    this.m_2DRender!.Set_Coordinate_Range(new RectClass(0, 0, this.getWidth(), this.getHeight()))
  }

  /** Initialize or re-initialize the W3D display system.  Here we need to create our window, and get our 3D hardware setup and online */
  override init(): void {
    // call our base class init, this method should be able to handle re-entry with its own logic
    super.init()

    // handle re-entry for ourselves
    if (this.m_initialized) return

    const TheGlobalData = G.TheWritableGlobalData!

    // Override the W3D File system
    this.m_TheW3DFileSystem = new W3DFileSystem()

    // init the Westwood math library
    WWMath.Init()

    // create our 3D interface scene
    W3DDisplay.m_3DInterfaceScene = new RTS3DInterfaceScene()
    W3DDisplay.m_3DInterfaceScene.Set_Ambient_Light(new Vector3(1, 1, 1))

    // create our 2D scene
    W3DDisplay.m_2DScene = new RTS2DScene()
    W3DDisplay.m_2DScene.Set_Ambient_Light(new Vector3(1, 1, 1))

    // create our 3D scene
    const m_3DScene = (W3DDisplay.m_3DScene = new RTS3DScene() as RTS3DScene & RTS3DScene_StandIn)

    for (let lindex = 0; lindex < TheGlobalData.m_numGlobalLights; lindex++) this.m_myLight[lindex] = new LightClass(LightClass_LightType.DIRECTIONAL)

    this.setTimeOfDay(TheGlobalData.m_timeOfDay) // set each light to correct values for given time

    for (let lindex = 0; lindex < TheGlobalData.m_numGlobalLights; lindex++) m_3DScene.setGlobalLight(this.m_myLight[lindex]!, lindex)

    // create a new asset manager
    const m_assetManager = (W3DDisplay.m_assetManager = new W3DAssetManager())
    m_assetManager.Register_Prototype_Loader(_ParticleEmitterLoader)
    m_assetManager.Register_Prototype_Loader(_AggregateLoader)
    m_assetManager.Set_WW3D_Load_On_Demand(true)

    if (TheGlobalData.m_incrementalAGPBuf) SortingRendererClass.SetMinVertexBufferSize(1)
    if (WW3D.Init(null) !== WW3DErrorType.WW3D_ERROR_OK) throw new Error('ERROR_INVALID_D3D') // failed to initialize.

    WW3D.Set_Prelit_Mode(PRELIT_MODE_LIGHTMAP_MULTI_PASS)
    WW3D.Set_Collision_Box_Display_Mask(0x00) // set to 0xff to make collision boxes visible
    WW3D.Enable_Static_Sort_Lists(true)
    WW3D.Set_Thumbnail_Enabled(false)
    WW3D.Set_Screen_UV_Bias(true) // this makes text look good :)
    WW3D.Set_Texture_Bitdepth(32)

    this.setWindowed(TheGlobalData.m_windowed)

    // create a 2D renderer helper
    this.m_2DRender = new Render2DClass()

    // set our default width and height and bit depth
    this.setWidth(TheGlobalData.m_xResolution)
    this.setHeight(TheGlobalData.m_yResolution)
    this.setBitDepth(W3D_DISPLAY_DEFAULT_BIT_DEPTH)

    if (WW3D.Set_Render_Device(0, this.getWidth(), this.getHeight(), this.getBitDepth(), this.getWindowed() ? 1 : 0, true) !== WW3DErrorType.WW3D_ERROR_OK) {
      // Getting the device at the default bit depth (32) didn't work, so try getting a 16 bit display.  (Voodoo 1-3 only supported 16 bit.) jba.
      this.setBitDepth(16)
      if (WW3D.Set_Render_Device(0, this.getWidth(), this.getHeight(), this.getBitDepth(), this.getWindowed() ? 1 : 0, true) !== WW3DErrorType.WW3D_ERROR_OK) {
        WW3D.Shutdown()
        WWMath.Shutdown()
        throw new Error('ERROR_INVALID_D3D') // failed to initialize.
      }
    }

    // Check if level was never set and default to setting most suitable for system.
    const TheGameLODManager = G.TheGameLODManager!
    if (TheGameLODManager.getStaticLODLevel() === StaticGameLODLevel.STATIC_GAME_LOD_UNKNOWN) TheGameLODManager.setStaticLODLevel(TheGameLODManager.findStaticLODLevel())
    else {
      // Static LOD level was applied during GameLOD manager init except for texture reduction which needs to be applied here.
      const txtReduction = TheGlobalData.m_textureReductionFactor
      if (txtReduction > 0) {
        WW3D.Set_Texture_Reduction(txtReduction, 32)
        // Tell LOD manager that texture reduction was applied.
        TheGameLODManager.setCurrentTextureReduction(txtReduction)
      }
    }

    if (TheGlobalData.m_displayGamma !== 1) this.setGamma(TheGlobalData.m_displayGamma, 0, 1, false)

    W3DShaderManager.init()

    // we're now online
    this.m_initialized = true
  }

  /** Reset the W3D display system.  Here we need to remove the objects from the previous map. */
  override reset(): void {
    super.reset()

    // Remove all render objects. The C++ goes on from an object that it has just removed; here they are collected first.
    const m_3DScene = W3DDisplay.m_3DScene!
    const objects: RenderObjClass[] = []
    const sceneIter = m_3DScene.Create_Iterator()!
    for (sceneIter.First(); !sceneIter.Is_Done(); sceneIter.Next()) objects.push(sceneIter.Current_Item()!)
    m_3DScene.Destroy_Iterator(sceneIter)
    for (const robj of objects) m_3DScene.Remove_Render_Object(robj)

    this.m_isClippedEnabled = false

    // release any unused assets from W3D
    W3DDisplay.m_assetManager!.Release_Unused_Assets()

    if (G.TheWritableGlobalData) G.TheWritableGlobalData.m_drawSkyBox = 0
  }

  /**
   * Update a moving average of the last 30 fps measurements.  Also try to filter out temporary spikes.
   * This code is designed to be used by the GameLOD sytems to determine the correct dynamic LOD setting.
   */
  updateAverageFPS(): void {
    const F = W3DDisplayFile
    const time = Clock.QueryPerformanceCounter()

    // convert elapsed time to seconds
    const elapsedSeconds = (time - F.lastUpdateTime) / 1000

    // make sure it's not a spike. A clock of a browser may stand still between two pictures, the C++'s does not.
    if (elapsedSeconds <= MaximumFrameTimeCutoff && elapsedSeconds > 0) {
      // append new sameple to fps history.
      if (F.historyOffset >= FPS_HISTORY_SIZE) F.historyOffset = 0

      F.fpsHistory[F.historyOffset++] = 1 / elapsedSeconds
      F.numSamples++
      if (F.numSamples > FPS_HISTORY_SIZE) F.numSamples = FPS_HISTORY_SIZE
    }

    if (F.numSamples) {
      // determine average frame rate over our past history.
      let average = 0
      for (let i = 0, j = F.historyOffset - 1; i < F.numSamples; i++, j--) {
        if (j < 0) j = FPS_HISTORY_SIZE - 1 // wrap around to front of buffer
        average = fround(average + F.fpsHistory[j]!)
      }

      this.m_averageFPS = fround(average / F.numSamples)
    }

    F.lastUpdateTime = time
  }

  /** Draw current debug display */
  drawCurrentDebugDisplay(): void {
    if (this.m_debugDisplay && this.m_debugDisplayCallback) {
      this.m_debugDisplay.reset()
      this.m_debugDisplayCallback(this.m_debugDisplay, this.m_debugDisplayUserData)
    }
  }

  /**
   * Calculates an adequately speedy terrain Level Of Detail. Only for a player whose settings say AUTOMATIC. The C++ draws up to two hundred pictures and measures them, which says nothing where the
   * graphics card works beside the program. Its debug build goes straight to one level, and so does this.
   */
  calculateTerrainLOD(): void {
    // just go to TERRAIN_LOD_NO_WATER, mirror off.
    G.TheWritableGlobalData!.m_terrainLOD = TerrainLOD.TERRAIN_LOD_NO_WATER
    W3DDisplay.m_3DScene!.drawTerrainOnly(false)
    G.TheTerrainRenderObject!.adjustTerrainLOD(0)
  }

  override getAverageFPS(): number { return this.m_averageFPS }

  /** Only the statistics of a debug build ask for it. */
  override getLastFrameDrawCalls(): number { return 0 }

  /** Draw the entire W3D Display */
  override draw(): void {
    const F = W3DDisplayFile
    const TheGlobalData = G.TheWritableGlobalData!
    const TheGameLogic = G.TheGameLogic!
    const TheScriptEngine = G.TheScriptEngine!
    const TheTacticalView = G.TheTacticalView!
    const TheTerrainRenderObject = G.TheTerrainRenderObject

    this.updateAverageFPS()
    if (TheGlobalData.m_enableDynamicLOD && TheGameLogic.getShowDynamicLOD()) {
      const lod = G.TheGameLODManager!.findDynamicLODLevel(this.m_averageFPS)
      G.TheGameLODManager!.setDynamicLODLevel(lod)
    } else {
      // if dynamic LOD is turned off, force highest LOD
      G.TheGameLODManager!.setDynamicLODLevel(DynamicGameLODLevel.DYNAMIC_GAME_LOD_VERY_HIGH)
    }

    if (TheGlobalData.m_terrainLOD === TerrainLOD.TERRAIN_LOD_AUTOMATIC && TheTerrainRenderObject) this.calculateTerrainLOD()

    let freezeTime = TheTacticalView.isTimeFrozen() && !TheTacticalView.isCameraMovementFinished()
    freezeTime = freezeTime || TheScriptEngine.isTimeFrozenDebug() || TheScriptEngine.isTimeFrozenScript()
    freezeTime = freezeTime || TheGameLogic.isGamePaused()

    // hack to let client spin fast in network games but still do effects at the same pace. -MDC
    freezeTime = freezeTime || F.lastFrame === G.TheGameClient!.getFrame()
    F.lastFrame = G.TheGameClient!.getFrame()

    // I'm assuming the first view is our main 3D view.
    const primaryW3DView = this.getFirstView() as W3DView
    if (!freezeTime && TheScriptEngine.isTimeFast()) {
      primaryW3DView.updateCameraMovements() // Update camera motion effects.
      F.syncTime = (F.syncTime + W3DViewFile.TheW3DFrameLengthInMsec) >>> 0
      return
    }

    // update state of all the terrain tracks (fade, remove, etc.)
    if (!TheGlobalData.m_loadScreenRender) {
      if (G.TheTerrainTracksRenderObjClassSystem) G.TheTerrainTracksRenderObjClassSystem.update()

      // Shroud data is needed to render all other views, so handle this first.
      // update the shroud surface here since it may be needed by reflections. make sure a valid map is loaded into terrain.
      if (TheTerrainRenderObject && TheTerrainRenderObject.getMap()) TheTerrainRenderObject.getShroud()?.render(primaryW3DView.get3DCamera()!)
    }

    if (!freezeTime) {
      // for now, use constant time steps to avoid animations running independent of framerate
      F.syncTime = (F.syncTime + W3DViewFile.TheW3DFrameLengthInMsec) >>> 0
    }
    // allow W3D to update its internals
    WW3D.Sync(F.syncTime)

    // Fast & Frozen time limits the time to 33 fps.
    const minTime = 30
    let now = Clock.timeGetTime()
    if (TheTacticalView.getTimeMultiplier() > 1) {
      F.timeMultiplierCounter--
      if (F.timeMultiplierCounter > 1) return
      F.timeMultiplierCounter = TheTacticalView.getTimeMultiplier()
      // limit the framerate, because while fast time is on, the game logic is running as fast as it can.
    } else {
      F.prevTime = now - minTime // do the first frame immediately.
    }

    do {
      if (!TheGlobalData.m_loadScreenRender) {
        // limit the framerate
        while (TheGlobalData.m_useFpsLimit && now - F.prevTime < minTime - 1) now = Clock.timeGetTime()
        F.prevTime = now
      }

      // update all views of the world - recomputes data which will affect drawing
      if ((DX8Wrapper._Get_D3D_Device8() as IDirect3DDevice8 | null)?.TestCooperativeLevel() === D3D_OK) {
        // Checking if we have the device before updating views because the heightmap crashes otherwise while trying to refresh the visible terrain geometry.
        this.updateViews()
        // It stands here so that the particle systems can look up the transforms of the render objects while they hold those of the client, and not yet those of the logic again.
        G.TheParticleSystemManager!.update()

        if (G.TheWaterRenderObj && TheGlobalData.m_waterType === 2) G.TheWaterRenderObj.updateRenderTargetTextures(primaryW3DView.get3DCamera()!) // do a render into each texture

        // Can't render into textures while rendering to screen so these textures need to be updated before we enter main rendering loop.
        if (G.TheProjectedShadowManager) (G.TheProjectedShadowManager as W3DProjectedShadowManager).updateRenderTargetTextures()
      }

      // start render block
      if (TheGameLogic.getFrame() % 30 === 1 || !(!TheGameLogic.isGamePaused() && TheGlobalData.m_TiVOFastMode && TheGameLogic.isInReplayGame())) this.renderFrame(now)

      if (TheScriptEngine.isTimeFrozenDebug() || TheScriptEngine.isTimeFrozenScript() || TheGameLogic.isGamePaused()) {
        freezeTime = false // We're frozen for debug or for pause, and need to continue out of the loop.
      }
    } while (freezeTime && !TheTacticalView.isCameraMovementFinished())
  }

  /** The block of draw() between Begin_Render and End_Render. */
  private renderFrame(now: number): void {
    const TheGlobalData = G.TheWritableGlobalData!
    if (TheGlobalData.m_breakTheMovie || TheGlobalData.m_disableRender) return
    if (WW3D.Begin_Render(true, true, black, G.TheWaterTransparency!.getFinalOverride().m_minWaterOpacity) !== WW3DErrorType.WW3D_ERROR_OK) return

    if (TheGlobalData.m_loadScreenRender) {
      G.TheInGameUI!.draw()
      if (G.TheMouse) G.TheMouse.draw() // keep applying the current cursor style so it remains hidden if needed.
      WW3D.End_Render()
      return
    }

    // draw all views of the world
    this.drawViews()

    // draw the user interface
    G.TheInGameUI!.DRAW()

    // draw the mouse
    if (G.TheMouse) G.TheMouse.DRAW()

    if (this.m_videoStream && this.m_videoBuffer) this.drawVideoBuffer(this.m_videoBuffer, 0, 0, this.getWidth(), this.getHeight())
    if (this.m_copyrightDisplayString) {
      this.m_copyrightDisplayString.getSize(sizeX, sizeY)
      const x = toInt(this.getWidth() / 2) - toInt(sizeX.value / 2)
      const y = this.getHeight() - sizeY.value - 20
      this.m_copyrightDisplayString.draw(x, y, GameMakeColor(0, 0, 0, 255), GameMakeColor(0, 0, 0, 0))
    }
    // render letter box before debug display so debug info isn't hidden
    this.renderLetterBox(now)

    // display cinematicText over the black
    if (this.m_cinematicText !== '' && this.m_cinematicTextFrames !== 0) {
      const displayString = (this.m_cinematicDisplayString ??= G.TheDisplayStringManager!.newDisplayString()!)

      // set word wrap if neccessary
      const wordWrapWidth = this.getWidth() - 20
      displayString.setWordWrap(wordWrapWidth)
      displayString.setWordWrapCentered(true)

      displayString.setText(translate_AsciiString(this.m_cinematicText))
      const color = GameMakeColor(255, 255, 255, 255) // white
      const backColor = GameMakeColor(0, 0, 0, 0) // black
      displayString.setFont(this.m_cinematicFont)
      const height = toInt(this.getHeight() * 0.9)

      const width = displayString.getWidth() > this.getWidth() ? 20 : toInt((this.getWidth() - displayString.getWidth()) / 2)
      displayString.draw(width, height, color, backColor)

      this.m_cinematicTextFrames--
    }

    if (this.m_debugDisplayCallback) {
      // draw the current debug display
      this.drawCurrentDebugDisplay()
    }

    // render is all done!
    WW3D.End_Render()
  }

  /** Render letter-box border at top/bottom of display */
  renderLetterBox(currentTime: number): void {
    if (this.m_letterBoxEnabled) {
      if (this.m_letterBoxFadeLevel !== 1) {
        this.m_letterBoxFadeLevel = fround(((currentTime - this.m_letterBoxFadeStartTime) >>> 0) / LETTER_BOX_FADE_TIME)
        if (this.m_letterBoxFadeLevel > 1) this.m_letterBoxFadeLevel = 1
      }

      const lbcolor = (toInt(fround(this.m_letterBoxFadeLevel * 255)) << 24) >>> 0
      const border = this.letterBoxBorder()
      this.drawFillRect(0, 0, this.m_width, toInt(border), lbcolor)
      this.drawFillRect(0, toInt(fround(this.m_height - border)), this.m_width, this.m_height, lbcolor)
    } else if (this.m_letterBoxFadeLevel !== 0) {
      // letter box is disabled, but may still be fading out
      this.m_letterBoxFadeLevel = fround(1 - fround(((currentTime - this.m_letterBoxFadeStartTime) >>> 0) / LETTER_BOX_FADE_TIME))
      if (this.m_letterBoxFadeLevel < 0) this.m_letterBoxFadeLevel = 0

      const lbcolor = (toInt(fround(this.m_letterBoxFadeLevel * 255)) << 24) >>> 0
      this.drawFillRect(0, 0, this.m_width, toInt(this.letterBoxBorder()), lbcolor)
    } else {
      // box has finished fading out
      this.m_letterBoxEnabled = false
    }
  }
  /** What is left above and below a picture of 16:9. */
  private letterBoxBorder(): number { return fround(fround(this.m_height - fround(fround(9 / 16) * this.m_width)) * 0.5) }

  override isLetterBoxFading(): boolean {
    if (this.m_letterBoxEnabled && this.m_letterBoxFadeLevel !== 1) return true
    if (!this.m_letterBoxEnabled && this.m_letterBoxFadeLevel !== 0) return true
    return false
  }

  override isLetterBoxed(): boolean { return this.m_letterBoxEnabled }

  /** Create a "light pulse" which is a dynamic light that grows, decays and vanishes over several frames */
  override createLightPulse(pos: Coord3D, color: RGBColor, innerRadius: number, attenuationWidth: number, increaseFrameTime: number, decayFrameTime: number): void {
    const outerRadius = fround(innerRadius + attenuationWidth)
    if (outerRadius < 2 * PATHFIND_CELL_SIZE_F + 1) return // it basically won't make any visual difference.  jba.
    const theDynamicLight = W3DDisplay.m_3DScene!.getADynamicLight()!
    // turn it on.
    theDynamicLight.setEnabled(true)

    color3.Set(color.red, color.green, color.blue)
    theDynamicLight.Set_Ambient(color3)
    theDynamicLight.Set_Diffuse(color3)
    vector.Set(pos.x, pos.y, pos.z)
    theDynamicLight.Set_Position(vector)
    theDynamicLight.Set_Far_Attenuation_Range(innerRadius, outerRadius)
    theDynamicLight.setFrameFade(increaseFrameTime, decayFrameTime)
    theDynamicLight.setDecayRange()
    theDynamicLight.setDecayColor()
    // enable far attenuation.  C&C3 defaults to disabled.  Must enable to match Generals.
    theDynamicLight.Set_Flag(LightClass_FlagsType.FAR_ATTENUATION, true)
  }

  override toggleLetterBox(): void {
    this.m_letterBoxEnabled = !this.m_letterBoxEnabled
    this.m_letterBoxFadeStartTime = Clock.timeGetTime()

    if (G.TheTacticalView) G.TheTacticalView.setZoomLimited(!this.m_letterBoxEnabled)
  }

  override enableLetterBox(enable: boolean): void {
    if (enable === this.m_letterBoxEnabled) return

    this.m_letterBoxEnabled = enable
    this.m_letterBoxFadeStartTime = Clock.timeGetTime()

    if (G.TheTacticalView) G.TheTacticalView.setZoomLimited(!enable)
  }

  override setTimeOfDay(tod: TimeOfDay): void {
    const lighting = G.TheWritableGlobalData!.m_terrainObjectsLighting[tod]!

    const { ambient } = lighting[0]!
    W3DDisplay.m_3DScene?.Set_Ambient_Light(new Vector3(ambient.red, ambient.green, ambient.blue))

    for (let i = 0; i < this.m_myLight.length; i++) {
      const light = this.m_myLight[i]
      if (light) {
        const { diffuse, lightPos } = lighting[i]!

        light.Set_Ambient(new Vector3(0, 0, 0))
        light.Set_Diffuse(new Vector3(diffuse.red, diffuse.green, diffuse.blue))
        light.Set_Specular(new Vector3(0, 0, 0))
        const mtx = new Matrix3D()
        mtx.Set_Vector3_Vector3_Vector3_Vector3(xAxis, yAxis, new Vector3(lightPos.x, lightPos.y, lightPos.z), new Vector3(0, 0, 0))
        light.Set_Transform(mtx)
      }
    }
    if (G.TheTerrainRenderObject) {
      G.TheTerrainRenderObject.setTimeOfDay(tod)
      G.TheTacticalView!.forceRedraw()
    }
  }

  /** draw a line on the display in pixel coordinates with the specified color */
  override drawLine(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor: number): void {
    const m_2DRender = this.m_2DRender!
    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(false)
    v0.Set(startX, startY)
    v1.Set(endX, endY)
    m_2DRender.Add_Line(v0, v1, lineWidth, lineColor)
    m_2DRender.Render()
  }

  /** draw a line on the display in pixel coordinates with a color at each end */
  override drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor1: number, lineColor2: number): void {
    const m_2DRender = this.m_2DRender!
    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(false)
    v0.Set(startX, startY)
    v1.Set(endX, endY)
    m_2DRender.Add_Line_Vector2_Vector2_float_unsignedlong_unsignedlong(v0, v1, lineWidth, lineColor1, lineColor2)
    m_2DRender.Render()
  }

  override drawOpenRect(startX: number, startY: number, width: number, height: number, lineWidth: number, lineColor: number): void {
    if (this.m_isClippedEnabled) {
      this.drawClippedLine(startX, startY, startX, startY + height, lineWidth, lineColor)
      this.drawClippedLine(startX, startY, startX + width, startY, lineWidth, lineColor)
      this.drawClippedLine(startX + width, startY, startX + width, startY + height, lineWidth, lineColor)
      this.drawClippedLine(startX, startY + height, startX + width, startY + height, lineWidth, lineColor)
    } else {
      const m_2DRender = this.m_2DRender!
      m_2DRender.Reset()
      m_2DRender.Enable_Texturing(false)
      m_2DRender.Add_Outline(rect.Set(startX, startY, startX + width, startY + height), lineWidth, lineColor)
      // render it now!
      m_2DRender.Render()
    }
  }
  private drawClippedLine(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor: number): void {
    lineStart.x = startX
    lineStart.y = startY
    lineEnd.x = endX
    lineEnd.y = endY
    if (ClipLine2D(lineStart, lineEnd, clippedStart, clippedEnd, this.m_clipRegion)) this.drawLine(clippedStart.x, clippedStart.y, clippedEnd.x, clippedEnd.y, lineWidth, lineColor)
  }

  override drawFillRect(startX: number, startY: number, width: number, height: number, color: number): void {
    const m_2DRender = this.m_2DRender!
    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(false)
    this.addRect(startX, startY, startX + width, startY + height, color)
    // render it now!
    m_2DRender.Render()
  }

  private addRect(left: number, top: number, right: number, bottom: number, color: number): void { this.m_2DRender!.Add_Rect(rect.Set(left, top, right, bottom), 0, 0, color) }
  private addTri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: number): void {
    v0.Set(x0, y0)
    v1.Set(x1, y1)
    v2.Set(x2, y2)
    this.m_2DRender!.Add_Tri(v0, v1, v2, noUV, noUV, noUV, color)
  }

  /**
   * Draw a percentage of a rectangle, much like a clock (0 to x%)
   *
   * The rectanges are numberd as follows
   * (x,y)  |---------|
   *        | 4  | 1  |
   *        |----+----|
   *        | 3  | 2  |
   *        |---------| (x + width, y + width)
   */
  override drawRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void {
    // sanity
    if (percent < 1 || percent > 100) return

    const m_2DRender = this.m_2DRender!
    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(false)

    const halfWidth = toInt(width / 2)
    const halfHeight = toInt(height / 2)
    const midX = startX + halfWidth
    const midY = startY + halfHeight
    const endX = startX + width
    const endY = startY + height

    if (percent === 100) {
      // we're done, lets just draw one rectangle for it all.
      this.addRect(startX, startY, endX, endY, color)
    } else if (percent > 75) {
      // rectangle #1 & 2
      this.addRect(midX, startY, endX, endY, color)
      // rectangle #3
      this.addRect(startX, midY, midX, endY, color)
      // draw the part of rectangle 4
      const remain = percent - 75
      if (remain > 12) {
        // draw the full triangle
        this.addTri(startX, startY, startX, midY, midX, midY, color)

        // draw the part of triangle
        const percentDraw = fround((remain - 12) / 13)
        this.addTri(startX, startY, midX, midY, fround(startX + fround(halfWidth * percentDraw)), startY, color)
      } else {
        // draw the part of triangle
        const percentDraw = fround(remain / 12)
        this.addTri(startX, fround(midY - fround(halfHeight * percentDraw)), startX, midY, midX, midY, color)
      }
    } else if (percent > 50) {
      // rectangle #1 & 2
      this.addRect(midX, startY, endX, endY, color)
      // draw the part of rectangle 3
      const remain = percent - 50
      if (remain > 12) {
        // draw the full triangle
        this.addTri(midX, midY, startX, endY, midX, endY, color)

        // draw the part of triangle
        const percentDraw = fround((remain - 12) / 13)
        this.addTri(startX, fround(endY - fround(halfHeight * percentDraw)), startX, endY, midX, midY, color)
      } else {
        // draw the part of triangle
        const percentDraw = fround(remain / 12)
        this.addTri(midX, endY, midX, midY, fround(midX - fround(halfWidth * percentDraw)), endY, color)
      }
    } else if (percent > 25) {
      // rectangel #1
      this.addRect(midX, startY, endX, midY, color)
      // draw the part of rectangle 2
      const remain = percent - 25
      if (remain > 12) {
        // draw the full triangle
        this.addTri(midX, midY, endX, endY, endX, midY, color)

        // draw the part of triangle
        const percentDraw = fround((remain - 12) / 13)
        this.addTri(midX, midY, fround(endX - fround(halfWidth * percentDraw)), endY, endX, endY, color)
      } else {
        // draw the part of triangle
        const percentDraw = fround(remain / 12)
        this.addTri(endX, midY, midX, midY, endX, fround(midY + fround(halfHeight * percentDraw)), color)
      }
    } else {
      // draw the part of rectangle 1
      if (percent > 12) {
        // draw the full triangle
        this.addTri(midX, startY, midX, midY, endX, startY, color)

        // draw the part of triangle
        const percentDraw = fround((percent - 12) / 13)
        this.addTri(endX, startY, midX, midY, endX, fround(startY + fround(halfHeight * percentDraw)), color)
      } else {
        // draw the part of triangle
        const percentDraw = fround(percent / 12)
        this.addTri(midX, startY, midX, midY, fround(midX + fround(halfWidth * percentDraw)), startY, color)
      }
    }

    // render it now!
    m_2DRender.Render()
  }

  /**
   * This version will overlay a clock progress from the specified percentage to 100%. Essentially, this function will "reveal" an icon as it progresses towards completion.
   * The rectangles are numbered as in drawRectClock.
   */
  override drawRemainingRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void {
    // sanity
    if (percent < 0 || percent > 99) return

    const m_2DRender = this.m_2DRender!
    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(false)

    const halfWidth = toInt(width / 2)
    const halfHeight = toInt(height / 2)
    const midX = startX + halfWidth
    const midY = startY + halfHeight
    const endX = startX + width
    const endY = startY + height

    if (percent === 0) {
      // We just started, so draw the entire remaining rectangle.
      // #1, #2, #3, and #4
      this.addRect(startX, startY, endX, endY, color)
    } else if (percent < 25) {
      // Rectangle #3 & 4
      this.addRect(startX, startY, midX, endY, color)

      // Rectangle #2
      this.addRect(midX, midY, endX, endY, color)

      // Handle rectangle #1 than needs partial rendering.
      if (percent < 13) {
        // Draw the 2nd half of rectangle #1
        this.addTri(midX, midY, endX, midY, endX, startY, color)

        // Draw the last part of the 1st portion of rectangle #1
        const percentDraw = fround((13 - percent) / 13)
        this.addTri(midX, midY, endX, startY, fround(endX - fround(halfWidth * percentDraw)), startY, color)
      } else {
        // Draw the last part of the 2nd half of rectangle #1
        const percentDraw = fround((percent - 13) / 12)
        this.addTri(midX, midY, endX, midY, endX, fround(startY + fround(halfHeight * percentDraw)), color)
      }
    } else if (percent < 50) {
      // rectangle #3 & 4
      this.addRect(startX, startY, midX, endY, color)

      // Handle rectangle #2 that needs partial rendering.
      if (percent < 38) {
        // Draw the 2nd half of rectangle #2
        this.addTri(midX, midY, midX, endY, endX, endY, color)

        // Draw the last part of the 1st portion of rectangle #2
        const percentDraw = fround((percent - 25) / 13)
        this.addTri(midX, midY, endX, endY, endX, fround(midY + fround(halfHeight * percentDraw)), color)
      } else {
        // Draw the last part of the 2nd half of rectangle #1
        const percentDraw = fround((percent - 38) / 12)
        this.addTri(midX, midY, midX, endY, fround(endX - fround(halfWidth * percentDraw)), endY, color)
      }
    } else if (percent < 75) {
      // Rectangle #4
      this.addRect(startX, startY, midX, midY, color)

      // Handle rectangle #3 that needs partial rendering.
      if (percent < 63) {
        // Draw the 2nd half of rectangle #3
        this.addTri(midX, midY, startX, midY, startX, endY, color)

        // Draw the last part of the 1st portion of rectangle #3
        const percentDraw = fround((percent - 50) / 13)
        this.addTri(midX, midY, startX, endY, fround(midX - fround(halfWidth * percentDraw)), endY, color)
      } else {
        // Draw the last part of the 2nd half of rectangle #3
        const percentDraw = fround((percent - 62) / 12)
        this.addTri(midX, midY, startX, midY, startX, fround(endY - fround(halfHeight * percentDraw)), color)
      }
    } else {
      // Handle rectangle #4 that needs partial rendering.
      if (percent < 87) {
        // Draw the 2nd half of rectangle #4
        this.addTri(midX, midY, midX, startY, startX, startY, color)

        // Draw the last part of the 1st portion of rectangle #4
        const percentDraw = fround((percent - 75) / 13)
        this.addTri(midX, midY, startX, startY, startX, fround(midY - fround(halfHeight * percentDraw)), color)
      } else {
        // Draw the last part of the 2nd half of rectangle #4
        const percentDraw = fround((percent - 88) / 12)
        this.addTri(midX, midY, midX, startY, fround(startX + fround(halfWidth * percentDraw)), startY, color)
      }
    }

    // render it now!
    m_2DRender.Render()
  }

  /** Draws an images at the screen coordinates and keeps it within the end screen coords specified */
  override drawImage(image: Image | null, startX: number, startY: number, endX: number, endY: number, color = 0xffffffff, mode: Display_DrawImageMode = DRAW_IMAGE_ALPHA): void {
    // sanity
    if (image === null) return

    const uv = image.getUV()
    const m_2DRender = this.m_2DRender!

    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(true)

    let doAlphaReset = false
    switch (mode) {
      case DRAW_IMAGE_ALPHA: // nothing to do since alpha is the default state
        break
      case DRAW_IMAGE_GRAYSCALE:
        m_2DRender.Enable_Grayscale(true)
        break
      case DRAW_IMAGE_ADDITIVE:
        m_2DRender.Enable_Additive(true)
        doAlphaReset = true
        break
      case DRAW_IMAGE_SOLID:
        m_2DRender.Enable_Additive(false)
        m_2DRender.Enable_Alpha(false)
        doAlphaReset = true
    }

    // if we have raw texture data we will use it, otherwise we are referencing filenames
    if (image.getStatus() & ImageStatus.IMAGE_STATUS_RAW_TEXTURE) m_2DRender.Set_Texture(image.getRawTextureData() as TextureClass | null)
    else m_2DRender.Set_Texture_char(image.getFilename())

    const isRotated = (image.getStatus() & ImageStatus.IMAGE_STATUS_ROTATED_90_CLOCKWISE) !== 0
    let screen = rect.Set(startX, startY, endX, endY)
    let texture = uv_rect.Set(uv.lo.x, uv.lo.y, uv.hi.x, uv.hi.y)

    if (this.m_isClippedEnabled) {
      // need to clip this quad to clip rectangle
      const { lo, hi } = this.m_clipRegion

      // Check for completely clipped
      if (endX <= lo.x || endY <= lo.y) return // nothing to render

      // Clip the polygons to the specified area
      clipped_rect.Left = Math.max(screen.Left, lo.x)
      clipped_rect.Right = Math.min(screen.Right, hi.x)
      clipped_rect.Top = Math.max(screen.Top, lo.y)
      clipped_rect.Bottom = Math.min(screen.Bottom, hi.y)

      // Clip the texture to the specified area
      const left = fround(fround(clipped_rect.Left - screen.Left) / screen.Width())
      const right = fround(fround(clipped_rect.Right - screen.Left) / screen.Width())
      const top = fround(fround(clipped_rect.Top - screen.Top) / screen.Height())
      const bottom = fround(fround(clipped_rect.Bottom - screen.Top) / screen.Height())
      if (isRotated) {
        clipped_uv_rect.Top = fround(texture.Top + fround(texture.Height() * left))
        clipped_uv_rect.Bottom = fround(texture.Top + fround(texture.Height() * right))
        clipped_uv_rect.Right = fround(texture.Right - fround(texture.Width() * top))
        clipped_uv_rect.Left = fround(texture.Right - fround(texture.Width() * bottom))
      } else {
        clipped_uv_rect.Left = fround(texture.Left + fround(texture.Width() * left))
        clipped_uv_rect.Right = fround(texture.Left + fround(texture.Width() * right))
        clipped_uv_rect.Top = fround(texture.Top + fround(texture.Height() * top))
        clipped_uv_rect.Bottom = fround(texture.Top + fround(texture.Height() * bottom))
      }

      // Use the clipped rectangles to render
      screen = clipped_rect
      texture = clipped_uv_rect
    }

    // if rotated 90 degrees clockwise we have to adjust the uv coords
    if (isRotated) {
      v0.Set(screen.Left, screen.Top)
      v1.Set(screen.Left, screen.Bottom)
      v2.Set(screen.Right, screen.Top)
      uv0.Set(texture.Right, texture.Top)
      uv1.Set(texture.Left, texture.Top)
      uv2.Set(texture.Right, texture.Bottom)
      m_2DRender.Add_Tri(v0, v1, v2, uv0, uv1, uv2, color)

      v0.Set(screen.Right, screen.Bottom)
      v1.Set(screen.Right, screen.Top)
      v2.Set(screen.Left, screen.Bottom)
      uv0.Set(texture.Left, texture.Bottom)
      uv1.Set(texture.Right, texture.Bottom)
      uv2.Set(texture.Left, texture.Top)
      m_2DRender.Add_Tri(v0, v1, v2, uv0, uv1, uv2, color)
    } else {
      // just draw as normal
      m_2DRender.Add_Quad_RectClass_RectClass_unsignedlong(screen, texture, color)
    }

    m_2DRender.Render()

    // reset to default states for next time this method is called.
    m_2DRender.Enable_Grayscale(false) // never leave it in this mode
    if (doAlphaReset) m_2DRender.Enable_Alpha(true)
  }

  override createVideoBuffer(): VideoBuffer | null {
    let format: VideoBuffer_Type = VideoBuffer_Type.TYPE_UNKNOWN
    const caps = DX8Wrapper.Get_Current_Caps()!

    // first try to use the native format
    const displayFormat = DX8Wrapper.getBackBufferFormat()

    if (caps.Support_Texture_Format(displayFormat)) format = W3DVideoBuffer.W3DFormatToType(displayFormat)

    if (format === VideoBuffer_Type.TYPE_UNKNOWN) {
      if (caps.Support_Texture_Format(WW3DFormat.WW3D_FORMAT_X8R8G8B8)) format = VideoBuffer_Type.TYPE_X8R8G8B8
      else if (caps.Support_Texture_Format(WW3DFormat.WW3D_FORMAT_R8G8B8)) format = VideoBuffer_Type.TYPE_R8G8B8
      else if (caps.Support_Texture_Format(WW3DFormat.WW3D_FORMAT_R5G6B5)) format = VideoBuffer_Type.TYPE_R5G6B5
      else if (caps.Support_Texture_Format(WW3DFormat.WW3D_FORMAT_X1R5G5B5)) format = VideoBuffer_Type.TYPE_X1R5G5B5
      else return null // card does not support any of the formats we need
    }
    // on low mem machines, render every video in 16bit except for the EA Logo movie
    if (!G.TheWritableGlobalData!.m_playIntro) format = VideoBuffer_Type.TYPE_R5G6B5

    return new W3DVideoBuffer(format)
  }

  override drawVideoBuffer(buffer: VideoBuffer, startX: number, startY: number, endX: number, endY: number): void {
    const vbuffer = buffer as W3DVideoBuffer
    const m_2DRender = this.m_2DRender!

    m_2DRender.Reset()
    m_2DRender.Enable_Texturing(true)
    m_2DRender.Set_Texture(vbuffer.texture())
    const uv = vbuffer.Rect(0, 0, 1, 1)
    m_2DRender.Add_Quad_RectClass_RectClass_unsignedlong(rect.Set(startX, startY, endX, endY), uv_rect.Set(uv.Left, uv.Top, uv.Right, uv.Bottom))
    m_2DRender.Render()
  }

  /** Set the clipping region for images. */
  override setClipRegion(region: IRegion2D): void {
    // assign new region
    this.m_clipRegion.set(region)
    this.m_isClippedEnabled = true
  }
  override isClippingEnabled(): boolean { return this.m_isClippedEnabled }
  override enableClipping(onoff: boolean): void { this.m_isClippedEnabled = onoff }

  /** we don't really need to override this call, since we will soon be called to update every shroud cell explicitly... */
  override clearShroud(): void {}

  override setBorderShroudLevel(level: number): void { G.TheTerrainRenderObject?.getShroud()?.setBorderShroudLevel(level) }

  override setShroudLevel(x: number, y: number, setting: CellShroudStatus): void {
    const shroud = G.TheTerrainRenderObject?.getShroud()
    if (shroud) {
      const { m_shroudAlpha, m_fogAlpha, m_clearAlpha } = G.TheWritableGlobalData!
      // Logic is saying shroud.  We can add alpha levels here in client if needed.
      // W3DShroud is a 0-255 alpha byte.  Logic shroud is a double reference count.
      if (setting === CellShroudStatus.CELLSHROUD_SHROUDED) shroud.setShroudLevel(x, y, m_shroudAlpha)
      else if (setting === CellShroudStatus.CELLSHROUD_FOGGED) shroud.setShroudLevel(x, y, m_fogAlpha)
      else shroud.setShroudLevel(x, y, m_clearAlpha)

      G.TheTerrainRenderObject!.notifyShroudChanged()
    }
  }

  /** Save Screen Capture to a file */
  override takeScreenShot(): void {
    let leafname: string
    let pathname: string
    do {
      leafname = `sshot${String(W3DDisplayFile.frame_number++).padStart(3, '0')}.bmp`
      pathname = G.TheWritableGlobalData!.getPath_UserData() + leafname
    } while (G.TheFileSystem!.doesFileExist(pathname))

    // Lock front buffer and copy
    const fb = DX8Wrapper._Get_DX8_Front_Buffer() as IDirect3DSurface8
    const desc = new D3DSURFACE_DESC()
    fb.GetDesc(desc)
    const lrect = new D3DLOCKED_RECT()
    fb.LockRect(lrect, null, D3DLOCK_READONLY)
    const file = createBMPFile(lrect, desc.Width, desc.Height)
    fb.UnlockRect()
    fb.Release()

    const f = G.TheFileSystem!.openFile(pathname, File_access.WRITE | File_access.CREATE | File_access.BINARY)
    if (!f) return
    f.write(file, file.length)
    f.close()

    G.TheInGameUI!.message(G.TheGameText!.fetch('GUI:ScreenCapture'), leafname)
  }

  /** Start/Stop campturing an AVI movie */
  override toggleMovieCapture(): void { WW3D.Toggle_Movie_Capture('Movie', 30) }

  /** Preload using the W3D asset manager the model referenced by the string parameter */
  override preloadModelAssets(model: string): void { W3DDisplay.m_assetManager?.Load_3D_Assets(`${model}.w3d`) }

  /** Preload using the W3D asset manager the texture referenced by the string parameter */
  override preloadTextureAssets(texture: string): void {
    W3DDisplay.m_assetManager?.Get_Texture(texture)
  }

  override doSmartAssetPurgeAndPreload(usageFileName: string | null): void {
    if (!W3DDisplay.m_assetManager || !usageFileName) return

    const names: string[] = []
    const f = G.TheFileSystem!.openFile(usageFileName, File_access.READ | File_access.TEXT)
    if (f) {
      const tmp = ref('')
      while (f.scanString(tmp)) {
        // allow for comments in the file. Note that this doesn't allow for comments with spaces! doh. oh well. better than nothing.
        if (tmp.value.startsWith(';')) continue
        names.push(tmp.value)
      }
      f.close()
    }

    // just free everything if there's no exclusion list file (send in an empty list)
    W3DDisplay.m_assetManager.Free_Assets_With_Exclusion_List(names)
  }
}

const isResolutionSupported = (res: ResolutionDescClass): boolean => res.BitDepth >= 24 && res.Width >= MIN_DISPLAY_RESOLUTION_X

/** A picture of 24 bits, the lowest row first. */
function createBMPFile(lrect: D3DLOCKED_RECT, width: number, height: number): Uint8Array {
  const HEADERS = 14 + 40
  const pitch = (width * 3 + 3) & ~3
  const file = new Uint8Array(HEADERS + pitch * height)
  const view = new DataView(file.buffer)
  view.setUint16(0, 0x4d42, true) // bfType, "BM"
  view.setUint32(2, file.length, true) // bfSize
  view.setUint32(10, HEADERS, true) // bfOffBits
  view.setUint32(14, 40, true) // biSize
  view.setInt32(18, width, true)
  view.setInt32(22, height, true)
  view.setUint16(26, 1, true) // biPlanes
  view.setUint16(28, 24, true) // biBitCount
  view.setUint32(34, pitch * height, true) // biSizeImage

  const { u8, offset, Pitch } = lrect
  for (let y = 0; y < height; y++) {
    let to = HEADERS + (height - 1 - y) * pitch
    let from = offset + y * Pitch
    for (let x = 0; x < width; x++, from += 4) {
      file[to++] = u8[from]!
      file[to++] = u8[from + 1]!
      file[to++] = u8[from + 2]!
    }
  }
  return file
}
