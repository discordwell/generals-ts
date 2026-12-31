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

// Translated to TypeScript and changed: PointDefenseLaserUpdate.cpp and PointDefenseLaserUpdate.h.

import {
  Coord3D, DistanceCalculationType, type FieldParse, G, GameLogicRandomValue, INI, KindOfMaskType, KindOfType, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  ObjectStatusTypes, Relationship, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime, WeaponAntiMaskType, WeaponBonus, WeaponSlotType, type WeaponTemplate, type Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('PointDefenseLaserUpdate')

const { INVALID_ID } = ObjectID
const { FROM_CENTER_2D } = DistanceCalculationType

/** Without a bonus. Nobody changes it. */
const bonus = new WeaponBonus()

/** Of scanClosestTarget. The first of each pair is for primary targets, the second for secondary ones. */
const bestTargetOutOfRange: (Object | null)[] = [null, null]
const bestTargetInRange: (Object | null)[] = [null, null]
const closestDist = [0, 0]
const closestOutsideRange = [0, 0]
const pos = new Coord3D()

const dataFieldParse: readonly FieldParse<PointDefenseLaserUpdateModuleData>[] = [
  ['WeaponTemplate', INI.parseWeaponTemplate, null, 'm_weaponTemplate'],
  ['PrimaryTargetTypes', KindOfMaskType.parseFromINI, null, 'm_primaryTargetKindOf'],
  ['SecondaryTargetTypes', KindOfMaskType.parseFromINI, null, 'm_secondaryTargetKindOf'],
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['ScanRange', INI.parseReal, null, 'm_scanRange'],
  ['PredictTargetVelocityFactor', INI.parseReal, null, 'm_velocityFactor'],
  [null, null, null, 0],
]

export class PointDefenseLaserUpdateModuleData extends ModuleData {
  m_weaponTemplate: WeaponTemplate | null = null
  m_primaryTargetKindOf = new KindOfMaskType()
  m_secondaryTargetKindOf = new KindOfMaskType()
  m_scanFrames = 0
  m_scanRange = 0
  m_velocityFactor = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Shoots at missiles and whatever else its data name, beside the weapons of the unit. */
export class PointDefenseLaserUpdate extends UpdateModule {
  m_bestTargetID: ObjectID = INVALID_ID
  m_inRange = false
  m_nextScanFrames = 0
  m_nextShotAvailableInFrames = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE) // No starting sleep, but we want to sleep later.
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PointDefenseLaserUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getPointDefenseLaserUpdateModuleData(): PointDefenseLaserUpdateModuleData { return this.getModuleData() as PointDefenseLaserUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PointDefenseLaserUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, PointDefenseLaserUpdateModuleData.buildFieldParse)
    return data
  }

  /** The C++ only complains here about data without a weapon, or with a scan range that is not larger than the firing range. */
  override onObjectCreated(): void {}

  /**
   * The point defense laser typically has short range, high rate of fire, and shoots at incoming projectiles that move fast. Instead of frantically scanning for
   * targets, we scan less frequently in a larger radius, store the "best" target, and track only that target until the next scan or until it is killed.
   */
  override update(): UpdateSleepTime {
    const me = this.getObject()!
    if (me.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER // No more laser fo you.

    const data = this.getPointDefenseLaserUpdateModuleData()

    // Optimized firing at acquired target
    if (this.m_nextScanFrames > 0) {
      this.m_nextScanFrames--
      this.fireWhenReady() // Only happens if something is tracked.
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }
    this.m_nextScanFrames = data.m_scanFrames | 0

    // Periodic scanning (expensive)
    if (this.scanClosestTarget()) {
      // 1 frame can make a big difference so fire ASAP!
      this.fireWhenReady()
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  fireWhenReady(): void {
    const data = this.getPointDefenseLaserUpdateModuleData()

    // Track our target
    let target = G.TheGameLogic!.findObjectByID(this.m_bestTargetID)
    if (target) {
      const fireRange = data.m_weaponTemplate!.getAttackRange(bonus)
      const me = this.getObject()
      const fDist = fround(Math.sqrt(G.ThePartitionManager!.getDistanceSquared(me, target, FROM_CENTER_2D)))
      if (fDist < fireRange) {
        // We are currently in range!
        this.m_inRange = true
      } else {
        if (this.m_inRange) {
          // We were in range last frame, but the target has moved out of firing range, so
          // re-evaluate by forcing a new scan.
          this.m_nextScanFrames = GameLogicRandomValue(0, 3)
          this.m_bestTargetID = INVALID_ID
          if (!this.m_nextScanFrames) {
            this.scanClosestTarget()
            this.m_nextScanFrames = data.m_scanFrames | 0
            target = null // so we don't shoot at it (might be out of range)
          }
          // With any other number the code below still shoots at the target that has left the range.
        } else {
          // Not in range
          this.m_inRange = false
        }
      }
    }

    if (this.m_nextShotAvailableInFrames > 0) {
      // We can't fire this frame.
      this.m_nextShotAvailableInFrames--
      return
    }

    const wt = data.m_weaponTemplate
    if (wt) {
      // Fire control!
      if (target && this.m_inRange) {
        if (!target.isEffectivelyDead()) {
          const w = G.TheWeaponStore!.allocateNewWeapon(wt, WeaponSlotType.TERTIARY_WEAPON)!
          w.loadAmmoNow(this.getObject())
          w.fireWeapon(this.getObject(), target)
          w.destroy()

          // And now that we have shot, set our internal reload timer.
          this.m_nextShotAvailableInFrames = wt.getDelayBetweenShots(bonus)
        }

        if (target.isEffectivelyDead()) {
          this.m_nextScanFrames = GameLogicRandomValue(0, 3)
          this.m_bestTargetID = INVALID_ID
          if (!this.m_nextScanFrames) {
            this.scanClosestTarget()
            this.m_nextScanFrames = data.m_scanFrames | 0
          }
        }
      }
    }
  }

  scanClosestTarget(): Object | null {
    const data = this.getPointDefenseLaserUpdateModuleData()
    const me = this.getObject()!
    bestTargetOutOfRange.fill(null)
    bestTargetInRange.fill(null)
    let index: number
    const fireRange = data.m_weaponTemplate!.getAttackRange(bonus)

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(me.getPosition(), data.m_scanRange, FROM_CENTER_2D)!

    for (let other = iter.first(); other; other = iter.next()) {
      if (other.isAnyKindOf(data.m_primaryTargetKindOf)) {
        // Primary target type
        index = 0
      } else if (other.isAnyKindOf(data.m_secondaryTargetKindOf)) {
        // Secondary target type (use only if we can't find any primary targets)
        index = 1
      } else {
        // Not a valid target.
        continue
      }

      // Since we don't have an actual weapon or a weapon set, we lose all of the automatic checks.
      // "Borrow" the check for being an AA only laser to stop from shooting planes on airports.
      if (!RTS.GENERALS && !other.isAirborneTarget() && !(data.m_weaponTemplate!.getAntiMask() & WeaponAntiMaskType.WEAPON_ANTI_GROUND)) continue

      // order matters: we want to know if I consider it to be an enemy, not vice versa
      if (this.getObject()!.getRelationship(other) !== Relationship.ENEMIES) {
        // Don't kill our friends!
        continue
      }

      if (
        other.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !other.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !other.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
      ) {
        // We can't see it.
        continue
      }

      let fDist = fround(Math.sqrt(G.ThePartitionManager!.getDistanceSquared(me, other, FROM_CENTER_2D)))

      if (fDist <= fireRange) {
        // Inside fire range (which one is closest?)
        if (!bestTargetInRange[index] || fDist < closestDist[index]!) {
          closestDist[index] = fDist
          bestTargetInRange[index] = other
        }
      } else if (!bestTargetInRange[index]) {
        // Outside fire range.

        // Determine where the target will be based on current velocity using (m_velocityFactor * frames)
        if (data.m_velocityFactor !== 0 && !other.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
          const physics = other.getPhysics()
          if (physics) {
            pos.set(physics.getVelocity()!)
            pos.scale(data.m_velocityFactor)
            pos.add(other.getPosition()!)

            // Recalculate the distance. The C++ forgets to use pos, so it stays the same.
            fDist = fround(Math.sqrt(G.ThePartitionManager!.getDistanceSquared(me, other, FROM_CENTER_2D)))
          }
        }

        // Now calculate the best outside range target.
        if (!bestTargetOutOfRange[index] || fDist < closestOutsideRange[index]!) {
          closestOutsideRange[index] = fDist
          bestTargetOutOfRange[index] = other
        }
      }
    }
    iter.destroy()

    if (bestTargetInRange[0]) {
      // This is the best primary target in range.
      this.m_bestTargetID = bestTargetInRange[0].getID()
      this.m_inRange = true
      return bestTargetInRange[0]
    }

    if (bestTargetInRange[1]) {
      // This is the best secondary target in range.
      this.m_bestTargetID = bestTargetInRange[1].getID()
      this.m_inRange = true
      return bestTargetInRange[1]
    }

    if (bestTargetOutOfRange[0]) {
      // This is the best primary target out of range.
      this.m_bestTargetID = bestTargetOutOfRange[0].getID()
      this.m_inRange = false
      return bestTargetOutOfRange[0]
    }

    if (bestTargetOutOfRange[1]) {
      // This is the best secondary target out of range.
      this.m_bestTargetID = bestTargetOutOfRange[1].getID()
      this.m_inRange = false
      return bestTargetOutOfRange[1]
    }

    // Utter failure -- nothing on the scope.
    this.m_bestTargetID = INVALID_ID
    this.m_inRange = false
    return null
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferObjectID(refTo(this, 'm_bestTargetID'))
    xfer!.xferBool(refTo(this, 'm_inRange'))
    xfer!.xferInt(refTo(this, 'm_nextScanFrames'))
    xfer!.xferInt(refTo(this, 'm_nextShotAvailableInFrames'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
