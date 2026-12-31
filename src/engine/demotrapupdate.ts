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

// Translated to TypeScript and changed: DemoTrapUpdate.cpp and DemoTrapUpdate.h.

import {
  DamageType, DistanceCalculationType, G, INI, KindOfMaskType, KindOfType, ModuleData, ObjectStatusTypes, Relationship, StaticNameKey, TheWeaponSlotTypeNamesLookupList, UpdateModule,
  UpdateSleepTime, WeaponLockType, WeaponSetType, WeaponSlotType, ref, refTo,
  type FieldParse, type Module, type MultiIniFieldParse, type NameKeyType, type Thing, type WeaponTemplate, type Xfer, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('DemoTrapUpdate')

export class DemoTrapUpdateModuleData extends ModuleData {
  m_detonationWeaponTemplate: WeaponTemplate | null = null
  m_ignoreKindOf = new KindOfMaskType()
  m_manualModeWeaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_detonationWeaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_proximityModeWeaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_triggerDetonationRange = 0
  m_scanFrames = 0
  m_defaultsToProximityMode = false
  m_friendlyDetonation = false
  m_detonateWhenKilled = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<DemoTrapUpdateModuleData>[] = [
  ['DefaultProximityMode', INI.parseBool, null, 'm_defaultsToProximityMode'],
  ['DetonationWeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_detonationWeaponSlot'],
  ['ProximityModeWeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_proximityModeWeaponSlot'],
  ['ManualModeWeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_manualModeWeaponSlot'],
  ['TriggerDetonationRange', INI.parseReal, null, 'm_triggerDetonationRange'],
  ['IgnoreTargetTypes', KindOfMaskType.parseFromINI, null, 'm_ignoreKindOf'],
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['AutoDetonationWithFriendsInvolved', INI.parseBool, null, 'm_friendlyDetonation'],
  ['DetonationWeapon', INI.parseWeaponTemplate, null, 'm_detonationWeaponTemplate'],
  ['DetonateWhenKilled', INI.parseBool, null, 'm_detonateWhenKilled'],
  [null, null, null, 0],
]

export class DemoTrapUpdate extends UpdateModule {
  m_nextScanFrames = 0
  m_detonated = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new DemoTrapUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getDemoTrapUpdateModuleData(): DemoTrapUpdateModuleData {
    return this.getModuleData() as DemoTrapUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DemoTrapUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DemoTrapUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {
    const data = this.getDemoTrapUpdateModuleData()

    this.getObject()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
    // lock it just till the weapon is empty or the attack is "done"
    if (data.m_defaultsToProximityMode) this.getObject()!.setWeaponLock(data.m_proximityModeWeaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
    else this.getObject()!.setWeaponLock(data.m_manualModeWeaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
  }

  override update(): UpdateSleepTime {
    const data = this.getDemoTrapUpdateModuleData()

    if (this.m_detonated) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const me = this.getObject()!

    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || me.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (me.isEffectivelyDead()) {
      if (data.m_detonateWhenKilled) this.detonate()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // Get the current weapon slot -- this determines what mode we're in.
    const weaponSlot = this.getObject()!.getCurrentWeapon()!.getWeaponSlot()

    if (weaponSlot === data.m_detonationWeaponSlot) {
      // We've been externally triggered by the press of a command button.
      this.detonate()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // Don't scan every frame for performance reasons.
    if (this.m_nextScanFrames > 0) {
      this.m_nextScanFrames--
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (weaponSlot === data.m_manualModeWeaponSlot) {
      // Don't scan!
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // Reset timer here -- because if we are in manual mode, and switch, we want instant
    // gratification (if possible).
    this.m_nextScanFrames = data.m_scanFrames | 0

    // Scan for a valid enemy in proximity range.
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      me.getPosition(), data.m_triggerDetonationRange, DistanceCalculationType.FROM_CENTER_2D)!

    let shallDetonate = false

    // Now iterate through each object in range and check to see if it should detonate us!
    for (let other = iter.first(); other; other = iter.next()) {
      // Skip specified types to ignore.
      if (other.isAnyKindOf(data.m_ignoreKindOf)) continue
      if (other.isEffectivelyDead()) continue

      if (!RTS.GENERALS && other.isKindOf(KindOfType.KINDOF_DOZER)) {
        // If we're dealing with a dozer... check if it's trying to disarm me. If so, don't blow up!
        const weapon = other.getCurrentWeapon()
        if (weapon && weapon.getDamageType() === DamageType.DAMAGE_DISARM) {
          // Also check if it's attacking, because it seems to stay in disarm mode.
          if (other.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) continue
        }
      }

      // order matters: we want to know if I consider it to be an enemy, not vice versa
      if (this.getObject()!.getRelationship(other) !== Relationship.ENEMIES) {
        if (!data.m_friendlyDetonation) {
          // Not allowed to proximity detonate with friends nearby
          iter.destroy()
          return UpdateSleepTime.UPDATE_SLEEP_NONE
        }
        // Don't shoot our friends!
        continue
      }

      // Don't detonate on anything airborne.
      if (other.isAboveTerrain()) continue

      // Anyone close enough?
      const fDist = G.ThePartitionManager!.getDistanceSquared(me, other, DistanceCalculationType.FROM_CENTER_2D)
      if (fDist <= fround(data.m_triggerDetonationRange * data.m_triggerDetonationRange)) {
        // Yeehaw!
        shallDetonate = true

        // Okay, no need to look for friends because we don't care. All we care
        // about is the fact that there is an enemy nearby!
        if (data.m_friendlyDetonation) break
      }
    }

    // Enemy in proximity and we are in proximity detonation mode, so trigger the explosion
    // and kill them!!! Muwahahaha!
    if (shallDetonate) this.detonate()
    iter.destroy()
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  detonate(): void {
    const data = this.getDemoTrapUpdateModuleData()
    const me = this.getObject()!

    // Only shoot the weapon if not being built or sold.
    if (!me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && !me.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) {
      G.TheWeaponStore!.createAndFireTempWeapon(data.m_detonationWeaponTemplate, me, me.getPosition())
    }

    me.kill()
    this.m_detonated = true
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_nextScanFrames'))
    xfer.xferBool(refTo(this, 'm_detonated'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
