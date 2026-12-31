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

// Translated to TypeScript and changed: CleanupHazardUpdate.cpp and CleanupHazardUpdate.h.

import {
  CommandSourceType, Coord3D, DistanceCalculationType, G, GameLogicRandomValue, INI, KINDOFMASK_NONE, KindOfType, MAKE_KINDOF_MASK, ModuleData, NO_MAX_SHOTS_LIMIT, ObjectID,
  PartitionFilterAcceptByKindOf, PartitionFilterSameMapStatus, StaticNameKey, TheWeaponSlotTypeNamesLookupList, UpdateModule, UpdateSleepTime, WWMath, WeaponBonus, WeaponLockType, WeaponSetType,
  WeaponSlotType, ref, refTo,
  type FieldParse, type Module, type MultiIniFieldParse, type NameKeyType, type Object, type Thing, type WeaponTemplate, type Xfer,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CleanupHazardUpdate')

const KINDOFMASK_CLEANUP_HAZARD = MAKE_KINDOF_MASK(KindOfType.KINDOF_CLEANUP_HAZARD)

/** Of fireWhenReady, which runs each frame. Made at the first use, since weapon.ts loads after this file. */
let fireWhenReady_bonus: WeaponBonus | null = null

export class CleanupHazardUpdateModuleData extends ModuleData {
  m_weaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_scanFrames = 0
  m_scanRange = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CleanupHazardUpdateModuleData>[] = [
  ['WeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_weaponSlot'],
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['ScanRange', INI.parseReal, null, 'm_scanRange'],
  [null, null, null, 0],
]

/** Handles independent targeting of hazards to cleanup. */
export class CleanupHazardUpdate extends UpdateModule {
  m_bestTargetID: ObjectID = ObjectID.INVALID_ID
  m_inRange = false
  m_nextScanFrames = 0
  m_nextShotAvailableInFrames = 0
  m_weaponTemplate: WeaponTemplate | null = null
  // Cleanup area (temporary values).
  m_pos = new Coord3D()
  m_moveRange = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new CleanupHazardUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getCleanupHazardUpdateModuleData(): CleanupHazardUpdateModuleData {
    return this.getModuleData() as CleanupHazardUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CleanupHazardUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, CleanupHazardUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {
    const data = this.getCleanupHazardUpdateModuleData()
    const self = this.getObject()!

    // Make sure we have a weapon template
    self.setWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
    const weapon = self.getWeaponInWeaponSlot(data.m_weaponSlot)
    if (!weapon) return
    this.m_weaponTemplate = weapon.getTemplate()
  }

  override update(): UpdateSleepTime {
    const data = this.getCleanupHazardUpdateModuleData()
    const obj = this.getObject()!

    // Make sure we are "busy" for scripting purposes if the unit is cleaning up an area.
    if (this.m_moveRange > 0) {
      // Means we are cleaning up an AREA, not just things immediately in range.
      const ai = obj.getAI()
      if (ai) {
        if (ai.isIdle()) {
          // Keep him busy even though he's not moving -- he might be cleaning up.
          ai.aiBusy(CommandSourceType.CMD_FROM_AI)
        } else if (ai.getLastCommandSource() !== CommandSourceType.CMD_FROM_AI) {
          // Either the player or a script gave a NEW order so abandon the cleanup area cause.
          this.m_moveRange = 0
          return UpdateSleepTime.UPDATE_SLEEP_NONE
        }
      }
    }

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
    } else if (this.m_moveRange !== 0) {
      // There's nothing nearby, so if we are cleaning up an area versus hazards
      // immediately in range, set the AI to idle so it can advance to the next script!
      const ai = obj.getAI()
      if (ai && (ai.isIdle() || ai.isBusy())) {
        const fDist = WWMath.Sqrt(G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj, this.m_pos, DistanceCalculationType.FROM_CENTER_2D))
        if (fDist < 25) {
          // Abort clean area because there's nothing left to clean!
          this.m_moveRange = 0
        } else {
          // Abort clean area AFTER we move back to our initial position!
          ai.aiMoveToPosition(this.m_pos, CommandSourceType.CMD_FROM_AI)
        }
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  scanClosestTarget(): Object | null {
    const data = this.getCleanupHazardUpdateModuleData()
    const me = this.getObject()!
    let bestTargetInRange: Object | null
    this.m_bestTargetID = ObjectID.INVALID_ID

    const kindFilter = new PartitionFilterAcceptByKindOf(KINDOFMASK_CLEANUP_HAZARD, KINDOFMASK_NONE)
    const filterMapStatus = new PartitionFilterSameMapStatus(this.getObject())
    const filters = [kindFilter, filterMapStatus]

    if (this.m_moveRange > 0) {
      // Look for targets around the target position only (but add scan range and move range).
      // This case only happens when we are performing a cleanup area command.
      bestTargetInRange = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
        this.m_pos, fround(data.m_scanRange + this.m_moveRange), DistanceCalculationType.FROM_CENTER_2D, filters)
    } else {
      // Look for targets near me -- passive default.
      bestTargetInRange = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
        me.getPosition(), data.m_scanRange, DistanceCalculationType.FROM_CENTER_2D, filters)
    }

    if (bestTargetInRange) this.m_bestTargetID = bestTargetInRange.getID()
    return bestTargetInRange
  }

  fireWhenReady(): void {
    const data = this.getCleanupHazardUpdateModuleData()
    const self = this.getObject()!

    // Track our target (this code prevents the object from moving beyond range)
    // If we are ordered to clean an area, then range doesn't matter because
    // we allow the unit to move to the area.
    let target = G.TheGameLogic!.findObjectByID(this.m_bestTargetID)
    if (target && this.m_moveRange === 0) {
      const bonus = (fireWhenReady_bonus ??= new WeaponBonus())
      bonus.clear()
      const fireRange = this.m_weaponTemplate!.getAttackRange(bonus)
      const me = this.getObject()
      const fDist = WWMath.Sqrt(G.ThePartitionManager!.getDistanceSquared(me, target, DistanceCalculationType.FROM_CENTER_2D))
      if (fDist < fireRange) {
        // We are currently in range!
        this.m_inRange = true
      } else {
        if (this.m_inRange) {
          // We were in range last frame, but the target has moved out of firing range, so
          // re-evaluate by forcing a new scan.
          this.m_nextScanFrames = GameLogicRandomValue(0, 3)
          this.m_bestTargetID = ObjectID.INVALID_ID
          if (!this.m_nextScanFrames) {
            this.scanClosestTarget()
            this.m_nextScanFrames = data.m_scanFrames | 0
            target = null // Set target to NULL so we don't shoot at it (might be out of range)
          }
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

    // Fire control!
    if (target) {
      const ai = self.getAI()
      if (ai) {
        if (ai.isIdle() || ai.isBusy()) {
          // lock it just till the weapon is empty or the attack is "done"
          self.setWeaponLock(data.m_weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
          ai.aiAttackObject(target, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
        }
      }
    }
  }

  /** This allows the unit to cleanup an area until clean, then the AI goes idle. */
  setCleanupAreaParameters(pos: Coord3D, range: number): void {
    const obj = this.getObject()!
    const ai = obj.getAI()

    // Setting the move range triggers that passive conditions for it to be allowed to move
    // from the specified position.
    this.m_moveRange = range
    this.m_pos.set(pos)

    if (ai) {
      // CMD_FROM_AI important because it'll abort when other types are used -- like if a player
      // or script orders the unit to do something else, we need a way to cancel this passive
      // situation.
      ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)
    }
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Without m_weaponTemplate: it's retrieved in onObjectCreated. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferObjectID(refTo(this, 'm_bestTargetID'))
    xfer.xferBool(refTo(this, 'm_inRange'))
    xfer.xferInt(refTo(this, 'm_nextScanFrames'))
    xfer.xferInt(refTo(this, 'm_nextShotAvailableInFrames'))
    xfer.xferCoord3D(this.m_pos)
    xfer.xferReal(refTo(this, 'm_moveRange'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
