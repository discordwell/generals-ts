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

// Translated to TypeScript and changed: PilotFindVehicleUpdate.cpp and PilotFindVehicleUpdate.h.

import {
  CommandSourceType, Coord3D, DistanceCalculationType, type FieldParse, G, INI, IterOrderType, KINDOFMASK_NONE, KindOfType, MAKE_KINDOF_MASK, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType,
  type Object, PartitionFilterAcceptByKindOf, PartitionFilterAlive, PartitionFilterPlayer, PartitionFilterSameMapStatus, PlayerType, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateSleepTime,
  type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('PilotFindVehicleUpdate')

const KINDOFMASK_VEHICLE = MAKE_KINDOF_MASK(KindOfType.KINDOF_VEHICLE)
const pos = new Coord3D()

const dataFieldParse: readonly FieldParse<PilotFindVehicleUpdateModuleData>[] = [
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['ScanRange', INI.parseReal, null, 'm_scanRange'],
  ['MinHealth', INI.parseReal, null, 'm_minHealth'],
  [null, null, null, 0],
]

export class PilotFindVehicleUpdateModuleData extends ModuleData {
  m_scanFrames = 0
  m_scanRange = 0
  m_minHealth = 0.5

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Sends the idle pilot of a computer player into a vehicle, or once to its base. */
export class PilotFindVehicleUpdate extends UpdateModule {
  m_didMoveToBase = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PilotFindVehicleUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getPilotFindVehicleUpdateModuleData(): PilotFindVehicleUpdateModuleData { return this.getModuleData() as PilotFindVehicleUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PilotFindVehicleUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, PilotFindVehicleUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {}

  override update(): UpdateSleepTime {
    const obj = this.getObject()!
    // This is an ai only behavior.
    if (obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const data = this.getPilotFindVehicleUpdateModuleData()

    const ai = obj.getAI()
    if (ai === null) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    if (!ai.isIdle()) return UPDATE_SLEEP(data.m_scanFrames)

    // Periodic scanning (expensive)
    const upgradeUnit = this.scanClosestTarget()
    if (upgradeUnit) {
      ai.aiEnter(upgradeUnit, CommandSourceType.CMD_FROM_AI)
      this.m_didMoveToBase = false
    } else {
      // Try moving to base 1 time.
      if (!this.m_didMoveToBase && obj.getControllingPlayer()!.getAiBaseCenter(pos)) {
        ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)
        this.m_didMoveToBase = true
      }
    }
    return UPDATE_SLEEP(data.m_scanFrames)
  }

  scanClosestTarget(): Object | null {
    const data = this.getPilotFindVehicleUpdateModuleData()
    const me = this.getObject()!

    const filters = [
      new PartitionFilterAcceptByKindOf(KINDOFMASK_VEHICLE, KINDOFMASK_NONE),
      new PartitionFilterAlive(),
      new PartitionFilterPlayer(me.getControllingPlayer(), true),
      new PartitionFilterSameMapStatus(this.getObject()),
    ]

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      me.getPosition(), data.m_scanRange, DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR,
    )!

    for (let other = iter.first(); other; other = iter.next()) {
      const body = other.getBodyModule()
      if (!body) continue
      // The vehicle needs at least this much health.
      if (body.getHealth() < fround(body.getMaxHealth() * data.m_minHealth)) continue

      // first, see if we'd like to collide with 'other'
      for (const m of me.getBehaviorModules()) {
        const collide = m.getCollide()
        if (!collide) continue

        if (collide.wouldLikeToCollideWith(other)) {
          iter.destroy()
          return other
        }
      }
    }
    iter.destroy()
    return null
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferBool(refTo(this, 'm_didMoveToBase'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
