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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/DebugDisplay.h. Take this line away when the file is translated.

import { format, untranslated } from './all.ts'

export class DebugDisplayInterface {
  destroy(): void { return untranslated('DebugDisplayInterface::~DebugDisplayInterface') }
  printf(format: string | null): void { return untranslated('DebugDisplayInterface::printf = 0') }
  setCursorPos(x: number, y: number): void { return untranslated('DebugDisplayInterface::setCursorPos = 0') }
  getCursorXPos(): number { return untranslated('DebugDisplayInterface::getCursorXPos = 0') }
  getCursorYPos(): number { return untranslated('DebugDisplayInterface::getCursorYPos = 0') }
  getWidth(): number { return untranslated('DebugDisplayInterface::getWidth = 0') }
  getHeight(): number { return untranslated('DebugDisplayInterface::getHeight = 0') }
  setTextColor(color: number): void { return untranslated('DebugDisplayInterface::setTextColor = 0') }
  setRightMargin(rightPos: number): void { return untranslated('DebugDisplayInterface::setRightMargin = 0') }
  setLeftMargin(leftPos: number): void { return untranslated('DebugDisplayInterface::setLeftMargin = 0') }
  reset(): void { return untranslated('DebugDisplayInterface::reset = 0') }
  drawText(x: number, y: number, text: string | null): void { return untranslated('DebugDisplayInterface::drawText = 0') }
}

export class DebugDisplay extends DebugDisplayInterface {
  m_textColor: number = 0
  m_xPos: number = 0
  m_yPos: number = 0
  m_width: number = 0
  m_height: number = 0
  m_rightMargin: number = 0
  m_leftMargin: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DebugDisplayInterface>));  }
  override destroy(): void { return untranslated('DebugDisplay::~DebugDisplay') }
  override printf(format: string | null): void { return untranslated('DebugDisplay::printf') }
  override setCursorPos(x: number, y: number): void { return untranslated('DebugDisplay::setCursorPos') }
  override getCursorXPos(): number { return untranslated('DebugDisplay::getCursorXPos') }
  override getCursorYPos(): number { return untranslated('DebugDisplay::getCursorYPos') }
  override getWidth(): number { return untranslated('DebugDisplay::getWidth') }
  override getHeight(): number { return untranslated('DebugDisplay::getHeight') }
  override setTextColor(color: number): void { return untranslated('DebugDisplay::setTextColor') }
  override setRightMargin(rightPos: number): void { return untranslated('DebugDisplay::setRightMargin') }
  override setLeftMargin(leftPos: number): void { return untranslated('DebugDisplay::setLeftMargin') }
  override reset(): void { return untranslated('DebugDisplay::reset') }
}
