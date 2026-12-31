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

// Translated to TypeScript and changed: W3DSupplyDraw.h and W3DSupplyDraw.cpp.

import {
  type FieldParse, INI, ModelConditionInfo_HideShowSubObjInfo, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, REAL_TO_INT, StaticNameKey, type Thing, W3DModelDraw,
  W3DModelDrawModuleData, type Xfer, numbered, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DSupplyDraw')

const dataFieldParse: readonly FieldParse<W3DSupplyDrawModuleData>[] = [
  ['SupplyBonePrefix', INI.parseAsciiString, null, 'm_supplyBonePrefix'],
  [null, null, null, 0],
]

export class W3DSupplyDrawModuleData extends W3DModelDrawModuleData {
  m_supplyBonePrefix = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Draws as many of its boxes as it has supplies. */
export class W3DSupplyDraw extends W3DModelDraw {
  m_totalBones = -1
  m_lastNumberShown = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DSupplyDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DSupplyDrawModuleData(): W3DSupplyDrawModuleData { return this.getModuleData() as W3DSupplyDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DSupplyDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DSupplyDrawModuleData.buildFieldParse)
    return data
  }

  override reactToGeometryChange(): void {}

  /** This will do visual feedback on Supplies carried */
  override updateDrawModuleSupplyStatus(maxSupply: number, currentSupply: number): void {
    super.updateDrawModuleSupplyStatus(maxSupply, currentSupply)

    const boneName = this.getW3DSupplyDrawModuleData().m_supplyBonePrefix
    if (this.m_totalBones === -1) {
      // The last arg is to guard the size of the arrays.  I am not passing any in, I am just counting bones.
      this.m_totalBones = this.getDrawable()!.getPristineBonePositions(boneName, 1, null, null, 0x7fffffff)
      this.m_lastNumberShown = this.m_totalBones
    }

    // Figure the % of our bones we should show, and if it is a different % than last time
    // start showing and hiding them.
    let bonesToShow = REAL_TO_INT(Math.ceil(fround(fround(this.m_totalBones) * fround(fround(currentSupply) / fround(maxSupply)))))
    bonesToShow = Math.min(bonesToShow, this.m_totalBones)

    if (bonesToShow !== this.m_lastNumberShown) {
      // Show/hide the bones that are now different, the indices between last and now (low, high].
      const lowIndex = Math.min(this.m_lastNumberShown, bonesToShow)
      const highIndex = Math.max(this.m_lastNumberShown, bonesToShow)
      const hide = bonesToShow < this.m_lastNumberShown

      const boneVector: ModelConditionInfo_HideShowSubObjInfo[] = []
      for (let currentIndex = lowIndex + 1; currentIndex <= highIndex; ++currentIndex) boneVector.push(new ModelConditionInfo_HideShowSubObjInfo(numbered(boneName, currentIndex), hide))
      this.doHideShowSubObjs(boneVector)

      this.m_lastNumberShown = bonesToShow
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

    // Graham says there's no data to save here
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
