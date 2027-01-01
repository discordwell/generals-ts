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

// Translated to TypeScript and changed: Thing.h and Thing.cpp.

import { Coord3D, Cos, type Drawable, G, type KindOfMaskType, KindOfType, Matrix3D, type Object, Sin, type ThingTemplate, Thing_VALID_ALTITUDE_SEALEVEL, Thing_VALID_ALTITUDE_TERRAIN, Thing_VALID_DIRVECTOR, Vector3, normalizeAngle, realRef } from './all.ts'

const fround = Math.fround

/** they will check for null and return null in these cases. */
export const AsObject = (thing: Thing | null): Object | null => (thing ? thing.asObjectMeth() : null)
export const AsDrawable = (thing: Thing | null): Drawable | null => (thing ? thing.asDrawableMeth() : null)

/** Where a thing was before it moved. An object that moves also moves its drawable and what it contains, so each level of these calls has an entry of its own. */
interface Old {
  readonly pos: Coord3D
  readonly mtx: Matrix3D
}
const olds: Old[] = []
let depth = 0

function remember(pos: Coord3D, mtx: Matrix3D): Old {
  const old = (olds[depth++] ??= { pos: new Coord3D(), mtx: new Matrix3D() })
  old.pos.set(pos)
  old.mtx.set(mtx)
  return old
}

const mtx = new Matrix3D()
const pos = new Coord3D()
const u = new Coord3D()
const x = new Coord3D()
const y = new Coord3D()
const z = new Coord3D()
const vector = new Vector3()
const vectorOut = new Vector3()
const waterZ = realRef()

/** A thing is the common base class for objects and drawables. */
export abstract class Thing {
  /** reference back to template database. Read it with getTemplate(), which gives the last override. */
  m_template: ThingTemplate | null = null
  /** the 3D orientation and position of this Thing. The other fields are values that are cached from it. */
  m_transform: Matrix3D = new Matrix3D()
  m_cachedPos: Coord3D = new Coord3D()
  m_cachedAngle: number = 0
  /** unit direction vector */
  m_cachedDirVector: Coord3D = new Coord3D()
  m_cachedAltitudeAboveTerrain: number = 0
  m_cachedAltitudeAboveTerrainOrWater: number = 0
  m_cacheFlags: number = 0
  // Not in the C++: the two numbers of the matrix from which m_cachedAngle comes, or Infinity. Physics give a new matrix in each frame, and mostly it is not turned.
  private m_angleX: number = Infinity
  private m_angleY: number = Infinity

  constructor(thingTemplate: ThingTemplate | null) {
    // cannot create thing without template
    if (thingTemplate === null) return

    this.m_template = thingTemplate
    this.m_transform.Make_Identity()
    this.m_cachedPos.zero()
    this.m_cachedAngle = 0
    this.m_cachedDirVector.zero()
    this.m_cachedAltitudeAboveTerrain = 0
    this.m_cachedAltitudeAboveTerrainOrWater = 0
    this.m_cacheFlags = 0
  }

  destroy(): void {}

  getTemplate(): ThingTemplate | null { return this.m_template && (this.m_template.getFinalOverride() as ThingTemplate) }

  getPosition(): Coord3D { return this.m_cachedPos }
  getOrientation(): number { return this.m_cachedAngle }

  getUnitDirectionVector2D(): Coord3D {
    if (!(this.m_cacheFlags & Thing_VALID_DIRVECTOR)) {
      const angle = this.getOrientation()
      this.m_cachedDirVector.x = Cos(angle)
      this.m_cachedDirVector.y = Sin(angle)
      this.m_cachedDirVector.z = 0
      this.m_cacheFlags |= Thing_VALID_DIRVECTOR
    }

    return this.m_cachedDirVector
  }

  getUnitDirectionVector2D_Coord3D(dir: Coord3D): void {
    dir.set(this.getUnitDirectionVector2D())
  }

  getUnitDirectionVector3D(dir: Coord3D): void {
    const vdir = this.m_transform.Get_X_Vector(vector)
    vdir.Normalize()
    dir.x = vdir.X
    dir.y = vdir.Y
    dir.z = vdir.Z
  }

  /** the nice thing about this is that we don't have to recalc out cached terrain stuff. */
  setPositionZ(z: number): void {
    if (!this.getTemplate()!.isKindOf(KindOfType.KINDOF_STICK_TO_TERRAIN_SLOPE)) {
      const oldAngle = this.m_cachedAngle
      const old = remember(this.m_cachedPos, this.m_transform)

      this.m_transform.Set_Z_Translation(z)
      this.m_cachedPos.z = z

      if (this.m_cacheFlags & Thing_VALID_ALTITUDE_TERRAIN) {
        this.m_cachedAltitudeAboveTerrain = fround(this.m_cachedAltitudeAboveTerrain + fround(z - old.pos.z))
      }
      if (this.m_cacheFlags & Thing_VALID_ALTITUDE_SEALEVEL) {
        this.m_cachedAltitudeAboveTerrainOrWater = fround(this.m_cachedAltitudeAboveTerrainOrWater + fround(z - old.pos.z))
      }

      this.reactToTransformChange(old.mtx, old.pos, oldAngle)
      depth--
    } else {
      const stickToGround = true // yes, set the "z" pos
      pos.set(this.m_cachedPos)
      pos.z = z
      G.TheTerrainLogic!.alignOnTerrain(this.getOrientation(), pos, stickToGround, mtx)
      this.setTransformMatrix(mtx)
    }
  }

  setPosition(pos: Coord3D | null): void {
    if (!this.getTemplate()!.isKindOf(KindOfType.KINDOF_STICK_TO_TERRAIN_SLOPE)) {
      const oldAngle = this.m_cachedAngle
      const old = remember(this.m_cachedPos, this.m_transform)

      this.m_transform.Set_X_Translation(pos!.x)
      this.m_transform.Set_Y_Translation(pos!.y)
      this.m_transform.Set_Z_Translation(pos!.z)
      this.m_cachedPos.set(pos!)
      this.m_cacheFlags &= ~(Thing_VALID_ALTITUDE_TERRAIN | Thing_VALID_ALTITUDE_SEALEVEL) // but don't clear the dir flags.

      this.reactToTransformChange(old.mtx, old.pos, oldAngle)
      depth--
    } else {
      const stickToGround = true // yes, set the "z" pos
      G.TheTerrainLogic!.alignOnTerrain(this.getOrientation(), pos!, stickToGround, mtx)
      this.setTransformMatrix(mtx)
    }
  }

  /**
   * setOrientation always forces us straight up in the Z axis, or aligned with the terrain if we have the magic flag set.
   * don't want this? call setTransformMatrix instead.
   */
  setOrientation(angle: number): void {
    const oldAngle = this.m_cachedAngle
    const old = remember(this.m_cachedPos, this.m_transform)

    pos.x = this.m_transform.Get_X_Translation()
    pos.y = this.m_transform.Get_Y_Translation()
    pos.z = this.m_transform.Get_Z_Translation()
    if (this.getTemplate()!.isKindOf(KindOfType.KINDOF_STICK_TO_TERRAIN_SLOPE)) {
      const stickToGround = true // yes, set the "z" pos
      G.TheTerrainLogic!.alignOnTerrain(angle, pos, stickToGround, this.m_transform)
    } else {
      z.x = 0
      z.y = 0
      z.z = 1

      u.x = Cos(angle)
      u.y = Sin(angle)
      u.z = 0

      Coord3D.crossProduct(z, u, y)
      Coord3D.crossProduct(y, z, x)

      this.m_transform.Set(
        x.x, y.x, z.x, pos.x,
        x.y, y.y, z.y, pos.y,
        x.z, y.z, z.z, pos.z,
      )
    }

    this.m_cachedAngle = normalizeAngle(angle)
    this.m_angleX = Infinity
    this.m_cachedPos.set(pos)
    this.m_cacheFlags &= ~Thing_VALID_DIRVECTOR // but don't clear the altitude flags.

    this.reactToTransformChange(old.mtx, old.pos, oldAngle)
    depth--
  }

  /** Set the world transformation matrix */
  setTransformMatrix(mx: Matrix3D | null): void {
    const oldAngle = this.m_cachedAngle
    const old = remember(this.m_cachedPos, this.m_transform)

    this.m_transform.set(mx!)
    this.m_cachedPos.x = this.m_transform.Get_X_Translation()
    this.m_cachedPos.y = this.m_transform.Get_Y_Translation()
    this.m_cachedPos.z = this.m_transform.Get_Z_Translation()
    const x = this.m_transform.Row[0]!, y = this.m_transform.Row[4]!
    if (x === this.m_angleX && y === this.m_angleY && y !== 0) this.m_cacheFlags &= Thing_VALID_DIRVECTOR // 0 has a sign, which counts for the angle.
    else {
      this.m_cachedAngle = this.m_transform.Get_Z_Rotation()
      this.m_angleX = x
      this.m_angleY = y
      this.m_cacheFlags = 0
    }

    this.reactToTransformChange(old.mtx, old.pos, oldAngle)
    depth--
  }

  /** Where it stands by now, and nobody is told: not in the C++, for whom another one moves (src/rust/lent.ts). */
  standAt(mx: Matrix3D): void {
    this.m_transform.set(mx)
    this.m_cachedPos.x = mx.Row[3]!
    this.m_cachedPos.y = mx.Row[7]!
    this.m_cachedPos.z = mx.Row[11]!
    const x = mx.Row[0]!, y = mx.Row[4]!
    if (x !== this.m_angleX || y !== this.m_angleY || y === 0) {
      this.m_cachedAngle = mx.Get_Z_Rotation()
      this.m_angleX = x
      this.m_angleY = y
      this.m_cacheFlags = 0
    } else this.m_cacheFlags &= Thing_VALID_DIRVECTOR
  }

  /** return the world transformation matrix */
  getTransformMatrix(): Matrix3D { return this.m_transform }

  isKindOf(t: KindOfType): boolean { return this.getTemplate()!.isKindOf(t) }

  isKindOfMulti(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): boolean { return this.getTemplate()!.isKindOfMulti(mustBeSet, mustBeClear) }

  isAnyKindOf(anyKindOf: KindOfMaskType): boolean { return this.getTemplate()!.isAnyKindOf(anyKindOf) }

  /** Virtual method since objects can be on bridges and need to calculate height above terrain differently. Doesn't use cache. */
  calculateHeightAboveTerrain(): number {
    const pos = this.getPosition()
    const terrainZ = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    const myZ = pos.z
    return fround(myZ - terrainZ)
  }

  getHeightAboveTerrain(): number {
    if (!(this.m_cacheFlags & Thing_VALID_ALTITUDE_TERRAIN)) {
      this.m_cachedAltitudeAboveTerrain = this.calculateHeightAboveTerrain()
      this.m_cacheFlags |= Thing_VALID_ALTITUDE_TERRAIN
    }
    return this.m_cachedAltitudeAboveTerrain
  }

  getHeightAboveTerrainOrWater(): number {
    if (!(this.m_cacheFlags & Thing_VALID_ALTITUDE_SEALEVEL)) {
      const pos = this.getPosition()
      if (G.TheTerrainLogic!.isUnderwater(pos.x, pos.y, waterZ)) {
        this.m_cachedAltitudeAboveTerrainOrWater = fround(pos.z - waterZ.value)
      } else {
        this.m_cachedAltitudeAboveTerrainOrWater = this.getHeightAboveTerrain()
      }
      this.m_cacheFlags |= Thing_VALID_ALTITUDE_SEALEVEL
    }
    return this.m_cachedAltitudeAboveTerrainOrWater
  }

  isAboveTerrain(): boolean { return this.getHeightAboveTerrain() > 0 }
  isAboveTerrainOrWater(): boolean { return this.getHeightAboveTerrainOrWater() > 0 }

  /** If we treat this as airborne, then they slide down slopes. This checks whether they are high enough that we should let them act like they're flying. jba. */
  isSignificantlyAboveTerrain(): boolean {
    // If it's high enough that it will take more than 3 frames to return to the ground, then it's significantly airborne.  jba
    return this.getHeightAboveTerrain() > fround(-(3 * 3) * G.TheWritableGlobalData!.m_gravity)
  }

  convertBonePosToWorldPos(bonePos: Coord3D | null, boneTransform: Matrix3D | null, worldPos: Coord3D | null, worldTransform: Matrix3D | null): void {
    if (worldTransform) {
      worldTransform.mul(this.m_transform, boneTransform!)
    }
    if (worldPos) {
      vector.X = bonePos!.x
      vector.Y = bonePos!.y
      vector.Z = bonePos!.z
      Matrix3D.Transform_Vector(this.m_transform, vector, vector)
      worldPos.x = vector.X
      worldPos.y = vector.Y
      worldPos.z = vector.Z
    }
  }

  /** Push the 'in' parameter through our transformation matrix and store in 'out' */
  transformPoint(in_: Coord3D | null, out: Coord3D | null): void {
    if (in_ === null || out === null) return

    vector.X = in_.x
    vector.Y = in_.y
    vector.Z = in_.z

    Matrix3D.Transform_Vector(this.m_transform, vector, vectorOut)

    out.x = vectorOut.X
    out.y = vectorOut.Y
    out.z = vectorOut.Z
  }

  asObjectMeth(): Object | null { return null }
  asDrawableMeth(): Drawable | null { return null }

  /** What it is given is good only until it returns. */
  abstract reactToTransformChange(oldMtx: Matrix3D, oldPos: Coord3D, oldAngle: number): void
}
