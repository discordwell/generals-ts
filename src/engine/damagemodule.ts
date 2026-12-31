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

// Translated to TypeScript and changed: DamageModule.cpp and DamageModule.h.

import {
  BehaviorModule, BehaviorModuleData, type BodyDamageType, type DamageInfo, type FieldParse, type INI, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type Thing, type Xfer, ref,
} from './all.ts'

export abstract class DamageModuleInterface {
  /** damage callback */
  abstract onDamage(damageInfo: DamageInfo | null): void
  /** healing callback */
  abstract onHealing(damageInfo: DamageInfo | null): void
  /** state change callback */
  abstract onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void
}

const dataFieldParse: readonly FieldParse<DamageModuleData>[] = [
  [null, null, null, 0],
]

export class DamageModuleData extends BehaviorModuleData {
  constructor() {
    super()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** OBJECT DAMAGE MODULE base class */
export abstract class DamageModule extends BehaviorModule implements DamageModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  getDamageModuleData(): DamageModuleData {
    return this.getModuleData() as DamageModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DamageModuleData()
    if (ini) ini.initFromINIMultiProc(data, DamageModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number {
    return ModuleInterfaceType.MODULEINTERFACE_DAMAGE
  }

  override getDamage(): DamageModuleInterface | null {
    return this
  }

  abstract onDamage(damageInfo: DamageInfo | null): void
  abstract onHealing(damageInfo: DamageInfo | null): void
  abstract onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
