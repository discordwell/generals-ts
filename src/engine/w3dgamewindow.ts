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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DGameWindow.h. Take this line away when the file is translated.

import { GameFont, GameWindow, ICoord2D, type Ref, Render2DSentenceClass, WinInstanceData, blank, untranslated } from './all.ts'

export class W3DGameWindow extends GameWindow {
  m_textRenderer: Render2DSentenceClass = blank(() => new Render2DSentenceClass())
  m_textPos: ICoord2D = blank(() => new ICoord2D())
  m_currTextColor: number = 0
  m_needPolyDraw: boolean = false
  m_newTextPos: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameWindow>));  }
  override destroy(): void { return untranslated('W3DGameWindow::~W3DGameWindow') }
  override winDrawBorder(): void { return untranslated('W3DGameWindow::winDrawBorder') }
  override winSetPosition(x: number, y: number): number { return untranslated('W3DGameWindow::winSetPosition') }
  override winSetText(newText: string): number { return untranslated('W3DGameWindow::winSetText') }
  override winSetFont(font: GameFont | null): void { return untranslated('W3DGameWindow::winSetFont') }
  getTextSize(width: Ref<number> | null, height: Ref<number> | null): void { return untranslated('W3DGameWindow::getTextSize') }
  setTextLoc(x: number, y: number): void { return untranslated('W3DGameWindow::setTextLoc') }
  drawText(color: number): void { return untranslated('W3DGameWindow::drawText') }
  blitBorderRect(x: number, y: number, width: number, height: number): void { return untranslated('W3DGameWindow::blitBorderRect') }
}

export function W3DGameWinDefaultDraw(window: GameWindow | null, instData: WinInstanceData | null): void { return untranslated('W3DGameWinDefaultDraw') }
