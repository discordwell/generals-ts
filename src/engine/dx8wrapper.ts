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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8wrapper.h. Take this line away when the file is translated.

import { DX8Caps, DynamicIBAccessClass, DynamicVBAccessClass, type IDirect3DDevice8, IndexBufferClass, LightClass, LightEnvironmentClass, Matrix3D, Matrix4x4, type Ref, RenderDeviceDescClass, RenderInfoClass, ShaderClass, SurfaceClass, TextureBaseClass, TextureClass, Vector3, Vector4, VertexBufferClass, VertexMaterialClass, ZTextureClass, blank, format, untranslated } from './all.ts'

export class DX8_CleanupHook {
  ReleaseResources(): void { return untranslated('DX8_CleanupHook::ReleaseResources = 0') }
  ReAcquireResources(): void { return untranslated('DX8_CleanupHook::ReAcquireResources = 0') }
}

export class RenderStateStruct {
  shader: ShaderClass = blank(() => new ShaderClass())
  material: VertexMaterialClass | null = null
  Textures: (TextureBaseClass | null)[] = Array.from({ length: 8 }, () => null)
  Lights: (unknown)[] = Array.from({ length: 4 }, () => null)
  LightEnable: (boolean)[] = Array.from({ length: 4 }, () => false)
  world: Matrix4x4 = blank(() => new Matrix4x4())
  view: Matrix4x4 = blank(() => new Matrix4x4())
  vertex_buffer_types: (number)[] = Array.from({ length: 2 }, () => 0)
  index_buffer_type: number = 0
  vba_offset: number = 0
  vba_count: number = 0
  iba_offset: number = 0
  vertex_buffers: (VertexBufferClass | null)[] = Array.from({ length: 2 }, () => null)
  index_buffer: IndexBufferClass | null = null
  index_base_offset: number = 0
  constructor() {  }
  destroy(): void { return untranslated('RenderStateStruct::~RenderStateStruct') }
  set(src: RenderStateStruct): RenderStateStruct { return untranslated('RenderStateStruct::operator=') }
}

export class DX8Wrapper {
  static m_pCleanupHook: DX8_CleanupHook | null = null
  static render_state: RenderStateStruct = blank(() => new RenderStateStruct())
  static render_state_changed: number = 0
  static DX8Transforms: (Matrix4x4)[] = Array.from({ length: 257 }, () => blank(() => new Matrix4x4()))
  static IsInitted: boolean = false
  static IsDeviceLost: boolean = false
  static Hwnd: void | null = null
  static _MainThreadID: number = 0
  static _EnableTriangleDraw: boolean = false
  static CurRenderDevice: number = 0
  static ResolutionWidth: number = 0
  static ResolutionHeight: number = 0
  static BitDepth: number = 0
  static TextureBitDepth: number = 0
  static IsWindowed: boolean = false
  static DisplayFormat: unknown = null
  static old_world: unknown = null
  static old_view: unknown = null
  static old_prj: unknown = null
  static Vertex_Shader: number = 0
  static Pixel_Shader: number = 0
  static Vertex_Shader_Constants: (Vector4)[] = Array.from({ length: 96 }, () => blank(() => new Vector4()))
  static Pixel_Shader_Constants: (Vector4)[] = Array.from({ length: 8 }, () => blank(() => new Vector4()))
  static Light_Environment: LightEnvironmentClass | null = null
  static Render_Info: RenderInfoClass | null = null
  static Vertex_Processing_Behavior: number = 0
  static Shadow_Map: (ZTextureClass | null)[] = Array.from({ length: 1 }, () => null)
  static Ambient_Color: Vector3 = blank(() => new Vector3())
  static world_identity: boolean = false
  static RenderStates: (number)[] = Array.from({ length: 256 }, () => 0)
  static TextureStageStates: ((number)[])[] = Array.from({ length: 8 }, () => Array.from({ length: 32 }, () => 0))
  static Textures: (unknown)[] = Array.from({ length: 8 }, () => null)
  static FogEnable: boolean = false
  static FogColor: unknown = null
  static matrix_changes: number = 0
  static material_changes: number = 0
  static vertex_buffer_changes: number = 0
  static index_buffer_changes: number = 0
  static light_changes: number = 0
  static texture_changes: number = 0
  static render_state_changes: number = 0
  static texture_stage_state_changes: number = 0
  static draw_calls: number = 0
  static CurrentDX8LightEnables: (boolean)[] = Array.from({ length: 4 }, () => false)
  static FrameCount: number = 0
  static CurrentCaps: DX8Caps | null = null
  static CurrentAdapterIdentifier: unknown = null
  static D3DInterface: unknown = null
  static D3DDevice: unknown = null
  static CurrentRenderTarget: unknown = null
  static CurrentDepthBuffer: unknown = null
  static DefaultRenderTarget: unknown = null
  static DefaultDepthBuffer: unknown = null
  static DrawPolygonLowBoundLimit: number = 0
  static IsRenderToTexture: boolean = false
  static ZBias: number = 0
  static ZNear: number = 0
  static ZFar: number = 0
  static ProjectionMatrix: Matrix4x4 = blank(() => new Matrix4x4())
  static Draw_Sorting_IB_VB(primitive_type: number, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('DX8Wrapper::Draw_Sorting_IB_VB') }
  static Draw(primitive_type: number, start_index: number, polygon_count: number, min_vertex_index?: number, vertex_count?: number): void { return untranslated('DX8Wrapper::Draw') }
  static Init(hwnd: void | null, lite?: boolean): boolean { return untranslated('DX8Wrapper::Init') }
  static Shutdown(): void { return untranslated('DX8Wrapper::Shutdown') }
  static SetCleanupHook(pCleanupHook: DX8_CleanupHook | null): void { return untranslated('DX8Wrapper::SetCleanupHook') }
  static Do_Onetime_Device_Dependent_Inits(): void { return untranslated('DX8Wrapper::Do_Onetime_Device_Dependent_Inits') }
  static Do_Onetime_Device_Dependent_Shutdowns(): void { return untranslated('DX8Wrapper::Do_Onetime_Device_Dependent_Shutdowns') }
  static Is_Device_Lost(): boolean { return untranslated('DX8Wrapper::Is_Device_Lost') }
  static Is_Initted(): boolean { return untranslated('DX8Wrapper::Is_Initted') }
  static Has_Stencil(): boolean { return untranslated('DX8Wrapper::Has_Stencil') }
  static Get_Format_Name(format: number, tex_format: unknown): void { return untranslated('DX8Wrapper::Get_Format_Name') }
  static Begin_Scene(): void { return untranslated('DX8Wrapper::Begin_Scene') }
  static End_Scene(flip_frame?: boolean): void { return untranslated('DX8Wrapper::End_Scene') }
  static Flip_To_Primary(): void { return untranslated('DX8Wrapper::Flip_To_Primary') }
  static Clear(clear_color: boolean, clear_z_stencil: boolean, color: Vector3, dest_alpha?: number, z?: number, stencil?: number): void { return untranslated('DX8Wrapper::Clear') }
  static Set_Viewport(pViewport: unknown): void { return untranslated('DX8Wrapper::Set_Viewport') }
  static Set_Vertex_Buffer(vb: VertexBufferClass | null, stream?: number): void { return untranslated('DX8Wrapper::Set_Vertex_Buffer') }
  static Set_Vertex_Buffer_DynamicVBAccessClass(vba: DynamicVBAccessClass): void { return untranslated('DX8Wrapper::Set_Vertex_Buffer(const DynamicVBAccessClass &)') }
  static Set_Index_Buffer(ib: IndexBufferClass | null, index_base_offset: number): void { return untranslated('DX8Wrapper::Set_Index_Buffer') }
  static Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(iba: DynamicIBAccessClass, index_base_offset: number): void { return untranslated('DX8Wrapper::Set_Index_Buffer(const DynamicIBAccessClass &, unsigned short)') }
  static Set_Index_Buffer_Index_Offset(offset: number): void { return untranslated('DX8Wrapper::Set_Index_Buffer_Index_Offset') }
  static Get_Render_State(state: RenderStateStruct): void { return untranslated('DX8Wrapper::Get_Render_State') }
  static Set_Render_State(state: RenderStateStruct): void { return untranslated('DX8Wrapper::Set_Render_State') }
  static Release_Render_State(): void { return untranslated('DX8Wrapper::Release_Render_State') }
  static Set_DX8_Material(mat: unknown): void { return untranslated('DX8Wrapper::Set_DX8_Material') }
  static Set_Gamma(gamma: number, bright: number, contrast: number, calibrate?: boolean, uselimit?: boolean): void { return untranslated('DX8Wrapper::Set_Gamma') }
  static Set_DX8_ZBias(zbias: number): void { return untranslated('DX8Wrapper::Set_DX8_ZBias') }
  static Set_Projection_Transform_With_Z_Bias(matrix: Matrix4x4, znear: number, zfar: number): void { return untranslated('DX8Wrapper::Set_Projection_Transform_With_Z_Bias') }
  static Set_Transform(transform: unknown, m: Matrix4x4): void { return untranslated('DX8Wrapper::Set_Transform') }
  static Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(transform: unknown, m: Matrix3D): void { return untranslated('DX8Wrapper::Set_Transform(D3DTRANSFORMSTATETYPE, const Matrix3D &)') }
  static Get_Transform(transform: unknown, m: Matrix4x4): void { return untranslated('DX8Wrapper::Get_Transform') }
  static Set_World_Identity(): void { return untranslated('DX8Wrapper::Set_World_Identity') }
  static Set_View_Identity(): void { return untranslated('DX8Wrapper::Set_View_Identity') }
  static Is_World_Identity(): boolean { return untranslated('DX8Wrapper::Is_World_Identity') }
  static Is_View_Identity(): boolean { return untranslated('DX8Wrapper::Is_View_Identity') }
  static _Set_DX8_Transform(transform: unknown, m: Matrix4x4): void { return untranslated('DX8Wrapper::_Set_DX8_Transform') }
  static _Set_DX8_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(transform: unknown, m: Matrix3D): void { return untranslated('DX8Wrapper::_Set_DX8_Transform(D3DTRANSFORMSTATETYPE, const Matrix3D &)') }
  static _Get_DX8_Transform(transform: unknown, m: Matrix4x4): void { return untranslated('DX8Wrapper::_Get_DX8_Transform') }
  static Set_DX8_Light(index: number, light: unknown): void { return untranslated('DX8Wrapper::Set_DX8_Light') }
  static Set_DX8_Render_State(state: unknown, value: number): void { return untranslated('DX8Wrapper::Set_DX8_Render_State') }
  static Set_DX8_Clip_Plane(Index: number, pPlane: number | null): void { return untranslated('DX8Wrapper::Set_DX8_Clip_Plane') }
  static Set_DX8_Texture_Stage_State(stage: number, state: unknown, value: number): void { return untranslated('DX8Wrapper::Set_DX8_Texture_Stage_State') }
  static Set_DX8_Texture(stage: number, texture: unknown): void { return untranslated('DX8Wrapper::Set_DX8_Texture') }
  static Set_Light_Environment(light_env: LightEnvironmentClass | null): void { return untranslated('DX8Wrapper::Set_Light_Environment') }
  static Get_Light_Environment(): LightEnvironmentClass | null { return untranslated('DX8Wrapper::Get_Light_Environment') }
  static Set_Fog(enable: boolean, color: Vector3, start: number, end: number): void { return untranslated('DX8Wrapper::Set_Fog') }
  static Peek_Light(index: number): unknown { return untranslated('DX8Wrapper::Peek_Light') }
  static Is_Light_Enabled(index: number): boolean { return untranslated('DX8Wrapper::Is_Light_Enabled') }
  static Validate_Device(): boolean { return untranslated('DX8Wrapper::Validate_Device') }
  static Set_Shader(shader: ShaderClass): void { return untranslated('DX8Wrapper::Set_Shader') }
  static Get_Shader(shader: ShaderClass): void { return untranslated('DX8Wrapper::Get_Shader') }
  static Set_Texture(stage: number, texture: TextureBaseClass | null): void { return untranslated('DX8Wrapper::Set_Texture') }
  static Set_Material(material: VertexMaterialClass | null): void { return untranslated('DX8Wrapper::Set_Material') }
  static Set_Light(index: number, light: unknown): void { return untranslated('DX8Wrapper::Set_Light') }
  static Set_Light_unsignedint_LightClass(index: number, light: LightClass): void { return untranslated('DX8Wrapper::Set_Light(unsigned int, const LightClass &)') }
  static Apply_Render_State_Changes(): void { return untranslated('DX8Wrapper::Apply_Render_State_Changes') }
  static Draw_Triangles(buffer_type: number, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('DX8Wrapper::Draw_Triangles') }
  static Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('DX8Wrapper::Draw_Triangles(unsigned short, unsigned short, unsigned short, unsigned short)') }
  static Draw_Strip(start_index: number, index_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('DX8Wrapper::Draw_Strip') }
  static _Create_DX8_Volume_Texture(width: number, height: number, depth: number, format: unknown, mip_level_count: unknown, pool?: unknown): unknown { return untranslated('DX8Wrapper::_Create_DX8_Volume_Texture') }
  static _Create_DX8_Cube_Texture(width: number, height: number, format: unknown, mip_level_count: unknown, pool?: unknown, rendertarget?: boolean): unknown { return untranslated('DX8Wrapper::_Create_DX8_Cube_Texture') }
  static _Create_DX8_ZTexture(width: number, height: number, zformat: unknown, mip_level_count: unknown, pool?: unknown): unknown { return untranslated('DX8Wrapper::_Create_DX8_ZTexture') }
  static _Create_DX8_Texture(width: number, height: number, format: unknown, mip_level_count: unknown, pool?: unknown, rendertarget?: boolean): unknown { return untranslated('DX8Wrapper::_Create_DX8_Texture') }
  static _Create_DX8_Texture_char_MipCountType(filename: string | null, mip_level_count: unknown): unknown { return untranslated('DX8Wrapper::_Create_DX8_Texture(const char *, MipCountType)') }
  static _Create_DX8_Texture_IDirect3DSurface8_MipCountType(surface: unknown, mip_level_count: unknown): unknown { return untranslated('DX8Wrapper::_Create_DX8_Texture(IDirect3DSurface8 *, MipCountType)') }
  static _Create_DX8_Surface(width: number, height: number, format: unknown): unknown { return untranslated('DX8Wrapper::_Create_DX8_Surface') }
  static _Create_DX8_Surface_char(filename: string | null): unknown { return untranslated('DX8Wrapper::_Create_DX8_Surface(const char *)') }
  static _Get_DX8_Front_Buffer(): unknown { return untranslated('DX8Wrapper::_Get_DX8_Front_Buffer') }
  static _Get_DX8_Back_Buffer(num?: number): SurfaceClass | null { return untranslated('DX8Wrapper::_Get_DX8_Back_Buffer') }
  static _Copy_DX8_Rects(pSourceSurface: unknown, pSourceRectsArray: unknown, cRects: number, pDestinationSurface: unknown, pDestPointsArray: unknown): void { return untranslated('DX8Wrapper::_Copy_DX8_Rects') }
  static _Update_Texture(system: TextureClass | null, video: TextureClass | null): void { return untranslated('DX8Wrapper::_Update_Texture') }
  static Flush_DX8_Resource_Manager(bytes?: number): void { return untranslated('DX8Wrapper::Flush_DX8_Resource_Manager') }
  static Get_Free_Texture_RAM(): number { return untranslated('DX8Wrapper::Get_Free_Texture_RAM') }
  static _Get_Main_Thread_ID(): number { return untranslated('DX8Wrapper::_Get_Main_Thread_ID') }
  static Get_Current_Adapter_Identifier(): unknown { return untranslated('DX8Wrapper::Get_Current_Adapter_Identifier') }
  static Begin_Statistics(): void { return untranslated('DX8Wrapper::Begin_Statistics') }
  static End_Statistics(): void { return untranslated('DX8Wrapper::End_Statistics') }
  static Get_Last_Frame_Matrix_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Matrix_Changes') }
  static Get_Last_Frame_Material_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Material_Changes') }
  static Get_Last_Frame_Vertex_Buffer_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Vertex_Buffer_Changes') }
  static Get_Last_Frame_Index_Buffer_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Index_Buffer_Changes') }
  static Get_Last_Frame_Light_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Light_Changes') }
  static Get_Last_Frame_Texture_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Texture_Changes') }
  static Get_Last_Frame_Render_State_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Render_State_Changes') }
  static Get_Last_Frame_Texture_Stage_State_Changes(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Texture_Stage_State_Changes') }
  static Get_Last_Frame_DX8_Calls(): number { return untranslated('DX8Wrapper::Get_Last_Frame_DX8_Calls') }
  static Get_Last_Frame_Draw_Calls(): number { return untranslated('DX8Wrapper::Get_Last_Frame_Draw_Calls') }
  static Get_FrameCount(): number { return untranslated('DX8Wrapper::Get_FrameCount') }
  static Get_Fog_Enable(): boolean { return untranslated('DX8Wrapper::Get_Fog_Enable') }
  static Get_Fog_Color(): unknown { return untranslated('DX8Wrapper::Get_Fog_Color') }
  static Convert_Color(color: number): Vector4 { return untranslated('DX8Wrapper::Convert_Color') }
  static Convert_Color_Vector4(color: Vector4): number { return untranslated('DX8Wrapper::Convert_Color(const Vector4 &)') }
  static Convert_Color_Vector3_float(color: Vector3, alpha: number): number { return untranslated('DX8Wrapper::Convert_Color(const Vector3 &, const float)') }
  static Clamp_Color(color: Vector4): void { return untranslated('DX8Wrapper::Clamp_Color') }
  static Convert_Color_Clamp(color: Vector4): number { return untranslated('DX8Wrapper::Convert_Color_Clamp') }
  static Set_Alpha(alpha: number, color: Ref<number>): void { return untranslated('DX8Wrapper::Set_Alpha') }
  static _Enable_Triangle_Draw(enable: boolean): void { return untranslated('DX8Wrapper::_Enable_Triangle_Draw') }
  static _Is_Triangle_Draw_Enabled(): boolean { return untranslated('DX8Wrapper::_Is_Triangle_Draw_Enabled') }
  static Create_Additional_Swap_Chain(render_window: unknown): unknown { return untranslated('DX8Wrapper::Create_Additional_Swap_Chain') }
  static Create_Render_Target(width: number, height: number, format?: unknown): TextureClass | null { return untranslated('DX8Wrapper::Create_Render_Target') }
  static Set_Render_Target(render_target: unknown, use_default_depth_buffer?: boolean): void { return untranslated('DX8Wrapper::Set_Render_Target') }
  static Set_Render_Target_IDirect3DSurface8_IDirect3DSurface8(render_target: unknown, dpeth_buffer: unknown): void { return untranslated('DX8Wrapper::Set_Render_Target(IDirect3DSurface8 *, IDirect3DSurface8 *)') }
  static Set_Render_Target_IDirect3DSwapChain8(swap_chain: unknown): void { return untranslated('DX8Wrapper::Set_Render_Target(IDirect3DSwapChain8 *)') }
  static Is_Render_To_Texture(): boolean { return untranslated('DX8Wrapper::Is_Render_To_Texture') }
  static Create_Render_Target_int_int_WW3DFormat_WW3DZFormat_TextureClass_ZTextureClass(width: number, height: number, format: unknown, zformat: unknown, target: TextureClass | null, depth_buffer: ZTextureClass | null): void { return untranslated('DX8Wrapper::Create_Render_Target(int, int, WW3DFormat, WW3DZFormat, TextureClass **, ZTextureClass **)') }
  static Set_Render_Target_With_Z(texture: TextureClass | null, ztexture?: ZTextureClass | null): void { return untranslated('DX8Wrapper::Set_Render_Target_With_Z') }
  static Set_Shadow_Map(idx: number, ztex: ZTextureClass | null): void { return untranslated('DX8Wrapper::Set_Shadow_Map') }
  static Get_Shadow_Map(idx: number): ZTextureClass | null { return untranslated('DX8Wrapper::Get_Shadow_Map') }
  static Apply_Default_State(): void { return untranslated('DX8Wrapper::Apply_Default_State') }
  static Set_Vertex_Shader(vertex_shader: number): void { return untranslated('DX8Wrapper::Set_Vertex_Shader') }
  static Set_Pixel_Shader(pixel_shader: number): void { return untranslated('DX8Wrapper::Set_Pixel_Shader') }
  static Set_Vertex_Shader_Constant(reg: number, data: void | null, count: number): void { return untranslated('DX8Wrapper::Set_Vertex_Shader_Constant') }
  static Set_Pixel_Shader_Constant(reg: number, data: void | null, count: number): void { return untranslated('DX8Wrapper::Set_Pixel_Shader_Constant') }
  static Get_Vertex_Processing_Behavior(): number { return untranslated('DX8Wrapper::Get_Vertex_Processing_Behavior') }
  static Set_Ambient(color: Vector3): void { return untranslated('DX8Wrapper::Set_Ambient') }
  static Get_Ambient(): Vector3 { return untranslated('DX8Wrapper::Get_Ambient') }
  static _Get_D3D_Device8(): IDirect3DDevice8 | null { return untranslated('DX8Wrapper::_Get_D3D_Device8') }
  static _Get_D3D8(): unknown { return untranslated('DX8Wrapper::_Get_D3D8') }
  static getBackBufferFormat(): unknown { return untranslated('DX8Wrapper::getBackBufferFormat') }
  static Reset_Device(reload_assets?: boolean): boolean { return untranslated('DX8Wrapper::Reset_Device') }
  static Get_Current_Caps(): DX8Caps | null { return untranslated('DX8Wrapper::Get_Current_Caps') }
  static Registry_Save_Render_Device(sub_key: string | null): boolean { return untranslated('DX8Wrapper::Registry_Save_Render_Device') }
  static Registry_Load_Render_Device(sub_key: string | null, resize_window: boolean): boolean { return untranslated('DX8Wrapper::Registry_Load_Render_Device') }
  static Get_DX8_Render_State_Name(state: unknown): string | null { return untranslated('DX8Wrapper::Get_DX8_Render_State_Name') }
  static Get_DX8_Texture_Stage_State_Name(state: unknown): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Stage_State_Name') }
  static Get_DX8_Render_State(state: unknown): number { return untranslated('DX8Wrapper::Get_DX8_Render_State') }
  static Get_DX8_Texture_Stage_State_Value_Name(name: Ref<unknown>, state: unknown, value: number): void { return untranslated('DX8Wrapper::Get_DX8_Texture_Stage_State_Value_Name') }
  static Get_DX8_Render_State_Value_Name(name: Ref<unknown>, state: unknown, value: number): void { return untranslated('DX8Wrapper::Get_DX8_Render_State_Value_Name') }
  static Get_DX8_Texture_Address_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Address_Name') }
  static Get_DX8_Texture_Filter_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Filter_Name') }
  static Get_DX8_Texture_Arg_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Arg_Name') }
  static Get_DX8_Texture_Op_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Op_Name') }
  static Get_DX8_Texture_Transform_Flag_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Texture_Transform_Flag_Name') }
  static Get_DX8_ZBuffer_Type_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_ZBuffer_Type_Name') }
  static Get_DX8_Fill_Mode_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Fill_Mode_Name') }
  static Get_DX8_Shade_Mode_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Shade_Mode_Name') }
  static Get_DX8_Blend_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Blend_Name') }
  static Get_DX8_Cull_Mode_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Cull_Mode_Name') }
  static Get_DX8_Cmp_Func_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Cmp_Func_Name') }
  static Get_DX8_Fog_Mode_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Fog_Mode_Name') }
  static Get_DX8_Stencil_Op_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Stencil_Op_Name') }
  static Get_DX8_Material_Source_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Material_Source_Name') }
  static Get_DX8_Vertex_Blend_Flag_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Vertex_Blend_Flag_Name') }
  static Get_DX8_Patch_Edge_Style_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Patch_Edge_Style_Name') }
  static Get_DX8_Debug_Monitor_Token_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Debug_Monitor_Token_Name') }
  static Get_DX8_Blend_Op_Name(value: number): string | null { return untranslated('DX8Wrapper::Get_DX8_Blend_Op_Name') }
  static Invalidate_Cached_Render_States(): void { return untranslated('DX8Wrapper::Invalidate_Cached_Render_States') }
  static Set_Draw_Polygon_Low_Bound_Limit(n: number): void { return untranslated('DX8Wrapper::Set_Draw_Polygon_Low_Bound_Limit') }
  static Create_Device(): boolean { return untranslated('DX8Wrapper::Create_Device') }
  static Release_Device(): void { return untranslated('DX8Wrapper::Release_Device') }
  static Reset_Statistics(): void { return untranslated('DX8Wrapper::Reset_Statistics') }
  static Enumerate_Devices(): void { return untranslated('DX8Wrapper::Enumerate_Devices') }
  static Set_Default_Global_Render_States(): void { return untranslated('DX8Wrapper::Set_Default_Global_Render_States') }
  static Set_Any_Render_Device(): boolean { return untranslated('DX8Wrapper::Set_Any_Render_Device') }
  static Set_Render_Device(dev_name: string | null, width?: number, height?: number, bits?: number, windowed?: number, resize_window?: boolean): boolean { return untranslated('DX8Wrapper::Set_Render_Device') }
  static Set_Render_Device_int_int_int_int_int_bool_bool_bool(dev?: number, resx?: number, resy?: number, bits?: number, windowed?: number, resize_window?: boolean, reset_device?: boolean, restore_assets?: boolean): boolean { return untranslated('DX8Wrapper::Set_Render_Device(int, int, int, int, int, bool, bool, bool)') }
  static Set_Next_Render_Device(): boolean { return untranslated('DX8Wrapper::Set_Next_Render_Device') }
  static Toggle_Windowed(): boolean { return untranslated('DX8Wrapper::Toggle_Windowed') }
  static Get_Render_Device_Count(): number { return untranslated('DX8Wrapper::Get_Render_Device_Count') }
  static Get_Render_Device(): number { return untranslated('DX8Wrapper::Get_Render_Device') }
  static Get_Render_Device_Desc(deviceidx: number): RenderDeviceDescClass { return untranslated('DX8Wrapper::Get_Render_Device_Desc') }
  static Get_Render_Device_Name(device_index: number): string | null { return untranslated('DX8Wrapper::Get_Render_Device_Name') }
  static Set_Device_Resolution(width?: number, height?: number, bits?: number, windowed?: number, resize_window?: boolean): boolean { return untranslated('DX8Wrapper::Set_Device_Resolution') }
  static Get_Device_Resolution(set_w: Ref<number>, set_h: Ref<number>, set_bits: Ref<number>, set_windowed: Ref<boolean>): void { return untranslated('DX8Wrapper::Get_Device_Resolution') }
  static Get_Render_Target_Resolution(set_w: Ref<number>, set_h: Ref<number>, set_bits: Ref<number>, set_windowed: Ref<boolean>): void { return untranslated('DX8Wrapper::Get_Render_Target_Resolution') }
  static Get_Device_Resolution_Width(): number { return untranslated('DX8Wrapper::Get_Device_Resolution_Width') }
  static Get_Device_Resolution_Height(): number { return untranslated('DX8Wrapper::Get_Device_Resolution_Height') }
  static Registry_Save_Render_Device_char_int_int_int_int_bool_int(sub_key: string | null, device: number, width: number, height: number, depth: number, windowed: boolean, texture_depth: number): boolean { return untranslated('DX8Wrapper::Registry_Save_Render_Device(const char *, int, int, int, int, bool, int)') }
  static Registry_Load_Render_Device_char_char_int_int_int_int_int_int(sub_key: string | null, device: string | null, device_len: number, width: Ref<number>, height: Ref<number>, depth: Ref<number>, windowed: Ref<number>, texture_depth: Ref<number>): boolean { return untranslated('DX8Wrapper::Registry_Load_Render_Device(const char *, char *, int, int &, int &, int &, int &, int &)') }
  static Is_Windowed(): boolean { return untranslated('DX8Wrapper::Is_Windowed') }
  static Set_Texture_Bitdepth(depth: number): void { return untranslated('DX8Wrapper::Set_Texture_Bitdepth') }
  static Get_Texture_Bitdepth(): number { return untranslated('DX8Wrapper::Get_Texture_Bitdepth') }
  static Set_Swap_Interval(swap: number): void { return untranslated('DX8Wrapper::Set_Swap_Interval') }
  static Get_Swap_Interval(): number { return untranslated('DX8Wrapper::Get_Swap_Interval') }
  static Set_Polygon_Mode(mode: number): void { return untranslated('DX8Wrapper::Set_Polygon_Mode') }
  static Find_Color_And_Z_Mode(resx: number, resy: number, bitdepth: number, set_colorbuffer: unknown, set_backbuffer: unknown, set_zmode: unknown): boolean { return untranslated('DX8Wrapper::Find_Color_And_Z_Mode') }
  static Find_Color_Mode(colorbuffer: unknown, resx: number, resy: number, mode: number | null): boolean { return untranslated('DX8Wrapper::Find_Color_Mode') }
  static Find_Z_Mode(colorbuffer: unknown, backbuffer: unknown, zmode: unknown): boolean { return untranslated('DX8Wrapper::Find_Z_Mode') }
  static Test_Z_Mode(colorbuffer: unknown, backbuffer: unknown, zmode: unknown): boolean { return untranslated('DX8Wrapper::Test_Z_Mode') }
  static Compute_Caps(display_format: unknown): void { return untranslated('DX8Wrapper::Compute_Caps') }
}

export function DX8_Assert(): void { return untranslated('DX8_Assert') }

export function Log_DX8_ErrorCode(res: number): void { return untranslated('Log_DX8_ErrorCode') }

export function DX8_ErrorCode(res: number): void { return untranslated('DX8_ErrorCode') }

export function flimby(name: string | null, crib: number): number { return untranslated('flimby') }
