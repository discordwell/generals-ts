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

// Translated to TypeScript and changed: WinInstanceData.cpp and WinInstanceData.h.

import { type DisplayString, G, type GameFont, type GameWindow, ICoord2D, type Image, MAX_DRAW_DATA, type VideoBuffer, WIN_COLOR_UNDEFINED, WIN_STATUS_NONE } from './all.ts'

export class WinDrawData {
  image: Image | null = null
  color = 0
  borderColor = 0

  set(that: WinDrawData): this { this.image = that.image; this.color = that.color; this.borderColor = that.borderColor; return this }
}

export class TextDrawData {
  /** the text color */
  color = 0
  /** outline color */
  borderColor = 0

  set(that: TextDrawData): this { this.color = that.color; this.borderColor = that.borderColor; return this }
}

const drawData = (): WinDrawData[] => Array.from({ length: MAX_DRAW_DATA }, () => new WinDrawData())

export class WinInstanceData {
  /** Id of the window (used mainly for scripts) */
  m_id = 0
  /** Flags indicating state of window */
  m_state = 0
  /** Flags indicating style of window */
  m_style = 0
  /** Status bits for this window (mirrored in GameWindow) */
  m_status = 0
  m_owner: GameWindow | null = null

  m_enabledDrawData = drawData()
  m_disabledDrawData = drawData()
  m_hiliteDrawData = drawData()

  m_enabledText = new TextDrawData()
  m_disabledText = new TextDrawData()
  m_hiliteText = new TextDrawData()
  m_imeCompositeText = new TextDrawData()

  /** dx, dy for blitting bkgnd images */
  m_imageOffset = new ICoord2D()

  /** font which this window should use */
  m_font: GameFont | null = null

  /** text label from window file if present */
  m_textLabelString = ''
  /** window text name from GUIEdit */
  m_decoratedNameString = ''
  /** tooltip Label from window file if present */
  m_tooltipString = ''

  /** name of the template we're going to base our font off of. */
  m_headerTemplateName = ''

  /** desired delay before showing tooltip */
  m_tooltipDelay = 0

  /** generic text for any window to display */
  declare m_text: DisplayString | null
  /** tooltip for display */
  declare m_tooltip: DisplayString | null

  /** Each window can be made to play a video in it. Video Buffer cannot be transfered to another window. */
  declare m_videoBuffer: VideoBuffer | null

  constructor() {
    // we don't allocate strings unless we need them
    this.m_text = null
    this.m_tooltip = null
    this.m_videoBuffer = null
    this.init()
  }

  destroy(): void {
    if (this.m_text) G.TheDisplayStringManager!.freeDisplayString(this.m_text)

    if (this.m_tooltip) G.TheDisplayStringManager!.freeDisplayString(this.m_tooltip)

    this.m_videoBuffer = null // Video Buffer needs to be clean up by the control that is in charge of the video.
  }

  /** operator=, which copies the pointers to the texts too. */
  set(that: WinInstanceData): this {
    this.m_id = that.m_id
    this.m_state = that.m_state
    this.m_style = that.m_style
    this.m_status = that.m_status
    this.m_owner = that.m_owner
    for (let i = 0; i < MAX_DRAW_DATA; i++) {
      this.m_enabledDrawData[i]!.set(that.m_enabledDrawData[i]!)
      this.m_disabledDrawData[i]!.set(that.m_disabledDrawData[i]!)
      this.m_hiliteDrawData[i]!.set(that.m_hiliteDrawData[i]!)
    }
    this.m_enabledText.set(that.m_enabledText)
    this.m_disabledText.set(that.m_disabledText)
    this.m_hiliteText.set(that.m_hiliteText)
    this.m_imeCompositeText.set(that.m_imeCompositeText)
    this.m_imageOffset.set(that.m_imageOffset)
    this.m_font = that.m_font
    this.m_textLabelString = that.m_textLabelString
    this.m_decoratedNameString = that.m_decoratedNameString
    this.m_tooltipString = that.m_tooltipString
    this.m_headerTemplateName = that.m_headerTemplateName
    this.m_tooltipDelay = that.m_tooltipDelay
    this.m_text = that.m_text
    this.m_tooltip = that.m_tooltip
    this.m_videoBuffer = that.m_videoBuffer
    return this
  }

  /** Set initial values for instance data if desired. m_imeCompositeText and m_headerTemplateName keep what they have. */
  init(): void {
    // init our draw data images/colors for the states
    for (let i = 0; i < MAX_DRAW_DATA; i++) {
      this.m_enabledDrawData[i]!.image = null
      this.m_enabledDrawData[i]!.color = WIN_COLOR_UNDEFINED
      this.m_enabledDrawData[i]!.borderColor = WIN_COLOR_UNDEFINED

      this.m_disabledDrawData[i]!.image = null
      this.m_disabledDrawData[i]!.color = WIN_COLOR_UNDEFINED
      this.m_disabledDrawData[i]!.borderColor = WIN_COLOR_UNDEFINED

      this.m_hiliteDrawData[i]!.image = null
      this.m_hiliteDrawData[i]!.color = WIN_COLOR_UNDEFINED
      this.m_hiliteDrawData[i]!.borderColor = WIN_COLOR_UNDEFINED
    }

    // initialize text colors
    this.m_enabledText.color = WIN_COLOR_UNDEFINED
    this.m_enabledText.borderColor = WIN_COLOR_UNDEFINED
    this.m_disabledText.color = WIN_COLOR_UNDEFINED
    this.m_disabledText.borderColor = WIN_COLOR_UNDEFINED
    this.m_hiliteText.color = WIN_COLOR_UNDEFINED
    this.m_hiliteText.borderColor = WIN_COLOR_UNDEFINED

    this.m_id = 0
    this.m_state = 0
    this.m_style = 0
    this.m_status = WIN_STATUS_NONE
    this.m_owner = null
    this.m_textLabelString = ''
    this.m_tooltipString = ''
    this.m_tooltipDelay = -1 // default value
    this.m_decoratedNameString = ''

    this.m_imageOffset.x = 0
    this.m_imageOffset.y = 0

    // reset all data for the text display strings and font for window
    this.m_font = null
    if (this.m_text) {
      G.TheDisplayStringManager!.freeDisplayString(this.m_text)
      this.m_text = null
    }
    if (this.m_tooltip) {
      G.TheDisplayStringManager!.freeDisplayString(this.m_tooltip)
      this.m_tooltip = null
    }

    this.m_videoBuffer = null
  }

  setTooltipText(tip: string): void {
    // allocate a text tooltip string if needed
    if (this.m_tooltip === null) this.m_tooltip = G.TheDisplayStringManager!.newDisplayString()

    // set text
    this.m_tooltip!.setText(tip)
  }

  /** Set the text for this window instance data */
  setText(text: string): void {
    // allocate a text instance if needed
    if (this.m_text === null) this.m_text = G.TheDisplayStringManager!.newDisplayString()

    // set the text
    this.m_text!.setText(text)
  }

  /** set the videobuffer to display a video frame */
  setVideoBuffer(videoBuffer: VideoBuffer | null): void { this.m_videoBuffer = videoBuffer }

  getStyle(): number { return this.m_style }
  getStatus(): number { return this.m_status }
  getState(): number { return this.m_state }
  getOwner(): GameWindow | null { return this.m_owner }
  getFont(): GameFont | null { return this.m_font }
  getTextDisplayString(): DisplayString | null { return this.m_text }
  getTooltipDisplayString(): DisplayString | null { return this.m_tooltip }

  getTooltipText(): string {
    if (this.m_tooltip) return this.m_tooltip.getText()
    return ''
  }
  getText(): string {
    if (this.m_text) return this.m_text.getText()
    return ''
  }
  /** get number of chars in instance text */
  getTextLength(): number {
    if (this.m_text) return this.m_text.getTextLength()
    return 0
  }
  getTooltipTextLength(): number {
    if (this.m_tooltip) return this.m_tooltip.getTextLength()
    return 0
  }
}
