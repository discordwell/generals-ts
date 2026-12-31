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

// Translated to TypeScript and changed: ww3d.cpp and ww3d.h. Left out, since the game does not use it: layers, movies and screen shots, the registry, the swap interval, the pixel
// center, the materials of debug builds, the shaders for looking at light maps, NPatches, the kinds of drawing meshes that were tried out, dazzles and sounds of animations.

import {
  type CameraClass, D3DERR_DEVICELOST, D3DERR_DEVICENOTRESET, D3DFILL_POINT, D3DFILL_SOLID, D3DFILL_WIREFRAME, D3DRS_FILLMODE, D3DVIEWPORT8, D3D_OK, DX8TextureManagerClass, DX8Wrapper,
  Debug_Statistics, DefaultStaticSortListClass, DynamicIBAccessClass, DynamicVBAccessClass, PredictiveLODOptimizerClass, type Ref, type RenderDeviceDescClass, RenderInfoClass, type RenderObjClass,
  type SceneClass, SceneClass_PolyRenderType, SortingRendererClass, type StaticSortListClass, TextureFilterClass, TextureFilterClass_TextureFilterMode, TextureLoader, TheDX8MeshRenderer, Vector3,
  WW3DAssetManager, WW3DErrorType, ref,
} from './all.ts'

const { WW3D_ERROR_OK, WW3D_ERROR_GENERIC, WW3D_ERROR_INITIALIZATION_FAILED } = WW3DErrorType
const Success = (success: boolean): WW3DErrorType => (success ? WW3D_ERROR_OK : WW3D_ERROR_INITIALIZATION_FAILED)

/** How the light of a vertex and light maps go together. */
export const WW3D_PrelitModeEnum = { PRELIT_MODE_VERTEX: 0, PRELIT_MODE_LIGHTMAP_MULTI_PASS: 1, PRELIT_MODE_LIGHTMAP_MULTI_TEXTURE: 2 } as const
export type WW3D_PrelitModeEnum = (typeof WW3D_PrelitModeEnum)[keyof typeof WW3D_PrelitModeEnum]

let _Hwnd: unknown = null
let _TextureReduction = 0
let _TextureMinDim = 1
let _LargeTextureExtraReductionEnabled = false

const viewport = new D3DVIEWPORT8()
const target_width = ref(0)
const target_height = ref(0)
const target_bits = ref(0)
const target_windowed = ref(false)

export class WW3D {
  /** The absolute synchronized frame time (in milliseconds) supplied by the application at the start of every frame, and the one before. */
  private static SyncTime = 0
  private static PreviousSyncTime = 0
  private static IsInitted = false
  private static Lite = false
  private static IsRendering = false
  private static IsSortingEnabled = true
  private static IsScreenUVBiased = false
  private static AreDecalsEnabled = true
  private static DecalRejectionDistance = 1000000
  private static AreStaticSortListsEnabled = false
  private static MungeSortOnLoad = false
  private static OverbrightModifyOnLoad = false
  private static FrameCount = 0
  private static DefaultNativeScreenSize = 1
  private static DefaultStaticSortLists: StaticSortListClass | null = null
  private static CurrentStaticSortLists: StaticSortListClass | null = null
  private static PrelitMode: WW3D_PrelitModeEnum = WW3D_PrelitModeEnum.PRELIT_MODE_LIGHTMAP_MULTI_PASS
  private static ExposePrelit = false
  private static ThumbnailEnabled = true
  private static IsTexturingEnabled = true
  private static IsColoringEnabled = false
  private static TextureFilter = 0

  static Init(hwnd: unknown, _defaultpal: string | null = null, lite = false): WW3DErrorType {
    _Hwnd = hwnd
    WW3D.Lite = lite

    // Initialize d3d, this also enumerates the available devices and resolutions.
    if (!DX8Wrapper.Init(_Hwnd, lite)) return WW3D_ERROR_INITIALIZATION_FAILED

    // Initialize the default static sort lists
    WW3D.DefaultStaticSortLists = new DefaultStaticSortListClass()
    WW3D.Reset_Current_Static_Sort_Lists_To_Default()

    if (!lite) WW3D.IsInitted = true
    return WW3D_ERROR_OK
  }

  static Shutdown(): WW3DErrorType {
    // Free memory in predictive LOD optimizer
    PredictiveLODOptimizerClass.Free()

    // Release all of our assets
    WW3DAssetManager.Get_Instance()?.Free_Assets()

    DX8TextureManagerClass.Shutdown()
    if (!WW3D.Lite) DX8Wrapper.Shutdown()

    WW3D.DefaultStaticSortLists = WW3D.CurrentStaticSortLists = null
    WW3D.IsInitted = false
    return WW3D_ERROR_OK
  }
  static Is_Initted(): boolean { return WW3D.IsInitted }
  static Get_Window(): unknown { return _Hwnd }

  // ---- the graphics card

  static Get_Render_Device_Count(): number { return DX8Wrapper.Get_Render_Device_Count() }
  static Get_Render_Device_Name(device_index: number): string { return DX8Wrapper.Get_Render_Device_Name(device_index) }
  static Get_Render_Device_Desc(device = -1): RenderDeviceDescClass { return DX8Wrapper.Get_Render_Device_Desc(device) }
  static Get_Render_Device(): number { return DX8Wrapper.Get_Render_Device() }
  static Set_Render_Device(dev = -1, resx = -1, resy = -1, bits = -1, windowed = -1, resize_window = false, reset_device = false, restore_assets = true): WW3DErrorType {
    return Success(DX8Wrapper.Set_Render_Device(dev, resx, resy, bits, windowed, resize_window, reset_device, restore_assets))
  }
  static Is_Windowed(): boolean { return DX8Wrapper.Is_Windowed() }
  static Set_Device_Resolution(w = -1, h = -1, bits = -1, windowed = -1, resize_window = false): WW3DErrorType {
    return Success(DX8Wrapper.Set_Device_Resolution(w, h, bits, windowed, resize_window))
  }
  static Get_Render_Target_Resolution(set_w: Ref<number>, set_h: Ref<number>, get_bits: Ref<number>, get_windowed: Ref<boolean>): void {
    DX8Wrapper.Get_Render_Target_Resolution(set_w, set_h, get_bits, get_windowed)
  }
  static Get_Device_Resolution(set_w: Ref<number>, set_h: Ref<number>, get_bits: Ref<number>, get_windowed: Ref<boolean>): void {
    DX8Wrapper.Get_Device_Resolution(set_w, set_h, get_bits, get_windowed)
  }
  static Set_Gamma(gamma: number, bright: number, contrast: number, calibrate = true): void { DX8Wrapper.Set_Gamma(gamma, bright, contrast, calibrate) }

  // ---- a picture: Begin_Render, then Render for each scene, then End_Render

  static Begin_Render(clear = false, clearz = true, color = new Vector3(0, 0, 0), dest_alpha = 0, network_callback: (() => void) | null = null): WW3DErrorType {
    if (!WW3D.IsInitted) return WW3D_ERROR_OK

    const hr = DX8Wrapper.D3DDevice?.TestCooperativeLevel() ?? D3D_OK
    if (hr !== D3D_OK) {
      // If the device was lost, do not render until we get it back
      if (hr === D3DERR_DEVICELOST) return WW3D_ERROR_GENERIC
      // Check if the device needs to be reset
      if (hr === D3DERR_DEVICENOTRESET) DX8Wrapper.Reset_Device()
      return WW3D_ERROR_GENERIC
    }

    TextureLoader.Update(network_callback)
    DynamicVBAccessClass._Reset(true)
    DynamicIBAccessClass._Reset(true)
    Debug_Statistics.Begin_Statistics()

    WW3D.IsRendering = true

    // If we want to clear the screen, we need to set the viewport to include the entire screen:
    if (clear || clearz) {
      WW3D.Get_Render_Target_Resolution(target_width, target_height, target_bits, target_windowed)
      viewport.Width = target_width.value
      viewport.Height = target_height.value
      DX8Wrapper.Set_Viewport(viewport)
      DX8Wrapper.Clear(clear, clearz, color, dest_alpha)
    }

    // Notify D3D that we are beginning to render the frame
    DX8Wrapper.Begin_Scene()
    return WW3D_ERROR_OK
  }

  static Render_SceneClass_CameraClass_bool_bool_Vector3(scene: SceneClass, cam: CameraClass, clear = false, clearz = false, color = new Vector3(0, 0, 0)): WW3DErrorType {
    if (!WW3D.IsInitted) return WW3D_ERROR_OK
    cam.On_Frame_Update()

    const rinfo = new RenderInfoClass(cam)

    // Apply the camera and viewport (including depth range)
    cam.Apply()

    // Clear the viewport
    if (clear || clearz) DX8Wrapper.Clear(clear, clearz, color)

    // set the rendering mode
    const mode = scene.Get_Polygon_Mode()
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE,
      mode === SceneClass_PolyRenderType.POINT ? D3DFILL_POINT : mode === SceneClass_PolyRenderType.LINE ? D3DFILL_WIREFRAME : D3DFILL_SOLID)

    // Set the global ambient light value here.  If the scene is using the LightEnvironment system
    // this setting will get overriden.
    DX8Wrapper.Set_Ambient(scene.Get_Ambient_Light())

    // render the scene
    TheDX8MeshRenderer.Set_Camera(rinfo.Camera)
    scene.Render(rinfo)
    WW3D.Flush(rinfo)
    return WW3D_ERROR_OK
  }

  static Render_RenderObjClass_RenderInfoClass(obj: RenderObjClass, rinfo: RenderInfoClass): WW3DErrorType {
    if (!WW3D.IsInitted) return WW3D_ERROR_OK
    rinfo.Camera.On_Frame_Update()

    // Apply the camera and viewport (including depth range)
    rinfo.Camera.Apply()

    // set the rendering mode
    DX8Wrapper.Set_DX8_Render_State(D3DRS_FILLMODE, D3DFILL_SOLID)

    // Install the lighting environment if one is supplied
    if (rinfo.light_environment) DX8Wrapper.Set_Light_Environment(rinfo.light_environment)

    // Render the object
    TheDX8MeshRenderer.Set_Camera(rinfo.Camera)
    obj.Render(rinfo)
    WW3D.Flush(rinfo)
    return WW3D_ERROR_OK
  }

  /** Draws what was collected: meshes with the same texture together, then what has an order of its own, then what is transparent, from the back to the front. */
  static Flush(rinfo: RenderInfoClass): void {
    TheDX8MeshRenderer.Flush()
    WW3D.Render_And_Clear_Static_Sort_Lists(rinfo) //draws things like water
    SortingRendererClass.Flush()
    TheDX8MeshRenderer.Clear_Pending_Delete_Lists()
  }

  static End_Render(flip_frame = true): WW3DErrorType {
    if (!WW3D.IsInitted) return WW3D_ERROR_OK

    // If sorting renderer flush isn't called from within any of the render functions
    // the sorting arrays will overflow!
    SortingRendererClass.Flush()

    WW3D.IsRendering = false
    DX8Wrapper.End_Scene(flip_frame)
    WW3D.FrameCount++
    Debug_Statistics.End_Statistics()

    // (gth) I've found some cases where its not safe to rely on our "shadow" copy (of
    // matrices for example) across multiple frames.  So even though this is slightly
    // less "optimal", lets just reset the caches each frame.
    DX8Wrapper.Invalidate_Cached_Render_States()
    return WW3D_ERROR_OK
  }
  static Is_Rendering(): boolean { return WW3D.IsRendering }

  // ---- time

  /** The time of all animations, in milliseconds. Whoever draws sets it before each picture. */
  static Sync(sync_time: number): void {
    WW3D.PreviousSyncTime = WW3D.SyncTime
    WW3D.SyncTime = sync_time >>> 0
  }
  static Get_Sync_Time(): number { return WW3D.SyncTime }
  static Get_Frame_Time(): number { return (WW3D.SyncTime - WW3D.PreviousSyncTime) >>> 0 }
  static Get_Frame_Count(): number { return WW3D.FrameCount }
  static Get_Last_Frame_Poly_Count(): number { return Debug_Statistics.Get_DX8_Polygons() }
  static Get_Last_Frame_Vertex_Count(): number { return Debug_Statistics.Get_DX8_Vertices() }

  // ---- textures

  static _Invalidate_Mesh_Cache(): void { TheDX8MeshRenderer.Invalidate() }
  static _Invalidate_Textures(): void {
    const manager = WW3DAssetManager.Get_Instance()
    if (!manager) return
    TextureLoader.Flush_Pending_Load_Tasks()
    for (const tex of manager.Texture_Hash().values()) tex.Invalidate()
  }

  /** 0 = bilinear, 1 = trilinear, 2 = anisotropic */
  static Set_Texture_Filter(texture_filter: number): void {
    WW3D.TextureFilter = Math.max(0, Math.min(TextureFilterClass_TextureFilterMode.TEXTURE_FILTER_ANISOTROPIC, texture_filter))
    TextureFilterClass._Init_Filters(WW3D.TextureFilter)
  }
  static Get_Texture_Filter(): number { return WW3D.TextureFilter }

  /** 1 makes all textures half as wide and high, 2 a quarter, and so on, down to min_dim. */
  static Set_Texture_Reduction(value: number, min_dim = 1): void {
    if (_TextureReduction === value && _TextureMinDim === min_dim) return
    _TextureReduction = value
    _TextureMinDim = min_dim
    WW3D._Invalidate_Textures()
  }
  static Get_Texture_Reduction(): number { return _TextureReduction }
  static Get_Texture_Min_Dimension(): number { return _TextureMinDim }
  static Enable_Large_Texture_Extra_Reduction(onoff: boolean): void {
    if (_LargeTextureExtraReductionEnabled === onoff) return
    _LargeTextureExtraReductionEnabled = onoff
    WW3D._Invalidate_Textures()
  }
  static Is_Large_Texture_Extra_Reduction_Enabled(): boolean { return _LargeTextureExtraReductionEnabled }
  static Set_Thumbnail_Enabled(b: boolean): void { WW3D.ThumbnailEnabled = b }
  static Get_Thumbnail_Enabled(): boolean { return WW3D.ThumbnailEnabled }
  static Set_Texture_Bitdepth(bitdepth: number): void { DX8Wrapper.Set_Texture_Bitdepth(bitdepth) }
  static Get_Texture_Bitdepth(): number { return DX8Wrapper.Get_Texture_Bitdepth() }

  static Enable_Texturing(b: boolean): void { WW3D.IsTexturingEnabled = b }
  static Is_Texturing_Enabled(): boolean { return WW3D.IsTexturingEnabled }
  /** when non-zero color is passed, it will override vertex colors */
  static Enable_Coloring(color: number): void { WW3D.IsColoringEnabled = color !== 0 }
  static Is_Coloring_Enabled(): boolean { return WW3D.IsColoringEnabled }

  // ---- settings

  static Enable_Sorting(onoff: boolean): void {
    WW3D.IsSortingEnabled = onoff
    // Have to invalidate mesh rendering system because
    // meshes are put into different fvfs depending on their sort state
    TheDX8MeshRenderer.Invalidate()
  }
  static Is_Sorting_Enabled(): boolean { return WW3D.IsSortingEnabled }

  static Set_Screen_UV_Bias(onoff: boolean): void { WW3D.IsScreenUVBiased = onoff }
  static Is_Screen_UV_Biased(): boolean { return WW3D.IsScreenUVBiased }

  static Set_Default_Native_Screen_Size(dnss: number): void { WW3D.DefaultNativeScreenSize = dnss }
  static Get_Default_Native_Screen_Size(): number { return WW3D.DefaultNativeScreenSize }

  static Set_Prelit_Mode(mode: WW3D_PrelitModeEnum): void { WW3D.PrelitMode = mode }
  static Get_Prelit_Mode(): WW3D_PrelitModeEnum { return WW3D.PrelitMode }
  static Supports_Prelit_Mode(_mode: WW3D_PrelitModeEnum): boolean { return true }
  static Expose_Prelit(onoff: boolean): void { WW3D.ExposePrelit = onoff }
  static Expose_Prelit_void(): boolean { return WW3D.ExposePrelit }

  // whether decals are rendered at all and at what distance to stop rendering/creating decals
  static Enable_Decals(onoff: boolean): void { WW3D.AreDecalsEnabled = onoff }
  static Are_Decals_Enabled(): boolean { return WW3D.AreDecalsEnabled }
  static Set_Decal_Rejection_Distance(d: number): void { WW3D.DecalRejectionDistance = d }
  static Get_Decal_Rejection_Distance(): number { return WW3D.DecalRejectionDistance }

  static Enable_Munge_Sort_On_Load(onoff: boolean): void { WW3D.MungeSortOnLoad = onoff }
  static Is_Munge_Sort_On_Load_Enabled(): boolean { return WW3D.MungeSortOnLoad }
  /** All shaders which originally had the primary gradient set to MODULATE will be changed to MODULATE2X instead when a mesh is loaded. */
  static Enable_Overbright_Modify_On_Load(onoff: boolean): void { WW3D.OverbrightModifyOnLoad = onoff }
  static Is_Overbright_Modify_On_Load_Enabled(): boolean { return WW3D.OverbrightModifyOnLoad }

  // ---- static sort lists: objects which have a static sorting order. They get drawn after opaque meshes and before normally sorted meshes.

  static Enable_Static_Sort_Lists(onoff: boolean): void { WW3D.AreStaticSortListsEnabled = onoff }
  static Are_Static_Sort_Lists_Enabled(): boolean { return WW3D.AreStaticSortListsEnabled }
  static Add_To_Static_Sort_List(robj: RenderObjClass, sort_level: number): void { WW3D.CurrentStaticSortLists!.Add_To_List(robj, sort_level) }
  static Render_And_Clear_Static_Sort_Lists(rinfo: RenderInfoClass): void {
    // The ststic sort lists need to be disabled while we are rendering from them otherwise the
    // Render() function will just dump the objects right back on the same lists.
    const old_enable = WW3D.AreStaticSortListsEnabled
    WW3D.AreStaticSortListsEnabled = false
    WW3D.CurrentStaticSortLists!.Render_And_Clear(rinfo)
    WW3D.AreStaticSortListsEnabled = old_enable
  }
  /** For a picture in the picture. After this override is called, the default sort list must be restored. */
  static Override_Current_Static_Sort_Lists(sort_list: StaticSortListClass): void { WW3D.CurrentStaticSortLists = sort_list }
  static Reset_Current_Static_Sort_Lists_To_Default(): void { WW3D.CurrentStaticSortLists = WW3D.DefaultStaticSortLists }
}
