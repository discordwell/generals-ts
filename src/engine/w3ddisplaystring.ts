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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DDisplayString.h. Take this line away when the file is translated.

import { DisplayString, GameFont, ICoord2D, IRegion2D, type Int, type Ref, Render2DSentenceClass, blank, untranslated } from './all.ts'

export class W3DDisplayString extends DisplayString {
  m_textRenderer: Render2DSentenceClass = blank(() => new Render2DSentenceClass())
  m_textRendererHotKey: Render2DSentenceClass = blank(() => new Render2DSentenceClass())
  m_textChanged: boolean = false
  m_fontChanged: boolean = false
  m_hotkey: string = ''
  m_useHotKey: boolean = false
  m_hotKeyPos: ICoord2D = blank(() => new ICoord2D())
  m_hotKeyColor: number = 0
  m_textPos: ICoord2D = blank(() => new ICoord2D())
  m_currTextColor: number = 0
  m_currDropColor: number = 0
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_clipRegion: IRegion2D = blank(() => new IRegion2D())
  m_lastResourceFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DisplayString>));  }
  override destroy(): void { return untranslated('W3DDisplayString::~W3DDisplayString') }
  override notifyTextChanged(): void { return untranslated('W3DDisplayString::notifyTextChanged') }
  override draw(x: number, y: number, color: number, dropColor: number): void { return untranslated('W3DDisplayString::draw') }
  override draw_Int_Int_Color_Color_Int_Int(x: number, y: number, color: number, dropColor: number, xDrop: number, yDrop: number): void { return untranslated('W3DDisplayString::draw(Int, Int, Color, Color, Int, Int)') }
  override getSize(width: Ref<number> | null, height: Ref<number> | null): void { return untranslated('W3DDisplayString::getSize') }
  override getWidth(charPos?: number): number { return untranslated('W3DDisplayString::getWidth') }
  override setWordWrap(wordWrap: number): void { return untranslated('W3DDisplayString::setWordWrap') }
  override setWordWrapCentered(isCentered: boolean): void { return untranslated('W3DDisplayString::setWordWrapCentered') }
  override setFont(font: GameFont | null): void { return untranslated('W3DDisplayString::setFont') }
  override setUseHotkey(useHotkey: boolean, hotKeyColor?: number): void { return untranslated('W3DDisplayString::setUseHotkey') }
  override setClipRegion(region: IRegion2D | null): void { return untranslated('W3DDisplayString::setClipRegion') }
  checkForChangedTextData(): void { return untranslated('W3DDisplayString::checkForChangedTextData') }
  usingResources(frame: number): void { return untranslated('W3DDisplayString::usingResources') }
  computeExtents(): void { return untranslated('W3DDisplayString::computeExtents') }
}
