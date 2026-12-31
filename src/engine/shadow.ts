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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Shadow.h. Take this line away when the file is translated.

import { ShadowType, untranslated } from './all.ts'

export class Shadow {
  m_isEnabled: boolean = false
  m_isInvisibleEnabled: boolean = false
  m_opacity: number = 0
  m_color: number = 0
  m_type: ShadowType = 0 as ShadowType
  m_diffuse: number = 0
  m_x: number = 0
  m_y: number = 0
  m_z: number = 0
  m_oowDecalSizeX: number = 0
  m_oowDecalSizeY: number = 0
  m_decalSizeX: number = 0
  m_decalSizeY: number = 0
  m_localAngle: number = 0
  constructor() {  }
  enableShadowInvisible(isEnabled: boolean): void { return untranslated('Shadow::enableShadowInvisible') }
  enableShadowRender(isEnabled: boolean): void { return untranslated('Shadow::enableShadowRender') }
  isRenderEnabled(): boolean { return untranslated('Shadow::isRenderEnabled') }
  isInvisibleEnabled(): boolean { return untranslated('Shadow::isInvisibleEnabled') }
  release(): void { return untranslated('Shadow::release = 0') }
  setOpacity(value: number): void { return untranslated('Shadow::setOpacity') }
  setColor(value: number): void { return untranslated('Shadow::setColor') }
  setAngle(angle: number): void { return untranslated('Shadow::setAngle') }
  setPosition(x: number, y: number, z: number): void { return untranslated('Shadow::setPosition') }
  setSize(sizeX: number, sizeY: number): void { return untranslated('Shadow::setSize') }
}

export class Shadow_ShadowTypeInfo {
  m_ShadowName: string = ''
  m_type: ShadowType = 0 as ShadowType
  allowUpdates: boolean = false
  allowWorldAlign: boolean = false
  m_sizeX: number = 0
  m_sizeY: number = 0
  m_offsetX: number = 0
  m_offsetY: number = 0
}

export class ProjectedShadowManager {
  destroy(): void { return untranslated('ProjectedShadowManager::~ProjectedShadowManager') }
  addDecal(arg0: unknown, shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null { return untranslated('ProjectedShadowManager::addDecal = 0') }
  addDecal_Shadow_ShadowTypeInfo(shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null { return untranslated('ProjectedShadowManager::addDecal(Shadow::ShadowTypeInfo *) = 0') }
}
