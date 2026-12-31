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

// Translated to TypeScript and changed: lightenvironment.h and lightenvironment.cpp.

import {
  HSV_To_RGB, type LightClass, LightClass_FlagsType, LightClass_LightType, Matrix3D, RGB_To_HSV, Vector3, WWMATH_EPSILON, WWMath, ref, toInt,
} from './all.ts'

const fround = Math.fround
const DIFFUSE_TO_AMBIENT_FRACTION = 1
const MAX_LIGHTS = 4

/** Whole numbers, as in the original, where they lack a type: 0.5 and 0.25 became 0. */
const LOD = { _LightingLODCutoff: 0, _LightingLODCutoff2: 0 }

const atten_start = ref(0)
const atten_end = ref(0)
const spot_dir = new Vector3()
const temp = new Vector3()

export class LightEnvironmentClass_InputLightStruct {
  readonly Direction = new Vector3()
  readonly Ambient = new Vector3()
  readonly Diffuse = new Vector3()
  DiffuseRejected = false
  m_point = false
  // Only of a point light: where it is, and its colours before they fade with the distance.
  readonly m_center = new Vector3()
  m_innerRadius = 0
  m_outerRadius = 0
  readonly m_ambient = new Vector3()
  readonly m_diffuse = new Vector3()

  set(that: LightEnvironmentClass_InputLightStruct): this {
    this.Direction.set(that.Direction)
    this.Ambient.set(that.Ambient)
    this.Diffuse.set(that.Diffuse)
    this.DiffuseRejected = that.DiffuseRejected
    this.m_point = that.m_point
    this.m_center.set(that.m_center)
    this.m_innerRadius = that.m_innerRadius
    this.m_outerRadius = that.m_outerRadius
    this.m_ambient.set(that.m_ambient)
    this.m_diffuse.set(that.m_diffuse)
    return this
  }

  Init(light: LightClass, object_center: Vector3): void {
    this.m_point = false
    if (light.Get_Type() === LightClass_LightType.DIRECTIONAL) this.Init_From_Directional_Light(light)
    else this.Init_From_Point_Or_Spot_Light(light, object_center)
  }
  Init_From_Point_Or_Spot_Light(light: LightClass, object_center: Vector3): void {
    const { Direction, Ambient, Diffuse } = this
    // Compute the direction vector and the distance to the light
    light.Get_Position(this.m_center)
    Vector3.Subtract(this.m_center, object_center, Direction)
    const dist = Direction.Length()
    if (dist > 0) Direction.dividedByEquals(dist)

    // Compute the attenuation factor. The range is a double here.
    let atten = 1
    light.Get_Far_Attenuation_Range(atten_start, atten_end)
    if (light.Get_Flag(LightClass_FlagsType.FAR_ATTENUATION)) {
      const range = atten_end.value - atten_start.value
      if (Math.abs(range) < WWMATH_EPSILON) {
        // start and end are equal, atten is a step function
        if (dist > atten_start.value) atten = 0
      } else atten = WWMath.Clamp(fround(1 - (dist - atten_start.value) / range), 0, 1)
    }

    // Spot-light attenuation
    if (light.Get_Type() === LightClass_LightType.SPOT) {
      light.Get_Spot_Direction(spot_dir)
      Matrix3D.Rotate_Vector(light.Get_Transform(), spot_dir, spot_dir)
      const spot_angle_cos = light.Get_Spot_Angle_Cos()
      atten = fround(atten * fround(fround(-Vector3.Dot_Product(spot_dir, Direction) - spot_angle_cos) / fround(1 - spot_angle_cos)))
      atten = WWMath.Clamp(atten, 0, 1)
    }

    light.Get_Ambient(Ambient)
    light.Get_Diffuse(Diffuse)
    Ambient.timesEquals(light.Get_Intensity())
    Diffuse.timesEquals(light.Get_Intensity())

    this.m_point = light.Get_Type() === LightClass_LightType.POINT
    this.m_innerRadius = atten_start.value
    this.m_outerRadius = atten_end.value
    this.m_ambient.set(Ambient)
    this.m_diffuse.set(Diffuse)

    Ambient.timesEquals(atten)
    if (Diffuse.Length2() > LOD._LightingLODCutoff2) {
      this.DiffuseRejected = false
      Diffuse.timesEquals(atten)
    } else {
      // The light is too weak for a direction of its own: it is ambient light.
      this.DiffuseRejected = true
      const k = fround(atten * DIFFUSE_TO_AMBIENT_FRACTION)
      Ambient.X = fround(Ambient.X + fround(k * Diffuse.X))
      Ambient.Y = fround(Ambient.Y + fround(k * Diffuse.Y))
      Ambient.Z = fround(Ambient.Z + fround(k * Diffuse.Z))
      Diffuse.Set(0, 0, 0)
    }
  }
  Init_From_Directional_Light(light: LightClass): void {
    const { Direction } = this
    light.Get_Transform().Get_Z_Vector(Direction)
    Direction.Set(-Direction.X, -Direction.Y, -Direction.Z)
    this.DiffuseRejected = false
    light.Get_Ambient(this.Ambient)
    light.Get_Diffuse(this.Diffuse)
  }
  Contribution(): number { return this.Diffuse.Length2() }
}

export class LightEnvironmentClass_OutputLightStruct {
  /** direction to the light, as the camera sees it. */
  readonly Direction = new Vector3()
  /** diffuse color * attenuation */
  readonly Diffuse = new Vector3()

  set(that: LightEnvironmentClass_OutputLightStruct): this {
    this.Direction.set(that.Direction)
    this.Diffuse.set(that.Diffuse)
    return this
  }
  Init(input: LightEnvironmentClass_InputLightStruct, camera_tm: Matrix3D): void {
    this.Diffuse.set(input.Diffuse)
    Matrix3D.Inverse_Rotate_Vector(camera_tm, input.Direction, this.Direction)
    // Guard against a direction that is invalid
    if (this.Direction.Length2() === 0) this.Direction.X = 1
  }
}

let new_light = new LightEnvironmentClass_InputLightStruct()
const average_light = new LightEnvironmentClass_InputLightStruct()

/** The four most important lights for one object, and the ambient light that all others are added to. */
export class LightEnvironmentClass {
  static readonly MAX_LIGHTS = MAX_LIGHTS

  protected LightCount = 0
  /** center of the object to be lit */
  protected readonly ObjectCenter = new Vector3()
  /** Sorted list of input lights from the greatest contributor to the least */
  protected readonly InputLights = Array.from({ length: MAX_LIGHTS }, () => new LightEnvironmentClass_InputLightStruct())
  /** scene ambient + lights' ambients */
  protected readonly OutputAmbient = new Vector3()
  protected readonly OutputLights = Array.from({ length: MAX_LIGHTS }, () => new LightEnvironmentClass_OutputLightStruct())
  /** Used to store the calculated fill light */
  protected readonly FillLight = new LightEnvironmentClass_InputLightStruct()
  /** Used to determine how strong the fill light should be */
  protected FillIntensity = 0

  set(that: LightEnvironmentClass): this {
    this.LightCount = that.LightCount
    this.ObjectCenter.set(that.ObjectCenter)
    this.OutputAmbient.set(that.OutputAmbient)
    for (let i = 0; i < that.LightCount; i++) {
      this.InputLights[i]!.set(that.InputLights[i]!)
      this.OutputLights[i]!.set(that.OutputLights[i]!)
    }
    this.FillLight.set(that.FillLight)
    this.FillIntensity = that.FillIntensity
    return this
  }
  destroy(): void {}

  Reset(object_center: Vector3, ambient: Vector3): void {
    this.LightCount = 0
    this.ObjectCenter.set(object_center)
    this.OutputAmbient.set(ambient)
  }
  Add_Light(light: LightClass): void {
    // Don't accept lights that are almost black
    light.Get_Diffuse(temp)
    if (isAlmostBlack(temp)) return

    new_light.Init(light, this.ObjectCenter)
    // If we have the fill light set, we also want to the diffuse light to be modified by the intensity of the light source
    if (this.FillIntensity) new_light.Diffuse.timesEquals(light.Get_Intensity())
    this.OutputAmbient.plusEquals(new_light.Ambient)
    if (new_light.DiffuseRejected && !new_light.m_point) return

    // Insert the light before the first that contributes less. The last one falls out when the list is full.
    const { InputLights } = this
    let light_index = 0
    while (light_index < this.LightCount && !(new_light.Contribution() > InputLights[light_index]!.Contribution())) light_index++
    if (light_index === MAX_LIGHTS) return
    if (this.LightCount < MAX_LIGHTS) this.LightCount++
    // The C++ copies the lights. Here they change places, and the one that falls out is used for the next new light.
    const free = InputLights[this.LightCount - 1]!
    for (let i = this.LightCount - 1; i > light_index; i--) InputLights[i] = InputLights[i - 1]!
    InputLights[light_index] = new_light
    new_light = free
  }
  Pre_Render_Update(camera_tm: Matrix3D): void {
    this.Calculate_Fill_Light()
    for (let i = 0; i < this.LightCount; i++) this.OutputLights[i]!.Init(this.InputLights[i]!, camera_tm)
    // Clamp ambient.
    const { OutputAmbient } = this
    OutputAmbient.Set(WWMath.Clamp(OutputAmbient.X, 0, 1), WWMath.Clamp(OutputAmbient.Y, 0, 1), WWMath.Clamp(OutputAmbient.Z, 0, 1))
  }

  Add_Fill_Light(): void {
    this.OutputAmbient.plusEquals(this.FillLight.Ambient)
    if (isAlmostBlack(this.FillLight.Diffuse)) return
    // Get the 1st empty light slot or the very last slot regardless of whether the last slot is empty or not
    if (this.LightCount < MAX_LIGHTS) this.LightCount++
    this.InputLights[this.LightCount - 1]!.set(this.FillLight)
  }
  Calculate_Fill_Light(): void {
    // Early exit if we have no lights at all or if the fill light intensity is zero
    if (this.LightCount === 0 || this.FillIntensity === 0) return
    const { InputLights, FillLight } = this

    // Average the lights, weighted by what each contributes compared to the first.
    const primary_contribution = InputLights[0]!.Contribution()
    average_light.set(InputLights[0]!)
    const num_lights = Math.min(this.LightCount, MAX_LIGHTS - 1)
    for (let i = 1; i < num_lights; ++i) {
      const input = InputLights[i]!
      const ratio = fround(input.Contribution() / primary_contribution)
      average_light.Direction.plusEquals(input.Direction.times(ratio))
      average_light.Ambient.plusEquals(input.Ambient.times(ratio))
      average_light.Diffuse.plusEquals(input.Diffuse.times(ratio))
    }
    average_light.Direction.Normalize()

    // The fill light has the opposite hue and comes from the opposite direction.
    RGB_To_HSV(temp, average_light.Diffuse)
    temp.X = fround(temp.X + 180)
    if (temp.X > 360) temp.X = fround(temp.X - 360)
    temp.Z = fround(temp.Z * this.FillIntensity)
    HSV_To_RGB(FillLight.Diffuse, temp)
    FillLight.Ambient.Set(0, 0, 0)
    FillLight.Direction.set(average_light.Direction).timesEquals(-1)
    FillLight.DiffuseRejected = false
    this.Add_Fill_Light()
  }
  Set_Fill_Intensity(intensity: number): void { this.FillIntensity = intensity }

  Get_Equivalent_Ambient(): Vector3 { return this.OutputAmbient }
  Set_Output_Ambient(oa: Vector3): void { this.OutputAmbient.set(oa) }
  Get_Light_Count(): number { return this.LightCount }
  Get_Light_Direction(i: number): Vector3 { return this.InputLights[i]!.Direction }
  Get_Light_Diffuse(i: number): Vector3 { return this.InputLights[i]!.Diffuse }
  isPointLight(i: number): boolean { return this.InputLights[i]!.m_point }
  getPointIrad(i: number): number { return this.InputLights[i]!.m_innerRadius }
  getPointOrad(i: number): number { return this.InputLights[i]!.m_outerRadius }
  getPointDiffuse(i: number): Vector3 { return this.InputLights[i]!.m_diffuse }
  getPointAmbient(i: number): Vector3 { return this.InputLights[i]!.m_ambient }
  getPointCenter(i: number): Vector3 { return this.InputLights[i]!.m_center }

  static Set_Lighting_LOD_Cutoff(inten: number): void {
    LOD._LightingLODCutoff = toInt(inten)
    LOD._LightingLODCutoff2 = Math.imul(LOD._LightingLODCutoff, LOD._LightingLODCutoff)
  }
  static Get_Lighting_LOD_Cutoff(): number { return LOD._LightingLODCutoff }
  static Get_Max_Lights(): number { return MAX_LIGHTS }

  equals(that: LightEnvironmentClass): boolean {
    if (this.LightCount !== that.LightCount || !this.ObjectCenter.equals(that.ObjectCenter) || !this.OutputAmbient.equals(that.OutputAmbient)) return false
    for (let i = 0; i < this.LightCount; ++i) {
      const a = this.OutputLights[i]!
      const b = that.OutputLights[i]!
      if (!a.Diffuse.equals(b.Diffuse) || !a.Direction.equals(b.Direction)) return false
    }
    return true
  }
}

function isAlmostBlack(color: Vector3): boolean {
  const least = fround(0.05)
  return color.X < least && color.Y < least && color.Z < least
}
