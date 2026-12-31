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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DSnow.h. Take this line away when the file is translated.

import { DX8IndexBufferClass, RenderInfoClass, SnowManager, TextureClass, untranslated } from './all.ts'

export class W3DSnowManager extends SnowManager {
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_snowTexture: TextureClass | null = null
  m_VertexBufferD3D: unknown = null
  m_dwBase: number = 0
  m_dwFlush: number = 0
  m_dwDiscard: number = 0
  m_leafDim: number = 0
  m_snowCeiling: number = 0
  m_heightTraveled: number = 0
  m_totalRendered: number = 0
  m_cullOverscan: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SnowManager>));  }
  override destroy(): void { return untranslated('W3DSnowManager::~W3DSnowManager') }
  override init(): void { return untranslated('W3DSnowManager::init') }
  override reset(): void { return untranslated('W3DSnowManager::reset') }
  override update(): void { return untranslated('W3DSnowManager::update') }
  override updateIniSettings(): void { return untranslated('W3DSnowManager::updateIniSettings') }
  render(rinfo: RenderInfoClass): void { return untranslated('W3DSnowManager::render') }
  renderAsQuads(rinfo: RenderInfoClass, cubeOriginX: number, cubeOriginY: number, cubeDimX: number, cubeDimY: number): void { return untranslated('W3DSnowManager::renderAsQuads') }
  renderSubBox(rinfo: RenderInfoClass, originX: number, originY: number, cubeDimX: number, cubeDimY: number): void { return untranslated('W3DSnowManager::renderSubBox') }
  ReleaseResources(): void { return untranslated('W3DSnowManager::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DSnowManager::ReAcquireResources') }
}
