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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DShroud.h. Take this line away when the file is translated.

import { CameraClass, MaterialPassClass, SurfaceClass, TextureClass, WorldHeightMap, untranslated } from './all.ts'

export class W3DShroudMaterialPassClass extends MaterialPassClass {
  m_isTransparentObjectPass: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof MaterialPassClass>));  }
  override Install_Materials(): void { return untranslated('W3DShroudMaterialPassClass::Install_Materials') }
  override UnInstall_Materials(): void { return untranslated('W3DShroudMaterialPassClass::UnInstall_Materials') }
  enableTransparentObjectPass(enable: boolean): void { return untranslated('W3DShroudMaterialPassClass::enableTransparentObjectPass') }
}

export class W3DMaskMaterialPassClass extends MaterialPassClass {
  m_texture: TextureClass | null = null
  m_allowUninstall: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof MaterialPassClass>));  }
  override Install_Materials(): void { return untranslated('W3DMaskMaterialPassClass::Install_Materials') }
  override UnInstall_Materials(): void { return untranslated('W3DMaskMaterialPassClass::UnInstall_Materials') }
  setTexture(texture: TextureClass | null): void { return untranslated('W3DMaskMaterialPassClass::setTexture') }
  setAllowUninstall(state: boolean): void { return untranslated('W3DMaskMaterialPassClass::setAllowUninstall') }
}

export class W3DShroud {
  m_numCellsX: number = 0
  m_numCellsY: number = 0
  m_numMaxVisibleCellsX: number = 0
  m_numMaxVisibleCellsY: number = 0
  m_cellWidth: number = 0
  m_cellHeight: number = 0
  m_shroudData: number | null = null
  m_pSrcTexture: unknown = null
  m_srcTextureData: void | null = null
  m_srcTexturePitch: number = 0
  m_pDstTexture: TextureClass | null = null
  m_dstTextureWidth: number = 0
  m_dstTextureHeight: number = 0
  m_shroudFilter: unknown = null
  m_drawOriginX: number = 0
  m_drawOriginY: number = 0
  m_drawFogOfWar: boolean = false
  m_clearDstTexture: boolean = false
  m_boderShroudLevel: number = 0
  m_finalFogData: number | null = null
  m_currentFogData: number | null = null
  constructor() {  }
  destroy(): void { return untranslated('W3DShroud::~W3DShroud') }
  render(cam: CameraClass | null): void { return untranslated('W3DShroud::render') }
  init(pMap: WorldHeightMap | null, worldCellSizeX: number, worldCellSizeY: number): void { return untranslated('W3DShroud::init') }
  reset(): void { return untranslated('W3DShroud::reset') }
  getShroudTexture(): TextureClass | null { return untranslated('W3DShroud::getShroudTexture') }
  ReleaseResources(): void { return untranslated('W3DShroud::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DShroud::ReAcquireResources') }
  fillShroudData(level: number): void { return untranslated('W3DShroud::fillShroudData') }
  getNumShroudCellsY(): number { return untranslated('W3DShroud::getNumShroudCellsY') }
  getNumShroudCellsX(): number { return untranslated('W3DShroud::getNumShroudCellsX') }
  getCellWidth(): number { return untranslated('W3DShroud::getCellWidth') }
  getCellHeight(): number { return untranslated('W3DShroud::getCellHeight') }
  getTextureWidth(): number { return untranslated('W3DShroud::getTextureWidth') }
  getTextureHeight(): number { return untranslated('W3DShroud::getTextureHeight') }
  getShroudLevel(x: number, y: number): number { return untranslated('W3DShroud::getShroudLevel') }
  setShroudLevel(x: number, y: number, arg2: number, textureOnly?: boolean): void { return untranslated('W3DShroud::setShroudLevel') }
  setShroudFilter(enable: boolean): void { return untranslated('W3DShroud::setShroudFilter') }
  setBorderShroudLevel(level: number): void { return untranslated('W3DShroud::setBorderShroudLevel') }
  getDrawOriginX(): number { return untranslated('W3DShroud::getDrawOriginX') }
  getDrawOriginY(): number { return untranslated('W3DShroud::getDrawOriginY') }
  interpolateFogLevels(rect: unknown): void { return untranslated('W3DShroud::interpolateFogLevels') }
  fillBorderShroudData(level: number, pDestSurface: SurfaceClass | null): void { return untranslated('W3DShroud::fillBorderShroudData') }
}
