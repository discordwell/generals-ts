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

// Translated to TypeScript and changed: ReplaceObjectUpgrade.cpp and ReplaceObjectUpgrade.h.

import {
  type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ReplaceObjectUpgrade')

const dataFieldParse: readonly FieldParse<ReplaceObjectUpgradeModuleData>[] = [
  ['ReplaceObject', INI.parseAsciiString, null, 'm_replaceObjectName'],
  [null, null, null, 0],
]

export class ReplaceObjectUpgradeModuleData extends UpgradeModuleData {
  m_replaceObjectName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Creates a new Object in our exact location and then deletes our object */
export class ReplaceObjectUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ReplaceObjectUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getReplaceObjectUpgradeModuleData(): ReplaceObjectUpgradeModuleData { return this.getModuleData() as ReplaceObjectUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ReplaceObjectUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, ReplaceObjectUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override upgradeImplementation(): void {
    const data = this.getReplaceObjectUpgradeModuleData()
    const me = this.getObject()!

    const myMatrix = me.getTransformMatrix()!.clone()
    const myTeam = me.getTeam() // Team implies player. It is a subset.

    const replacementTemplate = G.TheThingFactory!.findTemplate(data.m_replaceObjectName)
    if (replacementTemplate === null) return

    // Remove us first since occupation of cells is apparently not a refcount, but a flag. If I don't remove, then the new
    // thing will be placed, and then on deletion I will remove "his" marks.
    G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(me)
    G.TheGameLogic!.destroyObject(me)

    const replacementObject = G.TheThingFactory!.newObject(replacementTemplate, myTeam)!
    replacementObject.setTransformMatrix(myMatrix)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(replacementObject)

    // Now onCreates were called at the constructor. This magically created
    // thing needs to be considered as Built for Game specific stuff.
    for (const m of replacementObject.getBehaviorModules()) {
      const create = m.getCreate()
      if (!create) continue
      create.onBuildComplete()
    }

    // The reference also selects the new object and puts it into the old one's group, if a person had the old one there. The original does not.
    const player = replacementObject.getControllingPlayer()
    if (player) player.onStructureConstructionComplete(me, replacementObject, false)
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
