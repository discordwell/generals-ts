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

// Translated to TypeScript and changed: W3DDisplayString.cpp and W3DDisplayString.h, with the reference's repairs: a text whose hot key stays the same is not built again for each picture, its hot key
// is drawn in every picture, and a new clip region or a new shadow makes new quads.

import { DisplayString, G, type GameFont, type IRegion2D, IRegion2D as Region, type Ref, Render2DSentenceClass, ref, sizeOfLine } from './all.ts'

const hkX = ref(0)
const hkY = ref(0)

const NEWLINE = 10

/** So many places of a text make one drawing at most: an index has 16 bits. */
const MOST_AT_ONCE = 1000

export class W3DDisplayString extends DisplayString {
  /** for drawing text */
  readonly m_textRenderer = new Render2DSentenceClass()
  /** for drawing the hot key */
  readonly m_textRendererHotKey = new Render2DSentenceClass()
  /** when contents of string change this is TRUE */
  m_textChanged = false
  /** when font has chagned this is TRUE */
  private m_fontChanged = false
  private m_clipChanged = false
  private m_useHotKey = false
  private m_hotKeyPosX = 0
  private m_hotKeyPosY = 0
  private m_hotKeyColor = -1
  /** current text pos, colors and shadow set in text renderer */
  private m_textPosX = 0
  private m_textPosY = 0
  private m_currTextColor = 0
  private m_currDropColor = 0
  private m_currDropX = 1
  private m_currDropY = 1
  /** (width,height) size of rendered text */
  private m_sizeX = 0
  private m_sizeY = 0
  /** the clipping region for text */
  private readonly m_clipRegion = new Region()
  /** last frame resources were used on */
  m_lastResourceFrame = 0

  override destroy(): void {
    this.m_textRenderer.destroy()
    this.m_textRendererHotKey.destroy()
    super.destroy()
  }

  /** This method automatically gets called from some methods in the display class so that we can write our own code here to to appropriate things on the changing of string data */
  override notifyTextChanged(): void {
    // extend functionality
    super.notifyTextChanged()

    const { TheGlobalLanguageData } = G
    if (TheGlobalLanguageData) {
      this.m_textRenderer.Set_Use_Hard_Word_Wrap(TheGlobalLanguageData.m_useHardWrap)
      this.m_textRendererHotKey.Set_Use_Hard_Word_Wrap(TheGlobalLanguageData.m_useHardWrap)
    }

    // get our new text extents
    this.computeExtents()

    // set a flag so that if it comes that we need to render this string we know we must first build the sentence
    this.m_textChanged = true

    // reset data for our text renderer
    this.m_textRenderer.Reset()
    this.m_textRendererHotKey.Reset()
  }

  override draw(x: number, y: number, color: number, dropColor: number): void { this.draw_Int_Int_Color_Color_Int_Int(x, y, color, dropColor, 1, 1) }

  /**
   * Draw the text at the specified location in in the specified colors in the parameters. Since we keep an instance of the rendered text texture around, this is the time to check to see if any of
   * our properties have changed since the last render, like color, or position, or content. If they have, we need to rebuild the sentence texture for rendering
   */
  override draw_Int_Int_Color_Color_Int_Int(x: number, y: number, color: number, dropColor: number, xDrop: number, yDrop: number): void {
    const { m_textRenderer, m_textRendererHotKey } = this
    let needNewPolys = false

    // sanity
    if (this.getTextLength() === 0) return // nothing to draw

    // if our font or text has changed we need to build a new sentence
    if (this.m_fontChanged || this.m_textChanged) {
      let hotkey = ''
      if (this.m_useHotKey) {
        m_textRenderer.Build_Sentence(this.getText(), hkX, hkY)
        this.m_hotKeyPosX = hkX.value
        this.m_hotKeyPosY = hkY.value
        hotkey = G.TheHotKeyManager!.searchHotKey_UnicodeString(this.getText())
      } else m_textRenderer.Build_Sentence(this.getText(), null, null)

      if (hotkey !== '') m_textRendererHotKey.Build_Sentence(hotkey, null, null)
      else m_textRendererHotKey.Reset()

      this.m_fontChanged = false
      this.m_textChanged = false
      needNewPolys = true
    }

    // if our position has changed, or our colors have chagned, or our text data has changed, we need to redo the texture quads
    if (
      needNewPolys || this.m_clipChanged || x !== this.m_textPosX || y !== this.m_textPosY || color !== this.m_currTextColor || dropColor !== this.m_currDropColor || xDrop !== this.m_currDropX ||
      yDrop !== this.m_currDropY
    ) {
      // save the new attributes of the text position and color
      this.m_textPosX = x
      this.m_textPosY = y
      this.m_currTextColor = color
      this.m_currDropColor = dropColor
      this.m_currDropX = xDrop
      this.m_currDropY = yDrop
      this.m_clipChanged = false

      // reset the quads
      m_textRenderer.Reset_Polys()

      // draw the shadow
      m_textRenderer.Set_Location(x + sizeOfLine(xDrop), y + sizeOfLine(yDrop))
      m_textRenderer.Draw_Sentence(dropColor)

      // draw the text
      m_textRenderer.Set_Location(x, y)
      m_textRenderer.Draw_Sentence(color)

      if (m_textRendererHotKey.Has_Sentence_Data()) {
        m_textRendererHotKey.Reset_Polys()
        m_textRendererHotKey.Set_Location(x + this.m_hotKeyPosX, y + this.m_hotKeyPosY)
        m_textRendererHotKey.Draw_Sentence(this.m_hotKeyColor)
      }
    }

    // render the text
    if (m_textRendererHotKey.Has_Sentence_Data()) m_textRendererHotKey.Render()
    m_textRenderer.Render()

    // we are for sure using display resources now
    if (G.TheGameClient) this.m_lastResourceFrame = G.TheGameClient.getFrame()
  }

  /** One drawing for all of them: the letters are the same, and each has its own two quads. */
  override drawAll(places: readonly number[]): void {
    const { m_textRenderer } = this, text = this.getText()
    if (text === '') return
    if (this.m_fontChanged || this.m_textChanged) m_textRenderer.Build_Sentence(text, null, null)
    this.m_fontChanged = this.m_textChanged = false
    for (let from = 0; from < places.length; from += 4 * MOST_AT_ONCE) {
      m_textRenderer.Reset_Polys()
      for (let i = from; i < Math.min(places.length, from + 4 * MOST_AT_ONCE); i += 4) {
        m_textRenderer.Set_Location(places[i]! + 1, places[i + 1]! + 1)
        m_textRenderer.Draw_Sentence(places[i + 3])
        m_textRenderer.Set_Location(places[i]!, places[i + 1]!)
        m_textRenderer.Draw_Sentence(places[i + 2])
      }
      m_textRenderer.Render()
    }
    this.m_textPosX = NaN // What `draw` finds the next time is none of its own.
    if (G.TheGameClient) this.m_lastResourceFrame = G.TheGameClient.getFrame()
  }

  /** Get the render size width and height of the string in this instance with the font associated with it */
  override getSize(width: Ref<number> | null, height: Ref<number> | null): void {
    if (width) width.value = this.m_sizeX
    if (height) height.value = this.m_sizeY
  }

  /** Get text with up to charPos characters, -1 = all characters */
  override getWidth(charPos = -1): number {
    const font = this.m_textRenderer.Peek_Font()
    const text = this.m_textString
    const count = charPos === -1 ? text.length : Math.min(charPos, text.length)
    let width = 0
    if (font) {
      for (let i = 0; i < count; i++) {
        const ch = text.charCodeAt(i)
        if (ch !== NEWLINE) width += font.Get_Char_Spacing(ch)
      }
    }
    return width
  }

  /** Set the font for this particular display string */
  override setFont(font: GameFont | null): void {
    // sanity
    if (font === null) return

    // if the new font is the same as our existing font do nothing
    if (this.m_font === font) return

    // extending functionality
    super.setFont(font)

    // set the font in our renderer. The hot key is bold.
    this.m_textRenderer.Set_Font(font.fontData)
    const boldFont = G.TheFontLibrary!.getFont(font.nameString, font.pointSize, true)
    if (boldFont) this.m_textRendererHotKey.Set_Font(boldFont.fontData)

    // recompute extents for text with new font
    this.computeExtents()

    // set flag telling us the font has changed since last render
    this.m_fontChanged = true
  }

  /** Set the clipping region for the text */
  override setClipRegion(region: IRegion2D | null): void {
    // extend functionality
    super.setClipRegion(region)

    // only consider regions that are actual changes
    const { m_clipRegion } = this
    const { lo, hi } = region!
    if (lo.x === m_clipRegion.lo.x && lo.y === m_clipRegion.lo.y && hi.x === m_clipRegion.hi.x && hi.y === m_clipRegion.hi.y) return

    // assign new region
    m_clipRegion.lo.set(lo)
    m_clipRegion.hi.set(hi)
    this.m_clipChanged = true

    // set new region in renderer
    this.m_textRenderer.Set_Clipping_Rect(lo.x, lo.y, hi.x, hi.y)
    this.m_textRendererHotKey.Set_Clipping_Rect(lo.x, lo.y, hi.x, hi.y)
  }

  /** Update the width and height of our string */
  private computeExtents(): void {
    // if we have no string, or no font we don't have a size yet
    if (this.getTextLength() === 0 || this.m_font === null) {
      this.m_sizeX = 0
      this.m_sizeY = 0
    } else {
      const extents = this.m_textRenderer.Get_Formatted_Text_Extents(this.getText())
      this.m_sizeX = Math.trunc(extents.X)
      this.m_sizeY = Math.trunc(extents.Y)
    }
  }

  /** set the word wrap width */
  override setWordWrap(wordWrap: number): void { if (this.m_textRenderer.Set_Wrapping_Width(wordWrap)) this.notifyTextChanged() }

  override setUseHotkey(useHotkey: boolean, hotKeyColor: number = -1): void {
    if (this.m_useHotKey === useHotkey && this.m_hotKeyColor === hotKeyColor) return

    this.m_useHotKey = useHotkey
    this.m_hotKeyColor = hotKeyColor
    this.m_textRenderer.Set_Hot_Key_Parse(useHotkey)
    this.notifyTextChanged()
  }

  /** If this is set to true, the text on a new line is centered */
  override setWordWrapCentered(isCentered: boolean): void { if (this.m_textRenderer.Set_Word_Wrap_Centered(isCentered)) this.notifyTextChanged() }
}
