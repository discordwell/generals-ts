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

// Translated to TypeScript and changed: DeletionUpdate.cpp and DeletionUpdate.h.

import {
  G, GameLogicRandomValue, INI, StaticNameKey, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, ref, refTo,
  type FieldParse, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Thing, type Xfer,
} from './all.ts'

const nk = new StaticNameKey('DeletionUpdate')

export class DeletionUpdateModuleData extends UpdateModuleData {
  m_minFrames = 0
  m_maxFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<DeletionUpdateModuleData>[] = [
  ['MinLifetime', INI.parseDurationUnsignedInt, null, 'm_minFrames'],
  ['MaxLifetime', INI.parseDurationUnsignedInt, null, 'm_maxFrames'],
  [null, null, null, 0],
]

/** Destroys (does NOT kill) the object when its time is up. */
export class DeletionUpdate extends UpdateModule {
  /** frame we die on */
  m_dieFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getDeletionUpdateModuleData()
    const delay = this.calcSleepDelay(d.m_minFrames, d.m_maxFrames)
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(delay))
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new DeletionUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getDeletionUpdateModuleData(): DeletionUpdateModuleData {
    return this.getModuleData() as DeletionUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DeletionUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DeletionUpdateModuleData.buildFieldParse)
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
    G.TheGameLogic!.destroyObject(this.getObject())
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_dieFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
