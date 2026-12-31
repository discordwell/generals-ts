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

// Translated to TypeScript and changed: PowerPlantUpgrade.cpp and PowerPlantUpgrade.h.

import {
  type Module, type ModuleData, type NameKeyType, type Player, StaticNameKey, type Thing, UpgradeModule, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('PowerPlantUpgrade')

/** The Power Plant upgrade module */
export class PowerPlantUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PowerPlantUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override isSubObjectsUpgrade(): boolean { return false }

  override onDelete(): void {
    // if we haven't been upgraded there is nothing to clean up
    if (!this.isAlreadyUpgraded()) return

    // remove the power bonus from the player
    const player = this.getObject()!.getControllingPlayer()
    if (player) player.removePowerBonus(this.getObject())

    // this upgrade module is now "not upgraded"
    this.setUpgradeExecuted(false)
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // do nothing if we haven't upgraded yet
    if (!this.isAlreadyUpgraded()) return

    if (this.getObject()!.isDisabled()) return

    // remove power bonus from old owner
    if (oldOwner) {
      oldOwner.removePowerBonus(this.getObject())
      this.setUpgradeExecuted(false)
    }

    // add power bonus to the new owner
    if (newOwner) {
      newOwner.addPowerBonus(this.getObject())
      this.setUpgradeExecuted(true)
    }
  }

  override upgradeImplementation(): void {
    const player = this.getObject()!.getControllingPlayer()

    // add the new power production to the object
    if (player) player.addPowerBonus(this.getObject())

    for (const umi of this.getObject()!.getBehaviorModules()) {
      const ppui = umi.getPowerPlantUpdateInterface()
      if (ppui) ppui.extendRods(true)
    }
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

    // Most upgrade modules have state change effects that are themselves saved. This one is a fire and forget.
    // So we need to re-fire on load if we are turned on.
    // The original also does so for a building that is disabled; the reference does not.
    if (this.isAlreadyUpgraded()) {
      const player = this.getObject()!.getControllingPlayer()

      // add the new power production to the object
      if (player) player.addPowerBonus(this.getObject())
    }
  }
}
