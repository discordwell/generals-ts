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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/FlatHeightMap.h. Take this line away when the file is translated.

import { BaseHeightMapRenderObjClass, CameraClass, IRegion2D, RenderInfoClass, W3DTerrainBackground, WorldHeightMap, untranslated } from './all.ts'

export class FlatHeightMapRenderObjClass extends BaseHeightMapRenderObjClass {
  m_tiles: W3DTerrainBackground | null = null
  m_numTiles: number = 0
  m_tilesWidth: number = 0
  m_tilesHeight: number = 0
  m_updateState: ((...args: any[]) => any) | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BaseHeightMapRenderObjClass>));  }
  override destroy(): void { return untranslated('FlatHeightMapRenderObjClass::~FlatHeightMapRenderObjClass') }
  override ReleaseResources(): void { return untranslated('FlatHeightMapRenderObjClass::ReleaseResources') }
  override ReAcquireResources(): void { return untranslated('FlatHeightMapRenderObjClass::ReAcquireResources') }
  override On_Frame_Update(): void { return untranslated('FlatHeightMapRenderObjClass::On_Frame_Update') }
  override initHeightData(width: number, height: number, pMap: WorldHeightMap | null, pLightsIterator: unknown, updateExtraPassTiles?: boolean): number { return untranslated('FlatHeightMapRenderObjClass::initHeightData') }
  override freeMapResources(): number { return untranslated('FlatHeightMapRenderObjClass::freeMapResources') }
  override adjustTerrainLOD(adj: number): void { return untranslated('FlatHeightMapRenderObjClass::adjustTerrainLOD') }
  override reset(): void { return untranslated('FlatHeightMapRenderObjClass::reset') }
  override oversizeTerrain(tilesToOversize: number): void { return untranslated('FlatHeightMapRenderObjClass::oversizeTerrain') }
  override staticLightingChanged(): void { return untranslated('FlatHeightMapRenderObjClass::staticLightingChanged') }
  override doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap | null, pLightsIterator: unknown): void { return untranslated('FlatHeightMapRenderObjClass::doPartialUpdate') }
  override updateBlock(x0: number, y0: number, x1: number, y1: number, pMap: WorldHeightMap | null, pLightsIterator: unknown): number { return untranslated('FlatHeightMapRenderObjClass::updateBlock') }
  releaseTiles(): void { return untranslated('FlatHeightMapRenderObjClass::releaseTiles') }
}
