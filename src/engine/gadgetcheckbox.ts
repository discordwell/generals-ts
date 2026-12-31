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

// Translated to TypeScript and changed: GadgetCheckBox.cpp and GadgetCheckBox.h.

import {
  G, GadgetGameMessage, type GameWindow, GameWindowMessage, GWS_MOUSE_TRACK, type Image, KEY_STATE_DOWN, KeyDefType, type Ref, ref, WIN_STATE_HILITED, WIN_STATE_SELECTED, type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** Handle input for check box */
export function GadgetCheckBoxInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, mData1)
      }
      break

    case GameWindowMessage.GWM_MOUSE_LEAVING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, mData1)
      }
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, mData1)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      break

    case GameWindowMessage.GWM_LEFT_UP:
      if (!(instData.getState() & WIN_STATE_HILITED)) {
        // this up click was not meant for this button
        return MSG_IGNORED
      }

      // Toggle the check state
      instData.m_state ^= WIN_STATE_SELECTED

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)
      break

    case GameWindowMessage.GWM_RIGHT_DOWN:
      break

    case GameWindowMessage.GWM_RIGHT_UP:
      // Need to be specially marked to care about right mouse events
      if (instData.getState() & WIN_STATE_SELECTED) {
        G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED_RIGHT, window, mData1)

        instData.m_state &= ~WIN_STATE_SELECTED
      } else {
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
            // Toggle the check state
            instData.m_state ^= WIN_STATE_SELECTED

            G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_SELECTED, window, 0)
          }
          break

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (keyDown) G.TheWindowManager!.winNextTab(window)
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if (keyDown) G.TheWindowManager!.winPrevTab(window)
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

/** Handle system messages for check box */
export function GadgetCheckBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GGM_SET_LABEL:
      window.winSetText((mData1 as Ref<string>).value)
      break

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED
      else instData.m_state |= WIN_STATE_HILITED
      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      if (!mData1) (mData2 as Ref<boolean>).value = false
      else (mData2 as Ref<boolean>).value = true
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the text for the control */
export function GadgetCheckBoxSetText(g: GameWindow | null, text: string): void {
  // sanity
  if (g === null) return

  G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GGM_SET_LABEL, ref(text), 0)
}

/** Set the check state for the check box */
export function GadgetCheckBoxSetChecked(g: GameWindow | null, isChecked: boolean): void {
  const instData = g!.winGetInstanceData()
  if (isChecked) instData.m_state |= WIN_STATE_SELECTED
  else instData.m_state &= ~WIN_STATE_SELECTED

  G.TheWindowManager!.winSendSystemMsg(g!.winGetOwner(), GadgetGameMessage.GBM_SELECTED, g, 0)
}

/** Toggle the check state for the check box */
export function GadgetCheckBoxToggle(g: GameWindow | null): void {
  const instData = g!.winGetInstanceData()
  const isChecked = (instData.m_state & WIN_STATE_SELECTED) !== 0
  if (isChecked) instData.m_state &= ~WIN_STATE_SELECTED
  else instData.m_state |= WIN_STATE_SELECTED

  G.TheWindowManager!.winSendSystemMsg(g!.winGetOwner(), GadgetGameMessage.GBM_SELECTED, g, 0)
}

/** Check the check state */
export function GadgetCheckBoxIsChecked(g: GameWindow | null): boolean {
  const instData = g!.winGetInstanceData()
  return (instData.m_state & WIN_STATE_SELECTED) !== 0
}

// GadgetCheckBox.h

export function GadgetCheckBoxSetEnabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetCheckBoxSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetCheckBoxSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetCheckBoxSetEnabledUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetCheckBoxSetEnabledUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(1, color) }
export function GadgetCheckBoxSetEnabledUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(1, color) }
export function GadgetCheckBoxSetEnabledCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetCheckBoxSetEnabledCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(2, color) }
export function GadgetCheckBoxSetEnabledCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(2, color) }
export function GadgetCheckBoxGetEnabledImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetCheckBoxGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetCheckBoxGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetCheckBoxGetEnabledUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetCheckBoxGetEnabledUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetEnabledColor(1) }
export function GadgetCheckBoxGetEnabledUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(1) }
export function GadgetCheckBoxGetEnabledCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetCheckBoxGetEnabledCheckedBoxColor(g: GameWindow | null): number { return g!.winGetEnabledColor(2) }
export function GadgetCheckBoxGetEnabledCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(2) }
export function GadgetCheckBoxSetDisabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetCheckBoxSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetCheckBoxSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetCheckBoxSetDisabledUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetCheckBoxSetDisabledUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(1, color) }
export function GadgetCheckBoxSetDisabledUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(1, color) }
export function GadgetCheckBoxSetDisabledCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetCheckBoxSetDisabledCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(2, color) }
export function GadgetCheckBoxSetDisabledCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(2, color) }
export function GadgetCheckBoxGetDisabledImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetCheckBoxGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetCheckBoxGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetCheckBoxGetDisabledUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetCheckBoxGetDisabledUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetDisabledColor(1) }
export function GadgetCheckBoxGetDisabledUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(1) }
export function GadgetCheckBoxGetDisabledCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetCheckBoxGetDisabledCheckedBoxColor(g: GameWindow | null): number { return g!.winGetDisabledColor(2) }
export function GadgetCheckBoxGetDisabledCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(2) }
export function GadgetCheckBoxSetHiliteImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetCheckBoxSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetCheckBoxSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetCheckBoxSetHiliteUncheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetCheckBoxSetHiliteUncheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(1, color) }
export function GadgetCheckBoxSetHiliteUncheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(1, color) }
export function GadgetCheckBoxSetHiliteCheckedBoxImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetCheckBoxSetHiliteCheckedBoxColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(2, color) }
export function GadgetCheckBoxSetHiliteCheckedBoxBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(2, color) }
export function GadgetCheckBoxGetHiliteImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetCheckBoxGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetCheckBoxGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetCheckBoxGetHiliteUncheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetCheckBoxGetHiliteUncheckedBoxColor(g: GameWindow | null): number { return g!.winGetHiliteColor(1) }
export function GadgetCheckBoxGetHiliteUncheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(1) }
export function GadgetCheckBoxGetHiliteCheckedBoxImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetCheckBoxGetHiliteCheckedBoxColor(g: GameWindow | null): number { return g!.winGetHiliteColor(2) }
export function GadgetCheckBoxGetHiliteCheckedBoxBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(2) }
