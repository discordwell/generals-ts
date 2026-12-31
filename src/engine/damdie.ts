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

// Translated to TypeScript and changed: DamDie.cpp and DamDie.h.

import {
  type DamageInfo, DieModule, DieModuleData, DisabledType, G, type INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('DamDie')

export class DamDieModuleData extends DieModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
  }
}

/** The big water dam dying */
export class DamDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DamDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDamDieModuleData(): DamDieModuleData { return this.getModuleData() as DamDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DamDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, DamDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return

    // enable all the water wave objects on the map
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      // only care aboue water waves
      if (!obj.isKindOf(KindOfType.KINDOF_WAVEGUIDE)) continue

      // clear any disabled status of the water wave
      obj.clearDisabled(DisabledType.DISABLED_DEFAULT)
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
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
