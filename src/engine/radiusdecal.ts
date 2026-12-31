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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/RadiusDecal.h. Take this line away when the file is translated.

import { Coord3D, INI, Player, type Ref, Shadow, ShadowType, Xfer, untranslated } from './all.ts'

export class RadiusDecal {
  m_template: RadiusDecalTemplate | null = null
  m_decal: Shadow | null = null
  m_empty: boolean = false
  /** The C++ has others: (const RadiusDecal &) */
  constructor() {  }
  set(that: RadiusDecal): RadiusDecal { return untranslated('RadiusDecal::operator=') }
  destroy(): void { return untranslated('RadiusDecal::~RadiusDecal') }
  xferRadiusDecal(xfer: Xfer | null): void { return untranslated('RadiusDecal::xferRadiusDecal') }
  isEmpty(): boolean { return untranslated('RadiusDecal::isEmpty') }
  clear(): void { return untranslated('RadiusDecal::clear') }
  update(): void { return untranslated('RadiusDecal::update') }
  setPosition(pos: Coord3D): void { return untranslated('RadiusDecal::setPosition') }
  setOpacity(o: number): void { return untranslated('RadiusDecal::setOpacity') }
}

export class RadiusDecalTemplate {
  m_name: string = ''
  m_shadowType: ShadowType = 0 as ShadowType
  m_minOpacity: number = 0
  m_maxOpacity: number = 0
  m_opacityThrobTime: number = 0
  m_color: number = 0
  m_onlyVisibleToOwningPlayer: boolean = false
  constructor() {  }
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
  valid(): boolean { return untranslated('RadiusDecalTemplate::valid') }
  xferRadiusDecalTemplate(xfer: Xfer | null): void { return untranslated('RadiusDecalTemplate::xferRadiusDecalTemplate') }
  createRadiusDecal(pos: Coord3D, radius: number, owningPlayer: Player | null, result: RadiusDecal): void { return untranslated('RadiusDecalTemplate::createRadiusDecal') }
  static parseRadiusDecalTemplate(ini: INI, instance: unknown, store: Ref<RadiusDecalTemplate>, userData: unknown): void { return untranslated('RadiusDecalTemplate::parseRadiusDecalTemplate') }
}
