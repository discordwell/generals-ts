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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/Win32Device/GameClient/Win32DIMouse.h. Take this line away when the file is translated.

import { Mouse, MouseIO, Mouse_MouseCursor, type Ref, untranslated } from './all.ts'

export class DirectInputMouse extends Mouse {
  initCursorResources(): void { return untranslated('DirectInputMouse::initCursorResources') }
  m_pDirectInput: number = 0
  m_pMouseDevice: unknown = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Mouse>));  }
  override destroy(): void { return untranslated('DirectInputMouse::~DirectInputMouse') }
  override init(): void { return untranslated('DirectInputMouse::init') }
  override reset(): void { return untranslated('DirectInputMouse::reset') }
  override update(): void { return untranslated('DirectInputMouse::update') }
  override setPosition(x: number, y: number): void { return untranslated('DirectInputMouse::setPosition') }
  override setMouseLimits(): void { return untranslated('DirectInputMouse::setMouseLimits') }
  override setCursor(cursor: Mouse_MouseCursor): void { return untranslated('DirectInputMouse::setCursor') }
  override capture(): void { return untranslated('DirectInputMouse::capture') }
  override releaseCapture(): void { return untranslated('DirectInputMouse::releaseCapture') }
  override getMouseEvent(result: MouseIO | null, flush: boolean): number { return untranslated('DirectInputMouse::getMouseEvent') }
  openMouse(): void { return untranslated('DirectInputMouse::openMouse') }
  closeMouse(): void { return untranslated('DirectInputMouse::closeMouse') }
  mapDirectInputMouse(mouse: MouseIO | null, mdat: Ref<number> | null): void { return untranslated('DirectInputMouse::mapDirectInputMouse') }
}
