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

// Translated to TypeScript and changed: ProjectileStreamUpdate.cpp and ProjectileStreamUpdate.h.

import {
  Coord3D, G, KindOfType, MAX_PROJECTILE_STREAM, type Module, type ModuleData, type NameKeyType, ObjectID, type Ref, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime, type Vector3, type Xfer, ref, refTo,
  RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ProjectileStreamUpdate')

/** Of getAllPoints, which the drawing calls for each picture. */
const delta = new Coord3D()

/** Tracks all projectiles fired so they can be drawn as a stream */
export class ProjectileStreamUpdate extends UpdateModule {
  /** The C++'s constructor sets a local array of this name instead, but new memory is 0 there, which is INVALID_ID. */
  m_projectileIDs = new Int32Array(MAX_PROJECTILE_STREAM)
  m_nextFreeIndex = 0
  m_firstValidIndex = 0
  m_owningObject: ObjectID = ObjectID.INVALID_ID

  /** Need to insert a hole if target changes, so track target ID and target position */
  m_targetObject: ObjectID = ObjectID.INVALID_ID
  m_targetPosition = new Coord3D()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ProjectileStreamUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }

  override update(): UpdateSleepTime {
    this.cullFrontOfList()

    if (this.considerDying()) G.TheGameLogic!.destroyObject(this.getObject())

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** This projectile was just shot, so keep track of it. */
  addProjectile(sourceID: ObjectID, newID: ObjectID, victimID: ObjectID, victimPos: Coord3D | null): void {
    if (this.m_owningObject === ObjectID.INVALID_ID) this.m_owningObject = sourceID

    // Keep track of target, and insert a hole if the target has changed
    if (RTS.GENERALS) {
      // Its stream has no holes.
    } else if (victimID !== ObjectID.INVALID_ID) {
      // Object shot
      if (victimID !== this.m_targetObject) {
        // Changed targets, insert a hole to break the stream
        this.m_projectileIDs[this.m_nextFreeIndex] = ObjectID.INVALID_ID
        this.m_nextFreeIndex = (this.m_nextFreeIndex + 1) % MAX_PROJECTILE_STREAM

        // And mark this as our new target
        this.m_targetObject = victimID
      }

      // Clear position so we know we are an object shot
      this.m_targetPosition.zero()
    } else if (victimPos !== null) {
      if (!this.m_targetPosition.equals(victimPos)) {
        // New position, so insert hole
        this.m_projectileIDs[this.m_nextFreeIndex] = ObjectID.INVALID_ID
        this.m_nextFreeIndex = (this.m_nextFreeIndex + 1) % MAX_PROJECTILE_STREAM

        // And mark this as our new target
        this.m_targetPosition.set(victimPos)
      }

      // Clear object so we know we are a position shot
      this.m_targetObject = ObjectID.INVALID_ID
    }

    // Keep track of the id in a circular array
    this.m_projectileIDs[this.m_nextFreeIndex] = newID
    this.m_nextFreeIndex = (this.m_nextFreeIndex + 1) % MAX_PROJECTILE_STREAM
  }

  cullFrontOfList(): void {
    while (this.m_firstValidIndex !== this.m_nextFreeIndex && G.TheGameLogic!.findObjectByID(this.m_projectileIDs[this.m_firstValidIndex]!) === null) {
      // Chew off the front if they are gone.  Don't chew on the middle, as bad ones there are just a break in the chain
      this.m_firstValidIndex = (this.m_firstValidIndex + 1) % MAX_PROJECTILE_STREAM
    }
  }

  considerDying(): boolean {
    if (this.m_firstValidIndex === this.m_nextFreeIndex && this.m_owningObject !== ObjectID.INVALID_ID) {
      // If I have no projectiles to watch, and my master is dead, then yes, I want to die
      if (G.TheGameLogic!.findObjectByID(this.m_owningObject) === null) return true
    }

    return false
  }

  /** unroll circular array and write down all projectile positions */
  getAllPoints(points: Vector3[], count: Ref<number>): void {
    let pointCount = 0
    let pointIndex = this.m_firstValidIndex

    const obj = G.TheGameLogic!.findObjectByID(this.m_owningObject)

    while (pointIndex !== this.m_nextFreeIndex) {
      // Go through the array I think of as good.  Holes in the middle get 0,0,0.
      const projectile = G.TheGameLogic!.findObjectByID(this.m_projectileIDs[pointIndex]!)
      const point = points[pointCount]!

      if (projectile) {
        const thisPoint = projectile.getPosition()!
        point.X = thisPoint.x
        point.Y = thisPoint.y
        point.Z = thisPoint.z

        // this makes the stream skim along my roof, if I have a roof
        if (obj && obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          const pos = obj.getPosition()!
          const myTop = fround(fround(obj.getGeometryInfo().getMaxHeightAbovePosition() + pos.z) + 0.5)
          delta.x = fround(pos.x - point.X)
          delta.y = fround(pos.y - point.Y)
          delta.z = 0
          if (delta.length() <= fround(obj.getGeometryInfo().getMajorRadius() * 1.5)) point.Z = Math.max(point.Z, myTop)
        }
      } else {
        point.X = 0
        point.Y = 0
        point.Z = 0
      }

      pointIndex = (pointIndex + 1) % MAX_PROJECTILE_STREAM
      pointCount++
    }

    count.value = pointCount
  }

  /** I need to exist at the place I want to draw since only (near) on screen Drawables get updated */
  setPosition(newPosition: Coord3D | null): void {
    const me = this.getObject()!
    me.setPosition(newPosition)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUser(this.m_projectileIDs, 4 * MAX_PROJECTILE_STREAM)
    xfer.xferInt(refTo(this, 'm_nextFreeIndex'))
    xfer.xferInt(refTo(this, 'm_firstValidIndex'))
    xfer.xferObjectID(refTo(this, 'm_owningObject'))

    if (version.value >= 2) {
      xfer.xferObjectID(refTo(this, 'm_targetObject'))
      xfer.xferCoord3D(this.m_targetPosition)
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
