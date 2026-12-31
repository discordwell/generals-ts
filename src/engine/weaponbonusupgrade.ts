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

// Translated to TypeScript and changed: WeaponBonusUpgrade.cpp and WeaponBonusUpgrade.h.

import { type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, WeaponBonusConditionType, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('WeaponBonusUpgrade')

/** UpgradeModule that gives its object the weapon bonus of a player upgrade */
export class WeaponBonusUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new WeaponBonusUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override upgradeImplementation(): void {
    // Very simple; just need to flag the Object as having the player upgrade, and the WeaponSet chooser
    // will do the work of picking the right one from ini.  This comment is as long as the code.
    const obj = this.getObject()!
    obj.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_PLAYER_UPGRADE)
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
