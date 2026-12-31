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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/texproject.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, MaterialPassClass, Matrix3D, MatrixMapperClass, ProjectorClass, RenderObjClass, SpecialRenderInfoClass, TextureClass, Vector3, ZTextureClass, untranslated } from './all.ts'

export class TexProjectClass extends ProjectorClass {
  Flags: number = 0
  DesiredIntensity: number = 0
  Intensity: number = 0
  Attenuation: number = 0
  MaterialPass: MaterialPassClass | null = null
  Mapper1: MatrixMapperClass | null = null
  RenderTarget: TextureClass | null = null
  DepthStencilTarget: ZTextureClass | null = null
  HFov: number = 0
  VFov: number = 0
  XMin: number = 0
  XMax: number = 0
  YMin: number = 0
  YMax: number = 0
  ZNear: number = 0
  ZFar: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProjectorClass>));  }
  override destroy(): void { return untranslated('TexProjectClass::~TexProjectClass') }
  Set_Texture_Size(size: number): void { return untranslated('TexProjectClass::Set_Texture_Size') }
  Get_Texture_Size(): number { return untranslated('TexProjectClass::Get_Texture_Size') }
  Init_Multiplicative(): void { return untranslated('TexProjectClass::Init_Multiplicative') }
  Init_Additive(): void { return untranslated('TexProjectClass::Init_Additive') }
  Set_Intensity(intensity: number, immediate?: boolean): void { return untranslated('TexProjectClass::Set_Intensity') }
  Get_Intensity(): number { return untranslated('TexProjectClass::Get_Intensity') }
  Is_Intensity_Zero(): boolean { return untranslated('TexProjectClass::Is_Intensity_Zero') }
  Set_Attenuation(attenuation: number): void { return untranslated('TexProjectClass::Set_Attenuation') }
  Get_Attenuation(): number { return untranslated('TexProjectClass::Get_Attenuation') }
  Enable_Attenuation(onoff: boolean): void { return untranslated('TexProjectClass::Enable_Attenuation') }
  Is_Attenuation_Enabled(): boolean { return untranslated('TexProjectClass::Is_Attenuation_Enabled') }
  Peek_Material_Pass(): MaterialPassClass | null { return untranslated('TexProjectClass::Peek_Material_Pass') }
  Enable_Affect_Dynamic_Objects(onoff: boolean): void { return untranslated('TexProjectClass::Enable_Affect_Dynamic_Objects') }
  Is_Affect_Dynamic_Objects_Enabled(): boolean { return untranslated('TexProjectClass::Is_Affect_Dynamic_Objects_Enabled') }
  Enable_Affect_Static_Objects(onoff: boolean): void { return untranslated('TexProjectClass::Enable_Affect_Static_Objects') }
  Is_Affect_Static_Objects_Enabled(): boolean { return untranslated('TexProjectClass::Is_Affect_Static_Objects_Enabled') }
  Enable_Depth_Gradient(onoff: boolean): void { return untranslated('TexProjectClass::Enable_Depth_Gradient') }
  Is_Depth_Gradient_Enabled(onoff: boolean): boolean { return untranslated('TexProjectClass::Is_Depth_Gradient_Enabled') }
  override Set_Perspective_Projection(hfov: number, vfov: number, znear: number, zfar: number): void { return untranslated('TexProjectClass::Set_Perspective_Projection') }
  override Set_Ortho_Projection(xmin: number, xmax: number, ymin: number, ymax: number, znear: number, zfar: number): void { return untranslated('TexProjectClass::Set_Ortho_Projection') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('TexProjectClass::Set_Texture') }
  Get_Texture(): TextureClass | null { return untranslated('TexProjectClass::Get_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('TexProjectClass::Peek_Texture') }
  Set_DepthStencilBuffer(ztex: ZTextureClass | null): void { return untranslated('TexProjectClass::Set_DepthStencilBuffer') }
  Get_DepthStencilBuffer(): ZTextureClass | null { return untranslated('TexProjectClass::Get_DepthStencilBuffer') }
  Peek_DepthStencilBuffer(): ZTextureClass | null { return untranslated('TexProjectClass::Peek_DepthStencilBuffer') }
  Compute_Perspective_Projection(obj: RenderObjClass | null, lightpos: Vector3, znear?: number, zfar?: number): boolean { return untranslated('TexProjectClass::Compute_Perspective_Projection') }
  Compute_Perspective_Projection_AABoxClass_Matrix3D_Vector3_float_float(obj_box: AABoxClass, tm: Matrix3D, lightpos: Vector3, znear?: number, zfar?: number): boolean { return untranslated('TexProjectClass::Compute_Perspective_Projection(const AABoxClass &, const Matrix3D &, const Vector3 &, float, float)') }
  Compute_Ortho_Projection(obj: RenderObjClass | null, lightdir: Vector3, znear?: number, zfar?: number): boolean { return untranslated('TexProjectClass::Compute_Ortho_Projection') }
  Compute_Ortho_Projection_AABoxClass_Matrix3D_Vector3_float_float(obj_box: AABoxClass, tm: Matrix3D, lightdir: Vector3, znear?: number, zfar?: number): boolean { return untranslated('TexProjectClass::Compute_Ortho_Projection(const AABoxClass &, const Matrix3D &, const Vector3 &, float, float)') }
  Needs_Render_Target(): boolean { return untranslated('TexProjectClass::Needs_Render_Target') }
  Set_Render_Target(render_target: TextureClass | null, ztarget?: ZTextureClass | null): void { return untranslated('TexProjectClass::Set_Render_Target') }
  Peek_Render_Target(rtarget?: TextureClass | null, ztarget?: ZTextureClass | null): TextureClass | null { return untranslated('TexProjectClass::Peek_Render_Target') }
  Compute_Texture(model: RenderObjClass | null, context: SpecialRenderInfoClass | null): boolean { return untranslated('TexProjectClass::Compute_Texture') }
  Pre_Render_Update(camera: Matrix3D): void { return untranslated('TexProjectClass::Pre_Render_Update') }
  Get_Projection_Object_ID(): void | null { return untranslated('TexProjectClass::Get_Projection_Object_ID') }
  Set_Flag(flag: number, onoff: boolean): void { return untranslated('TexProjectClass::Set_Flag') }
  Get_Flag(flag: number): boolean { return untranslated('TexProjectClass::Get_Flag') }
  override Update_WS_Bounding_Volume(): void { return untranslated('TexProjectClass::Update_WS_Bounding_Volume') }
  Configure_Camera(camera: CameraClass): void { return untranslated('TexProjectClass::Configure_Camera') }
}
