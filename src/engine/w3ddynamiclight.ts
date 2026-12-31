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

// Translated to TypeScript and changed: W3DDynamicLight.h and W3DDynamicLight.cpp.

import { LightClass, LightClass_LightType, Vector3 } from './all.ts'

const fround = Math.fround

/** A light that is there for some frames, grows and fades: explosions, the lamps of a police car. */
export class W3DDynamicLight extends LightClass {
  // Values used by HeightMapRenderObjClass to update the height map.
  m_priorEnable = false
  m_processMe = false
  m_prevMinX = 0
  m_prevMinY = 0
  m_prevMaxX = 0
  m_prevMaxY = 0
  m_minX = 0
  m_minY = 0
  m_maxX = 0
  m_maxY = 0
  protected m_enabled = true
  protected m_decayRange = false
  protected m_decayColor = false
  protected m_curDecayFrameCount = 0
  protected m_curIncreaseFrameCount = 0
  protected m_decayFrameCount = 0
  protected m_increaseFrameCount = 0
  protected m_targetRange = 0
  protected readonly m_targetAmbient = new Vector3()
  protected readonly m_targetDiffuse = new Vector3()

  constructor() { super(LightClass_LightType.POINT) }

  override On_Frame_Update(): void {
    if (!this.m_enabled) return
    let factor = 1
    if (this.m_curIncreaseFrameCount > 0 && this.m_increaseFrameCount > 0) {
      // increasing
      this.m_curIncreaseFrameCount--
      factor = fround((this.m_increaseFrameCount - this.m_curIncreaseFrameCount) / this.m_increaseFrameCount)
    } else if (this.m_decayFrameCount !== 0) {
      this.m_curDecayFrameCount--
      if (this.m_curDecayFrameCount === 0) {
        this.m_enabled = false
        return
      }
      factor = fround(this.m_curDecayFrameCount / this.m_decayFrameCount)
    }
    if (this.m_decayRange) this.FarAttenEnd = Math.max(fround(factor * this.m_targetRange), this.FarAttenStart)
    if (this.m_decayColor) {
      this.Ambient.set(this.m_targetAmbient).timesEquals(factor)
      this.Diffuse.set(this.m_targetDiffuse).timesEquals(factor)
    }
  }

  setEnabled(enabled: boolean): void {
    this.m_enabled = enabled
    this.m_decayRange = false
    this.m_decayFrameCount = 0
    this.m_decayColor = false
    this.m_increaseFrameCount = 0
  }
  isEnabled(): boolean { return this.m_enabled }
  /** 0 frameIncreaseTime means it starts out full size/intensity, 0 decay time means it lasts forever. */
  setFrameFade(frameIncreaseTime: number, decayFrameTime: number): void {
    this.m_decayFrameCount = decayFrameTime
    this.m_curDecayFrameCount = decayFrameTime
    this.m_curIncreaseFrameCount = frameIncreaseTime
    this.m_increaseFrameCount = frameIncreaseTime
    this.m_targetAmbient.set(this.Ambient)
    this.m_targetDiffuse.set(this.Diffuse)
    this.m_targetRange = this.FarAttenEnd
  }
  setDecayRange(): void { this.m_decayRange = true }
  setDecayColor(): void { this.m_decayColor = true }
  /** True if the terrain vertex at x,y is outside of the light's influence. */
  cull(x: number, y: number): boolean { return x < this.m_minX || y < this.m_minY || x > this.m_maxX || y > this.m_maxY }
}
