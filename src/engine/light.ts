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

// Translated to TypeScript and changed: light.h and light.cpp. Left out: lights in files, which the game does not have.

import {
  AABoxClass, DEG_TO_RADF, type Ref, RenderInfoClass, RenderObjClass, RenderObjClass_CLASSID_LIGHT, SceneClass, SceneClass_RegType, SphereClass, Vector3, WWMath,
} from './all.ts'

const fround = Math.fround

export const LightClass_LightType = { POINT: 0, DIRECTIONAL: 1, SPOT: 2 } as const
export type LightClass_LightType = (typeof LightClass_LightType)[keyof typeof LightClass_LightType]
/** NEAR_ATTENUATION has no bit: as in the C++ it is never set. */
export const LightClass_FlagsType = { NEAR_ATTENUATION: 0, FAR_ATTENUATION: 1 } as const
export type LightClass_FlagsType = (typeof LightClass_FlagsType)[keyof typeof LightClass_FlagsType]

/** A light is not drawn. It registers itself with its scene. */
export class LightClass extends RenderObjClass {
  protected Type: LightClass_LightType
  protected Flags = 0
  protected CastShadows = false
  protected Intensity = 1
  protected readonly Ambient = new Vector3(1, 1, 1)
  protected readonly Diffuse = new Vector3(1, 1, 1)
  protected readonly Specular = new Vector3(1, 1, 1)
  protected NearAttenStart = 0
  protected NearAttenEnd = 0
  protected FarAttenStart = 50
  protected FarAttenEnd = 100
  protected SpotAngle = DEG_TO_RADF(45)
  protected SpotAngleCos = fround(0.707)
  protected SpotExponent = 1
  protected readonly SpotDirection = new Vector3(0, 0, 1)

  constructor(type: LightClass_LightType = LightClass_LightType.POINT) {
    super()
    this.Type = type
    if (type === LightClass_LightType.DIRECTIONAL) this.Set_Force_Visible(true) // The light has no position so culling cant work.
  }
  /** Without the transform, as RenderObjClass. */
  set_LightClass(that: LightClass): this {
    if (this !== that) {
      super.set(that)
      this.copy(that)
    }
    return this
  }
  private copy(src: LightClass): void {
    this.Type = src.Type
    this.Flags = src.Flags
    this.CastShadows = src.CastShadows
    this.Intensity = src.Intensity
    this.Ambient.set(src.Ambient)
    this.Diffuse.set(src.Diffuse)
    this.Specular.set(src.Specular)
    this.NearAttenStart = src.NearAttenStart
    this.NearAttenEnd = src.NearAttenEnd
    this.FarAttenStart = src.FarAttenStart
    this.FarAttenEnd = src.FarAttenEnd
    this.SpotAngle = src.SpotAngle
    this.SpotAngleCos = src.SpotAngleCos
    this.SpotExponent = src.SpotExponent
    this.SpotDirection.set(src.SpotDirection)
  }
  /** The copy stands at the origin: the C++'s constructor does not hand the light on to RenderObjClass. */
  override Clone(): LightClass {
    const light = new LightClass()
    light.copy(this)
    return light
  }
  override Class_ID(): number { return RenderObjClass_CLASSID_LIGHT }

  override Render(_rinfo: RenderInfoClass): void {}
  Is_Vertex_Processor(): boolean { return true }

  override Notify_Added(scene: SceneClass): void {
    super.Notify_Added(scene)
    scene.Register(this, SceneClass_RegType.LIGHT)
  }
  override Notify_Removed(scene: SceneClass): void {
    scene.Unregister(this, SceneClass_RegType.LIGHT)
    super.Notify_Removed(scene)
  }

  // The bounding volume of a light extends to its attenuation radius.
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    sphere.Center.Set(0, 0, 0)
    sphere.Radius = this.Get_Attenuation_Range()
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    const r = this.Get_Attenuation_Range()
    box.Center.Set(0, 0, 0)
    box.Extent.Set(r, r, r)
  }

  Get_Type(): LightClass_LightType { return this.Type }
  Set_Intensity(inten: number): void { this.Intensity = inten }
  Get_Intensity(): number { return this.Intensity }
  Set_Ambient(color: Vector3): void { this.Ambient.set(color) }
  Get_Ambient(set_c: Vector3): void { set_c.set(this.Ambient) }
  Set_Diffuse(color: Vector3): void { this.Diffuse.set(color) }
  Get_Diffuse(set_c: Vector3): void { set_c.set(this.Diffuse) }
  Set_Specular(color: Vector3): void { this.Specular.set(color) }
  Get_Specular(set_c: Vector3): void { set_c.set(this.Specular) }
  /** The parameters are doubles, the fields floats. */
  Set_Far_Attenuation_Range(fStart: number, fEnd: number): void {
    this.FarAttenStart = fround(fStart)
    this.FarAttenEnd = fround(fEnd)
  }
  Get_Far_Attenuation_Range(fStart: Ref<number>, fEnd: Ref<number>): void {
    fStart.value = this.FarAttenStart
    fEnd.value = this.FarAttenEnd
  }
  Set_Near_Attenuation_Range(nStart: number, nEnd: number): void {
    this.NearAttenStart = fround(nStart)
    this.NearAttenEnd = fround(nEnd)
  }
  Get_Near_Attenuation_Range(nStart: Ref<number>, nEnd: Ref<number>): void {
    nStart.value = this.NearAttenStart
    nEnd.value = this.NearAttenEnd
  }
  Get_Attenuation_Range(): number { return this.FarAttenEnd }

  Set_Flag(flag: LightClass_FlagsType, onoff: boolean): void {
    if (onoff) this.Flags |= flag
    else this.Flags &= ~flag
  }
  Get_Flag(flag: LightClass_FlagsType): boolean { return (this.Flags & flag) !== 0 }
  Enable_Shadows(onoff: boolean): void { this.CastShadows = onoff }
  Are_Shadows_Enabled(): boolean { return this.CastShadows }

  Set_Spot_Angle(a: number): void {
    this.SpotAngle = a
    this.SpotAngleCos = WWMath.Fast_Cos(a)
  }
  Get_Spot_Angle(): number { return this.SpotAngle }
  Get_Spot_Angle_Cos(): number { return this.SpotAngleCos }
  Set_Spot_Direction(dir: Vector3): void { this.SpotDirection.set(dir) }
  Get_Spot_Direction(dir: Vector3): void { dir.set(this.SpotDirection) }
  Set_Spot_Exponent(k: number): void { this.SpotExponent = k }
  Get_Spot_Exponent(): number { return this.SpotExponent }
}
