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

// Translated to TypeScript and changed: DynamicShroudClearingRangeUpdate.cpp and DynamicShroudClearingRangeUpdate.h.

import {
  Coord3D, DynamicShroudClearingRangeUpdate_DSCRU_STATE, type FieldParse, G, GRID_FX_DECAL_COUNT, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, PI, RadiusDecal, RadiusDecalTemplate,
  StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WWMath, type Xfer, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

const { DSCRU_NOT_STARTED_YET, DSCRU_GROWING, DSCRU_SUSTAINING, DSCRU_SHRINKING, DSCRU_DONE_FOREVER, DSCRU_SLEEPING } = DynamicShroudClearingRangeUpdate_DSCRU_STATE

const nk = new StaticNameKey('DynamicShroudClearingRangeUpdate')

/** Of animateGridDecals, which runs each frame. */
const pos = new Coord3D()

const dataFieldParse: readonly FieldParse<DynamicShroudClearingRangeUpdateModuleData>[] = [
  ['ChangeInterval', INI.parseDurationUnsignedInt, null, 'm_changeInterval'],
  ['GrowInterval', INI.parseDurationUnsignedInt, null, 'm_growInterval'],
  ['ShrinkDelay', INI.parseDurationUnsignedInt, null, 'm_shrinkDelay'],
  ['ShrinkTime', INI.parseDurationUnsignedInt, null, 'm_shrinkTime'],
  ['GrowDelay', INI.parseDurationUnsignedInt, null, 'm_growDelay'],
  ['GrowTime', INI.parseDurationUnsignedInt, null, 'm_growTime'],
  ['FinalVision', INI.parseReal, null, 'm_finalVision'],
  ['GridDecalTemplate', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_gridDecalTemplate'],
  [null, null, null, 0],
]

export class DynamicShroudClearingRangeUpdateModuleData extends UpdateModuleData {
  /** wait until */
  m_shrinkDelay = 0
  /** then shrink this fast */
  m_shrinkTime = 0
  /** wait until */
  m_growDelay = 0
  /** then grow this fast */
  m_growTime = 0
  /** Then change to this */
  m_finalVision = 0
  /** And update my Object every this long */
  m_changeInterval = 0
  /** Update every this long while growing */
  m_growInterval = 0
  /** For the pseudo-wireframe decal effect */
  m_gridDecalTemplate = new RadiusDecalTemplate()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/**
 * Changes the object's shroud clearing range. m_stateCountDown runs from right to left:
 *
 *  doneForeverFrame
 *  o                |                                     shrinkdelay                    |
 *  |<-----------------------------------stateCountDown---------------------------------->|
 *  |  shrinktime    |                                     |   growtime  |   growdelay    |
 *  |                shrinkStartDeadline                   sustain       growStartDeadline|
 */
export class DynamicShroudClearingRangeUpdate extends UpdateModule {
  declare m_state: DynamicShroudClearingRangeUpdate_DSCRU_STATE
  declare m_stateCountDown: number
  declare m_totalFrames: number
  declare m_growStartDeadline: number
  declare m_sustainDeadline: number
  declare m_shrinkStartDeadline: number
  /** Just in case interval and state timing goes awry. This supersedes and makes us quit */
  declare m_doneForeverFrame: number
  /** How long till I change my vision range again */
  declare m_changeIntervalCountdown: number
  declare m_decalsCreated: boolean
  declare m_visionChangePerInterval: number
  /** What is my objects native vision range? */
  declare m_nativeClearingRange: number
  declare m_currentClearingRange: number
  m_gridDecal: RadiusDecal[] = Array.from({ length: GRID_FX_DECAL_COUNT }, () => new RadiusDecal())

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const md = moduleData as DynamicShroudClearingRangeUpdateModuleData
    this.m_changeIntervalCountdown = 0
    this.m_visionChangePerInterval = 0

    this.m_stateCountDown = (md.m_shrinkDelay + md.m_shrinkTime) | 0 // total time
    this.m_totalFrames = Math.max(1, this.m_stateCountDown)
    this.m_shrinkStartDeadline = (this.m_stateCountDown - md.m_shrinkDelay) >>> 0
    this.m_growStartDeadline = (this.m_stateCountDown - md.m_growDelay) >>> 0
    this.m_sustainDeadline = (this.m_growStartDeadline - md.m_growTime) >>> 0

    this.m_doneForeverFrame = (G.TheGameLogic!.getFrame() + this.m_stateCountDown) >>> 0 // a failsafe to force a shutdown on schedule

    this.m_decalsCreated = false
    this.m_nativeClearingRange = 200 // a sensible default
    this.m_currentClearingRange = 0

    this.m_state = DSCRU_NOT_STARTED_YET

    const obj = this.getObject()
    if (!obj) return
    const controller = obj.getControllingPlayer()
    if (!controller) return

    this.m_nativeClearingRange = obj.getShroudClearingRange() // capture this before we start monkeying with it

    for (let d = 0; d < GRID_FX_DECAL_COUNT; ++d) this.m_gridDecal[d]!.clear()
  }

  override destroy(): void {
    this.killGridDecals() // just in case
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DynamicShroudClearingRangeUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDynamicShroudClearingRangeUpdateModuleData(): DynamicShroudClearingRangeUpdateModuleData { return this.getModuleData() as DynamicShroudClearingRangeUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DynamicShroudClearingRangeUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DynamicShroudClearingRangeUpdateModuleData.buildFieldParse)
    return data
  }

  createGridDecals(tmpl: RadiusDecalTemplate, radius: number, pos: Coord3D): void {
    for (let d = 0; d < GRID_FX_DECAL_COUNT; ++d) {
      this.m_gridDecal[d]!.clear()
      tmpl.createRadiusDecal(pos, radius, this.getObject()!.getControllingPlayer(), this.m_gridDecal[d]!)
      this.m_gridDecal[d]!.setPosition(pos)
    }
  }

  animateGridDecals(): void {
    const ctr = this.getObject()!.getPosition()!
    pos.z = 0

    const radius = fround(this.m_currentClearingRange + fround(Math.imul(this.m_totalFrames - this.m_stateCountDown, 2)))
    let angle = 0
    const angleInc = fround(fround(PI * 2) / GRID_FX_DECAL_COUNT)
    const opacity = fround(1 - fround(this.m_currentClearingRange / this.m_nativeClearingRange))

    for (let d = 0; d < GRID_FX_DECAL_COUNT; ++d) {
      pos.x = fround(ctr.x + fround(WWMath.Sinf(angle) * radius))
      pos.y = fround(ctr.y + fround(WWMath.Cosf(angle) * radius))

      pos.x = fround(pos.x - (toInt(pos.x) % 23))
      pos.y = fround(pos.y - (toInt(pos.y) % 23))

      this.m_gridDecal[d]!.setPosition(pos)
      this.m_gridDecal[d]!.setOpacity(opacity)
      angle = fround(angle + angleInc)
    }
  }

  killGridDecals(): void {
    for (let d = 0; d < GRID_FX_DECAL_COUNT; ++d) this.m_gridDecal[d]!.clear()
  }

  override update(): UpdateSleepTime {
    if (this.m_state === DSCRU_SLEEPING) return UpdateSleepTime.UPDATE_SLEEP_NONE
    // Housekeeping
    const me = this.getObject()!
    const md = this.getDynamicShroudClearingRangeUpdateModuleData()
    const currentFrame = G.TheGameLogic!.getFrame()

    if (!this.m_decalsCreated) {
      this.createGridDecals(md.m_gridDecalTemplate, 100, me.getPosition()!)
      this.m_decalsCreated = true
    }

    // The deadlines are unsigned: one that would lie before 0 is a very large number.
    if (this.m_stateCountDown <= 0 || currentFrame > this.m_doneForeverFrame) this.m_state = DSCRU_DONE_FOREVER
    else if (this.m_stateCountDown <= this.m_shrinkStartDeadline) this.m_state = DSCRU_SHRINKING
    else if (this.m_stateCountDown <= this.m_sustainDeadline) this.m_state = DSCRU_SUSTAINING
    else if (this.m_stateCountDown <= this.m_growStartDeadline) this.m_state = DSCRU_GROWING

    switch (this.m_state) {
      case DSCRU_NOT_STARTED_YET:
        this.animateGridDecals()
        break
      case DSCRU_GROWING:
        this.animateGridDecals()

        this.m_currentClearingRange = fround(this.m_currentClearingRange + fround(this.m_nativeClearingRange / Math.max(1, fround(md.m_growTime))))
        if (this.m_currentClearingRange >= this.m_nativeClearingRange) this.m_state = DSCRU_SUSTAINING
        break
      case DSCRU_SUSTAINING:
        this.m_currentClearingRange = this.m_nativeClearingRange
        this.killGridDecals()
        break
      case DSCRU_SHRINKING:
        this.m_currentClearingRange = fround(this.m_currentClearingRange - fround(fround(this.m_nativeClearingRange - md.m_finalVision) / Math.max(1, fround(md.m_shrinkTime))))
        break
      case DSCRU_DONE_FOREVER:
        this.killGridDecals()
        this.m_currentClearingRange = md.m_finalVision
        break
    }

    // it is important that this gets called every frame without sleeping
    // because it handles animation and may need to respond to changing vision range from scripts & stuff
    if (this.m_stateCountDown > 0) this.m_stateCountDown--

    if (this.m_changeIntervalCountdown > 0) this.m_changeIntervalCountdown--
    else {
      // reset per change timer
      this.m_changeIntervalCountdown = this.m_state === DSCRU_GROWING ? md.m_growInterval : md.m_changeInterval
      me.setShroudClearingRange(this.m_currentClearingRange)
      // We are done forever, and have done the final update, so sleep.
      if (this.m_state === DSCRU_DONE_FOREVER) this.m_state = DSCRU_SLEEPING
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** The state itself is not saved. */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferInt(refTo(this, 'm_stateCountDown'))
    xfer!.xferInt(refTo(this, 'm_totalFrames'))
    xfer!.xferUnsignedInt(refTo(this, 'm_growStartDeadline'))
    xfer!.xferUnsignedInt(refTo(this, 'm_sustainDeadline'))
    xfer!.xferUnsignedInt(refTo(this, 'm_shrinkStartDeadline'))
    xfer!.xferUnsignedInt(refTo(this, 'm_doneForeverFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_changeIntervalCountdown'))
    xfer!.xferBool(refTo(this, 'm_decalsCreated'))
    xfer!.xferReal(refTo(this, 'm_visionChangePerInterval'))
    xfer!.xferReal(refTo(this, 'm_nativeClearingRange'))
    xfer!.xferReal(refTo(this, 'm_currentClearingRange'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
