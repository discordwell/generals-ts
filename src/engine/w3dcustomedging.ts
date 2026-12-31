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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DCustomEdging.h. Take this line away when the file is translated.

import { Coord3D, DX8IndexBufferClass, DX8VertexBufferClass, TextureClass, WorldHeightMap, untranslated } from './all.ts'

export class W3DCustomEdging {
  m_vertexEdging: DX8VertexBufferClass | null = null
  m_indexEdging: DX8IndexBufferClass | null = null
  m_curNumEdgingVertices: number = 0
  m_curNumEdgingIndices: number = 0
  m_curEdgingIndexOffset: number = 0
  m_anythingChanged: boolean = false
  m_initialized: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('W3DCustomEdging::~W3DCustomEdging') }
  addEdging(location: Coord3D, scale: number, angle: number, name: string, visibleInMirror: boolean): void { return untranslated('W3DCustomEdging::addEdging') }
  clearAllEdging(): void { return untranslated('W3DCustomEdging::clearAllEdging') }
  drawEdging(pMap: WorldHeightMap | null, minX: number, maxX: number, minY: number, maxY: number, terrainTexture: TextureClass | null, cloudTexture: TextureClass | null, noiseTexture: TextureClass | null): void { return untranslated('W3DCustomEdging::drawEdging') }
  doFullUpdate(): void { return untranslated('W3DCustomEdging::doFullUpdate') }
  allocateEdgingBuffers(): void { return untranslated('W3DCustomEdging::allocateEdgingBuffers') }
  freeEdgingBuffers(): void { return untranslated('W3DCustomEdging::freeEdgingBuffers') }
  loadEdgingsInVertexAndIndexBuffers(pMap: WorldHeightMap | null, minX: number, maxX: number, minY: number, maxY: number): void { return untranslated('W3DCustomEdging::loadEdgingsInVertexAndIndexBuffers') }
}
