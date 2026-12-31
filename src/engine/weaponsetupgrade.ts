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

// Translated to TypeScript and changed: WeaponSetUpgrade.cpp and WeaponSetUpgrade.h.

import { type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, WeaponSetType, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('WeaponSetUpgrade')

/** UpgradeModule that sets a weapon set bit for the Best Fit weapon set chooser to discover */
export class WeaponSetUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new WeaponSetUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override upgradeImplementation(): void {
    // Very simple; just need to flag the Object as having the player upgrade, and the WeaponSet chooser
    // will do the work of picking the right one from ini.  This comment is as long as the code.
    const obj = this.getObject()!
    obj.setWeaponSetFlag(WeaponSetType.WEAPONSET_PLAYER_UPGRADE)
  }

  override isSubObjectsUpgrade(): boolean { return false }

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
