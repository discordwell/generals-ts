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

// Translated to TypeScript and changed: W3DRopeDraw.h and W3DRopeDraw.cpp.

import {
  type Coord3D, Cos, DrawModule, GameClientRandomValueReal, type Line3DClass_StandIn, type Matrix3D, type Module, type ModuleData, type NameKeyType, PI, RGBColor, type RopeDrawInterface, Sin, StaticNameKey,
  type Thing, Vector3, W3DDisplay, type Xfer, XferMode, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DRopeDraw')

const TWO_PI = fround(2 * PI)

/** Of buildSegments and doDrawModule. */
const start = new Vector3()
const end = new Vector3()

interface SegInfo {
  line: Line3DClass_StandIn | null
  softLine: Line3DClass_StandIn | null
  wobbleAxisX: number
  wobbleAxisY: number
}

/** W3D rope draw */
export class W3DRopeDraw extends DrawModule implements RopeDrawInterface {
  /** the rope render object in the W3D scene */
  m_segments: SegInfo[] = []
  /** length of rope */
  m_curLen = 0
  /** length of rope */
  m_maxLen = 1
  /** width of rope */
  m_width = 0.5
  /** color of rope */
  m_color = new RGBColor(0, 0, 0)
  m_curSpeed = 0
  m_maxSpeed = 0
  m_accel = 0
  m_wobbleLen = 1 // huge
  m_wobbleAmp = 0
  /** The C++'s constructor leaves it out. */
  m_wobbleRate = 0
  m_curWobblePhase = 0
  m_curZOffset = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DRopeDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override getRopeDrawInterface(): RopeDrawInterface | null { return this }

  buildSegments(): void {
    this.m_segments.length = 0

    const numSegs = Math.ceil(fround(this.m_maxLen / this.m_wobbleLen)) | 0
    const eachLen = fround(this.m_maxLen / fround(numSegs))
    const pos = this.getDrawable()!.getPosition()!.clone()
    for (let i = 0; i < numSegs; ++i, pos.z = fround(pos.z + eachLen)) {
      const axis = GameClientRandomValueReal(0, TWO_PI)
      const info: SegInfo = { line: null, softLine: null, wobbleAxisX: Cos(axis), wobbleAxisY: Sin(axis) }

      if (W3DDisplay.m_lines) {
        start.Set(pos.x, pos.y, pos.z)
        end.Set(pos.x, pos.y, fround(pos.z + eachLen))
        const { red, green, blue } = this.m_color
        info.line = W3DDisplay.m_lines.newLine3DClass(start, end, fround(this.m_width * 0.5), red, green, blue, 1)
        info.softLine = W3DDisplay.m_lines.newLine3DClass(start, end, this.m_width, red, green, blue, 0.5)

        W3DDisplay.m_3DScene!.Add_Render_Object(info.line)
        W3DDisplay.m_3DScene!.Add_Render_Object(info.softLine)
      }
      this.m_segments.push(info)
    }
  }

  tossSegments(): void {
    // remove tracer from the scene and delete
    for (const it of this.m_segments) {
      if (it.line) W3DDisplay.m_3DScene!.Remove_Render_Object(it.line)
      if (it.softLine) W3DDisplay.m_3DScene!.Remove_Render_Object(it.softLine)
    }
    this.m_segments.length = 0
  }

  initRopeParms(length: number, width: number, color: RGBColor, wobbleLen: number, wobbleAmp: number, wobbleRate: number): void {
    this.m_maxLen = Math.max(1, length)
    this.m_curLen = 0
    this.m_width = width
    this.m_color.set(color)
    this.m_wobbleLen = Math.min(this.m_maxLen, wobbleLen)
    this.m_wobbleAmp = wobbleAmp
    this.m_wobbleRate = wobbleRate
    this.m_curZOffset = 0

    this.tossSegments()
    this.buildSegments()
  }

  setRopeCurLen(length: number): void {
    this.m_curLen = length
  }

  setRopeSpeed(curSpeed: number, maxSpeed: number, accel: number): void {
    this.m_curSpeed = curSpeed
    this.m_maxSpeed = maxSpeed
    this.m_accel = accel
  }

  override destroy(): void {
    this.tossSegments()
    super.destroy()
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {
    if (this.m_segments.length === 0) this.buildSegments()

    if (this.m_segments.length !== 0) {
      const deflection = fround(Sin(this.m_curWobblePhase) * this.m_wobbleAmp)
      const pos = this.getDrawable()!.getPosition()!
      start.Set(pos.x, pos.y, fround(pos.z + this.m_curZOffset))
      const eachLen = fround(this.m_curLen / fround(this.m_segments.length))
      for (const it of this.m_segments) {
        end.Set(fround(pos.x + fround(deflection * it.wobbleAxisX)), fround(pos.y + fround(deflection * it.wobbleAxisY)), fround(start.Z - eachLen))
        if (it.line) it.line.Reset(start, end)
        if (it.softLine) it.softLine.Reset(start, end)
        start.set(end)
      }
    }

    this.m_curWobblePhase = fround(this.m_curWobblePhase + this.m_wobbleRate)
    if (this.m_curWobblePhase > TWO_PI) this.m_curWobblePhase = fround(this.m_curWobblePhase - TWO_PI)

    this.m_curZOffset = fround(this.m_curZOffset + this.m_curSpeed)
    this.m_curSpeed = fround(this.m_curSpeed + this.m_accel)
    if (this.m_curSpeed > this.m_maxSpeed) this.m_curSpeed = this.m_maxSpeed
    else if (this.m_curSpeed < -this.m_maxSpeed) this.m_curSpeed = -this.m_maxSpeed
  }

  override setShadowsEnabled(enable: boolean): void {}
  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setFullyObscuredByShroud(fullyObscured: boolean): void {}
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {}
  override reactToGeometryChange(): void {}

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // m_segments is not saved

    // cur len
    xfer!.xferReal(refTo(this, 'm_curLen'))

    // max len
    xfer!.xferReal(refTo(this, 'm_maxLen'))

    // width
    xfer!.xferReal(refTo(this, 'm_width'))

    // color
    xfer!.xferRGBColor(this.m_color)

    // cur speed
    xfer!.xferReal(refTo(this, 'm_curSpeed'))

    // max speed
    xfer!.xferReal(refTo(this, 'm_maxSpeed'))

    // acceleration
    xfer!.xferReal(refTo(this, 'm_accel'))

    // wobble len
    xfer!.xferReal(refTo(this, 'm_wobbleLen'))

    // wobble amp
    xfer!.xferReal(refTo(this, 'm_wobbleAmp'))

    // wobble rate
    xfer!.xferReal(refTo(this, 'm_wobbleRate'))

    // current wobble phase
    xfer!.xferReal(refTo(this, 'm_curWobblePhase'))

    // cur Z offset
    xfer!.xferReal(refTo(this, 'm_curZOffset'))

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.tossSegments()
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
