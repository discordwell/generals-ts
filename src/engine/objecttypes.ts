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

// Translated to TypeScript and changed: ObjectTypes.cpp and ObjectTypes.h.

import { G, type Player, Snapshot, type ThingTemplate, type Xfer, XferMode, ref, refTo } from './all.ts'

export class ObjectTypes extends Snapshot {
  m_listName: string = ''
  m_objectTypes: string[] = []

  constructor(listName: string = '') {
    super()
    this.m_listName = listName
  }

  override destroy(): void {
    super.destroy()
  }

  addObjectType(objectType: string): void {
    if (this.isInSet(objectType)) return

    this.m_objectTypes.push(objectType)
  }

  removeObjectType(objectType: string): void {
    if (!this.isInSet(objectType)) return

    this.m_objectTypes.splice(this.m_objectTypes.indexOf(objectType), 1)
  }

  getListName(): string {
    return this.m_listName
  }

  setListName(listName: string): void {
    this.m_listName = listName
  }

  isInSet(objectType: string): boolean {
    return this.m_objectTypes.includes(objectType)
  }

  isInSet_ThingTemplate(objectType: ThingTemplate | null): boolean {
    if (!objectType) return false

    return this.isInSet(objectType.getName())
  }

  getListSize(): number {
    return this.m_objectTypes.length
  }

  getNthInList(index: number): string {
    // The C++ compares without a sign: a negative index is not in the list.
    return index >>> 0 < this.getListSize() ? this.m_objectTypes[index] : ''
  }

  /** Prep two arrays for usage with Player::countObjectsByThingTemplate */
  prepForPlayerCounting(templates: (ThingTemplate | null)[], counts: number[]): number {
    for (const it of this.m_objectTypes) {
      const templ = G.TheThingFactory!.findTemplate(it)
      if (templ) templates.push(templ)
    }

    const retVal = templates.length
    const size = counts.length
    counts.length = retVal
    if (size < retVal) counts.fill(0, size)

    return retVal
  }

  /** Can the player build any of the thing templates that we have names for? */
  canBuildAny(player: Player | null): boolean {
    for (const it of this.m_objectTypes) {
      const templ = G.TheThingFactory!.findTemplate(it)
      if (templ && player!.canBuild(templ)) return true
    }

    return false
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferAsciiString(refTo(this, 'm_listName'))

    const objectTypesCount = ref(this.m_objectTypes.length & 0xffff)
    xfer.xferUnsignedShort(objectTypesCount)

    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_objectTypes) xfer.xferAsciiString(ref(it))
    } else {
      // sanity, the vector should be empty when loading
      if (this.m_objectTypes.length !== 0) throw new Error('SC_INVALID_DATA')

      const typeName = ref('')
      for (let i = 0; i < objectTypesCount.value; ++i) {
        xfer.xferAsciiString(typeName)
        this.m_objectTypes.push(typeName.value)
      }
    }
  }

  override loadPostProcess(): void {}
}
