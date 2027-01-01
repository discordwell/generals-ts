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

// Translated to TypeScript and changed: Squad.h and Squad.cpp.

import { AIGroup, G, Object, ObjectID, Snapshot, Team, Xfer, XferMode, ref } from './all.ts'

/** So many may stand in a squad before anybody looks who is there twice. */
const MANY = 1000

export class Squad extends Snapshot {
  m_objectIDs: ObjectID[] = []

  /** The last list that was asked for. getAllObjects and getLiveObjects give this one and not a copy. */
  m_objectsCached: Object[] = []

  addObject(objectToAdd: Object | null): void {
    if (objectToAdd) this.m_objectIDs.push(objectToAdd.getID())
  }

  addObjectID(objectID: ObjectID): void {
    this.m_objectIDs.push(objectID)
  }

  removeObject(objectToRemove: Object | null): void {
    if (objectToRemove) {
      const it = this.m_objectIDs.indexOf(objectToRemove.getID())
      if (it !== -1) this.m_objectIDs.splice(it, 1)
    }
  }

  /** Not in the C++: several at once. */
  removeObjectIDs(ids: ReadonlySet<ObjectID>): void {
    this.m_objectIDs = this.m_objectIDs.filter(id => !ids.has(id))
  }

  /** Not in the C++: each only where it stands last, which is what a group makes of the list anyway. What a player has chosen comes from anybody, and with the same ones in every order it would grow for ever. */
  forgetTwice(): void {
    if (this.m_objectIDs.length <= MANY) return
    const last = new Map(this.m_objectIDs.map((id, i) => [id, i]))
    if (last.size < this.m_objectIDs.length) this.m_objectIDs = this.m_objectIDs.filter((id, i) => last.get(id) === i)
  }

  /** Remove all objects from this squad. */
  clearSquad(): void {
    this.m_objectIDs.length = 0
    this.m_objectsCached.length = 0
  }

  /** Get all objects on the list that haven't been deleted. Clears away dead objects here too. */
  getAllObjects(): Object[] {
    this.m_objectsCached.length = 0
    let kept = 0
    for (const id of this.m_objectIDs) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj) {
        this.m_objectsCached.push(obj)
        this.m_objectIDs[kept++] = id
      }
    }
    this.m_objectIDs.length = kept

    return this.m_objectsCached
  }

  /** Get all objects that are selectable. */
  getLiveObjects(): Object[] {
    // first get all the objects.
    // cheat, since we are a member function, and just use m_objectsCached
    this.getAllObjects()
    let kept = 0
    for (const obj of this.m_objectsCached) {
      if (obj.isSelectable()) this.m_objectsCached[kept++] = obj
    }
    this.m_objectsCached.length = kept

    return this.m_objectsCached
  }

  isOnSquad(objToTest: Object | null): boolean {
    return this.m_objectIDs.includes(objToTest!.getID())
  }

  /**
   * There should never be a TeamFromSqaud as Teams are entirely a construct to work with the AI.
   * Since things can only be on one Team at a time, creating a Team from an arbitrary Squad will
   * cause weird, difficult to reproduce bugs. Please don't do it.
   */
  squadFromTeam(fromTeam: Team | null, clearSquadFirst: boolean): void {
    if (!fromTeam) return

    if (clearSquadFirst) this.m_objectIDs.length = 0

    for (const iter = fromTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      this.m_objectIDs.push(iter.cur()!.getID())
    }
  }

  squadFromAIGroup(fromAIGroup: AIGroup | null, clearSquadFirst: boolean): void {
    if (!fromAIGroup) return

    // the group's list takes the place of ours, whatever clearSquadFirst says
    this.m_objectIDs = fromAIGroup.getAllIDs().slice()
  }

  /** The old AIGroup affiliations are broken. */
  aiGroupFromSquad(aiGroupToFill: AIGroup | null): void {
    if (!aiGroupToFill) return

    // cheat, since we are a member function, and just use m_objectsCached
    this.getLiveObjects()
    for (const it of this.m_objectsCached) aiGroupToFill.add(it)
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    // length of object ID list
    const objectCount = ref(this.m_objectIDs.length & 0xffff)
    xfer.xferUnsignedShort(objectCount)

    // object id elements
    const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_objectIDs) {
        objectID.value = it
        xfer.xferObjectID(objectID)
      }
    } else {
      // the cached objects list should be empty
      if (this.m_objectsCached.length !== 0) throw new Error('SC_INVALID_DATA')

      for (let i = 0; i < objectCount.value; ++i) {
        xfer.xferObjectID(objectID)
        this.m_objectIDs.push(objectID.value)
      }
    }
  }

  override loadPostProcess(): void {}
}
