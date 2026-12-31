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

// Translated to TypeScript and changed: W3DDependencyModelDraw.h and W3DDependencyModelDraw.cpp.

import {
  type Drawable, type FieldParse, INI, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, W3DModelDraw, W3DModelDrawModuleData, type Xfer,
  ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('W3DDependencyModelDraw')

const dataFieldParse: readonly FieldParse<W3DDependencyModelDrawModuleData>[] = [
  ['AttachToBoneInContainer', INI.parseAsciiString, null, 'm_attachToDrawableBoneInContainer'],
  [null, null, null, 0],
]

export class W3DDependencyModelDrawModuleData extends W3DModelDrawModuleData {
  /** Not just a different draw module, this bone is in our container */
  m_attachToDrawableBoneInContainer = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** scratch for adjustTransformMtx */
const theirBoneMtx = new Matrix3D()

/**
 * This draw module can be used in a general case (although I don't see why), m_attachToDrawableBoneInContainer
 * is for the one present and main reason to use this module.  Our transport needs to tell us it is okay to
 * draw after he draws.
 */
export class W3DDependencyModelDraw extends W3DModelDraw {
  /** The thing we depend on will clear this, and we will relatch it after we draw. */
  m_dependencyCleared = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DDependencyModelDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DDependencyModelDrawModuleData(): W3DDependencyModelDrawModuleData { return this.getModuleData() as W3DDependencyModelDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DDependencyModelDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DDependencyModelDrawModuleData.buildFieldParse)
    return data
  }

  /** All this does is stop the call path if we haven't been cleared to draw yet */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    if (this.m_dependencyCleared) {
      // We've been cleared by the thing we were waiting to draw, so we can draw.
      super.doDrawModule(transformMtx)
      this.m_dependencyCleared = false

      // A handy place to synchronize my drawable with container's
      const myDrawable = this.getDrawable()
      if (!myDrawable) return

      const me = myDrawable.getObject()
      if (!me) return

      let theirDrawable: Drawable | null = null

      if (me.getContainedBy() && !me.getContainedBy()!.getContain()!.isEnclosingContainerFor(me)) theirDrawable = me.getContainedBy()!.getDrawable()

      if (!theirDrawable) return

      myDrawable.imitateStealthLook(theirDrawable)
    }
  }

  override notifyDrawModuleDependencyCleared(): void {
    this.m_dependencyCleared = true
  }

  override adjustTransformMtx(mtx: Matrix3D): void {
    super.adjustTransformMtx(mtx)

    // We have an additional adjustment to make, we want to use a bone in our container if there is one
    const me = this.getDrawable()!.getObject()
    const md = this.getW3DDependencyModelDrawModuleData()

    if (md.m_attachToDrawableBoneInContainer !== '' && me && me.getContainedBy() && !me.getContainedBy()!.getContain()!.isEnclosingContainerFor(me)) {
      // If we are currently "riding on", then our client position is determined by the client position of
      // a particular bone in our container object.  Our logic position is updated by OpenContain.
      const theirDrawable = me.getContainedBy()!.getDrawable()
      if (theirDrawable) {
        if (theirDrawable.getCurrentWorldspaceClientBonePositions(md.m_attachToDrawableBoneInContainer, theirBoneMtx)) mtx.set(theirBoneMtx)
        else mtx.set(theirDrawable.getTransformMatrix())
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // Dependency status
    xfer!.xferBool(refTo(this, 'm_dependencyCleared'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
