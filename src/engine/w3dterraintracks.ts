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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DTerrainTracks.h. Take this line away when the file is translated.

import { AABoxClass, DX8IndexBufferClass, DX8VertexBufferClass, Drawable, RenderInfoClass, RenderObjClass, SceneClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, VertexMaterialClass, blank, untranslated } from './all.ts'

export class TerrainTracksRenderObjClass extends RenderObjClass {
  m_stageZeroTexture: TextureClass | null = null
  m_boundingSphere: SphereClass = blank(() => new SphereClass())
  m_boundingBox: AABoxClass = blank(() => new AABoxClass())
  m_activeEdgeCount: number = 0
  m_totalEdgesAdded: number = 0
  m_ownerDrawable: Drawable | null = null
  m_edges: (TerrainTracksRenderObjClass_edgeInfo)[] = Array.from({ length: 100 }, () => blank(() => new TerrainTracksRenderObjClass_edgeInfo()))
  m_lastAnchor: Vector3 = blank(() => new Vector3())
  m_bottomIndex: number = 0
  m_topIndex: number = 0
  m_haveAnchor: boolean = false
  m_bound: boolean = false
  m_width: number = 0
  m_length: number = 0
  m_airborne: boolean = false
  m_haveCap: boolean = false
  m_nextSystem: TerrainTracksRenderObjClass | null = null
  m_prevSystem: TerrainTracksRenderObjClass | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  glueEnforcer(): number { return untranslated('TerrainTracksRenderObjClass::glueEnforcer') }
  override destroy(): void { return untranslated('TerrainTracksRenderObjClass::~TerrainTracksRenderObjClass') }
  override Class_ID(): number { return untranslated('TerrainTracksRenderObjClass::Class_ID') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('TerrainTracksRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(aabox: AABoxClass): void { return untranslated('TerrainTracksRenderObjClass::Get_Obj_Space_Bounding_Box') }
  freeTerrainTracksResources(): number { return untranslated('TerrainTracksRenderObjClass::freeTerrainTracksResources') }
  init(width: number, length: number, texturename: string | null): void { return untranslated('TerrainTracksRenderObjClass::init') }
  addEdgeToTrack(x: number, y: number): void { return untranslated('TerrainTracksRenderObjClass::addEdgeToTrack') }
  addCapEdgeToTrack(x: number, y: number): void { return untranslated('TerrainTracksRenderObjClass::addCapEdgeToTrack') }
  setAirborne(): void { return untranslated('TerrainTracksRenderObjClass::setAirborne') }
  setOwnerDrawable(owner: Drawable | null): void { return untranslated('TerrainTracksRenderObjClass::setOwnerDrawable') }
  override Clone(): RenderObjClass { return untranslated('TerrainTracksRenderObjClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('TerrainTracksRenderObjClass::Render') }
}

export class TerrainTracksRenderObjClass_edgeInfo {
  endPointPos: (Vector3)[] = Array.from({ length: 2 }, () => blank(() => new Vector3()))
  endPointUV: (Vector2)[] = Array.from({ length: 2 }, () => blank(() => new Vector2()))
  timeAdded: number = 0
  alpha: number = 0
}

export class TerrainTracksRenderObjClassSystem {
  m_vertexBuffer: DX8VertexBufferClass | null = null
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_vertexMaterialClass: VertexMaterialClass | null = null
  m_shaderClass: ShaderClass = blank(() => new ShaderClass())
  m_usedModules: TerrainTracksRenderObjClass | null = null
  m_freeModules: TerrainTracksRenderObjClass | null = null
  m_TerrainTracksScene: SceneClass | null = null
  m_edgesToFlush: number = 0
  m_maxTankTrackEdges: number = 0
  m_maxTankTrackOpaqueEdges: number = 0
  m_maxTankTrackFadeDelay: number = 0
  constructor() {  }
  destroy(): void { return untranslated('TerrainTracksRenderObjClassSystem::~TerrainTracksRenderObjClassSystem') }
  ReleaseResources(): void { return untranslated('TerrainTracksRenderObjClassSystem::ReleaseResources') }
  ReAcquireResources(): void { return untranslated('TerrainTracksRenderObjClassSystem::ReAcquireResources') }
  setDetail(): void { return untranslated('TerrainTracksRenderObjClassSystem::setDetail') }
  flush(): void { return untranslated('TerrainTracksRenderObjClassSystem::flush') }
  update(): void { return untranslated('TerrainTracksRenderObjClassSystem::update') }
  init(TerrainTracksScene: SceneClass | null): void { return untranslated('TerrainTracksRenderObjClassSystem::init') }
  shutdown(): void { return untranslated('TerrainTracksRenderObjClassSystem::shutdown') }
  Reset(): void { return untranslated('TerrainTracksRenderObjClassSystem::Reset') }
  bindTrack(renderObject: RenderObjClass | null, length: number, texturename: string | null): TerrainTracksRenderObjClass | null { return untranslated('TerrainTracksRenderObjClassSystem::bindTrack') }
  unbindTrack(mod: TerrainTracksRenderObjClass | null): void { return untranslated('TerrainTracksRenderObjClassSystem::unbindTrack') }
  releaseTrack(mod: TerrainTracksRenderObjClass | null): void { return untranslated('TerrainTracksRenderObjClassSystem::releaseTrack') }
  clearTracks(): void { return untranslated('TerrainTracksRenderObjClassSystem::clearTracks') }
}
