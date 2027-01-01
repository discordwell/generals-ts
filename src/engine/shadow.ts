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

// Translated to TypeScript and changed: Shadow.h. TheProjectedShadowManager is in G, MAX_SHADOW_LIGHTS in constants.ts, TheShadowNames in enums.ts.

import { type Int, REAL_TO_INT, type Real, type RenderObjClass, ShadowType, type UnsignedInt } from './all.ts'

const fround = Math.fround

/** Interface to all shadow objects. */
export abstract class Shadow {
  /** toggle to turn rendering of this shadow on/off. */
  m_isEnabled = false
  /** if set, overrides and causes no rendering. */
  m_isInvisibleEnabled = false
  /** value between 0 (transparent) and 255 (opaque) */
  m_opacity: UnsignedInt = 0x000000ff
  /** color in ARGB format. (Alpha is ignored). */
  m_color: UnsignedInt = 0xffffffff
  /** type of projection */
  m_type: number = ShadowType.SHADOW_NONE
  /** diffuse color used to tint/fade shadow. */
  m_diffuse: Int = 0xffffffff | 0
  /** world position of shadow center when not bound to robj/drawable. */
  m_x: Real = 0
  m_y: Real = 0
  m_z: Real = 0
  /** 1/(world space extent of texture in x direction) */
  m_oowDecalSizeX: Real = 0
  m_oowDecalSizeY: Real = 0
  /** world space extent of texture in x direction */
  m_decalSizeX: Real = 0
  m_decalSizeY: Real = 0
  /** yaw or rotation around z-axis of shadow image when not bound to robj/drawable. */
  m_localAngle: Real = 0

  /** if this is set, then no render will occur, even if enableShadowRender() is enabled. Used by Shroud. */
  enableShadowInvisible(isEnabled: boolean): void { this.m_isInvisibleEnabled = isEnabled }
  /** Nobody needs to look whether it is drawn, until it rests no more: its object is out of sight, or somebody else draws both. Not in the C++. */
  rest(_isResting: boolean): void {}
  /** So far from the object a part of the box can lie in which its shadow is looked for. Not in the C++. */
  getExtent(): number { return 0 }
  enableShadowRender(isEnabled: boolean): void { this.m_isEnabled = isEnabled }
  /** release this shadow from suitable manager. */
  abstract release(): void

  /** adjust opacity of decal/shadow */
  setOpacity(value: Int): void {
    this.m_opacity = value >>> 0

    if (this.m_type & ShadowType.SHADOW_ALPHA_DECAL) this.m_diffuse = ((this.m_color & 0x00ffffff) + (value << 24)) | 0
    else if (this.m_type & ShadowType.SHADOW_ADDITIVE_DECAL) this.m_diffuse = this.additiveDiffuse()
  }

  /** adjust ARGB color of decal/shadow */
  setColor(value: Int): void {
    this.m_color = value & 0x00ffffff // filter out alpha

    if (this.m_type & ShadowType.SHADOW_ALPHA_DECAL) this.m_diffuse = this.m_color | (this.m_opacity << 24)
    else if (this.m_type & ShadowType.SHADOW_ADDITIVE_DECAL) this.m_diffuse = this.additiveDiffuse()
  }

  /** The three parts of the color fall on one another, in the original too. */
  private additiveDiffuse(): Int {
    const fvalue = fround(fround(this.m_opacity) / 255)
    return REAL_TO_INT(fround((this.m_color & 0xff) * fvalue)) | REAL_TO_INT(fround(((this.m_color >> 8) & 0xff) * fvalue)) | REAL_TO_INT(fround(((this.m_color >> 16) & 0xff) * fvalue))
  }

  /** adjust orientation around z-axis */
  setAngle(angle: Real): void { this.m_localAngle = angle }

  setPosition(x: Real, y: Real, z: Real): void {
    this.m_x = x
    this.m_y = y
    this.m_z = z
  }

  setSize(sizeX: Real, sizeY: Real): void {
    this.m_decalSizeX = sizeX
    this.m_decalSizeY = sizeY
    this.m_oowDecalSizeX = sizeX === 0 ? 0 : fround(1 / sizeX)
    this.m_oowDecalSizeY = sizeY === 0 ? 0 : fround(1 / sizeY)
  }
}

export class Shadow_ShadowTypeInfo {
  /** when set, overrides the default model shadow (used mostly for Decals). */
  m_ShadowName = ''
  /** type of shadow */
  m_type: ShadowType = ShadowType.SHADOW_NONE
  /** world size of decal projection */
  m_sizeX: Real = 0
  m_sizeY: Real = 0
  /** world shift along x axis */
  m_offsetX: Real = 0
  m_offsetY: Real = 0
}

export abstract class ProjectedShadowManager {
  destroy(): void {}
  /** add a non-shadow decal */
  abstract addDecal(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null
  /** add a non-shadow decal which does not follow an object. */
  abstract addDecal_Shadow_ShadowTypeInfo(shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null
}
