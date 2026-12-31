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

// Translated to TypeScript and changed: WeaponBonusUpdate.cpp and WeaponBonusUpdate.h.

import {
  DistanceCalculationType, type FieldParse, G, INI, KindOfMaskType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, PartitionFilterAlive, PartitionFilterRelationship,
  PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, StaticNameKey, type Thing, TheWeaponBonusNames, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponBonusConditionType,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('WeaponBonusUpdate')

const dataFieldParse: readonly FieldParse<WeaponBonusUpdateModuleData>[] = [
  ['RequiredAffectKindOf', KindOfMaskType.parseFromINI, null, 'm_requiredAffectKindOf'],
  ['ForbiddenAffectKindOf', KindOfMaskType.parseFromINI, null, 'm_forbiddenAffectKindOf'],
  ['BonusDuration', INI.parseDurationUnsignedInt, null, 'm_bonusDuration'],
  ['BonusDelay', INI.parseDurationUnsignedInt, null, 'm_bonusDelay'],
  ['BonusRange', INI.parseReal, null, 'm_bonusRange'],
  ['BonusConditionType', INI.parseIndexList, TheWeaponBonusNames, 'm_bonusConditionType'],
  [null, null, null, 0],
]

export class WeaponBonusUpdateModuleData extends UpdateModuleData {
  /** Must be set on target */
  m_requiredAffectKindOf = new KindOfMaskType()
  /** Must be clear on target */
  m_forbiddenAffectKindOf = new KindOfMaskType()
  /** How long a hit lasts on target */
  m_bonusDuration = 0
  /** How often to pulse */
  m_bonusDelay = 0
  m_bonusRange = 0
  m_bonusConditionType: WeaponBonusConditionType = WeaponBonusConditionType.WEAPONBONUSCONDITION_INVALID

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** The C++ copies the four fields into a struct, which nobody writes to: here the module's data go in its place. */
function containIteratingDoTempWeaponBonus(passenger: Object, data: WeaponBonusUpdateModuleData): void {
  if (passenger.isKindOfMulti(data.m_requiredAffectKindOf, data.m_forbiddenAffectKindOf)) passenger.doTempWeaponBonus(data.m_bonusConditionType, data.m_bonusDuration)
}

/** Like healing in that it can affect just me or people around, except this gives a Weapon Bonus instead of health. */
export class WeaponBonusUpdate extends UpdateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new WeaponBonusUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getWeaponBonusUpdateModuleData(): WeaponBonusUpdateModuleData {
    return this.getModuleData() as WeaponBonusUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new WeaponBonusUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, WeaponBonusUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const data = this.getWeaponBonusUpdateModuleData()
    const me = this.getObject()!

    const relationship = new PartitionFilterRelationship(me, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES)
    const filterMapStatus = new PartitionFilterSameMapStatus(me)
    const filterAlive = new PartitionFilterAlive()

    // The KindOf is no filter here, since I need to reach valid contents of invalid transports.
    // So these checks are on an individual basis, not in the Partition query
    const filters = [relationship, filterAlive, filterMapStatus]

    // scan objects in our region
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(me.getPosition(), data.m_bonusRange, DistanceCalculationType.FROM_CENTER_2D, filters)!

    for (let currentObj = iter.first(); currentObj !== null; currentObj = iter.next()) {
      if (currentObj.isKindOfMulti(data.m_requiredAffectKindOf, data.m_forbiddenAffectKindOf)) {
        currentObj.doTempWeaponBonus(data.m_bonusConditionType, data.m_bonusDuration)
      }

      if (currentObj.getContain()) {
        currentObj.getContain()!.iterateContained(containIteratingDoTempWeaponBonus, data, false)
      }
    }

    iter.destroy()
    return UPDATE_SLEEP(data.m_bonusDelay)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
