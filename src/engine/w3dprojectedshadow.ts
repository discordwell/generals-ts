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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DProjectedShadow.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, Drawable, LightEnvironmentClass, Matrix3D, ProjectedShadowManager, RenderInfoClass, RenderObjClass, Shadow, ShadowType, Shadow_ShadowTypeInfo, SpecialRenderInfoClass, TexProjectClass, TextureClass, Vector3, blank, untranslated } from './all.ts'

export class W3DProjectedShadowManager extends ProjectedShadowManager {
  m_shadowList: W3DProjectedShadow | null = null
  m_decalList: W3DProjectedShadow | null = null
  m_dynamicRenderTarget: TextureClass | null = null
  m_renderTargetHasAlpha: boolean = false
  m_shadowCamera: CameraClass | null = null
  m_shadowLightEnv: LightEnvironmentClass = blank(() => new LightEnvironmentClass())
  m_shadowContext: SpecialRenderInfoClass | null = null
  m_W3DShadowTextureManager: unknown = null
  m_numDecalShadows: number = 0
  m_numProjectionShadows: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProjectedShadowManager>));  }
  override destroy(): void { return untranslated('W3DProjectedShadowManager::~W3DProjectedShadowManager') }
  init(): boolean { return untranslated('W3DProjectedShadowManager::init') }
  reset(): void { return untranslated('W3DProjectedShadowManager::reset') }
  shutdown(): void { return untranslated('W3DProjectedShadowManager::shutdown') }
  renderShadows(rinfo: RenderInfoClass): number { return untranslated('W3DProjectedShadowManager::renderShadows') }
  ReleaseResources(): void { return untranslated('W3DProjectedShadowManager::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DProjectedShadowManager::ReAcquireResources') }
  invalidateCachedLightPositions(): void { return untranslated('W3DProjectedShadowManager::invalidateCachedLightPositions') }
  override addDecal(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null { return untranslated('W3DProjectedShadowManager::addDecal') }
  override addDecal_Shadow_ShadowTypeInfo(shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null { return untranslated('W3DProjectedShadowManager::addDecal(Shadow::ShadowTypeInfo *)') }
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null, draw: Drawable | null): W3DProjectedShadow | null { return untranslated('W3DProjectedShadowManager::addShadow') }
  createDecalShadow(shadowInfo: Shadow_ShadowTypeInfo | null): W3DProjectedShadow | null { return untranslated('W3DProjectedShadowManager::createDecalShadow') }
  removeShadow(shadow: W3DProjectedShadow | null): void { return untranslated('W3DProjectedShadowManager::removeShadow') }
  removeAllShadows(): void { return untranslated('W3DProjectedShadowManager::removeAllShadows') }
  getRenderTarget(): TextureClass | null { return untranslated('W3DProjectedShadowManager::getRenderTarget') }
  getRenderContext(): SpecialRenderInfoClass | null { return untranslated('W3DProjectedShadowManager::getRenderContext') }
  updateRenderTargetTextures(): void { return untranslated('W3DProjectedShadowManager::updateRenderTargetTextures') }
  queueDecal(shadow: W3DProjectedShadow | null): void { return untranslated('W3DProjectedShadowManager::queueDecal') }
  queueSimpleDecal(shadow: W3DProjectedShadow | null): void { return untranslated('W3DProjectedShadowManager::queueSimpleDecal') }
  flushDecals(texture: unknown, type: ShadowType): void { return untranslated('W3DProjectedShadowManager::flushDecals') }
  renderProjectedTerrainShadow(shadow: W3DProjectedShadow | null, box: AABoxClass): number { return untranslated('W3DProjectedShadowManager::renderProjectedTerrainShadow') }
}

export class W3DProjectedShadow extends Shadow {
  m_shadowTexture: (unknown)[] = Array.from({ length: 1 }, () => null)
  m_shadowProjector: TexProjectClass | null = null
  m_robj: RenderObjClass | null = null
  m_lastObjPosition: Vector3 = blank(() => new Vector3())
  m_next: W3DProjectedShadow | null = null
  m_allowWorldAlign: boolean = false
  m_decalOffsetU: number = 0
  m_decalOffsetV: number = 0
  m_flags: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Shadow>));  }
  destroy(): void { return untranslated('W3DProjectedShadow::~W3DProjectedShadow') }
  setRenderObject(robj: RenderObjClass | null): void { return untranslated('W3DProjectedShadow::setRenderObject') }
  setObjPosHistory(pos: Vector3): void { return untranslated('W3DProjectedShadow::setObjPosHistory') }
  setTexture(lightIndex: number, texture: unknown): void { return untranslated('W3DProjectedShadow::setTexture') }
  update(): void { return untranslated('W3DProjectedShadow::update') }
  init(): void { return untranslated('W3DProjectedShadow::init') }
  updateTexture(lightPos: Vector3): void { return untranslated('W3DProjectedShadow::updateTexture') }
  updateProjectionParameters(cameraXform: Matrix3D): void { return untranslated('W3DProjectedShadow::updateProjectionParameters') }
  getShadowProjector(): TexProjectClass | null { return untranslated('W3DProjectedShadow::getShadowProjector') }
  getTexture(lightIndex: number): unknown { return untranslated('W3DProjectedShadow::getTexture') }
  override release(): void { return untranslated('W3DProjectedShadow::release') }
}
