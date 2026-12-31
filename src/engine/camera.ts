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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Camera.h. Take this line away when the file is translated.

import { AABoxClass, type FrustumClass, Matrix3D, Matrix4x4, OBBoxClass, PlaneClass, type Ref, RenderInfoClass, RenderObjClass, SphereClass, Vector2, Vector3, blank, untranslated } from './all.ts'

export class ViewportClass {
  Min: Vector2 = blank(() => new Vector2())
  Max: Vector2 = blank(() => new Vector2())
  /** The C++ has others: (const Vector2 &, const Vector2 &) and (const ViewportClass &) */
  constructor() {  }
  Width(): number { return untranslated('ViewportClass::Width') }
  Height(): number { return untranslated('ViewportClass::Height') }
}

export const CameraClass_ProjectionType = { PERSPECTIVE: 0, ORTHO: 1 } as const
export type CameraClass_ProjectionType = (typeof CameraClass_ProjectionType)[keyof typeof CameraClass_ProjectionType]

export class CameraClass extends RenderObjClass {
  Projection: unknown = null
  Viewport: ViewportClass = blank(() => new ViewportClass())
  ViewPlane: ViewportClass = blank(() => new ViewportClass())
  AspectRatio: number = 0
  ZNear: number = 0
  ZFar: number = 0
  ZBufferMin: number = 0
  ZBufferMax: number = 0
  FrustumValid: boolean = false
  Frustum: FrustumClass = null as unknown as FrustumClass
  ViewSpaceFrustum: FrustumClass = null as unknown as FrustumClass
  NearClipBBox: OBBoxClass = blank(() => new OBBoxClass())
  ProjectionTransform: Matrix4x4 = blank(() => new Matrix4x4())
  CameraInvTransform: Matrix3D = blank(() => new Matrix3D())
  /** The C++ has others: (const CameraClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_CameraClass(arg0: CameraClass): CameraClass { return untranslated('CameraClass::operator=(const CameraClass &)') }
  override destroy(): void { return untranslated('CameraClass::~CameraClass') }
  override Class_ID(): number { return untranslated('CameraClass::Class_ID') }
  override Set_Transform(m: Matrix3D): void { return untranslated('CameraClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('CameraClass::Set_Position') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('CameraClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('CameraClass::Get_Obj_Space_Bounding_Box') }
  Get_Depth(): number { return untranslated('CameraClass::Get_Depth') }
  Set_Projection_Type(ptype: CameraClass_ProjectionType): void { return untranslated('CameraClass::Set_Projection_Type') }
  Get_Projection_Type(): CameraClass_ProjectionType { return untranslated('CameraClass::Get_Projection_Type') }
  Set_Clip_Planes(znear: number, zfar: number): void { return untranslated('CameraClass::Set_Clip_Planes') }
  Get_Clip_Planes(znear: Ref<number>, zfar: Ref<number>): void { return untranslated('CameraClass::Get_Clip_Planes') }
  Set_Zbuffer_Range(znear: number, zfar: number): void { return untranslated('CameraClass::Set_Zbuffer_Range') }
  Get_Zbuffer_Range(znear: Ref<number>, zfar: Ref<number>): void { return untranslated('CameraClass::Get_Zbuffer_Range') }
  Set_View_Plane(min: Vector2, max: Vector2): void { return untranslated('CameraClass::Set_View_Plane') }
  Set_View_Plane_float_float(hfov: number, vfov?: number): void { return untranslated('CameraClass::Set_View_Plane(float, float)') }
  Set_Aspect_Ratio(width_to_height: number): void { return untranslated('CameraClass::Set_Aspect_Ratio') }
  Get_View_Plane(set_min: Vector2, set_max: Vector2): void { return untranslated('CameraClass::Get_View_Plane') }
  Get_Horizontal_FOV(): number { return untranslated('CameraClass::Get_Horizontal_FOV') }
  Get_Vertical_FOV(): number { return untranslated('CameraClass::Get_Vertical_FOV') }
  Get_Aspect_Ratio(): number { return untranslated('CameraClass::Get_Aspect_Ratio') }
  Get_Projection_Matrix(set_tm: Matrix4x4 | null): void { return untranslated('CameraClass::Get_Projection_Matrix') }
  Get_D3D_Projection_Matrix(set_tm: Matrix4x4 | null): void { return untranslated('CameraClass::Get_D3D_Projection_Matrix') }
  Get_View_Matrix(set_tm: Matrix3D | null): void { return untranslated('CameraClass::Get_View_Matrix') }
  Get_Projection_Matrix_void(): Matrix4x4 { return untranslated('CameraClass::Get_Projection_Matrix()') }
  Get_View_Matrix_void(): Matrix3D { return untranslated('CameraClass::Get_View_Matrix()') }
  Project(dest: Vector3, ws_point: Vector3): unknown { return untranslated('CameraClass::Project') }
  Project_Camera_Space_Point(dest: Vector3, cam_point: Vector3): unknown { return untranslated('CameraClass::Project_Camera_Space_Point') }
  Un_Project(dest: Vector3, view_point: Vector2): void { return untranslated('CameraClass::Un_Project') }
  Transform_To_View_Space(dest: Vector3, ws_point: Vector3): void { return untranslated('CameraClass::Transform_To_View_Space') }
  Rotate_To_View_Space(dest: Vector3, ws_vector: Vector3): void { return untranslated('CameraClass::Rotate_To_View_Space') }
  Set_Viewport(min: Vector2, max: Vector2): void { return untranslated('CameraClass::Set_Viewport') }
  Get_Viewport(set_min: Vector2, set_max: Vector2): void { return untranslated('CameraClass::Get_Viewport') }
  Get_Viewport_void(): ViewportClass { return untranslated('CameraClass::Get_Viewport()') }
  Set_Depth_Range(zstart?: number, zend?: number): void { return untranslated('CameraClass::Set_Depth_Range') }
  Get_Depth_Range(set_zstart: Ref<number> | null, set_zend: Ref<number> | null): void { return untranslated('CameraClass::Get_Depth_Range') }
  Cull_Sphere(sphere: SphereClass): boolean { return untranslated('CameraClass::Cull_Sphere') }
  Cull_Sphere_On_Frustum_Sides(sphere: SphereClass): boolean { return untranslated('CameraClass::Cull_Sphere_On_Frustum_Sides') }
  Cull_Box(box: AABoxClass): boolean { return untranslated('CameraClass::Cull_Box') }
  Get_Frustum(): FrustumClass { return untranslated('CameraClass::Get_Frustum') }
  Get_Frustum_Planes(): PlaneClass | null { return untranslated('CameraClass::Get_Frustum_Planes') }
  Get_Frustum_Corners(): Vector3 | null { return untranslated('CameraClass::Get_Frustum_Corners') }
  Get_View_Space_Frustum(): FrustumClass { return untranslated('CameraClass::Get_View_Space_Frustum') }
  Get_View_Space_Frustum_Planes(): PlaneClass | null { return untranslated('CameraClass::Get_View_Space_Frustum_Planes') }
  Get_View_Space_Frustum_Corners(): Vector3 | null { return untranslated('CameraClass::Get_View_Space_Frustum_Corners') }
  Get_Near_Clip_Bounding_Box(): OBBoxClass { return untranslated('CameraClass::Get_Near_Clip_Bounding_Box') }
  Device_To_View_Space(device_coord: Vector2, view_coord: Vector3 | null): void { return untranslated('CameraClass::Device_To_View_Space') }
  Device_To_World_Space(device_coord: Vector2, world_coord: Vector3 | null): void { return untranslated('CameraClass::Device_To_World_Space') }
  Compute_Projected_Sphere_Radius(dist: number, radius: number): number { return untranslated('CameraClass::Compute_Projected_Sphere_Radius') }
  Apply(): void { return untranslated('CameraClass::Apply') }
  static Convert_Old(pos: Vector3): void { return untranslated('CameraClass::Convert_Old') }
  Update_Frustum(): void { return untranslated('CameraClass::Update_Frustum') }
  override Clone(): RenderObjClass { return untranslated('CameraClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('CameraClass::Render') }
}
