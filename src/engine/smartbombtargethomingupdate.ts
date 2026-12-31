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

// Translated to TypeScript and changed: SmartBombTargetHomingUpdate.cpp and SmartBombTargetHomingUpdate.h.

import {
  Coord3D, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SmartBombTargetHomingUpdate')

/** Of update, which only GameLogic calls. */
const pos = new Coord3D()

export class SmartBombTargetHomingUpdateModuleData extends UpdateModuleData {
  m_courseCorrectionScalar = fround(0.99)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<SmartBombTargetHomingUpdateModuleData>[] = [
  ['CourseCorrectionScalar', INI.parseReal, null, 'm_courseCorrectionScalar'],
  [null, null, null, 0],
]

/** Will fudge a falling object's position just slightly, to make it find its target better */
export class SmartBombTargetHomingUpdate extends UpdateModule {
  m_targetReceived = false
  m_target = new Coord3D()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SmartBombTargetHomingUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSmartBombTargetHomingUpdateModuleData(): SmartBombTargetHomingUpdateModuleData {
    return this.getModuleData() as SmartBombTargetHomingUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SmartBombTargetHomingUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SmartBombTargetHomingUpdateModuleData.buildFieldParse)
    return data
  }

  SetTargetPosition(target: Coord3D): void {
    // Ensure that we have been passed a real-world location
    if (!(target.length() > 0)) return

    this.m_target.x = target.x
    this.m_target.y = target.y
    this.m_target.z = target.z

    this.m_targetReceived = true
  }

  override update(): UpdateSleepTime {
    if (!this.m_targetReceived) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const d = this.getSmartBombTargetHomingUpdateModuleData()
    if (!d) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const self = this.getObject()
    if (!self) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (!self.isSignificantlyAboveTerrain()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const currentPos = self.getPosition()!

    const statusCoeff = Math.max(0, Math.min(1, d.m_courseCorrectionScalar))
    const targetCoeff = fround(1 - statusCoeff)

    pos.x = fround(fround(this.m_target.x * targetCoeff) + fround(currentPos.x * statusCoeff))
    pos.y = fround(fround(this.m_target.y * targetCoeff) + fround(currentPos.y * statusCoeff))
    pos.z = currentPos.z

    self.setPosition(pos)

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Neither the target nor whether there is one is saved, as in the C++. */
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
