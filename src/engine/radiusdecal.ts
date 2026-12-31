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

// Translated to TypeScript and changed: RadiusDecal.h and RadiusDecal.cpp.

import {
  type Coord3D, type FieldParse, G, INI, LOGICFRAMES_PER_SECOND, PI, type Player, REAL_TO_INT, ref, type Ref, refTo, type Shadow, Shadow_ShadowTypeInfo, ShadowType, Sin, TheShadowNames, type Xfer, XferMode,
} from './all.ts'

const fround = Math.fround

export class RadiusDecal {
  m_template: RadiusDecalTemplate | null = null
  m_decal: Shadow | null = null
  m_empty: boolean = true

  /** A fault of the C++: nothing is copied, and what the decal shows is gone. */
  set(that: RadiusDecal): RadiusDecal {
    if (this !== that) this.clear()
    return this
  }

  destroy(): void {
    RadiusDecal.prototype.clear.call(this)
  }

  xferRadiusDecal(xfer: Xfer | null): void {
    /// @todo implement me
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.clear()
  }

  // please note: it is very important, for game/net sync reasons, to ensure that
  // isEmpty() returns the same value, regardless of whether this decal will
  // be visible to the local player or not.
  isEmpty(): boolean { return this.m_empty }

  clear(): void {
    this.m_template = null
    if (this.m_decal) this.m_decal.release()
    this.m_decal = null
    this.m_empty = true
  }

  update(): void {
    if (this.m_decal && this.m_template) {
      const now = G.TheGameLogic!.getFrame()
      const throbTime = this.m_template.m_opacityThrobTime
      const theta = fround(fround(fround(2 * PI) * fround(now % throbTime)) / fround(throbTime))
      const percent = fround(0.5 * fround(Sin(theta) + 1))
      let opac: number
      if (G.TheGameLogic!.getDrawIconUI()) {
        opac = REAL_TO_INT(fround(fround(this.m_template.m_minOpacity + fround(percent * fround(this.m_template.m_maxOpacity - this.m_template.m_minOpacity))) * 255))
      } else {
        //Scripts turned this off, so don't show them!
        opac = 0
      }
      this.m_decal.setOpacity(opac)
    }
  }

  setPosition(pos: Coord3D): void {
    if (this.m_decal) this.m_decal.setPosition(pos.x, pos.y, pos.z) //world space position of center of decal
  }

  setOpacity(o: number): void {
    if (this.m_decal) this.m_decal.setOpacity(REAL_TO_INT(fround(255 * o)))
  }
}

export class RadiusDecalTemplate {
  m_name: string = ''
  m_shadowType: ShadowType = ShadowType.SHADOW_ALPHA_DECAL
  m_minOpacity: number = 1
  m_maxOpacity: number = 1
  m_opacityThrobTime: number = LOGICFRAMES_PER_SECOND
  m_color: number = 0
  m_onlyVisibleToOwningPlayer: boolean = true

  /** The compiler of the C++ writes these two. */
  set(that: RadiusDecalTemplate): this {
    this.m_name = that.m_name
    this.m_shadowType = that.m_shadowType
    this.m_minOpacity = that.m_minOpacity
    this.m_maxOpacity = that.m_maxOpacity
    this.m_opacityThrobTime = that.m_opacityThrobTime
    this.m_color = that.m_color
    this.m_onlyVisibleToOwningPlayer = that.m_onlyVisibleToOwningPlayer
    return this
  }
  clone(): RadiusDecalTemplate { return new RadiusDecalTemplate().set(this) }

  valid(): boolean { return this.m_name !== '' }

  xferRadiusDecalTemplate(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferAsciiString(refTo(this, 'm_name'))
    const shadowType = new Int32Array([this.m_shadowType])
    xfer.xferUser(shadowType, 4)
    this.m_shadowType = shadowType[0] as ShadowType
    xfer.xferReal(refTo(this, 'm_minOpacity'))
    xfer.xferReal(refTo(this, 'm_maxOpacity'))
    xfer.xferUnsignedInt(refTo(this, 'm_opacityThrobTime'))
    xfer.xferColor(refTo(this, 'm_color'))
    xfer.xferBool(refTo(this, 'm_onlyVisibleToOwningPlayer'))
  }

  // please note: it is very important, for game/net sync reasons, to ensure that
  // a valid radiusdecal is created, even if will not be visible to the local player,
  // since some logic makes decisions based on this.
  createRadiusDecal(pos: Coord3D, radius: number, owningPlayer: Player | null, result: RadiusDecal): void {
    result.clear()

    if (owningPlayer === null) return

    if (this.m_name === '' || radius <= 0) return

    // it is now considered nonEmpty, regardless of the state of m_decal, etc
    result.m_empty = false

    if (!this.m_onlyVisibleToOwningPlayer || owningPlayer.getPlayerIndex() === G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) {
      const decalInfo = new Shadow_ShadowTypeInfo()
      decalInfo.allowUpdates = false // shadow texture will never update
      decalInfo.allowWorldAlign = true // shadow image will wrap around world objects
      decalInfo.m_type = this.m_shadowType
      decalInfo.m_ShadowName = this.m_name // name of your texture
      decalInfo.m_sizeX = fround(radius * 2) // world space dimensions
      decalInfo.m_sizeY = fround(radius * 2) // world space dimensions

      // There is none without a screen. The original has no such run.
      result.m_decal = G.TheProjectedShadowManager?.addDecal_Shadow_ShadowTypeInfo(decalInfo) ?? null
      if (result.m_decal) {
        result.m_decal.setAngle(0)
        result.m_decal.setColor(this.m_color === 0 ? owningPlayer.getPlayerColor() : this.m_color)
        result.m_decal.setPosition(pos.x, pos.y, pos.z)
        result.m_template = this
      }
    }
  }

  static parseRadiusDecalTemplate(ini: INI, instance: unknown, store: Ref<RadiusDecalTemplate>, userData: unknown): void {
    ini.initFromINI(store.value, dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<RadiusDecalTemplate>[] = [
  ['Texture', INI.parseAsciiString, null, 'm_name'],
  ['Style', INI.parseBitString32, TheShadowNames, 'm_shadowType'],
  ['OpacityMin', INI.parsePercentToReal, null, 'm_minOpacity'],
  ['OpacityMax', INI.parsePercentToReal, null, 'm_maxOpacity'],
  ['OpacityThrobTime', INI.parseDurationUnsignedInt, null, 'm_opacityThrobTime'],
  ['Color', INI.parseColorInt, null, 'm_color'],
  ['OnlyVisibleToOwningPlayer', INI.parseBool, null, 'm_onlyVisibleToOwningPlayer'],
  [null, null, null, 0],
]
