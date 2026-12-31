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


// Translated to TypeScript and changed: CaveSystem.cpp and CaveSystem.h.

import { ref, type Snapshot, SubsystemInterface, TunnelTracker, type Xfer, XferMode } from './all.ts'

/**
 * System responsible for keeping track of all cave systems on the map.
 *
 * The C++ compares its signed index with an unsigned size, so an index below 0 is one far behind the end: that is the `>>> 0`.
 */
export class CaveSystem extends SubsystemInterface implements Snapshot {
  /** The indexes are known by others, so it can have nulls in it to keep position. */
  m_tunnelTrackerVector: (TunnelTracker | null)[] = []

  override destroy(): void {
    super.destroy()
  }

  override init(): void {}

  override reset(): void {
    for (const currentTracker of this.m_tunnelTrackerVector) {
      if (currentTracker) currentTracker.destroy()
    }
    this.m_tunnelTrackerVector.length = 0
  }

  override update(): void {}

  /** When I grant permission, you need to do it.  ie call Unregister and then re-register with the new number */
  canSwitchIndexToIndex(oldIndex: number, newIndex: number): boolean {
    if (this.m_tunnelTrackerVector.length > oldIndex >>> 0) {
      const oldTracker = this.m_tunnelTrackerVector[oldIndex]!
      if (oldTracker && oldTracker.getContainCount() > 0) return false // You can't switch a connection if one of the two is non empty
    }
    if (this.m_tunnelTrackerVector.length > newIndex >>> 0) {
      const newTracker = this.m_tunnelTrackerVector[newIndex]!
      if (newTracker && newTracker.getContainCount() > 0) return false // You can't switch a connection if one of the two is non empty
    }

    // Both are either empty or non-existent, so go ahead.
    // (Remember non-exist is only a valid case because you are going to do the switch now.)

    return true
  }

  /** All Caves are born with a default index, which could be new */
  registerNewCave(theIndex: number): void {
    let needToCreate = false
    if (theIndex >>> 0 >= this.m_tunnelTrackerVector.length) {
      // You are new and off the edge, so I will fill nulls up to you and then make a newTracker at that spot
      while (theIndex >>> 0 >= this.m_tunnelTrackerVector.length) this.m_tunnelTrackerVector.push(null)

      needToCreate = true
    } else {
      // else you either exist or have existed, so I will either let things be or re-create that slot
      if (this.m_tunnelTrackerVector[theIndex] === null) needToCreate = true
    }

    if (needToCreate) this.m_tunnelTrackerVector[theIndex] = new TunnelTracker()
  }

  unregisterCave(theIndex: number): void {
    // Doesn't need to do a thing.  ContainModule logic knows how to say goodbye, and a TunnelTracker
    // knows how to exist while having no entry points.
  }

  getTunnelTrackerForCaveIndex(theIndex: number): TunnelTracker | null {
    let theTracker: TunnelTracker | null = null
    if (theIndex >>> 0 < this.m_tunnelTrackerVector.length) {
      theTracker = this.m_tunnelTrackerVector[theIndex]!
    }

    return theTracker
  }

  crc(xfer: Xfer): void {}

  /**
   * Version Info
   * 1: Initial version
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // tunnel tracker size and data
    const count = ref(this.m_tunnelTrackerVector.length)
    xfer.xferUnsignedShort(count)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // A null in the list stops the saving, as in the original.
      for (const tracker of this.m_tunnelTrackerVector) xfer.xferSnapshot(tracker)
    } else {
      // the list must be empty now
      if (this.m_tunnelTrackerVector.length !== 0) throw new Error('SC_INVALID_DATA')

      // read each item
      for (let i = 0; i < count.value; ++i) {
        const tracker = new TunnelTracker()
        xfer.xferSnapshot(tracker)
        this.m_tunnelTrackerVector.push(tracker)
      }
    }
  }

  loadPostProcess(): void {}
}
