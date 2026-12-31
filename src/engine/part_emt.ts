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

// Translated to TypeScript and changed: part_emt.h and part_emt.cpp. Left out is what editors ask of an emitter, and one-time bursts.

import {
  type AABoxClass, Build_Quaternion, Cached_Slerp, ParticleBufferClass, type ParticleEmitterDefClass, type Quaternion, type RenderInfoClass, RenderObjClass, RenderObjClass_CLASSID_PARTICLEEMITTER,
  type SceneClass, SceneClass_RegType, SlerpInfoStruct, Slerp_Setup, type SphereClass, Vector3, WW3D,
} from './all.ts'
import type { Vector3Randomizer } from './v3_rnd.ts'

/** A particle that the buffer has not taken over yet */
export class NewParticleStruct {
  /** Position at time of emission in worldspace. */
  readonly Position = new Vector3()
  /** Velocity at time of emission in worldspace. */
  readonly Velocity = new Vector3()
  /** Time of emission in milliseconds. */
  TimeStamp = 0
}

const curr_orig = new Vector3(), orig = new Vector3(), rand_pos = new Vector3(), rand_vel = new Vector3(), InheritedWorldSpaceEmitterVel = new Vector3()
const slerp_info = new SlerpInfoStruct()

const greatest_common_divisor = (a: number, b: number): number => (b ? greatest_common_divisor(b, a % b) : a)

/** Makes particles and puts them into its buffer, which draws them. The emitter itself is not seen. */
export class ParticleEmitterClass extends RenderObjClass {
  private declare readonly Definition: ParticleEmitterDefClass
  private declare NameString: string
  /** Emission rate (1/milliseconds). */
  private declare readonly EmitRate: number
  /** Burst size (how many particles in each emission). */
  private declare readonly BurstSize: number
  private declare readonly PosRand: Vector3Randomizer
  /** In world units for each millisecond, as all velocities here */
  private declare readonly BaseVel: Vector3
  private declare readonly VelRand: Vector3Randomizer
  /** Size of outwards velocity. */
  private declare OutwardVel: number
  /** Affects emitter vel. inherited by particles. */
  private declare readonly VelInheritFactor: number
  /** Millisecond emitter remainder. */
  private EmitRemain = 0
  /** Previous quaternion and origin (for interpolation). */
  private declare PrevQ: Quaternion
  private readonly PrevOrig = new Vector3()
  /** Is the emitter currently Active? */
  private Active = false
  /** Has it been rendered before? */
  private FirstTime = true
  /** Particles left to emit, and all of them; 0 is without end */
  private declare ParticlesLeft: number
  private declare readonly MaxParticles: number
  /** Completed Emissions */
  private IsComplete = false
  private IsInScene = false
  /** All that Scale got, for copies */
  private Scaling = 1
  private declare readonly Buffer: ParticleBufferClass

  constructor(src: ParticleEmitterDefClass | ParticleEmitterClass) {
    super(src instanceof ParticleEmitterClass ? src : null)
    const def = src instanceof ParticleEmitterClass ? src.Definition : src
    this.Definition = def
    this.NameString = def.Name
    this.EmitRate = def.EmissionRate > 0 ? Math.trunc(1000 / def.EmissionRate) : 1000
    this.BurstSize = def.BurstSize || 1
    this.PosRand = def.CreationVolume.Clone()
    this.BaseVel = def.Velocity.times(0.001)
    this.VelRand = def.VelocityRandomizer.Clone()
    this.VelRand.Scale(0.001)
    this.OutwardVel = def.OutwardVel * 0.001
    this.VelInheritFactor = def.VelInherit
    this.PrevQ = Build_Quaternion(this.Transform)
    this.ParticlesLeft = this.MaxParticles = Math.trunc(def.MaxEmissions)

    // The maximum number of particles is determined by the emission rate, burst size and lifetime, and by the particle cap if there is one.
    const max_age = def.Lifetime > 0 ? def.Lifetime : 1
    let max_num = Math.trunc(this.BurstSize * def.EmissionRate * (max_age + 1))
    if (this.MaxParticles > 0) max_num = Math.min(max_num, this.MaxParticles)
    this.Buffer = new ParticleBufferClass(this, def, Math.max(max_num, 2), max_age)

    if (src instanceof ParticleEmitterClass) {
      this.NameString = src.NameString
      this.Active = true // default to on
      this.Scale(src.Scaling)
    }
  }

  override destroy(): void {
    this.Buffer.Emitter_Is_Dead()
    super.destroy()
  }

  Clone(): RenderObjClass { return new ParticleEmitterClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_PARTICLEEMITTER }
  override Get_Name(): string { return this.NameString }
  override Set_Name(pname: string): void { this.NameString = pname }
  Render(_rinfo: RenderInfoClass): void {}

  /** calling Start will cause all internal counters to reset */
  override Restart(): void { this.Start() }

  override Notify_Added(scene: SceneClass | null): void {
    super.Notify_Added(scene)
    scene!.Register(this, SceneClass_RegType.ON_FRAME_UPDATE)
    if (!this.FirstTime) this.Active = true
    this.IsInScene = true
  }
  override Notify_Removed(scene: SceneClass | null): void {
    scene!.Unregister(this, SceneClass_RegType.ON_FRAME_UPDATE)
    super.Notify_Removed(scene)
    this.Active = false
    this.IsInScene = false
  }

  /** Scales the size of all particles and effects positions/velocities of particles emitted after the Scale() call (but not before) */
  override Scale(scale: number): void {
    this.Scaling *= scale
    this.PosRand.Scale(scale)
    this.BaseVel.timesEquals(scale)
    this.VelRand.Scale(scale)
    this.OutwardVel *= scale
    this.Buffer.Scale(scale)
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    sphere.Center.Set(0, 0, 0)
    sphere.Radius = 0
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    box.Center.Set(0, 0, 0)
    box.Extent.Set(0, 0, 0)
  }

  override Set_Hidden(onoff: boolean): void {
    super.Set_Hidden(onoff)
    this.Update_On_Visibilty()
  }
  override Set_Visible(onoff: boolean): void {
    super.Set_Visible(onoff)
    this.Update_On_Visibilty()
  }
  override Set_Animation_Hidden(onoff: boolean): void {
    super.Set_Animation_Hidden(onoff)
    this.Update_On_Visibilty()
  }
  override Set_Force_Visible(onoff: boolean): void {
    super.Set_Force_Visible(onoff)
    this.Update_On_Visibilty()
  }
  override Set_LOD_Bias(bias: number): void { this.Buffer.Set_LOD_Bias(bias) }

  /** Simply start or stop the emission based on the visibility state of the emitter. */
  private Update_On_Visibilty(): void {
    const seen = this.Is_Not_Hidden_At_All()
    if (seen && !this.Active && this.IsInScene) this.Start()
    else if (!seen && this.Active) this.Stop()
  }

  private Remember_Transform(): void {
    this.PrevQ = Build_Quaternion(this.Get_Transform())
    this.Transform.Get_Translation(this.PrevOrig)
  }

  Start(): void {
    // Note: This flag needs to be set first thing, otherwise getting the transform may in turn call this function.
    this.Active = true
    this.Remember_Transform()
    if (this.IsComplete) {
      this.ParticlesLeft = this.MaxParticles
      this.IsComplete = false
    }
  }
  Stop(): void { this.Active = false }
  override Is_Complete(): boolean { return this.IsComplete }

  /** Put particle buffer in scene if this is the first time */
  override On_Frame_Update(): void {
    if (this.Active && !this.IsComplete && this.FirstTime) {
      if (!this.Scene) return
      this.Buffer.Add(this.Scene)
      this.Remember_Transform()
      this.FirstTime = false
    }
    // An emitter that is done takes itself out of the scene.
    if (this.IsComplete) this.Scene?.Register(this, SceneClass_RegType.RELEASE)
  }

  /** Emit particles (put in particle buffer). This is called by the particle buffer's On_Frame_Update() function to avoid order dependence. */
  Emit(): void {
    if (this.Active && !this.IsComplete) {
      const curr_quat = Build_Quaternion(this.Get_Transform())
      this.Transform.Get_Translation(curr_orig)
      this.Create_New_Particles(curr_quat)
    }
    this.Remember_Transform()
  }

  /**
   * Creation location and velocity are in local coordinates, so new particles need to be transformed into worldspace. It is important to get the correct transform at the
   * exact time of particle creation (for frame-rate independence), so it is interpolated between the transforms at the beginning and end of the current frame.
   */
  private Create_New_Particles(curr_quat: Quaternion): void {
    // The time remaining in the previous interval when the last particle was emitted is added to the size of the current frame.
    let frametime = WW3D.Get_Frame_Time()

    // Since the particles are written into a wraparound buffer, we can take the time modulo the time it takes to fill up the entire buffer with new particles.
    if (frametime > 100 * this.EmitRate) {
      const buf_size = this.Buffer.Get_Buffer_Size()
      const cycle_time = this.EmitRate * (buf_size / greatest_common_divisor(buf_size, this.BurstSize))
      frametime = cycle_time > 1 ? frametime % cycle_time : 1
    }
    if (frametime === 0) return // The C++ divides by it.
    this.EmitRemain += frametime

    // The interpolation factor (0: start of interval: 1: end of interval). Possibly negative at this point, but after the delta is added to it, it will be positive.
    let alpha = 1 - this.EmitRemain / frametime
    const d_alpha = this.EmitRate / frametime
    Slerp_Setup(this.PrevQ, curr_quat, slerp_info)

    // Find the velocity of the emitter (for velocity inheritance).
    Vector3.Subtract(curr_orig, this.PrevOrig, InheritedWorldSpaceEmitterVel)
    InheritedWorldSpaceEmitterVel.timesEquals(this.VelInheritFactor / frametime)

    while (this.EmitRemain > this.EmitRate) {
      this.EmitRemain -= this.EmitRate
      alpha += d_alpha
      const quat = Cached_Slerp(this.PrevQ, curr_quat, alpha, slerp_info)
      Vector3.Lerp(this.PrevOrig, curr_orig, alpha, orig)

      let burst_size = this.BurstSize
      if (this.ParticlesLeft > 0) {
        // if we are counting, count and if done stop
        burst_size = Math.min(burst_size, this.ParticlesLeft)
        this.ParticlesLeft -= burst_size
        if (this.ParticlesLeft <= 0) this.IsComplete = true
      }
      const timestamp = WW3D.Get_Sync_Time() - this.EmitRemain
      for (let i = 0; i < burst_size; i++) this.Initialize_Particle(this.Buffer.Add_Uninitialized_New_Particle(), timestamp, quat)
      if (this.IsComplete) break
    }
  }

  private Initialize_Particle(newpart: NewParticleStruct, timestamp: number, quat: Quaternion): void {
    newpart.TimeStamp = timestamp

    // Set starting (random) local position, and transform it to worldspace, using the transform at moment of particle creation.
    this.PosRand.Get_Vector(rand_pos)
    quat.Rotate_Vector(rand_pos, newpart.Position).plusEquals(orig)

    // Set (random) local velocity.
    this.VelRand.Get_Vector(rand_vel)
    if (this.OutwardVel) {
      // Find vector pointing outwards (from origin to creation position)
      const length = rand_pos.Length()
      if (length) rand_vel.plusEquals(rand_pos.timesEquals(this.OutwardVel / length))
      else rand_vel.X += this.OutwardVel
    }
    rand_vel.plusEquals(this.BaseVel)
    // Rotate velocity to worldspace and add emitter's inherited velocity.
    quat.Rotate_Vector(rand_vel, newpart.Velocity).plusEquals(InheritedWorldSpaceEmitterVel)
  }
}
