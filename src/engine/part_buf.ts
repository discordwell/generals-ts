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

// Translated to TypeScript and changed: part_buf.h and part_buf.cpp, for particles as quads. Left out: lines, line groups with their tails, and triangles, which no model of the
// game has, and what editors ask of a buffer. The C++ writes the same code for each property of a particle; here it stands once, in ParticleKeyFrames.

import {
  AABoxClass, type CameraClass, NewParticleStruct, type ParticleEmitterClass, type ParticleEmitterDefClass, type ParticlePropertyStruct, PointGroupClass, PointGroupClass_FlagsType,
  PredictiveLODOptimizerClass, type RenderInfoClass, RenderObjClass, RenderObjClass_CLASSID_PARTICLEBUFFER, type SceneClass, SceneClass_RegType, type SphereClass, Vector2, Vector3,
  WW3D, WW3DAssetManager, WWMATH_EPSILON, WWMATH_PI,
} from './all.ts'
import { SORT_LEVEL_NONE } from '../formats/w3d_file.ts'
import { Random3Class } from './random.ts'

const fround = Math.fround
/** A random permutation of the numbers 0 to 15 - used for LOD particle decimation. */
const PermutationArray = [11, 3, 7, 14, 0, 13, 1, 2, 5, 12, 15, 6, 9, 8, 4, 10]
/** Maximum size of randomizer tables, a power of two */
const MAX_RANDOM_ENTRIES = 32
const LodCount = 17
const oo_intmax = 1 / 0x7fffffff
const rand_gen = new Random3Class()

const cam = new Vector3(), vpr_min = new Vector2(), vpr_max = new Vector2(), min_coords = new Vector3(), max_coords = new Vector3()

/** The values of a property over the life of a particle, and what chance adds for each particle. */
class ParticleKeyFrames {
  /** 1, or 3 for a colour */
  readonly Channels: number
  /** in milliseconds, the first is 0 */
  readonly Times: number[] = [0]
  readonly Values: number[]
  /** Change of the value for each millisecond after a key */
  readonly Deltas: number[] = []
  readonly Random: number[] = []
  readonly NumRandomEntriesMinus1: number
  /** It is the same for all particles at all times. */
  readonly IsConstant: boolean

  constructor(props: ParticlePropertyStruct, eps: number, MaxAge: number, MaxNum: number) {
    const { Start, Rand, KeyTimes, Values } = props
    this.Channels = Start.length
    this.Values = [...Start]
    const rand_zero = Rand.every(x => Math.abs(x) < eps)
    this.IsConstant = rand_zero && KeyTimes.length === 0

    // Keys count up to the first one at MaxAge or later. If there is none, the value is constant from the last one on.
    for (let key = 0; key < KeyTimes.length; key++) {
      const time = Math.trunc(KeyTimes[key]! * 1000)
      const from = this.Times.at(-1)!
      for (let c = 0; c < this.Channels; c++) this.Deltas.push((Values[key]![c]! - this.Values[key * this.Channels + c]!) / (time - from))
      if (time >= MaxAge) break
      this.Times.push(time)
      this.Values.push(...Values[key]!)
    }
    while (this.Deltas.length < this.Values.length) this.Deltas.push(0)

    let entries = 1
    if (!rand_zero) while (entries < Math.min(MaxNum, MAX_RANDOM_ENTRIES)) entries *= 2
    this.NumRandomEntriesMinus1 = entries - 1
    for (let i = 0; i < entries; i++) for (const rand of Rand) this.Random.push(rand_zero ? 0 : rand_gen.Get() * oo_intmax * rand)
  }

  Key(age: number): number {
    let key = this.Times.length - 1
    while (age < this.Times[key]!) key--
    return key
  }
  Get(part: number, age: number, channel = 0): number {
    const key = this.Key(age)
    const i = key * this.Channels + channel
    return this.Values[i]! + this.Deltas[i]! * (age - this.Times[key]!) + this.Random[(part & this.NumRandomEntriesMinus1) * this.Channels + channel]!
  }

  Scale(scale: number): void { for (const list of [this.Values, this.Deltas, this.Random]) list.forEach((x, i) => { list[i] = x * scale }) }
  /** For the bounding box */
  Max(MaxAge: number): number {
    const last = this.Values.at(-1)! + this.Deltas.at(-1)! * (MaxAge - this.Times.at(-1)!)
    return Math.max(...this.Values, last)
  }
}

/**
 * The particles of one emitter: it moves, ages and draws them. The particles stand in a circular buffer from Start on, the oldest first.
 * It has no transform: particles are in worldspace, since the emitter may move on. It stays in the scene until its last particle has died, also without the emitter.
 */
export class ParticleBufferClass extends RenderObjClass {
  private Emitter: ParticleEmitterClass | null
  private readonly MaxNum: number
  /** in milliseconds */
  private readonly MaxAge: number
  private LastUpdateTime = WW3D.Get_Sync_Time()
  /** Particles that the emitter made since the last update. It may overwrite the oldest ones. */
  private readonly NewParticleQueue: NewParticleStruct[] = []
  private NewParticleQueueStart = 0
  private NewParticleQueueCount = 0

  private Start = 0
  private Num = 0
  private readonly Position: Float32Array
  private readonly Velocity: Float32Array
  private readonly TimeStamp: Uint32Array
  /** Constant acceleration, in world units for each square millisecond */
  private readonly Accel: Vector3

  private readonly Color: ParticleKeyFrames
  private readonly Alpha: ParticleKeyFrames
  private readonly SizeKeys: ParticleKeyFrames
  private readonly Rotation: ParticleKeyFrames
  /** The orientation at each key of the rotation */
  private readonly OrientationKeyFrameValues: number[] = [0]
  private readonly Orientation: ParticleKeyFrames
  private readonly Frame: ParticleKeyFrames
  /** What is drawn: null where all particles are the same */
  private readonly DiffuseArray: Float32Array | null
  private readonly SizeArray: Float32Array | null
  private readonly OrientationArray: Uint8Array | null
  private readonly FrameArray: Uint8Array | null
  private readonly APT: Uint32Array
  private readonly PointGroup = new PointGroupClass()

  private readonly BoundingBox = new AABoxClass()
  private BoundingBoxDirty = true
  /** Maximum size of any particle */
  private MaxSize: number

  /** One in 16 of the particles is left out for each of it. */
  private DecimationThreshold = 0
  private LodBias = 1
  private ProjectedArea = 0
  private readonly Value = new Float32Array(LodCount + 1)
  private readonly Cost = new Float32Array(LodCount)

  constructor(emitter: ParticleEmitterClass, def: ParticleEmitterDefClass, buffer_size: number, max_age: number) {
    super()
    this.Emitter = emitter
    this.MaxNum = buffer_size
    this.MaxAge = Math.trunc(1000 * max_age)
    this.Accel = def.Acceleration.times(1 / 1000000)

    const keys = (props: ParticlePropertyStruct, eps: number): ParticleKeyFrames => new ParticleKeyFrames(props, eps, this.MaxAge, buffer_size)
    this.Color = keys(def.ColorKeyframes, 0.0038) // less than 1/255
    this.Alpha = keys(def.OpacityKeyframes, 0.0038)
    this.SizeKeys = keys(def.SizeKeyframes, 1e-12)
    this.Rotation = keys(def.RotationKeyframes, 2.77777778e-4) // one rotation per hour
    this.Rotation.Scale(0.001) // rotations for each millisecond
    this.Orientation = keys({ Start: [0], Rand: [def.InitialOrientationRandom], KeyTimes: [], Values: [] }, 2.77777778e-4) // 0.1 degree
    this.Frame = keys(def.FrameKeyframes, 0.1)
    this.MaxSize = this.SizeKeys.Max(this.MaxAge) + (this.SizeKeys.IsConstant ? 0 : Math.abs(def.SizeKeyframes.Rand[0]!))

    // Calculate orientation keyframes by integrating the rotation at each keyframe
    for (let i = 1; i < this.Rotation.Times.length; i++) {
      const delta_t = this.Rotation.Times[i]! - this.Rotation.Times[i - 1]!
      this.OrientationKeyFrameValues[i] = this.OrientationKeyFrameValues[i - 1]! + delta_t * (this.Rotation.Values[i - 1]! + this.Rotation.Deltas[i - 1]! * 0.5 * delta_t)
    }

    this.Position = new Float32Array(buffer_size * 3)
    this.Velocity = new Float32Array(buffer_size * 3)
    this.TimeStamp = new Uint32Array(buffer_size)
    this.APT = new Uint32Array(buffer_size)
    this.DiffuseArray = this.Color.IsConstant && this.Alpha.IsConstant ? null : new Float32Array(buffer_size * 4)
    this.SizeArray = this.SizeKeys.IsConstant ? null : new Float32Array(buffer_size)
    const is_turned = !this.Rotation.IsConstant || !this.Orientation.IsConstant || Math.abs(def.RotationKeyframes.Start[0]!) >= 2.77777778e-4
    this.OrientationArray = is_turned ? new Uint8Array(buffer_size) : null
    this.FrameArray = this.Frame.IsConstant ? null : new Uint8Array(buffer_size)

    const { PointGroup } = this
    PointGroup.Set_Flag(PointGroupClass_FlagsType.TRANSFORM, true)
    const tex = def.TextureFilename ? WW3DAssetManager.Get_Instance()!.Get_Texture(def.TextureFilename) : null
    PointGroup.Set_Texture(tex)
    tex?.Release_Ref()
    PointGroup.Set_Shader(def.Shader)
    PointGroup.Set_Frame_Row_Column_Count_Log2(def.FrameMode)
    const [r, g, b] = this.Color.Values
    PointGroup.Set_Point_Color(new Vector3(r, g, b))
    PointGroup.Set_Point_Alpha(this.Alpha.Values[0]!)
    PointGroup.Set_Point_Frame(Math.trunc(this.Frame.Values[0]!) & 0xff)

    // So that the object is ready for use after construction, initialize its cost and value arrays according to a screen area of 1.
    this.Set_LOD_Level(Math.max(this.Get_LOD_Level(), this.Calculate_Cost_Value_Arrays(1, this.Value, this.Cost)))
  }

  override destroy(): void {
    this.PointGroup.destroy()
    super.destroy()
  }

  /** An emitter that is copied makes a buffer of its own. */
  Clone(): RenderObjClass { throw new Error('ParticleBufferClass::Clone') }
  override Class_ID(): number { return RenderObjClass_CLASSID_PARTICLEBUFFER }
  /** Currently in particle buffers, the cost happens to be equal to the polygon count. */
  override Get_Num_Polys(): number { return Math.trunc(this.Get_Cost()) }
  Get_Particle_Count(): number { return this.Num }
  Get_Buffer_Size(): number { return this.MaxNum }

  Emitter_Is_Dead(): void { this.Emitter = null }
  override Is_Complete(): boolean { return !this.Emitter && this.Num === 0 && this.NewParticleQueueCount === 0 }

  /** The caller fills it in. */
  Add_Uninitialized_New_Particle(): NewParticleStruct {
    const at = (this.NewParticleQueueStart + this.NewParticleQueueCount) % this.MaxNum
    // Overflow: the oldest one was overwritten, advance queue start
    if (this.NewParticleQueueCount === this.MaxNum) this.NewParticleQueueStart = (this.NewParticleQueueStart + 1) % this.MaxNum
    else this.NewParticleQueueCount++
    return (this.NewParticleQueue[at] ??= new NewParticleStruct())
  }

  override Scale(scale: number): void {
    this.SizeKeys.Scale(scale)
    this.MaxSize *= scale
    this.Accel.timesEquals(scale)
  }

  override Notify_Added(scene: SceneClass | null): void {
    super.Notify_Added(scene)
    scene!.Register(this, SceneClass_RegType.ON_FRAME_UPDATE)
  }
  override Notify_Removed(scene: SceneClass | null): void {
    scene!.Unregister(this, SceneClass_RegType.ON_FRAME_UPDATE)
    super.Notify_Removed(scene)
  }

  /** The bounding volume changes without a Set_Transform. The emitter emits here, to avoid order dependence. */
  override On_Frame_Update(): void {
    this.Invalidate_Cached_Bounding_Volumes()
    this.Emitter?.Emit()
    if (this.Is_Complete()) this.Scene?.Register(this, SceneClass_RegType.RELEASE)
    // The C++ does this when the last reference goes.
    if (this.Is_Complete()) this.PointGroup.Set_Texture(null)
  }

  Render(rinfo: RenderInfoClass): void {
    const sort_level = WW3D.Is_Sorting_Enabled() ? SORT_LEVEL_NONE : this.PointGroup.Get_Shader().Guess_Sort_Level()
    if (WW3D.Are_Static_Sort_Lists_Enabled() && sort_level !== SORT_LEVEL_NONE) {
      WW3D.Add_To_Static_Sort_List(this, sort_level)
      return
    }
    this.Update_Kinematic_Particle_State()

    // Build the active point table
    let active_point_count = 0
    for (let n = 0, part = this.Start; n < this.Num; n++, part = part + 1 === this.MaxNum ? 0 : part + 1) {
      if (PermutationArray[part & 0xf]! >= this.DecimationThreshold) this.APT[active_point_count++] = part
    }
    if (active_point_count === 0) return
    this.Update_Visual_Particle_State(active_point_count)

    this.PointGroup.Set_Point_Size(this.SizeKeys.Values[0]!)
    this.PointGroup.Set_Arrays(this.Position, this.DiffuseArray, this.APT, this.SizeArray, this.OrientationArray, this.FrameArray, active_point_count)
    this.PointGroup.Render(rinfo)
  }

  private Update_Kinematic_Particle_State(): void {
    const now = WW3D.Get_Sync_Time()
    const elapsed = (now - this.LastUpdateTime) >>> 0
    if (elapsed === 0) return
    this.LastUpdateTime = now
    this.BoundingBoxDirty = true
    const { MaxAge, MaxNum, Position, TimeStamp, Velocity } = this
    const next = (part: number): number => (part + 1 === MaxNum ? 0 : part + 1)

    // Kill old particles
    while (this.Num > 0 && (now - TimeStamp[this.Start]!) >>> 0 >= MaxAge) {
      this.Start = next(this.Start)
      this.Num--
    }

    // Move the others: p = p0 + v0 * t + (0.5 * a) * t * t and v = v0 + a * t
    for (let n = 0, part = this.Start; n < this.Num; n++, part = next(part)) {
      this.Move(part * 3, elapsed)
    }

    // Take the new ones over
    while (this.NewParticleQueueCount > 0) {
      const new_particle = this.NewParticleQueue[this.NewParticleQueueStart]!
      this.NewParticleQueueStart = next(this.NewParticleQueueStart)
      this.NewParticleQueueCount--
      const age = (now - new_particle.TimeStamp) >>> 0
      if (age >= MaxAge) continue
      const part = (this.Start + this.Num) % MaxNum
      if (this.Num === MaxNum) this.Start = next(this.Start) // overwrites the oldest one
      else this.Num++
      TimeStamp[part] = new_particle.TimeStamp
      const { Position: p, Velocity: v } = new_particle
      Position[part * 3] = p.X
      Position[part * 3 + 1] = p.Y
      Position[part * 3 + 2] = p.Z
      Velocity[part * 3] = v.X
      Velocity[part * 3 + 1] = v.Y
      Velocity[part * 3 + 2] = v.Z
      this.Move(part * 3, age)
    }
  }
  private Move(o: number, time: number): void {
    const { Accel, Position, Velocity } = this
    const half = 0.5 * time * time
    Position[o] = Position[o]! + Velocity[o]! * time + Accel.X * half
    Position[o + 1] = Position[o + 1]! + Velocity[o + 1]! * time + Accel.Y * half
    Position[o + 2] = Position[o + 2]! + Velocity[o + 2]! * time + Accel.Z * half
    Velocity[o] = Velocity[o]! + Accel.X * time
    Velocity[o + 1] = Velocity[o + 1]! + Accel.Y * time
    Velocity[o + 2] = Velocity[o + 2]! + Accel.Z * time
  }

  /** Colour, size, orientation and frame of the particles that are drawn */
  private Update_Visual_Particle_State(active_point_count: number): void {
    const { Alpha, Color, DiffuseArray, FrameArray, OrientationArray, Rotation, SizeArray } = this
    const clamp = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0)
    const now = WW3D.Get_Sync_Time()
    for (let n = 0; n < active_point_count; n++) {
      const part = this.APT[n]!
      const age = (now - this.TimeStamp[part]!) >>> 0
      if (DiffuseArray) {
        DiffuseArray[part * 4] = clamp(Color.Get(part, age, 0))
        DiffuseArray[part * 4 + 1] = clamp(Color.Get(part, age, 1))
        DiffuseArray[part * 4 + 2] = clamp(Color.Get(part, age, 2))
        DiffuseArray[part * 4 + 3] = clamp(Alpha.Get(part, age))
      }
      if (SizeArray) SizeArray[part] = Math.max(this.SizeKeys.Get(part, age), 0)
      if (OrientationArray) {
        const rkey = Rotation.Key(age)
        const delta_t = age - Rotation.Times[rkey]!
        const orientation = this.OrientationKeyFrameValues[rkey]! + (Rotation.Values[rkey]! + Rotation.Deltas[rkey]! * 0.5 * delta_t) * delta_t +
          Rotation.Random[part & Rotation.NumRandomEntriesMinus1]! * age + this.Orientation.Get(part, 0)
        OrientationArray[part] = Math.trunc(orientation * 256) & 0xff
      }
      if (FrameArray) FrameArray[part] = Math.trunc(this.Frame.Get(part, age)) & 0xff
    }
  }

  private Update_Bounding_Box(): void {
    // Ensure all particles' kinematic state is updated
    this.Update_Kinematic_Particle_State()
    if (!this.BoundingBoxDirty) return
    this.BoundingBoxDirty = false
    min_coords.Set(0, 0, 0)
    max_coords.Set(0, 0, 0)
    for (let n = 0, part = this.Start; n < this.Num; n++, part = part + 1 === this.MaxNum ? 0 : part + 1) {
      cam.Set(this.Position[part * 3]!, this.Position[part * 3 + 1]!, this.Position[part * 3 + 2]!)
      if (n === 0) {
        min_coords.set(cam)
        max_coords.set(cam)
      } else {
        min_coords.Update_Min(cam)
        max_coords.Update_Max(cam)
      }
    }
    this.BoundingBox.Init_Min_Max(min_coords, max_coords)
    if (this.Num > 0) {
      this.BoundingBox.Extent.X += this.MaxSize
      this.BoundingBox.Extent.Y += this.MaxSize
      this.BoundingBox.Extent.Z += this.MaxSize
    }
  }

  // The particle buffer's transform is always identity, so objspace == worldspace.
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    this.Update_Bounding_Box()
    sphere.Center.set(this.BoundingBox.Center)
    sphere.Radius = this.BoundingBox.Extent.Length()
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    this.Update_Bounding_Box()
    box.set(this.BoundingBox)
  }

  override Prepare_LOD(camera: CameraClass): void {
    if (!this.Is_Not_Hidden_At_All()) return

    // Estimate the screen area of the particle buffer: the lesser of the projection of the bounding sphere, which may grossly overestimate it, and of the screen area of
    // an individual particle times the maximum number of particles, which may be too high for densely overlapping ones.
    camera.Get_Position(cam)
    const viewport = camera.Get_Viewport_void()
    camera.Get_View_Plane(vpr_min, vpr_max)
    const width_factor = viewport.Width() / (vpr_max.X - vpr_min.X)
    const height_factor = viewport.Height() / (vpr_max.Y - vpr_min.Y)
    const sphere = this.Get_Bounding_Sphere()
    const dist = Vector3.Distance(sphere.Center, cam)
    const bounding = dist ? sphere.Radius / dist : 0
    const particle = dist ? this.MaxSize / dist : 0
    const proj_area = WWMATH_PI * Math.min(bounding * bounding, particle * particle * this.MaxNum) * width_factor * height_factor

    // Filter the area over time so we don't get as many pops in the LOD algorithm
    this.ProjectedArea = 0.9 * this.ProjectedArea + 0.1 * proj_area

    // Ensure lod is no less than minimum allowed
    const minlod = this.Calculate_Cost_Value_Arrays(this.ProjectedArea, this.Value, this.Cost)
    if (this.Get_LOD_Level() < minlod) this.Set_LOD_Level(minlod)

    PredictiveLODOptimizerClass.Add_Object(this)
  }
  override Increment_LOD(): void { if (this.DecimationThreshold > 0) this.DecimationThreshold-- }
  /** The C++ lets it go one further, beyond the arrays. */
  override Decrement_LOD(): void { if (this.DecimationThreshold < LodCount - 1) this.DecimationThreshold++ }
  override Get_Cost(): number { return this.Cost[LodCount - 1 - this.DecimationThreshold]! }
  override Get_Value(): number { return this.Value[LodCount - 1 - this.DecimationThreshold]! }
  override Get_Post_Increment_Value(): number { return this.Value[LodCount - this.DecimationThreshold]! }
  override Set_LOD_Level(lod: number): void { this.DecimationThreshold = LodCount - 1 - Math.min(Math.max(lod, 0), LodCount - 1) }
  override Get_LOD_Level(): number { return LodCount - 1 - this.DecimationThreshold }
  override Get_LOD_Count(): number { return LodCount }
  override Set_LOD_Bias(bias: number): void { this.LodBias = Math.max(bias, 0) }

  override Calculate_Cost_Value_Arrays(screen_area: number, values: Float32Array, costs: Float32Array): number {
    // The LOD level is the numerator of the fraction of particles rendered, where 16 is the denominator. A quad has two polygons.
    for (let lod = 0; lod < LodCount; lod++) costs[lod] = (this.MaxNum * 2 * lod) / 16 || fround(0.000001)

    // No level has a largest size on the screen, so the lowest one is always allowed.
    values[0] = RenderObjClass.AT_MIN_LOD
    for (let lod = 1; lod < LodCount; lod++) {
      const polycount = costs[lod]!
      const benefit_factor = polycount > WWMATH_EPSILON ? 1 - 0.5 / (polycount * polycount) : 0
      values[lod] = (benefit_factor * screen_area * this.LodBias) / polycount
    }
    values[LodCount] = RenderObjClass.AT_MAX_LOD // Post-inc value will flag max LOD.
    return 0
  }
}
