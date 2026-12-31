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

// Translated to TypeScript and changed: UnitCrateCollide.cpp and UnitCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, type FieldParse, FindPositionOptions, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, type Thing,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('UnitCrateCollide')

const dataFieldParse: readonly FieldParse<UnitCrateCollideModuleData>[] = [
  ['UnitCount', INI.parseUnsignedInt, null, 'm_unitCount'],
  ['UnitName', INI.parseAsciiString, null, 'm_unitType'],
  [null, null, null, 0],
]

export class UnitCrateCollideModuleData extends CrateCollideModuleData {
  m_unitCount = 0
  m_unitType = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate that gives n units of type m to the pickerupper */
export class UnitCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new UnitCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getUnitCrateCollideModuleData(): UnitCrateCollideModuleData { return this.getModuleData() as UnitCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UnitCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, UnitCrateCollideModuleData.buildFieldParse)
    return data
  }

  override executeCrateBehavior(other: Object): boolean {
    const unitCount = this.getUnitCrateCollideModuleData().m_unitCount
    const unitType = G.TheThingFactory!.findTemplate(this.getUnitCrateCollideModuleData().m_unitType)

    if (unitType === null) return false

    for (let unitIndex = 0; unitIndex < unitCount; unitIndex++) {
      const creationTeam = other.getControllingPlayer()!.getDefaultTeam()
      const newObj = G.TheThingFactory!.newObject(unitType, creationTeam)
      if (newObj) {
        const creationPoint = other.getPosition()!.clone()
        /// @todo As a user of the future findLegalPositionAround, I wouldn't mind not having to specify range.  I just want a non colliding point.
        const fpOptions = new FindPositionOptions()
        fpOptions.minRadius = 0
        fpOptions.maxRadius = 20
        G.ThePartitionManager!.findPositionAround(creationPoint, fpOptions, creationPoint)

        newObj.setOrientation(other.getOrientation())
        newObj.setPosition(creationPoint)
      }
    }

    // Play a crate pickup sound.
    const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateFreeUnit.clone()
    soundToPlay.setObjectID(other.getID())
    G.TheAudio!.addAudioEvent(soundToPlay)

    return true
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
