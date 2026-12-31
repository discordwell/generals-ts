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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DTerrainBackground.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, DX8IndexBufferClass, DX8VertexBufferClass, ICoord2D, IRegion2D, type Ref, RenderInfoClass, TerrainTextureClass, WorldHeightMap, blank, untranslated } from './all.ts'

export class W3DTerrainBackground {
  m_cullStatus: ((...args: any[]) => any) | null = null
  m_bounds: AABoxClass = blank(() => new AABoxClass())
  m_vertexTerrain: DX8VertexBufferClass | null = null
  m_vertexTerrainSize: number = 0
  m_indexTerrain: DX8IndexBufferClass | null = null
  m_indexTerrainSize: number = 0
  m_terrainTexture: TerrainTextureClass | null = null
  m_terrainTexture2X: TerrainTextureClass | null = null
  m_terrainTexture4X: TerrainTextureClass | null = null
  m_texMultiplier: ((...args: any[]) => any) | null = null
  m_curNumTerrainVertices: number = 0
  m_curNumTerrainIndices: number = 0
  m_xOrigin: number = 0
  m_yOrigin: number = 0
  m_width: number = 0
  m_map: WorldHeightMap | null = null
  m_anythingChanged: boolean = false
  m_initialized: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('W3DTerrainBackground::~W3DTerrainBackground') }
  drawVisiblePolys(rinfo: RenderInfoClass, disableTextures: boolean): void { return untranslated('W3DTerrainBackground::drawVisiblePolys') }
  setFlip(htMap: WorldHeightMap | null): void { return untranslated('W3DTerrainBackground::setFlip') }
  doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap | null, doTextures: boolean): void { return untranslated('W3DTerrainBackground::doPartialUpdate') }
  doTesselatedUpdate(partialRange: IRegion2D, htMap: WorldHeightMap | null, doTextures: boolean): void { return untranslated('W3DTerrainBackground::doTesselatedUpdate') }
  allocateTerrainBuffers(htMap: WorldHeightMap | null, xOrigin: number, yOrigin: number, width: number): void { return untranslated('W3DTerrainBackground::allocateTerrainBuffers') }
  updateCenter(camera: CameraClass | null): void { return untranslated('W3DTerrainBackground::updateCenter') }
  updateTexture(): void { return untranslated('W3DTerrainBackground::updateTexture') }
  isCulled(): boolean { return untranslated('W3DTerrainBackground::isCulled') }
  getTexMultiplier(): number { return untranslated('W3DTerrainBackground::getTexMultiplier') }
  freeTerrainBuffers(): void { return untranslated('W3DTerrainBackground::freeTerrainBuffers') }
  fillVBRecursive(ib: Ref<number> | null, xOffset: number, yOffset: number, width: number, ndx: Ref<number> | null, curIndex: Ref<number>): void { return untranslated('W3DTerrainBackground::fillVBRecursive') }
  setFlipRecursive(xOffset: number, yOffset: number, width: number): void { return untranslated('W3DTerrainBackground::setFlipRecursive') }
  advanceLeft(left: ICoord2D, xOffset: number, yOffset: number, width: number): boolean { return untranslated('W3DTerrainBackground::advanceLeft') }
  advanceRight(left: ICoord2D, xOffset: number, yOffset: number, width: number): boolean { return untranslated('W3DTerrainBackground::advanceRight') }
}
