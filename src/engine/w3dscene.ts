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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DScene.h. Take this line away when the file is translated.

import { CameraClass, Drawable, LightClass, LightEnvironmentClass, MaterialPassClass, RayCollisionTestClass, RenderInfoClass, RenderObjClass, SimpleSceneClass, SubsystemInterface, Vector3, W3DDynamicLight, W3DMaskMaterialPassClass, W3DShroudMaterialPassClass, blank, mixin, untranslated } from './all.ts'

export interface RTS3DScene extends SubsystemInterface {}
export class RTS3DScene extends SimpleSceneClass implements SubsystemInterface {
  m_dynamicLightList: unknown = null
  m_drawTerrainOnly: boolean = false
  m_globalLight: (LightClass | null)[] = Array.from({ length: 4 }, () => null)
  m_scratchLight: LightClass | null = null
  m_infantryAmbient: Vector3 = blank(() => new Vector3())
  m_infantryLight: (LightClass | null)[] = Array.from({ length: 4 }, () => null)
  m_numGlobalLights: number = 0
  m_defaultLightEnv: LightEnvironmentClass = blank(() => new LightEnvironmentClass())
  m_foggedLightEnv: LightEnvironmentClass = blank(() => new LightEnvironmentClass())
  m_shroudMaterialPass: W3DShroudMaterialPassClass | null = null
  m_maskMaterialPass: W3DMaskMaterialPassClass | null = null
  m_heatVisionMaterialPass: MaterialPassClass | null = null
  m_heatVisionOnlyPass: MaterialPassClass | null = null
  m_frenzyMaterialPass: MaterialPassClass | null = null
  m_occludedMaterialPass: (MaterialPassClass | null)[] = Array.from({ length: 16 }, () => null)
  m_customPassMode: unknown = null
  m_translucentObjectsCount: number = 0
  m_translucentObjectsBuffer: RenderObjClass | null = null
  m_occludedObjectsCount: number = 0
  m_potentialOccluders: RenderObjClass | null = null
  m_potentialOccludees: RenderObjClass | null = null
  m_nonOccludersOrOccludees: RenderObjClass | null = null
  m_numPotentialOccluders: number = 0
  m_numPotentialOccludees: number = 0
  m_numNonOccluderOrOccludee: number = 0
  m_camera: CameraClass | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SimpleSceneClass>));  }
  override destroy(): void { return untranslated('RTS3DScene::~RTS3DScene') }
  castRay(raytest: RayCollisionTestClass, testAll: boolean, collisionType: number): boolean { return untranslated('RTS3DScene::castRay') }
  override Customized_Render(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::Customized_Render') }
  override Visibility_Check(camera: CameraClass | null): void { return untranslated('RTS3DScene::Visibility_Check') }
  override Render(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::Render') }
  setCustomPassMode(mode: unknown): void { return untranslated('RTS3DScene::setCustomPassMode') }
  getCustomPassMode(): unknown { return untranslated('RTS3DScene::getCustomPassMode') }
  Flush(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::Flush') }
  drawTerrainOnly(draw: boolean): void { return untranslated('RTS3DScene::drawTerrainOnly') }
  renderSpecificDrawables(rinfo: RenderInfoClass, numDrawables: number, theDrawables: Drawable | null): void { return untranslated('RTS3DScene::renderSpecificDrawables') }
  addDynamicLight(obj: W3DDynamicLight | null): void { return untranslated('RTS3DScene::addDynamicLight') }
  removeDynamicLight(obj: W3DDynamicLight | null): void { return untranslated('RTS3DScene::removeDynamicLight') }
  createLightsIterator(): unknown { return untranslated('RTS3DScene::createLightsIterator') }
  destroyLightsIterator(it: unknown): void { return untranslated('RTS3DScene::destroyLightsIterator') }
  getDynamicLights(): unknown { return untranslated('RTS3DScene::getDynamicLights') }
  getADynamicLight(): W3DDynamicLight | null { return untranslated('RTS3DScene::getADynamicLight') }
  setGlobalLight(pLight: LightClass | null, lightIndex?: number): void { return untranslated('RTS3DScene::setGlobalLight') }
  getDefaultLightEnv(): LightEnvironmentClass { return untranslated('RTS3DScene::getDefaultLightEnv') }
  init(): void { return untranslated('RTS3DScene::init') }
  update(): void { return untranslated('RTS3DScene::update') }
  draw(): void { return untranslated('RTS3DScene::draw') }
  reset(): void { return untranslated('RTS3DScene::reset') }
  doRender(cam: CameraClass | null): void { return untranslated('RTS3DScene::doRender') }
  renderOneObject(rinfo: RenderInfoClass, robj: RenderObjClass | null, localPlayerIndex: number): void { return untranslated('RTS3DScene::renderOneObject') }
  updateFixedLightEnvironments(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::updateFixedLightEnvironments') }
  flushTranslucentObjects(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::flushTranslucentObjects') }
  flushOccludedObjects(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::flushOccludedObjects') }
  flagOccludedObjects(camera: CameraClass | null): void { return untranslated('RTS3DScene::flagOccludedObjects') }
  flushOccludedObjectsIntoStencil(rinfo: RenderInfoClass): void { return untranslated('RTS3DScene::flushOccludedObjectsIntoStencil') }
  updatePlayerColorPasses(): void { return untranslated('RTS3DScene::updatePlayerColorPasses') }
}
mixin(RTS3DScene, SubsystemInterface)

export interface RTS2DScene extends SubsystemInterface {}
export class RTS2DScene extends SimpleSceneClass implements SubsystemInterface {
  m_status: RenderObjClass | null = null
  m_camera: CameraClass | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SimpleSceneClass>));  }
  override destroy(): void { return untranslated('RTS2DScene::~RTS2DScene') }
  override Customized_Render(rinfo: RenderInfoClass): void { return untranslated('RTS2DScene::Customized_Render') }
  init(): void { return untranslated('RTS2DScene::init') }
  update(): void { return untranslated('RTS2DScene::update') }
  draw(): void { return untranslated('RTS2DScene::draw') }
  reset(): void { return untranslated('RTS2DScene::reset') }
  doRender(cam: CameraClass | null): void { return untranslated('RTS2DScene::doRender') }
}
mixin(RTS2DScene, SubsystemInterface)

export class RTS3DInterfaceScene extends SimpleSceneClass {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SimpleSceneClass>));  }
  override destroy(): void { return untranslated('RTS3DInterfaceScene::~RTS3DInterfaceScene') }
  override Customized_Render(rinfo: RenderInfoClass): void { return untranslated('RTS3DInterfaceScene::Customized_Render') }
}
