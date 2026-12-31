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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/Common/W3DRadar.h. Take this line away when the file is translated.

import { CellShroudStatus, Coord3D, ICoord2D, Image, type Int, RGBColor, Radar, RadarObject, TerrainLogic, TextureClass, blank, untranslated } from './all.ts'

export class W3DRadar extends Radar {
  m_terrainTextureFormat: unknown = null
  m_terrainImage: Image | null = null
  m_terrainTexture: TextureClass | null = null
  m_overlayTextureFormat: unknown = null
  m_overlayImage: Image | null = null
  m_overlayTexture: TextureClass | null = null
  m_shroudTextureFormat: unknown = null
  m_shroudImage: Image | null = null
  m_shroudTexture: TextureClass | null = null
  m_textureWidth: number = 0
  m_textureHeight: number = 0
  m_reconstructViewBox: boolean = false
  m_viewAngle: number = 0
  m_viewZoom: number = 0
  m_viewBox: (ICoord2D)[] = Array.from({ length: 4 }, () => blank(() => new ICoord2D()))
  m_cachedHeroPosList: (Coord3D | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Radar>));  }
  override destroy(): void { return untranslated('W3DRadar::~W3DRadar') }
  override init(): void { return untranslated('W3DRadar::init') }
  override update(): void { return untranslated('W3DRadar::update') }
  override reset(): void { return untranslated('W3DRadar::reset') }
  override newMap(terrain: TerrainLogic | null): void { return untranslated('W3DRadar::newMap') }
  override draw_Int_Int_Int_Int(pixelX: number, pixelY: number, width: number, height: number): void { return untranslated('W3DRadar::draw(Int, Int, Int, Int)') }
  override clearShroud(): void { return untranslated('W3DRadar::clearShroud') }
  override setShroudLevel(x: number, y: number, setting: CellShroudStatus): void { return untranslated('W3DRadar::setShroudLevel') }
  override refreshTerrain(terrain: TerrainLogic | null): void { return untranslated('W3DRadar::refreshTerrain') }
  drawSingleBeaconEvent(pixelX: number, pixelY: number, width: number, height: number, index: number): void { return untranslated('W3DRadar::drawSingleBeaconEvent') }
  drawSingleGenericEvent(pixelX: number, pixelY: number, width: number, height: number, index: number): void { return untranslated('W3DRadar::drawSingleGenericEvent') }
  initializeTextureFormats(): void { return untranslated('W3DRadar::initializeTextureFormats') }
  deleteResources(): void { return untranslated('W3DRadar::deleteResources') }
  drawEvents(pixelX: number, pixelY: number, width: number, height: number): void { return untranslated('W3DRadar::drawEvents') }
  drawHeroIcon(pixelX: number, pixelY: number, width: number, height: number, pos: Coord3D | null): void { return untranslated('W3DRadar::drawHeroIcon') }
  drawViewBox(pixelX: number, pixelY: number, width: number, height: number): void { return untranslated('W3DRadar::drawViewBox') }
  buildTerrainTexture(terrain: TerrainLogic | null): void { return untranslated('W3DRadar::buildTerrainTexture') }
  drawIcons(pixelX: number, pixelY: number, width: number, height: number): void { return untranslated('W3DRadar::drawIcons') }
  renderObjectList(listHead: RadarObject | null, texture: TextureClass | null, calcHero?: boolean): void { return untranslated('W3DRadar::renderObjectList') }
  interpolateColorForHeight(color: RGBColor | null, height: number, hiZ: number, midZ: number, loZ: number): void { return untranslated('W3DRadar::interpolateColorForHeight') }
  reconstructViewBox(): void { return untranslated('W3DRadar::reconstructViewBox') }
  radarToPixel(radar: ICoord2D | null, pixel: ICoord2D | null, radarUpperLeftX: number, radarUpperLeftY: number, radarWidth: number, radarHeight: number): void { return untranslated('W3DRadar::radarToPixel') }
}
