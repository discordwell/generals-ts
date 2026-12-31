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

// Translated to TypeScript and changed: RayEffect.h and RayEffect.cpp.

import { Coord3D, type Drawable, RayEffectSystem_MAX_RAY_EFFECTS, SubsystemInterface } from './all.ts'

/** Data the ray effect system keeps for an entry */
export class RayEffectData {
  draw: Drawable | null = null
  /** start location for ray */
  startLoc: Coord3D = new Coord3D()
  /** end location for ray */
  endLoc: Coord3D = new Coord3D()

  set(that: RayEffectData): this {
    this.draw = that.draw
    this.startLoc.set(that.startLoc)
    this.endLoc.set(that.endLoc)
    return this
  }
}

/** This class maintains all the ray effects visible in the world */
export class RayEffectSystem extends SubsystemInterface {
  /** all the ray effects */
  m_effectData: RayEffectData[] = Array.from({ length: RayEffectSystem_MAX_RAY_EFFECTS }, () => new RayEffectData())

  constructor() {
    super()
    RayEffectSystem.prototype.init.call(this)
  }

  override init(): void {
    for (let i = 0; i < RayEffectSystem_MAX_RAY_EFFECTS; i++) {
      const effectData = this.m_effectData[i]!
      effectData.draw = null
      effectData.startLoc.zero()
      effectData.endLoc.zero()
    }
  }

  override reset(): void {
    // nothing dynamic going on here, just initialize it
    this.init()
  }

  override update(): void {}

  /** add a ray effect entry for this drawable */
  addRayEffect(draw: Drawable | null, startLoc: Coord3D | null, endLoc: Coord3D | null): void {
    let effectData: RayEffectData | null = null

    // sanity
    if (draw === null || startLoc === null || endLoc === null) return

    // search for a free effect slot
    for (let i = 0; i < RayEffectSystem_MAX_RAY_EFFECTS; i++) {
      if (this.m_effectData[i]!.draw === null) {
        effectData = this.m_effectData[i]!
        break
      }
    }

    // if no free slots we can't do it
    if (effectData === null) return

    // add the data to the entry
    effectData.draw = draw
    effectData.startLoc.set(startLoc)
    effectData.endLoc.set(endLoc)
  }

  /** given a drawable, remove its effect from the system */
  deleteRayEffect(draw: Drawable | null): void {
    // sanity
    if (draw === null) return

    // find the effect entry
    const effectData = this.findEntry(draw)
    // remove the data for this entry
    if (effectData) effectData.draw = null
  }

  /** given a drawable, if it is in the ray effect system list retrieve the ray effect data for its entry */
  getRayEffectData(draw: Drawable | null, effectData: RayEffectData | null): void {
    // sanity
    if (draw === null || effectData === null) return

    // find the effect data entry
    const entry = this.findEntry(draw)
    // data has been found, copy to parameter
    if (entry) effectData.set(entry)
  }

  /** find an effect data entry based on the drawable */
  findEntry(draw: Drawable | null): RayEffectData | null {
    // find the matching effect data entry
    for (let i = 0; i < RayEffectSystem_MAX_RAY_EFFECTS; i++) {
      if (this.m_effectData[i]!.draw === draw) return this.m_effectData[i]!
    }

    return null
  }
}
