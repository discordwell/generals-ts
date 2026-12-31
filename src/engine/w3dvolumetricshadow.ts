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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DVolumetricShadow.h. Take this line away when the file is translated.

import { AABoxClass, Drawable, Matrix3D, Matrix4x4, RenderObjClass, Shadow, Shadow_ShadowTypeInfo, Vector3, W3DBufferManager_W3DIndexBufferSlot, W3DBufferManager_W3DRenderTask, W3DBufferManager_W3DVertexBufferSlot, blank, untranslated } from './all.ts'

export class W3DVolumetricShadowRenderTask extends W3DBufferManager_W3DRenderTask {
  m_parentShadow: W3DVolumetricShadow | null = null
  m_meshIndex: number = 0
  m_lightIndex: number = 0
}

export class W3DVolumetricShadowManager {
  m_shadowList: W3DVolumetricShadow | null = null
  m_dynamicShadowVolumesToRender: W3DVolumetricShadowRenderTask | null = null
  m_W3DShadowGeometryManager: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('W3DVolumetricShadowManager::~W3DVolumetricShadowManager') }
  init(): boolean { return untranslated('W3DVolumetricShadowManager::init') }
  reset(): void { return untranslated('W3DVolumetricShadowManager::reset') }
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null, draw: Drawable | null): W3DVolumetricShadow | null { return untranslated('W3DVolumetricShadowManager::addShadow') }
  removeShadow(shadow: W3DVolumetricShadow | null): void { return untranslated('W3DVolumetricShadowManager::removeShadow') }
  removeAllShadows(): void { return untranslated('W3DVolumetricShadowManager::removeAllShadows') }
  addDynamicShadowTask(task: W3DVolumetricShadowRenderTask | null): void { return untranslated('W3DVolumetricShadowManager::addDynamicShadowTask') }
  invalidateCachedLightPositions(): void { return untranslated('W3DVolumetricShadowManager::invalidateCachedLightPositions') }
  loadTerrainShadows(): void { return untranslated('W3DVolumetricShadowManager::loadTerrainShadows') }
  renderShadows(forceStencilFill: boolean): void { return untranslated('W3DVolumetricShadowManager::renderShadows') }
  ReleaseResources(): void { return untranslated('W3DVolumetricShadowManager::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DVolumetricShadowManager::ReAcquireResources') }
  renderStencilShadows(): void { return untranslated('W3DVolumetricShadowManager::renderStencilShadows') }
}

export class W3DVolumetricShadow extends Shadow {
  m_next: W3DVolumetricShadow | null = null
  m_geometry: unknown = null
  m_robj: RenderObjClass | null = null
  m_shadowLengthScale: number = 0
  m_robjExtent: number = 0
  m_extraExtrusionPadding: number = 0
  static m_tempShadowVolume: unknown = null
  m_shadowVolume: ((unknown)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => null))
  m_shadowVolumeVB: ((W3DBufferManager_W3DVertexBufferSlot | null)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => null))
  m_shadowVolumeIB: ((W3DBufferManager_W3DIndexBufferSlot | null)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => null))
  m_shadowVolumeRenderTask: ((W3DVolumetricShadowRenderTask)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => blank(() => new W3DVolumetricShadowRenderTask())))
  m_shadowVolumeCount: (number)[] = Array.from({ length: 160 }, () => 0)
  m_lightPosHistory: ((Vector3)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => blank(() => new Vector3())))
  m_objectXformHistory: ((Matrix4x4)[])[] = Array.from({ length: 1 }, () => Array.from({ length: 160 }, () => blank(() => new Matrix4x4())))
  m_silhouetteIndex: (number | null)[] = Array.from({ length: 160 }, () => null)
  m_numSilhouetteIndices: (number)[] = Array.from({ length: 160 }, () => 0)
  m_maxSilhouetteEntries: (number)[] = Array.from({ length: 160 }, () => 0)
  m_numIndicesPerMesh: (number)[] = Array.from({ length: 160 }, () => 0)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Shadow>));  }
  destroy(): void { return untranslated('W3DVolumetricShadow::~W3DVolumetricShadow') }
  override release(): void { return untranslated('W3DVolumetricShadow::release') }
  SetGeometry(geometry: unknown): void { return untranslated('W3DVolumetricShadow::SetGeometry') }
  setShadowLengthScale(value: number): void { return untranslated('W3DVolumetricShadow::setShadowLengthScale') }
  updateOptimalExtrusionPadding(): void { return untranslated('W3DVolumetricShadow::updateOptimalExtrusionPadding') }
  setOptimalExtrusionPadding(value: number): void { return untranslated('W3DVolumetricShadow::setOptimalExtrusionPadding') }
  getGeometry(): unknown { return untranslated('W3DVolumetricShadow::getGeometry') }
  setRenderObject(robj: RenderObjClass | null): void { return untranslated('W3DVolumetricShadow::setRenderObject') }
  setRenderObjExtent(extent: number): void { return untranslated('W3DVolumetricShadow::setRenderObjExtent') }
  Update(): void { return untranslated('W3DVolumetricShadow::Update') }
  updateVolumes(zoffset: number): void { return untranslated('W3DVolumetricShadow::updateVolumes') }
  updateMeshVolume(meshIndex: number, lightIndex: number, meshXform: Matrix3D | null, meshBox: AABoxClass, floorZ: number): void { return untranslated('W3DVolumetricShadow::updateMeshVolume') }
  RenderVolume(meshIndex: number, lightIndex: number): void { return untranslated('W3DVolumetricShadow::RenderVolume') }
  RenderMeshVolume(meshIndex: number, lightIndex: number, meshXform: Matrix3D | null): void { return untranslated('W3DVolumetricShadow::RenderMeshVolume') }
  RenderDynamicMeshVolume(meshIndex: number, lightIndex: number, meshXform: Matrix3D | null): void { return untranslated('W3DVolumetricShadow::RenderDynamicMeshVolume') }
  RenderMeshVolumeBounds(meshIndex: number, lightIndex: number, meshXform: Matrix3D | null): void { return untranslated('W3DVolumetricShadow::RenderMeshVolumeBounds') }
  setLightPosHistory(lightIndex: number, meshIndex: number, pos: Vector3): void { return untranslated('W3DVolumetricShadow::setLightPosHistory') }
  buildSilhouette(meshIndex: number, lightPosWorld: Vector3 | null): void { return untranslated('W3DVolumetricShadow::buildSilhouette') }
  addSilhouetteEdge(meshIndex: number, visible: unknown, hidden: unknown): void { return untranslated('W3DVolumetricShadow::addSilhouetteEdge') }
  addNeighborlessEdges(meshIndex: number, us: unknown): void { return untranslated('W3DVolumetricShadow::addNeighborlessEdges') }
  addSilhouetteIndices(meshIndex: number, edgeStart: number, edgeEnd: number): void { return untranslated('W3DVolumetricShadow::addSilhouetteIndices') }
  allocateSilhouette(meshIndex: number, numVertices: number): boolean { return untranslated('W3DVolumetricShadow::allocateSilhouette') }
  deleteSilhouette(meshIndex: number): void { return untranslated('W3DVolumetricShadow::deleteSilhouette') }
  resetSilhouette(meshIndex: number): void { return untranslated('W3DVolumetricShadow::resetSilhouette') }
  constructVolume(lightPos: Vector3 | null, shadowExtrudeDistance: number, volumeIndex: number, meshIndex: number): void { return untranslated('W3DVolumetricShadow::constructVolume') }
  constructVolumeVB(lightPosObject: Vector3 | null, shadowExtrudeDistance: number, volumeIndex: number, meshIndex: number): void { return untranslated('W3DVolumetricShadow::constructVolumeVB') }
  allocateShadowVolume(volumeIndex: number, meshIndex: number): boolean { return untranslated('W3DVolumetricShadow::allocateShadowVolume') }
  deleteShadowVolume(volumeIndex: number): void { return untranslated('W3DVolumetricShadow::deleteShadowVolume') }
  resetShadowVolume(volumeIndex: number, meshIndex: number): void { return untranslated('W3DVolumetricShadow::resetShadowVolume') }
}
