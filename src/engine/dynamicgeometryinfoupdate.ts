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

// Translated to TypeScript and changed: DynamicGeometryInfoUpdate.cpp and DynamicGeometryInfoUpdate.h.

import {
  GeometryInfo, GeometryType, INI, ModuleData, StaticNameKey, UpdateModule, UpdateSleepTime, XferType, blank, ref, refTo,
  type DynamicGeometryInfoUpdate_DynamicGeometryDirection, type FieldParse, type Module, type MultiIniFieldParse, type NameKeyType, type Thing, type Xfer,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('DynamicGeometryInfoUpdate')

/** Of update. The object copies it. */
const newGeom = blank(() => new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 0, 0, 0))

/**
 * I will go from initial to final in transitionTime frames, smoothly.
 * I won't change type until that is actually needed as a task.
 */
export class DynamicGeometryInfoUpdateModuleData extends ModuleData {
  m_initialDelay = 0

  m_initialHeight = 0
  m_initialMajorRadius = 0
  m_initialMinorRadius = 0

  m_finalHeight = 0
  m_finalMajorRadius = 0
  m_finalMinorRadius = 0

  m_transitionTime = 1

  /** reverse directions once transition time is reached */
  m_reverseAtTransitionTime = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<DynamicGeometryInfoUpdateModuleData>[] = [
  ['InitialDelay', INI.parseDurationUnsignedInt, null, 'm_initialDelay'],

  ['InitialHeight', INI.parseReal, null, 'm_initialHeight'],
  ['InitialMajorRadius', INI.parseReal, null, 'm_initialMajorRadius'],
  ['InitialMinorRadius', INI.parseReal, null, 'm_initialMinorRadius'],

  ['FinalHeight', INI.parseReal, null, 'm_finalHeight'],
  ['FinalMajorRadius', INI.parseReal, null, 'm_finalMajorRadius'],
  ['FinalMinorRadius', INI.parseReal, null, 'm_finalMinorRadius'],

  ['TransitionTime', INI.parseDurationUnsignedInt, null, 'm_transitionTime'],
  ['ReverseAtTransitionTime', INI.parseBool, null, 'm_reverseAtTransitionTime'],

  [null, null, null, 0],
]

export class DynamicGeometryInfoUpdate extends UpdateModule {
  m_startingDelayCountdown = 0
  m_timeActive = 0

  m_started = false
  m_finished = false

  /** do a reverse at transition time */
  m_reverseAtTransitionTime = false
  /** direction we're growing/shrinking. The C++ never sets it and only saves it. */
  m_direction = 0 as DynamicGeometryInfoUpdate_DynamicGeometryDirection
  /** TRUE once we've switched directions */
  m_switchedDirections = false

  m_initialHeight = 0
  m_initialMajorRadius = 0
  m_initialMinorRadius = 0
  m_finalHeight = 0
  m_finalMajorRadius = 0
  m_finalMinorRadius = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const modData = moduleData as DynamicGeometryInfoUpdateModuleData
    this.m_startingDelayCountdown = modData.m_initialDelay
    this.m_startingDelayCountdown = Math.max(this.m_startingDelayCountdown, 1)

    this.m_reverseAtTransitionTime = modData.m_reverseAtTransitionTime

    // record in our instance what initial and final height are
    this.m_initialHeight = modData.m_initialHeight
    this.m_initialMajorRadius = modData.m_initialMajorRadius
    this.m_initialMinorRadius = modData.m_initialMinorRadius
    this.m_finalHeight = modData.m_finalHeight
    this.m_finalMajorRadius = modData.m_finalMajorRadius
    this.m_finalMinorRadius = modData.m_finalMinorRadius
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new DynamicGeometryInfoUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getDynamicGeometryInfoUpdateModuleData(): DynamicGeometryInfoUpdateModuleData {
    return this.getModuleData() as DynamicGeometryInfoUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DynamicGeometryInfoUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DynamicGeometryInfoUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    if (this.m_finished) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (!this.m_started) {
      this.m_startingDelayCountdown--
      if (this.m_startingDelayCountdown > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

      this.m_started = true
    }

    // Either we've been running, or we just started right now.  Doesn't matter.
    const data = this.getDynamicGeometryInfoUpdateModuleData()
    const me = this.getObject()!

    // Without a transition time the original divides 0 by 0. The reference takes the final geometry then.
    let ratio = 1
    if (data.m_transitionTime > 0) ratio = fround(fround(this.m_timeActive) / fround(data.m_transitionTime))

    const newHeight = fround(this.m_initialHeight + fround(ratio * fround(this.m_finalHeight - this.m_initialHeight)))
    const newMajor = fround(this.m_initialMajorRadius + fround(ratio * fround(this.m_finalMajorRadius - this.m_initialMajorRadius)))
    const newMinor = fround(this.m_initialMinorRadius + fround(ratio * fround(this.m_finalMinorRadius - this.m_initialMinorRadius)))

    // make a new geometry info with the new values
    const oldGeom = me.getGeometryInfo()
    newGeom.set(oldGeom.getGeomType(), oldGeom.getIsSmall(), newHeight, newMajor, newMinor)
    me.setGeometryInfo(newGeom)

    // we've not been active another frame .. increment out counter
    this.m_timeActive++

    // greater, so an update that is exactly right will be done
    if (this.m_timeActive > data.m_transitionTime) {
      // if we're supposed to reverse at transition time do so now if we haven't already
      if (this.m_reverseAtTransitionTime === true) {
        // switch directions, reset time active, and turn off the switch at transition time
        this.m_switchedDirections = true
        this.m_timeActive = 0
        this.m_reverseAtTransitionTime = false

        // swap the initial and final values
        this.m_initialHeight = data.m_finalHeight
        this.m_initialMajorRadius = data.m_finalMajorRadius
        this.m_initialMinorRadius = data.m_finalMinorRadius
        this.m_finalHeight = data.m_initialHeight
        this.m_finalMajorRadius = data.m_initialMajorRadius
        this.m_finalMinorRadius = data.m_initialMinorRadius
      } else {
        // no switch needed ... we're all done
        this.m_finished = true
      }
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

    xfer.xferUnsignedInt(refTo(this, 'm_startingDelayCountdown'))
    xfer.xferUnsignedInt(refTo(this, 'm_timeActive'))
    xfer.xferBool(refTo(this, 'm_started'))
    xfer.xferBool(refTo(this, 'm_finished'))
    xfer.xferBool(refTo(this, 'm_reverseAtTransitionTime'))
    xfer.xferUser_Ref(refTo(this, 'm_direction'), XferType.Enum)
    xfer.xferBool(refTo(this, 'm_switchedDirections'))
    xfer.xferReal(refTo(this, 'm_initialHeight'))
    xfer.xferReal(refTo(this, 'm_initialMajorRadius'))
    xfer.xferReal(refTo(this, 'm_initialMinorRadius'))
    xfer.xferReal(refTo(this, 'm_finalHeight'))
    xfer.xferReal(refTo(this, 'm_finalMajorRadius'))
    xfer.xferReal(refTo(this, 'm_finalMinorRadius'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
