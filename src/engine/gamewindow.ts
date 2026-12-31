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

// Translated to TypeScript and changed: GameWindow.cpp and GameWindow.h. What draws a window is the device's.

import {
  AudioEventRTS, type DisplayString, G, GWS_COMBO_BOX, GWS_ENTRY_FIELD, GWS_SCROLL_LISTBOX, GWS_STATIC_TEXT, GadgetComboBoxSetDisabledTextColors, GadgetComboBoxSetEnabledTextColors, GadgetComboBoxSetFont,
  GadgetComboBoxSetHiliteTextColors, GadgetComboBoxSetIMECompositeTextColors, GadgetGameMessage, GadgetListBoxSetFont, GadgetStaticTextSetFont, GadgetTextEntrySetFont, type GameFont, GameWindowMessage, ICoord2D,
  IRegion2D, type Image, MAX_DRAW_DATA, type Ref, type TransitionWindow, WIN_ERR_INVALID_PARAMETER, WIN_ERR_OK, WIN_STATE_HILITED, WIN_STATUS_ACTIVE, WIN_STATUS_ENABLED, WIN_STATUS_HIDDEN, WIN_STATUS_NONE,
  WIN_STATUS_NO_FLUSH, WIN_STATUS_TAB_STOP, WinInstanceData, type WindowLayout, WindowMsgHandledType, ref,
} from './all.ts'

/**
 * A number, or what the C++ casts to one: a window is the GameWindow itself, a pointer to a variable or to a text is a Ref, a pointer to a struct is the object.
 * A Bool is a boolean, so handlers ask for true or false and not for 0.
 */
export type WindowMsgData = unknown

/** used for the Message box callbacks. */
export type GameWinMsgBoxFunc = () => void
export type GameWinDrawFunc = (window: GameWindow, instData: WinInstanceData) => void
export type GameWinTooltipFunc = (window: GameWindow, instData: WinInstanceData, mouse: number) => void
export type GameWinInputFunc = (window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData) => WindowMsgHandledType
export type GameWinSystemFunc = (window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData) => WindowMsgHandledType

export const SHORTTOLONG = (a: number, b: number): number => ((a & 0xffff) | ((b & 0xffff) << 16)) >>> 0
export const LOLONGTOSHORT = (a: number): number => a & 0xffff
export const HILONGTOSHORT = (b: number): number => b >>> 16

/** Data attached to each Message box window */
export class WindowMessageBoxData {
  yesCallback: GameWinMsgBoxFunc | null = null
  noCallback: GameWinMsgBoxFunc | null = null
  okCallback: GameWinMsgBoxFunc | null = null
  cancelCallback: GameWinMsgBoxFunc | null = null
}

/** Data attached to each window specifically for the editor */
export class GameWindowEditData {
  systemCallbackString = ''
  inputCallbackString = ''
  tooltipCallbackString = ''
  drawCallbackString = ''
}

// for winPointInWindow
const winX = ref(0)
const winY = ref(0)

/** Class definition for a game window. These are the basic elements of the whole windowing sytem, all windows are GameWindows, as are all GUI controls etc. */
export abstract class GameWindow {
  /** Status bits for this window */
  m_status: number
  /** Width and height of the window */
  m_size = new ICoord2D()
  /** Current region occupied by window. Low x,y is the window's origin */
  m_region = new IRegion2D()
  m_cursorX: number
  m_cursorY: number

  /** User defined data area */
  m_userData: unknown
  /** Class data, varies by window type */
  m_instData = new WinInstanceData()
  /** Client data */
  m_inputData: unknown

  m_input: GameWinInputFunc | null = null
  m_system: GameWinSystemFunc | null = null
  m_draw: GameWinDrawFunc | null = null
  m_tooltip: GameWinTooltipFunc | null = null

  /** List of sibling windows */
  m_next: GameWindow | null
  m_prev: GameWindow | null
  /** Window which contains this window */
  m_parent: GameWindow | null
  /** List of windows within this window */
  m_child: GameWindow | null

  // the following are for "layout screens" and ONLY apply to root/parent windows in a layout
  m_nextLayout: GameWindow | null
  m_prevLayout: GameWindow | null
  m_layout: WindowLayout | null

  /** game window edit data for the GUIEditor only */
  m_editData: GameWindowEditData | null

  /** The window transitions that hold this window. The reference has it, so that none of them keeps a window that is gone. */
  m_transitionWindows: TransitionWindow[] = []

  constructor() {
    this.m_status = WIN_STATUS_NONE

    this.m_cursorX = 0
    this.m_cursorY = 0

    this.m_userData = null

    this.m_inputData = null

    this.winSetDrawFunc(G.TheWindowManager!.getDefaultDraw())
    this.winSetInputFunc(G.TheWindowManager!.getDefaultInput())
    this.winSetSystemFunc(G.TheWindowManager!.getDefaultSystem())
    // We use to set the default tooltip func to TheWindowManager->getDefaultTooltip()
    // but I removed this so that we can set in GUI edit a text string that will be the
    // default tool tip for a control.
    this.winSetTooltipFunc(null)

    this.m_next = null
    this.m_prev = null
    this.m_parent = null
    this.m_child = null

    this.m_nextLayout = null
    this.m_prevLayout = null
    this.m_layout = null

    this.m_editData = null
  }

  destroy(): void {
    this.m_inputData = null
    this.m_editData = null

    this.unlinkFromTransitionWindows()

    this.m_instData.destroy()
  }

  linkTransitionWindow(transitionWindow: TransitionWindow): void { this.m_transitionWindows.push(transitionWindow) }

  unlinkTransitionWindow(transitionWindow: TransitionWindow): void {
    const i = this.m_transitionWindows.indexOf(transitionWindow)
    if (i === -1) return
    this.m_transitionWindows[i] = this.m_transitionWindows.at(-1)!
    this.m_transitionWindows.pop()
  }

  unlinkFromTransitionWindows(): void {
    while (this.m_transitionWindows.length > 0) {
      this.m_transitionWindows.at(-1)!.unlinkGameWindow(this)
      this.m_transitionWindows.pop()
    }
  }

  /** draw border for this window only, NO child windows or anything */
  abstract winDrawBorder(): void

  /** Puts the upper left corner in the window's region.lo field */
  normalizeWindowRegion(): void {
    if (this.m_region.lo.x > this.m_region.hi.x) {
      const temp = this.m_region.lo.x
      this.m_region.lo.x = this.m_region.hi.x
      this.m_region.hi.x = temp
    }

    if (this.m_region.lo.y > this.m_region.hi.y) {
      const temp = this.m_region.lo.y
      this.m_region.lo.y = this.m_region.hi.y
      this.m_region.hi.y = temp
    }
  }

  /** Returns the first leaf of the branch */
  findFirstLeaf(): GameWindow | null {
    let leaf: GameWindow = this

    // Find the root of this branch
    while (leaf.m_parent) leaf = leaf.m_parent

    // Find the first leaf
    while (leaf.m_child) leaf = leaf.m_child

    return leaf
  }

  /** Returns the last leaf of the branch */
  findLastLeaf(): GameWindow | null {
    let leaf: GameWindow = this

    // Find the root of this branch
    while (leaf.m_parent) leaf = leaf.m_parent

    // Find the last leaf
    while (leaf.m_child) {
      leaf = leaf.m_child

      while (leaf.m_next) leaf = leaf.m_next
    }

    return leaf
  }

  /** Returns the prev leaf of the tree */
  findPrevLeaf(): GameWindow | null {
    let leaf: GameWindow = this

    if (leaf.m_prev) {
      leaf = leaf.m_prev

      while (leaf.m_child && !(leaf.m_status & WIN_STATUS_TAB_STOP)) {
        leaf = leaf.m_child

        while (leaf.m_next) leaf = leaf.m_next
      }

      return leaf
    } else {
      while (leaf.m_parent) {
        leaf = leaf.m_parent

        if (leaf.m_parent && leaf.m_prev) {
          leaf = leaf.m_prev

          while (leaf.m_child && !(leaf.m_status & WIN_STATUS_TAB_STOP)) {
            leaf = leaf.m_child

            while (leaf.m_next) leaf = leaf.m_next
          }

          return leaf
        }
      }

      return leaf.findLastLeaf()
    }
  }

  /** Returns the next leaf of the tree */
  findNextLeaf(): GameWindow | null {
    let leaf: GameWindow | null = this

    if (leaf.m_next) {
      if (leaf.m_next.m_status & WIN_STATUS_TAB_STOP) return leaf.m_next

      for (leaf = leaf.m_next; leaf; leaf = leaf.m_child) {
        if (leaf.m_child === null || leaf.m_status & WIN_STATUS_TAB_STOP) return leaf
      }
    } else {
      while (leaf.m_parent) {
        leaf = leaf.m_parent

        if (leaf.m_parent && leaf.m_next) {
          for (leaf = leaf.m_next; ; leaf = leaf.m_child) {
            if (leaf.m_child === null || leaf.m_status & WIN_STATUS_TAB_STOP) return leaf
          }
        }
      }

      return leaf.findFirstLeaf()
    }

    return null
  }

  /** Go to next window in tab chain */
  winNextTab(): number { return WIN_ERR_OK }

  /** Go to previous window in tab chain */
  winPrevTab(): number { return WIN_ERR_OK }

  /** Bring this window to the top of the window list, if we have a parent we will go to the top of the child list for that parent */
  winBringToTop(): number {
    const parent = this.winGetParent()

    if (parent) {
      G.TheWindowManager!.unlinkChildWindow(this)
      G.TheWindowManager!.addWindowToParent(this, parent)
    } else {
      // sanity, make sure this window is in the window list
      for (let current = G.TheWindowManager!.winGetWindowList(); current !== this; current = current.m_next) {
        if (current === null) return WIN_ERR_INVALID_PARAMETER
      }

      // move to head of windowList
      G.TheWindowManager!.unlinkWindow(this)
      G.TheWindowManager!.linkWindow(this)
    }

    //
    // if the window is part of a screen layout, move it to the top
    // of the screen layout to reflect the new position of the window
    // in the real window list (it's all about draw order :) )
    //
    if (this.m_layout) {
      const saveLayout = this.m_layout

      //
      // note we must use saveScreen because removing the window from the
      // screen will clear the m_screen member (as it should for removing
      // a window from a screen)
      //
      saveLayout.removeWindow(this)
      saveLayout.addWindow(this)
    }

    return WIN_ERR_OK
  }

  /** Pop window to top of window list AND activate it */
  winActivate(): number {
    // bring window to top
    const returnCode = this.winBringToTop()
    if (returnCode !== WIN_ERR_OK) return returnCode

    // activate it and unhide
    this.m_status |= WIN_STATUS_ACTIVE
    this.winHide(false)

    return WIN_ERR_OK
  }

  winSetPosition(x: number, y: number): number {
    this.m_region.lo.x = x
    this.m_region.lo.y = y

    this.m_region.hi.x = (x + this.m_size.x) | 0
    this.m_region.hi.y = (y + this.m_size.y) | 0

    this.normalizeWindowRegion()

    return WIN_ERR_OK
  }

  winGetPosition(x: Ref<number> | null, y: Ref<number> | null): number {
    // sanity
    if (x === null || y === null) return WIN_ERR_INVALID_PARAMETER

    x.value = this.m_region.lo.x
    y.value = this.m_region.lo.y

    return WIN_ERR_OK
  }

  winSetCursorPosition(x: number, y: number): number {
    this.m_cursorX = x
    this.m_cursorY = y

    return WIN_ERR_OK
  }

  winGetCursorPosition(x: Ref<number> | null, y: Ref<number> | null): number {
    if (x) x.value = this.m_cursorX

    if (y) y.value = this.m_cursorY

    return WIN_ERR_OK
  }

  /** Get the window's postion in screen coordinates */
  winGetScreenPosition(x: Ref<number> | null, y: Ref<number> | null): number {
    let parent = this.m_parent

    x!.value = this.m_region.lo.x
    y!.value = this.m_region.lo.y

    while (parent) {
      x!.value = (x!.value + parent.m_region.lo.x) | 0
      y!.value = (y!.value + parent.m_region.lo.y) | 0
      parent = parent.m_parent
    }

    return WIN_ERR_OK
  }

  winGetRegion(region: IRegion2D | null): number {
    if (region) region.set(this.m_region)

    return WIN_ERR_OK
  }

  /** Check to see if the given point is inside the window. Will still return true if the point is actually in a child. */
  winPointInWindow(x: number, y: number): boolean {
    this.winGetScreenPosition(winX, winY)
    const width = this.m_size.x
    const height = this.m_size.y

    if (x >= winX.value && x <= winX.value + width && y >= winY.value && y <= winY.value + height) return true

    return false
  }

  winSetSize(width: number, height: number): number {
    this.m_size.x = width
    this.m_size.y = height
    this.m_region.hi.x = (this.m_region.lo.x + width) | 0
    this.m_region.hi.y = (this.m_region.lo.y + height) | 0

    G.TheWindowManager!.winSendSystemMsg(this, GadgetGameMessage.GGM_RESIZED, width, height)

    return WIN_ERR_OK
  }

  winGetSize(width: Ref<number> | null, height: Ref<number> | null): number {
    // sanity
    if (width === null || height === null) return WIN_ERR_INVALID_PARAMETER

    width.value = this.m_size.x
    height.value = this.m_size.y

    return WIN_ERR_OK
  }

  /** Enable or disable a window based on the enable parameter. A disabled window can be seen but accepts no input. */
  winEnable(enable: boolean): number {
    if (enable) this.m_status |= WIN_STATUS_ENABLED
    else this.m_status &= ~WIN_STATUS_ENABLED

    for (let child = this.m_child; child; child = child.m_next) child.winEnable(enable)

    return WIN_ERR_OK
  }

  winGetEnabled(): boolean { return (this.m_status & WIN_STATUS_ENABLED) !== 0 }

  /** Hide or show a window based on the hide parameter. A hidden window can't be seen and accepts no input. */
  winHide(hide: boolean): number {
    if (hide) {
      //
      // if we're running in small game window mode and this window becomes
      // invisible then there's a good chance that the black border around
      // the game window needs redrawing
      //
      if (!(this.m_status & WIN_STATUS_NO_FLUSH)) this.freeImages()

      this.m_status |= WIN_STATUS_HIDDEN

      // notify the window manger we are hiding
      G.TheWindowManager!.windowHiding(this)
    } else {
      this.m_status &= ~WIN_STATUS_HIDDEN
    }

    return WIN_ERR_OK
  }

  winIsHidden(): boolean { return (this.m_status & WIN_STATUS_HIDDEN) !== 0 }

  /** Sets status bits and gives those from before. */
  winSetStatus(status: number): number {
    const oldStatus = this.m_status
    this.m_status |= status

    return oldStatus
  }

  winClearStatus(status: number): number {
    const oldStatus = this.m_status
    this.m_status &= ~status

    return oldStatus
  }

  winGetStatus(): number { return this.m_status }

  winGetStyle(): number { return this.m_instData.m_style }

  winSetHiliteState(state: boolean): void {
    if (state) this.m_instData.m_state |= WIN_STATE_HILITED
    else this.m_instData.m_state &= ~WIN_STATE_HILITED
  }

  /** Set offset for drawing images */
  winSetDrawOffset(x: number, y: number): void {
    this.m_instData.m_imageOffset.x = x
    this.m_instData.m_imageOffset.y = y
  }

  winGetDrawOffset(x: Ref<number> | null, y: Ref<number> | null): void {
    // sanity
    if (x === null || y === null) return

    x.value = this.m_instData.m_imageOffset.x
    y.value = this.m_instData.m_imageOffset.y
  }

  getTooltipDelay(): number { return this.m_instData.m_tooltipDelay }
  setTooltipDelay(delay: number): void { this.m_instData.m_tooltipDelay = delay }

  winSetText(newText: string): number {
    // copy text over
    this.m_instData.setText(newText)

    return WIN_ERR_OK
  }

  /** Get text from a window ... this works for static text windows and edit boxes */
  winGetText(): string { return this.m_instData.getText() }

  winGetTextLength(): number { return this.m_instData.getTextLength() }

  winGetFont(): GameFont | null { return this.m_instData.getFont() }

  winSetFont(font: GameFont | null): void {
    // set font in window member
    this.m_instData.m_font = font

    // set font for other display strings in special gadget window controls
    const style = this.m_instData.getStyle()
    if (style & GWS_SCROLL_LISTBOX) GadgetListBoxSetFont(this, font)
    else if (style & GWS_COMBO_BOX) GadgetComboBoxSetFont(this, font)
    else if (style & GWS_ENTRY_FIELD) GadgetTextEntrySetFont(this, font)
    else if (style & GWS_STATIC_TEXT) GadgetStaticTextSetFont(this, font)
    else {
      // set the font for the display strings all windows have
      let dString: DisplayString | null = this.m_instData.getTextDisplayString()
      if (dString) dString.setFont(font)
      dString = this.m_instData.getTooltipDisplayString()
      if (dString) dString.setFont(font)
    }
  }

  winSetEnabledTextColors(color: number, borderColor: number): void {
    this.m_instData.m_enabledText.color = color
    this.m_instData.m_enabledText.borderColor = borderColor

    if (this.m_instData.getStyle() & GWS_COMBO_BOX) GadgetComboBoxSetEnabledTextColors(this, color, borderColor)
  }

  winSetDisabledTextColors(color: number, borderColor: number): void {
    this.m_instData.m_disabledText.color = color
    this.m_instData.m_disabledText.borderColor = borderColor

    if (this.m_instData.getStyle() & GWS_COMBO_BOX) GadgetComboBoxSetDisabledTextColors(this, color, borderColor)
  }

  winSetHiliteTextColors(color: number, borderColor: number): void {
    this.m_instData.m_hiliteText.color = color
    this.m_instData.m_hiliteText.borderColor = borderColor

    if (this.m_instData.getStyle() & GWS_COMBO_BOX) GadgetComboBoxSetHiliteTextColors(this, color, borderColor)
  }

  winSetIMECompositeTextColors(color: number, borderColor: number): void {
    this.m_instData.m_imeCompositeText.color = color
    this.m_instData.m_imeCompositeText.borderColor = borderColor

    if (this.m_instData.getStyle() & GWS_COMBO_BOX) GadgetComboBoxSetIMECompositeTextColors(this, color, borderColor)
  }

  winGetEnabledTextColor(): number { return this.m_instData.m_enabledText.color }
  winGetEnabledTextBorderColor(): number { return this.m_instData.m_enabledText.borderColor }
  winGetDisabledTextColor(): number { return this.m_instData.m_disabledText.color }
  winGetDisabledTextBorderColor(): number { return this.m_instData.m_disabledText.borderColor }
  winGetIMECompositeTextColor(): number { return this.m_instData.m_imeCompositeText.color }
  winGetIMECompositeBorderColor(): number { return this.m_instData.m_imeCompositeText.borderColor }
  winGetHiliteTextColor(): number { return this.m_instData.m_hiliteText.color }
  winGetHiliteTextBorderColor(): number { return this.m_instData.m_hiliteText.borderColor }

  /** Sets the window's instance data which includes parameters such as background color. */
  winSetInstanceData(data: WinInstanceData): number {
    // save our own instance of text and tooltip text display strings
    const text = this.m_instData.m_text
    const tooltipText = this.m_instData.m_tooltip

    // copy over all values from the inst data passed in
    this.m_instData.set(data)

    // put our text instance pointers back
    this.m_instData.m_text = text
    this.m_instData.m_tooltip = tooltipText

    // make sure we didn't try to copy over a video buffer.
    this.m_instData.m_videoBuffer = null

    // set our text display instance text if present
    if (data.getTextLength()) this.m_instData.setText(data.getText())
    if (data.getTooltipTextLength()) this.m_instData.setTooltipText(data.getTooltipText())

    return WIN_ERR_OK
  }

  /** The instance data itself, no copy */
  winGetInstanceData(): WinInstanceData { return this.m_instData }

  winGetUserData(): unknown { return this.m_userData }
  winSetUserData(data: unknown): void { this.m_userData = data }

  winSetTooltip(tip: string): void { this.m_instData.setTooltipText(tip) }

  winSetWindowId(id: number): number {
    this.m_instData.m_id = id

    return WIN_ERR_OK
  }
  winGetWindowId(): number { return this.m_instData.m_id }

  winSetParent(parent: GameWindow | null): number {
    if (this.m_parent === null) {
      // Top level window so unlink it
      G.TheWindowManager!.unlinkWindow(this)
    } else {
      // A child window
      G.TheWindowManager!.unlinkChildWindow(this)
    }

    if (parent === null) {
      // Want to make it a top level window so add to window list
      G.TheWindowManager!.linkWindow(this)
      this.m_parent = null
    } else {
      // Set it's new parent
      G.TheWindowManager!.addWindowToParent(this, parent)
    }

    return WIN_ERR_OK
  }
  winGetParent(): GameWindow | null { return this.m_parent }

  /** Determins if a window is a child/grand-child of a parent */
  winIsChild(child: GameWindow | null): boolean {
    while (child) {
      if (this === child.m_parent) return true

      // set up tree
      child = child.m_parent
    }

    return false
  }
  winGetChild(): GameWindow | null { return this.m_child }

  winSetOwner(owner: GameWindow | null): number {
    if (owner === null) this.m_instData.m_owner = this
    else this.m_instData.m_owner = owner

    return WIN_ERR_OK
  }
  winGetOwner(): GameWindow | null { return this.m_instData.getOwner() }

  winSetNext(next: GameWindow | null): void { this.m_next = next }
  winGetNext(): GameWindow | null { return this.m_next }
  winSetPrev(prev: GameWindow | null): void { this.m_prev = prev }
  winGetPrev(): GameWindow | null { return this.m_prev }

  winSetNextInLayout(next: GameWindow | null): void { this.m_nextLayout = next }
  winSetPrevInLayout(prev: GameWindow | null): void { this.m_prevLayout = prev }
  winSetLayout(layout: WindowLayout | null): void { this.m_layout = layout }
  winGetLayout(): WindowLayout | null { return this.m_layout }
  winGetNextInLayout(): GameWindow | null { return this.m_nextLayout }
  winGetPrevInLayout(): GameWindow | null { return this.m_prevLayout }

  winSetSystemFunc(system: GameWinSystemFunc | null): number {
    if (system) this.m_system = system
    else this.m_system = G.TheWindowManager!.getDefaultSystem()

    return WIN_ERR_OK
  }

  winSetInputFunc(input: GameWinInputFunc | null): number {
    if (input) this.m_input = input
    else this.m_input = G.TheWindowManager!.getDefaultInput()

    return WIN_ERR_OK
  }

  winSetDrawFunc(draw: GameWinDrawFunc | null): number {
    if (draw) this.m_draw = draw
    else this.m_draw = G.TheWindowManager!.getDefaultDraw()

    return WIN_ERR_OK
  }

  winSetTooltipFunc(tooltip: GameWinTooltipFunc | null): number {
    this.m_tooltip = tooltip

    return WIN_ERR_OK
  }

  /** Sets the window's input, tooltip, and redraw callback functions. */
  winSetCallbacks(input: GameWinInputFunc | null, draw: GameWinDrawFunc | null, tooltip: GameWinTooltipFunc | null): number {
    this.winSetInputFunc(input)
    this.winSetDrawFunc(draw)
    this.winSetTooltipFunc(tooltip)

    return WIN_ERR_OK
  }

  /** Draws the default background for the specified window. */
  winDrawWindow(): number {
    if (!(this.m_status & WIN_STATUS_HIDDEN) && this.m_draw) this.m_draw(this, this.m_instData)

    return WIN_ERR_OK
  }

  /** Given a window and the mouse coordinates, return the child window which contains the mouse pointer. Child windows are relative to their parents */
  winPointInChild(x: number, y: number, ignoreEnableCheck = false, playDisabledSound = false): GameWindow {
    for (let child = this.m_child; child; child = child.m_next) {
      let originX = child.m_region.lo.x
      let originY = child.m_region.lo.y
      let parent = child.winGetParent()

      while (parent) {
        originX += parent.m_region.lo.x
        originY += parent.m_region.lo.y
        parent = parent.m_parent
      }

      if (x >= originX && x <= originX + child.m_size.x && y >= originY && y <= originY + child.m_size.y) {
        const enabled = ignoreEnableCheck || (child.m_status & WIN_STATUS_ENABLED) !== 0
        const hidden = (child.m_status & WIN_STATUS_HIDDEN) !== 0
        if (!hidden) {
          if (enabled) {
            return child.winPointInChild(x, y, ignoreEnableCheck, playDisabledSound)
          } else if (playDisabledSound) {
            const disabledClick = new AudioEventRTS('GUIClickDisabled')
            if (G.TheAudio) G.TheAudio.addAudioEvent(disabledClick)
          }
        }
      }
    }

    // not in any children, must be in parent
    return this
  }

  /** Find the child in which the cursor resides; regardless of whether or not the window is actually enabled */
  winPointInAnyChild(x: number, y: number, ignoreHidden: boolean, ignoreEnableCheck = false): GameWindow {
    for (let child = this.m_child; child; child = child.m_next) {
      let originX = child.m_region.lo.x
      let originY = child.m_region.lo.y
      let parent = child.m_parent

      while (parent) {
        originX += parent.m_region.lo.x
        originY += parent.m_region.lo.y
        parent = parent.m_parent
      }

      if (x >= originX && x <= originX + child.m_size.x && y >= originY && y <= originY + child.m_size.y) {
        if (!(ignoreHidden && child.m_status & WIN_STATUS_HIDDEN)) return child.winPointInChild(x, y, ignoreEnableCheck)
      }
    }

    // not in any children, must be in parent
    return this
  }

  winSetEnabledImage(index: number, image: Image | null): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_enabledDrawData[index]!.image = image
    return WIN_ERR_OK
  }
  winSetEnabledColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_enabledDrawData[index]!.color = color
    return WIN_ERR_OK
  }
  winSetEnabledBorderColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_enabledDrawData[index]!.borderColor = color
    return WIN_ERR_OK
  }
  winGetEnabledImage(index: number): Image | null { return this.m_instData.m_enabledDrawData[index]!.image }
  winGetEnabledColor(index: number): number { return this.m_instData.m_enabledDrawData[index]!.color }
  winGetEnabledBorderColor(index: number): number { return this.m_instData.m_enabledDrawData[index]!.borderColor }

  winSetDisabledImage(index: number, image: Image | null): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_disabledDrawData[index]!.image = image
    return WIN_ERR_OK
  }
  winSetDisabledColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_disabledDrawData[index]!.color = color
    return WIN_ERR_OK
  }
  winSetDisabledBorderColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_disabledDrawData[index]!.borderColor = color
    return WIN_ERR_OK
  }
  winGetDisabledImage(index: number): Image | null { return this.m_instData.m_disabledDrawData[index]!.image }
  winGetDisabledColor(index: number): number { return this.m_instData.m_disabledDrawData[index]!.color }
  winGetDisabledBorderColor(index: number): number { return this.m_instData.m_disabledDrawData[index]!.borderColor }

  winSetHiliteImage(index: number, image: Image | null): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_hiliteDrawData[index]!.image = image
    return WIN_ERR_OK
  }
  winSetHiliteColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_hiliteDrawData[index]!.color = color
    return WIN_ERR_OK
  }
  winSetHiliteBorderColor(index: number, color: number): number {
    // sanity
    if (index < 0 || index >= MAX_DRAW_DATA) return WIN_ERR_INVALID_PARAMETER

    this.m_instData.m_hiliteDrawData[index]!.borderColor = color
    return WIN_ERR_OK
  }
  winGetHiliteImage(index: number): Image | null { return this.m_instData.m_hiliteDrawData[index]!.image }
  winGetHiliteColor(index: number): number { return this.m_instData.m_hiliteDrawData[index]!.color }
  winGetHiliteBorderColor(index: number): number { return this.m_instData.m_hiliteDrawData[index]!.borderColor }

  winGetInputFunc(): GameWinInputFunc | null { return this.m_input }
  winGetSystemFunc(): GameWinSystemFunc | null { return this.m_system }
  winGetTooltipFunc(): GameWinTooltipFunc | null { return this.m_tooltip }
  winGetDrawFunc(): GameWinDrawFunc | null { return this.m_draw }

  // editor access only
  winSetEditData(editData: GameWindowEditData | null): void { this.m_editData = editData }
  winGetEditData(): GameWindowEditData | null { return this.m_editData }

  /** 'images' should be taken care of when we hide ourselves or are destroyed */
  freeImages(): void {}
}

export class ModalWindow {
  /** Pointer to Modal Window */
  window: GameWindow | null = null
  /** Next Window Pointer */
  next: ModalWindow | null = null

  destroy(): void {}
}

/** The default input callback. Currently does nothing. */
export function GameWinDefaultInput(_window: GameWindow, _msg: number, _mData1: WindowMsgData, _mData2: WindowMsgData): WindowMsgHandledType { return WindowMsgHandledType.MSG_IGNORED }

/** Input that blocks all (mouse) input like a wall, instead of passing like it wasn't there */
export function GameWinBlockInput(_window: GameWindow, msg: number, _mData1: WindowMsgData, _mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR || msg === GameWindowMessage.GWM_MOUSE_POS) return WindowMsgHandledType.MSG_IGNORED

  // Fix for drag selecting in the control bar
  if (msg === GameWindowMessage.GWM_LEFT_UP) {
    // stop drag selecting

    G.TheSelectionTranslator!.setLeftMouseButton(false)
    G.TheSelectionTranslator!.setDragSelecting(false)

    G.TheTacticalView!.setMouseLock(false)
    G.TheInGameUI!.setSelecting(false)
    G.TheInGameUI!.endAreaSelectHint(null)
  }

  return WindowMsgHandledType.MSG_HANDLED
}

/** The default system callback. Currently does nothing. */
export function GameWinDefaultSystem(_window: GameWindow, _msg: number, _mData1: WindowMsgData, _mData2: WindowMsgData): WindowMsgHandledType { return WindowMsgHandledType.MSG_IGNORED }

/** Default tooltip callback */
export function GameWinDefaultTooltip(_window: GameWindow, _instData: WinInstanceData, _mouse: number): void {}

/** Default draw, does nothing */
export function GameWinDefaultDraw(_window: GameWindow, _instData: WinInstanceData): void {}
