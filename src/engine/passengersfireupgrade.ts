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

// Translated to TypeScript and changed: PassengersFireUpgrade.cpp and PassengersFireUpgrade.h.

import {
  type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('PassengersFireUpgrade')

/** Sets the contain module's flag that passengers are allowed to fire. */
export class PassengersFireUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PassengersFireUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override isSubObjectsUpgrade(): boolean { return false }

  override upgradeImplementation(): void {
    // Just need to flag the containmodule having the passengersallowedtofire true.
    const obj = this.getObject()!
    const contain = obj.getContain()
    if (contain) contain.setPassengerAllowedToFire(true)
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
