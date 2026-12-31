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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DWaterTracks.h. Take this line away when the file is translated.

import { AABoxClass, DX8IndexBufferClass, DX8VertexBufferClass, type Real, RenderInfoClass, ShaderClass, SphereClass, TextureClass, Vector2, VertexMaterialClass, blank, untranslated } from './all.ts'

export class WaterTracksObj {
  m_stageZeroTexture: TextureClass | null = null
  m_boundingSphere: SphereClass = blank(() => new SphereClass())
  m_boundingBox: AABoxClass = blank(() => new AABoxClass())
  m_type: unknown = null
  m_x: number = 0
  m_y: number = 0
  m_bound: boolean = false
  m_startPos: Vector2 = blank(() => new Vector2())
  m_waveDir: Vector2 = blank(() => new Vector2())
  m_perpDir: Vector2 = blank(() => new Vector2())
  m_initStartPos: Vector2 = blank(() => new Vector2())
  m_initEndPos: Vector2 = blank(() => new Vector2())
  m_initTimeOffset: number = 0
  m_fadeMs: number = 0
  m_totalMs: number = 0
  m_elapsedMs: number = 0
  m_waveInitialWidth: number = 0
  m_waveInitialHeight: number = 0
  m_waveFinalWidth: number = 0
  m_waveFinalWidthPeakFrac: number = 0
  m_waveFinalHeight: number = 0
  m_initialVelocity: number = 0
  m_waveDistance: number = 0
  m_timeToReachBeach: number = 0
  m_frontSlowDownAcc: number = 0
  m_timeToStop: number = 0
  m_timeToRetreat: number = 0
  m_backSlowDownAcc: number = 0
  m_timeToCompress: number = 0
  m_flipU: number = 0
  m_nextSystem: WaterTracksObj | null = null
  m_prevSystem: WaterTracksObj | null = null
  constructor() {  }
  destroy(): void { return untranslated('WaterTracksObj::~WaterTracksObj') }
  Render(): void { return untranslated('WaterTracksObj::Render') }
  Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('WaterTracksObj::Get_Obj_Space_Bounding_Sphere') }
  Get_Obj_Space_Bounding_Box(aabox: AABoxClass): void { return untranslated('WaterTracksObj::Get_Obj_Space_Bounding_Box') }
  freeWaterTracksResources(): number { return untranslated('WaterTracksObj::freeWaterTracksResources') }
  init(width: number, length: number, start: Vector2, end: Vector2, texturename: string | null, waveTimeOffset: number): void { return untranslated('WaterTracksObj::init') }
  init_Real_Vector2_Vector2_Char(width: number, start: Vector2, end: Vector2, texturename: string | null): void { return untranslated('WaterTracksObj::init(Real, Vector2 &, Vector2 &, Char *)') }
  update(msElapsed: number): number { return untranslated('WaterTracksObj::update') }
  render(vertexBuffer: DX8VertexBufferClass | null, batchStart: number): number { return untranslated('WaterTracksObj::render') }
}

export class WaterTracksRenderSystem {
  m_vertexBuffer: DX8VertexBufferClass | null = null
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_vertexMaterialClass: VertexMaterialClass | null = null
  m_shaderClass: ShaderClass = blank(() => new ShaderClass())
  m_usedModules: WaterTracksObj | null = null
  m_freeModules: WaterTracksObj | null = null
  m_stripSizeX: number = 0
  m_stripSizeY: number = 0
  m_batchStart: number = 0
  m_level: number = 0
  constructor() {  }
  destroy(): void { return untranslated('WaterTracksRenderSystem::~WaterTracksRenderSystem') }
  ReleaseResources(): void { return untranslated('WaterTracksRenderSystem::ReleaseResources') }
  ReAcquireResources(): void { return untranslated('WaterTracksRenderSystem::ReAcquireResources') }
  flush(rinfo: RenderInfoClass): void { return untranslated('WaterTracksRenderSystem::flush') }
  update(): void { return untranslated('WaterTracksRenderSystem::update') }
  init(): void { return untranslated('WaterTracksRenderSystem::init') }
  shutdown(): void { return untranslated('WaterTracksRenderSystem::shutdown') }
  reset(): void { return untranslated('WaterTracksRenderSystem::reset') }
  bindTrack(type: unknown): WaterTracksObj | null { return untranslated('WaterTracksRenderSystem::bindTrack') }
  unbindTrack(mod: WaterTracksObj | null): void { return untranslated('WaterTracksRenderSystem::unbindTrack') }
  saveTracks(): void { return untranslated('WaterTracksRenderSystem::saveTracks') }
  loadTracks(): void { return untranslated('WaterTracksRenderSystem::loadTracks') }
  findTrack(start: Vector2, end: Vector2, type: unknown): WaterTracksObj | null { return untranslated('WaterTracksRenderSystem::findTrack') }
  releaseTrack(mod: WaterTracksObj | null): void { return untranslated('WaterTracksRenderSystem::releaseTrack') }
}
