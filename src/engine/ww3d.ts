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

// Translated to TypeScript and changed: ww3d.cpp and ww3d.h, as far as objects and animations ask for it. The rest opens a window and draws.

import { CameraClass, LayerClass, type Ref, RenderDeviceDescClass, RenderInfoClass, RenderObjClass, SceneClass, ShaderClass, StaticSortListClass, Vector3, VertexMaterialClass, blank, untranslated } from './all.ts'

export class WW3D {
  private static SyncTime = 0
  private static PreviousSyncTime = 0
  private static DefaultNativeScreenSize = 1

  /** The time of all animations, in milliseconds. Whoever draws sets it before each picture. */
  static Sync(sync_time: number): void {
    WW3D.PreviousSyncTime = WW3D.SyncTime
    WW3D.SyncTime = sync_time >>> 0
  }
  static Get_Sync_Time(): number { return WW3D.SyncTime }
  static Get_Frame_Time(): number { return (WW3D.SyncTime - WW3D.PreviousSyncTime) >>> 0 }

  static Set_Default_Native_Screen_Size(dnss: number): void { WW3D.DefaultNativeScreenSize = dnss }
  static Get_Default_Native_Screen_Size(): number { return WW3D.DefaultNativeScreenSize }

  // Not translated yet.
  static UserStat0: number = 0
  static UserStat1: number = 0
  static UserStat2: number = 0
  static PixelCenterX: number = 0
  static PixelCenterY: number = 0
  static IsInitted: boolean = false
  static IsRendering: boolean = false
  static IsCapturing: boolean = false
  static IsSortingEnabled: boolean = false
  static IsScreenUVBiased: boolean = false
  static IsBackfaceDebugEnabled: boolean = false
  static AreDecalsEnabled: boolean = false
  static DecalRejectionDistance: number = 0
  static AreStaticSortListsEnabled: boolean = false
  static MungeSortOnLoad: boolean = false
  static OverbrightModifyOnLoad: boolean = false
  static Movie: unknown = null
  static PauseRecord: boolean = false
  static RecordNextFrame: boolean = false
  static FrameCount: number = 0
  static DefaultDebugMaterial: VertexMaterialClass | null = null
  static BackfaceDebugMaterial: VertexMaterialClass | null = null
  static DefaultDebugShader: ShaderClass = null as unknown as ShaderClass
  static LightmapDebugShader: ShaderClass = null as unknown as ShaderClass
  static PrelitMode: unknown = null
  static ExposePrelit: boolean = false
  static TextureFilter: number = 0
  static SnapshotActivated: boolean = false
  static ThumbnailEnabled: boolean = false
  static MeshDrawMode: unknown = null
  static NPatchesGapFillingMode: unknown = null
  static NPatchesLevel: number = 0
  static IsTexturingEnabled: boolean = false
  static IsColoringEnabled: boolean = false
  static Lite: boolean = false
  static DefaultStaticSortLists: StaticSortListClass | null = null
  static CurrentStaticSortLists: StaticSortListClass | null = null
  static LastFrameMemoryAllocations: number = 0
  static LastFrameMemoryFrees: number = 0
  static Init(hwnd: void | null, defaultpal?: string | null, lite?: boolean): unknown { return untranslated('WW3D::Init') }
  static Shutdown(): unknown { return untranslated('WW3D::Shutdown') }
  static Is_Initted(): boolean { return untranslated('WW3D::Is_Initted') }
  static Get_Render_Device_Count(): number { return untranslated('WW3D::Get_Render_Device_Count') }
  static Get_Render_Device_Name(device_index: number): string | null { return untranslated('WW3D::Get_Render_Device_Name') }
  static Get_Render_Device_Desc(device?: number): RenderDeviceDescClass { return untranslated('WW3D::Get_Render_Device_Desc') }
  static Get_Render_Device(): number { return untranslated('WW3D::Get_Render_Device') }
  static Set_Render_Device(dev?: number, resx?: number, resy?: number, bits?: number, windowed?: number, resize_window?: boolean, reset_device?: boolean, restore_assets?: boolean): unknown { return untranslated('WW3D::Set_Render_Device') }
  static Set_Render_Device_char_int_int_int_int_bool(dev_name: string | null, resx?: number, resy?: number, bits?: number, windowed?: number, resize_window?: boolean): unknown { return untranslated('WW3D::Set_Render_Device(const char *, int, int, int, int, bool)') }
  static Set_Next_Render_Device(): unknown { return untranslated('WW3D::Set_Next_Render_Device') }
  static Set_Any_Render_Device(): unknown { return untranslated('WW3D::Set_Any_Render_Device') }
  static Get_Pixel_Center(x: Ref<number>, y: Ref<number>): void { return untranslated('WW3D::Get_Pixel_Center') }
  static Get_Render_Target_Resolution(set_w: Ref<number>, set_h: Ref<number>, get_bits: Ref<number>, get_windowed: Ref<boolean>): void { return untranslated('WW3D::Get_Render_Target_Resolution') }
  static Get_Device_Resolution(set_w: Ref<number>, set_h: Ref<number>, get_bits: Ref<number>, get_windowed: Ref<boolean>): void { return untranslated('WW3D::Get_Device_Resolution') }
  static Set_Device_Resolution(w?: number, h?: number, bits?: number, windowed?: number, resize_window?: boolean): unknown { return untranslated('WW3D::Set_Device_Resolution') }
  static Is_Windowed(): boolean { return untranslated('WW3D::Is_Windowed') }
  static Toggle_Windowed(): unknown { return untranslated('WW3D::Toggle_Windowed') }
  static Set_Window(hwnd: void | null): void { return untranslated('WW3D::Set_Window') }
  static Get_Window(): void | null { return untranslated('WW3D::Get_Window') }
  static On_Activate_App(): unknown { return untranslated('WW3D::On_Activate_App') }
  static On_Deactivate_App(): unknown { return untranslated('WW3D::On_Deactivate_App') }
  static Registry_Save_Render_Device(sub_key: string | null): unknown { return untranslated('WW3D::Registry_Save_Render_Device') }
  static Registry_Save_Render_Device_char_int_int_int_int_bool_int(sub_key: string | null, device: number, width: number, height: number, depth: number, windowed: boolean, texture_depth: number): unknown { return untranslated('WW3D::Registry_Save_Render_Device(const char *, int, int, int, int, bool, int)') }
  static Registry_Load_Render_Device(sub_key: string | null, resize_window?: boolean): unknown { return untranslated('WW3D::Registry_Load_Render_Device') }
  static Registry_Load_Render_Device_char_char_int_int_int_int_int_int(sub_key: string | null, device: string | null, device_len: number, width: Ref<number>, height: Ref<number>, depth: Ref<number>, windowed: Ref<number>, texture_depth: Ref<number>): boolean { return untranslated('WW3D::Registry_Load_Render_Device(const char *, char *, int, int &, int &, int &, int &, int &)') }
  static Set_Texture_Filter(filter: number): void { return untranslated('WW3D::Set_Texture_Filter') }
  static Get_Texture_Filter(): number { return untranslated('WW3D::Get_Texture_Filter') }
  static Begin_Render(clear?: boolean, clearz?: boolean, color?: Vector3, dest_alpha?: number, network_callback?: ((...args: any[]) => any) | null): unknown { return untranslated('WW3D::Begin_Render') }
  static Render(layerlist: unknown): unknown { return untranslated('WW3D::Render') }
  static Render_LayerClass(layer: LayerClass): unknown { return untranslated('WW3D::Render(const LayerClass &)') }
  static Render_SceneClass_CameraClass_bool_bool_Vector3(scene: SceneClass | null, cam: CameraClass | null, clear?: boolean, clearz?: boolean, color?: Vector3): unknown { return untranslated('WW3D::Render(SceneClass *, CameraClass *, bool, bool, const Vector3 &)') }
  static Render_RenderObjClass_RenderInfoClass(obj: RenderObjClass, rinfo: RenderInfoClass): unknown { return untranslated('WW3D::Render(RenderObjClass &, RenderInfoClass &)') }
  static Flush(rinfo: RenderInfoClass): void { return untranslated('WW3D::Flush') }
  static End_Render(flip_frame?: boolean): unknown { return untranslated('WW3D::End_Render') }
  static Is_Rendering(): boolean { return untranslated('WW3D::Is_Rendering') }
  static Flip_To_Primary(): void { return untranslated('WW3D::Flip_To_Primary') }
  static Get_Frame_Count(): number { return untranslated('WW3D::Get_Frame_Count') }
  static Get_Last_Frame_Poly_Count(): number { return untranslated('WW3D::Get_Last_Frame_Poly_Count') }
  static Get_Last_Frame_Vertex_Count(): number { return untranslated('WW3D::Get_Last_Frame_Vertex_Count') }
  static Make_Screen_Shot(filename?: string | null, gamma?: number, format?: unknown): void { return untranslated('WW3D::Make_Screen_Shot') }
  static Start_Movie_Capture(filename_base?: string | null, frame_rate?: number): void { return untranslated('WW3D::Start_Movie_Capture') }
  static Stop_Movie_Capture(): void { return untranslated('WW3D::Stop_Movie_Capture') }
  static Toggle_Movie_Capture(filename_base?: string | null, frame_rate?: number): void { return untranslated('WW3D::Toggle_Movie_Capture') }
  static Start_Single_Frame_Movie_Capture(filename_base?: string | null): void { return untranslated('WW3D::Start_Single_Frame_Movie_Capture') }
  static Capture_Next_Movie_Frame(): void { return untranslated('WW3D::Capture_Next_Movie_Frame') }
  static Update_Movie_Capture(): void { return untranslated('WW3D::Update_Movie_Capture') }
  static Get_Movie_Capture_Frame_Rate(): number { return untranslated('WW3D::Get_Movie_Capture_Frame_Rate') }
  static Pause_Movie(mode: boolean): void { return untranslated('WW3D::Pause_Movie') }
  static Is_Movie_Paused(): boolean { return untranslated('WW3D::Is_Movie_Paused') }
  static Is_Recording_Next_Frame(): boolean { return untranslated('WW3D::Is_Recording_Next_Frame') }
  static Is_Movie_Ready(): boolean { return untranslated('WW3D::Is_Movie_Ready') }
  static Set_Ext_Swap_Interval(swap: number): void { return untranslated('WW3D::Set_Ext_Swap_Interval') }
  static Get_Ext_Swap_Interval(): number { return untranslated('WW3D::Get_Ext_Swap_Interval') }
  static Set_Texture_Reduction(value: number, min_dim?: number): void { return untranslated('WW3D::Set_Texture_Reduction') }
  static Get_Texture_Reduction(): number { return untranslated('WW3D::Get_Texture_Reduction') }
  static Get_Texture_Min_Dimension(): number { return untranslated('WW3D::Get_Texture_Min_Dimension') }
  static Enable_Large_Texture_Extra_Reduction(onoff: boolean): void { return untranslated('WW3D::Enable_Large_Texture_Extra_Reduction') }
  static Is_Large_Texture_Extra_Reduction_Enabled(): boolean { return untranslated('WW3D::Is_Large_Texture_Extra_Reduction_Enabled') }
  static _Invalidate_Mesh_Cache(): void { return untranslated('WW3D::_Invalidate_Mesh_Cache') }
  static _Invalidate_Textures(): void { return untranslated('WW3D::_Invalidate_Textures') }
  static Set_Thumbnail_Enabled(b: boolean): void { return untranslated('WW3D::Set_Thumbnail_Enabled') }
  static Get_Thumbnail_Enabled(): boolean { return untranslated('WW3D::Get_Thumbnail_Enabled') }
  static Enable_Sorting(onoff: boolean): void { return untranslated('WW3D::Enable_Sorting') }
  static Is_Sorting_Enabled(): boolean { return untranslated('WW3D::Is_Sorting_Enabled') }
  static Set_Screen_UV_Bias(onoff: boolean): void { return untranslated('WW3D::Set_Screen_UV_Bias') }
  static Is_Screen_UV_Biased(): boolean { return untranslated('WW3D::Is_Screen_UV_Biased') }
  static Set_Collision_Box_Display_Mask(mask: number): void { return untranslated('WW3D::Set_Collision_Box_Display_Mask') }
  static Get_Collision_Box_Display_Mask(): number { return untranslated('WW3D::Get_Collision_Box_Display_Mask') }
  static Normalize_Coordinates(x: number, y: number, fx: Ref<number>, fy: Ref<number>): void { return untranslated('WW3D::Normalize_Coordinates') }
  static Peek_Default_Debug_Material(): VertexMaterialClass | null { return untranslated('WW3D::Peek_Default_Debug_Material') }
  static Peek_Default_Debug_Shader(): ShaderClass { return untranslated('WW3D::Peek_Default_Debug_Shader') }
  static Peek_Backface_Debug_Shader(): ShaderClass { return untranslated('WW3D::Peek_Backface_Debug_Shader') }
  static Peek_Lightmap_Debug_Shader(): ShaderClass { return untranslated('WW3D::Peek_Lightmap_Debug_Shader') }
  static Set_Prelit_Mode(mode: unknown): void { return untranslated('WW3D::Set_Prelit_Mode') }
  static Get_Prelit_Mode(): unknown { return untranslated('WW3D::Get_Prelit_Mode') }
  static Supports_Prelit_Mode(mode: unknown): boolean { return untranslated('WW3D::Supports_Prelit_Mode') }
  static Expose_Prelit(onoff: boolean): void { return untranslated('WW3D::Expose_Prelit') }
  static Expose_Prelit_void(): boolean { return untranslated('WW3D::Expose_Prelit()') }
  static Set_Texture_Bitdepth(bitdepth: number): void { return untranslated('WW3D::Set_Texture_Bitdepth') }
  static Get_Texture_Bitdepth(): number { return untranslated('WW3D::Get_Texture_Bitdepth') }
  static Set_Mesh_Draw_Mode(mode: unknown): void { return untranslated('WW3D::Set_Mesh_Draw_Mode') }
  static Get_Mesh_Draw_Mode(): unknown { return untranslated('WW3D::Get_Mesh_Draw_Mode') }
  static Set_NPatches_Gap_Filling_Mode(mode: unknown): void { return untranslated('WW3D::Set_NPatches_Gap_Filling_Mode') }
  static Get_NPatches_Gap_Filling_Mode(): unknown { return untranslated('WW3D::Get_NPatches_Gap_Filling_Mode') }
  static Set_NPatches_Level(level: number): void { return untranslated('WW3D::Set_NPatches_Level') }
  static Get_NPatches_Level(): number { return untranslated('WW3D::Get_NPatches_Level') }
  static Enable_Texturing(b: boolean): void { return untranslated('WW3D::Enable_Texturing') }
  static Is_Texturing_Enabled(): boolean { return untranslated('WW3D::Is_Texturing_Enabled') }
  static Is_Coloring_Enabled(): boolean { return untranslated('WW3D::Is_Coloring_Enabled') }
  static Enable_Coloring(color: number): void { return untranslated('WW3D::Enable_Coloring') }
  static Get_Last_Frame_Memory_Allocation_Count(): number { return untranslated('WW3D::Get_Last_Frame_Memory_Allocation_Count') }
  static Get_Last_Frame_Memory_Free_Count(): number { return untranslated('WW3D::Get_Last_Frame_Memory_Free_Count') }
  static Enable_Decals(onoff: boolean): void { return untranslated('WW3D::Enable_Decals') }
  static Are_Decals_Enabled(): boolean { return untranslated('WW3D::Are_Decals_Enabled') }
  static Set_Decal_Rejection_Distance(d: number): void { return untranslated('WW3D::Set_Decal_Rejection_Distance') }
  static Get_Decal_Rejection_Distance(): number { return untranslated('WW3D::Get_Decal_Rejection_Distance') }
  static Enable_Static_Sort_Lists(onoff: boolean): void { return untranslated('WW3D::Enable_Static_Sort_Lists') }
  static Are_Static_Sort_Lists_Enabled(): boolean { return untranslated('WW3D::Are_Static_Sort_Lists_Enabled') }
  static Enable_Munge_Sort_On_Load(onoff: boolean): void { return untranslated('WW3D::Enable_Munge_Sort_On_Load') }
  static Is_Munge_Sort_On_Load_Enabled(): boolean { return untranslated('WW3D::Is_Munge_Sort_On_Load_Enabled') }
  static Add_To_Static_Sort_List(robj: RenderObjClass | null, sort_level: number): void { return untranslated('WW3D::Add_To_Static_Sort_List') }
  static Render_And_Clear_Static_Sort_Lists(rinfo: RenderInfoClass): void { return untranslated('WW3D::Render_And_Clear_Static_Sort_Lists') }
  static Override_Current_Static_Sort_Lists(sort_list: StaticSortListClass | null): void { return untranslated('WW3D::Override_Current_Static_Sort_Lists') }
  static Reset_Current_Static_Sort_Lists_To_Default(): void { return untranslated('WW3D::Reset_Current_Static_Sort_Lists_To_Default') }
  static Enable_Overbright_Modify_On_Load(onoff: boolean): void { return untranslated('WW3D::Enable_Overbright_Modify_On_Load') }
  static Is_Overbright_Modify_On_Load_Enabled(): boolean { return untranslated('WW3D::Is_Overbright_Modify_On_Load_Enabled') }
  static Is_Snapshot_Activated(): boolean { return untranslated('WW3D::Is_Snapshot_Activated') }
  static Activate_Snapshot(b: boolean): void { return untranslated('WW3D::Activate_Snapshot') }
  static Set_Gamma(gamma: number, bright: number, contrast: number, calibrate?: boolean): void { return untranslated('WW3D::Set_Gamma') }
  static Read_Gerd_Render_Device_Description(desc: RenderDeviceDescClass): void { return untranslated('WW3D::Read_Gerd_Render_Device_Description') }
  static Update_Pixel_Center(): void { return untranslated('WW3D::Update_Pixel_Center') }
  static Allocate_Debug_Resources(): void { return untranslated('WW3D::Allocate_Debug_Resources') }
  static Release_Debug_Resources(): void { return untranslated('WW3D::Release_Debug_Resources') }
}
