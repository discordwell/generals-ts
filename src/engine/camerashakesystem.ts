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

// Translated to TypeScript and changed: camerashakesystem.h and camerashakesystem.cpp. The list of the shakers is an array, the newest last. The C++ walks it from the newest.

import { DEG_TO_RADF, PI, Vector3, WWMath } from './all.ts'

const fround = Math.fround

const MIN_OMEGA = DEG_TO_RADF(12.5 * 360)
const MAX_OMEGA = DEG_TO_RADF(15 * 360)
const END_OMEGA = DEG_TO_RADF(360)
const MIN_PHI = DEG_TO_RADF(0)
const MAX_PHI = DEG_TO_RADF(360)
const AXIS_ROTATION = new Vector3(DEG_TO_RADF(7.5), DEG_TO_RADF(15), DEG_TO_RADF(5))

/** The current state of a camera shaker. */
export class CameraShakeSystemClass_CameraShakerClass {
  declare readonly Position: Vector3
  declare Radius: number
  declare Duration: number
  declare Intensity: number
  ElapsedTime: number = 0
  readonly Omega = new Vector3()
  readonly Phi = new Vector3()

  constructor(position: Vector3, radius: number, duration: number, power: number) {
    this.Position = position.clone()
    this.Radius = radius
    this.Duration = duration
    this.Intensity = power

    // Initialize random sinusoid values
    this.Omega.X = WWMath.Random_Float_float_float(MIN_OMEGA, MAX_OMEGA)
    this.Omega.Y = WWMath.Random_Float_float_float(MIN_OMEGA, MAX_OMEGA)
    this.Omega.Z = WWMath.Random_Float_float_float(MIN_OMEGA, MAX_OMEGA)
    this.Phi.X = WWMath.Random_Float_float_float(MIN_PHI, MAX_PHI)
    this.Phi.Y = WWMath.Random_Float_float_float(MIN_PHI, MAX_PHI)
    this.Phi.Z = WWMath.Random_Float_float_float(MIN_PHI, MAX_PHI)
  }

  Timestep(dt: number): void { this.ElapsedTime = fround(this.ElapsedTime + dt) }
  Is_Expired(): boolean { return this.ElapsedTime >= this.Duration }

  /**
   * We want several different sinusiods, each with a different phase shift and frequency.  The frequency is a function of time as well, stretching the sine wave out.
   * These waves are modulated based on the distance from the center of the "shake", the intensity of the shake, and based on the axis being affected.
   *
   * f(t) = intensity(t,pos) * sin( omega(t) * t + phi )
   * intensity(t,pos) = intensity * (radius/distance) * timeremaing/totaltime
   * omega(t) = start_omega + (end_omega - start_omega) * t
   * phi = random(0..start_omega)
   */
  Compute_Rotations(pos: Vector3, set_angles: Vector3): void {
    const { Position, Omega, Phi } = this
    const dx = fround(pos.X - Position.X)
    const dy = fround(pos.Y - Position.Y)
    const dz = fround(pos.Z - Position.Z)
    const len2 = fround(fround(fround(dx * dx) + fround(dy * dy)) + fround(dz * dz))

    if (len2 > fround(this.Radius * this.Radius)) return

    const intensity = fround(
      fround(this.Intensity * fround(1 - fround(WWMath.Sqrt(len2) / this.Radius))) * fround(1 - fround(this.ElapsedTime / this.Duration)),
    )
    for (let i = 0; i < 3; i++) {
      const omega = fround(Omega.at(i) + fround(fround(END_OMEGA - Omega.at(i)) * this.ElapsedTime))
      set_angles.setAt(
        i,
        fround(set_angles.at(i) + fround(fround(AXIS_ROTATION.at(i) * intensity) * WWMath.Sin(fround(fround(omega * this.ElapsedTime) + Phi.at(i))))),
      )

      // Add in additional random fudge.  There seems to be a too mathematical pattern of shake with the above
      const minor_intensity = fround(intensity * 0.5)
      set_angles.X = fround(set_angles.X + WWMath.Random_Float_float_float(-minor_intensity, minor_intensity))
      set_angles.Y = fround(set_angles.Y + WWMath.Random_Float_float_float(-minor_intensity, minor_intensity))
      set_angles.Z = fround(set_angles.Z + WWMath.Random_Float_float_float(-minor_intensity, minor_intensity))
    }
  }
}

/** All of the logic and data needed to implement camera "shakes", which are used to simulate explosions, earthquakes, etc. */
export class CameraShakeSystemClass {
  readonly CameraShakerList: CameraShakeSystemClass_CameraShakerClass[] = []

  destroy(): void { this.CameraShakerList.length = 0 }

  /** Power is in degrees of amplitude. */
  Add_Camera_Shake(position: Vector3, radius = 50, duration = 1.5, power = 1): void {
    power = fround(fround(power * PI) / 180)
    this.CameraShakerList.push(new CameraShakeSystemClass_CameraShakerClass(position, radius, duration, power))
  }

  IsCameraShaking(): boolean { return this.CameraShakerList.length > 0 }

  /** Allow each camera shaker to timestep, and remove those that expired. */
  Timestep(dt: number): void {
    const list = this.CameraShakerList
    let kept = 0
    for (let i = 0; i < list.length; i++) {
      const obj = list[i]!
      obj.Timestep(dt)
      if (!obj.Is_Expired()) list[kept++] = obj
    }
    list.length = kept
  }

  Update_Camera_Shaker(camera_position: Vector3, shaker_angles: Vector3): void {
    // Accumulate the effects of any active camera shakers. The C++ also asks for them between plus and minus AXIS_ROTATION, and does not use the answer.
    shaker_angles.Set(0, 0, 0)
    for (let i = this.CameraShakerList.length - 1; i >= 0; i--) this.CameraShakerList[i]!.Compute_Rotations(camera_position, shaker_angles)
  }
}

export const CameraShakerSystem = new CameraShakeSystemClass()
