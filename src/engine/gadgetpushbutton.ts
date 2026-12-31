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

// Translated to TypeScript and changed: GadgetPushButton.cpp and GadgetPushButton.h.

// PushButton IMAGE/COLOR organization, for each of enabledDrawData, disabledDrawData and hiliteDrawData:
//   [ 0 ] is the background image for the whole control
//   [ 1 ] is the selected button graphic
import {
  AudioEventRTS, G, GWS_HORZ_SLIDER, GWS_MOUSE_TRACK, GadgetGameMessage, type GameWindow, GameWindowMessage, INVERSE_CLOCK, type Image, KEY_STATE_DOWN, KEY_STATE_UP,
  KeyDefType, NORMAL_CLOCK, NO_CLOCK, type Ref, WIN_STATE_HILITED, WIN_STATE_SELECTED, WIN_STATUS_CHECK_LIKE, WIN_STATUS_ON_MOUSE_DOWN, WIN_STATUS_RIGHT_CLICK,
  WindowMsgHandledType, _PushButtonData, ref,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

function buttonTriggersOnMouseDown(window: GameWindow): boolean {
  // Buttons with the on down status set trigger on mouse down. jba. [8/6/2003]
  let onDown = BitTest(window.winGetStatus(), WIN_STATUS_ON_MOUSE_DOWN)

  // Checkboxes always trigger on mouse down. jba [8/6/2003]
  if (BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) onDown = true
  return onDown
}

/** Handle input for push button */
export function GadgetPushButtonInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING: {
      if (BitTest(instData.getStyle(), GWS_MOUSE_TRACK)) {
        instData.m_state |= WIN_STATE_HILITED

        G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, mData1)
      }
      if (window.winGetParent() && BitTest(window.winGetParent()!.winGetStyle(), GWS_HORZ_SLIDER)) {
        const instDataParent = window.winGetParent()!.winGetInstanceData()
        instDataParent.m_state |= WIN_STATE_HILITED
      }
      break
    }

    case GameWindowMessage.GWM_MOUSE_LEAVING: {
      if (BitTest(instData.getStyle(), GWS_MOUSE_TRACK)) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, mData1)
      }

      // if this is not a check-like button, clear any selected state when the move leaves the window area
      if (!BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
        if (BitTest(instData.getState(), WIN_STATE_SELECTED)) instData.m_state &= ~WIN_STATE_SELECTED
      }
      if (window.winGetParent() && BitTest(window.winGetParent()!.winGetStyle(), GWS_HORZ_SLIDER)) {
        const instDataParent = window.winGetParent()!.winGetInstanceData()
        instDataParent.m_state &= ~WIN_STATE_HILITED
      }
      break
    }

    case GameWindowMessage.GWM_LEFT_DRAG:
      G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, mData1)
      break

    case GameWindowMessage.GWM_LEFT_DOWN: {
      const pData = window.winGetUserData() as _PushButtonData | null
      const buttonClick = new AudioEventRTS()
      if (pData && pData.altSound !== '') buttonClick.setEventName(pData.altSound)
      else buttonClick.setEventName('GUIClick')

      if (G.TheAudio) G.TheAudio.addAudioEvent(buttonClick)

      // for 'check-like' buttons we have "dual state", we flip the selected status in that case instead of just turning it on like normal ...
      // also note that selected messages are sent immediately
      if (BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
        if (BitTest(instData.m_state, WIN_STATE_SELECTED)) instData.m_state &= ~WIN_STATE_SELECTED
        else instData.m_state |= WIN_STATE_SELECTED
      } else {
        // just select as normal
        instData.m_state |= WIN_STATE_SELECTED
      }

      if (buttonTriggersOnMouseDown(window)) G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)

      break
    }

    case GameWindowMessage.GWM_LEFT_UP:
      // note check like selected messages aren't sent here ... they are sent on the down press
      if (BitTest(instData.getState(), WIN_STATE_SELECTED) && !BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
        if (!buttonTriggersOnMouseDown(window)) {
          // If it didn't trigger on mouse down, trigger on the mouse up. jba  [8/6/2003]
          G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)
        }

        instData.m_state &= ~WIN_STATE_SELECTED
      } else {
        // this up click was not meant for this button
        return MSG_IGNORED
      }
      break

    case GameWindowMessage.GWM_RIGHT_DOWN: {
      const pData = window.winGetUserData() as _PushButtonData | null
      const buttonClick = new AudioEventRTS()
      if (pData && pData.altSound !== '') buttonClick.setEventName(pData.altSound)
      else buttonClick.setEventName('GUIClick')

      if (BitTest(instData.getStatus(), WIN_STATUS_RIGHT_CLICK)) {
        // Need to be specially marked to care about right mouse events
        if (G.TheAudio) G.TheAudio.addAudioEvent(buttonClick)

        // "dual state" as with the left button
        if (BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
          if (BitTest(instData.m_state, WIN_STATE_SELECTED)) instData.m_state &= ~WIN_STATE_SELECTED
          else instData.m_state |= WIN_STATE_SELECTED

          G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED_RIGHT, window, mData1)
        } else {
          // just select as normal
          instData.m_state |= WIN_STATE_SELECTED
        }
      } else {
        // Else I don't care about right events
        return MSG_IGNORED
      }
      break
    }

    case GameWindowMessage.GWM_RIGHT_UP:
      if (BitTest(instData.getStatus(), WIN_STATUS_RIGHT_CLICK)) {
        // note check like selected messages aren't sent here ... they are sent on the down press
        if (BitTest(instData.getState(), WIN_STATE_SELECTED) && !BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
          G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED_RIGHT, window, mData1)

          instData.m_state &= ~WIN_STATE_SELECTED
        } else {
          // this up click was not meant for this button
          return MSG_IGNORED
        }
      } else {
        // Else I don't care about right events
        return MSG_IGNORED
      }
      break

    case GameWindowMessage.GWM_CHAR:
      switch (mData1) {
        case KeyDefType.KEY_ENTER:
        case KeyDefType.KEY_SPACE:
          if (BitTest(mData2 as number, KEY_STATE_UP)) {
            // note check like selected messages aren't sent here ... they are sent on the down press
            if (BitTest(instData.getState(), WIN_STATE_SELECTED) && !BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
              G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED, window, 0)

              instData.m_state &= ~WIN_STATE_SELECTED
            }
          } else {
            // "dual state" as with the left button
            if (BitTest(window.winGetStatus(), WIN_STATUS_CHECK_LIKE)) {
              if (BitTest(instData.m_state, WIN_STATE_SELECTED)) instData.m_state &= ~WIN_STATE_SELECTED
              else instData.m_state |= WIN_STATE_SELECTED

              G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GBM_SELECTED, window, mData1)
            } else {
              // just select as normal
              instData.m_state |= WIN_STATE_SELECTED
            }
          }
          break

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (BitTest(mData2 as number, KEY_STATE_DOWN)) G.TheWindowManager!.winNextTab(window)
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if (BitTest(mData2 as number, KEY_STATE_DOWN)) G.TheWindowManager!.winPrevTab(window)
          break

        default:
          return MSG_IGNORED
      }
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Handle system messages for push button */
export function GadgetPushButtonSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GGM_SET_LABEL:
      // set text into the win instance text data field
      window.winSetText((mData1 as Ref<string>).value)
      break

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED
      else instData.m_state |= WIN_STATE_HILITED

      G.TheWindowManager!.winSendSystemMsg(instData.getOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      ;(mData2 as Ref<boolean>).value = !!mData1
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the visual status of a button to make it looked checked/unchecked ... DO NOT send any actual button selected messages, this is ONLY VISUAL */
export function GadgetCheckLikeButtonSetVisualCheck(g: GameWindow | null, checked: boolean): void {
  // sanity
  if (g === null) return

  // get instance data
  const instData = g.winGetInstanceData()
  if (instData === null) return

  // sanity, must be a check like button
  if (!BitTest(g.winGetStatus(), WIN_STATUS_CHECK_LIKE)) return

  // set or clear the 'pushed' state
  if (checked) instData.m_state |= WIN_STATE_SELECTED
  else instData.m_state &= ~WIN_STATE_SELECTED
}

export function GadgetCheckLikeButtonIsChecked(g: GameWindow | null): boolean {
  // sanity
  if (g === null) return false

  // get instance data
  const instData = g.winGetInstanceData()
  if (instData === null) return false

  // we just hold this "check like dual state thingie" using the selected state
  return BitTest(instData.m_state, WIN_STATE_SELECTED)
}

export function GadgetButtonEnableCheckLike(g: GameWindow | null, makeCheckLike: boolean, initiallyChecked: boolean): void {
  // sanity
  if (g === null) return

  // get inst data
  const instData = g.winGetInstanceData()
  if (instData === null) return

  // make it check like
  if (makeCheckLike) g.winSetStatus(WIN_STATUS_CHECK_LIKE)
  else g.winClearStatus(WIN_STATUS_CHECK_LIKE)

  // set the initially checked "state"
  if (initiallyChecked) instData.m_state |= WIN_STATE_SELECTED
  else instData.m_state &= ~WIN_STATE_SELECTED
}

/** Set the text for a push button */
export function GadgetButtonSetText(g: GameWindow | null, text: string): void {
  // sanity
  if (g === null) return

  G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GGM_SET_LABEL, ref(text), 0)
}

/** Null without a screen: the reference's dummy windows keep no data. */
export function getNewPushButtonData(): _PushButtonData | null {
  if (G.TheWindowManager!.isDummy()) return null

  const p = new _PushButtonData()
  p.userData = null
  p.drawBorder = false
  p.drawClock = NO_CLOCK
  p.overlayImage = null
  return p
}

function getOrCreatePushButtonData(g: GameWindow): _PushButtonData | null {
  let pData = g.winGetUserData() as _PushButtonData | null
  if (pData === null) {
    pData = getNewPushButtonData()
    if (pData === null) return null

    g.winSetUserData(pData)
  }
  return pData
}

/** Set to draw the special borders in the game */
export function GadgetButtonSetBorder(g: GameWindow | null, color: number, drawBorder = true): void {
  if (g === null) return

  const pData = getOrCreatePushButtonData(g)
  if (pData === null) return

  pData.drawBorder = drawBorder
  pData.colorBorder = color
}

/** Set to draw a rectClock on the button. Darkens the progress */
export function GadgetButtonDrawClock(g: GameWindow | null, percent: number, color: number): void {
  if (g === null) return

  const pData = getOrCreatePushButtonData(g)
  if (pData === null) return

  pData.drawClock = NORMAL_CLOCK
  pData.percentClock = percent
  pData.colorClock = color
}

/** Set to draw an inversed rectClock on the button. Darkens the remaining portion. */
export function GadgetButtonDrawInverseClock(g: GameWindow | null, percent: number, color: number): void {
  if (g === null) return

  const pData = getOrCreatePushButtonData(g)
  if (pData === null) return

  pData.drawClock = INVERSE_CLOCK
  pData.percentClock = percent
  pData.colorClock = color
}

export function GadgetButtonDrawOverlayImage(g: GameWindow | null, image: Image | null): void {
  if (g === null) return

  const pData = getOrCreatePushButtonData(g)
  if (pData === null) return

  pData.overlayImage = image
}

/** Sets random data that the user can contain on the button */
export function GadgetButtonSetData(g: GameWindow | null, data: unknown): void {
  if (g === null) return

  const pData = getOrCreatePushButtonData(g)
  if (pData === null) return

  pData.userData = data
}

/** Gets the random data the user had already set on the button */
export function GadgetButtonGetData(g: GameWindow | null): unknown {
  if (g === null) return null

  const pData = g.winGetUserData() as _PushButtonData | null
  if (!pData) return null
  return pData.userData
}

export function GadgetButtonSetAltSound(g: GameWindow | null, altSound: string): void {
  if (!g) return
  const pData = g.winGetUserData() as _PushButtonData | null
  if (!pData) return
  pData.altSound = altSound
}

export function GadgetButtonSetEnabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(0, image)
  g!.winSetEnabledImage(5, null)
  g!.winSetEnabledImage(6, null)
}

export function GadgetButtonSetEnabledColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledColor(0, color)
}

export function GadgetButtonSetEnabledBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledBorderColor(0, color)
}

export function GadgetButtonSetEnabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(1, image)
  g!.winSetEnabledImage(2, null)
  g!.winSetEnabledImage(3, null)
}

export function GadgetButtonSetEnabledSelectedColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledColor(1, color)
}

export function GadgetButtonSetEnabledSelectedBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledBorderColor(1, color)
}

export function GadgetButtonGetEnabledImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(0)
}

export function GadgetButtonGetEnabledColor(g: GameWindow | null): number {
  return g!.winGetEnabledColor(0)
}

export function GadgetButtonGetEnabledBorderColor(g: GameWindow | null): number {
  return g!.winGetEnabledBorderColor(0)
}

export function GadgetButtonGetEnabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(1)
}

export function GadgetButtonGetEnabledSelectedColor(g: GameWindow | null): number {
  return g!.winGetEnabledColor(1)
}

export function GadgetButtonGetEnabledSelectedBorderColor(g: GameWindow | null): number {
  return g!.winGetEnabledBorderColor(1)
}

export function GadgetButtonSetDisabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(0, image)
  g!.winSetEnabledImage(5, null)
  g!.winSetEnabledImage(6, null)
}

export function GadgetButtonSetDisabledColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledColor(0, color)
}

export function GadgetButtonSetDisabledBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledBorderColor(0, color)
}

export function GadgetButtonSetDisabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(1, image)
  g!.winSetEnabledImage(2, null)
  g!.winSetEnabledImage(3, null)
}

export function GadgetButtonSetDisabledSelectedColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledColor(1, color)
}

export function GadgetButtonSetDisabledSelectedBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledBorderColor(1, color)
}

export function GadgetButtonGetDisabledImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(0)
}

export function GadgetButtonGetDisabledColor(g: GameWindow | null): number {
  return g!.winGetDisabledColor(0)
}

export function GadgetButtonGetDisabledBorderColor(g: GameWindow | null): number {
  return g!.winGetDisabledBorderColor(0)
}

export function GadgetButtonGetDisabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(1)
}

export function GadgetButtonGetDisabledSelectedColor(g: GameWindow | null): number {
  return g!.winGetDisabledColor(1)
}

export function GadgetButtonGetDisabledSelectedBorderColor(g: GameWindow | null): number {
  return g!.winGetDisabledBorderColor(1)
}

export function GadgetButtonSetHiliteImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(0, image)
  g!.winSetEnabledImage(5, null)
  g!.winSetEnabledImage(6, null)
}

export function GadgetButtonSetHiliteColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteColor(0, color)
}

export function GadgetButtonSetHiliteBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteBorderColor(0, color)
}

export function GadgetButtonSetHiliteSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(1, image)
  g!.winSetEnabledImage(2, null)
  g!.winSetEnabledImage(3, null)
}

export function GadgetButtonSetHiliteSelectedColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteColor(1, color)
}

export function GadgetButtonSetHiliteSelectedBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteBorderColor(1, color)
}

export function GadgetButtonGetHiliteImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(0)
}

export function GadgetButtonGetHiliteColor(g: GameWindow | null): number {
  return g!.winGetHiliteColor(0)
}

export function GadgetButtonGetHiliteBorderColor(g: GameWindow | null): number {
  return g!.winGetHiliteBorderColor(0)
}

export function GadgetButtonGetHiliteSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(1)
}

export function GadgetButtonGetHiliteSelectedColor(g: GameWindow | null): number {
  return g!.winGetHiliteColor(1)
}

export function GadgetButtonGetHiliteSelectedBorderColor(g: GameWindow | null): number {
  return g!.winGetHiliteBorderColor(1)
}

export function GadgetButtonGetLeftHiliteSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(1)
}

export function GadgetButtonGetMiddleHiliteSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(3)
}

export function GadgetButtonGetRightHiliteSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(4)
}

export function GadgetButtonGetLeftHiliteImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(0)
}

export function GadgetButtonGetMiddleHiliteImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(5)
}

export function GadgetButtonGetRightHiliteImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(6)
}

export function GadgetButtonSetLeftHiliteSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(1, image)
}

export function GadgetButtonSetMiddleHiliteSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(3, image)
}

export function GadgetButtonSetRightHiliteSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(4, image)
}

export function GadgetButtonSetLeftHiliteImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(0, image)
}

export function GadgetButtonSetMiddleHiliteImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(5, image)
}

export function GadgetButtonSetRightHiliteImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(6, image)
}

export function GadgetButtonGetLeftDisabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(1)
}

export function GadgetButtonGetMiddleDisabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(3)
}

export function GadgetButtonGetRightDisabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(4)
}

export function GadgetButtonGetLeftDisabledImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(0)
}

export function GadgetButtonGetMiddleDisabledImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(5)
}

export function GadgetButtonGetRightDisabledImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(6)
}

export function GadgetButtonSetLeftDisabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(1, image)
}

export function GadgetButtonSetMiddleDisabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(3, image)
}

export function GadgetButtonSetRightDisabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(4, image)
}

export function GadgetButtonSetLeftDisabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(0, image)
}

export function GadgetButtonSetMiddleDisabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(5, image)
}

export function GadgetButtonSetRightDisabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(6, image)
}

export function GadgetButtonGetLeftEnabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(1)
}

export function GadgetButtonGetMiddleEnabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(3)
}

export function GadgetButtonGetRightEnabledSelectedImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(4)
}

export function GadgetButtonGetLeftEnabledImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(0)
}

export function GadgetButtonGetMiddleEnabledImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(5)
}

export function GadgetButtonGetRightEnabledImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(6)
}

export function GadgetButtonSetLeftEnabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(1, image)
}

export function GadgetButtonSetMiddleEnabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(3, image)
}

export function GadgetButtonSetRightEnabledSelectedImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(4, image)
}

export function GadgetButtonSetLeftEnabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(0, image)
}

export function GadgetButtonSetMiddleEnabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(5, image)
}

export function GadgetButtonSetRightEnabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(6, image)
}
