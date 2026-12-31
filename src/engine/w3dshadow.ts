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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DShadow.h. Take this line away when the file is translated.

import { Drawable, RenderObjClass, Shadow, Shadow_ShadowTypeInfo, TimeOfDay, Vector3, untranslated } from './all.ts'

export class W3DShadowManager {
  m_isShadowScene: boolean = false
  m_shadowColor: number = 0
  m_stencilShadowMask: number = 0
  constructor() {  }
  destroy(): void { return untranslated('W3DShadowManager::~W3DShadowManager') }
  init(): boolean { return untranslated('W3DShadowManager::init') }
  queueShadows(state: boolean): void { return untranslated('W3DShadowManager::queueShadows') }
  Reset(): void { return untranslated('W3DShadowManager::Reset') }
  addShadow(robj: RenderObjClass | null, shadowInfo?: Shadow_ShadowTypeInfo | null, draw?: Drawable | null): Shadow | null { return untranslated('W3DShadowManager::addShadow') }
  removeShadow(shadow: Shadow | null): void { return untranslated('W3DShadowManager::removeShadow') }
  removeAllShadows(): void { return untranslated('W3DShadowManager::removeAllShadows') }
  setShadowColor(color: number): void { return untranslated('W3DShadowManager::setShadowColor') }
  getShadowColor(): number { return untranslated('W3DShadowManager::getShadowColor') }
  setLightPosition(lightIndex: number, x: number, y: number, z: number): void { return untranslated('W3DShadowManager::setLightPosition') }
  setTimeOfDay(tod: TimeOfDay): void { return untranslated('W3DShadowManager::setTimeOfDay') }
  invalidateCachedLightPositions(): void { return untranslated('W3DShadowManager::invalidateCachedLightPositions') }
  getLightPosWorld(lightIndex: number): Vector3 { return untranslated('W3DShadowManager::getLightPosWorld') }
  isShadowScene(): boolean { return untranslated('W3DShadowManager::isShadowScene') }
  setStencilShadowMask(mask: number): void { return untranslated('W3DShadowManager::setStencilShadowMask') }
  getStencilShadowMask(): number { return untranslated('W3DShadowManager::getStencilShadowMask') }
  RenderShadows(): void { return untranslated('W3DShadowManager::RenderShadows') }
  ReleaseResources(): void { return untranslated('W3DShadowManager::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DShadowManager::ReAcquireResources') }
}
