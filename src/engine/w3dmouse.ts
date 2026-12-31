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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DMouse.h. Take this line away when the file is translated.

import { CameraClass, ICoord2D, Mouse_MouseCursor, Mouse_RedrawMode, SurfaceClass, Win32Mouse, blank, untranslated } from './all.ts'

export class W3DMouse extends Win32Mouse {
  m_currentD3DCursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  m_currentD3DSurface: (SurfaceClass | null)[] = Array.from({ length: 21 }, () => null)
  m_currentHotSpot: ICoord2D = blank(() => new ICoord2D())
  m_currentFrames: number = 0
  m_currentAnimFrame: number = 0
  m_currentD3DFrame: number = 0
  m_lastAnimTime: number = 0
  m_currentFMS: number = 0
  m_drawing: boolean = false
  m_camera: CameraClass | null = null
  m_currentW3DCursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  m_currentPolygonCursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Win32Mouse>));  }
  override destroy(): void { return untranslated('W3DMouse::~W3DMouse') }
  override init(): void { return untranslated('W3DMouse::init') }
  override reset(): void { return untranslated('W3DMouse::reset') }
  override setCursor(cursor: Mouse_MouseCursor): void { return untranslated('W3DMouse::setCursor') }
  override draw(): void { return untranslated('W3DMouse::draw') }
  override setRedrawMode(mode: Mouse_RedrawMode): void { return untranslated('W3DMouse::setRedrawMode') }
  initD3DAssets(): void { return untranslated('W3DMouse::initD3DAssets') }
  freeD3DAssets(): void { return untranslated('W3DMouse::freeD3DAssets') }
  loadD3DCursorTextures(cursor: Mouse_MouseCursor): boolean { return untranslated('W3DMouse::loadD3DCursorTextures') }
  releaseD3DCursorTextures(cursor: Mouse_MouseCursor): boolean { return untranslated('W3DMouse::releaseD3DCursorTextures') }
  initW3DAssets(): void { return untranslated('W3DMouse::initW3DAssets') }
  freeW3DAssets(): void { return untranslated('W3DMouse::freeW3DAssets') }
  initPolygonAssets(): void { return untranslated('W3DMouse::initPolygonAssets') }
  freePolygonAssets(): void { return untranslated('W3DMouse::freePolygonAssets') }
  setCursorDirection(cursor: Mouse_MouseCursor): void { return untranslated('W3DMouse::setCursorDirection') }
}
