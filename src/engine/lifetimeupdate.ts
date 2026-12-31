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

// Translated to TypeScript and changed: LifetimeUpdate.cpp and LifetimeUpdate.h.

import {
  type FieldParse, G, GameLogicRandomValue, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('LifetimeUpdate')

const dataFieldParse: readonly FieldParse<LifetimeUpdateModuleData>[] = [
  ['MinLifetime', INI.parseDurationUnsignedInt, null, 'm_minFrames'],
  ['MaxLifetime', INI.parseDurationUnsignedInt, null, 'm_maxFrames'],
  [null, null, null, 0],
]

export class LifetimeUpdateModuleData extends UpdateModuleData {
  m_minFrames = 0
  m_maxFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Counts down a lifetime and kills the object when it reaches zero. */
export class LifetimeUpdate extends UpdateModule {
  m_dieFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getLifetimeUpdateModuleData()
    let delay: number
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_HULK) && G.TheGameLogic!.getHulkMaxLifetimeOverride() !== -1) {
      delay = this.calcSleepDelay(G.TheGameLogic!.getHulkMaxLifetimeOverride() >>> 0, G.TheGameLogic!.getHulkMaxLifetimeOverride() >>> 0)
    } else {
      delay = this.calcSleepDelay(d.m_minFrames, d.m_maxFrames)
    }

    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(delay))
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new LifetimeUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getLifetimeUpdateModuleData(): LifetimeUpdateModuleData { return this.getModuleData() as LifetimeUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new LifetimeUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, LifetimeUpdateModuleData.buildFieldParse)
    return data
  }

  setLifetimeRange(minFrames: number, maxFrames: number): void {
    const delay = this.calcSleepDelay(minFrames, maxFrames)
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(delay))
  }

  getDieFrame(): number { return this.m_dieFrame }

  calcSleepDelay(minFrames: number, maxFrames: number): number {
    let delay = GameLogicRandomValue(minFrames | 0, maxFrames | 0) >>> 0
    if (delay < 1) delay = 1
    this.m_dieFrame = (G.TheGameLogic!.getFrame() + delay) >>> 0
    return delay
  }

  override update(): UpdateSleepTime {
    // Kill (NOT destroy) if time is up
    this.getObject()!.kill()
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_dieFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
