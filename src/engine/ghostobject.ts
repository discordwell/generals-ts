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

// Translated to TypeScript and changed: GhostObject.cpp and GhostObject.h, with GhostObjectManagerDummy of the reference.

import { Coord3D, G, GeometryType, type Object, ObjectID, type PartitionData, Snapshot, type Xfer, XferMode, XferType, ref, refTo } from './all.ts'

/** Placeholder for objects that have been deleted but need to be maintained because a player can see them fogged. */
export abstract class GhostObject extends Snapshot {
  /** object which we are ghosting */
  m_parentObject: Object | null = null
  /** The constructor of the C++ does not set it. */
  m_parentGeometryType: GeometryType = 0 as GeometryType
  m_parentGeometryIsSmall: boolean = false
  m_parentGeometryMajorRadius: number = 0
  m_parentGeometryminorRadius: number = 0
  m_parentAngle: number = 0
  m_parentPosition: Coord3D = new Coord3D()
  /** our PartitionData */
  m_partitionData: PartitionData | null = null

  constructor() {
    super()
    this.m_parentPosition.zero()
  }

  override destroy(): void {
    super.destroy()
  }

  abstract snapShot(playerIndex: number): void
  abstract updateParentObject(object: Object | null, mod: PartitionData | null): void
  abstract freeSnapShot(playerIndex: number): void

  friend_getPartitionData(): PartitionData | null { return this.m_partitionData }
  getGeometryType(): GeometryType { return this.m_parentGeometryType }
  getGeometrySmall(): boolean { return this.m_parentGeometryIsSmall }
  getGeometryMajorRadius(): number { return this.m_parentGeometryMajorRadius }
  getGeometryMinorRadius(): number { return this.m_parentGeometryminorRadius }
  getParentAngle(): number { return this.m_parentAngle }
  getParentPosition(): Coord3D { return this.m_parentPosition }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // parent object
    const parentObjectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (this.m_parentObject) parentObjectID.value = this.m_parentObject.getID()
    xfer.xferObjectID(parentObjectID)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // tie up parent object pointer
      this.m_parentObject = G.TheGameLogic!.findObjectByID(parentObjectID.value)

      // sanity
      if (parentObjectID.value !== ObjectID.INVALID_ID && this.m_parentObject === null) {
        throw new Error('INI_INVALID_DATA: GhostObject::xfer - Unable to connect m_parentObject')
      }
    }

    // parent geometry type
    xfer.xferUser_Ref(refTo(this, 'm_parentGeometryType'), XferType.Enum)

    // parent geometry is small
    xfer.xferBool(refTo(this, 'm_parentGeometryIsSmall'))

    // parent geometry major radius
    xfer.xferReal(refTo(this, 'm_parentGeometryMajorRadius'))

    // parent geometry minor radius
    xfer.xferReal(refTo(this, 'm_parentGeometryminorRadius'))

    // parent angle
    xfer.xferReal(refTo(this, 'm_parentAngle'))

    // parent position
    xfer.xferCoord3D(this.m_parentPosition)
  }

  override loadPostProcess(): void {}
}

export class GhostObjectManager extends Snapshot {
  m_localPlayer: number = 0
  m_lockGhostObjects: boolean = false
  /** used to lock the ghost object system during a save/load */
  m_saveLockGhostObjects: boolean = false

  constructor() {
    super()
  }

  override destroy(): void {
    super.destroy()
  }

  reset(): void {}

  addGhostObject(object: Object | null, pd: PartitionData | null): GhostObject | null {
    return null
  }

  removeGhostObject(mod: GhostObject | null): void {}

  setLocalPlayerIndex(index: number): void { this.m_localPlayer = index }
  getLocalPlayerIndex(): number { return this.m_localPlayer }

  updateOrphanedObjects(playerIndexList: readonly number[] | null, numNonLocalPlayers: number): void {}

  /** saves data needed to later rebuild partition manager data. */
  releasePartitionData(): void {}
  /** restores ghost objects into the partition manager. */
  restorePartitionData(): void {}

  /** temporary lock on creating new ghost objects. Only used by map border resizing! */
  lockGhostObjects(enableLock: boolean): void { this.m_lockGhostObjects = enableLock }
  saveLockGhostObjects(enableLock: boolean): void { this.m_saveLockGhostObjects = enableLock }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // local player
    xfer.xferInt(refTo(this, 'm_localPlayer'))
  }

  override loadPostProcess(): void {}
}

/** Of the reference: a GhostObjectManager that does nothing, for a run without a screen. In Electronic Arts' code the base class does nothing already, and only the device's heir has ghosts. */
export class GhostObjectManagerDummy extends GhostObjectManager {
  override isXferEnabled(): boolean { return false }
}
