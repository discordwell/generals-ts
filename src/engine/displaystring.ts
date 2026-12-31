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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/DisplayString.h. Take this line away when the file is translated.

import { GameFont, IRegion2D, type Int, type Ref, untranslated } from './all.ts'

export class DisplayString {
  m_textString: string = ''
  m_font: GameFont | null = null
  m_next: DisplayString | null = null
  m_prev: DisplayString | null = null
  constructor() {  }
  destroy(): void { return untranslated('DisplayString::~DisplayString') }
  setText(text: string): void { return untranslated('DisplayString::setText') }
  getText(): string { return untranslated('DisplayString::getText') }
  getTextLength(): number { return untranslated('DisplayString::getTextLength') }
  notifyTextChanged(): void { return untranslated('DisplayString::notifyTextChanged') }
  reset(): void { return untranslated('DisplayString::reset') }
  setFont(font: GameFont | null): void { return untranslated('DisplayString::setFont') }
  getFont(): GameFont | null { return untranslated('DisplayString::getFont') }
  setWordWrap(wordWrap: number): void { return untranslated('DisplayString::setWordWrap = 0') }
  setWordWrapCentered(isCentered: boolean): void { return untranslated('DisplayString::setWordWrapCentered = 0') }
  draw(x: number, y: number, color: number, dropColor: number): void { return untranslated('DisplayString::draw = 0') }
  draw_Int_Int_Color_Color_Int_Int(x: number, y: number, color: number, dropColor: number, xDrop: number, yDrop: number): void { return untranslated('DisplayString::draw(Int, Int, Color, Color, Int, Int) = 0') }
  getSize(width: Ref<number> | null, height: Ref<number> | null): void { return untranslated('DisplayString::getSize = 0') }
  getWidth(charPos?: number): number { return untranslated('DisplayString::getWidth = 0') }
  setUseHotkey(useHotkey: boolean, hotKeyColor: number): void { return untranslated('DisplayString::setUseHotkey = 0') }
  setClipRegion(region: IRegion2D | null): void { return untranslated('DisplayString::setClipRegion') }
  removeLastChar(): void { return untranslated('DisplayString::removeLastChar') }
  appendChar(c: number): void { return untranslated('DisplayString::appendChar') }
  next(): DisplayString | null { return untranslated('DisplayString::next') }
}
