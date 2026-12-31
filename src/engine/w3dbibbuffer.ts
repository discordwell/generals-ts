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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DBibBuffer.h. Take this line away when the file is translated.

import { DX8IndexBufferClass, DX8VertexBufferClass, DrawableID, ObjectID, TextureClass, Vector3, untranslated } from './all.ts'

export class W3DBibBuffer {
  m_vertexBib: DX8VertexBufferClass | null = null
  m_vertexBibSize: number = 0
  m_indexBib: DX8IndexBufferClass | null = null
  m_indexBibSize: number = 0
  m_bibTexture: TextureClass | null = null
  m_highlightBibTexture: TextureClass | null = null
  m_curNumBibVertices: number = 0
  m_curNumBibIndices: number = 0
  m_curNumNormalBibIndices: number = 0
  m_curNumNormalBibVertex: number = 0
  m_bibs: (unknown)[] = Array.from({ length: 1000 }, () => null)
  m_numBibs: number = 0
  m_anythingChanged: boolean = false
  m_updateAllKeys: boolean = false
  m_initialized: boolean = false
  m_isTerrainPass: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('W3DBibBuffer::~W3DBibBuffer') }
  addBib(corners: Vector3 | null, id: ObjectID, highlight: boolean): void { return untranslated('W3DBibBuffer::addBib') }
  addBibDrawable(corners: Vector3 | null, id: DrawableID, highlight: boolean): void { return untranslated('W3DBibBuffer::addBibDrawable') }
  removeBib(id: ObjectID): void { return untranslated('W3DBibBuffer::removeBib') }
  removeBibDrawable(id: DrawableID): void { return untranslated('W3DBibBuffer::removeBibDrawable') }
  clearAllBibs(): void { return untranslated('W3DBibBuffer::clearAllBibs') }
  removeHighlighting(): void { return untranslated('W3DBibBuffer::removeHighlighting') }
  renderBibs(): void { return untranslated('W3DBibBuffer::renderBibs') }
  loadBibsInVertexAndIndexBuffers(): void { return untranslated('W3DBibBuffer::loadBibsInVertexAndIndexBuffers') }
  allocateBibBuffers(): void { return untranslated('W3DBibBuffer::allocateBibBuffers') }
  freeBibBuffers(): void { return untranslated('W3DBibBuffer::freeBibBuffers') }
}
