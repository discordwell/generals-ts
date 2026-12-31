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

// Translated to TypeScript and changed: GadgetHorizontalSlider.cpp.

import {
  type _SliderData, G, GADGET_SIZE, GadgetGameMessage, type GameWindow, GameWindowMessage, GWS_MOUSE_TRACK, GWS_PUSH_BUTTON, HORIZONTAL_SLIDER_THUMB_POSITION, HORIZONTAL_SLIDER_THUMB_WIDTH, KEY_STATE_DOWN,
  KeyDefType, type Ref, ref, toInt, WIN_STATE_HILITED, type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

const { fround } = Math
const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const HALF_THUMB_WIDTH = (HORIZONTAL_SLIDER_THUMB_WIDTH / 2) | 0

/** Handle input for horizontal slider */
export function GadgetHorizontalSliderInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const s = window.winGetUserData() as _SliderData
  const instData = window.winGetInstanceData()
  const size = window.m_size

  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING: {
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, 0)
      }

      const child = window.winGetChild()
      if (child && child.winGetStyle() & GWS_PUSH_BUTTON) child.winGetInstanceData().m_state |= WIN_STATE_HILITED
      break
    }

    case GameWindowMessage.GWM_MOUSE_LEAVING: {
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, 0)
      }

      const child = window.winGetChild()
      if (child && child.winGetStyle() & GWS_PUSH_BUTTON) child.winGetInstanceData().m_state &= ~WIN_STATE_HILITED
      break
    }

    case GameWindowMessage.GWM_LEFT_DRAG:
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, mData1)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      break

    case GameWindowMessage.GWM_LEFT_UP: {
      const x = ref(0)
      const y = ref(0)
      const mousex = (mData1 as number) & 0xffff
      const child = window.winGetChild()!
      const childSizeX = ref(0)
      const childSizeY = ref(0)
      const childCenterX = ref(0)
      const childCenterY = ref(0)

      window.winGetScreenPosition(x, y)
      child.winGetSize(childSizeX, childSizeY)
      child.winGetPosition(childCenterX, childCenterY)
      const halfChild = (childSizeX.value / 2) | 0
      childCenterX.value += halfChild

      //
      // when you click on the slider, but not the button, we will jump
      // the slider position up/down by this much
      //
      const pageClickSize = (size.x / 5) | 0

      let clickPos = mousex - x.value
      if (clickPos >= childCenterX.value) {
        clickPos = childCenterX.value + pageClickSize
        if (clickPos > mousex - x.value) clickPos = mousex - x.value
      } else {
        clickPos = childCenterX.value - pageClickSize
        if (clickPos < mousex - x.value) clickPos = mousex - x.value
      }

      // keep it all valid to the window. The height among the widths is the C++'s.
      if (clickPos > x.value + size.x - halfChild) clickPos = x.value + size.y - halfChild
      if (clickPos < halfChild) clickPos = halfChild

      child.winSetPosition(clickPos - halfChild, HORIZONTAL_SLIDER_THUMB_POSITION)
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GGM_LEFT_DRAG, 0, mData1)
      break
    }

    case GameWindowMessage.GWM_CHAR: {
      const keyDown = ((mData2 as number) & KEY_STATE_DOWN) !== 0
      switch (mData1) {
        case KeyDefType.KEY_RIGHT:
          if (keyDown) {
            if (s.position > s.minVal + 1) {
              const child = window.winGetChild()!

              s.position -= 2
              G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
              // Translate to window coords
              child.winSetPosition(toInt(fround(fround(s.position - s.minVal) * s.numTicks)), HORIZONTAL_SLIDER_THUMB_POSITION)
            }
          }
          break

        case KeyDefType.KEY_LEFT:
          if (keyDown) {
            if (s.position < s.maxVal - 1) {
              const child = window.winGetChild()!

              s.position += 2
              G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
              // Translate to window coords
              child.winSetPosition(toInt(fround(fround(s.position - s.minVal) * s.numTicks)), HORIZONTAL_SLIDER_THUMB_POSITION)
            }
          }
          break

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_TAB:
          if (keyDown) window.winNextTab()
          break

        case KeyDefType.KEY_UP:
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

/** Handle system messages for horizontal slider */
export function GadgetHorizontalSliderSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const s = window.winGetUserData() as _SliderData
  const instData = window.winGetInstanceData()
  const size = window.m_size

  switch (msg) {
    case GadgetGameMessage.GGM_LEFT_DRAG: {
      const mousex = (mData2 as number) & 0xffff
      const x = ref(0)
      const y = ref(0)
      const child = window.winGetChild()!
      const childSizeX = ref(0)
      const childSizeY = ref(0)
      const childCenterX = ref(0)
      const childCenterY = ref(0)
      const childRelativePosX = ref(0)
      const childRelativePosY = ref(0)

      window.winGetScreenPosition(x, y)
      child.winGetSize(childSizeX, childSizeY)
      child.winGetScreenPosition(childCenterX, childCenterY)
      child.winGetPosition(childRelativePosX, childRelativePosY)
      const halfChild = (childSizeX.value / 2) | 0
      childCenterX.value = (childCenterX.value + halfChild) | 0

      //
      // ignore drag attempts when the mouse is right or left of slider totally
      // and put the dragging thumb back at the slider pos
      //
      if (mousex > x.value + size.x - HALF_THUMB_WIDTH) {
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GSM_SET_SLIDER, s.maxVal, 0)

        // tell owner i moved
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
        break
      } else if (mousex < x.value + HALF_THUMB_WIDTH) {
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GSM_SET_SLIDER, s.minVal, 0)

        // tell owner i moved
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GSM_SLIDER_TRACK, window, s.position)
        break
      }

      if (childCenterX.value < x.value + halfChild) {
        child.winSetPosition(0, HORIZONTAL_SLIDER_THUMB_POSITION)
        s.position = s.minVal
      } else if (childCenterX.value >= x.value + size.x - halfChild) {
        child.winSetPosition((toInt(fround(fround(s.maxVal - s.minVal) * s.numTicks)) - HALF_THUMB_WIDTH) | 0, HORIZONTAL_SLIDER_THUMB_POSITION)
        s.position = s.maxVal
      } else {
        const delta = childCenterX.value - x.value - HALF_THUMB_WIDTH

        // Calc slider position
        s.position = (toInt(fround(fround(delta) / s.numTicks)) + s.minVal) | 0

        if (s.position > s.maxVal) s.position = s.maxVal

        if (s.position < s.minVal) s.position = s.minVal

        child.winSetPosition(childRelativePosX.value, HORIZONTAL_SLIDER_THUMB_POSITION)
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

      // Translate to window coords. For an empty range see GadgetVerticalSliderSystem.
      newPos = s.maxVal === s.minVal ? 0 : toInt(fround(fround(newPos - s.minVal) * s.numTicks))

      child.winSetPosition(newPos, HORIZONTAL_SLIDER_THUMB_POSITION)
      break
    }

    case GadgetGameMessage.GSM_SET_MIN_MAX: {
      const child = window.winGetChild()!

      s.minVal = mData1 as number
      s.maxVal = mData2 as number
      s.numTicks = fround(fround(size.x - HORIZONTAL_SLIDER_THUMB_WIDTH) / fround(s.maxVal - s.minVal))
      s.position = s.minVal

      child.winSetPosition(0, HORIZONTAL_SLIDER_THUMB_POSITION)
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
      const height = mData2 as number
      const thumb = window.winGetChild()

      if (thumb) thumb.winSetSize(GADGET_SIZE, height)
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
