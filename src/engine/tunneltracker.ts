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

// Translated to TypeScript and changed: TunnelTracker.cpp and TunnelTracker.h.

import { DamageInfo, DamageType, DeathType, G, KindOfType, LOGICFRAMES_PER_SECOND, type Object, ObjectID, ObjectStatusTypes, Snapshot, type Xfer, XferMode, ref, refTo } from './all.ts'

const fround = Math.fround

const healInfo = new DamageInfo()

/**
 * The part of a Player's brain that holds the communal Passenger list of all tunnels.
 * This has a similar interface to a ContainModule, naturally, but players can't have modules.
 */
export class TunnelTracker extends Snapshot {
  m_tunnelIDs: ObjectID[] = [] // I have to try to keep track of these because Caves need to iterate on them.
  m_containList: (Object | null)[] = [] // the contained object pointers list. Others hold it too: change it in place
  m_xferContainList: ObjectID[] = [] // for loading of m_containList during post processing
  m_containListSize = 0 // size of the contain list
  m_tunnelCount = 0 // How many tunnels have registered so we know when we should kill our contain list
  m_curNemesisID: ObjectID = ObjectID.INVALID_ID // If we have team(s) guarding a tunnel network system, this is one of the current targets.
  m_nemesisTimestamp = 0 // We only keep nemesis for a couple of seconds.

  constructor() {
    super()
  }

  override destroy(): void {
    this.m_tunnelIDs.length = 0
    super.destroy()
  }

  /** Goes on to the next one also when the callback takes the current one out of the list. If the next one himself has gone, the walk ends: the C++ reads memory there that it has freed. */
  iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void {
    const list = this.m_containList
    const step = reverse ? -1 : 1
    let i = reverse ? list.length - 1 : 0
    while (i >= 0 && i < list.length) {
      const next = list[i + step]
      func!(list[i], userData)
      if (!next) return
      i = list[i + step] === next ? i + step : list.indexOf(next)
    }
  }

  getContainCount(): number { return this.m_containListSize >>> 0 }

  getContainMax(): number { return G.TheWritableGlobalData!.m_maxTunnelCapacity }

  getContainedItemsList(): (Object | null)[] | null { return this.m_containList }

  /** The reference's own, against a crash: whoever kills or removes everybody takes the list first. The two arrays exchange what is in them. */
  swapContainedItemsList(newList: (Object | null)[]): void {
    newList.push(...this.m_containList.splice(0, this.m_containList.length, ...newList.splice(0)))
    this.m_containListSize = this.m_containList.length
  }

  updateNemesis(target: Object | null): void {
    if (this.getCurNemesis() === null) {
      if (target) {
        if (
          target.isKindOf(KindOfType.KINDOF_VEHICLE) || target.isKindOf(KindOfType.KINDOF_STRUCTURE) ||
          target.isKindOf(KindOfType.KINDOF_INFANTRY) || target.isKindOf(KindOfType.KINDOF_AIRCRAFT)
        ) {
          this.m_curNemesisID = target.getID()
          this.m_nemesisTimestamp = G.TheGameLogic!.getFrame()
        }
      }
    } else if (this.getCurNemesis() === target) {
      this.m_nemesisTimestamp = G.TheGameLogic!.getFrame()
    }
  }

  getCurNemesis(): Object | null {
    if (this.m_curNemesisID === ObjectID.INVALID_ID) return null
    if ((this.m_nemesisTimestamp + 4 * LOGICFRAMES_PER_SECOND) >>> 0 < G.TheGameLogic!.getFrame()) {
      this.m_curNemesisID = ObjectID.INVALID_ID
      return null
    }
    let target = G.TheGameLogic!.findObjectByID(this.m_curNemesisID)
    if (target) {
      //If the enemy unit is stealthed and not detected, then we can't attack it!
      if (
        target.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
        !target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
      ) target = null
    }
    if (target && target.isEffectivelyDead()) target = null
    if (target === null) this.m_curNemesisID = ObjectID.INVALID_ID
    return target
  }

  isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    //October 11, 2002 -- Kris : Dustin wants ALL units to be able to use tunnels!
    // srj sez: um, except aircraft.
    if (obj && !obj.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
      if (checkCapacity) {
        const containMax = this.getContainMax()
        const containCount = this.getContainCount() | 0
        return containCount < containMax
      }
      return true
    }
    return false
  }

  /** add 'obj' to contain list */
  addToContainList(obj: Object | null): void {
    this.m_containList.push(obj)
    ++this.m_containListSize
  }

  /** remove 'obj' from contain list */
  removeFromContain(obj: Object | null, _exposeStealthUnits = false): void {
    const it = this.m_containList.indexOf(obj)
    if (it !== -1) {
      this.m_containList.splice(it, 1)
      --this.m_containListSize
    }
  }

  /** Is this thing inside? */
  isInContainer(obj: Object | null): boolean { return this.m_containList.includes(obj) }

  /** A tunnel was made */
  onTunnelCreated(newTunnel: Object | null): void {
    this.m_tunnelCount = (this.m_tunnelCount + 1) >>> 0
    this.m_tunnelIDs.push(newTunnel!.getID())
  }

  /** A tunnel was destroyed */
  onTunnelDestroyed(deadTunnel: Object | null): void {
    this.m_tunnelCount = (this.m_tunnelCount - 1) >>> 0
    const deadID = deadTunnel!.getID()
    for (let i = this.m_tunnelIDs.indexOf(deadID); i !== -1; i = this.m_tunnelIDs.indexOf(deadID)) this.m_tunnelIDs.splice(i, 1)

    if (this.m_tunnelCount === 0) {
      // Kill everyone in our contain list.  Cave in!
      this.iterateContained(TunnelTracker.destroyObject, null, false)
      this.m_containList.length = 0
      this.m_containListSize = 0
    } else {
      // The count can differ from the list. The original then reads the front of an empty list; null is what the reference expects there.
      const validTunnel = this.m_tunnelIDs.length === 0 ? null : G.TheGameLogic!.findObjectByID(this.m_tunnelIDs[0]!)
      // Otherwise, make sure nobody inside remembers the dead tunnel as the one they entered
      // (scripts need to use so there must be something valid here)
      for (const obj of this.m_containList) if (obj!.getContainedBy() === deadTunnel) obj!.onContainedBy(validTunnel)
    }
  }

  /** Callback for Iterate Contained system */
  static destroyObject(obj: Object | null, _userData?: unknown): void {
    // Now that tunnels consider ContainedBy to be "the tunnel you entered", I need to say goodbye
    // like other contain types so they don't look us up on their deletion and crash
    obj!.onRemovedFrom(obj!.getContainedBy())
    G.TheGameLogic!.destroyObject(obj)
  }

  /** heal all the objects within the tunnel system using the iterateContained function */
  healObjects(frames: number): void {
    this.iterateContained(TunnelTracker.healObject, frames, false)
  }

  /** heal one object within the tunnel network system */
  static healObject(obj: Object | null, framesForFullHeal: number): void {
    // setup the healing damageInfo structure with all but the amount
    healInfo.in.m_damageType = DamageType.DAMAGE_HEALING
    healInfo.in.m_deathType = DeathType.DEATH_NONE
    healInfo.out.m_actualDamageDealt = 0
    healInfo.out.m_actualDamageClipped = 0
    healInfo.out.m_noEffect = false

    // get body module of the thing to heal
    const body = obj!.getBodyModule()!

    // if we've been in here long enough ... set our health to max
    if (fround((G.TheGameLogic!.getFrame() - obj!.getContainedByFrame()) >>> 0) >= framesForFullHeal) {
      // set the amount to max just to be sure we're at the top
      healInfo.in.m_amount = body.getMaxHealth()

      // set max health
      body.attemptHealing(healInfo)
    } else {
      //
      // given the *whole* time it would take to heal this object, lets pretend that the
      // object is at zero health ... and give it a sliver of health as if it were at 0 health
      // and would be fully healed at 'framesForFullHeal'
      //
      healInfo.in.m_amount = fround(body.getMaxHealth() / framesForFullHeal)

      // do the healing
      body.attemptHealing(healInfo)
    }
  }

  /** TunnelContains are allowed to ask if they are the last one ahead of deletion time */
  friend_getTunnelCount(): number { return this.m_tunnelCount }

  getContainerList(): ObjectID[] | null { return this.m_tunnelIDs }

  override crc(_xfer: Xfer): void {}

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // tunnel object id list
    xfer.xferSTLObjectIDList(this.m_tunnelIDs)

    // contain list count
    xfer.xferInt(refTo(this, 'm_containListSize'))

    // contain list data
    const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_containList) {
        objectID.value = it!.getID()
        xfer.xferObjectID(objectID)
      }
    } else {
      for (let i = 0; i < this.m_containListSize; ++i) {
        xfer.xferObjectID(objectID)
        this.m_xferContainList.push(objectID.value)
      }
    }

    // tunnel count
    xfer.xferUnsignedInt(refTo(this, 'm_tunnelCount'))
  }

  /** Load post process */
  override loadPostProcess(): void {
    // sanity, the contain list should be empty until we post process the id list
    if (this.m_containList.length !== 0) throw new Error('SC_INVALID_DATA')

    // translate each object ids on the xferContainList into real object pointers in the contain list
    for (const it of this.m_xferContainList) {
      const obj = G.TheGameLogic!.findObjectByID(it)
      if (obj === null) throw new Error('SC_INVALID_DATA')

      // push on the back of the contain list
      this.m_containList.push(obj)

      // Crap.  This is in OpenContain as a fix, but not here.
      // remove object from its group (if any)
      obj.leaveGroup()

      // remove rider from partition manager
      G.ThePartitionManager!.unRegisterObject(obj)

      // hide the drawable associated with rider
      if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(true)

      // remove object from pathfind map
      if (G.TheAI) G.TheAI.pathfinder()!.removeObjectFromPathfindMap(obj)
    }

    // we're done with the xfer contain list now
    this.m_xferContainList.length = 0
  }
}
