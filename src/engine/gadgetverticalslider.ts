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

// Translated to TypeScript and changed: GadgetVerticalSlider.cpp.

import {
  type _SliderData, G, GADGET_SIZE, GadgetGameMessage, type GameWindow, GameWindowMessage, GWS_MOUSE_TRACK, KEY_STATE_DOWN, KeyDefType, type Ref, ref, toInt, WIN_STATE_HILITED, type WindowMsgData,
  WindowMsgHandledType, sizeOfPart,
} from './all.ts'

const { fround } = Math
const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** Handle input for vertical slider */
export function GadgetVerticalSliderInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const s = window.winGetUserData() as _SliderData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, 0)
      }
      break

    case GameWindowMessage.GWM_MOUSE_LEAVING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, 0)
      }
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, mData1)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      break

    case GameWindowMessage.GWM_LEFT_UP: {
      const x = ref(0)
      const y = ref(0)
      const mousey = (mData1 as number) >>> 16
      const sizeX = ref(0)
      const sizeY = ref(0)
      const childSizeX = ref(0)
      const childSizeY = ref(0)
      const childCenterX = ref(0)
      const childCenterY = ref(0)
      const child = window.winGetChild()!

      window.winGetScreenPosition(x, y)
      window.winGetSize(sizeX, sizeY)
      child.winGetSize(childSizeX, childSizeY)
      child.winGetPosition(childCenterX, childCenterY)
      const halfChild = (childSizeY.value / 2) | 0
      childCenterY.value += halfChild

      //
      // when you click on the slider, but not the button, we will jump
      // the slider position up/down by this much
      //
      const pageClickSize = (sizeY.value / 5) | 0

      let clickPos = mousey - y.value
      if (clickPos >= childCenterY.value) {
        clickPos = childCenterY.value + pageClickSize
        if (clickPos > mousey - y.value) clickPos = mousey - y.value
      } else {
        clickPos = childCenterY.value - pageClickSize
        if (clickPos < mousey - y.value) clickPos = mousey - y.value
      }

      // keep pos valid on window
      if (clickPos > y.value + sizeY.value - halfChild) clickPos = y.value + sizeY.value - halfChild
      if (clickPos < halfChild) clickPos = halfChild

      child.winSetPosition(0, clickPos - halfChild)
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GGM_LEFT_DRAG, 0, mData1)
      break
    }

    case GameWindowMessage.GWM_CHAR: {
      const keyDown = ((mData2 as number) & KEY_STATE_DOWN) !== 0
      switch (mData1) {
        case KeyDefType.KEY_UP:
          if (keyDown) {
            if (s.position < s.maxVal - 1) {
              const child = window.winGetChild()!

              s.position += 2
              G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
              // Translate to window coords
              child.winSetPosition(0, toInt(fround(fround(s.maxVal - s.position) * s.numTicks)))
            }
          }
          break

        case KeyDefType.KEY_DOWN:
          if (keyDown) {
            if (s.position > s.minVal + 1) {
              const child = window.winGetChild()!

              s.position -= 2
              G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
              // Translate to window coords
              child.winSetPosition(0, toInt(fround(fround(s.maxVal - s.position) * s.numTicks)))
            }
          }
          break

        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (keyDown) window.winNextTab()
          break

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

/** Handle system messages for vertical slider */
export function GadgetVerticalSliderSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const s = window.winGetUserData() as _SliderData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GBM_SELECTED:
      // tell owner I've finished moving
      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_DONE, window, s.position)
      break

    case GadgetGameMessage.GGM_LEFT_DRAG: {
      const mousey = (mData2 as number) >>> 16
      const x = ref(0)
      const y = ref(0)
      const sizeX = ref(0)
      const sizeY = ref(0)
      const childSizeX = ref(0)
      const childSizeY = ref(0)
      const childCenterX = ref(0)
      const childCenterY = ref(0)
      const child = window.winGetChild()!

      window.winGetScreenPosition(x, y)
      window.winGetSize(sizeX, sizeY)
      child.winGetSize(childSizeX, childSizeY)
      child.winGetScreenPosition(childCenterX, childCenterY)
      const halfChild = (childSizeY.value / 2) | 0
      childCenterY.value = (childCenterY.value + halfChild) | 0

      //
      // ignore drag attempts when the mouse is below or above the slider totally
      // and put the dragging thumb back at the slider pos
      //
      if (mousey > y.value + sizeY.value) {
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GSM_SET_SLIDER, s.minVal, 0)

        // tell owner i moved
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
        break
      } else if (mousey < y.value) {
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GSM_SET_SLIDER, s.maxVal, 0)

        // tell owner i moved
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
        break
      }

      if (childCenterY.value <= y.value + halfChild) {
        child.winSetPosition(0, 0)
        s.position = s.maxVal
      } else if (childCenterY.value >= y.value + sizeY.value - halfChild) {
        child.winSetPosition(0, sizeY.value - childSizeY.value)
        s.position = s.minVal
      } else {
        const delta = childCenterY.value - y.value - halfChild

        // Calc slider position
        s.position = toInt(fround(fround(delta) / s.numTicks))

        if (s.position > s.maxVal) s.position = s.maxVal

        // Invert slider position so that maxval is at the top
        s.position = (s.maxVal - s.position) | 0
      }

      // tell owner i moved
      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
      break
    }

    case GadgetGameMessage.GSM_SET_SLIDER: {
      let newPos = mData1 as number
      const child = window.winGetChild()!

      if (newPos < s.minVal || newPos > s.maxVal) break

      s.position = newPos

      // Translate to window coords. A list that needs no scrolling has an empty range, so numTicks is infinite and 0 times it is no number.
      // The original's cast makes 0 of that, and the reference sets it to 0. toInt would put the thumb at -2147483648.
      newPos = s.maxVal === s.minVal ? 0 : toInt(fround(fround(s.maxVal - newPos) * s.numTicks))

      child.winSetPosition(0, newPos)
      break
    }

    case GadgetGameMessage.GSM_SET_MIN_MAX: {
      const sizeX = ref(0)
      const sizeY = ref(0)
      const child = window.winGetChild()!

      window.winGetSize(sizeX, sizeY)
      s.minVal = mData1 as number
      s.maxVal = mData2 as number
      s.numTicks = fround(fround(sizeY.value - sizeOfPart(GADGET_SIZE)) / fround(s.maxVal - s.minVal))
      s.position = s.minVal

      // Translate to window coords
      const newPos = toInt(fround(fround(s.maxVal - s.minVal) * s.numTicks))

      child.winSetPosition(0, newPos)
      break
    }

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // If we're losing focus
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED
      else instData.m_state |= WIN_STATE_HILITED

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      ;(mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GGM_RESIZED: {
      const width = mData1 as number
      const thumb = window.winGetChild()

      if (thumb) thumb.winSetSize(width, sizeOfPart(GADGET_SIZE))
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
