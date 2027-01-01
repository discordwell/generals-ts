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

// Translated to TypeScript and changed: DisplayString.h and DisplayString.cpp, with DisplayStringDummy of the reference.

import { type GameFont, type IRegion2D, type Ref } from './all.ts'

export abstract class DisplayString {
  m_textString: string = ''
  m_font: GameFont | null = null
  m_next: DisplayString | null = null
  m_prev: DisplayString | null = null
  destroy(): void {
    // free any data
    DisplayString.prototype.reset.call(this)
  }
  setText(text: string): void {
    if (text === this.m_textString) return

    this.m_textString = text

    // our text has now changed
    this.notifyTextChanged()
  }
  getText(): string { return this.m_textString }
  getTextLength(): number { return this.m_textString.length }
  notifyTextChanged(): void {}
  reset(): void {
    this.m_textString = ''

    // no font
    this.m_font = null
  }
  setFont(font: GameFont | null): void { this.m_font = font }
  getFont(): GameFont | null { return this.m_font }
  abstract setWordWrap(wordWrap: number): void
  abstract setWordWrapCentered(isCentered: boolean): void
  abstract draw(x: number, y: number, color: number, dropColor: number): void
  abstract draw_Int_Int_Color_Color_Int_Int(x: number, y: number, color: number, dropColor: number, xDrop: number, yDrop: number): void
  /** At several places at once: of each x, y, its colour and that of its shadow */
  drawAll(places: readonly number[]): void {
    for (let i = 0; i < places.length; i += 4) this.draw(places[i]!, places[i + 1]!, places[i + 2]!, places[i + 3]!)
  }
  abstract getSize(width: Ref<number> | null, height: Ref<number> | null): void
  abstract getWidth(charPos?: number): number
  abstract setUseHotkey(useHotkey: boolean, hotKeyColor: number): void
  setClipRegion(region: IRegion2D | null): void {}
  removeLastChar(): void {
    this.m_textString = this.m_textString.slice(0, -1)

    // our text has now changed
    this.notifyTextChanged()
  }
  appendChar(c: number): void {
    this.m_textString += String.fromCharCode(c)

    // text has now changed
    this.notifyTextChanged()
  }
  next(): DisplayString | null { return this.m_next }
}

/** Of the reference: a DisplayString that keeps its text and font but renders nothing, for a run without a screen. */
export class DisplayStringDummy extends DisplayString {
  override setWordWrap(wordWrap: number): void {}
  override setWordWrapCentered(isCentered: boolean): void {}
  override draw(x: number, y: number, color: number, dropColor: number): void {}
  override draw_Int_Int_Color_Color_Int_Int(x: number, y: number, color: number, dropColor: number, xDrop: number, yDrop: number): void {}
  override getSize(width: Ref<number> | null, height: Ref<number> | null): void {
    if (width) width.value = 0
    if (height) height.value = 0
  }
  override getWidth(charPos: number = -1): number { return 0 }
  override setUseHotkey(useHotkey: boolean, hotKeyColor: number): void {}
}
