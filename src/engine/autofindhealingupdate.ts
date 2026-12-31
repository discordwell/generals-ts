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

// Translated to TypeScript and changed: AutoFindHealingUpdate.cpp and AutoFindHealingUpdate.h.

import {
  CommandSourceType, DistanceCalculationType, type FieldParse, G, INI, KindOfType, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, PlayerType, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime,
  type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('AutoFindHealingUpdate')

const dataFieldParse: readonly FieldParse<AutoFindHealingUpdateModuleData>[] = [
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['ScanRange', INI.parseReal, null, 'm_scanRange'],
  ['NeverHeal', INI.parseReal, null, 'm_neverHeal'],
  ['AlwaysHeal', INI.parseReal, null, 'm_alwaysHeal'],
  [null, null, null, 0],
]

export class AutoFindHealingUpdateModuleData extends ModuleData {
  m_scanFrames: number = 0
  m_scanRange: number = 0
  m_neverHeal: number = fround(0.95)
  /** Only code that is never reached reads it. */
  m_alwaysHeal: number = fround(0.25)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Wounded idle infantry of the computer's players finds a heal unit or structure. */
export class AutoFindHealingUpdate extends UpdateModule {
  m_nextScanFrames: number = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AutoFindHealingUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAutoFindHealingUpdateModuleData(): AutoFindHealingUpdateModuleData { return this.getModuleData() as AutoFindHealingUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AutoFindHealingUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AutoFindHealingUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {}

  /** The update callback. */
  override update(): UpdateSleepTime {
    const obj = this.getObject()!
    if (obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) return UpdateSleepTime.UPDATE_SLEEP_NONE
    const data = this.getAutoFindHealingUpdateModuleData()

    // Optimized firing at acquired target
    if (this.m_nextScanFrames > 0) {
      this.m_nextScanFrames--
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }
    this.m_nextScanFrames = data.m_scanFrames | 0

    const ai = obj.getAI()
    if (ai === null) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // Check health.
    const body = obj.getBodyModule()
    if (!body) return UpdateSleepTime.UPDATE_SLEEP_NONE
    // If we're real healthy, don't bother looking for healing.
    if (body.getHealth() > fround(body.getMaxHealth() * data.m_neverHeal)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // For now, only heal if idle. (The C++ has the rule for m_alwaysHeal behind this return.)
    if (!ai.isIdle()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // Periodic scanning (expensive)
    const healUnit = this.scanClosestTarget()
    if (healUnit) ai.aiGetHealed(healUnit, CommandSourceType.CMD_FROM_AI)
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  scanClosestTarget(): Object | null {
    const data = this.getAutoFindHealingUpdateModuleData()
    const me = this.getObject()!
    let bestTarget: Object | null = null
    let closestDistSqr = 0

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(me.getPosition(), data.m_scanRange, DistanceCalculationType.FROM_CENTER_2D)!

    for (let other = iter.first(); other; other = iter.next()) {
      // Not a valid target.
      if (!other.isKindOf(KindOfType.KINDOF_HEAL_PAD)) continue

      const fDistSqr = G.ThePartitionManager!.getDistanceSquared(me, other, DistanceCalculationType.FROM_CENTER_2D)
      if (bestTarget === null) {
        bestTarget = other
        closestDistSqr = fDistSqr
        continue
      }

      if (fDistSqr < closestDistSqr) {
        bestTarget = other
        closestDistSqr = fDistSqr
        continue
      }
    }

    iter.destroy()
    return bestTarget
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: the initial version. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // next scan frames
    xfer!.xferInt(refTo(this, 'm_nextScanFrames'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
