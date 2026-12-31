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

// Translated to TypeScript and changed: InternetHackContain.cpp and InternetHackContain.h.

import {
  CommandSourceType, type FieldParse, type INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, type Thing, TransportContain, TransportContainModuleData,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('InternetHackContain')

export class InternetHackContainModuleData extends TransportContainModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    TransportContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<InternetHackContainModuleData>[] = [
  [null, null, null, 0],
]

export class InternetHackContain extends TransportContain {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new InternetHackContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getInternetHackContainModuleData(): InternetHackContainModuleData | null { return this.getModuleData() as InternetHackContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new InternetHackContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, InternetHackContainModuleData.buildFieldParse)
    return data
  }

  /** object now contains 'rider' */
  override onContaining(rider: Object | null, wasSelected: boolean): void {
    super.onContaining(rider, wasSelected)

    if (rider!.getAI()) rider!.getAI()!.aiHackInternet(CommandSourceType.CMD_FROM_AI)
  }

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
