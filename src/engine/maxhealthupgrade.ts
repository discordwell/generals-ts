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

// Translated to TypeScript and changed: MaxHealthUpgrade.cpp and MaxHealthUpgrade.h.

import {
  ArmorSetType, type BodyModuleInterface, type FieldParse, G, INI, Pro, VeterancyLevel, MaxHealthChangeType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, TheMaxHealthChangeTypeNames,
  type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('MaxHealthUpgrade')

export class MaxHealthUpgradeModuleData extends UpgradeModuleData {
  m_addMaxHealth = 0
  m_maxHealthChangeType: MaxHealthChangeType = MaxHealthChangeType.SAME_CURRENTHEALTH

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<MaxHealthUpgradeModuleData>[] = [
  ['AddMaxHealth', INI.parseReal, null, 'm_addMaxHealth'],
  ['ChangeType', INI.parseIndexList, TheMaxHealthChangeTypeNames, 'm_maxHealthChangeType'],
  [null, null, null, 0],
]

/** The rank for which the body has more health already. Whoever is made with a rank gets his upgrades when he has it and his body does not know it yet. */
const rankOf = (body: BodyModuleInterface): VeterancyLevel => (body.testArmorSetFlag(ArmorSetType.ARMORSET_HERO) ? VeterancyLevel.LEVEL_HEROIC : body.testArmorSetFlag(ArmorSetType.ARMORSET_ELITE) ? VeterancyLevel.LEVEL_ELITE : body.testArmorSetFlag(ArmorSetType.ARMORSET_VETERAN) ? VeterancyLevel.LEVEL_VETERAN : VeterancyLevel.LEVEL_REGULAR)

/** UpgradeModule that increases an object's maximum health */
export class MaxHealthUpgrade extends UpgradeModule {
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MaxHealthUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMaxHealthUpgradeModuleData(): MaxHealthUpgradeModuleData { return this.getModuleData() as MaxHealthUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MaxHealthUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, MaxHealthUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    const data = this.getMaxHealthUpgradeModuleData()

    const obj = this.getObject()!

    const body = obj.getBodyModule()
    if (body) {
      // A closed fault: a rank makes more of an armor that was there before it, and not of one that comes after it.
      const bonus = Pro.repairs >= 4 ? G.TheWritableGlobalData!.m_healthBonus[rankOf(body)]! : 1
      body.setMaxHealth(fround(body.getMaxHealth() + fround(data.m_addMaxHealth * bonus)), data.m_maxHealthChangeType)
    }
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }
}
