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

// Translated to TypeScript and changed: CleanupAreaPower.cpp and CleanupAreaPower.h.

import {
  type CleanupHazardUpdate, type Coord3D, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey,
  type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('CleanupAreaPower')
const key_CleanupHazardUpdate = new StaticNameKey('CleanupHazardUpdate')

const dataFieldParse: readonly FieldParse<CleanupAreaPowerModuleData>[] = [
  ['MaxMoveDistanceFromLocation', INI.parseReal, null, 'm_cleanupMoveRange'],
  [null, null, null, 0],
]

export class CleanupAreaPowerModuleData extends SpecialPowerModuleData {
  m_cleanupMoveRange: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Makes use of the cleanup hazard update by augmenting the cleanup range until there is nothing left to cleanup at which time it goes idle. */
export class CleanupAreaPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CleanupAreaPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCleanupAreaPowerModuleData(): CleanupAreaPowerModuleData { return this.getModuleData() as CleanupAreaPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CleanupAreaPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, CleanupAreaPowerModuleData.buildFieldParse)
    return data
  }

  /** Does not call the base class: the power is neither triggered nor recharged. */
  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    const obj = this.getObject()!
    const data = this.getCleanupAreaPowerModuleData()

    const update = obj.findUpdateModule(key_CleanupHazardUpdate.key()) as CleanupHazardUpdate | null
    if (update) update.setCleanupAreaParameters(loc!, data.m_cleanupMoveRange)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
