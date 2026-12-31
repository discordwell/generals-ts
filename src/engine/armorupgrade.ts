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

// Translated to TypeScript and changed: ArmorUpgrade.cpp and ArmorUpgrade.h.

import { ArmorSetType, type Module, type ModuleData, type NameKeyType, RTS, StaticNameKey, TerrainDecalType, type Thing, UpgradeModule, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('ArmorUpgrade')

/** An upgrade that sets the flag ARMORSET_PLAYER_UPGRADE, by which the object chooses its armor */
export class ArmorUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ArmorUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override upgradeImplementation(): void {
    const obj = this.getObject()
    if (!obj) return

    const body = obj.getBodyModule()
    if (body) body.setArmorSetFlag(ArmorSetType.ARMORSET_PLAYER_UPGRADE)

    // Unique case for AMERICA to test for upgrade to set flag
    if (!RTS.GENERALS && this.isTriggeredBy('Upgrade_AmericaChemicalSuits')) {
      obj.getDrawable()!.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_CHEMSUIT)
    }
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
