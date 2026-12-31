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

// Translated to TypeScript and changed: GadgetRadioButton.cpp and GadgetRadioButton.h.

import {
  type _RadioButtonData, G, GadgetGameMessage, type GameWindow, GameWindowMessage, GWS_MOUSE_TRACK, GWS_RADIO_BUTTON, type Image, KEY_STATE_DOWN, KeyDefType, type Ref, ref, WIN_STATE_HILITED, WIN_STATE_SELECTED,
  type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** Do the unselect of matching group not including exception window */
function doRadioUnselect(window: GameWindow, group: number, screen: number, except: GameWindow): void {
  //
  // if this is a radio button we have something to consider, but we
  // will ignore the except window
  //
  if (window !== except && window.winGetStyle() & GWS_RADIO_BUTTON) {
    const radioData = window.winGetUserData() as _RadioButtonData

    if (radioData.group === group && radioData.screen === screen) {
      const instData = window.winGetInstanceData()

      instData.m_state &= ~WIN_STATE_SELECTED
    }
  }

  // recursively call on all my children
  for (let child = window.winGetChild(); child; child = child.winGetNext()) doRadioUnselect(child, group, screen, except)
}

/** Go through the entire window system, including child windows and unselect any radio buttons of the specified group, but not the window specified */
function unselectOtherRadioOfGroup(group: number, screen: number, except: GameWindow): void {
  for (let window = G.TheWindowManager!.winGetWindowList(); window; window = window.winGetNext()) doRadioUnselect(window, group, screen, except)
}

/** Handle input for radio button */
export function GadgetRadioButtonInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, mData1)
      }
      break

    case GameWindowMessage.GWM_MOUSE_LEAVING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, mData1)
      }
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, mData1)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      break

    case GameWindowMessage.GWM_LEFT_UP:
      if (!(instData.getState() & WIN_STATE_SELECTED)) {
        const radioData = window.winGetUserData() as _RadioButtonData

        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)

        //
        // unselect any windows in the system (including children) that
        // are radio buttons with this same group and screen ID
        //
        if (radioData.group !== 0) unselectOtherRadioOfGroup(radioData.group, radioData.screen, window)

        // this button is now selected
        instData.m_state |= WIN_STATE_SELECTED
      } else if (!(instData.getState() & WIN_STATE_HILITED)) {
        // this up click was not meant for this button
        return MSG_IGNORED
      }
      break

    case GameWindowMessage.GWM_CHAR: {
      const keyDown = ((mData2 as number) & KEY_STATE_DOWN) !== 0
      switch (mData1) {
        case KeyDefType.KEY_ENTER:
        case KeyDefType.KEY_SPACE:
          if (keyDown) {
            if (!(instData.getState() & WIN_STATE_SELECTED)) {
              const radioData = window.winGetUserData() as _RadioButtonData

              G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)

              //
              // unselect any windows in the system (including children) that
              // are radio buttons with this same group and screen ID
              //
              if (radioData.group !== 0) unselectOtherRadioOfGroup(radioData.group, radioData.screen, window)

              // this button is now selected
              instData.m_state |= WIN_STATE_SELECTED
            }
          }
          break

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (keyDown) window.winNextTab()
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if (keyDown) window.winPrevTab()
          break

        default:
          return MSG_IGNORED
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Handle system messages for radio button */
export function GadgetRadioButtonSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GBM_SET_SELECTION:
      if (!(instData.getState() & WIN_STATE_SELECTED)) {
        // do we want to send a selected message? GadgetRadioSetSelection sends the address of its flag, which is always true: so it is in the C++.
        if (mData1) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_SELECTED, window, 0)

        //
        // unselect any windows in the system (including children) that
        // are radio buttons with this same group and screen ID
        //
        const radioData = window.winGetUserData() as _RadioButtonData
        if (radioData.group !== 0) unselectOtherRadioOfGroup(radioData.group, radioData.screen, window)

        // this button is now selected
        instData.m_state |= WIN_STATE_SELECTED
      }
      break

    case GadgetGameMessage.GGM_SET_LABEL:
      window.winSetText((mData1 as Ref<string>).value)
      break

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      // free radio button user data
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      ;(mData2 as Ref<boolean>).value = true
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the text for the control */
export function GadgetRadioSetText(g: GameWindow | null, text: string): void {
  // sanity
  if (g === null) return

  G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GGM_SET_LABEL, ref(text), 0)
}

/** Set the group number for a radio button, only one radio button of a group can be selected at any given time */
export function GadgetRadioSetGroup(g: GameWindow | null, group: number, screen: number): void {
  const radioData = g!.winGetUserData() as _RadioButtonData

  radioData.group = group
  radioData.screen = screen
}

/** Select the radio button */
export function GadgetRadioSetSelection(g: GameWindow | null, sendMsg: boolean): void {
  // sanity
  if (g === null) return

  G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GBM_SET_SELECTION, ref(sendMsg), 0)
}

// GadgetRadioButton.h

export function GadgetRadioSetEnabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetRadioSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetRadioSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetRadioSetEnabledUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetRadioSetEnabledUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(1, color) }
export function GadgetRadioSetEnabledUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(1, color) }
export function GadgetRadioSetEnabledCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetRadioSetEnabledCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(2, color) }
export function GadgetRadioSetEnabledCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(2, color) }
export function GadgetRadioGetEnabledImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetRadioGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetRadioGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetRadioGetEnabledUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetRadioGetEnabledUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetEnabledColor(1) }
export function GadgetRadioGetEnabledUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(1) }
export function GadgetRadioGetEnabledCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetRadioGetEnabledCheckedBoxColor(g: GameWindow | null): number { return g!.winGetEnabledColor(2) }
export function GadgetRadioGetEnabledCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(2) }
export function GadgetRadioSetDisabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetRadioSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetRadioSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetRadioSetDisabledUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetRadioSetDisabledUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(1, color) }
export function GadgetRadioSetDisabledUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(1, color) }
export function GadgetRadioSetDisabledCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetRadioSetDisabledCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(2, color) }
export function GadgetRadioSetDisabledCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(2, color) }
export function GadgetRadioGetDisabledImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetRadioGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetRadioGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetRadioGetDisabledUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetRadioGetDisabledUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetDisabledColor(1) }
export function GadgetRadioGetDisabledUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(1) }
export function GadgetRadioGetDisabledCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetRadioGetDisabledCheckedBoxColor(g: GameWindow | null): number { return g!.winGetDisabledColor(2) }
export function GadgetRadioGetDisabledCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(2) }
export function GadgetRadioSetHiliteImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetRadioSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetRadioSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetRadioSetHiliteUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetRadioSetHiliteUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(1, color) }
export function GadgetRadioSetHiliteUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(1, color) }
export function GadgetRadioSetHiliteCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetRadioSetHiliteCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(2, color) }
export function GadgetRadioSetHiliteCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(2, color) }
export function GadgetRadioGetHiliteImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetRadioGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetRadioGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetRadioGetHiliteUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetRadioGetHiliteUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetHiliteColor(1) }
export function GadgetRadioGetHiliteUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(1) }
export function GadgetRadioGetHiliteCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetRadioGetHiliteCheckedBoxColor(g: GameWindow | null): number { return g!.winGetHiliteColor(2) }
export function GadgetRadioGetHiliteCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(2) }
export function GadgetRadioGetSelectedImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetRadioGetSelectedUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(4) }
export function GadgetRadioGetSelectedCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(5) }
