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

// Translated to TypeScript and changed: SwayClientUpdate.h and SwayClientUpdate.cpp.

import {
  ClientUpdateModule, Cos, G, GameClientRandomValueReal, Matrix3D, type Module, type ModuleData, type NameKeyType, ObjectStatusTypes, PI, StaticNameKey, type Thing, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SwayClientUpdate')

const clientUpdate_xfrm = new Matrix3D()

/** The tree sway client update module */
export class SwayClientUpdate extends ClientUpdateModule {
  m_curValue: number = 0
  m_curAngle: number = 0
  m_curDelta: number = 0
  m_curAngleLimit: number = 0
  /** Angle that the tree leans away from the wind. */
  m_leanAngle: number = 0
  /** so that we never match the first time */
  m_curVersion: number = -1
  m_swaying: boolean = true
  m_unused: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    // don't do updateSway here; wait till the first time we go thru our update loop.
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SwayClientUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }

  /** Update the sway parameters. */
  updateSway(): void {
    const info = G.TheScriptEngine!.getBreezeInfo()
    if (info.m_randomness === 0) {
      this.m_curValue = 0
    }
    const delta = fround(info.m_randomness * 0.5)
    this.m_curAngleLimit = fround(info.m_intensity * GameClientRandomValueReal(fround(1 - delta), fround(1 + delta)))
    this.m_curDelta = fround(fround(fround(2 * PI) / info.m_breezePeriod) * GameClientRandomValueReal(fround(1 - delta), fround(1 + delta)))
    this.m_leanAngle = fround(info.m_lean * GameClientRandomValueReal(fround(1 - delta), fround(1 + delta)))
    this.m_curVersion = info.m_breezeVersion
  }

  /** The client update callback. */
  override clientUpdate(): void {
    if (!this.m_swaying) return

    const draw = this.getDrawable()

    // if breeze changes, always process the full update, even if not visible,
    // so that things offscreen won't 'pop' when first viewed
    const info = G.TheScriptEngine!.getBreezeInfo()
    if (info.m_breezeVersion !== this.m_curVersion) {
      this.updateSway()
    } else {
      // Otherwise, only update visible drawables
      if (!draw || !draw.isVisible()) return
    }

    this.m_curValue = fround(this.m_curValue + this.m_curDelta)
    if (this.m_curValue > fround(2 * PI)) this.m_curValue = fround(this.m_curValue - fround(2 * PI))
    const cosine = Cos(this.m_curValue)

    const targetAngle = fround(fround(cosine * this.m_curAngleLimit) + this.m_leanAngle)
    const deltaAngle = fround(targetAngle - this.m_curAngle)

    const xfrm = clientUpdate_xfrm.set(draw!.getInstanceMatrix()!)
    xfrm.In_Place_Pre_Rotate_X(fround(-deltaAngle * info.m_directionVec.x))
    xfrm.In_Place_Pre_Rotate_Y(fround(deltaAngle * info.m_directionVec.y))
    draw!.setInstanceMatrix(xfrm)

    this.m_curAngle = targetAngle

    // burned things don't sway.
    const obj = draw!.getObject()
    if (obj && obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_BURNED)) this.stopSway()
  }

  stopSway(): void {
    this.m_swaying = false
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // cur value
    xfer!.xferReal(refTo(this, 'm_curValue'))

    // cur angle
    xfer!.xferReal(refTo(this, 'm_curAngle'))

    // cur delta
    xfer!.xferReal(refTo(this, 'm_curDelta'))

    // cur angle limit
    xfer!.xferReal(refTo(this, 'm_curAngleLimit'))

    // lean angle
    xfer!.xferReal(refTo(this, 'm_leanAngle'))

    // cur version
    xfer!.xferShort(refTo(this, 'm_curVersion'))

    // swaying
    xfer!.xferBool(refTo(this, 'm_swaying'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()

    this.updateSway()
  }
}
