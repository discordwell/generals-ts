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

// Translated to TypeScript and changed: SpecialAbility.cpp and SpecialAbility.h.

import {
  type Coord3D, type INI, type Module, type ModuleData, type NameKeyType, type Object, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SpecialAbility')

export class SpecialAbilityModuleData extends SpecialPowerModuleData {}

/** This is the class that handles processing of any special attack from a unit. There are many different styles and rules for various attacks. */
export class SpecialAbility extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpecialAbility(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpecialAbilityModuleData(): SpecialAbilityModuleData { return this.getModuleData() as SpecialAbilityModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpecialAbilityModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpecialAbilityModuleData.buildFieldParse)
    return data
  }

  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // sanity
    if (loc === null) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtLocation(loc, angle, commandOptions)
  }

  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    if (!obj) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtObject(obj, commandOptions)
  }

  override doSpecialPower(commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPower(commandOptions)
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
