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

// Translated to TypeScript and changed: camera.h and camera.cpp.

import {
  AABoxClass, CollisionMath, CollisionMath_OverlapType, D3DTS_VIEW, D3DVIEWPORT8, DEG_TO_RADF, DX8Wrapper, FrustumClass, Matrix3D, Matrix4x4, OBBoxClass, type PlaneClass, type Ref,
  RenderInfoClass, RenderObjClass, RenderObjClass_CLASSID_CAMERA, SphereClass, Vector2, Vector3, Vector4, WW3D, WWMATH_EPSILON, WWMath, ref,
} from './all.ts'

const fround = Math.fround

/** A normalized rectangle of the screen: (0,0) is the upper left and (1,1) the lower right. */
export class ViewportClass {
  readonly Min: Vector2
  readonly Max: Vector2

  constructor(min = new Vector2(0, 0), max = new Vector2(1, 1)) {
    this.Min = min.clone()
    this.Max = max.clone()
  }
  set(that: ViewportClass): this {
    this.Min.set(that.Min)
    this.Max.set(that.Max)
    return this
  }
  Width(): number { return fround(this.Max.X - this.Min.X) }
  Height(): number { return fround(this.Max.Y - this.Min.Y) }
}

export const CameraClass_ProjectionType = { PERSPECTIVE: 0, ORTHO: 1 } as const
export type CameraClass_ProjectionType = (typeof CameraClass_ProjectionType)[keyof typeof CameraClass_ProjectionType]
export const CameraClass_ProjectionResType = { INSIDE_FRUSTUM: 0, OUTSIDE_FRUSTUM: 1, OUTSIDE_NEAR_CLIP: 2, OUTSIDE_FAR_CLIP: 3 } as const
export type CameraClass_ProjectionResType = (typeof CameraClass_ProjectionResType)[keyof typeof CameraClass_ProjectionResType]

const identity = new Matrix3D(true)
const vpmin = new Vector2()
const vpmax = new Vector2()
const point = new Vector3()
const view = new Vector3()
const view_point4 = new Vector4()
const res_width = ref(0)
const res_height = ref(0)
const res_bits = ref(0)
const windowed = ref(false)
const vp = new D3DVIEWPORT8()
const d3dprojection = new Matrix4x4()

/**
 * How points of the world become points of the screen: where the camera stands, its projection, and the part of the screen. It looks along its negative z, x goes to the right and y up.
 * It is no object of a scene and is given to WW3D::Render. The distances of the clip planes are positive.
 */
export class CameraClass extends RenderObjClass {
  protected Projection: CameraClass_ProjectionType = CameraClass_ProjectionType.PERSPECTIVE
  /** pixel viewport to render into */
  protected readonly Viewport = new ViewportClass()
  /** corners of a slice through the frustum at z=-1.0 */
  protected readonly ViewPlane = new ViewportClass()
  /** width / height */
  protected AspectRatio = fround(4 / 3)
  protected ZNear = 1
  protected ZFar = 1000
  /** smallest and largest value we'll write into the z-buffer */
  protected ZBufferMin = 0
  protected ZBufferMax = 1
  protected FrustumValid = false
  /** in the world */
  protected readonly Frustum = new FrustumClass()
  protected readonly ViewSpaceFrustum = new FrustumClass()
  /** bounds the near clip plane */
  protected readonly NearClipBBox = new OBBoxClass()
  protected readonly ProjectionTransform = new Matrix4x4()
  protected readonly CameraInvTransform = new Matrix3D()

  constructor(src: CameraClass | null = null) {
    super(src)
    if (src) this.copy(src)
    else {
      super.Set_Transform(identity)
      this.Set_View_Plane_float_float(DEG_TO_RADF(50))
    }
  }
  /** Without the transform, as RenderObjClass. The C++ forgets AspectRatio, ZBufferMin and ZBufferMax. */
  set_CameraClass(that: CameraClass): this {
    if (this !== that) {
      const { AspectRatio, ZBufferMin, ZBufferMax } = this
      super.set(that)
      this.copy(that)
      this.AspectRatio = AspectRatio
      this.ZBufferMin = ZBufferMin
      this.ZBufferMax = ZBufferMax
    }
    return this
  }
  /** What follows from these is made anew when somebody asks. */
  private copy(src: CameraClass): void {
    this.Projection = src.Projection
    this.Viewport.set(src.Viewport)
    this.ViewPlane.set(src.ViewPlane)
    this.AspectRatio = src.AspectRatio
    this.ZNear = src.ZNear
    this.ZFar = src.ZFar
    this.ZBufferMin = src.ZBufferMin
    this.ZBufferMax = src.ZBufferMax
    this.FrustumValid = false
  }
  override Clone(): CameraClass { return new CameraClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_CAMERA }

  /** cameras don't "render" */
  override Render(_rinfo: RenderInfoClass): void {}

  override Set_Transform(m: Matrix3D): void {
    super.Set_Transform(m)
    this.FrustumValid = false
  }
  override Set_Position(v: Vector3): void {
    super.Set_Position(v)
    this.FrustumValid = false
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    sphere.Center.Set(0, 0, 0)
    sphere.Radius = this.ZFar
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    box.Center.Set(0, 0, 0)
    box.Extent.Set(this.ZFar, this.ZFar, this.ZFar)
  }

  /** Depth of the scene. */
  Get_Depth(): number { return this.ZFar }
  Set_Projection_Type(ptype: CameraClass_ProjectionType): void {
    this.FrustumValid = false
    this.Projection = ptype
  }
  Get_Projection_Type(): CameraClass_ProjectionType { return this.Projection }
  Set_Clip_Planes(znear: number, zfar: number): void {
    this.FrustumValid = false
    this.ZNear = znear
    this.ZFar = zfar
  }
  Get_Clip_Planes(znear: Ref<number>, zfar: Ref<number>): void {
    znear.value = this.ZNear
    zfar.value = this.ZFar
  }
  /** Added to allow subdividing the z-buffer. */
  Set_Zbuffer_Range(znear: number, zfar: number): void {
    this.ZBufferMin = znear
    this.ZBufferMax = zfar
  }
  Get_Zbuffer_Range(znear: Ref<number>, zfar: Ref<number>): void {
    znear.value = this.ZBufferMin
    zfar.value = this.ZBufferMax
  }

  /** The view plane is always at a distance of 1.0 from the eye. */
  Set_View_Plane(min: Vector2, max: Vector2): void {
    this.ViewPlane.Min.set(min)
    this.ViewPlane.Max.set(max)
    this.AspectRatio = fround(fround(max.X - min.X) / fround(max.Y - min.Y))
    this.FrustumValid = false
  }
  Set_View_Plane_float_float(hfov: number, vfov = -1): void {
    const width_half = fround(WWMath.Tan_double(hfov / 2))
    let height_half: number
    if (vfov === -1) height_half = fround(fround(1 / this.AspectRatio) * width_half)
    else {
      height_half = fround(WWMath.Tan_double(vfov / 2))
      this.AspectRatio = fround(width_half / height_half)
    }
    this.ViewPlane.Min.Set(-width_half, -height_half)
    this.ViewPlane.Max.Set(width_half, height_half)
    this.FrustumValid = false
  }
  Set_Aspect_Ratio(width_to_height: number): void {
    this.AspectRatio = width_to_height
    this.ViewPlane.Min.Y = fround(this.ViewPlane.Min.X / this.AspectRatio)
    this.ViewPlane.Max.Y = fround(this.ViewPlane.Max.X / this.AspectRatio)
    this.FrustumValid = false
  }
  Get_View_Plane(set_min: Vector2, set_max: Vector2): void {
    set_min.set(this.ViewPlane.Min)
    set_max.set(this.ViewPlane.Max)
  }
  Get_Horizontal_FOV(): number { return fround(2 * WWMath.Atan2_double(this.ViewPlane.Width(), 2)) }
  Get_Vertical_FOV(): number { return fround(2 * WWMath.Atan2_double(this.ViewPlane.Height(), 2)) }
  Get_Aspect_Ratio(): number { return this.AspectRatio }

  /** Depths from -1 to 1, as in OpenGL. */
  Get_Projection_Matrix(set_tm: Matrix4x4): void {
    this.Update_Frustum()
    set_tm.set(this.ProjectionTransform)
  }
  /** Depths from 0 to 1. */
  Get_D3D_Projection_Matrix(set_tm: Matrix4x4): void {
    this.Update_Frustum()
    set_tm.set(this.ProjectionTransform)
    const oozdiff = fround(1 / fround(this.ZFar - this.ZNear))
    if (this.Projection === CameraClass_ProjectionType.PERSPECTIVE) {
      set_tm.setAt(2, 2, -this.ZFar * oozdiff)
      set_tm.setAt(2, 3, -fround(this.ZFar * this.ZNear) * oozdiff)
    } else {
      set_tm.setAt(2, 2, -oozdiff)
      set_tm.setAt(2, 3, -this.ZNear * oozdiff)
    }
  }
  Get_View_Matrix(set_tm: Matrix3D): void {
    this.Update_Frustum()
    set_tm.set(this.CameraInvTransform)
  }
  /** The matrix is the camera's own. */
  Get_Projection_Matrix_void(): Matrix4x4 {
    this.Update_Frustum()
    return this.ProjectionTransform
  }
  /** The matrix is the camera's own. */
  Get_View_Matrix_void(): Matrix3D {
    this.Update_Frustum()
    return this.CameraInvTransform
  }

  /** x, y and z of the result go from -1 to 1. A point before the near clip plane gives 0,0,0. */
  Project(dest: Vector3, ws_point: Vector3): CameraClass_ProjectionResType {
    this.Update_Frustum()
    Matrix3D.Transform_Vector(this.CameraInvTransform, ws_point, view)
    return this.project(dest, view, -this.ZNear)
  }
  Project_Camera_Space_Point(dest: Vector3, cam_point: Vector3): CameraClass_ProjectionResType {
    this.Update_Frustum()
    return this.project(dest, cam_point, fround(-this.ZNear + WWMATH_EPSILON))
  }
  private project(dest: Vector3, cam_point: Vector3, near: number): CameraClass_ProjectionResType {
    if (cam_point.Z > near) {
      dest.Set(0, 0, 0)
      return CameraClass_ProjectionResType.OUTSIDE_NEAR_CLIP
    }
    view_point4.Set(cam_point.X, cam_point.Y, cam_point.Z, 1)
    Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(this.ProjectionTransform, view_point4, view_point4)
    const oow = fround(1 / view_point4.W)
    dest.Set(fround(view_point4.X * oow), fround(view_point4.Y * oow), fround(view_point4.Z * oow))
    if (dest.Z > 1) return CameraClass_ProjectionResType.OUTSIDE_FAR_CLIP
    if (dest.X < -1 || dest.X > 1 || dest.Y < -1 || dest.Y > 1) return CameraClass_ProjectionResType.OUTSIDE_FRUSTUM
    return CameraClass_ProjectionResType.INSIDE_FRUSTUM
  }
  /** From the view plane, -1 to 1, into the world. */
  Un_Project(dest: Vector3, view_point: Vector2): void {
    const { Min } = this.ViewPlane
    point.X = fround(Min.X + fround(fround(this.ViewPlane.Width() * fround(view_point.X + 1)) * 0.5))
    point.Y = fround(Min.Y + fround(fround(this.ViewPlane.Height() * fround(view_point.Y + 1)) * 0.5))
    point.Z = -1
    Matrix3D.Transform_Vector(this.Transform, point, dest)
  }
  Transform_To_View_Space(dest: Vector3, ws_point: Vector3): void {
    this.Update_Frustum()
    Matrix3D.Transform_Vector(this.CameraInvTransform, ws_point, dest)
  }
  Rotate_To_View_Space(dest: Vector3, ws_vector: Vector3): void {
    this.Update_Frustum()
    Matrix3D.Rotate_Vector(this.CameraInvTransform, ws_vector, dest)
  }

  Set_Viewport(min: Vector2, max: Vector2): void {
    this.Viewport.Min.set(min)
    this.Viewport.Max.set(max)
    this.FrustumValid = false
  }
  Get_Viewport(set_min: Vector2, set_max: Vector2): void {
    set_min.set(this.Viewport.Min)
    set_max.set(this.Viewport.Max)
  }
  Get_Viewport_void(): ViewportClass { return this.Viewport }
  Set_Depth_Range(zstart = 0, zend = 1): void {
    this.ZBufferMin = zstart
    this.ZBufferMax = zend
  }
  Get_Depth_Range(set_zstart: Ref<number> | null, set_zend: Ref<number> | null): void {
    if (set_zstart) set_zstart.value = this.ZBufferMin
    if (set_zend) set_zend.value = this.ZBufferMax
  }

  /** True if the sphere is outside of what the camera sees. */
  Cull_Sphere(sphere: SphereClass): boolean {
    return CollisionMath.Overlap_Test_FrustumClass_SphereClass(this.Get_Frustum(), sphere) === CollisionMath_OverlapType.OUTSIDE
  }
  Cull_Sphere_On_Frustum_Sides(sphere: SphereClass): boolean {
    const { Planes } = this.Get_Frustum()
    let is_visible = true
    for (let i = 1; i < 5; i++) {
      is_visible = is_visible && (CollisionMath.Overlap_Test_PlaneClass_SphereClass(Planes[i]!, sphere) & (CollisionMath_OverlapType.INSIDE | CollisionMath_OverlapType.BOTH)) !== 0
    }
    return !is_visible
  }
  Cull_Box(box: AABoxClass): boolean {
    return CollisionMath.Overlap_Test_FrustumClass_AABoxClass(this.Get_Frustum(), box) === CollisionMath_OverlapType.OUTSIDE
  }

  Get_Frustum(): FrustumClass {
    this.Update_Frustum()
    return this.Frustum
  }
  /** Six. */
  Get_Frustum_Planes(): readonly PlaneClass[] { return this.Get_Frustum().Planes }
  /** Upper left, upper right, lower left and lower right of the near plane, then those of the far one. */
  Get_Frustum_Corners(): readonly Vector3[] { return this.Get_Frustum().Corners }
  Get_View_Space_Frustum(): FrustumClass {
    this.Update_Frustum()
    return this.ViewSpaceFrustum
  }
  Get_View_Space_Frustum_Planes(): readonly PlaneClass[] { return this.Get_View_Space_Frustum().Planes }
  Get_View_Space_Frustum_Corners(): readonly Vector3[] { return this.Get_View_Space_Frustum().Corners }
  Get_Near_Clip_Bounding_Box(): OBBoxClass {
    this.Update_Frustum()
    return this.NearClipBBox
  }

  /** From pixels to the view plane at z=-1. */
  Device_To_View_Space(device_coord: Vector2, view_coord: Vector3): void {
    WW3D.Get_Render_Target_Resolution(res_width, res_height, res_bits, windowed)

    // convert the device coordinates into normalized device coordinates:
    const x = fround(device_coord.X / res_width.value)
    const y = fround(device_coord.Y / res_height.value)

    // mapping from the viewport coordinates to view space coordinates
    const { Viewport, ViewPlane } = this
    view_coord.X = fround(ViewPlane.Min.X + fround(fround(fround(x - Viewport.Min.X) * ViewPlane.Width()) / Viewport.Width()))
    view_coord.Y = fround(ViewPlane.Max.Y - fround(fround(fround(y - Viewport.Min.Y) * ViewPlane.Height()) / Viewport.Height()))
    view_coord.Z = -1
  }
  Device_To_World_Space(device_coord: Vector2, world_coord: Vector3): void {
    this.Device_To_View_Space(device_coord, point)
    Matrix3D.Transform_Vector(this.Transform, point, world_coord)
  }
  Compute_Projected_Sphere_Radius(dist: number, radius: number): number {
    view_point4.Set(radius, 0, dist, 1)
    Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(this.ProjectionTransform, view_point4, view_point4)
    return fround(view_point4.X / view_point4.W)
  }

  /** apply this camera's settings into d3d. */
  Apply(): void {
    this.Update_Frustum()
    WW3D.Get_Render_Target_Resolution(res_width, res_height, res_bits, windowed)
    const width = res_width.value
    const height = res_height.value

    const { Viewport } = this
    vp.X = fround(Viewport.Min.X * width) >>> 0
    vp.Y = fround(Viewport.Min.Y * height) >>> 0
    vp.Width = fround(Viewport.Width() * width) >>> 0
    vp.Height = fround(Viewport.Height() * height) >>> 0
    vp.MinZ = this.ZBufferMin
    vp.MaxZ = this.ZBufferMax
    DX8Wrapper.Set_Viewport(vp)

    this.Get_D3D_Projection_Matrix(d3dprojection)
    DX8Wrapper.Set_Projection_Transform_With_Z_Bias(d3dprojection, this.ZNear, this.ZFar)
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_VIEW, this.CameraInvTransform)
  }

  /** utility class to convert to old space of 0..1 */
  static Convert_Old(pos: Vector3): void {
    pos.X = fround(fround(pos.X + 1) / 2)
    pos.Y = fround(fround(pos.Y + 1) / 2)
  }

  protected Update_Frustum(): void {
    if (this.FrustumValid) return
    this.FrustumValid = true

    const cam_mat = this.Get_Transform()
    this.Get_View_Plane(vpmin, vpmax) // Normalized view plane at a depth of 1.0
    const { ZNear, ZFar, NearClipBBox } = this

    // Forward is negative Z in our viewspace coordinate system.
    this.Frustum.Init(cam_mat, vpmin, vpmax, -ZNear, -ZFar)
    this.ViewSpaceFrustum.Init(identity, vpmin, vpmax, -ZNear, -ZFar)

    // Update the OBB around the near clip rectangle
    NearClipBBox.Center.Set(0, 0, -ZNear)
    cam_mat.mulVector3(NearClipBBox.Center)
    NearClipBBox.Extent.X = fround(fround(fround(vpmax.X - vpmin.X) * ZNear) * 0.5)
    NearClipBBox.Extent.Y = fround(fround(fround(vpmax.Y - vpmin.Y) * ZNear) * 0.5)
    NearClipBBox.Extent.Z = fround(0.01)
    NearClipBBox.Basis.Set_Matrix3D(cam_mat)

    this.Transform.Get_Inverse(this.CameraInvTransform)

    if (this.Projection === CameraClass_ProjectionType.PERSPECTIVE) {
      this.ProjectionTransform.Init_Perspective_float_float_float_float_float_float(
        fround(vpmin.X * ZNear), fround(vpmax.X * ZNear), fround(vpmin.Y * ZNear), fround(vpmax.Y * ZNear), ZNear, ZFar)
    } else this.ProjectionTransform.Init_Ortho(vpmin.X, vpmax.X, vpmin.Y, vpmax.Y, ZNear, ZFar)
  }
}
