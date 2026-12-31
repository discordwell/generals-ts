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

// Translated to TypeScript and changed: W3DScienceModelDraw.h and W3DScienceModelDraw.cpp.

import {
  type FieldParse, G, INI, type Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ScienceType, StaticNameKey, type Thing, W3DModelDraw, W3DModelDrawModuleData,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('W3DScienceModelDraw')

const dataFieldParse: readonly FieldParse<W3DScienceModelDrawModuleData>[] = [
  ['RequiredScience', INI.parseScience, null, 'm_requiredScience'],
  [null, null, null, 0],
]

export class W3DScienceModelDrawModuleData extends W3DModelDrawModuleData {
  /** Local player must have this science for me to ever draw */
  m_requiredScience: ScienceType = ScienceType.SCIENCE_INVALID

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Draws only for a player with a certain science. */
export class W3DScienceModelDraw extends W3DModelDraw {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DScienceModelDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DScienceModelDrawModuleData(): W3DScienceModelDrawModuleData { return this.getModuleData() as W3DScienceModelDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DScienceModelDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DScienceModelDrawModuleData.buildFieldParse)
    return data
  }

  /** checks a property on the local player before passing this up. The reference asks the player who is observed. */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    const science = this.getW3DScienceModelDrawModuleData().m_requiredScience
    if (science === ScienceType.SCIENCE_INVALID) {
      this.setHidden(true)
      return
    }

    if (!G.ThePlayerList!.getLocalPlayer()!.hasScience(science) && G.ThePlayerList!.getLocalPlayer()!.isPlayerActive()) {
      // We just don't draw for people without our science except for Observers
      this.setHidden(true)
      return
    }

    super.doDrawModule(transformMtx)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
