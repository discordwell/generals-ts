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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dazzle.h. Take this line away when the file is translated.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { AABoxClass, CameraClass, Matrix3D, PrototypeClass, PrototypeLoaderClass, type Ref, RenderInfoClass, RenderObjClass, ShaderClass, SpecialRenderInfoClass, SphereClass, TextureClass, Vector2, Vector3, Vector4, VertexFormatXYZNDUV2, blank, untranslated } from './all.ts'

export class DazzleInitClass {
  type: number = 0
  use_camera_translation: boolean = false
  primary_texture_name: unknown = null
  secondary_texture_name: unknown = null
  lensflare_name: unknown = null
  halo_intensity: number = 0
  halo_intensity_pow: number = 0
  halo_scale_x: number = 0
  halo_scale_y: number = 0
  dazzle_size_pow: number = 0
  dazzle_intensity_pow: number = 0
  dazzle_intensity: number = 0
  dazzle_area: number = 0
  dazzle_direction_area: number = 0
  dazzle_direction: Vector3 = blank(() => new Vector3())
  dazzle_test_color: Vector3 = blank(() => new Vector3())
  dazzle_color: Vector3 = blank(() => new Vector3())
  halo_color: Vector3 = blank(() => new Vector3())
  dazzle_scale_x: number = 0
  dazzle_scale_y: number = 0
  fadeout_start: number = 0
  fadeout_end: number = 0
  size_optimization_limit: number = 0
  history_weight: number = 0
  radius: number = 0
  blink_period: number = 0
  blink_on_time: number = 0
}

export class LensflareInitClass {
  type: number = 0
  texture_name: unknown = null
  flare_count: number = 0
  flare_locations: number | null = null
  flare_sizes: number | null = null
  flare_colors: Vector3 | null = null
  flare_uv: Vector4 | null = null
  /** The C++ has others: (const LensflareInitClass &) */
  constructor() {  }
  destroy(): void { return untranslated('LensflareInitClass::~LensflareInitClass') }
}

export class DazzleTypeClass {
  primary_texture: TextureClass | null = null
  secondary_texture: TextureClass | null = null
  ic: DazzleInitClass = blank(() => new DazzleInitClass())
  fadeout_end_sqr: number = 0
  fadeout_start_sqr: number = 0
  name: unknown = null
  dazzle_test_color_integer: number = 0
  dazzle_test_mask_integer: number = 0
  lensflare_id: number = 0
  dazzle_shader: ShaderClass = blank(() => new ShaderClass())
  halo_shader: ShaderClass = blank(() => new ShaderClass())
  radius: number = 0
  constructor(is: DazzleInitClass) { untranslated('DazzleTypeClass::DazzleTypeClass') }
  destroy(): void { return untranslated('DazzleTypeClass::~DazzleTypeClass') }
  Calculate_Intensities(dazzle_intensity: Ref<number>, dazzle_size: Ref<number>, halo_intensity: Ref<number>, camera_dir: Vector3, dazzle_dir: Vector3, dir_to_dazzle: Vector3, distance: number): void { return untranslated('DazzleTypeClass::Calculate_Intensities') }
  Set_Dazzle_Shader(s: ShaderClass): void { return untranslated('DazzleTypeClass::Set_Dazzle_Shader') }
  Set_Halo_Shader(s: ShaderClass): void { return untranslated('DazzleTypeClass::Set_Halo_Shader') }
  Get_Dazzle_Texture(): TextureClass | null { return untranslated('DazzleTypeClass::Get_Dazzle_Texture') }
  Get_Halo_Texture(): TextureClass | null { return untranslated('DazzleTypeClass::Get_Halo_Texture') }
}

export class DazzleLayerClass {
  visible_lists: DazzleRenderObjClass | null = null
  constructor() {  }
  destroy(): void { return untranslated('DazzleLayerClass::~DazzleLayerClass') }
  Render(camera: CameraClass | null): void { return untranslated('DazzleLayerClass::Render') }
  Get_Visible_Item_Count(type: number): number { return untranslated('DazzleLayerClass::Get_Visible_Item_Count') }
  Clear_Visible_List(type: number): void { return untranslated('DazzleLayerClass::Clear_Visible_List') }
}

export class LensflareTypeClass {
  texture: TextureClass | null = null
  lic: LensflareInitClass = blank(() => new LensflareInitClass())
  name: unknown = null
  constructor(is: LensflareInitClass) { untranslated('LensflareTypeClass::LensflareTypeClass') }
  destroy(): void { return untranslated('LensflareTypeClass::~LensflareTypeClass') }
  Get_Texture(): TextureClass | null { return untranslated('LensflareTypeClass::Get_Texture') }
  Generate_Vertex_Buffers(vertex: VertexFormatXYZNDUV2 | null, vertex_count: Ref<number>, screen_x_scale: number, screen_y_scale: number, dazzle_intensity: number, transformed_location: Vector4): void { return untranslated('LensflareTypeClass::Generate_Vertex_Buffers') }
  Render_Arrays(vertex_coordinates: Vector4 | null, uv_coordinates: Vector2 | null, color: Vector3 | null, vertex_count: number, halo_vertex_count: number, texture_coordinates: Vector2 | null): void { return untranslated('LensflareTypeClass::Render_Arrays') }
}

export class DazzleRenderObjClass extends RenderObjClass {
  succ: DazzleRenderObjClass | null = null
  type: number = 0
  current_dazzle_intensity: number = 0
  current_dazzle_size: number = 0
  current_halo_intensity: number = 0
  current_distance: number = 0
  transformed_loc: Vector4 = blank(() => new Vector4())
  current_vloc: Vector3 = blank(() => new Vector3())
  current_dir: Vector3 = blank(() => new Vector3())
  dazzle_color: Vector3 = blank(() => new Vector3())
  halo_color: Vector3 = blank(() => new Vector3())
  lensflare_intensity: number = 0
  current_scale: number = 0
  visibility: number = 0
  on_list: boolean = false
  radius: number = 0
  creation_time: number = 0
  static _dazzle_rendering_enabled: boolean = false
  /** The C++ has others: (const char *) and (const DazzleRenderObjClass &) */
  constructor(type: number) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('DazzleRenderObjClass::DazzleRenderObjClass') }
  vis_render_dazzle(rinfo: SpecialRenderInfoClass): void { return untranslated('DazzleRenderObjClass::vis_render_dazzle') }
  Render_Dazzle(camera: CameraClass | null): void { return untranslated('DazzleRenderObjClass::Render_Dazzle') }
  set_DazzleRenderObjClass(arg0: DazzleRenderObjClass): DazzleRenderObjClass { return untranslated('DazzleRenderObjClass::operator=(const DazzleRenderObjClass &)') }
  Succ(): DazzleRenderObjClass | null { return untranslated('DazzleRenderObjClass::Succ') }
  override Class_ID(): number { return untranslated('DazzleRenderObjClass::Class_ID') }
  override Set_Transform(m: Matrix3D): void { return untranslated('DazzleRenderObjClass::Set_Transform') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('DazzleRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('DazzleRenderObjClass::Get_Obj_Space_Bounding_Box') }
  override Scale(scale: number): void { return untranslated('DazzleRenderObjClass::Scale') }
  Set_Dazzle_Color(col: Vector3): void { return untranslated('DazzleRenderObjClass::Set_Dazzle_Color') }
  Set_Halo_Color(col: Vector3): void { return untranslated('DazzleRenderObjClass::Set_Halo_Color') }
  Set_Lensflare_Intensity(intensity: number): void { return untranslated('DazzleRenderObjClass::Set_Lensflare_Intensity') }
  Get_Dazzle_Type(): number { return untranslated('DazzleRenderObjClass::Get_Dazzle_Type') }
  Set_Layer(layer: DazzleLayerClass | null): void { return untranslated('DazzleRenderObjClass::Set_Layer') }
  override Get_Factory(): unknown { return untranslated('DazzleRenderObjClass::Get_Factory') }
  static Set_Current_Dazzle_Layer(layer: DazzleLayerClass | null): void { return untranslated('DazzleRenderObjClass::Set_Current_Dazzle_Layer') }
  static Init_Type(i: DazzleInitClass): void { return untranslated('DazzleRenderObjClass::Init_Type') }
  static Init_Lensflare(i: LensflareInitClass): void { return untranslated('DazzleRenderObjClass::Init_Lensflare') }
  static Init_From_INI(ini: unknown): void { return untranslated('DazzleRenderObjClass::Init_From_INI') }
  static Get_Type_ID(name: string | null): number { return untranslated('DazzleRenderObjClass::Get_Type_ID') }
  static Get_Type_Name(id: number): string | null { return untranslated('DazzleRenderObjClass::Get_Type_Name') }
  static Get_Type_Class(id: number): DazzleTypeClass | null { return untranslated('DazzleRenderObjClass::Get_Type_Class') }
  static Get_Lensflare_ID(name: string | null): number { return untranslated('DazzleRenderObjClass::Get_Lensflare_ID') }
  static Get_Lensflare_Class(id: number): LensflareTypeClass | null { return untranslated('DazzleRenderObjClass::Get_Lensflare_Class') }
  static Deinit(): void { return untranslated('DazzleRenderObjClass::Deinit') }
  static Install_Dazzle_Visibility_Handler(visibility_handler: DazzleVisibilityClass | null): void { return untranslated('DazzleRenderObjClass::Install_Dazzle_Visibility_Handler') }
  static Enable_Dazzle_Rendering(onoff: boolean): void { return untranslated('DazzleRenderObjClass::Enable_Dazzle_Rendering') }
  static Is_Dazzle_Rendering_Enabled(): boolean { return untranslated('DazzleRenderObjClass::Is_Dazzle_Rendering_Enabled') }
  override Clone(): RenderObjClass { return untranslated('DazzleRenderObjClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('DazzleRenderObjClass::Render') }
}

export class DazzleVisibilityClass {
  Compute_Dazzle_Visibility(rinfo: RenderInfoClass, dazzle: DazzleRenderObjClass | null, point: Vector3): number { return untranslated('DazzleVisibilityClass::Compute_Dazzle_Visibility') }
}

export class DazzlePrototypeClass extends PrototypeClass {
  Get_Name(): string { return untranslated('DazzlePrototypeClass::Get_Name') }
  Name: unknown = null
  DazzleType: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PrototypeClass>));  }
  glueEnforcer(): number { return untranslated('DazzlePrototypeClass::glueEnforcer') }
  override Get_Class_ID(): number { return untranslated('DazzlePrototypeClass::Get_Class_ID') }
  override Create(): RenderObjClass | null { return untranslated('DazzlePrototypeClass::Create') }
  override DeleteSelf(): void { return untranslated('DazzlePrototypeClass::DeleteSelf') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('DazzlePrototypeClass::Load_W3D') }
}

export class DazzleLoaderClass extends PrototypeLoaderClass {
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null { return untranslated('DazzleLoaderClass::Load_W3D') }
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PrototypeLoaderClass>));  }
  override destroy(): void { return untranslated('DazzleLoaderClass::~DazzleLoaderClass') }
  override Chunk_Type(): number { return untranslated('DazzleLoaderClass::Chunk_Type') }
}
