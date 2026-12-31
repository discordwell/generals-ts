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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/Win32Device/GameClient/Win32Mouse.h. Take this line away when the file is translated.

import { Mouse, MouseIO, Mouse_MouseCursor, blank, untranslated } from './all.ts'

export class Win32Mouse extends Mouse {
  m_eventBuffer: (Win32Mouse_Win32MouseEvent)[] = Array.from({ length: 256 }, () => blank(() => new Win32Mouse_Win32MouseEvent()))
  m_nextFreeIndex: number = 0
  m_nextGetIndex: number = 0
  m_currentWin32Cursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  m_directionFrame: number = 0
  m_lostFocus: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Mouse>));  }
  override destroy(): void { return untranslated('Win32Mouse::~Win32Mouse') }
  override init(): void { return untranslated('Win32Mouse::init') }
  override reset(): void { return untranslated('Win32Mouse::reset') }
  override update(): void { return untranslated('Win32Mouse::update') }
  override initCursorResources(): void { return untranslated('Win32Mouse::initCursorResources') }
  override setCursor(cursor: Mouse_MouseCursor): void { return untranslated('Win32Mouse::setCursor') }
  override capture(): void { return untranslated('Win32Mouse::capture') }
  override releaseCapture(): void { return untranslated('Win32Mouse::releaseCapture') }
  override setVisibility(visible: boolean): void { return untranslated('Win32Mouse::setVisibility') }
  addWin32Event(msg: number, wParam: number, lParam: number, time: number): void { return untranslated('Win32Mouse::addWin32Event') }
  lostFocus(state: boolean): void { return untranslated('Win32Mouse::lostFocus') }
  override getMouseEvent(result: MouseIO | null, flush: boolean): number { return untranslated('Win32Mouse::getMouseEvent') }
  translateEvent(eventIndex: number, result: MouseIO | null): void { return untranslated('Win32Mouse::translateEvent') }
}

export class Win32Mouse_Win32MouseEvent {
  msg: number = 0
  wParam: number = 0
  lParam: number = 0
  time: number = 0
}
