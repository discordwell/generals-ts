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

// Translated to TypeScript and changed: GameWindowManager.cpp, GameWindowManager.h and GameWindowGlobal.cpp. What draws a gadget is the device's.

import {
  G, GADGET_SIZE, GWS_CHECK_BOX, GWS_COMBO_BOX, GWS_ENTRY_FIELD, GWS_HORZ_SLIDER, GWS_MOUSE_TRACK, GWS_PROGRESS_BAR, GWS_PUSH_BUTTON, GWS_RADIO_BUTTON, GWS_SCROLL_LISTBOX,
  GWS_STATIC_TEXT, GWS_TAB_CONTROL, GWS_TAB_STOP, GWS_VERT_SLIDER, GadgetButtonSetDisabledBorderColor, GadgetButtonSetDisabledColor, GadgetButtonSetDisabledImage,
  GadgetButtonSetDisabledSelectedBorderColor, GadgetButtonSetDisabledSelectedColor, GadgetButtonSetDisabledSelectedImage, GadgetButtonSetEnabledBorderColor,
  GadgetButtonSetEnabledColor, GadgetButtonSetEnabledImage, GadgetButtonSetEnabledSelectedBorderColor, GadgetButtonSetEnabledSelectedColor, GadgetButtonSetEnabledSelectedImage,
  GadgetButtonSetHiliteBorderColor, GadgetButtonSetHiliteColor, GadgetButtonSetHiliteImage, GadgetButtonSetHiliteSelectedBorderColor, GadgetButtonSetHiliteSelectedColor,
  GadgetButtonSetHiliteSelectedImage, GadgetButtonSetText, GadgetCheckBoxInput, GadgetCheckBoxSetDisabledBorderColor, GadgetCheckBoxSetDisabledCheckedBoxBorderColor,
  GadgetCheckBoxSetDisabledCheckedBoxColor, GadgetCheckBoxSetDisabledCheckedBoxImage, GadgetCheckBoxSetDisabledColor, GadgetCheckBoxSetDisabledImage,
  GadgetCheckBoxSetDisabledUncheckedBoxBorderColor, GadgetCheckBoxSetDisabledUncheckedBoxColor, GadgetCheckBoxSetDisabledUncheckedBoxImage, GadgetCheckBoxSetEnabledBorderColor,
  GadgetCheckBoxSetEnabledCheckedBoxBorderColor, GadgetCheckBoxSetEnabledCheckedBoxColor, GadgetCheckBoxSetEnabledCheckedBoxImage, GadgetCheckBoxSetEnabledColor,
  GadgetCheckBoxSetEnabledImage, GadgetCheckBoxSetEnabledUncheckedBoxBorderColor, GadgetCheckBoxSetEnabledUncheckedBoxColor, GadgetCheckBoxSetEnabledUncheckedBoxImage,
  GadgetCheckBoxSetHiliteBorderColor, GadgetCheckBoxSetHiliteCheckedBoxBorderColor, GadgetCheckBoxSetHiliteCheckedBoxColor, GadgetCheckBoxSetHiliteCheckedBoxImage,
  GadgetCheckBoxSetHiliteColor, GadgetCheckBoxSetHiliteImage, GadgetCheckBoxSetHiliteUncheckedBoxBorderColor, GadgetCheckBoxSetHiliteUncheckedBoxColor,
  GadgetCheckBoxSetHiliteUncheckedBoxImage, GadgetCheckBoxSetText, GadgetCheckBoxSystem, GadgetComboBoxGetDropDownButton, GadgetComboBoxGetEditBox, GadgetComboBoxGetListBox,
  GadgetComboBoxInput, GadgetComboBoxSetColors, GadgetComboBoxSetDisabledImage, GadgetComboBoxSetDisabledSelectedItemImageCenter, GadgetComboBoxSetDisabledSelectedItemImageLeft,
  GadgetComboBoxSetDisabledSelectedItemImageRight, GadgetComboBoxSetDisabledSelectedItemImageSmallCenter, GadgetComboBoxSetEnabledImage,
  GadgetComboBoxSetEnabledSelectedItemImageCenter, GadgetComboBoxSetEnabledSelectedItemImageLeft, GadgetComboBoxSetEnabledSelectedItemImageRight,
  GadgetComboBoxSetEnabledSelectedItemImageSmallCenter, GadgetComboBoxSetHiliteImage, GadgetComboBoxSetHiliteSelectedItemImageCenter, GadgetComboBoxSetHiliteSelectedItemImageLeft,
  GadgetComboBoxSetHiliteSelectedItemImageRight, GadgetComboBoxSetHiliteSelectedItemImageSmallCenter, GadgetComboBoxSetIsEditable, GadgetComboBoxSetMaxChars,
  GadgetComboBoxSetMaxDisplay, GadgetComboBoxSystem, GadgetGameMessage, GadgetHorizontalSliderInput, GadgetHorizontalSliderSystem, GadgetListBoxGetDownButton,
  GadgetListBoxGetSlider, GadgetListBoxGetUpButton, GadgetListBoxInput, GadgetListBoxMultiInput, GadgetListBoxSetAudioFeedback, GadgetListBoxSetColors,
  GadgetListBoxSetDisabledImage, GadgetListBoxSetDisabledSelectedItemImageCenter, GadgetListBoxSetDisabledSelectedItemImageLeft, GadgetListBoxSetDisabledSelectedItemImageRight,
  GadgetListBoxSetDisabledSelectedItemImageSmallCenter, GadgetListBoxSetEnabledImage, GadgetListBoxSetEnabledSelectedItemImageCenter, GadgetListBoxSetEnabledSelectedItemImageLeft,
  GadgetListBoxSetEnabledSelectedItemImageRight, GadgetListBoxSetEnabledSelectedItemImageSmallCenter, GadgetListBoxSetHiliteImage, GadgetListBoxSetHiliteSelectedItemImageCenter,
  GadgetListBoxSetHiliteSelectedItemImageLeft, GadgetListBoxSetHiliteSelectedItemImageRight, GadgetListBoxSetHiliteSelectedItemImageSmallCenter, GadgetListBoxSetListLength,
  GadgetListBoxSystem, GadgetListboxCreateScrollbar, GadgetProgressBarSetDisabledBarBorderColor, GadgetProgressBarSetDisabledBarColor, GadgetProgressBarSetDisabledBarImageCenter,
  GadgetProgressBarSetDisabledBarImageLeft, GadgetProgressBarSetDisabledBarImageRight, GadgetProgressBarSetDisabledBarImageSmallCenter, GadgetProgressBarSetDisabledBorderColor,
  GadgetProgressBarSetDisabledColor, GadgetProgressBarSetDisabledImageCenter, GadgetProgressBarSetDisabledImageLeft, GadgetProgressBarSetDisabledImageRight,
  GadgetProgressBarSetDisabledImageSmallCenter, GadgetProgressBarSetEnabledBarBorderColor, GadgetProgressBarSetEnabledBarColor, GadgetProgressBarSetEnabledBarImageCenter,
  GadgetProgressBarSetEnabledBarImageLeft, GadgetProgressBarSetEnabledBarImageRight, GadgetProgressBarSetEnabledBarImageSmallCenter, GadgetProgressBarSetEnabledBorderColor,
  GadgetProgressBarSetEnabledColor, GadgetProgressBarSetEnabledImageCenter, GadgetProgressBarSetEnabledImageLeft, GadgetProgressBarSetEnabledImageRight,
  GadgetProgressBarSetEnabledImageSmallCenter, GadgetProgressBarSetHiliteBarBorderColor, GadgetProgressBarSetHiliteBarColor, GadgetProgressBarSetHiliteBarImageCenter,
  GadgetProgressBarSetHiliteBarImageLeft, GadgetProgressBarSetHiliteBarImageRight, GadgetProgressBarSetHiliteBarImageSmallCenter, GadgetProgressBarSetHiliteBorderColor,
  GadgetProgressBarSetHiliteColor, GadgetProgressBarSetHiliteImageCenter, GadgetProgressBarSetHiliteImageLeft, GadgetProgressBarSetHiliteImageRight,
  GadgetProgressBarSetHiliteImageSmallCenter, GadgetProgressBarSystem, GadgetPushButtonInput, GadgetPushButtonSystem, GadgetRadioButtonInput, GadgetRadioButtonSystem,
  GadgetRadioSetDisabledBorderColor, GadgetRadioSetDisabledCheckedBoxBorderColor, GadgetRadioSetDisabledCheckedBoxColor, GadgetRadioSetDisabledCheckedBoxImage,
  GadgetRadioSetDisabledColor, GadgetRadioSetDisabledImage, GadgetRadioSetDisabledUncheckedBoxBorderColor, GadgetRadioSetDisabledUncheckedBoxColor,
  GadgetRadioSetDisabledUncheckedBoxImage, GadgetRadioSetEnabledBorderColor, GadgetRadioSetEnabledCheckedBoxBorderColor, GadgetRadioSetEnabledCheckedBoxColor,
  GadgetRadioSetEnabledCheckedBoxImage, GadgetRadioSetEnabledColor, GadgetRadioSetEnabledImage, GadgetRadioSetEnabledUncheckedBoxBorderColor,
  GadgetRadioSetEnabledUncheckedBoxColor, GadgetRadioSetEnabledUncheckedBoxImage, GadgetRadioSetHiliteBorderColor, GadgetRadioSetHiliteCheckedBoxBorderColor,
  GadgetRadioSetHiliteCheckedBoxColor, GadgetRadioSetHiliteCheckedBoxImage, GadgetRadioSetHiliteColor, GadgetRadioSetHiliteImage, GadgetRadioSetHiliteUncheckedBoxBorderColor,
  GadgetRadioSetHiliteUncheckedBoxColor, GadgetRadioSetHiliteUncheckedBoxImage, GadgetRadioSetText, GadgetSliderGetDisabledBorderColor, GadgetSliderGetDisabledColor,
  GadgetSliderGetEnabledBorderColor, GadgetSliderGetEnabledColor, GadgetSliderGetHiliteBorderColor, GadgetSliderGetHiliteColor, GadgetSliderSetDisabledBorderColor,
  GadgetSliderSetDisabledColor, GadgetSliderSetDisabledImageBottom, GadgetSliderSetDisabledImageCenter, GadgetSliderSetDisabledImageLeft, GadgetSliderSetDisabledImageRight,
  GadgetSliderSetDisabledImageSmallCenter, GadgetSliderSetDisabledImageTop, GadgetSliderSetDisabledSelectedThumbBorderColor, GadgetSliderSetDisabledSelectedThumbColor,
  GadgetSliderSetDisabledSelectedThumbImage, GadgetSliderSetDisabledThumbBorderColor, GadgetSliderSetDisabledThumbColor, GadgetSliderSetDisabledThumbImage,
  GadgetSliderSetEnabledBorderColor, GadgetSliderSetEnabledColor, GadgetSliderSetEnabledImageBottom, GadgetSliderSetEnabledImageCenter, GadgetSliderSetEnabledImageLeft,
  GadgetSliderSetEnabledImageRight, GadgetSliderSetEnabledImageSmallCenter, GadgetSliderSetEnabledImageTop, GadgetSliderSetEnabledSelectedThumbBorderColor,
  GadgetSliderSetEnabledSelectedThumbColor, GadgetSliderSetEnabledSelectedThumbImage, GadgetSliderSetEnabledThumbBorderColor, GadgetSliderSetEnabledThumbColor,
  GadgetSliderSetEnabledThumbImage, GadgetSliderSetHiliteBorderColor, GadgetSliderSetHiliteColor, GadgetSliderSetHiliteImageBottom, GadgetSliderSetHiliteImageCenter,
  GadgetSliderSetHiliteImageLeft, GadgetSliderSetHiliteImageRight, GadgetSliderSetHiliteImageSmallCenter, GadgetSliderSetHiliteImageTop,
  GadgetSliderSetHiliteSelectedThumbBorderColor, GadgetSliderSetHiliteSelectedThumbColor, GadgetSliderSetHiliteSelectedThumbImage, GadgetSliderSetHiliteThumbBorderColor,
  GadgetSliderSetHiliteThumbColor, GadgetSliderSetHiliteThumbImage, GadgetStaticTextInput, GadgetStaticTextSetDisabledBorderColor, GadgetStaticTextSetDisabledColor,
  GadgetStaticTextSetDisabledImage, GadgetStaticTextSetEnabledBorderColor, GadgetStaticTextSetEnabledColor, GadgetStaticTextSetEnabledImage, GadgetStaticTextSetHiliteBorderColor,
  GadgetStaticTextSetHiliteColor, GadgetStaticTextSetHiliteImage, GadgetStaticTextSetText, GadgetStaticTextSystem, GadgetTabControlComputeTabRegion, GadgetTabControlCreateSubPanes,
  GadgetTabControlInput, GadgetTabControlShowSubPane, GadgetTabControlSystem, GadgetTextEntryInput, GadgetTextEntrySetDisabledBorderColor, GadgetTextEntrySetDisabledColor,
  GadgetTextEntrySetDisabledImageCenter, GadgetTextEntrySetDisabledImageLeft, GadgetTextEntrySetDisabledImageRight, GadgetTextEntrySetDisabledImageSmallCenter,
  GadgetTextEntrySetEnabledBorderColor, GadgetTextEntrySetEnabledColor, GadgetTextEntrySetEnabledImageCenter, GadgetTextEntrySetEnabledImageLeft,
  GadgetTextEntrySetEnabledImageRight, GadgetTextEntrySetEnabledImageSmallCenter, GadgetTextEntrySetHiliteBorderColor, GadgetTextEntrySetHiliteColor,
  GadgetTextEntrySetHiliteImageCenter, GadgetTextEntrySetHiliteImageLeft, GadgetTextEntrySetHiliteImageRight, GadgetTextEntrySetHiliteImageSmallCenter, GadgetTextEntrySetText,
  GadgetTextEntrySystem, GadgetVerticalSliderInput, GadgetVerticalSliderSystem, type GameFont, GameIsAlNum, GameIsAscii, GameIsDigit, GameMakeColor, type GameWinDrawFunc,
  GameWinDefaultDraw, GameWinDefaultInput, GameWinDefaultSystem, GameWinDefaultTooltip, type GameWinInputFunc, type GameWinMsgBoxFunc, type GameWinSystemFunc,
  type GameWinTooltipFunc, type GameWindow, type GameWindowManager_Script, GameWindowMessage, GameWindowTransitionsHandler, HORIZONTAL_SLIDER_THUMB_HEIGHT,
  HORIZONTAL_SLIDER_THUMB_POSITION, HORIZONTAL_SLIDER_THUMB_WIDTH, ENTRY_TEXT_LEN, type ICoord2D, IRegion2D, type Image, KeyDefType, LanguageFile, LanguageID, MOUSE_EVENT_NONE,
  MSG_BOX_CANCEL, MSG_BOX_NO, MSG_BOX_OK, MSG_BOX_YES, ModalWindow, type Ref, SHORTTOLONG, SubsystemInterface, WIN_COLOR_UNDEFINED, WIN_ERR_GENERAL_FAILURE,
  WIN_ERR_INVALID_PARAMETER, WIN_ERR_INVALID_WINDOW, WIN_ERR_MOUSE_CAPTURED, WIN_ERR_OK, WIN_STATUS_ABOVE, WIN_STATUS_ACTIVE, WIN_STATUS_BELOW, WIN_STATUS_BORDER,
  WIN_STATUS_DESTROYED, WIN_STATUS_DRAGABLE, WIN_STATUS_ENABLED, WIN_STATUS_HIDDEN, WIN_STATUS_IMAGE, WIN_STATUS_NO_FOCUS, WIN_STATUS_NO_INPUT, WIN_STATUS_ONE_LINE,
  WIN_STATUS_SEE_THRU, WIN_STATUS_TAB_STOP, WIN_STATUS_WRAP_CENTERED, WinInputReturnCode, WinInstanceData, WindowMessageBoxData, type WindowMsgData, WindowMsgHandledType,
  _ComboBoxData, _EntryData, _ListboxData, _RadioButtonData, _SliderData, _TabControlData, _TextData, ref, toInt, translate_AsciiString,
} from './all.ts'

const { fround } = Math
const toShort = (x: number): number => (x << 16) >> 16

/** Contains information about a script file at a global level such as what file version was loaded, global layout callbacks, etc */
export class WindowLayoutInfo {
  /** file version that was loaded */
  version = 0
  init: ((...args: any[]) => any) | null = null
  update: ((...args: any[]) => any) | null = null
  shutdown: ((...args: any[]) => any) | null = null
  initNameString = ''
  updateNameString = ''
  shutdownNameString = ''
  /** list of top-level windows in the layout */
  windows: (GameWindow | null)[] = []
}

export const GameWindowManagerFile = {
  /** current version of our window layouts */
  WindowLayoutCurrentVersion: 2,
  //
  // with this statis set to true, the window system will propogate mouse position
  // messages to windows. You may want to disable this if you feel the mouse position
  // messages are "spamming" your window and making a particular debuggin situation
  // difficult. Make sure you do enable this before you check in again tho because
  // it is necessary for any code that needs to look at objects or anything under
  // the radar cursor
  //
  sendMousePosMessages: true as boolean,
}

/** Generic function to simply propagate only button press messages to parent and let it deal with it */
export function PassSelectedButtonsToParentSystem(window: GameWindow | null, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  // sanity
  if (window === null) return WindowMsgHandledType.MSG_IGNORED

  if (msg === GadgetGameMessage.GBM_SELECTED || msg === GadgetGameMessage.GBM_SELECTED_RIGHT || msg === GadgetGameMessage.GBM_MOUSE_ENTERING || msg === GadgetGameMessage.GBM_MOUSE_LEAVING || msg === GadgetGameMessage.GEM_EDIT_DONE) {
    const parent = window.winGetParent()

    if (parent) return G.TheWindowManager!.winSendSystemMsg(parent, msg, mData1, mData2)
  }

  return WindowMsgHandledType.MSG_IGNORED
}

/** Passes all messages to the parent. */
export function PassMessagesToParentSystem(window: GameWindow | null, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  // sanity
  if (window === null) return WindowMsgHandledType.MSG_IGNORED

  const parent = window.winGetParent()

  if (parent) return G.TheWindowManager!.winSendSystemMsg(parent, msg, mData1, mData2)

  return WindowMsgHandledType.MSG_IGNORED
}

/** The static colors of assignDefaultGadgetLook that it uses. They are made at its first call. */
function makeDefaultColors() {
  const red = G.TheWindowManager!.winMakeColor(255, 0, 0, 255)
  const darkRed = G.TheWindowManager!.winMakeColor(128, 0, 0, 255)
  const lightRed = G.TheWindowManager!.winMakeColor(255, 128, 128, 255)
  const green = G.TheWindowManager!.winMakeColor(0, 255, 0, 255)
  const darkGreen = G.TheWindowManager!.winMakeColor(0, 128, 0, 255)
  const lightGreen = G.TheWindowManager!.winMakeColor(128, 255, 128, 255)
  const blue = G.TheWindowManager!.winMakeColor(0, 0, 255, 255)
  const lightBlue = G.TheWindowManager!.winMakeColor(128, 128, 255, 255)
  const yellow = G.TheWindowManager!.winMakeColor(255, 255, 0, 255)
  const gray = G.TheWindowManager!.winMakeColor(128, 128, 128, 255)
  const darkGray = G.TheWindowManager!.winMakeColor(64, 64, 64, 255)
  const lightGray = G.TheWindowManager!.winMakeColor(192, 192, 192, 255)
  const black = G.TheWindowManager!.winMakeColor(0, 0, 0, 255)
  const white = G.TheWindowManager!.winMakeColor(254, 254, 254, 255)
  return {
    red, darkRed, lightRed, green, darkGreen, lightGreen, blue, lightBlue, yellow, gray, darkGray, lightGray, black, white,
    enabledText: white,
    enabledTextBorder: darkGray,
    disabledText: darkGray,
    disabledTextBorder: black,
    hiliteText: lightBlue,
    hiliteTextBorder: blue,
    imeCompositeText: green,
    imeCompositeTextBorder: blue,
  }
}
let defaultColors: ReturnType<typeof makeDefaultColors> | null = null

// for winProcessMouseEvent while it moves a window
const newRegion = new IRegion2D()

/** winCreateFromScript, winCreateLayout and freeStaticStrings stand in GameWindowManagerScript.cpp. */
export interface GameWindowManager extends GameWindowManager_Script {}
/** There exists a singleton GameWindowManager that defines how we can interact with the game windowing system */
export abstract class GameWindowManager extends SubsystemInterface {
  /** list of all top level windows */
  m_windowList: GameWindow | null = null
  /** last in windowList */
  m_windowTail: GameWindow | null = null

  /** list of windows to destroy */
  m_destroyList: GameWindow | null = null

  /** window that mouse is over */
  m_currMouseRgn: GameWindow | null = null
  /** window that captured mouse */
  m_mouseCaptor: GameWindow | null = null
  /** window that has input focus */
  m_keyboardFocus: GameWindow | null = null
  /** top of windows in the modal stack */
  m_modalHead: ModalWindow | null = null
  /** window that grabbed the last down event */
  m_grabWindow: GameWindow | null = null
  /** Set if we just opened a Lone Window */
  m_loneWindow: GameWindow | null = null
  /** we have to register a tab list to make a tab list. */
  m_tabList: GameWindow[] = []
  m_cursorBitmap: Image | null = null
  m_captureFlags = 0

  override destroy(): void {
    // destroy all windows
    GameWindowManager.prototype.winDestroyAll.call(this)
    GameWindowManager.prototype.freeStaticStrings.call(this)
    if (G.TheTransitionHandler) G.TheTransitionHandler.destroy()
    G.TheTransitionHandler = null

    super.destroy()
  }

  override init(): void {
    if (!G.TheTransitionHandler) G.TheTransitionHandler = new GameWindowTransitionsHandler()
    G.TheTransitionHandler.load()
    G.TheTransitionHandler.init()
  }

  override reset(): void {
    // destroy all windows left
    this.winDestroyAll()
    if (G.TheTransitionHandler) G.TheTransitionHandler.reset()
  }

  /** Update cycle for game widnow manager */
  override update(): void {
    // Process windows waiting to be destroyed
    this.processDestroyList()
    if (G.TheTransitionHandler) G.TheTransitionHandler.update()
  }

  /** Of the reference: true for the one that a run without a screen has. */
  isDummy(): boolean { return false }

  /** new game window */
  abstract allocateNewWindow(): GameWindow | null

  abstract getPushButtonImageDrawFunc(): GameWinDrawFunc | null
  abstract getPushButtonDrawFunc(): GameWinDrawFunc | null
  abstract getCheckBoxImageDrawFunc(): GameWinDrawFunc | null
  abstract getCheckBoxDrawFunc(): GameWinDrawFunc | null
  abstract getRadioButtonImageDrawFunc(): GameWinDrawFunc | null
  abstract getRadioButtonDrawFunc(): GameWinDrawFunc | null
  abstract getTabControlImageDrawFunc(): GameWinDrawFunc | null
  abstract getTabControlDrawFunc(): GameWinDrawFunc | null
  abstract getListBoxImageDrawFunc(): GameWinDrawFunc | null
  abstract getListBoxDrawFunc(): GameWinDrawFunc | null
  abstract getComboBoxImageDrawFunc(): GameWinDrawFunc | null
  abstract getComboBoxDrawFunc(): GameWinDrawFunc | null
  abstract getHorizontalSliderImageDrawFunc(): GameWinDrawFunc | null
  abstract getHorizontalSliderDrawFunc(): GameWinDrawFunc | null
  abstract getVerticalSliderImageDrawFunc(): GameWinDrawFunc | null
  abstract getVerticalSliderDrawFunc(): GameWinDrawFunc | null
  abstract getProgressBarImageDrawFunc(): GameWinDrawFunc | null
  abstract getProgressBarDrawFunc(): GameWinDrawFunc | null
  abstract getStaticTextImageDrawFunc(): GameWinDrawFunc | null
  abstract getStaticTextDrawFunc(): GameWinDrawFunc | null
  abstract getTextEntryImageDrawFunc(): GameWinDrawFunc | null
  abstract getTextEntryDrawFunc(): GameWinDrawFunc | null
  getDefaultDraw(): GameWinDrawFunc { return GameWinDefaultDraw }
  getDefaultSystem(): GameWinSystemFunc { return GameWinDefaultSystem }
  getDefaultInput(): GameWinInputFunc { return GameWinDefaultInput }
  getDefaultTooltip(): GameWinTooltipFunc { return GameWinDefaultTooltip }

  /** Process windows waiting to be destroyed */
  processDestroyList(): void {
    //
    // we need to pass the ownership of the destroy list so
    // if, while destroying a window, we need to add other windows
    // to the destroy list it won't cause problems.
    //
    let doDestroy = this.m_destroyList
    let next: GameWindow | null

    // set the list to empty
    this.m_destroyList = null

    // do the destroys
    for (; doDestroy; doDestroy = next) {
      next = doDestroy.m_next

      // Check to see if this window is "special"
      if (this.m_mouseCaptor === doDestroy) this.winRelease(doDestroy)

      if (this.m_keyboardFocus === doDestroy) this.winSetFocus(null)

      if (this.m_modalHead !== null && doDestroy === this.m_modalHead.window) this.winUnsetModal(this.m_modalHead.window)

      if (this.m_currMouseRgn === doDestroy) this.m_currMouseRgn = null

      if (this.m_grabWindow === doDestroy) this.m_grabWindow = null

      // send the destroy message to the window we're about to kill
      this.winSendSystemMsg(doDestroy, GameWindowMessage.GWM_DESTROY, 0, 0)

      // free the memory
      doDestroy.destroy()
    }
  }

  /** Puts a window at the head of the window list */
  linkWindow(window: GameWindow): void {
    let lastModalWindow: GameWindow | null = null
    for (let tmp = this.m_windowList; tmp; tmp = tmp.m_next) {
      for (let modal = this.m_modalHead; modal; modal = modal.next) {
        if (modal.window === tmp && modal.window !== window) lastModalWindow = tmp
      }
    }

    if (!lastModalWindow) {
      // Add to head of the top level window list
      window.m_prev = null
      window.m_next = this.m_windowList

      if (this.m_windowList) this.m_windowList.m_prev = window
      else {
        // first on list is also the tail
        this.m_windowTail = window
      }

      this.m_windowList = window
    } else {
      // lastModalWindow points to a modal window - add behind it. A window that comes behind the last one does not become the tail: so it is in the C++.
      window.m_prev = lastModalWindow
      window.m_next = lastModalWindow.m_next
      lastModalWindow.m_next = window
      if (window.m_next) window.m_next.m_prev = window
    }
  }

  /** Insert the window ahead of the the 'aheadOf' window. 'aheadOf' can be a window in the master list or a child of any window in that master list */
  insertWindowAheadOf(window: GameWindow | null, aheadOf: GameWindow | null): void {
    // sanity
    if (window === null) return

    // we'll say that an aheadOf window means at the head of the list
    if (aheadOf === null) {
      this.linkWindow(window)
      return
    }

    // get parent of aheadOf
    const aheadOfParent = aheadOf.winGetParent()

    //
    // if ahead of has no parent insert it in the master list just before
    // ahead of
    //
    if (aheadOfParent === null) {
      window.m_prev = aheadOf.m_prev

      if (aheadOf.m_prev) aheadOf.m_prev.m_next = window
      else this.m_windowList = window

      aheadOf.m_prev = window
      window.m_next = aheadOf
    } else {
      window.m_prev = aheadOf.m_prev

      if (aheadOf.m_prev) aheadOf.m_prev.m_next = window
      else aheadOfParent.m_child = window

      aheadOf.m_prev = window
      window.m_next = aheadOf

      window.m_parent = aheadOfParent
    }
  }

  /** Takes a window off the window list */
  unlinkWindow(window: GameWindow): void {
    if (window.m_next) window.m_next.m_prev = window.m_prev
    else {
      // no next means this is the tail
      this.m_windowTail = window.m_prev
    }

    if (window.m_prev) window.m_prev.m_next = window.m_next
    else this.m_windowList = window.m_next
  }

  /** Takes a child window off its parent's window list */
  unlinkChildWindow(window: GameWindow): void {
    if (window.m_prev) {
      window.m_prev.m_next = window.m_next

      if (window.m_next) window.m_next.m_prev = window.m_prev
    } else {
      if (window.m_next) {
        window.m_parent!.m_child = window.m_next

        window.m_next.m_prev = window.m_prev

        window.m_next = null
      } else {
        window.m_parent!.m_child = null
      }
    }

    // remove the parent reference from this window
    window.m_parent = null
  }

  /** Check window and parents to see if this window is enabled */
  isEnabled(win: GameWindow | null): boolean {
    // sanity
    if (win === null) return false

    if (!(win.m_status & WIN_STATUS_ENABLED)) return false

    while (win.m_parent) {
      win = win.m_parent
      if (!(win.m_status & WIN_STATUS_ENABLED)) return false
    }

    return true
  }

  /** Check window and parents to see if this window is hidden */
  isHidden(win: GameWindow | null): boolean {
    // we'll allow for the idea that if a window doesn't exist it is hidden
    if (win === null) return true

    if (win.m_status & WIN_STATUS_HIDDEN) return true

    while (win.m_parent) {
      win = win.m_parent
      if (win.m_status & WIN_STATUS_HIDDEN) return true
    }

    return false
  }

  /** Adds a child window to its parent. */
  addWindowToParent(window: GameWindow, parent: GameWindow | null): void {
    if (parent) {
      // add to parent's list of children
      window.m_prev = null
      window.m_next = parent.m_child

      if (parent.m_child) parent.m_child.m_prev = window

      parent.m_child = window

      window.m_parent = parent
    }
  }

  /** Add a child window to the parent, put place it at the end of the parent window child list */
  addWindowToParentAtEnd(window: GameWindow, parent: GameWindow | null): void {
    if (parent) {
      window.m_prev = null
      window.m_next = null
      if (parent.m_child) {
        // wind down to last child in list
        let last = parent.m_child
        while (last.m_next !== null) last = last.m_next

        // tie to list
        last.m_next = window
        window.m_prev = last
      } else parent.m_child = window

      // assign the parent to the window
      window.m_parent = parent
    }
  }

  /** this gets called from winHide() when a window hides itself */
  windowHiding(window: GameWindow): void {
    // if this window has keyboard focus remove it
    if (this.m_keyboardFocus === window) this.m_keyboardFocus = null

    // take it off the modal stack, wherever it is: see winUnsetModal
    this.winUnsetModal(window)

    // if this is the captor, it shall no longer be. winCapture refuses while somebody holds the mouse, so it stays: so it is in the C++.
    if (this.m_mouseCaptor === window) this.winCapture(null)

    //
    // since hiding a parent will also hide the children, when a parent
    // hides we must call this same method for all the children so they
    // each have a chance to go through this logic
    //
    for (let child = window.winGetChild(); child; child = child.winGetNext()) this.windowHiding(child)
  }

  /** Hide all windows in a certain range of id's (inclusive) */
  hideWindowsInRange(baseWindow: GameWindow | null, first: number, last: number, hideFlag: boolean): void {
    for (let i = first; i <= last; i++) {
      const window = this.winGetWindowFromId(baseWindow, i)
      if (window) window.winHide(hideFlag)
    }
  }

  /** Enable all windows in a certain range of id's (inclusive) */
  enableWindowsInRange(baseWindow: GameWindow | null, first: number, last: number, enableFlag: boolean): void {
    for (let i = first; i <= last; i++) {
      const window = this.winGetWindowFromId(baseWindow, i)
      if (window) window.winEnable(enableFlag)
    }
  }

  /** Captures the mouse capture. */
  winCapture(window: GameWindow | null): number {
    if (this.m_mouseCaptor !== null) return WIN_ERR_MOUSE_CAPTURED

    this.m_mouseCaptor = window

    return WIN_ERR_OK
  }

  /** Releases the mouse capture. */
  winRelease(window: GameWindow | null): number {
    if (window === this.m_mouseCaptor) this.m_mouseCaptor = null

    return WIN_ERR_OK
  }

  /** Returns the current mouse captor. */
  winGetCapture(): GameWindow | null { return this.m_mouseCaptor }

  /** get the window pointer from id, starting at 'window' and searching down the heirarchy. If 'window' is NULL then all windows will be searched */
  winGetWindowFromId(window: GameWindow | null, id: number): GameWindow | null {
    if (window === null) window = this.m_windowList

    for (; window; window = window.m_next) {
      if (window.winGetWindowId() === id) return window
      else if (window.m_child) {
        const child = this.winGetWindowFromId(window.m_child, id)

        if (child) return child
      }
    }

    return null
  }

  /** Gets the Window List Pointer */
  winGetWindowList(): GameWindow | null { return this.m_windowList }

  /** Send a system message to the specified window */
  winSendSystemMsg(window: GameWindow | null, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
    if (window === null) return WindowMsgHandledType.MSG_IGNORED

    if (msg !== GameWindowMessage.GWM_DESTROY && window.m_status & WIN_STATUS_DESTROYED) return WindowMsgHandledType.MSG_IGNORED

    return window.m_system!(window, msg, mData1, mData2)
  }

  /** Send an input message to the specified window */
  winSendInputMsg(window: GameWindow | null, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
    if (window === null) return WindowMsgHandledType.MSG_IGNORED

    if (msg !== GameWindowMessage.GWM_DESTROY && window.m_status & WIN_STATUS_DESTROYED) return WindowMsgHandledType.MSG_IGNORED

    return window.m_input!(window, msg, mData1, mData2)
  }

  /** Get the current input focus */
  winGetFocus(): GameWindow | null { return this.m_keyboardFocus }

  /** Set the current input focus */
  winSetFocus(window: GameWindow | null): number {
    const wantsFocus = ref(false)

    // if a window doesn't want keyboard focus don't give it
    if (window) if (window.winGetStatus() & WIN_STATUS_NO_FOCUS) return 0

    //
    // Tell current focus window that it's losing focus
    // unless we are trying to give focus to the current focus window
    //
    if (this.m_keyboardFocus && this.m_keyboardFocus !== window) {
      const wf = ref(false) // dummy var, ignored, but must be passed
      this.winSendSystemMsg(this.m_keyboardFocus, GameWindowMessage.GWM_INPUT_FOCUS, false, wf)
    }

    // Set focus to new window
    this.m_keyboardFocus = window

    // Tell new focus window that it has focus
    if (this.m_keyboardFocus) {
      for (;;) {
        this.winSendSystemMsg(window, GameWindowMessage.GWM_INPUT_FOCUS, true, wantsFocus)
        if (wantsFocus.value) break

        window = window!.winGetParent()
        if (window === null) break
      }
    }

    // If new window doesn't want focus, set focus to NULL
    if (!wantsFocus.value) this.m_keyboardFocus = null

    return WIN_ERR_OK
  }

  /** Process key press through the GUI. */
  winProcessKey(key: number, state: number): WinInputReturnCode {
    let returnCode: WinInputReturnCode = WinInputReturnCode.WIN_INPUT_NOT_USED

    // Check for keyboard focus and a legal key for sanity
    if (this.m_keyboardFocus && key !== KeyDefType.KEY_NONE) {
      let win: GameWindow | null = this.m_keyboardFocus

      returnCode = WinInputReturnCode.WIN_INPUT_USED // assume input will be used

      //
      // Pass the keystroke up the window hierarchy until it is
      // processed or we reach the top level window
      //
      while (this.winSendInputMsg(win, GameWindowMessage.GWM_CHAR, key, state) === WindowMsgHandledType.MSG_IGNORED) {
        win = win!.winGetParent()
        if (win === null) {
          returnCode = WinInputReturnCode.WIN_INPUT_NOT_USED // oops, it wasn't used after all
          break
        }
      }
    }

    return returnCode
  }

  /** Process a single mouse event through the window system. `data` is the way that the mouse went, for GWM_LEFT_DRAG and MOUSE_EVENT_NONE. */
  winProcessMouseEvent(msg: GameWindowMessage, mousePos: ICoord2D, data: ICoord2D | null): WinInputReturnCode {
    let returnCode: WinInputReturnCode = WinInputReturnCode.WIN_INPUT_NOT_USED
    let window: GameWindow | null = null
    let toolTipWindow: GameWindow | null = null
    let childWindow: GameWindow
    let clearGrabWindow = false

    // pack mouse coords into one entity for message passing
    const packedMouseCoords = SHORTTOLONG(mousePos.x, mousePos.y)

    // clear tooltip ... it will be reset if necessary
    G.TheMouse!.setCursorTooltip('')

    // Check for mouse capture
    if (this.m_mouseCaptor) {
      // no window grabbed as of yet
      this.m_grabWindow = null

      // what what window within the captured window are we in
      window = this.m_mouseCaptor.winPointInChild(mousePos.x, mousePos.y)

      //
      // send buttons, drags, wheels to the windows, we don't continually
      // send mouse positions
      //
      if (GameWindowManagerFile.sendMousePosMessages || msg !== GameWindowMessage.GWM_MOUSE_POS) {
        let win: GameWindow | null = window

        if (win) {
          while (win !== null) {
            if (this.winSendInputMsg(win, msg, packedMouseCoords, 0) === WindowMsgHandledType.MSG_HANDLED) {
              // if used clear the event
              returnCode = WinInputReturnCode.WIN_INPUT_USED
              break
            }

            // if we just tested mouseCaptor don't go any higher in the chain
            if (win === this.m_mouseCaptor) break

            win = win.winGetParent()
          }
        } else {
          // if used clear the event
          if (this.winSendInputMsg(this.m_mouseCaptor, msg, packedMouseCoords, 0) === WindowMsgHandledType.MSG_HANDLED) returnCode = WinInputReturnCode.WIN_INPUT_USED
        }
      }
    } else {
      if (this.m_grabWindow) {
        switch (msg) {
          case GameWindowMessage.GWM_LEFT_UP: {
            // Play a beep sound if the window is disabled.
            this.m_grabWindow.winPointInChild(mousePos.x, mousePos.y, false, true)

            this.m_grabWindow.m_status &= ~WIN_STATUS_ACTIVE
            if (this.m_grabWindow.winPointInWindow(mousePos.x, mousePos.y)) this.winSendInputMsg(this.m_grabWindow, GameWindowMessage.GWM_LEFT_UP, packedMouseCoords, 0)
            else if (this.m_grabWindow.m_status & WIN_STATUS_DRAGABLE) {
              this.winSendInputMsg(this.m_grabWindow, GameWindowMessage.GWM_LEFT_UP, packedMouseCoords, 0)
            }

            clearGrabWindow = true
            break
          }

          case MOUSE_EVENT_NONE:
          case GameWindowMessage.GWM_LEFT_DRAG: {
            if (this.m_grabWindow.m_status & WIN_STATUS_DRAGABLE) {
              const mouseDelta = data!
              let dx = mouseDelta.x
              let dy = mouseDelta.y

              // Clip window to parent
              if (this.m_grabWindow.winGetParent()) {
                const parent = this.m_grabWindow.winGetParent()!

                if (this.m_grabWindow.m_region.lo.x + dx < 0) dx = 0 - this.m_grabWindow.m_region.lo.x
                else if (this.m_grabWindow.m_region.hi.x + dx > parent.m_size.x) dx = parent.m_size.x - this.m_grabWindow.m_region.hi.x

                if (this.m_grabWindow.m_region.lo.y + dy < 0) dy = 0 - this.m_grabWindow.m_region.lo.y
                else if (this.m_grabWindow.m_region.hi.y + dy > parent.m_size.y) dy = parent.m_size.y - this.m_grabWindow.m_region.hi.y
              }

              // Move the window, but keep it completely visible within screen boundaries
              const grabSize = this.m_grabWindow.m_size
              newRegion.lo.set(this.m_grabWindow.m_region.lo)

              newRegion.lo.x += dx
              newRegion.lo.y += dy
              if (newRegion.lo.x < 0) newRegion.lo.x = 0
              if (newRegion.lo.y < 0) newRegion.lo.y = 0

              newRegion.hi.x = newRegion.lo.x + grabSize.x
              newRegion.hi.y = newRegion.lo.y + grabSize.y
              if (newRegion.hi.x > G.TheDisplay!.getWidth()) newRegion.hi.x = G.TheDisplay!.getWidth()
              if (newRegion.hi.y > G.TheDisplay!.getHeight()) newRegion.hi.y = G.TheDisplay!.getHeight()

              newRegion.lo.x = newRegion.hi.x - grabSize.x
              newRegion.lo.y = newRegion.hi.y - grabSize.y

              this.m_grabWindow.winSetPosition(newRegion.lo.x, newRegion.lo.y)
            }

            // Send mouse drag message
            this.winSendInputMsg(this.m_grabWindow, msg, packedMouseCoords, 0)
            break
          }
        }

        // mark event handled
        returnCode = WinInputReturnCode.WIN_INPUT_USED
      } else {
        if (this.m_modalHead && this.m_modalHead.window) {
          window = this.m_modalHead.window.winPointInChild(mousePos.x, mousePos.y)
        } else {
          // search for top-level window which contains pointer
          for (window = this.m_windowList; window; window = window.m_next) {
            if (
              window.m_status & WIN_STATUS_ABOVE && !(window.m_status & WIN_STATUS_HIDDEN) &&
              mousePos.x >= window.m_region.lo.x && mousePos.x <= window.m_region.hi.x && mousePos.y >= window.m_region.lo.y && mousePos.y <= window.m_region.hi.y
            ) {
              childWindow = window.winPointInAnyChild(mousePos.x, mousePos.y, true, true)
              if (toolTipWindow === null) {
                if (childWindow.m_tooltip || childWindow.m_instData.getTooltipTextLength()) toolTipWindow = childWindow
              }
              if (window.m_status & WIN_STATUS_ENABLED) {
                // determine which child window the mouse is in
                window = window.winPointInChild(mousePos.x, mousePos.y)
                break // exit for
              }
            }
          }

          // check !above, below and hidden
          if (window === null) {
            for (window = this.m_windowList; window; window = window.m_next) {
              if (
                !(window.m_status & (WIN_STATUS_ABOVE | WIN_STATUS_BELOW | WIN_STATUS_HIDDEN)) &&
                mousePos.x >= window.m_region.lo.x && mousePos.x <= window.m_region.hi.x && mousePos.y >= window.m_region.lo.y && mousePos.y <= window.m_region.hi.y
              ) {
                childWindow = window.winPointInAnyChild(mousePos.x, mousePos.y, true, true)
                if (toolTipWindow === null) {
                  if (childWindow.m_tooltip || childWindow.m_instData.getTooltipTextLength()) toolTipWindow = childWindow
                }
                if (window.m_status & WIN_STATUS_ENABLED) {
                  // determine which child window the mouse is in
                  window = window.winPointInChild(mousePos.x, mousePos.y)
                  break // exit for
                }
              }
            }
          }

          // check below and !hidden
          if (window === null) {
            for (window = this.m_windowList; window; window = window.m_next) {
              if (
                window.m_status & WIN_STATUS_BELOW && !(window.m_status & WIN_STATUS_HIDDEN) &&
                mousePos.x >= window.m_region.lo.x && mousePos.x <= window.m_region.hi.x && mousePos.y >= window.m_region.lo.y && mousePos.y <= window.m_region.hi.y
              ) {
                childWindow = window.winPointInAnyChild(mousePos.x, mousePos.y, true, true)
                if (toolTipWindow === null) {
                  if (childWindow.m_tooltip || childWindow.m_instData.getTooltipTextLength()) toolTipWindow = childWindow
                }
                if (window.m_status & WIN_STATUS_ENABLED) {
                  // determine which child window the mouse is in
                  window = window.winPointInChild(mousePos.x, mousePos.y)
                  break // exit for
                }
              }
            }
          }
        }

        if (window)
          if (window.m_status & WIN_STATUS_NO_INPUT) {
            if (window.winGetParent() && window.winGetParent()!.winGetInstanceData().getStyle() & GWS_COMBO_BOX) window = window.winGetParent()
            else window = null
          }

        if (window) {
          //
          // only send messages for button states, wheel states, we do not
          // continually send messages for mouse positions
          //
          if (GameWindowManagerFile.sendMousePosMessages || msg !== GameWindowMessage.GWM_MOUSE_POS) {
            let tempWin: GameWindow | null = window

            // Give everyone a chance to do something with the clicks
            const oldLoneWindow = this.m_loneWindow
            while (this.winSendInputMsg(tempWin, msg, packedMouseCoords, 0) === WindowMsgHandledType.MSG_IGNORED) {
              tempWin = tempWin!.m_parent
              if (tempWin === null) break
            }

            // First check to see if m_loneWindow is set if so, close the window
            if (
              this.m_loneWindow && this.m_loneWindow === oldLoneWindow &&
              (msg === GameWindowMessage.GWM_LEFT_UP || msg === GameWindowMessage.GWM_MIDDLE_UP || msg === GameWindowMessage.GWM_RIGHT_UP || tempWin)
            ) {
              if (!this.m_loneWindow.winIsChild(tempWin)) this.winSetLoneWindow(null)
            }
            if (tempWin) {
              //
              // Someone cares, if this is a left button down event
              // it should get "grabbed"
              //
              if (msg === GameWindowMessage.GWM_LEFT_DOWN) this.m_grabWindow = tempWin

              // event is used
              returnCode = WinInputReturnCode.WIN_INPUT_USED
            }
          }
        }

        if (toolTipWindow === null) {
          if (!this.isHidden(window)) toolTipWindow = window
        }

        // set the tooltip into the window
        if (toolTipWindow) {
          // do we have a callback to call for the tooltip
          if (toolTipWindow.m_tooltip) toolTipWindow.m_tooltip(toolTipWindow, toolTipWindow.m_instData, packedMouseCoords)
          // else, do we have a normal tooltip to set
          else if (toolTipWindow.m_instData.getTooltipTextLength()) G.TheMouse!.setCursorTooltip(toolTipWindow.m_instData.getTooltipText(), toolTipWindow.m_instData.m_tooltipDelay)
        }
      }
    }

    //
    // check if new current window is different from the last
    // but only if both windows fall within the mouseCaptor if one exists
    //
    if (this.m_grabWindow === null && window !== this.m_currMouseRgn) {
      if (this.m_mouseCaptor) {
        if (this.m_mouseCaptor.winIsChild(this.m_currMouseRgn)) this.winSendInputMsg(this.m_currMouseRgn, GameWindowMessage.GWM_MOUSE_LEAVING, packedMouseCoords, 0)
      } else if (this.m_currMouseRgn) this.winSendInputMsg(this.m_currMouseRgn, GameWindowMessage.GWM_MOUSE_LEAVING, packedMouseCoords, 0)

      if (window) this.winSendInputMsg(window, GameWindowMessage.GWM_MOUSE_ENTERING, packedMouseCoords, 0)

      this.m_currMouseRgn = window
    }

    // clear grabWindow if necessary
    if (clearGrabWindow) this.m_grabWindow = null

    return returnCode
  }

  /**
   * Draw a window and its children, in parent-first order. Children's coordinates are relative to their parents. Note that hidden windows automatically will not draw any of their children ...
   * but see-thru windows only will not draw themselves, but will give their children an opportunity to draw
   */
  drawWindow(window: GameWindow | null): number {
    if (window === null) return WIN_ERR_INVALID_WINDOW

    if (!(window.m_status & WIN_STATUS_HIDDEN)) {
      if (!(window.m_status & WIN_STATUS_SEE_THRU) && window.m_draw) window.m_draw(window, window.m_instData)

      // for list boxes only draw the borders BEFORE the children
      if (window.winGetStyle() & GWS_SCROLL_LISTBOX) if (window.m_status & WIN_STATUS_BORDER && !(window.m_status & WIN_STATUS_SEE_THRU)) window.winDrawBorder()

      // draw children in reverse order just like the window list
      let child = window.m_child
      while (child && child.m_next) child = child.m_next

      for (; child; child = child.m_prev) this.drawWindow(child)

      //
      // draw the border for the window AFTER the window contents AND the
      // children contents have drawn
      //
      if (!(window.winGetStyle() & GWS_SCROLL_LISTBOX)) if (window.m_status & WIN_STATUS_BORDER && !(window.m_status & WIN_STATUS_SEE_THRU)) window.winDrawBorder()
    }

    return WIN_ERR_OK
  }

  /** Draw the GUI in reverse order to correlate with clicking priority */
  winRepaint(): void {
    let window: GameWindow | null
    let next: GameWindow | null

    // draw below windows
    for (window = this.m_windowTail; window; window = next) {
      next = window.m_prev

      if (window.m_status & WIN_STATUS_BELOW) this.drawWindow(window)
    }

    // draw non-above and non-below windows
    for (window = this.m_windowTail; window; window = next) {
      next = window.m_prev

      if (!(window.m_status & (WIN_STATUS_ABOVE | WIN_STATUS_BELOW))) this.drawWindow(window)
    }

    // draw above windows
    for (window = this.m_windowTail; window; window = next) {
      next = window.m_prev

      if (window.m_status & WIN_STATUS_ABOVE) this.drawWindow(window)
    }

    if (G.TheTransitionHandler) G.TheTransitionHandler.draw()
  }

  /** Dump information about all the windows for resource problems. It only writes a log, which a release build has not. */
  dumpWindow(_window: GameWindow | null): void {}

  /** Create a new window by setting up its parameters and callbacks. */
  winCreate(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, system: GameWinSystemFunc | null, instData: WinInstanceData | null = null): GameWindow | null {
    // allocate new window
    const window = this.allocateNewWindow()
    if (window === null) return null

    // If this is a child window add it to the parent's window list
    if (parent) this.addWindowToParent(window, parent)
    else this.linkWindow(window)

    window.m_status = status
    window.m_size.x = width
    window.m_size.y = height

    window.m_region.lo.x = x
    window.m_region.lo.y = y
    window.m_region.hi.x = x + width
    window.m_region.hi.y = y + height

    window.normalizeWindowRegion()

    // set the system function and send a create message to window
    window.winSetSystemFunc(system)
    this.winSendSystemMsg(window, GameWindowMessage.GWM_CREATE, 0, 0)

    // copy over instance data if present
    if (instData) window.winSetInstanceData(instData)

    // set default font
    window.winSetFont(this.findDefaultFont())

    return window
  }

  /** The end of winCreate and the start of assignDefaultGadgetLook. */
  private findDefaultFont(): GameFont | null {
    if (G.TheGlobalLanguageData && G.TheGlobalLanguageData.m_defaultWindowFont.name !== '') {
      const font = G.TheGlobalLanguageData.m_defaultWindowFont
      return this.winFindFont(font.name, font.size, font.bold)
    } else return this.winFindFont('Times New Roman', 14, false)
  }

  /** Take a window and its children off the top level list and free their allocation class data. */
  winDestroy(window: GameWindow | null): number {
    let next: GameWindow | null

    if (window === null) return WIN_ERR_INVALID_WINDOW

    if (window.m_status & WIN_STATUS_DESTROYED) return WIN_ERR_OK

    window.m_status |= WIN_STATUS_DESTROYED
    window.freeImages()

    if (this.m_mouseCaptor === window) this.winRelease(window)

    if (this.m_keyboardFocus === window) this.winSetFocus(null)

    this.winUnsetModal(window)

    if (this.m_currMouseRgn === window) this.m_currMouseRgn = null

    if (this.m_grabWindow === window) this.m_grabWindow = null

    for (let child = window.m_child; child; child = next) {
      next = child.m_next
      this.winDestroy(child)
    }

    // Remove the top level window from list
    if (window.m_parent === null) this.unlinkWindow(window)
    else this.unlinkChildWindow(window)

    // Add to head of the destroy list
    window.m_prev = null
    window.m_next = this.m_destroyList

    this.m_destroyList = window

    //
    // if this window is part of a layout screen, notify the screen that
    // this window is going away
    //
    if (window.m_layout) window.m_layout.removeWindow(window)

    return WIN_ERR_OK
  }

  /** Destroy all windows on the window list IMMEDIATELY */
  winDestroyAll(): number {
    let next: GameWindow | null

    for (let win = this.m_windowList; win; win = next) {
      next = win.m_next

      this.winDestroy(win)
    }

    // Destroy All Windows just added to destroy list
    this.processDestroyList()

    return WIN_ERR_OK
  }

  /**
   * Sets selected window into a modal state. This window will get put at the top of a modal stack.
   * A window that is modal already moves to the top, as in the reference: a second entry would outlive the window.
   */
  winSetModal(window: GameWindow | null): number {
    if (window === null) return WIN_ERR_INVALID_WINDOW

    // verify requesting window is a root window
    if (window.m_parent !== null) return WIN_ERR_INVALID_PARAMETER // return error if not

    let previous: ModalWindow | null = null
    for (let existing = this.m_modalHead; existing !== null; previous = existing, existing = existing.next) {
      if (existing.window !== window) continue

      if (previous !== null) {
        previous.next = existing.next
        existing.next = this.m_modalHead
        this.m_modalHead = existing
      }

      return WIN_ERR_OK
    }

    // Allocate new Modal Window Entry
    const modal = new ModalWindow()

    // Put new entry at top of list
    modal.window = window
    modal.next = this.m_modalHead
    this.m_modalHead = modal

    return WIN_ERR_OK
  }

  /** Takes the window off the modal stack, wherever it is, as in the reference. Electronic Arts' code took it from the top only and kept windows that were gone. */
  winUnsetModal(window: GameWindow | null): number {
    if (window === null) return WIN_ERR_INVALID_WINDOW

    let previous: ModalWindow | null = null
    for (let modal = this.m_modalHead; modal !== null; previous = modal, modal = modal.next) {
      if (modal.window === window) {
        if (previous !== null) previous.next = modal.next
        else this.m_modalHead = modal.next

        modal.destroy()
        return WIN_ERR_OK
      }
    }

    return WIN_ERR_GENERAL_FAILURE
  }

  /** Get the grabbed window */
  winGetGrabWindow(): GameWindow | null { return this.m_grabWindow }

  /** Explicitly set the grab window */
  winSetGrabWindow(window: GameWindow | null): void { this.m_grabWindow = window }

  /** Explicitly set the open window */
  winSetLoneWindow(window: GameWindow | null): void {
    // ignore if we're trying to set the same window
    if (this.m_loneWindow === window) return
    if (this.m_loneWindow) this.winSendSystemMsg(this.m_loneWindow, GadgetGameMessage.GGM_CLOSE, 0, 0)
    this.m_loneWindow = window
  }

  /** Create a Modal Message Box */
  gogoMessageBox(x: number, y: number, width: number, height: number, buttonFlags: number, titleString: string, bodyString: string, yesCallback: GameWinMsgBoxFunc | null, noCallback: GameWinMsgBoxFunc | null, okCallback: GameWinMsgBoxFunc | null, cancelCallback: GameWinMsgBoxFunc | null): GameWindow | null {
    return this.gogoMessageBox_Int_Int_Int_Int_UnsignedShort_UnicodeString_UnicodeString_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_Bool(x, y, width, height, buttonFlags, titleString, bodyString, yesCallback, noCallback, okCallback, cancelCallback, false)
  }

  gogoMessageBox_Int_Int_Int_Int_UnsignedShort_UnicodeString_UnicodeString_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_Bool(x: number, y: number, width: number, height: number, buttonFlags: number, titleString: string, bodyString: string, yesCallback: GameWinMsgBoxFunc | null, noCallback: GameWinMsgBoxFunc | null, okCallback: GameWinMsgBoxFunc | null, cancelCallback: GameWinMsgBoxFunc | null, useLogo: boolean): GameWindow | null {
    // first check to make sure we have some buttons to display
    if (buttonFlags === 0) return null
    const nameToKey = (name: string) => G.TheNameKeyGenerator!.nameToKey(name)
    let trueParent: GameWindow | null
    if (useLogo) trueParent = this.winCreateFromScript('Menus/QuitMessageBox.wnd')
    else trueParent = this.winCreateFromScript('Menus/MessageBox.wnd')
    let menuName: string
    if (useLogo) menuName = 'QuitMessageBox.wnd:'
    else menuName = 'MessageBox.wnd:'

    const parent = this.winGetWindowFromId(trueParent, nameToKey(menuName + 'MessageBoxParent'))!
    this.winSetModal(trueParent)
    this.winSetFocus(null) // make sure we lose focus from other windows even if we refuse focus ourselves
    this.winSetFocus(parent)

    // If the user wants the size to be different then the default
    if (width > 0 && height > 0) {
      const tempX = ref(0)
      const tempY = ref(0)
      // First grab the percent increase/decrease compaired to the default size
      parent.winGetSize(tempX, tempY)
      const ratioX = fround(fround(width) / fround(tempX.value))
      const ratioY = fround(fround(height) / fround(tempY.value))
      // Set the window's new size
      parent.winSetSize(width, height)

      // Resize/reposition all the children windows based off the ratio
      for (let child = parent.winGetChild(); child; child = child.winGetNext()) {
        child.winGetSize(tempX, tempY)
        tempX.value = toInt(fround(fround(tempX.value) * ratioX))
        tempY.value = toInt(fround(fround(tempY.value) * ratioY))
        child.winSetSize(tempX.value, tempY.value)

        child.winGetPosition(tempX, tempY)
        tempX.value = toInt(fround(fround(tempX.value) * ratioX))
        tempY.value = toInt(fround(fround(tempY.value) * ratioY))
        child.winSetPosition(tempX.value, tempY.value)
      }
    }

    // If the user wants to position the message box somewhere other then default
    if (x >= 0 && y >= 0) parent.winSetPosition(x, y)

    // Reposition the buttons
    const buttonX = [ref(0), ref(0), ref(0)] as const
    const buttonY = [ref(0), ref(0), ref(0)] as const

    // In the layout, buttonOk will be in the first button position
    const buttonOk = this.winGetWindowFromId(parent, nameToKey(menuName + 'ButtonOk'))!
    buttonOk.winGetPosition(buttonX[0], buttonY[0])

    const buttonYes = this.winGetWindowFromId(parent, nameToKey(menuName + 'ButtonYes'))!
    // buttonNo in the second position
    const buttonNo = this.winGetWindowFromId(parent, nameToKey(menuName + 'ButtonNo'))!
    buttonNo.winGetPosition(buttonX[1], buttonY[1])

    // and buttonCancel in the third
    const buttonCancel = this.winGetWindowFromId(parent, nameToKey(menuName + 'ButtonCancel'))!
    buttonCancel.winGetPosition(buttonX[2], buttonY[2])

    // Position the OK button if we have one
    if ((buttonFlags & MSG_BOX_OK) === MSG_BOX_OK) {
      buttonOk.winSetPosition(buttonX[0].value, buttonY[0].value)
      buttonOk.winHide(false)
    } else if ((buttonFlags & MSG_BOX_YES) === MSG_BOX_YES) {
      // Position the Yes if we have one
      buttonYes.winSetPosition(buttonX[0].value, buttonY[0].value)
      buttonYes.winHide(false)
    }

    if ((buttonFlags & (MSG_BOX_NO | MSG_BOX_CANCEL)) === (MSG_BOX_NO | MSG_BOX_CANCEL)) {
      // If we have both the No and Cancel button, then the no should go in the middle position
      buttonNo.winSetPosition(buttonX[1].value, buttonY[1].value)
      buttonCancel.winSetPosition(buttonX[2].value, buttonY[2].value)
      buttonNo.winHide(false)
      buttonCancel.winHide(false)
    } else if ((buttonFlags & MSG_BOX_NO) === MSG_BOX_NO) {
      // if we just have the no button, then position it in the right most spot
      buttonNo.winSetPosition(buttonX[2].value, buttonY[2].value)
      buttonNo.winHide(false)
    } else if ((buttonFlags & MSG_BOX_CANCEL) === MSG_BOX_CANCEL) {
      // else if we just have the Cancel button, well, it should always go in the right spot
      buttonCancel.winSetPosition(buttonX[2].value, buttonY[2].value)
      buttonCancel.winHide(false)
    }

    // Fill the text into the text boxes
    const staticTextTitle = this.winGetWindowFromId(parent, nameToKey(menuName + 'StaticTextTitle'))
    GadgetStaticTextSetText(staticTextTitle, titleString)
    const staticTextMessage = this.winGetWindowFromId(parent, nameToKey(menuName + 'StaticTextMessage'))
    GadgetStaticTextSetText(staticTextMessage, bodyString)

    // create a structure that will pass the functions to
    const MsgBoxCallbacks = new WindowMessageBoxData()
    MsgBoxCallbacks.cancelCallback = cancelCallback
    MsgBoxCallbacks.noCallback = noCallback
    MsgBoxCallbacks.okCallback = okCallback
    MsgBoxCallbacks.yesCallback = yesCallback
    // pass the structure to the dialog
    trueParent!.winSetUserData(MsgBoxCallbacks)

    // make sure the dialog is showing and bring it to the top
    parent.winHide(false)
    parent.winBringToTop()

    return trueParent
  }

  /** Create a button GUI control */
  gogoGadgetPushButton(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a push button style window to do this
    if (!(instData.getStyle() & GWS_PUSH_BUTTON)) return null

    // create the button window
    const button = this.winCreate(parent, status, x, y, width, height, GadgetPushButtonSystem, instData)
    if (button === null) return null

    // assign input function
    button.winSetInputFunc(GadgetPushButtonInput)

    //
    // assign draw function, the draw functions must actually be implemented
    // on the device level of the engine
    //
    if (button.winGetStatus() & WIN_STATUS_IMAGE) button.winSetDrawFunc(this.getPushButtonImageDrawFunc())
    else button.winSetDrawFunc(this.getPushButtonDrawFunc())

    // set the owner to the parent, or if no parent it will be itself
    button.winSetOwner(parent)

    // Init the userdata to NULL
    button.winSetUserData(null)

    // assign the default images/colors
    this.assignDefaultGadgetLook(button, defaultFont, defaultVisual)

    // assign text from label
    const text = this.winTextLabelToText(instData.m_textLabelString)
    if (text.length) GadgetButtonSetText(button, text)

    return button
  }

  /** Create a checkbox UI element */
  gogoGadgetCheckbox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a check box style window to do this
    if (!(instData.getStyle() & GWS_CHECK_BOX)) return null

    // create the button window
    const checkbox = this.winCreate(parent, status, x, y, width, height, GadgetCheckBoxSystem, instData)
    if (checkbox === null) return null

    // assign input function
    checkbox.winSetInputFunc(GadgetCheckBoxInput)

    // assign draw function
    if (checkbox.winGetStatus() & WIN_STATUS_IMAGE) checkbox.winSetDrawFunc(this.getCheckBoxImageDrawFunc())
    else checkbox.winSetDrawFunc(this.getCheckBoxDrawFunc())

    // set the owner to the parent, or if no parent it will be itself
    checkbox.winSetOwner(parent)

    // assign the default images/colors
    this.assignDefaultGadgetLook(checkbox, defaultFont, defaultVisual)

    // assign text from label
    const text = this.winTextLabelToText(instData.m_textLabelString)
    if (text.length) GadgetCheckBoxSetText(checkbox, text)

    return checkbox
  }

  /** Create a radio button GUI element */
  gogoGadgetRadioButton(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, rData: _RadioButtonData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a radio button style window to do this
    if (!(instData.getStyle() & GWS_RADIO_BUTTON)) return null

    // create the button window
    const radioButton = this.winCreate(parent, status, x, y, width, height, GadgetRadioButtonSystem, instData)
    if (radioButton === null) return null

    // allocate and store the radio button user data
    radioButton.winSetUserData(rData.clone())

    // assign input function
    radioButton.winSetInputFunc(GadgetRadioButtonInput)

    // assign draw function
    if (radioButton.winGetStatus() & WIN_STATUS_IMAGE) radioButton.winSetDrawFunc(this.getRadioButtonImageDrawFunc())
    else radioButton.winSetDrawFunc(this.getRadioButtonDrawFunc())

    // set the owner to the parent, or if no parent it will be itself
    radioButton.winSetOwner(parent)

    // assign the default images/colors
    this.assignDefaultGadgetLook(radioButton, defaultFont, defaultVisual)

    // assign text from label
    const text = this.winTextLabelToText(instData.m_textLabelString)
    if (text.length) GadgetRadioSetText(radioButton, text)

    return radioButton
  }

  /** Create a tab control GUI element */
  gogoGadgetTabControl(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, tData: _TabControlData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a tab control style window to do this
    if (!(instData.getStyle() & GWS_TAB_CONTROL)) return null

    // create the tab control window
    const tabControl = this.winCreate(parent, status, x, y, width, height, GadgetTabControlSystem, instData)
    if (tabControl === null) return null

    // allocate and store the tab control user data
    tabControl.winSetUserData(tData.clone())

    GadgetTabControlComputeTabRegion(tabControl)
    GadgetTabControlCreateSubPanes(tabControl)
    GadgetTabControlShowSubPane(tabControl, 0)

    // assign input function
    tabControl.winSetInputFunc(GadgetTabControlInput)

    // assign draw function
    if (tabControl.winGetStatus() & WIN_STATUS_IMAGE) tabControl.winSetDrawFunc(this.getTabControlImageDrawFunc())
    else tabControl.winSetDrawFunc(this.getTabControlDrawFunc())

    // set the owner to the parent, or if no parent it will be itself
    tabControl.winSetOwner(parent)

    // assign the default images/colors
    this.assignDefaultGadgetLook(tabControl, defaultFont, defaultVisual)

    return tabControl
  }

  /** Create a list box GUI control */
  gogoGadgetListBox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, listboxDataTemplate: _ListboxData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    let title = false

    // we MUST have a list box style window to do this
    if (!(instData.getStyle() & GWS_SCROLL_LISTBOX)) return null

    // create the listbox
    const listbox = this.winCreate(parent, status, x, y, width, height, GadgetListBoxSystem, instData)
    if (listbox === null) return null

    // allocate the listbox data, copy template data over and set it into box
    const listboxData = listboxDataTemplate.clone()

    // Add the list box data struct to the window's class data
    listbox.winSetUserData(listboxData)

    // set the owner to the parent, or if no parent it will be itself
    listbox.winSetOwner(parent)

    // Adjust for list title if present
    if (instData.getTextLength()) title = true

    // Set up list box redraw callbacks
    if (listbox.winGetStatus() & WIN_STATUS_IMAGE) listbox.winSetDrawFunc(this.getListBoxImageDrawFunc())
    else listbox.winSetDrawFunc(this.getListBoxDrawFunc())

    // Set up list box input callbacks
    if (listboxData.multiSelect) listbox.winSetInputFunc(GadgetListBoxMultiInput)
    else listbox.winSetInputFunc(GadgetListBoxInput)

    //
    // allocate and set the list length, note that setting the list length will
    // automatically allocate the selection entries that are needed for multi
    // select list boxes etc.
    //
    const length = listboxData.listLength
    listboxData.listLength = 0 // hacky!
    GadgetListBoxSetListLength(listbox, length)

    // store display height
    listboxData.displayHeight = toShort(height)

    if (title) listboxData.displayHeight = toShort(listboxData.displayHeight - this.winFontHeight(instData.getFont()))

    // Set display position to the top of the list
    listboxData.displayPos = 0
    listboxData.selectPos = -1
    listboxData.doubleClickTime = 0
    listboxData.insertPos = 0
    listboxData.endPos = 0
    listboxData.totalHeight = 0

    // If ScrollBar was requested ... create it.
    if (listboxData.scrollBar) GadgetListboxCreateScrollbar(listbox)
    //
    // Setup listbox Columns
    //
    if (listboxData.columns === 1) {
      listboxData.columnWidth = [width]
      if (listboxData.slider) {
        const sliderSizeX = ref(0)

        listboxData.slider.winGetSize(sliderSizeX, ref(0))
        listboxData.columnWidth[0]! -= sliderSizeX.value + 2
      }
    } else {
      if (!listboxData.columnWidthPercentage) return null
      listboxData.columnWidth = []

      let totalWidth = width
      if (listboxData.slider) {
        const sliderSizeX = ref(0)

        listboxData.slider.winGetSize(sliderSizeX, ref(0))
        totalWidth -= sliderSizeX.value + 2
      }
      for (let i = 0; i < listboxData.columns; i++) listboxData.columnWidth[i] = ((listboxData.columnWidthPercentage[i]! * totalWidth) / 100) | 0
    }
    // assign the default images/colors
    this.assignDefaultGadgetLook(listbox, defaultFont, defaultVisual)

    return listbox
  }

  /** Does all generic window creation, calls appropriate slider create function to set up slider-specific data. It writes to `sliderData`. */
  gogoGadgetSlider(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, sliderData: _SliderData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    let slider: GameWindow

    //
    // All sliders need to have the tab stop status in order for
    // the focus chain to work correctly.
    //
    status |= WIN_STATUS_TAB_STOP

    if (instData.getStyle() & GWS_HORZ_SLIDER) {
      slider = this.winCreate(parent, status, x, y, width, height, GadgetHorizontalSliderSystem, instData)!

      // Set up horizontal slider callbacks
      slider.winSetInputFunc(GadgetHorizontalSliderInput)
      if (slider.winGetStatus() & WIN_STATUS_IMAGE) slider.winSetDrawFunc(this.getHorizontalSliderImageDrawFunc())
      else slider.winSetDrawFunc(this.getHorizontalSliderDrawFunc())
    } else if (instData.getStyle() & GWS_VERT_SLIDER) {
      slider = this.winCreate(parent, status, x, y, width, height, GadgetVerticalSliderSystem, instData)!

      // Set up vertical slider callbacks
      slider.winSetInputFunc(GadgetVerticalSliderInput)

      if (slider.winGetStatus() & WIN_STATUS_IMAGE && !(parent && parent.winGetStyle() & GWS_SCROLL_LISTBOX)) slider.winSetDrawFunc(this.getVerticalSliderImageDrawFunc())
      else slider.winSetDrawFunc(this.getVerticalSliderDrawFunc())
    } else {
      return null
    }

    // set the owner to the parent, or if no parent it will be itself
    slider.winSetOwner(parent)

    // create the slider thumb button
    const buttonInstData = new WinInstanceData()
    let statusFlags = status | WIN_STATUS_ENABLED | WIN_STATUS_DRAGABLE

    buttonInstData.init()

    // if parent is hidden we don't need to be.
    statusFlags &= ~WIN_STATUS_HIDDEN

    buttonInstData.m_owner = slider
    buttonInstData.m_style = GWS_PUSH_BUTTON

    // if slider tracks, so will this sub control
    if (instData.getStyle() & GWS_MOUSE_TRACK) buttonInstData.m_style |= GWS_MOUSE_TRACK

    if (instData.getStyle() & GWS_HORZ_SLIDER) this.gogoGadgetPushButton(slider, statusFlags, 0, HORIZONTAL_SLIDER_THUMB_POSITION, HORIZONTAL_SLIDER_THUMB_WIDTH, HORIZONTAL_SLIDER_THUMB_HEIGHT, buttonInstData, null, true)
    else this.gogoGadgetPushButton(slider, statusFlags, 0, 0, width, width + 1, buttonInstData, null, true)

    // Protect against divide by zero
    if (sliderData.maxVal === sliderData.minVal) sliderData.maxVal = sliderData.minVal + 1

    if (instData.getStyle() & GWS_HORZ_SLIDER) {
      sliderData.numTicks = fround(fround(width - HORIZONTAL_SLIDER_THUMB_WIDTH) / fround(sliderData.maxVal - sliderData.minVal))
    } else {
      sliderData.numTicks = fround(fround(height - GADGET_SIZE) / fround(sliderData.maxVal - sliderData.minVal))
    }

    // Add the slider data struct to the window's class data
    slider.winSetUserData(sliderData.clone())

    // assign the default images/colors
    this.assignDefaultGadgetLook(slider, defaultFont, defaultVisual)

    return slider
  }

  /** Create a Combo Box GUI element */
  gogoGadgetComboBox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, comboBoxDataTemplate: _ComboBoxData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a combo box style window to do this
    if (!(instData.getStyle() & GWS_COMBO_BOX)) return null

    // create the combo box
    const comboBox = this.winCreate(parent, status, x, y, width, height, GadgetComboBoxSystem, instData)
    if (comboBox === null) return null

    // begin here
    // allocate the combo box data, copy template data over and set it into box
    const comboBoxData = comboBoxDataTemplate.clone()

    // Add the combo box data struct to the window's class data
    comboBox.winSetUserData(comboBoxData)

    // set the owner to the parent, or if no parent it will be itself
    comboBox.winSetOwner(parent)

    // Set up combo box redraw callbacks
    if (comboBox.winGetStatus() & WIN_STATUS_IMAGE) comboBox.winSetDrawFunc(this.getComboBoxImageDrawFunc())
    else comboBox.winSetDrawFunc(this.getComboBoxDrawFunc())

    // Set up combo box input callbacks
    comboBox.winSetInputFunc(GadgetComboBoxInput)

    // Create the windows that make up
    // The C++ works out the height of a title too and does not use it.
    const winInstData = new WinInstanceData()

    // remove unwanted status bits.
    status &= ~(WIN_STATUS_BORDER | WIN_STATUS_HIDDEN)

    // intialize instData
    winInstData.init()

    // size of button
    const buttonWidth = 21

    // ----------------------------------------------------------------------
    // Create Drop Down Button
    // ----------------------------------------------------------------------

    winInstData.m_owner = comboBox
    winInstData.m_style = GWS_PUSH_BUTTON

    // if listbox tracks, so will this sub control
    if (comboBox.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK

    comboBoxData.dropDownButton = this.gogoGadgetPushButton(comboBox, status | WIN_STATUS_ACTIVE | WIN_STATUS_ENABLED, width - buttonWidth, 0, buttonWidth, height, winInstData, null, true)!
    comboBoxData.dropDownButton.winSetTooltipFunc(comboBox.winGetTooltipFunc())
    comboBoxData.dropDownButton.winSetTooltip(instData.getTooltipText())
    comboBoxData.dropDownButton.setTooltipDelay(comboBox.getTooltipDelay())
    // ----------------------------------------------------------------------
    // Create text entry
    // ----------------------------------------------------------------------
    let statusTextEntry: number
    winInstData.init()

    winInstData.m_owner = comboBox
    winInstData.m_style |= GWS_ENTRY_FIELD
    winInstData.m_textLabelString = 'Entry'
    if (comboBox.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK
    if (comboBoxData.isEditable) {
      statusTextEntry = status
    } else {
      statusTextEntry = status | WIN_STATUS_NO_INPUT // | WIN_STATUS_NO_FOCUS;
      comboBoxData.entryData!.drawTextFromStart = true
    }
    comboBoxData.editBox = this.gogoGadgetTextEntry(comboBox, statusTextEntry, 0, 0, width - buttonWidth, height, winInstData, comboBoxData.entryData!, winInstData.m_font, false)!
    comboBoxData.editBox.winSetTooltipFunc(comboBox.winGetTooltipFunc())
    comboBoxData.editBox.winSetTooltip(instData.getTooltipText())
    comboBoxData.editBox.setTooltipDelay(comboBox.getTooltipDelay())

    comboBoxData.entryData = comboBoxData.editBox.winGetUserData() as _EntryData
    // ----------------------------------------------------------------------
    // Create list box
    // ----------------------------------------------------------------------
    winInstData.init()

    winInstData.m_owner = comboBox
    if (comboBox.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK
    winInstData.m_style |= WIN_STATUS_HIDDEN // a status among the styles: so it is in the C++, and means GWS_HORZ_SLIDER
    winInstData.m_style |= GWS_SCROLL_LISTBOX
    status &= ~WIN_STATUS_IMAGE
    comboBoxData.listBox = this.gogoGadgetListBox(comboBox, status | WIN_STATUS_ABOVE | WIN_STATUS_ONE_LINE, 0, height, width, height, winInstData, comboBoxData.listboxData!, winInstData.m_font, false)!
    comboBoxData.listBox.winHide(true)
    comboBoxData.listboxData = comboBoxData.listBox.winGetUserData() as _ListboxData

    comboBoxData.listBox.winSetTooltipFunc(comboBox.winGetTooltipFunc())
    comboBoxData.listBox.winSetTooltip(instData.getTooltipText())
    comboBoxData.listBox.setTooltipDelay(comboBox.getTooltipDelay())
    GadgetListBoxSetAudioFeedback(comboBoxData.listBox, true)

    // Initialize the ComboBox's variables and the controls with them
    GadgetComboBoxSetIsEditable(comboBox, comboBoxData.isEditable)
    GadgetComboBoxSetMaxChars(comboBox, comboBoxData.maxChars)
    GadgetComboBoxSetMaxDisplay(comboBox, comboBoxData.maxDisplay)

    // Initialize the control's text colors
    let color = comboBox.winGetEnabledTextColor()
    let border = comboBox.winGetEnabledTextBorderColor()
    if (comboBoxData.listBox) comboBoxData.listBox.winSetEnabledTextColors(color, border)
    if (comboBoxData.editBox) comboBoxData.editBox.winSetEnabledTextColors(color, border)

    color = comboBox.winGetDisabledTextColor()
    border = comboBox.winGetDisabledTextBorderColor()
    if (comboBoxData.listBox) comboBoxData.listBox.winSetDisabledTextColors(color, border)
    if (comboBoxData.editBox) comboBoxData.editBox.winSetDisabledTextColors(color, border)

    color = comboBox.winGetHiliteTextColor()
    border = comboBox.winGetHiliteTextBorderColor()
    if (comboBoxData.listBox) comboBoxData.listBox.winSetHiliteTextColors(color, border)
    if (comboBoxData.editBox) comboBoxData.editBox.winSetHiliteTextColors(color, border)

    comboBoxData.dontHide = false

    // assign the default images/colors
    this.assignDefaultGadgetLook(comboBox, defaultFont, defaultVisual)

    return comboBox
  }

  /** Create a progress bar GUI element */
  gogoGadgetProgressBar(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    // we MUST have a progress bar style window to do this
    if (!(instData.getStyle() & GWS_PROGRESS_BAR)) return null

    // create the button window
    const progressBar = this.winCreate(parent, status, x, y, width, height, GadgetProgressBarSystem, instData)
    if (progressBar === null) return null

    // assign draw function
    if (progressBar.winGetStatus() & WIN_STATUS_IMAGE) progressBar.winSetDrawFunc(this.getProgressBarImageDrawFunc())
    else progressBar.winSetDrawFunc(this.getProgressBarDrawFunc())

    // set the owner to the parent, or if no parent it will be itself
    progressBar.winSetOwner(parent)

    // assign the default images/colors
    this.assignDefaultGadgetLook(progressBar, defaultFont, defaultVisual)

    return progressBar
  }

  /** Does all generic window creation, calls appropriate text field create function to set up specific data. It writes to the style of `instData`. */
  gogoGadgetStaticText(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, textData: _TextData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    let textWin: GameWindow | null

    // Static Text can not be a Tab Stop
    instData.m_style &= ~GWS_TAB_STOP

    if (instData.getStyle() & GWS_STATIC_TEXT) textWin = this.winCreate(parent, status, x, y, width, height, GadgetStaticTextSystem, instData)
    else return null

    if (textWin !== null) {
      // set the owner to the parent, or if no parent it will be itself
      textWin.winSetOwner(parent)

      // assign callbacks
      textWin.winSetInputFunc(GadgetStaticTextInput)
      if (textWin.winGetStatus() & WIN_STATUS_IMAGE) textWin.winSetDrawFunc(this.getStaticTextImageDrawFunc())
      else textWin.winSetDrawFunc(this.getStaticTextDrawFunc())

      const data = textData.clone()

      // allocate a display string for the tet
      data.text = G.TheDisplayStringManager!.newDisplayString()!
      // set whether or not we center the wrapped text
      data.text.setWordWrapCentered((instData.getStatus() & WIN_STATUS_WRAP_CENTERED) !== 0)
      // Add the entry field data struct to the window's class data
      textWin.winSetUserData(data)

      // assign the default images/colors
      this.assignDefaultGadgetLook(textWin, defaultFont, defaultVisual)

      // assign text from label
      const text = this.winTextLabelToText(instData.m_textLabelString)
      if (text.length) GadgetStaticTextSetText(textWin, text)
    }

    return textWin
  }

  /** Does all generic window creation, calls appropriate entry field create function to set up specific data. It writes to `entryData`. */
  gogoGadgetTextEntry(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, entryData: _EntryData, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null {
    if (!(instData.getStyle() & GWS_ENTRY_FIELD)) return null

    // create the window
    const entry = this.winCreate(parent, status, x, y, width, height, GadgetTextEntrySystem, instData)
    if (entry === null) return null

    // set owner of this control
    entry.winSetOwner(parent)

    // assign callbacks
    entry.winSetInputFunc(GadgetTextEntryInput)
    if (entry.winGetStatus() & WIN_STATUS_IMAGE) entry.winSetDrawFunc(this.getTextEntryImageDrawFunc())
    else entry.winSetDrawFunc(this.getTextEntryDrawFunc())

    // initialize character positions, legths etc
    if (entryData.text) entryData.charPos = entryData.text.getTextLength() & 0xffff
    else entryData.charPos = 0
    entryData.conCharPos = 0
    entryData.receivedUnichar = false
    if (entryData.maxTextLen >= ENTRY_TEXT_LEN) entryData.maxTextLen = ENTRY_TEXT_LEN

    // allocate entry data and copy over data control
    const data = entryData.clone()

    // allocate new text display string
    data.text = G.TheDisplayStringManager!.newDisplayString()
    data.sText = G.TheDisplayStringManager!.newDisplayString()
    data.constructText = G.TheDisplayStringManager!.newDisplayString()

    // do any real display string copies
    if (entryData.text) data.text!.setText(entryData.text.getText())
    if (entryData.sText) data.sText!.setText(entryData.sText.getText())

    // set data into window
    entry.winSetUserData(data)

    // asian languages get to have list box kanji character completion
    data.constructList = null
    if (LanguageFile.OurLanguage === LanguageID.LANGUAGE_ID_KOREAN || LanguageFile.OurLanguage === LanguageID.LANGUAGE_ID_JAPANESE) {
      // we need to create the construct listbox
      const boxInstData = new WinInstanceData()
      const lData = new _ListboxData()

      // intialize instData
      boxInstData.init()

      // define display region
      lData.listLength = 128
      lData.autoScroll = false
      lData.scrollIfAtEnd = false
      lData.autoPurge = true
      lData.scrollBar = true
      lData.multiSelect = false
      lData.columns = 1
      lData.columnWidth = null

      boxInstData.m_style = GWS_SCROLL_LISTBOX | GWS_MOUSE_TRACK

      data.constructList = this.gogoGadgetListBox(null, WIN_STATUS_ABOVE | WIN_STATUS_HIDDEN | WIN_STATUS_NO_FOCUS | WIN_STATUS_ONE_LINE, 0, height, 110, 119, boxInstData, lData, null, true)

      if (data.constructList === null) {
        this.winDestroy(entry)
        return null
      }
    }

    // assign the default images/colors
    this.assignDefaultGadgetLook(entry, defaultFont, defaultVisual)

    // assign text from label
    const text = this.winTextLabelToText(instData.m_textLabelString)
    if (text.length) GadgetTextEntrySetText(entry, text)

    return entry
  }

  /** Use this method to assign the default images/colors to gadgets as they area created */
  assignDefaultGadgetLook(gadget: GameWindow | null, defaultFont: GameFont | null, assignVisual: boolean): void {
    const {
      red, darkRed, lightRed, green, darkGreen, lightGreen, blue, lightBlue, yellow, gray, darkGray, lightGray, black, white,
      enabledText, enabledTextBorder, disabledText, disabledTextBorder, hiliteText, hiliteTextBorder, imeCompositeText, imeCompositeTextBorder,
    } = (defaultColors ??= makeDefaultColors())

    // sanity
    if (gadget === null) return

    // get instance data
    const instData = gadget.winGetInstanceData()

    // set default font
    if (defaultFont) gadget.winSetFont(defaultFont)
    else gadget.winSetFont(this.findDefaultFont())

    // if we don't want to assign default colors/images get out of here
    if (!assignVisual) return

    // create images for the correct gadget type
    if (instData.getStyle() & GWS_PUSH_BUTTON) {
      // enabled background
      GadgetButtonSetEnabledImage(gadget, this.winFindImage('PushButtonEnabled'))
      GadgetButtonSetEnabledColor(gadget, red)
      GadgetButtonSetEnabledBorderColor(gadget, lightRed)
      // enabled selected button
      GadgetButtonSetEnabledSelectedImage(gadget, this.winFindImage('PushButtonEnabledSelected'))
      GadgetButtonSetEnabledSelectedColor(gadget, yellow)
      GadgetButtonSetEnabledSelectedBorderColor(gadget, white)

      // Disabled background
      GadgetButtonSetDisabledImage(gadget, this.winFindImage('PushButtonDisabled'))
      GadgetButtonSetDisabledColor(gadget, gray)
      GadgetButtonSetDisabledBorderColor(gadget, lightGray)
      // Disabled selected button
      GadgetButtonSetDisabledSelectedImage(gadget, this.winFindImage('PushButtonDisabledSelected'))
      GadgetButtonSetDisabledSelectedColor(gadget, lightGray)
      GadgetButtonSetDisabledSelectedBorderColor(gadget, gray)

      // Hilite background
      GadgetButtonSetHiliteImage(gadget, this.winFindImage('PushButtonHilite'))
      GadgetButtonSetHiliteColor(gadget, green)
      GadgetButtonSetHiliteBorderColor(gadget, darkGreen)
      // Hilite selected button
      GadgetButtonSetHiliteSelectedImage(gadget, this.winFindImage('PushButtonHiliteSelected'))
      GadgetButtonSetHiliteSelectedColor(gadget, yellow)
      GadgetButtonSetHiliteSelectedBorderColor(gadget, white)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)
    } else if (instData.getStyle() & GWS_CHECK_BOX) {
      // enabled background
      GadgetCheckBoxSetEnabledImage(gadget, this.winFindImage('CheckBoxEnabled'))
      GadgetCheckBoxSetEnabledColor(gadget, red)
      GadgetCheckBoxSetEnabledBorderColor(gadget, lightRed)
      // enabled CheckBox unselected
      GadgetCheckBoxSetEnabledUncheckedBoxImage(gadget, this.winFindImage('CheckBoxEnabledBoxUnselected'))
      GadgetCheckBoxSetEnabledUncheckedBoxColor(gadget, WIN_COLOR_UNDEFINED)
      GadgetCheckBoxSetEnabledUncheckedBoxBorderColor(gadget, lightBlue)
      // enabled CheckBox selected
      GadgetCheckBoxSetEnabledCheckedBoxImage(gadget, this.winFindImage('CheckBoxEnabledBoxSelected'))
      GadgetCheckBoxSetEnabledCheckedBoxColor(gadget, blue)
      GadgetCheckBoxSetEnabledCheckedBoxBorderColor(gadget, lightBlue)

      // disabled background
      GadgetCheckBoxSetDisabledImage(gadget, this.winFindImage('CheckBoxDisabled'))
      GadgetCheckBoxSetDisabledColor(gadget, gray)
      GadgetCheckBoxSetDisabledBorderColor(gadget, lightGray)
      // Disabled CheckBox unselected
      GadgetCheckBoxSetDisabledUncheckedBoxImage(gadget, this.winFindImage('CheckBoxDisabledBoxUnselected'))
      GadgetCheckBoxSetDisabledUncheckedBoxColor(gadget, WIN_COLOR_UNDEFINED)
      GadgetCheckBoxSetDisabledUncheckedBoxBorderColor(gadget, lightGray)
      // Disabled CheckBox selected
      GadgetCheckBoxSetDisabledCheckedBoxImage(gadget, this.winFindImage('CheckBoxDisabledBoxSelected'))
      GadgetCheckBoxSetDisabledCheckedBoxColor(gadget, darkGray)
      GadgetCheckBoxSetDisabledCheckedBoxBorderColor(gadget, white)

      // Hilite background
      GadgetCheckBoxSetHiliteImage(gadget, this.winFindImage('CheckBoxHilite'))
      GadgetCheckBoxSetHiliteColor(gadget, green)
      GadgetCheckBoxSetHiliteBorderColor(gadget, lightGreen)
      // Hilite CheckBox unselected
      GadgetCheckBoxSetHiliteUncheckedBoxImage(gadget, this.winFindImage('CheckBoxHiliteBoxUnselected'))
      GadgetCheckBoxSetHiliteUncheckedBoxColor(gadget, WIN_COLOR_UNDEFINED)
      GadgetCheckBoxSetHiliteUncheckedBoxBorderColor(gadget, lightBlue)
      // Hilite CheckBox selected
      GadgetCheckBoxSetHiliteCheckedBoxImage(gadget, this.winFindImage('CheckBoxHiliteBoxSelected'))
      GadgetCheckBoxSetHiliteCheckedBoxColor(gadget, yellow)
      GadgetCheckBoxSetHiliteCheckedBoxBorderColor(gadget, white)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)
    } else if (instData.getStyle() & GWS_RADIO_BUTTON) {
      // enabled background
      GadgetRadioSetEnabledImage(gadget, this.winFindImage('RadioButtonEnabled'))
      GadgetRadioSetEnabledColor(gadget, red)
      GadgetRadioSetEnabledBorderColor(gadget, lightRed)
      // enabled radio unselected
      GadgetRadioSetEnabledUncheckedBoxImage(gadget, this.winFindImage('RadioButtonEnabledBoxUnselected'))
      GadgetRadioSetEnabledUncheckedBoxColor(gadget, darkRed)
      GadgetRadioSetEnabledUncheckedBoxBorderColor(gadget, black)
      // enabled radio selected
      GadgetRadioSetEnabledCheckedBoxImage(gadget, this.winFindImage('RadioButtonEnabledBoxSelected'))
      GadgetRadioSetEnabledCheckedBoxColor(gadget, blue)
      GadgetRadioSetEnabledCheckedBoxBorderColor(gadget, lightBlue)

      // disabled background
      GadgetRadioSetDisabledImage(gadget, this.winFindImage('RadioButtonDisabled'))
      GadgetRadioSetDisabledColor(gadget, gray)
      GadgetRadioSetDisabledBorderColor(gadget, lightGray)
      // Disabled radio unselected
      GadgetRadioSetDisabledUncheckedBoxImage(gadget, this.winFindImage('RadioButtonDisabledBoxUnselected'))
      GadgetRadioSetDisabledUncheckedBoxColor(gadget, gray)
      GadgetRadioSetDisabledUncheckedBoxBorderColor(gadget, lightGray)
      // Disabled radio selected
      GadgetRadioSetDisabledCheckedBoxImage(gadget, this.winFindImage('RadioButtonDisabledBoxSelected'))
      GadgetRadioSetDisabledCheckedBoxColor(gadget, darkGray)
      GadgetRadioSetDisabledCheckedBoxBorderColor(gadget, white)

      // Hilite background
      GadgetRadioSetHiliteImage(gadget, this.winFindImage('RadioButtonHilite'))
      GadgetRadioSetHiliteColor(gadget, green)
      GadgetRadioSetHiliteBorderColor(gadget, lightGreen)
      // Hilite radio unselected
      GadgetRadioSetHiliteUncheckedBoxImage(gadget, this.winFindImage('RadioButtonHiliteBoxUnselected'))
      GadgetRadioSetHiliteUncheckedBoxColor(gadget, darkGreen)
      GadgetRadioSetHiliteUncheckedBoxBorderColor(gadget, lightGreen)
      // Hilite radio selected
      GadgetRadioSetHiliteCheckedBoxImage(gadget, this.winFindImage('RadioButtonHiliteBoxSelected'))
      GadgetRadioSetHiliteCheckedBoxColor(gadget, yellow)
      GadgetRadioSetHiliteCheckedBoxBorderColor(gadget, white)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)
    } else if (instData.getStyle() & GWS_HORZ_SLIDER) {
      // enabled
      GadgetSliderSetEnabledImageLeft(gadget, this.winFindImage('HSliderEnabledLeftEnd'))
      GadgetSliderSetEnabledImageRight(gadget, this.winFindImage('HSliderEnabledRightEnd'))
      GadgetSliderSetEnabledImageCenter(gadget, this.winFindImage('HSliderEnabledRepeatingCenter'))
      GadgetSliderSetEnabledImageSmallCenter(gadget, this.winFindImage('HSliderEnabledSmallRepeatingCenter'))
      GadgetSliderSetEnabledColor(gadget, red)
      GadgetSliderSetEnabledBorderColor(gadget, lightRed)

      // disabled
      GadgetSliderSetDisabledImageLeft(gadget, this.winFindImage('HSliderDisabledLeftEnd'))
      GadgetSliderSetDisabledImageRight(gadget, this.winFindImage('HSliderDisabledRightEnd'))
      GadgetSliderSetDisabledImageCenter(gadget, this.winFindImage('HSliderDisabledRepeatingCenter'))
      GadgetSliderSetDisabledImageSmallCenter(gadget, this.winFindImage('HSliderDisabledSmallRepeatingCenter'))
      GadgetSliderSetDisabledColor(gadget, red)
      GadgetSliderSetDisabledBorderColor(gadget, lightRed)

      // hilite
      GadgetSliderSetHiliteImageLeft(gadget, this.winFindImage('HSliderHiliteLeftEnd'))
      GadgetSliderSetHiliteImageRight(gadget, this.winFindImage('HSliderHiliteRightEnd'))
      GadgetSliderSetHiliteImageCenter(gadget, this.winFindImage('HSliderHiliteRepeatingCenter'))
      GadgetSliderSetHiliteImageSmallCenter(gadget, this.winFindImage('HSliderHiliteSmallRepeatingCenter'))
      GadgetSliderSetHiliteColor(gadget, red)
      GadgetSliderSetHiliteBorderColor(gadget, lightRed)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)

      //
      // set the default colors and images for the slider thumb
      //
      // enabled
      GadgetSliderSetEnabledThumbImage(gadget, this.winFindImage('HSliderThumbEnabled'))
      GadgetSliderSetEnabledThumbColor(gadget, GadgetSliderGetEnabledColor(gadget))
      GadgetSliderSetEnabledThumbBorderColor(gadget, GadgetSliderGetEnabledBorderColor(gadget))
      GadgetSliderSetEnabledSelectedThumbImage(gadget, this.winFindImage('HSliderThumbEnabled'))
      GadgetSliderSetEnabledSelectedThumbColor(gadget, GadgetSliderGetEnabledBorderColor(gadget))
      GadgetSliderSetEnabledSelectedThumbBorderColor(gadget, GadgetSliderGetEnabledColor(gadget))

      // disabled
      GadgetSliderSetDisabledThumbImage(gadget, this.winFindImage('HSliderThumbDisabled'))
      GadgetSliderSetDisabledThumbColor(gadget, GadgetSliderGetDisabledColor(gadget))
      GadgetSliderSetDisabledThumbBorderColor(gadget, GadgetSliderGetDisabledBorderColor(gadget))
      GadgetSliderSetDisabledSelectedThumbImage(gadget, this.winFindImage('HSliderThumbDisabled'))
      GadgetSliderSetDisabledSelectedThumbColor(gadget, GadgetSliderGetDisabledBorderColor(gadget))
      GadgetSliderSetDisabledSelectedThumbBorderColor(gadget, GadgetSliderGetDisabledColor(gadget))

      // hilite
      GadgetSliderSetHiliteThumbImage(gadget, this.winFindImage('HSliderThumbHilite'))
      GadgetSliderSetHiliteThumbColor(gadget, GadgetSliderGetHiliteColor(gadget))
      GadgetSliderSetHiliteThumbBorderColor(gadget, GadgetSliderGetHiliteBorderColor(gadget))
      GadgetSliderSetHiliteSelectedThumbImage(gadget, this.winFindImage('HSliderThumbHiliteSelected'))
      GadgetSliderSetHiliteSelectedThumbColor(gadget, GadgetSliderGetHiliteBorderColor(gadget))
      GadgetSliderSetHiliteSelectedThumbBorderColor(gadget, GadgetSliderGetHiliteColor(gadget))
    } else if (instData.getStyle() & GWS_VERT_SLIDER) {
      // enabled
      GadgetSliderSetEnabledImageTop(gadget, this.winFindImage('VSliderEnabledTopEnd'))
      GadgetSliderSetEnabledImageBottom(gadget, this.winFindImage('VSliderEnabledBottomEnd'))
      GadgetSliderSetEnabledImageCenter(gadget, this.winFindImage('VSliderEnabledRepeatingCenter'))
      GadgetSliderSetEnabledImageSmallCenter(gadget, this.winFindImage('VSliderEnabledSmallRepeatingCenter'))
      GadgetSliderSetEnabledColor(gadget, red)
      GadgetSliderSetEnabledBorderColor(gadget, lightRed)

      // disabled
      GadgetSliderSetDisabledImageTop(gadget, this.winFindImage('VSliderDisabledTopEnd'))
      GadgetSliderSetDisabledImageBottom(gadget, this.winFindImage('VSliderDisabledBottomEnd'))
      GadgetSliderSetDisabledImageCenter(gadget, this.winFindImage('VSliderDisabledRepeatingCenter'))
      GadgetSliderSetDisabledImageSmallCenter(gadget, this.winFindImage('VSliderDisabledSmallRepeatingCenter'))
      GadgetSliderSetDisabledColor(gadget, red)
      GadgetSliderSetDisabledBorderColor(gadget, lightRed)

      // hilite
      GadgetSliderSetHiliteImageTop(gadget, this.winFindImage('VSliderHiliteTopEnd'))
      GadgetSliderSetHiliteImageBottom(gadget, this.winFindImage('VSliderHiliteBottomEnd'))
      GadgetSliderSetHiliteImageCenter(gadget, this.winFindImage('VSliderHiliteRepeatingCenter'))
      GadgetSliderSetHiliteImageSmallCenter(gadget, this.winFindImage('VSliderHiliteSmallRepeatingCenter'))
      GadgetSliderSetHiliteColor(gadget, red)
      GadgetSliderSetHiliteBorderColor(gadget, lightRed)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)

      //
      // set the default colors and images for the slider thumb
      //
      // enabled
      GadgetSliderSetEnabledThumbImage(gadget, this.winFindImage('VSliderThumbEnabled'))
      GadgetSliderSetEnabledThumbColor(gadget, GadgetSliderGetEnabledColor(gadget))
      GadgetSliderSetEnabledThumbBorderColor(gadget, GadgetSliderGetEnabledBorderColor(gadget))
      GadgetSliderSetEnabledSelectedThumbImage(gadget, this.winFindImage('VSliderThumbEnabled'))
      GadgetSliderSetEnabledSelectedThumbColor(gadget, GadgetSliderGetEnabledBorderColor(gadget))
      GadgetSliderSetEnabledSelectedThumbBorderColor(gadget, GadgetSliderGetEnabledColor(gadget))

      // disabled
      GadgetSliderSetDisabledThumbImage(gadget, this.winFindImage('VSliderThumbDisabled'))
      GadgetSliderSetDisabledThumbColor(gadget, GadgetSliderGetDisabledColor(gadget))
      GadgetSliderSetDisabledThumbBorderColor(gadget, GadgetSliderGetDisabledBorderColor(gadget))
      GadgetSliderSetDisabledSelectedThumbImage(gadget, this.winFindImage('VSliderThumbDisabled'))
      GadgetSliderSetDisabledSelectedThumbColor(gadget, GadgetSliderGetDisabledBorderColor(gadget))
      GadgetSliderSetDisabledSelectedThumbBorderColor(gadget, GadgetSliderGetDisabledColor(gadget))

      // hilite
      GadgetSliderSetHiliteThumbImage(gadget, this.winFindImage('VSliderThumbHilite'))
      GadgetSliderSetHiliteThumbColor(gadget, GadgetSliderGetHiliteColor(gadget))
      GadgetSliderSetHiliteThumbBorderColor(gadget, GadgetSliderGetHiliteBorderColor(gadget))
      GadgetSliderSetHiliteSelectedThumbImage(gadget, this.winFindImage('VSliderThumbHiliteSelected'))
      GadgetSliderSetHiliteSelectedThumbColor(gadget, GadgetSliderGetHiliteBorderColor(gadget))
      GadgetSliderSetHiliteSelectedThumbBorderColor(gadget, GadgetSliderGetHiliteColor(gadget))
    } else if (instData.getStyle() & GWS_SCROLL_LISTBOX) {
      const listboxData = gadget.winGetUserData() as _ListboxData

      // set the colors
      GadgetListBoxSetColors(gadget, red, lightRed, yellow, white, gray, lightGray, lightGray, white, green, darkGreen, white, darkGreen)

      // now set the images

      // enabled
      GadgetListBoxSetEnabledImage(gadget, this.winFindImage('ListBoxEnabled'))
      GadgetListBoxSetEnabledSelectedItemImageLeft(gadget, this.winFindImage('ListBoxEnabledSelectedItemLeftEnd'))
      GadgetListBoxSetEnabledSelectedItemImageRight(gadget, this.winFindImage('ListBoxEnabledSelectedItemRightEnd'))
      GadgetListBoxSetEnabledSelectedItemImageCenter(gadget, this.winFindImage('ListBoxEnabledSelectedItemRepeatingCenter'))
      GadgetListBoxSetEnabledSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxEnabledSelectedItemSmallRepeatingCenter'))

      // disabled
      GadgetListBoxSetDisabledImage(gadget, this.winFindImage('ListBoxDisabled'))
      GadgetListBoxSetDisabledSelectedItemImageLeft(gadget, this.winFindImage('ListBoxDisabledSelectedItemLeftEnd'))
      GadgetListBoxSetDisabledSelectedItemImageRight(gadget, this.winFindImage('ListBoxDisabledSelectedItemRightEnd'))
      GadgetListBoxSetDisabledSelectedItemImageCenter(gadget, this.winFindImage('ListBoxDisabledSelectedItemRepeatingCenter'))
      GadgetListBoxSetDisabledSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxDisabledSelectedItemSmallRepeatingCenter'))

      // hilited
      GadgetListBoxSetHiliteImage(gadget, this.winFindImage('ListBoxHilite'))
      GadgetListBoxSetHiliteSelectedItemImageLeft(gadget, this.winFindImage('ListBoxHiliteSelectedItemLeftEnd'))
      GadgetListBoxSetHiliteSelectedItemImageRight(gadget, this.winFindImage('ListBoxHiliteSelectedItemRightEnd'))
      GadgetListBoxSetHiliteSelectedItemImageCenter(gadget, this.winFindImage('ListBoxHiliteSelectedItemRepeatingCenter'))
      GadgetListBoxSetHiliteSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxHiliteSelectedItemSmallRepeatingCenter'))

      // assign default slider colors and images as part of the list box
      const slider = listboxData.slider
      if (slider) {
        const upButton = listboxData.upButton
        const downButton = listboxData.downButton

        // slider and slider thumb

        // enabled
        GadgetSliderSetEnabledImageTop(slider, this.winFindImage('VSliderLargeEnabledTopEnd'))
        GadgetSliderSetEnabledImageBottom(slider, this.winFindImage('VSliderLargeEnabledBottomEnd'))
        GadgetSliderSetEnabledImageCenter(slider, this.winFindImage('VSliderLargeEnabledRepeatingCenter'))
        GadgetSliderSetEnabledImageSmallCenter(slider, this.winFindImage('VSliderLargeEnabledSmallRepeatingCenter'))
        GadgetSliderSetEnabledThumbImage(slider, this.winFindImage('VSliderLargeThumbEnabled'))
        GadgetSliderSetEnabledSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbEnabled'))

        // disabled
        GadgetSliderSetDisabledImageTop(slider, this.winFindImage('VSliderLargeDisabledTopEnd'))
        GadgetSliderSetDisabledImageBottom(slider, this.winFindImage('VSliderLargeDisabledBottomEnd'))
        GadgetSliderSetDisabledImageCenter(slider, this.winFindImage('VSliderLargeDisabledRepeatingCenter'))
        GadgetSliderSetDisabledImageSmallCenter(slider, this.winFindImage('VSliderLargeDisabledSmallRepeatingCenter'))
        GadgetSliderSetDisabledThumbImage(slider, this.winFindImage('VSliderLargeThumbDisabled'))
        GadgetSliderSetDisabledSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbDisabled'))

        // hilite
        GadgetSliderSetHiliteImageTop(slider, this.winFindImage('VSliderLargeHiliteTopEnd'))
        GadgetSliderSetHiliteImageBottom(slider, this.winFindImage('VSliderLargeHiliteBottomEnd'))
        GadgetSliderSetHiliteImageCenter(slider, this.winFindImage('VSliderLargeHiliteRepeatingCenter'))
        GadgetSliderSetHiliteImageSmallCenter(slider, this.winFindImage('VSliderLargeHiliteSmallRepeatingCenter'))
        GadgetSliderSetHiliteThumbImage(slider, this.winFindImage('VSliderLargeThumbHilite'))
        GadgetSliderSetHiliteSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbHilite'))

        // up button

        // enabled
        GadgetButtonSetEnabledImage(upButton, this.winFindImage('VSliderLargeUpButtonEnabled'))
        GadgetButtonSetEnabledSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonEnabled'))

        // disabled
        GadgetButtonSetDisabledImage(upButton, this.winFindImage('VSliderLargeUpButtonDisabled'))
        GadgetButtonSetDisabledSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonDisabled'))

        // hilite
        GadgetButtonSetHiliteImage(upButton, this.winFindImage('VSliderLargeUpButtonHilite'))
        GadgetButtonSetHiliteSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonHiliteSelected'))

        // down button

        // enabled
        GadgetButtonSetEnabledImage(downButton, this.winFindImage('VSliderLargeDownButtonEnabled'))
        GadgetButtonSetEnabledSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonEnabled'))

        // disabled
        GadgetButtonSetDisabledImage(downButton, this.winFindImage('VSliderLargeDownButtonDisabled'))
        GadgetButtonSetDisabledSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonDisabled'))

        // hilite
        GadgetButtonSetHiliteImage(downButton, this.winFindImage('VSliderLargeDownButtonHilite'))
        GadgetButtonSetHiliteSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonHiliteSelected'))
      }
    } else if (instData.getStyle() & GWS_COMBO_BOX) {
      GadgetComboBoxSetColors(gadget, red, lightRed, yellow, white, gray, lightGray, lightGray, white, green, darkGreen, white, darkGreen)

      // enabled
      GadgetComboBoxSetEnabledImage(gadget, this.winFindImage('ListBoxEnabled'))
      GadgetComboBoxSetEnabledSelectedItemImageLeft(gadget, this.winFindImage('ListBoxEnabledSelectedItemLeftEnd'))
      GadgetComboBoxSetEnabledSelectedItemImageRight(gadget, this.winFindImage('ListBoxEnabledSelectedItemRightEnd'))
      GadgetComboBoxSetEnabledSelectedItemImageCenter(gadget, this.winFindImage('ListBoxEnabledSelectedItemRepeatingCenter'))
      GadgetComboBoxSetEnabledSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxEnabledSelectedItemSmallRepeatingCenter'))

      // disabled
      GadgetComboBoxSetDisabledImage(gadget, this.winFindImage('ListBoxDisabled'))
      GadgetComboBoxSetDisabledSelectedItemImageLeft(gadget, this.winFindImage('ListBoxDisabledSelectedItemLeftEnd'))
      GadgetComboBoxSetDisabledSelectedItemImageRight(gadget, this.winFindImage('ListBoxDisabledSelectedItemRightEnd'))
      GadgetComboBoxSetDisabledSelectedItemImageCenter(gadget, this.winFindImage('ListBoxDisabledSelectedItemRepeatingCenter'))
      GadgetComboBoxSetDisabledSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxDisabledSelectedItemSmallRepeatingCenter'))

      // hilited
      GadgetComboBoxSetHiliteImage(gadget, this.winFindImage('ListBoxHilite'))
      GadgetComboBoxSetHiliteSelectedItemImageLeft(gadget, this.winFindImage('ListBoxHiliteSelectedItemLeftEnd'))
      GadgetComboBoxSetHiliteSelectedItemImageRight(gadget, this.winFindImage('ListBoxHiliteSelectedItemRightEnd'))
      GadgetComboBoxSetHiliteSelectedItemImageCenter(gadget, this.winFindImage('ListBoxHiliteSelectedItemRepeatingCenter'))
      GadgetComboBoxSetHiliteSelectedItemImageSmallCenter(gadget, this.winFindImage('ListBoxHiliteSelectedItemSmallRepeatingCenter'))

      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)

      const dropDownButton = GadgetComboBoxGetDropDownButton(gadget)
      if (dropDownButton) {
        // enabled background
        GadgetButtonSetEnabledImage(dropDownButton, this.winFindImage('PushButtonEnabled'))
        // enabled selected button
        GadgetButtonSetEnabledSelectedImage(dropDownButton, this.winFindImage('PushButtonEnabledSelected'))

        // Disabled background
        GadgetButtonSetDisabledImage(dropDownButton, this.winFindImage('PushButtonDisabled'))
        // Disabled selected button
        GadgetButtonSetDisabledSelectedImage(dropDownButton, this.winFindImage('PushButtonDisabledSelected'))

        // Hilite background
        GadgetButtonSetHiliteImage(dropDownButton, this.winFindImage('PushButtonHilite'))
        // Hilite selected button
        GadgetButtonSetHiliteSelectedImage(dropDownButton, this.winFindImage('PushButtonHiliteSelected'))
      }

      const editBox = GadgetComboBoxGetEditBox(gadget)
      if (editBox) {
        // enabled
        GadgetTextEntrySetEnabledImageLeft(editBox, this.winFindImage('TextEntryEnabledLeftEnd'))
        GadgetTextEntrySetEnabledImageRight(editBox, this.winFindImage('TextEntryEnabledRightEnd'))
        GadgetTextEntrySetEnabledImageCenter(editBox, this.winFindImage('TextEntryEnabledRepeatingCenter'))
        GadgetTextEntrySetEnabledImageSmallCenter(editBox, this.winFindImage('TextEntryEnabledSmallRepeatingCenter'))

        // disabled
        GadgetTextEntrySetDisabledImageLeft(editBox, this.winFindImage('TextEntryDisabledLeftEnd'))
        GadgetTextEntrySetDisabledImageRight(editBox, this.winFindImage('TextEntryDisabledRightEnd'))
        GadgetTextEntrySetDisabledImageCenter(editBox, this.winFindImage('TextEntryDisabledRepeatingCenter'))
        GadgetTextEntrySetDisabledImageSmallCenter(editBox, this.winFindImage('TextEntryDisabledSmallRepeatingCenter'))

        // hilited
        GadgetTextEntrySetHiliteImageLeft(editBox, this.winFindImage('TextEntryHiliteLeftEnd'))
        GadgetTextEntrySetHiliteImageRight(editBox, this.winFindImage('TextEntryHiliteRightEnd'))
        GadgetTextEntrySetHiliteImageCenter(editBox, this.winFindImage('TextEntryHiliteRepeatingCenter'))
        GadgetTextEntrySetHiliteImageSmallCenter(editBox, this.winFindImage('TextEntryHiliteSmallRepeatingCenter'))
      }

      const listBox = GadgetComboBoxGetListBox(gadget)
      if (listBox) {
        // now set the images

        // enabled
        GadgetListBoxSetEnabledImage(listBox, this.winFindImage('ListBoxEnabled'))
        GadgetListBoxSetEnabledSelectedItemImageLeft(listBox, this.winFindImage('ListBoxEnabledSelectedItemLeftEnd'))
        GadgetListBoxSetEnabledSelectedItemImageRight(listBox, this.winFindImage('ListBoxEnabledSelectedItemRightEnd'))
        GadgetListBoxSetEnabledSelectedItemImageCenter(listBox, this.winFindImage('ListBoxEnabledSelectedItemRepeatingCenter'))
        GadgetListBoxSetEnabledSelectedItemImageSmallCenter(listBox, this.winFindImage('ListBoxEnabledSelectedItemSmallRepeatingCenter'))

        // disabled
        GadgetListBoxSetDisabledImage(listBox, this.winFindImage('ListBoxDisabled'))
        GadgetListBoxSetDisabledSelectedItemImageLeft(listBox, this.winFindImage('ListBoxDisabledSelectedItemLeftEnd'))
        GadgetListBoxSetDisabledSelectedItemImageRight(listBox, this.winFindImage('ListBoxDisabledSelectedItemRightEnd'))
        GadgetListBoxSetDisabledSelectedItemImageCenter(listBox, this.winFindImage('ListBoxDisabledSelectedItemRepeatingCenter'))
        GadgetListBoxSetDisabledSelectedItemImageSmallCenter(listBox, this.winFindImage('ListBoxDisabledSelectedItemSmallRepeatingCenter'))

        // hilited
        GadgetListBoxSetHiliteImage(listBox, this.winFindImage('ListBoxHilite'))
        GadgetListBoxSetHiliteSelectedItemImageLeft(listBox, this.winFindImage('ListBoxHiliteSelectedItemLeftEnd'))
        GadgetListBoxSetHiliteSelectedItemImageRight(listBox, this.winFindImage('ListBoxHiliteSelectedItemRightEnd'))
        GadgetListBoxSetHiliteSelectedItemImageCenter(listBox, this.winFindImage('ListBoxHiliteSelectedItemRepeatingCenter'))
        GadgetListBoxSetHiliteSelectedItemImageSmallCenter(listBox, this.winFindImage('ListBoxHiliteSelectedItemSmallRepeatingCenter'))

        // assign default slider colors and images as part of the list box
        const slider = GadgetListBoxGetSlider(listBox)
        if (slider) {
          const upButton = GadgetListBoxGetUpButton(listBox)
          const downButton = GadgetListBoxGetDownButton(listBox)

          // slider and slider thumb

          // enabled
          GadgetSliderSetEnabledImageTop(slider, this.winFindImage('VSliderLargeEnabledTopEnd'))
          GadgetSliderSetEnabledImageBottom(slider, this.winFindImage('VSliderLargeEnabledBottomEnd'))
          GadgetSliderSetEnabledImageCenter(slider, this.winFindImage('VSliderLargeEnabledRepeatingCenter'))
          GadgetSliderSetEnabledImageSmallCenter(slider, this.winFindImage('VSliderLargeEnabledSmallRepeatingCenter'))
          GadgetSliderSetEnabledThumbImage(slider, this.winFindImage('VSliderLargeThumbEnabled'))
          GadgetSliderSetEnabledSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbEnabled'))

          // disabled
          GadgetSliderSetDisabledImageTop(slider, this.winFindImage('VSliderLargeDisabledTopEnd'))
          GadgetSliderSetDisabledImageBottom(slider, this.winFindImage('VSliderLargeDisabledBottomEnd'))
          GadgetSliderSetDisabledImageCenter(slider, this.winFindImage('VSliderLargeDisabledRepeatingCenter'))
          GadgetSliderSetDisabledImageSmallCenter(slider, this.winFindImage('VSliderLargeDisabledSmallRepeatingCenter'))
          GadgetSliderSetDisabledThumbImage(slider, this.winFindImage('VSliderLargeThumbDisabled'))
          GadgetSliderSetDisabledSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbDisabled'))

          // hilite
          GadgetSliderSetHiliteImageTop(slider, this.winFindImage('VSliderLargeHiliteTopEnd'))
          GadgetSliderSetHiliteImageBottom(slider, this.winFindImage('VSliderLargeHiliteBottomEnd'))
          GadgetSliderSetHiliteImageCenter(slider, this.winFindImage('VSliderLargeHiliteRepeatingCenter'))
          GadgetSliderSetHiliteImageSmallCenter(slider, this.winFindImage('VSliderLargeHiliteSmallRepeatingCenter'))
          GadgetSliderSetHiliteThumbImage(slider, this.winFindImage('VSliderLargeThumbHilite'))
          GadgetSliderSetHiliteSelectedThumbImage(slider, this.winFindImage('VSliderLargeThumbHilite'))

          // up button

          // enabled
          GadgetButtonSetEnabledImage(upButton, this.winFindImage('VSliderLargeUpButtonEnabled'))
          GadgetButtonSetEnabledSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonEnabled'))

          // disabled
          GadgetButtonSetDisabledImage(upButton, this.winFindImage('VSliderLargeUpButtonDisabled'))
          GadgetButtonSetDisabledSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonDisabled'))

          // hilite
          GadgetButtonSetHiliteImage(upButton, this.winFindImage('VSliderLargeUpButtonHilite'))
          GadgetButtonSetHiliteSelectedImage(upButton, this.winFindImage('VSliderLargeUpButtonHiliteSelected'))

          // down button

          // enabled
          GadgetButtonSetEnabledImage(downButton, this.winFindImage('VSliderLargeDownButtonEnabled'))
          GadgetButtonSetEnabledSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonEnabled'))

          // disabled
          GadgetButtonSetDisabledImage(downButton, this.winFindImage('VSliderLargeDownButtonDisabled'))
          GadgetButtonSetDisabledSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonDisabled'))

          // hilite
          GadgetButtonSetHiliteImage(downButton, this.winFindImage('VSliderLargeDownButtonHilite'))
          GadgetButtonSetHiliteSelectedImage(downButton, this.winFindImage('VSliderLargeDownButtonHiliteSelected'))
        }
      }
    } else if (instData.getStyle() & GWS_PROGRESS_BAR) {
      // enabled
      GadgetProgressBarSetEnabledColor(gadget, red)
      GadgetProgressBarSetEnabledBorderColor(gadget, lightRed)
      GadgetProgressBarSetEnabledImageLeft(gadget, this.winFindImage('ProgressBarEnabledLeftEnd'))
      GadgetProgressBarSetEnabledImageRight(gadget, this.winFindImage('ProgressBarEnabledRightEnd'))
      GadgetProgressBarSetEnabledImageCenter(gadget, this.winFindImage('ProgressBarEnabledRepeatingCenter'))
      GadgetProgressBarSetEnabledImageSmallCenter(gadget, this.winFindImage('ProgressBarEnabledSmallRepeatingCenter'))
      GadgetProgressBarSetEnabledBarColor(gadget, yellow)
      GadgetProgressBarSetEnabledBarBorderColor(gadget, white)
      GadgetProgressBarSetEnabledBarImageLeft(gadget, this.winFindImage('ProgressBarEnabledBarLeftEnd'))
      GadgetProgressBarSetEnabledBarImageRight(gadget, this.winFindImage('ProgressBarEnabledBarRightEnd'))
      GadgetProgressBarSetEnabledBarImageCenter(gadget, this.winFindImage('ProgressBarEnabledBarRepeatingCenter'))
      GadgetProgressBarSetEnabledBarImageSmallCenter(gadget, this.winFindImage('ProgressBarEnabledBarSmallRepeatingCenter'))

      // disabled
      GadgetProgressBarSetDisabledColor(gadget, darkGray)
      GadgetProgressBarSetDisabledBorderColor(gadget, lightGray)
      GadgetProgressBarSetDisabledImageLeft(gadget, this.winFindImage('ProgressBarDisabledLeftEnd'))
      GadgetProgressBarSetDisabledImageRight(gadget, this.winFindImage('ProgressBarDisabledRightEnd'))
      GadgetProgressBarSetDisabledImageCenter(gadget, this.winFindImage('ProgressBarDisabledRepeatingCenter'))
      GadgetProgressBarSetDisabledImageSmallCenter(gadget, this.winFindImage('ProgressBarDisabledSmallRepeatingCenter'))
      GadgetProgressBarSetDisabledBarColor(gadget, lightGray)
      GadgetProgressBarSetDisabledBarBorderColor(gadget, white)
      GadgetProgressBarSetDisabledBarImageLeft(gadget, this.winFindImage('ProgressBarDisabledBarLeftEnd'))
      GadgetProgressBarSetDisabledBarImageRight(gadget, this.winFindImage('ProgressBarDisabledBarRightEnd'))
      GadgetProgressBarSetDisabledBarImageCenter(gadget, this.winFindImage('ProgressBarDisabledBarRepeatingCenter'))
      GadgetProgressBarSetDisabledBarImageSmallCenter(gadget, this.winFindImage('ProgressBarDisabledBarSmallRepeatingCenter'))

      // Hilite
      GadgetProgressBarSetHiliteColor(gadget, green)
      GadgetProgressBarSetHiliteBorderColor(gadget, darkGreen)
      GadgetProgressBarSetHiliteImageLeft(gadget, this.winFindImage('ProgressBarHiliteLeftEnd'))
      GadgetProgressBarSetHiliteImageRight(gadget, this.winFindImage('ProgressBarHiliteRightEnd'))
      GadgetProgressBarSetHiliteImageCenter(gadget, this.winFindImage('ProgressBarHiliteRepeatingCenter'))
      GadgetProgressBarSetHiliteImageSmallCenter(gadget, this.winFindImage('ProgressBarHiliteSmallRepeatingCenter'))
      GadgetProgressBarSetHiliteBarColor(gadget, yellow)
      GadgetProgressBarSetHiliteBarBorderColor(gadget, white)
      GadgetProgressBarSetHiliteBarImageLeft(gadget, this.winFindImage('ProgressBarHiliteBarLeftEnd'))
      GadgetProgressBarSetHiliteBarImageRight(gadget, this.winFindImage('ProgressBarHiliteBarRightEnd'))
      GadgetProgressBarSetHiliteBarImageCenter(gadget, this.winFindImage('ProgressBarHiliteBarRepeatingCenter'))
      GadgetProgressBarSetHiliteBarImageSmallCenter(gadget, this.winFindImage('ProgressBarHiliteBarSmallRepeatingCenter'))
    } else if (instData.getStyle() & GWS_STATIC_TEXT) {
      // enabled
      GadgetStaticTextSetEnabledImage(gadget, this.winFindImage('StaticTextEnabled'))
      GadgetStaticTextSetEnabledColor(gadget, red)
      GadgetStaticTextSetEnabledBorderColor(gadget, lightRed)

      // disabled
      GadgetStaticTextSetDisabledImage(gadget, this.winFindImage('StaticTextDisabled'))
      GadgetStaticTextSetDisabledColor(gadget, darkGray)
      GadgetStaticTextSetDisabledBorderColor(gadget, lightGray)

      // hilite
      GadgetStaticTextSetHiliteImage(gadget, this.winFindImage('StaticTextHilite'))
      GadgetStaticTextSetHiliteColor(gadget, darkGreen)
      GadgetStaticTextSetHiliteBorderColor(gadget, lightGreen)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)
    } else if (instData.getStyle() & GWS_ENTRY_FIELD) {
      // enabled
      GadgetTextEntrySetEnabledImageLeft(gadget, this.winFindImage('TextEntryEnabledLeftEnd'))
      GadgetTextEntrySetEnabledImageRight(gadget, this.winFindImage('TextEntryEnabledRightEnd'))
      GadgetTextEntrySetEnabledImageCenter(gadget, this.winFindImage('TextEntryEnabledRepeatingCenter'))
      GadgetTextEntrySetEnabledImageSmallCenter(gadget, this.winFindImage('TextEntryEnabledSmallRepeatingCenter'))
      GadgetTextEntrySetEnabledColor(gadget, red)
      GadgetTextEntrySetEnabledBorderColor(gadget, lightRed)

      // disabled
      GadgetTextEntrySetDisabledImageLeft(gadget, this.winFindImage('TextEntryDisabledLeftEnd'))
      GadgetTextEntrySetDisabledImageRight(gadget, this.winFindImage('TextEntryDisabledRightEnd'))
      GadgetTextEntrySetDisabledImageCenter(gadget, this.winFindImage('TextEntryDisabledRepeatingCenter'))
      GadgetTextEntrySetDisabledImageSmallCenter(gadget, this.winFindImage('TextEntryDisabledSmallRepeatingCenter'))
      GadgetTextEntrySetDisabledColor(gadget, gray)
      GadgetTextEntrySetDisabledBorderColor(gadget, black)

      // hilited
      GadgetTextEntrySetHiliteImageLeft(gadget, this.winFindImage('TextEntryHiliteLeftEnd'))
      GadgetTextEntrySetHiliteImageRight(gadget, this.winFindImage('TextEntryHiliteRightEnd'))
      GadgetTextEntrySetHiliteImageCenter(gadget, this.winFindImage('TextEntryHiliteRepeatingCenter'))
      GadgetTextEntrySetHiliteImageSmallCenter(gadget, this.winFindImage('TextEntryHiliteSmallRepeatingCenter'))
      GadgetTextEntrySetHiliteColor(gadget, green)
      GadgetTextEntrySetHiliteBorderColor(gadget, darkGreen)

      // set default text colors for the gadget
      gadget.winSetEnabledTextColors(enabledText, enabledTextBorder)
      gadget.winSetDisabledTextColors(disabledText, disabledTextBorder)
      gadget.winSetHiliteTextColors(hiliteText, hiliteTextBorder)
      gadget.winSetIMECompositeTextColors(imeCompositeText, imeCompositeTextBorder)
    }
  }

  /** Given a text label, retreive the real localized text associated with that label */
  winTextLabelToText(label: string): string {
    // sanity
    if (label === '') return ''

    return translate_AsciiString(label)
  }

  /** find the top window at the given coordinates */
  getWindowUnderCursor(x: number, y: number, ignoreEnabled = false): GameWindow | null {
    if (this.m_mouseCaptor) {
      // in what what window within the captured window are we?
      return this.m_mouseCaptor.winPointInChild(x, y, ignoreEnabled)
    }

    if (this.m_grabWindow) {
      // in what what window within the grabbed window are we?
      return this.m_grabWindow.winPointInChild(x, y, ignoreEnabled)
    }

    let window: GameWindow | null = null
    if (this.m_modalHead && this.m_modalHead.window) {
      return this.m_modalHead.window.winPointInChild(x, y, ignoreEnabled)
    } else {
      // search for top-level window which contains pointer
      for (window = this.m_windowList; window; window = window.m_next) {
        if (
          window.m_status & WIN_STATUS_ABOVE && !(window.m_status & WIN_STATUS_HIDDEN) &&
          x >= window.m_region.lo.x && x <= window.m_region.hi.x && y >= window.m_region.lo.y && y <= window.m_region.hi.y
        ) {
          if (window.m_status & WIN_STATUS_ENABLED || ignoreEnabled) {
            // determine which child window the mouse is in
            window = window.winPointInChild(x, y, ignoreEnabled)
            break // exit for
          }
        }
      }

      // check !above, below and hidden
      if (window === null) {
        for (window = this.m_windowList; window; window = window.m_next) {
          if (
            !(window.m_status & (WIN_STATUS_ABOVE | WIN_STATUS_BELOW | WIN_STATUS_HIDDEN)) &&
            x >= window.m_region.lo.x && x <= window.m_region.hi.x && y >= window.m_region.lo.y && y <= window.m_region.hi.y
          ) {
            if (window.m_status & WIN_STATUS_ENABLED || ignoreEnabled) {
              // determine which child window the mouse is in
              window = window.winPointInChild(x, y, ignoreEnabled)
              break // exit for
            }
          }
        }
      }

      // check below and !hidden
      if (window === null) {
        for (window = this.m_windowList; window; window = window.m_next) {
          if (
            window.m_status & WIN_STATUS_BELOW && !(window.m_status & WIN_STATUS_HIDDEN) &&
            x >= window.m_region.lo.x && x <= window.m_region.hi.x && y >= window.m_region.lo.y && y <= window.m_region.hi.y
          ) {
            if (window.m_status & WIN_STATUS_ENABLED || ignoreEnabled) {
              // determine which child window the mouse is in
              window = window.winPointInChild(x, y, ignoreEnabled)
              break // exit for
            }
          }
        }
      }
    }

    if (window) {
      if (window.m_status & WIN_STATUS_NO_INPUT) {
        // this window does not accept input, discard
        window = null
      } else if (ignoreEnabled && !(window.m_status & WIN_STATUS_ENABLED)) {
        window = null
      }
    }

    return window
  }

  /** Just for testing. The C++ returns here too: the windows for testing that stand behind it are never made. */
  initTestGUI(): boolean { return true }

  /** give keyboard focus to the next window in the tab list */
  winNextTab(window: GameWindow | null): void {
    if (this.m_tabList.length === 0 || this.m_modalHead) return

    let it = 0
    while (it !== this.m_tabList.length) {
      if (this.m_tabList[it] === window) {
        it++
        break
      }
      it++
    }
    if (it !== this.m_tabList.length) this.winSetFocus(this.m_tabList[it]!)
    else this.winSetFocus(this.m_tabList[0]!)
    this.winSetLoneWindow(null)
  }

  /** give keyboard focus to the previous window in the tab list */
  winPrevTab(window: GameWindow | null): void {
    if (this.m_tabList.length === 0 || this.m_modalHead) return

    let it = this.m_tabList.length - 1
    while (it !== -1) {
      if (this.m_tabList[it] === window) {
        it--
        break
      }
      it--
    }
    if (it !== -1) this.winSetFocus(this.m_tabList[it]!)
    else this.winSetFocus(this.m_tabList.at(-1)!)
    this.winSetLoneWindow(null)
  }

  /** we have to register a Tab List */
  registerTabList(tabList: readonly GameWindow[]): void { this.m_tabList = tabList.slice() }

  clearTabList(): void { this.m_tabList.length = 0 }

  // GameWindowGlobal.cpp: these are some global functions that every game using this window system must implement for their current technology

  /** draw image, coord are in screen and should be kepth within that box specified */
  winDrawImage(image: Image | null, startX: number, startY: number, endX: number, endY: number, color = -1): void { G.TheDisplay!.drawImage(image, startX, startY, endX, endY, color) }

  /** draw filled rect, coords are absolute screen coords */
  winFillRect(color: number, _width: number, startX: number, startY: number, endX: number, endY: number): void { G.TheDisplay!.drawFillRect(startX, startY, endX - startX, endY - startY, color) }

  /** draw rect outline, coords are absolute screen coords */
  winOpenRect(color: number, width: number, startX: number, startY: number, endX: number, endY: number): void { G.TheDisplay!.drawOpenRect(startX, startY, endX - startX, endY - startY, width, color) }

  /** draw line, coords are absolute screen coords */
  winDrawLine(color: number, width: number, startX: number, startY: number, endX: number, endY: number): void { G.TheDisplay!.drawLine(startX, startY, endX, endY, width, color) }

  /** Given an image name, return an image loc to that image information. */
  winFindImage(name: string): Image | null {
    if (G.TheMappedImageCollection) return G.TheMappedImageCollection.findImageByName(name)

    return null
  }

  /** Given RGBA, make a color */
  winMakeColor(red: number, green: number, blue: number, alpha: number): number { return GameMakeColor(red, green, blue, alpha) }

  /** draw text to the screen. The C++ has nothing here. */
  winFormatText(_font: GameFont | null, _text: string, _color: number, _x: number, _y: number, _width: number, _height: number): void {}

  /** get the extent size of text. The C++ does no more. */
  winGetTextSize(_font: GameFont | null, _text: string, width: Ref<number> | null, height: Ref<number> | null, _maxWidth: number): void {
    if (width) width.value = 0

    if (height) height.value = 0
  }

  /** Return the font height in pixels */
  winFontHeight(font: GameFont | null): number {
    if (font === null) return 0 // the reference has it
    return font.height
  }

  winIsDigit(c: number): number { return GameIsDigit(c) }
  winIsAscii(c: number): number { return GameIsAscii(c) }
  winIsAlNum(c: number): number { return GameIsAlNum(c) }

  winFindFont(fontName: string, pointSize: number, bold: boolean): GameFont | null {
    if (G.TheFontLibrary) return G.TheFontLibrary.getFont(fontName, pointSize, bold)

    return null
  }
}
