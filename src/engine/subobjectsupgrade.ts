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

// Translated to TypeScript and changed: SubObjectsUpgrade.cpp and SubObjectsUpgrade.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpgradeMaskType, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SubObjectsUpgrade')

const dataFieldParse: readonly FieldParse<SubObjectsUpgradeModuleData>[] = [
  ['ShowSubObjects', INI.parseAsciiStringVectorAppend, null, 'm_showSubObjectNames'],
  ['HideSubObjects', INI.parseAsciiStringVectorAppend, null, 'm_hideSubObjectNames'],
  [null, null, null, 0],
]

export class SubObjectsUpgradeModuleData extends UpgradeModuleData {
  m_showSubObjectNames: string[] = []
  m_hideSubObjectNames: string[] = []

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Shows or hides a list of subobjects based on upgrade statii. It will override any animation subobjects states. */
export class SubObjectsUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SubObjectsUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSubObjectsUpgradeModuleData(): SubObjectsUpgradeModuleData { return this.getModuleData() as SubObjectsUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SubObjectsUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, SubObjectsUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return true }

  override upgradeImplementation(): void {
    const data = this.getSubObjectsUpgradeModuleData()

    const activation = new UpgradeMaskType()
    const conflicting = new UpgradeMaskType()
    this.getUpgradeActivationMasks(activation, conflicting)

    // First make sure we have the right combination of upgrades
    // If it has ANY of the conflicting OBJECT upgrades, then don't do it!
    if (this.getObject()!.getObjectCompletedUpgradeMask().testForAny(conflicting)) return
    // If it has ANY of the conflicting PLAYER upgrades, then don't do it!
    if (this.getObject()!.getControllingPlayer()!.getCompletedUpgradeMask().testForAny(conflicting)) return

    const obj = this.getObject()!
    const draw = obj.getDrawable()
    if (draw) {
      let updateSubObjects = false

      // Show these subobjects
      for (const subObjectName of data.m_showSubObjectNames) {
        draw.showSubObject(subObjectName, true)
        updateSubObjects = true
      }

      // Hide these subobjects
      for (const subObjectName of data.m_hideSubObjectNames) {
        draw.showSubObject(subObjectName, false)
        updateSubObjects = true
      }

      if (updateSubObjects) draw.updateSubObjects()
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
