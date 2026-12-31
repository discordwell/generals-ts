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

// Translated to TypeScript and changed: LocomotorSet.h and the LocomotorSet of Locomotor.cpp.

import { G, type Locomotor, type LocomotorTemplate, NAMEKEY, ref, type Ref, refTo, Snapshot, type Xfer, XferMode } from './all.ts'

export class LocomotorSet extends Snapshot {
  m_locomotors: Locomotor[] = []
  m_validLocomotorSurfaces: number = 0
  m_downhillOnly: boolean = false

  /** The copy constructor and the operator = are not implemented in the C++ either: the first makes an empty set, the second does nothing. */
  constructor(_that?: LocomotorSet) {
    super()
  }

  set(_that: LocomotorSet): this {
    return this
  }

  override destroy(): void {
    this.clear()
    super.destroy()
  }

  getValidSurfaces(): number { return this.m_validLocomotorSurfaces }
  isDownhillOnly(): boolean { return this.m_downhillOnly }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // count of vector
    const count = ref(this.m_locomotors.length & 0xffff)
    xfer.xferUnsignedShort(count)

    // data
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const loco of this.m_locomotors) {
        const name = ref(loco.getTemplateName())
        xfer.xferAsciiString(name)
        xfer.xferSnapshot(loco)
      }
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // vector should be empty at this point
      if (this.m_locomotors.length !== 0) throw new Error('XFER_LIST_NOT_EMPTY')

      for (let i = 0; i < count.value; ++i) {
        const name = ref('')
        xfer.xferAsciiString(name)

        const lt = G.TheLocomotorStore!.findLocomotorTemplate(NAMEKEY(name.value))
        if (lt === null) throw new Error(`XFER_UNKNOWN_STRING: LocomotorSet::xfer - template ${name.value} not found`)

        const loco = G.TheLocomotorStore!.newLocomotor(lt)
        xfer.xferSnapshot(loco)
        this.m_locomotors.push(loco)
      }
    }

    xfer.xferInt(refTo(this, 'm_validLocomotorSurfaces'))
    xfer.xferBool(refTo(this, 'm_downhillOnly'))
  }

  override loadPostProcess(): void {}

  xferSelfAndCurLocoPtr(xfer: Xfer, loco: Ref<Locomotor | null>): void {
    xfer.xferSnapshot(this)

    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      const name = ref('')
      if (loco.value) name.value = loco.value.getTemplateName()
      xfer.xferAsciiString(name)
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      const name = ref('')
      xfer.xferAsciiString(name)

      if (name.value === '') {
        loco.value = null
      } else {
        for (const it of this.m_locomotors) {
          if (it.getTemplateName() === name.value) {
            loco.value = it
            return
          }
        }

        throw new Error(`XFER_UNKNOWN_STRING: LocomotorSet::xfer - template ${name.value} not found`)
      }
    }
  }

  clear(): void {
    for (const it of this.m_locomotors) {
      it.destroy()
    }
    this.m_locomotors.length = 0
    this.m_validLocomotorSurfaces = 0
    this.m_downhillOnly = false
  }

  addLocomotor(lt: LocomotorTemplate | null): void {
    const loco = G.TheLocomotorStore!.newLocomotor(lt)
    this.m_locomotors.push(loco)
    this.m_validLocomotorSurfaces |= loco.getLegalSurfaces()
    if (loco.getIsDownhillOnly()) {
      this.m_downhillOnly = true
    }
  }

  findLocomotor(t: number): Locomotor | null {
    for (const curLocomotor of this.m_locomotors) {
      if (curLocomotor.getLegalSurfaces() & t) return curLocomotor
    }
    return null
  }
}
