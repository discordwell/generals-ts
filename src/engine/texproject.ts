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

// Translated to TypeScript and changed: texproject.cpp and texproject.h.
//
// Left out, since the game projects shadows only, from a lamp, and does not cull them: additive projectors, gradients, parallel light and the lists of projectors.

import { AABoxClass } from './aabox.ts'
import {
  type CameraClass, CameraClass_ProjectionType, DX8Wrapper, MaterialPassClass, ProjectorClass, type RenderObjClass, type SpecialRenderInfoClass, VertexMaterialClass, WW3D, WW3DAssetManager,
  type ZTextureClass,
} from './all.ts'
import { Matrix3D } from './matrix3d.ts'
import { Matrix4x4 } from './matrix4.ts'
import {
  SHADE_CNST, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType, ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DstBlendFuncType,
  ShaderClass_FogFuncType, ShaderClass_PriGradientType, ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType,
} from './shader.ts'
import type { TextureClass } from './texture.ts'
import { TextureFilterClass_TEXTURE_ADDRESS_CLAMP } from './texturefilter.ts'
import { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'
import { WWMath } from './wwmath.ts'

const fround = Math.fround

/** change in intensity per second */
const INTENSITY_RATE_OF_CHANGE = 1

const mult_shader = new ShaderClass(SHADE_CNST(
  ShaderClass_DepthCompareType.PASS_LEQUAL, ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_ZERO,
  ShaderClass_DstBlendFuncType.DSTBLEND_SRC_COLOR, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_ADD, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE,
  ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_DISABLE, ShaderClass_CullModeType.CULL_MODE_ENABLE, 0, 0,
))

// Used again at each call
const box = new AABoxClass()
const wrld_center = new Vector3()
const texture_tm = new Matrix3D()
const texture_tm_inv = new Matrix3D()
const obj_to_texture = new Matrix3D()
const view_to_texture = new Matrix4x4()
const vmin = new Vector2()
const vmax = new Vector2()

export class TexProjectClass extends ProjectorClass {
  private References = 1
  /** desired texture size. 0: that of the texture */
  private Texture_Size = 0

  // Intensity Controls
  /** last input desired intensity. */
  private DesiredIntensity = 1
  /** basic shadow intensity. value between 0 and 1 */
  private Intensity = 1
  /** attenuation factor based on distance from camera. value between 0 and 1 */
  private Attenuation = 1

  /** Material pass to be added to any object that intersects the volume */
  private readonly MaterialPass = new MaterialPassClass()
  private RenderTarget: TextureClass | null = null
  private DepthStencilTarget: ZTextureClass | null = null

  // I have to remember all of these values so that I can properly initialize a CameraClass when we do render-to-texture.
  private HFov = 90
  private VFov = 90
  private ZFar = 1000

  constructor() {
    super()
    this.MaterialPass.Set_Cull_Volume(this.WorldBoundingVolume)
    // Plug our parent's mapper into our vertex material
    const vmtl = new VertexMaterialClass()
    vmtl.Set_Mapper(this.Mapper)
    this.MaterialPass.Set_Material(vmtl)
    vmtl.Release_Ref()
    // by default init our material pass to be multiplicative (shadow)
    this.Init_Multiplicative()
  }
  override destroy(): void {
    this.MaterialPass.Release_Ref()
    this.RenderTarget?.Release_Ref()
    this.DepthStencilTarget?.Release_Ref()
    this.RenderTarget = null
    this.DepthStencilTarget = null
    super.destroy()
  }
  // RefCountClass, a base of CullableClass
  Add_Ref(): void { this.References++ }
  Release_Ref(): void { if (--this.References === 0) this.destroy() }

  Set_Texture_Size(size: number): void { this.Texture_Size = size }
  Get_Texture_Size(): number { return this.Texture_Size }

  Set_Intensity(intensity: number, immediate = false): void {
    this.DesiredIntensity = intensity
    if (immediate) this.Intensity = intensity
  }
  Get_Intensity(): number { return this.DesiredIntensity }
  Is_Intensity_Zero(): boolean { return this.Intensity === 0 && this.DesiredIntensity === 0 }
  Set_Attenuation(attenuation: number): void { this.Attenuation = attenuation }
  Get_Attenuation(): number { return this.Attenuation }

  private Init_Multiplicative(): void {
    if (WW3DAssetManager.Get_Instance()!.Get_Activate_Fog_On_Load()) mult_shader.Enable_Fog('TexProjectClass')
    this.MaterialPass.Set_Shader(mult_shader)
    const vmtl = this.MaterialPass.Peek_Material()!
    vmtl.Set_Ambient_float_float_float(0, 0, 0)
    vmtl.Set_Diffuse_float_float_float(0, 0, 0)
    vmtl.Set_Specular_float_float_float(0, 0, 0)
    vmtl.Set_Emissive_float_float_float(0, 0, 0)
    vmtl.Set_Opacity(1)
    vmtl.Set_Lighting(true) // I need the emissive value to scale the intensity of the shadow
  }

  Set_Texture(texture: TextureClass | null): void {
    if (texture === null) return
    texture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    texture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    this.MaterialPass.Set_Texture(texture)
  }
  Get_Texture(): TextureClass | null { return this.MaterialPass.Get_Texture() }
  Peek_Texture(): TextureClass | null { return this.MaterialPass.Peek_Texture() }
  Peek_Material_Pass(): MaterialPassClass { return this.MaterialPass }

  override Set_Perspective_Projection(hfov: number, vfov: number, znear: number, zfar: number): void {
    this.HFov = hfov
    this.VFov = vfov
    this.ZFar = zfar
    super.Set_Perspective_Projection(hfov, vfov, znear, zfar)
  }

  /** Initialization of the projection for the shadow that model throws. False if the light is too near. */
  Compute_Perspective_Projection(model: RenderObjClass | null, lightpos: Vector3, user_znear: number = -1, user_zfar: number = -1): boolean {
    if (model === null) return false
    model.Get_Obj_Space_Bounding_Box(box)
    const length = box.Extent.Quick_Length()
    const tm = model.Get_Transform()

    // Compute the center of the box in world-space, and create a camera transform looking at the object. Set this as our transform later in this routine.
    Matrix3D.Transform_Vector(tm, box.Center, wrld_center)
    texture_tm.Look_At(lightpos, wrld_center, 0)
    texture_tm.Get_Orthogonal_Inverse(texture_tm_inv)

    // Calculate the axis-aligned bounding box of the model in the camera's coordinate system.
    Matrix3D.Multiply(texture_tm_inv, tm, obj_to_texture)
    box.Transform(obj_to_texture)

    // If the box is behind the viewpoint or the viewpoint is inside the box our FOV will be > 180 degrees. Have to give up
    const { Center, Extent } = box
    if (Center.Z > 0 || Extent.Z > WWMath.Fabs(Center.Z)) return false

    // Compute the frustum parameters. Remember that our z coordinates are negative but the projection code needs positive z distances.
    let znear = -Center.Z
    let zfar = fround(-fround(Center.Z - length) * 2)
    if (user_znear !== -1) znear = fround(Center.Z + user_znear)
    if (user_zfar !== -1) zfar = fround(Center.Z + user_zfar)
    const depth = fround(Center.Z + Extent.Z)
    const hfov = fround(2 * WWMath.Atan(WWMath.Fabs(fround(Extent.X / depth))))
    const vfov = fround(2 * WWMath.Atan(WWMath.Fabs(fround(Extent.Y / depth))))

    // Plug in the results.
    this.Set_Perspective_Projection(hfov, vfov, znear, zfar)
    this.Set_Transform(texture_tm)
    return true
  }

  Set_Render_Target(render_target: TextureClass | null, zbuffer: ZTextureClass | null = null): void {
    render_target?.Add_Ref()
    this.RenderTarget?.Release_Ref()
    this.RenderTarget = render_target
    this.Set_Texture(render_target)
    zbuffer?.Add_Ref()
    this.DepthStencilTarget?.Release_Ref()
    this.DepthStencilTarget = zbuffer
  }
  Peek_Render_Target(): TextureClass | null { return this.RenderTarget }

  /** Draws the shadow of model into the render target. */
  Compute_Texture(model: RenderObjClass | null, context: SpecialRenderInfoClass | null): boolean {
    if (model === null || context === null) return false
    if (this.RenderTarget !== null) {
      // set projector for render context KJM
      context.Texture_Projector = this
      DX8Wrapper.Set_Render_Target_With_Z(this.RenderTarget, this.DepthStencilTarget)
      this.Configure_Camera(context.Camera)
      WW3D.Begin_Render(true, this.DepthStencilTarget !== null, new Vector3(1, 1, 1))
      WW3D.Render_RenderObjClass_RenderInfoClass(model, context)
      WW3D.End_Render(false)
      DX8Wrapper.Set_Render_Target(null)
    }
    return true
  }
  private Configure_Camera(camera: CameraClass): void {
    camera.Set_Transform(this.Transform)
    camera.Set_Clip_Planes(fround(0.01), this.ZFar)
    camera.Set_Projection_Type(CameraClass_ProjectionType.PERSPECTIVE)
    camera.Set_View_Plane_float_float(this.HFov, this.VFov)
    // Set one-pixel borders to the texture to avoid "flooding" shadows...
    const size = this.Get_Texture_Size()
    const inv_size = fround(1 / size)
    vmin.Set(inv_size, inv_size)
    vmax.Set(fround((size - 1) * inv_size), fround((size - 1) * inv_size))
    camera.Set_Viewport(vmin, vmax)
  }

  /** Prep for rendering, called by the scene prior to usage. */
  Pre_Render_Update(camera: Matrix3D): void {
    // Mview-texture = PShadow * Mwrld-texture * Mcamera-vrld
    this.Transform.Get_Orthogonal_Inverse(texture_tm_inv)
    Matrix3D.Multiply(texture_tm_inv, camera, obj_to_texture)
    Matrix4x4.Multiply_Matrix4x4_Matrix3D_Matrix4x4(this.Projection, obj_to_texture, view_to_texture)

    // update the current intensity by iterating it towards the desired intensity
    const frame_time = fround(WW3D.Get_Frame_Time() / 1000)
    const intensity_delta = fround(this.DesiredIntensity - this.Intensity)
    const max_intensity_delta = fround(INTENSITY_RATE_OF_CHANGE * frame_time)
    if (intensity_delta > max_intensity_delta) this.Intensity = fround(this.Intensity + max_intensity_delta)
    else if (intensity_delta < -max_intensity_delta) this.Intensity = fround(this.Intensity - max_intensity_delta)
    else this.Intensity = this.DesiredIntensity

    // install the current intensity
    const emissive = fround(1 - fround(this.Intensity * this.Attenuation))
    this.MaterialPass.Peek_Material()!.Set_Emissive_float_float_float(emissive, emissive, emissive)

    // update the mapper
    if (this.Get_Texture_Size() === 0) this.Set_Texture_Size(this.MaterialPass.Peek_Texture()!.Get_Width())
    this.Mapper.Set_Texture_Transform_Matrix4x4_float(view_to_texture, this.Get_Texture_Size())
  }
}
