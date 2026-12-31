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

// Translated to TypeScript and changed: DefectorSpecialPower.cpp and DefectorSpecialPower.h.

import {
  type Coord3D, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey, type Thing,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('DefectorSpecialPower')

const dataFieldParse: readonly FieldParse<DefectorSpecialPowerModuleData>[] = [
  ['FatCursorRadius', INI.parseReal, null, 'm_fatCursorRadius'],
  [null, null, null, 0],
]

export class DefectorSpecialPowerModuleData extends SpecialPowerModuleData {
  /** the distance around the target we will reveal */
  m_fatCursorRadius: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** General can click command cursor on any enemy, and it becomes his */
export class DefectorSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DefectorSpecialPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDefectorSpecialPowerModuleData(): DefectorSpecialPowerModuleData { return this.getModuleData() as DefectorSpecialPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DefectorSpecialPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, DefectorSpecialPowerModuleData.buildFieldParse)
    return data
  }

  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    // only allowed at objects
  }

  override doSpecialPowerAtObject(objectToMakeDefector: Object | null, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // sanity check
    if (!objectToMakeDefector) return

    // another sanity check
    const self = this.getObject()
    if (!self) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtObject(objectToMakeDefector, commandOptions)

    const specPowTemp = this.getSpecialPowerTemplate()!
    const time = specPowTemp.getDetectionTime()

    objectToMakeDefector.defect(self.getControllingPlayer()!.getDefaultTeam(), time)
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
