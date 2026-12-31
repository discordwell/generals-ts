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

// Translated to TypeScript and changed: RadarUpdate.cpp and RadarUpdate.h.

import {
  type FieldParse, G, INI, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('RadarUpdate')

export class RadarUpdateModuleData extends UpdateModuleData {
  /** in frames, time it takes the radar tower to build */
  m_radarExtendTime = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<RadarUpdateModuleData>[] = [
  ['RadarExtendTime', INI.parseDurationReal, null, 'm_radarExtendTime'],
  [null, null, null, 0],
]

/** Updating a radar on an object */
export class RadarUpdate extends UpdateModule {
  /** radar will be done extending on this frame */
  m_extendDoneFrame = 0
  /** true when extend is all done */
  m_extendComplete = false
  /** true when radar is actually online and generating radar information. */
  m_radarActive = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new RadarUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getRadarUpdateModuleData(): RadarUpdateModuleData {
    return this.getModuleData() as RadarUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RadarUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, RadarUpdateModuleData.buildFieldParse)
    return data
  }

  /** extend the radar from this object */
  extendRadar(): void {
    const modData = this.getRadarUpdateModuleData()

    // set the model condition for radar extension
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_RADAR_EXTENDING)

    // mark the frame that the extension will be done on
    this.m_extendDoneFrame = fround(fround(G.TheGameLogic!.getFrame()) + modData.m_radarExtendTime) >>> 0

    // Change this to make the radar active after extension...
    this.m_radarActive = true
  }

  isRadarActive(): boolean { return this.m_radarActive }

  override update(): UpdateSleepTime {
    // if no extend frame nothing to do
    if (this.m_extendDoneFrame === 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // check to see if our extension is already done
    if (this.m_extendComplete === true) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // see if it's time to stop the extension
    if (G.TheGameLogic!.getFrame() > this.m_extendDoneFrame) {
      // mark extend as done
      this.m_extendComplete = true
      this.m_extendDoneFrame = 0 // just to be clean

      // remove the extending condition and set the extended condition
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_RADAR_EXTENDING, ModelConditionFlagType.MODELCONDITION_RADAR_UPGRADED)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_extendDoneFrame'))
    xfer.xferBool(refTo(this, 'm_extendComplete'))
    xfer.xferBool(refTo(this, 'm_radarActive'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
