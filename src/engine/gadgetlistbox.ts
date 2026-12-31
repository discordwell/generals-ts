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

// Translated to TypeScript and changed: GadgetListBox.cpp and GadgetListBox.h.

import {
  type _ListboxData, _ListEntryCell, _ListEntryRow, _SliderData, AudioEventRTS, Clock, type DisplayString, G, GadgetButtonSetDisabledBorderColor, GadgetButtonSetDisabledColor,
  GadgetButtonSetDisabledSelectedBorderColor, GadgetButtonSetDisabledSelectedColor, GadgetButtonSetEnabledBorderColor, GadgetButtonSetEnabledColor, GadgetButtonSetEnabledSelectedBorderColor,
  GadgetButtonSetEnabledSelectedColor, GadgetButtonSetHiliteBorderColor, GadgetButtonSetHiliteColor, GadgetButtonSetHiliteSelectedBorderColor, GadgetButtonSetHiliteSelectedColor, GadgetGameMessage,
  GadgetSliderGetDisabledBorderColor, GadgetSliderGetDisabledColor, GadgetSliderGetDisabledSelectedThumbBorderColor, GadgetSliderGetDisabledSelectedThumbColor, GadgetSliderGetEnabledBorderColor,
  GadgetSliderGetEnabledColor, GadgetSliderGetEnabledSelectedThumbBorderColor, GadgetSliderGetEnabledSelectedThumbColor, GadgetSliderGetHiliteBorderColor, GadgetSliderGetHiliteColor,
  GadgetSliderGetHiliteSelectedThumbBorderColor, GadgetSliderGetHiliteSelectedThumbColor, GadgetSliderSetDisabledBorderColor, GadgetSliderSetDisabledColor, GadgetSliderSetEnabledBorderColor,
  GadgetSliderSetEnabledColor, GadgetSliderSetHiliteBorderColor, GadgetSliderSetHiliteColor, type GameFont, type GameWindow, GameWindowMessage, GP_DONT_UPDATE, GWS_COMBO_BOX, GWS_MOUSE_TRACK, GWS_PUSH_BUTTON,
  GWS_SCROLL_LISTBOX, GWS_VERT_SLIDER, ICoord2D, type Image, KEY_STATE_DOWN, KEY_STATE_UP, Keyboard_MAX_KEY_STATES, KeyDefType, LISTBOX_IMAGE, LISTBOX_TEXT, type Ref, ref, TEXT_WIDTH_OFFSET, TOTAL_OUTLINE_HEIGHT,
  WIN_STATE_HILITED, WIN_STATUS_ACTIVE, WIN_STATUS_BORDER, WIN_STATUS_ENABLED, WIN_STATUS_HIDDEN, WIN_STATUS_IMAGE, WIN_STATUS_NO_INPUT, WIN_STATUS_ONE_LINE, type WindowMsgData, WindowMsgHandledType,
  WinInstanceData,
} from './all.ts'

const { fround } = Math
const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const toShort = (x: number): number => (x << 16) >> 16
const toByte = (x: number): number => (x << 24) >> 24

export const GadgetListBoxFile = {
  /** GetDoubleClickTime() of Windows, as long as nobody changes it there */
  doubleClickTime: 500,
}

export class _RightClickStruct {
  mouseX = 0
  mouseY = 0
  pos = 0
}

class AddMessageStruct {
  /** The row to add the data to */
  row = 0
  /** The column to add the data to */
  column = 0
  /** a text or an Image */
  data: string | Image | null = null
  /** Can either be set to LISTBOX_TEXT or LISTBOX_IMAGE */
  type = 0
  /** Do we overwrite existing data? */
  overwrite = false
  /** set to -1 if we want the defaults */
  width = 0
  /** set to -1 if we want the defaults */
  height = 0
}

class TextAndColor {
  string = ''
  /** holds a text's color */
  color = 0
}

function doAudioFeedback(window: GameWindow | null): void {
  if (!window) return

  const lData = window.winGetUserData() as _ListboxData | null
  if (!lData) return

  if (lData.audioFeedback) {
    const buttonClick = new AudioEventRTS('GUIComboBoxClick')

    if (G.TheAudio) G.TheAudio.addAudioEvent(buttonClick)
  }
}

const winX = ref(0)
const winY = ref(0)

/**
 * The entry at this height of the screen. If there is none the number where the search ended comes back as ~i, which is below 0.
 * In the C++ this loop stands five times. It leaves x and y of the window in winX and winY.
 */
function findEntryAt(window: GameWindow, list: _ListboxData, y: number): number {
  const instData = window.winGetInstanceData()
  window.winGetScreenPosition(winX, winY)

  // Adjust for title if present
  if (instData.getTextLength()) winY.value += G.TheWindowManager!.winFontHeight(instData.getFont()) + 1

  let i: number
  for (i = 0; ; i++) {
    if (i > 0) if (list.listData![i - 1]!.listHeight > list.displayPos + list.displayHeight) return ~i

    if (i === list.endPos) return ~i

    if (list.listData![i]!.listHeight > y - winY.value + list.displayPos) break
  }
  return i
}

function getListboxEntryBasedOnCoord(window: GameWindow, x: number, y: number, row: Ref<number>, column: Ref<number>): number {
  const list = window.winGetUserData() as _ListboxData
  const at = findEntryAt(window, list, y)
  const pos = at < 0 ? -1 : at

  column.value = -1
  if (at >= 0) {
    let total = 0
    for (let i = 0; i < list.columns; i++) {
      total += list.columnWidth![i]!
      if (x - winX.value < total) {
        column.value = i
        break
      }
    }
  }
  row.value = pos
  return pos
}

export function GadgetListBoxGetEntryBasedOnXY(listbox: GameWindow | null, x: number, y: number, row: Ref<number>, column: Ref<number>): number { return getListboxEntryBasedOnCoord(listbox!, x, y, row, column) }

function getListboxTopEntry(list: _ListboxData): number {
  // determin which entry is at the top of the display area
  for (let entry = 0; ; entry++) {
    // with a full list the C++ reads one row behind the last
    const row = list.listData![entry]
    if (row !== undefined && row.listHeight > list.displayPos) return entry
    if (entry >= list.endPos) return 0
  }
}

function getListboxBottomEntry(list: _ListboxData): number {
  // determin which entry is at the bottom of the display area
  for (let entry = list.endPos - 1; ; entry--) {
    // The reference asks this first. Electronic Arts' code asks last and reads the row in front of the first.
    if (entry < 0) return 0
    const listHeight = list.listData![entry]!.listHeight
    if (listHeight === list.displayPos + list.displayHeight) return entry
    if (listHeight < list.displayPos + list.displayHeight && entry !== list.endPos - 1) return entry + 1
    if (listHeight < list.displayPos + list.displayHeight) return entry
  }
}

/** Remove Selection from a multiple selection list */
function removeSelection(list: _ListboxData, i: number): void {
  const selections = list.selections!
  for (; i < list.listLength - 1; i++) selections[i] = selections[i + 1]!
  // put -1 at end of list just for safety
  selections[list.listLength - 1] = -1
}

/** Update Display List information inlcuding scrollbar */
function adjustDisplay(window: GameWindow, adjustment: number, updateSlider: boolean): void {
  const list = window.winGetUserData() as _ListboxData

  // determin which entry is at the top of the display area
  let entry = getListboxTopEntry(list) + adjustment

  if (entry < 0) entry = 0
  else if (entry >= list.endPos) entry = list.endPos - 1

  if (updateSlider) {
    if (entry > 0) list.displayPos = toShort(list.listData![entry - 1]!.listHeight + 1)
    else list.displayPos = 0
  }
  if (list.slider !== null) {
    const sliderSizeX = ref(0)
    const sliderSizeY = ref(0)
    const sliderChildSizeX = ref(0)
    const sliderChildSizeY = ref(0)

    const sData = list.slider.winGetUserData() as _SliderData
    list.slider.winGetSize(sliderSizeX, sliderSizeY)

    // Take into account that there is a line-drawn outline surrounding listbox
    sData.maxVal = list.totalHeight - (list.displayHeight - TOTAL_OUTLINE_HEIGHT) + 1

    if (sData.maxVal < 0) sData.maxVal = 0

    const child = list.slider.winGetChild()!
    child.winGetSize(sliderChildSizeX, sliderChildSizeY)
    sData.numTicks = fround(fround(sliderSizeY.value - sliderChildSizeY.value) / fround(sData.maxVal))

    if (updateSlider) G.TheWindowManager!.winSendSystemMsg(list.slider, GadgetGameMessage.GSM_SET_SLIDER, sData.maxVal - list.displayPos, 0)
  }
}

/** Compute Total Height and fill in listHeight values */
function computeTotalHeight(window: GameWindow): void {
  let height = 0
  const list = window.winGetUserData() as _ListboxData
  const instData = window.winGetInstanceData()

  for (let i = 0; i < list.endPos; i++) {
    const row = list.listData![i]!
    if (!row.cell) continue
    let tempHeight = 0
    for (let j = 0; j < list.columns; j++) {
      const cell = row.cell[j]!
      let cellHeight = 0
      if (cell.cellType === LISTBOX_TEXT) {
        if (window.winGetStatus() & WIN_STATUS_ONE_LINE) {
          cellHeight = G.TheWindowManager!.winFontHeight(instData.getFont())
        } else {
          const displayString = cell.data as DisplayString | null
          if (displayString) {
            const size = ref(0)
            displayString.getSize(null, size)
            cellHeight = size.value
          }
        }
      } else if (cell.cellType === LISTBOX_IMAGE) {
        if (cell.height > 0) cellHeight = cell.height + 1
        else cellHeight = G.TheWindowManager!.winFontHeight(instData.getFont())
      }
      if (cellHeight > tempHeight) tempHeight = cellHeight
    }
    row.height = toByte(tempHeight)
    height += row.height + 1
    row.listHeight = height
  }

  list.totalHeight = height
  adjustDisplay(window, 0, true)
}

const newCells = (columns: number): _ListEntryCell[] => Array.from({ length: columns }, () => new _ListEntryCell())
const newRows = (length: number): _ListEntryRow[] => Array.from({ length }, () => new _ListEntryRow())

/** Add Images to position and column. Row and Column are both based from starting Position 0 */
function addImageEntry(image: Image | null, color: number, row: number, column: number, window: GameWindow, _overwrite: boolean, width: number, height: number): number {
  const list = window.winGetUserData() as _ListboxData

  if (column >= list.columns || row >= list.listLength) return -1

  // If we want to just add an entry to the bottom, set the defaults
  if (row === -1) {
    row = list.insertPos
    list.insertPos = toShort(list.insertPos + 1)
    list.endPos = toShort(list.endPos + 1)
  }
  if (column === -1) column = 0

  const listRow = list.listData![row]!

  // Check and see if we have allocated cells for that row yet, if not, allocate them
  if (!listRow.cell) listRow.cell = newCells(list.columns)
  const cell = listRow.cell[column]!

  // if we're copying over strings, then lets first deallocate them.
  if (cell.cellType === LISTBOX_TEXT) G.TheDisplayStringManager!.freeDisplayString(cell.data as DisplayString | null)

  // add Image to selected row/cell
  cell.cellType = LISTBOX_IMAGE
  cell.data = image
  cell.color = color
  cell.height = height
  cell.width = width
  computeTotalHeight(window)
  return row
}

/** startingRow will get moved to startingRow+1, etc. This assumes there is space!!!!! */
function moveRowsDown(list: _ListboxData, startingRow: number): number {
  // copy the cells down. With a full list the C++ writes behind the last row.
  for (let i = list.endPos - 1; i >= startingRow; i--) (list.listData![i + 1] ??= new _ListEntryRow()).set(list.listData![i]!)

  list.endPos = toShort(list.endPos + 1)
  list.insertPos = list.endPos

  // remove the display or links to images after the shift
  list.listData![startingRow]!.cell = null
  list.listData![startingRow]!.height = 0
  list.listData![startingRow]!.listHeight = 0

  if (list.multiSelect) {
    let i = 0

    while (list.selections![i]! >= 0) {
      if (startingRow <= list.selections![i]!) list.selections![i]!++

      i++
    }
  } else {
    if (list.selectPos >= startingRow) list.selectPos++
  }

  return 1
}

/** Add and process one string at insertPos */
function addEntry(string: string, color: number, row: number, column: number, window: GameWindow, overwrite: boolean): number {
  const list = window.winGetUserData() as _ListboxData

  // make sure our params are good
  if (column >= list.columns || row >= list.listLength) return -1

  // If we want to just add an entry to the bottom, set the defaults
  if (row === -1) {
    row = list.insertPos
    list.insertPos = toShort(list.insertPos + 1)
    list.endPos = toShort(list.endPos + 1)
  }
  if (column === -1) column = 0

  const width = list.columnWidth![column]! - TEXT_WIDTH_OFFSET

  let rowsAdded = 0
  const listRow = list.listData![row]!

  // Here I've decided to just overright what's in the row, if that's not what we want, change it here
  // Check and see if we have allocated cells for that row yet, if not, allocate them
  if (!listRow.cell) {
    listRow.cell = newCells(list.columns)
    rowsAdded = 1
  } else if (!overwrite) {
    // Shove things down
    moveRowsDown(list, row)
    listRow.cell = newCells(list.columns)
    rowsAdded = 1
  }
  const cell = listRow.cell![column]!

  // add text to selected row/cell
  cell.cellType = LISTBOX_TEXT

  // assign the color to the list data element
  cell.color = color

  // copy text
  if (!cell.data) cell.data = G.TheDisplayStringManager!.newDisplayString()
  const displayString = cell.data as DisplayString
  if (!(window.winGetStatus() & WIN_STATUS_ONE_LINE)) displayString.setWordWrap(width)
  displayString.setText(string)

  // set the font of this listbox entry to the font of the window
  displayString.setFont(window.winGetFont())

  if (overwrite) {
    const oldRowHeight = listRow.height
    let oldTotalHeight = listRow.listHeight
    const size = ref(0)

    if (!oldTotalHeight && row) oldTotalHeight = list.listData![row - 1]!.listHeight
    displayString.getSize(null, size)
    const rowHeight = size.value
    if (rowHeight > oldRowHeight) {
      const totalHeight = oldTotalHeight + (rowHeight - oldRowHeight)
      listRow.height = toByte(rowHeight)
      listRow.listHeight = totalHeight + rowsAdded
      list.totalHeight += rowHeight - oldRowHeight + rowsAdded
      adjustDisplay(window, 0, true)
    }
  } else {
    computeTotalHeight(window)
  }

  return row
}

/** Handle input for list box */
export function GadgetListBoxInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const list = window.winGetUserData() as _ListboxData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_CHAR: {
      const state = mData2 as number
      switch (mData1) {
        case KeyDefType.KEY_ENTER:
        case KeyDefType.KEY_SPACE:
          if (state & KEY_STATE_UP) {
            doAudioFeedback(window)

            G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_DOUBLE_CLICKED, window, list.selectPos)
          }
          break

        case KeyDefType.KEY_DOWN:
          if (state & KEY_STATE_DOWN) {
            if (list.selectPos === -1) {
              list.selectPos = 0
              adjustDisplay(window, 0, true)
            } else if (list.selectPos < list.endPos - 1) {
              list.selectPos++

              for (;;) {
                const cellBottom = list.listData![list.selectPos]!.listHeight
                const cellTop = cellBottom - list.listData![list.selectPos]!.height

                const displayTop = list.displayPos
                const displayBottom = list.displayPos + list.displayHeight - 1 // account for the border

                if (cellTop < displayTop) {
                  adjustDisplay(window, -1, true)
                } else if (cellBottom < displayBottom) {
                  adjustDisplay(window, 0, true)
                  break
                } else {
                  adjustDisplay(window, 1, true)
                }
              }
            }

            G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
          }
          break

        case KeyDefType.KEY_UP:
          if (state & KEY_STATE_DOWN) {
            if (list.selectPos === -1) {
              list.selectPos = 0
              adjustDisplay(window, 0, true)
            } else if (list.selectPos > 0) {
              list.selectPos--

              for (;;) {
                const row = list.listData![list.selectPos]!
                if (row.listHeight - row.height < list.displayPos) {
                  list.displayPos = toShort(row.listHeight + 1)
                  adjustDisplay(window, -1, true)
                } else if (row.listHeight > list.displayPos + list.displayHeight) {
                  list.displayPos = toShort(row.listHeight - list.displayHeight)
                  adjustDisplay(window, 1, true)
                } else {
                  adjustDisplay(window, 0, true)
                  break
                }
              }
            }

            G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
          }
          break

        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (state & KEY_STATE_DOWN) G.TheWindowManager!.winNextTab(window)
          break

        case KeyDefType.KEY_LEFT:
          if (state & KEY_STATE_DOWN) G.TheWindowManager!.winPrevTab(window)
          break

        default: {
          let foundIt = false
          if (state & KEY_STATE_DOWN) {
            // set the position to start looking for the line of text with this character
            let position = list.selectPos

            // only search the max number of times so that we're not looping over and over
            for (let i = 0; i < list.endPos; ++i) {
              // start at the next position
              ++position
              // if we've reached the end of the list, start at the beginning
              if (position >= list.endPos) position = 0

              let cell: _ListEntryCell | null = null
              // go through the columns until we find a column with text
              const cells = list.listData![position]!.cell
              for (let j = 0; j < list.columns; ++j) {
                cell = cells ? cells[j]! : null
                if (cell && cell.cellType === LISTBOX_TEXT && cell.data) break
              }
              if (!cell || cell.cellType !== LISTBOX_TEXT) continue
              const dString = cell.data as DisplayString | null
              if (!dString) continue
              const text = dString.getText()
              const first = text.length ? text.charCodeAt(0) : 0
              for (let j = 0; j < Keyboard_MAX_KEY_STATES; ++j) {
                if (first === G.TheKeyboard!.getPrintableKey(mData1 as number, j)) {
                  list.selectPos = position

                  const prevPos = getListboxTopEntry(list)
                  adjustDisplay(window, position - prevPos, true)

                  foundIt = true
                  break
                }
              }
              if (foundIt) {
                doAudioFeedback(window)
                break
              }
            }
          }
          if (!foundIt) return MSG_IGNORED
        }
      }
      break
    }

    case GameWindowMessage.GWM_WHEEL_DOWN:
      if (list.endPos <= 0) break
      if (list.listData![list.endPos - 1]!.listHeight > list.displayHeight + list.displayPos) adjustDisplay(window, 1, true)
      break

    case GameWindowMessage.GWM_WHEEL_UP:
      if (list.endPos <= 0) break
      adjustDisplay(window, -1, true)
      break

    case GameWindowMessage.GWM_LEFT_UP: {
      G.TheWindowManager!.winSetFocus(window)
      const mousey = (mData1 as number) >>> 16
      const oldPos = list.selectPos

      const at = findEntryAt(window, list, mousey)
      const i = at < 0 ? ~at : at
      list.selectPos = at < 0 ? -1 : -2

      if ((list.doubleClickTime + GadgetListBoxFile.doubleClickTime) >>> 0 > Clock.timeGetTime() && (i === oldPos || (oldPos === -1 && i >= 0 && i < list.endPos))) {
        let temp: number
        list.doubleClickTime = 0
        if (oldPos === -1) temp = i
        else temp = oldPos
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_DOUBLE_CLICKED, window, temp)
      }

      if (i === oldPos && !list.forceSelect) list.selectPos = -1

      if (list.selectPos === -2 && i < list.endPos) list.selectPos = i

      if (list.selectPos < 0 && list.forceSelect) list.selectPos = oldPos

      list.doubleClickTime = Clock.timeGetTime()

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
      break
    }

    case GameWindowMessage.GWM_RIGHT_DOWN:
      doAudioFeedback(window)
      break // if we're in game, we want to eat this message because we're right clicking on a listbox

    case GameWindowMessage.GWM_RIGHT_UP:
      rightClick(window, list, mData1 as number)
      break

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
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, 0)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      doAudioFeedback(window)

      // we want to eat the down... so we may receive the up.
      return MSG_HANDLED

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** GWM_RIGHT_UP of both kinds of list box */
function rightClick(window: GameWindow, list: _ListboxData, mData1: number): void {
  G.TheWindowManager!.winSetFocus(window)
  const mousex = mData1 & 0xffff
  const mousey = mData1 >>> 16
  const rc = new _RightClickStruct()

  const at = findEntryAt(window, list, mousey)

  rc.pos = at < 0 ? -1 : at
  rc.mouseX = mousex
  rc.mouseY = mousey
  G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_RIGHT_CLICKED, window, rc)
}

/** Handle input for multiple selection list box */
export function GadgetListBoxMultiInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const list = window.winGetUserData() as _ListboxData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_CHAR:
      switch (mData1) {
        case KeyDefType.KEY_TAB:
          if ((mData2 as number) & KEY_STATE_DOWN) window.winNextTab()
          break

        default:
          return MSG_IGNORED
      }
      break

    case GameWindowMessage.GWM_LEFT_UP: {
      G.TheWindowManager!.winSetFocus(window)
      const mousey = (mData1 as number) >>> 16
      let removed = false

      const at = findEntryAt(window, list, mousey)
      const selectPos = at < 0 ? -1 : at

      const selections = list.selections!
      let i = 0
      while (selections[i]! >= 0) {
        if (selections[i] === selectPos) {
          removeSelection(list, i)
          removed = true
          break
        }

        i++
      }

      if (!removed) {
        selections[i] = selectPos
        selections[i + 1] = -1
      }

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, selectPos)
      break
    }

    case GameWindowMessage.GWM_RIGHT_UP:
      rightClick(window, list, mData1 as number)
      break

    case GameWindowMessage.GWM_WHEEL_DOWN:
      // Simulate the down button if it exists
      if (list.downButton) {
        if (list.displayPos + list.displayHeight <= list.totalHeight) adjustDisplay(window, 1, true)
      }
      break

    case GameWindowMessage.GWM_WHEEL_UP:
      // Simulate the up button if it exists
      if (list.upButton) {
        if (list.displayPos > 0) adjustDisplay(window, -1, true)
      }
      break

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
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, 0)
      break

    case GameWindowMessage.GWM_LEFT_DOWN:
      doAudioFeedback(window)

      // we want to eat the down... so we may receive the up.
      return MSG_HANDLED

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Handle system messages for list box */
export function GadgetListBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const list = window.winGetUserData() as _ListboxData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GGM_SET_LABEL:
      instData.setText((mData1 as Ref<string>).value)
      break

    case GadgetGameMessage.GLM_GET_TEXT: {
      const pos = mData1 as ICoord2D
      const tAndC = mData2 as TextAndColor
      if (pos.x >= list.columns || pos.y >= list.listLength || list.listData![pos.y]!.cell![pos.x]!.cellType !== LISTBOX_TEXT) {
        tAndC.string = ''
        tAndC.color = 0
      } else {
        tAndC.string = (list.listData![pos.y]!.cell![pos.x]!.data as DisplayString).getText()
        tAndC.color = list.listData![pos.y]!.cell![pos.x]!.color
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED:
    case GadgetGameMessage.GGM_LEFT_DRAG:
      // See if the up button was selected
      if (mData1 === list.upButton) {
        if (list.displayPos > 0) adjustDisplay(window, -1, true)
      } else if (mData1 === list.downButton) {
        if (list.displayPos + list.displayHeight <= list.totalHeight) adjustDisplay(window, 1, true)
      }
      break

    case GadgetGameMessage.GLM_DEL_ALL: {
      //
      // Reset the listbox by freeing all the display string stuff and setting
      // everything else to zero
      //
      // Loop through and destroy any display strings we've allocated that aren't used
      for (let i = 0; i < list.listLength; i++) freeCells(list, list.listData![i]!)
      // zero out the header structure
      for (let i = 0; i < list.listLength; i++) {
        list.listData![i]!.listHeight = 0
        list.listData![i]!.height = 0
      }

      if (mData1 !== GP_DONT_UPDATE) list.displayPos = 0

      if (list.multiSelect) list.selections!.fill(-1)
      else list.selectPos = -1

      list.insertPos = 0
      list.endPos = 0

      list.totalHeight = 0

      adjustDisplay(window, 0, true)
      break
    }

    case GadgetGameMessage.GLM_DEL_ENTRY: {
      const entry = mData1 as number

      if (list.endPos <= entry) break

      const cells = list.listData![entry]!.cell
      if (cells) {
        // the C++ goes one column too far
        for (let i = 0; i < list.columns; i++) {
          if (cells[i]!.cellType === LISTBOX_TEXT && cells[i]!.data) G.TheDisplayStringManager!.freeDisplayString(cells[i]!.data as DisplayString)
          cells[i]!.data = null
          cells[i]!.userData = null
        }
      }
      list.listData![entry]!.cell = null
      // The row behind the last keeps its cells and shares them with the last from now on, until something is written there: so it is in the C++.
      for (let i = entry; i < list.endPos - 1; i++) list.listData![i]!.set(list.listData![i + 1]!)
      list.endPos--
      list.insertPos = list.endPos

      if (list.multiSelect) {
        const selections = list.selections!
        let i = 0

        while (selections[i]! >= 0) {
          if (entry < selections[i]!) selections[i]!--
          else if (entry === selections[i]) {
            removeSelection(list, i)
            i-- // compensate for lost entry
          }

          i++
        }
      } else {
        if (entry < list.selectPos) list.selectPos--
        else if (entry === list.selectPos) list.selectPos = -1
      }

      computeTotalHeight(window)
      break
    }

    case GadgetGameMessage.GLM_ADD_ENTRY: {
      let success = true
      let addedIndex = -1
      const addInfo = mData1 as AddMessageStruct
      if (addInfo.row >= list.insertPos) addInfo.row = -1

      let row = addInfo.row
      // Special case, we're just appending and we've reached the end.
      if (addInfo.row === -1 && list.insertPos === list.listLength) {
        row = list.insertPos
        // Check to see if we've filled our buffer and need to scroll the window
        if (list.autoPurge) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GLM_SCROLL_BUFFER, 1, 0)
        else success = false
      } else if (addInfo.row !== -1 && !addInfo.overwrite && list.insertPos === list.listLength) {
        // We're inserting into the middle with no space - see if we can scroll the window
        if (list.autoPurge) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GLM_SCROLL_BUFFER, 1, 0)
        else success = false
      }

      if (success) {
        if (addInfo.type === LISTBOX_TEXT) {
          addedIndex = addEntry(addInfo.data as string, mData2 as number, addInfo.row, addInfo.column, window, addInfo.overwrite)
        } else if (addInfo.type === LISTBOX_IMAGE) {
          addedIndex = addImageEntry(addInfo.data as Image | null, mData2 as number, addInfo.row, addInfo.column, window, addInfo.overwrite, addInfo.width, addInfo.height)
        } else success = false
      }

      if (success) {
        if (list.autoScroll) {
          for (;;) {
            // If off bottom of screen, scroll and try again.
            // we use -1 because insertPos was increased in addEntry
            if (row === -1) {
              if (list.listData![list.insertPos - 1]!.listHeight >= list.displayPos + list.displayHeight) adjustDisplay(window, 1, true)
              else break
            } else {
              // After a full list has lost its first row, the C++ reads one row behind the last here. Nobody has set that: 0.
              if ((list.listData![row]?.listHeight ?? 0) >= list.displayPos + list.displayHeight) adjustDisplay(window, 1, true)
              else break
            }
          }
        }

        if (list.multiSelect) {
          const selections = list.selections!
          let i = 0

          while (selections[i]! >= 0) {
            if ((row = selections[i]!) !== 0) selections[i] = -1

            i++
          }
        } else {
          if (row === list.selectPos) list.selectPos = -1
        }
      }

      return addedIndex as WindowMsgHandledType
    }

    case GadgetGameMessage.GLM_TOGGLE_MULTI_SELECTION: {
      const entry = mData1 as number
      if (entry < 0) {
        // a negative number will purge the entire list.
        if (list.multiSelect) list.selections!.fill(-1)
        break
      }

      // if there is no cells we shouldn't be selecting this entry
      if (!list.listData![entry]!.cell) break

      if (list.multiSelect) {
        const selections = list.selections!
        let i = 0
        let removed = false

        while (selections[i]! >= 0) {
          if (selections[i] === entry) {
            removeSelection(list, i)
            removed = true
            break
          }

          i++
        }

        if (!removed) {
          selections[i] = entry
          selections[i + 1] = -1
        }
      }
      break
    }

    case GadgetGameMessage.GLM_SET_SELECTION: {
      const selectList = mData1 as readonly number[]
      const selectCount = mData2 as number

      if (selectList[0]! < 0 || list.listLength <= selectList[0]!) {
        if (list.multiSelect) list.selections!.fill(-1)
        else list.selectPos = -1

        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
        break
      }

      if (list.multiSelect) {
        // forced selections override the entire selection list.
        let i: number
        for (i = 0; i < selectCount && i < list.endPos; ++i) {
          // don't select off the end
          if (list.listLength <= selectList[i]!) break

          // if there is no cells we shouldn't be selecting this entry
          if (!list.listData![selectList[i]!]!.cell) break
          list.selections![i] = selectList[i]!
        }
        list.selections![i] = -1
      } else {
        // if there is no cells we shouldn't be selecting this entry
        if (!list.listData![selectList[0]!]!.cell) break

        list.selectPos = selectList[0]!
        const parent = window.winGetParent()
        if (parent && parent.winGetStyle() & GWS_COMBO_BOX) {
          G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
          break
        }

        if (list.listData![list.selectPos]!.listHeight < list.displayPos) {
          G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GLM_UPDATE_DISPLAY, list.selectPos, 0)
        } else if (list.listData![list.selectPos]!.listHeight > list.displayPos + list.displayHeight) {
          if (list.selectPos > 0) list.displayPos = toShort(list.listData![list.selectPos]!.listHeight - list.displayHeight)
          else list.displayPos = 0

          adjustDisplay(window, 0, true)
        }
      }

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GLM_SELECTED, window, list.selectPos)
      break
    }

    case GadgetGameMessage.GLM_SCROLL_BUFFER: {
      const count = mData1 as number
      if (list.endPos < count) break

      //
      // scroll buffer literally scrolls the entire list data buffer
      // up one entry, effectively removing the top entry.
      //
      // Loop through and remove all the entries from the top up until we reach
      // the position mData1 contains
      for (let i = 0; i < count; i++) {
        const cells = list.listData![i]!.cell
        if (cells)
          for (let j = 0; j < list.columns; j++) {
            const cell = cells[j]!
            if (cell.cellType === LISTBOX_TEXT && cell.data) G.TheDisplayStringManager!.freeDisplayString(cell.data as DisplayString)
            cell.data = null
            cell.userData = null
            cell.color = 0
            cell.cellType = 0
          }
        list.listData![i]!.cell = null
      }

      // copy the cells up
      for (let i = 0; i < list.endPos - count; i++) list.listData![i]!.set(list.listData![count + i]!)
      list.endPos = toShort(list.endPos - count)
      list.insertPos = list.endPos

      // remove the display or links to images after the shift
      for (let i = 0; i < count; i++) list.listData![list.endPos + i]!.cell = null

      if (list.multiSelect) {
        const selections = list.selections!
        let i = 0

        while (selections[i]! >= 0) {
          if (count >= selections[i]!) selections[i]! -= count
          else {
            removeSelection(list, i)
            i-- // compensate for lost entry
          }

          i++
        }
      } else {
        if (list.selectPos > 0) list.selectPos -= count
      }

      if (list.displayPos > 0) adjustDisplay(window, -count, true)

      computeTotalHeight(window)
      break
    }

    case GadgetGameMessage.GLM_GET_SELECTION:
      if (list.multiSelect) (mData2 as Ref<number[]>).value = list.selections!
      else (mData2 as Ref<number>).value = list.selectPos
      break

    case GadgetGameMessage.GLM_SET_UP_BUTTON:
      list.upButton = mData1 as GameWindow
      break

    case GadgetGameMessage.GLM_SET_DOWN_BUTTON:
      list.downButton = mData1 as GameWindow
      break

    case GadgetGameMessage.GLM_SET_SLIDER:
      list.slider = mData1 as GameWindow
      break

    case GameWindowMessage.GWM_CREATE:
      break

    case GadgetGameMessage.GGM_RESIZED: {
      const width = mData1 as number
      const height = mData2 as number
      const downSizeX = ref(0)
      const downSizeY = ref(0)
      const upSizeX = ref(0)
      const upSizeY = ref(0)
      const sliderSizeX = ref(0)
      const sliderSizeY = ref(0)

      // get needed window sizes
      if (list.downButton) list.downButton.winGetSize(downSizeX, downSizeY)
      if (list.upButton) list.upButton.winGetSize(upSizeX, upSizeY)
      if (list.slider) list.slider.winGetSize(sliderSizeX, sliderSizeY)

      if (list.upButton) list.upButton.winSetPosition(width - upSizeX.value - 2, 2)
      if (list.downButton) list.downButton.winSetPosition(width - downSizeX.value - 2, height - downSizeY.value - 2)
      if (list.slider) {
        list.slider.winSetSize(sliderSizeX.value, height - 2 * upSizeY.value - 6)
        list.slider.winSetPosition(width - sliderSizeX.value - 2, upSizeY.value + 3)
      }
      list.displayHeight = toShort(height)
      // store display height
      if (instData.getTextLength()) list.displayHeight = toShort(list.displayHeight - G.TheWindowManager!.winFontHeight(instData.getFont()))

      //
      // Setup listbox Columns
      //
      if (list.columns === 1) {
        list.columnWidth![0] = width
        if (list.slider) {
          list.slider.winGetSize(sliderSizeX, sliderSizeY)
          list.columnWidth![0]! -= sliderSizeX.value
        }
      } else {
        if (!list.columnWidthPercentage) break
        if (!list.columnWidth) break

        let totalWidth = width
        if (list.slider) {
          list.slider.winGetSize(sliderSizeX, sliderSizeY)
          totalWidth -= sliderSizeX.value
        }
        for (let i = 0; i < list.columns; i++) list.columnWidth[i] = ((list.columnWidthPercentage[i]! * totalWidth) / 100) | 0
      }
      // reset the total height
      computeTotalHeight(window)
      break
    }

    case GadgetGameMessage.GLM_UPDATE_DISPLAY: {
      const entry = mData1 as number
      // set the display to the top of a specific entry
      // which is the previous listHeight + 1
      if (entry > 0) list.displayPos = toShort(list.listData![entry - 1]!.listHeight + 1)
      else list.displayPos = 0

      if (list.displayPos + list.displayHeight >= list.totalHeight) list.displayPos = toShort(list.totalHeight - list.displayHeight)

      adjustDisplay(window, 0, true)
      break
    }

    case GameWindowMessage.GWM_DESTROY:
      // Loop through and destroy any display strings we've allocated
      for (let i = 0; i < list.listLength; i++) freeCells(list, list.listData![i]!)

      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // If we're losing focus
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED
      else instData.m_state |= WIN_STATE_HILITED

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      ;(mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GSM_SLIDER_TRACK: {
      const sData = list.slider!.winGetUserData() as _SliderData

      list.displayPos = toShort(sData.maxVal - (mData2 as number))
      if (list.displayPos > list.totalHeight - list.displayHeight + 1) list.displayPos = toShort(list.totalHeight - list.displayHeight + 1)
      if (list.displayPos < 0) list.displayPos = 0
      adjustDisplay(window, 0, false)
      break
    }

    case GadgetGameMessage.GLM_SET_ITEM_DATA: {
      const pos = mData1 as ICoord2D

      if (pos.y >= 0 && pos.y < list.endPos && list.listData![pos.y]!.cell) list.listData![pos.y]!.cell![pos.x]!.userData = mData2
      break
    }

    case GadgetGameMessage.GLM_GET_ITEM_DATA: {
      const pos = mData1 as ICoord2D
      const data = mData2 as Ref<unknown>
      data.value = null // initialize to NULL

      if (pos.y >= 0 && pos.y < list.endPos && list.listData![pos.y]!.cell) data.value = list.listData![pos.y]!.cell![pos.x]!.userData
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Frees the texts of a row and takes its cells away. Of GLM_DEL_ALL and GWM_DESTROY. */
function freeCells(list: _ListboxData, row: _ListEntryRow): void {
  const cells = row.cell
  if (cells)
    for (let j = list.columns - 1; j >= 0; j--) {
      const cell = cells[j]!
      if (cell.cellType === LISTBOX_TEXT) {
        if (cell.data) G.TheDisplayStringManager!.freeDisplayString(cell.data as DisplayString)
      }

      // Null out the data pointers so they're not destroyed when we free up this listdata
      cell.userData = null
      cell.data = null
    }
  row.cell = null
}

/** Set the colors for a list box, note that this will also automatically change the colors of any attached slider, slider thumb, and slider buttons */
export function GadgetListBoxSetColors(
  listbox: GameWindow | null, enabledColor: number, enabledBorderColor: number, enabledSelectedItemColor: number, enabledSelectedItemBorderColor: number, disabledColor: number, disabledBorderColor: number,
  disabledSelectedItemColor: number, disabledSelectedItemBorderColor: number, hiliteColor: number, hiliteBorderColor: number, hiliteSelectedItemColor: number, hiliteSelectedItemBorderColor: number,
): void {
  const listboxData = listbox!.winGetUserData() as _ListboxData

  // enabled
  GadgetListBoxSetEnabledColor(listbox, enabledColor)
  GadgetListBoxSetEnabledBorderColor(listbox, enabledBorderColor)
  GadgetListBoxSetEnabledSelectedItemColor(listbox, enabledSelectedItemColor)
  GadgetListBoxSetEnabledSelectedItemBorderColor(listbox, enabledSelectedItemBorderColor)

  // disabled
  GadgetListBoxSetDisabledColor(listbox, disabledColor)
  GadgetListBoxSetDisabledBorderColor(listbox, disabledBorderColor)
  GadgetListBoxSetDisabledSelectedItemColor(listbox, disabledSelectedItemColor)
  GadgetListBoxSetDisabledSelectedItemBorderColor(listbox, disabledSelectedItemBorderColor)

  // hilited
  GadgetListBoxSetHiliteColor(listbox, hiliteColor)
  GadgetListBoxSetHiliteBorderColor(listbox, hiliteBorderColor)
  GadgetListBoxSetHiliteSelectedItemColor(listbox, hiliteSelectedItemColor)
  GadgetListBoxSetHiliteSelectedItemBorderColor(listbox, hiliteSelectedItemBorderColor)

  // assign default slider colors and images as part of the list box
  const slider = listboxData.slider
  if (slider) {
    // slider and slider thumb

    // enabled
    GadgetSliderSetEnabledColor(slider, GadgetListBoxGetEnabledColor(listbox))
    GadgetSliderSetEnabledBorderColor(slider, GadgetListBoxGetEnabledBorderColor(listbox))

    // Disabled
    GadgetSliderSetDisabledColor(slider, GadgetListBoxGetDisabledColor(listbox))
    GadgetSliderSetDisabledBorderColor(slider, GadgetListBoxGetDisabledBorderColor(listbox))

    // Hilite
    GadgetSliderSetHiliteColor(slider, GadgetListBoxGetHiliteColor(listbox))
    GadgetSliderSetHiliteBorderColor(slider, GadgetListBoxGetHiliteBorderColor(listbox))

    for (const button of [listboxData.upButton, listboxData.downButton]) {
      // enabled
      GadgetButtonSetEnabledColor(button, GadgetSliderGetEnabledColor(slider))
      GadgetButtonSetEnabledBorderColor(button, GadgetSliderGetEnabledBorderColor(slider))
      GadgetButtonSetEnabledSelectedColor(button, GadgetSliderGetEnabledSelectedThumbColor(slider))
      GadgetButtonSetEnabledSelectedBorderColor(button, GadgetSliderGetEnabledSelectedThumbBorderColor(slider))

      // disabled
      GadgetButtonSetDisabledColor(button, GadgetSliderGetDisabledColor(slider))
      GadgetButtonSetDisabledBorderColor(button, GadgetSliderGetDisabledBorderColor(slider))
      GadgetButtonSetDisabledSelectedColor(button, GadgetSliderGetDisabledSelectedThumbColor(slider))
      GadgetButtonSetDisabledSelectedBorderColor(button, GadgetSliderGetDisabledSelectedThumbBorderColor(slider))

      // hilite
      GadgetButtonSetHiliteColor(button, GadgetSliderGetHiliteColor(slider))
      GadgetButtonSetHiliteBorderColor(button, GadgetSliderGetHiliteBorderColor(slider))
      GadgetButtonSetHiliteSelectedColor(button, GadgetSliderGetHiliteSelectedThumbColor(slider))
      GadgetButtonSetHiliteSelectedBorderColor(button, GadgetSliderGetHiliteSelectedThumbBorderColor(slider))
    }
  }
}

/** Get the text for a list box entry */
export function GadgetListBoxGetText(listbox: GameWindow | null, row: number, column = 0): string { return GadgetListBoxGetTextAndColor(listbox, ref(0), row, column) }

/** Get the text for a list box entry */
export function GadgetListBoxGetTextAndColor(listbox: GameWindow | null, color: Ref<number>, row: number, column = 0): string {
  color.value = 0
  // sanity
  if (listbox === null || row === -1 || column === -1) return ''

  // verify that this is a list box
  if (!(listbox.winGetStyle() & GWS_SCROLL_LISTBOX)) return ''

  const tAndC = new TextAndColor()
  const pos = new ICoord2D(column, row)

  G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_GET_TEXT, pos, tAndC)
  color.value = tAndC.color
  return tAndC.string
}

/** Add a new string entry into the listbox at the insert position */
export function GadgetListBoxAddEntryText(listbox: GameWindow | null, text: string, color: number, row: number, column = -1, overwrite = true): number {
  if (!listbox) return -1
  if (text === '') text = ' '
  const addInfo = new AddMessageStruct()
  addInfo.row = row
  addInfo.column = column
  addInfo.type = LISTBOX_TEXT
  addInfo.data = text
  addInfo.overwrite = overwrite
  addInfo.height = -1
  addInfo.width = -1

  const listData = listbox.winGetUserData() as _ListboxData | null
  if (listData === null) return -1 // the reference has it, for a run without a screen
  const wasFull = listData.listLength <= listData.endPos
  const newEntryOffset = wasFull ? 0 : 1
  const oldBottomIndex = GadgetListBoxGetBottomVisibleEntry(listbox)

  const index: number = G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_ADD_ENTRY, addInfo, color)

  if (listData.scrollIfAtEnd && index - oldBottomIndex === newEntryOffset && GadgetListBoxIsFull(listbox)) GadgetListBoxSetBottomVisibleEntry(listbox, index)

  return index
}

/** Add a new image entry into the listbox at the insert position */
export function GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(listbox: GameWindow | null, image: Image | null, row: number, column: number, hight: number, width: number, overwrite = true, color = 0xffffffff): number {
  const addInfo = new AddMessageStruct()
  addInfo.row = row
  addInfo.column = column
  addInfo.type = LISTBOX_IMAGE
  addInfo.data = image
  addInfo.overwrite = overwrite
  addInfo.height = hight
  addInfo.width = width

  return G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_ADD_ENTRY, addInfo, color)
}

export function GadgetListBoxAddEntryImage(listbox: GameWindow | null, image: Image | null, row: number, column = -1, overwrite = true, color = 0xffffffff): number {
  return GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(listbox, image, row, column, -1, -1, overwrite, color)
}

/** Set the font for a listbox control, we need to set the window text font, the tooltip font, and the display strings for the text data itself */
export function GadgetListBoxSetFont(listbox: GameWindow | null, font: GameFont | null): void {
  const listData = listbox!.winGetUserData() as _ListboxData | null

  // set the font for the display strings all windows have
  let dString = listbox!.winGetInstanceData().getTextDisplayString()
  if (dString) dString.setFont(font)
  dString = listbox!.winGetInstanceData().getTooltipDisplayString()
  if (dString) dString.setFont(font)

  // listbox specific
  if (listData)
    for (let i = 0; i < listData.listLength; i++) {
      const cells = listData.listData![i]!.cell
      if (cells)
        for (let j = 0; j < listData.columns; j++) {
          if (cells[j]!.cellType === LISTBOX_TEXT && cells[j]!.data) (cells[j]!.data as DisplayString).setFont(font)
        }
    }
}

/** Create the scroll bar using a slider and two buttons for a listbox */
export function GadgetListboxCreateScrollbar(listbox: GameWindow | null): void {
  const listData = listbox!.winGetUserData() as _ListboxData
  const winInstData = new WinInstanceData()
  const sData = new _SliderData()
  let status = listbox!.winGetStatus()
  let title = false
  const width = ref(0)
  const height = ref(0)

  // get width and height of listbox
  listbox!.winGetSize(width, height)

  // do we have a title
  if (listbox!.winGetTextLength()) title = true

  // remove unwanted status bits.
  status &= ~(WIN_STATUS_BORDER | WIN_STATUS_HIDDEN | WIN_STATUS_NO_INPUT)

  const fontHeight = G.TheWindowManager!.winFontHeight(listbox!.winGetFont())
  const top = title ? fontHeight + 1 : 0
  const bottom = title ? height.value - (fontHeight + 1) : height.value

  // intialize instData
  winInstData.init()

  // size of button
  const buttonWidth = 21 // GADGET_SIZE;
  const buttonHeight = 22 // GADGET_SIZE;

  // ----------------------------------------------------------------------
  // Create Top Button
  // ----------------------------------------------------------------------

  status |= WIN_STATUS_IMAGE

  winInstData.m_owner = listbox
  winInstData.m_style = GWS_PUSH_BUTTON

  // if listbox tracks, so will this sub control
  if (listbox!.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK

  listData.upButton = G.TheWindowManager!.gogoGadgetPushButton(
    listbox, status | WIN_STATUS_ACTIVE | WIN_STATUS_ENABLED, width.value - buttonWidth - 2, top + 2, buttonWidth, buttonHeight, winInstData, null, true,
  )

  // ----------------------------------------------------------------------
  // Create Bottom Button
  // ----------------------------------------------------------------------

  winInstData.init()
  winInstData.m_style = GWS_PUSH_BUTTON
  winInstData.m_owner = listbox

  // if listbox tracks, so will this sub control
  if (listbox!.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK

  listData.downButton = G.TheWindowManager!.gogoGadgetPushButton(
    listbox, status | WIN_STATUS_ACTIVE | WIN_STATUS_ENABLED, width.value - buttonWidth - 2, top + bottom - buttonHeight - 2, buttonWidth, buttonHeight, winInstData, null, true,
  )

  // ----------------------------------------------------------------------
  // create the slider
  // ----------------------------------------------------------------------

  // size of button
  const sliderButtonWidth = buttonWidth // GADGET_SIZE;

  // intialize instData
  winInstData.init()
  winInstData.m_style = GWS_VERT_SLIDER
  winInstData.m_owner = listbox

  // if listbox tracks, so will this sub control
  if (listbox!.winGetStyle() & GWS_MOUSE_TRACK) winInstData.m_style |= GWS_MOUSE_TRACK

  // Create Slider
  listData.slider = G.TheWindowManager!.gogoGadgetSlider(
    listbox, status | WIN_STATUS_ACTIVE | WIN_STATUS_ENABLED, width.value - sliderButtonWidth - 2, top + buttonHeight + 3, sliderButtonWidth, bottom - 2 * buttonHeight - 6, winInstData, sData, null, true,
  )

  // we now have all the scrollbar parts, this better be set :)
  listData.scrollBar = true
}

/**
 * Enable multi selections for a listbox
 *
 * ASSUMPTION: The listLength must already be set at this time so that we can make enough space to hold all the selection data, if you change the list length you must also change the selection array
 * for multi select listboxes
 */
export function GadgetListBoxAddMultiSelect(listbox: GameWindow | null): void {
  const listboxData = listbox!.winGetUserData() as _ListboxData

  listboxData.selections = new Array<number>(listboxData.listLength).fill(-1)

  // set mutliselect flag
  listboxData.multiSelect = true

  // adjust the input procedure for the listbox
  listbox!.winSetInputFunc(GadgetListBoxMultiInput)
}

/** Remove multi select capability from a listbox */
export function GadgetListBoxRemoveMultiSelect(listbox: GameWindow | null): void {
  const listData = listbox!.winGetUserData() as _ListboxData

  listData.selections = null

  listData.multiSelect = false

  // adjust the input procedure for the listbox
  listbox!.winSetInputFunc(GadgetListBoxInput)
}

/** Set OR reset the list length data contained in the listboxData parameter. When adjusting the size of lists we also have to adjust multiselection lists if present and any display strings present */
export function GadgetListBoxSetListLength(listbox: GameWindow | null, newLength: number): void {
  if (!listbox) return // the reference has it
  const listboxData = listbox.winGetUserData() as _ListboxData | null

  if (!listboxData) return
  if (listboxData.columns < 1) return
  const columns = listboxData.columns
  const oldData = listboxData.listData
  const newData = newRows(newLength)

  // we want to copy over different amounts of data depending on if we're adding
  // to the list box or removing from the listbox
  if (newLength >= listboxData.listLength) {
    for (let i = 0; i < listboxData.listLength; i++) newData[i]!.set(oldData![i]!)
  } else {
    // If we're removing entries from the listbox, we need to reset the length,
    // position, and selection to their new places
    if (listboxData.displayPos > newLength) listboxData.displayPos = toShort(newLength)
    // if we're multiselect, just select no position
    if (listboxData.selectPos > newLength || listboxData.multiSelect) listboxData.selectPos = -1

    if (listboxData.insertPos > newLength) listboxData.insertPos = toShort(newLength)

    listboxData.endPos = toShort(newLength)

    // copy only the data that we'll be needing.
    for (let i = 0; i < newLength; i++) newData[i]!.set(oldData![i]!)
  }

  // Loop through and destroy any display strings we've allocated that aren't used
  for (let i = newLength; i < listboxData.listLength; i++) {
    // We're now onto a row of cells we are not using anymore Pull off the cells and loop through them
    const cells = oldData![i]!.cell
    if (cells)
      for (let j = columns - 1; j >= 0; j--) {
        // If we can delete the stuff that won't be showing up in the new listData struture
        if (cells[j]!.cellType === LISTBOX_TEXT && cells[j]!.data) G.TheDisplayStringManager!.freeDisplayString(cells[j]!.data as DisplayString)
      }
  }

  listboxData.listLength = toShort(newLength)
  listboxData.listData = newData

  // reset the total height
  computeTotalHeight(listbox)

  // adjust the selection array for multi select listboxes
  if (listboxData.multiSelect) {
    GadgetListBoxRemoveMultiSelect(listbox)
    GadgetListBoxAddMultiSelect(listbox)
  }
}

/** How many entries can be selected: all of them if it is a multi select listbox, and else one. */
export function GadgetListBoxGetListLength(listbox: GameWindow | null): number {
  const listboxData = listbox!.winGetUserData() as _ListboxData | null
  if (!listboxData) return 0 // the reference has it, for a run without a screen
  if (listboxData.multiSelect) return listboxData.listLength
  else return 1
}

export function GadgetListBoxGetNumEntries(listbox: GameWindow | null): number {
  if (!listbox) return 0

  const listboxData = listbox.winGetUserData() as _ListboxData | null
  if (listboxData) return listboxData.endPos

  return 0
}

/**
 * Get the selected item(s) of a listbox. For a single select listbox the parameter is a Ref of a single integer. For a multi select listbox it gets the array of indices of the selected items of the list
 * box itself, no copy. An entry of -1 in this array is the "end" of the selected list, and this list will never be larger than the max items in the list box
 */
export function GadgetListBoxGetSelected(listbox: GameWindow | null, selectList: Ref<number> | Ref<number[]> | null): void {
  // sanity
  if (listbox === null) return

  // get selected indeces via system message
  G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_GET_SELECTION, 0, selectList)
}

/** Set the selected item of a listbox. The parameter is a single integer. If the selected index is less than 0, nothing is selected. */
export function GadgetListBoxSetSelected(listbox: GameWindow | null, selectIndex: number): void {
  // sanity
  if (listbox === null) return

  // set selected index via system message
  G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_SET_SELECTION, [selectIndex], 1)
}

/** Set the selected items of a listbox. */
export function GadgetListBoxSetSelected_GameWindow_Int_Int(listbox: GameWindow | null, selectList: readonly number[], selectCount = 1): void {
  // sanity
  if (listbox === null) return

  // set selected index via system message
  G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_SET_SELECTION, selectList, selectCount)
}

/** Reset the content of the listbox */
export function GadgetListBoxReset(listbox: GameWindow | null): void {
  // sanity
  if (listbox === null) return

  // reset via system message
  G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_DEL_ALL, 0, 0)
}

export function GadgetListBoxSetItemData(listbox: GameWindow | null, data: unknown, row: number, column = 0): void {
  const pos = new ICoord2D(column, row)

  if (listbox) G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_SET_ITEM_DATA, pos, data)
}

export function GadgetListBoxGetItemData(listbox: GameWindow | null, row: number, column = 0): unknown {
  const data = ref<unknown>(null)
  const pos = new ICoord2D(column, row)

  if (listbox) G.TheWindowManager!.winSendSystemMsg(listbox, GadgetGameMessage.GLM_GET_ITEM_DATA, pos, data)
  return data.value
}

export function GadgetListBoxGetBottomVisibleEntry(window: GameWindow | null): number {
  if (!window) return 0
  const listData = window.winGetUserData() as _ListboxData | null
  if (!listData) return 0
  return getListboxBottomEntry(listData)
}

export function GadgetListBoxIsFull(window: GameWindow | null): boolean {
  if (!window) return false

  const listData = window.winGetUserData() as _ListboxData | null
  if (!listData) return false
  const entry = getListboxBottomEntry(listData)

  if (listData.listData![entry]!.listHeight >= listData.displayPos + listData.displayHeight - 5) return true
  else return false
}

export function GadgetListBoxSetBottomVisibleEntry(window: GameWindow | null, newPos: number): void {
  if (!window) return
  const listData = window.winGetUserData() as _ListboxData | null
  if (!listData) return
  const prevPos = GadgetListBoxGetBottomVisibleEntry(window)
  adjustDisplay(window, newPos - prevPos + 1, true)
}

export function GadgetListBoxGetTopVisibleEntry(window: GameWindow | null): number {
  if (!window) return 0
  const listData = window.winGetUserData() as _ListboxData | null
  if (!listData) return 0
  return getListboxTopEntry(listData)
}

export function GadgetListBoxSetTopVisibleEntry(window: GameWindow | null, newPos: number): void {
  if (!window) return
  const listData = window.winGetUserData() as _ListboxData | null
  if (!listData) return
  const prevPos = GadgetListBoxGetTopVisibleEntry(window)
  adjustDisplay(window, newPos - prevPos, true)
}

export function GadgetListBoxSetAudioFeedback(listbox: GameWindow | null, enable: boolean): void {
  if (!listbox) return

  const listboxData = listbox.winGetUserData() as _ListboxData | null
  if (!listboxData) return

  listboxData.audioFeedback = enable
}

export function GadgetListBoxGetNumColumns(listbox: GameWindow | null): number {
  if (!listbox) return 0
  const listboxData = listbox.winGetUserData() as _ListboxData | null
  if (!listboxData) return 0

  return listboxData.columns
}

export function GadgetListBoxGetColumnWidth(listbox: GameWindow | null, column: number): number {
  if (!listbox) return 0
  const listboxData = listbox.winGetUserData() as _ListboxData | null
  if (!listboxData) return 0

  if (listboxData.columns <= column || column < 0) return 0

  return listboxData.columnWidth![column]!
}

// GadgetListBox.h

export function GadgetListBoxSetEnabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetListBoxSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetListBoxSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetListBoxSetEnabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetListBoxSetEnabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetListBoxSetEnabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(3, image) }
export function GadgetListBoxSetEnabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(4, image) }
export function GadgetListBoxSetEnabledSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(1, color) }
export function GadgetListBoxSetEnabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(1, color) }
export function GadgetListBoxGetEnabledImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetListBoxGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetListBoxGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetListBoxGetEnabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetListBoxGetEnabledSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetListBoxGetEnabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(3) }
export function GadgetListBoxGetEnabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(4) }
export function GadgetListBoxGetEnabledSelectedItemColor(g: GameWindow | null): number { return g!.winGetEnabledColor(1) }
export function GadgetListBoxGetEnabledSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(1) }
export function GadgetListBoxSetDisabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetListBoxSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetListBoxSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetListBoxSetDisabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetListBoxSetDisabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetListBoxSetDisabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(3, image) }
export function GadgetListBoxSetDisabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(4, image) }
export function GadgetListBoxSetDisabledSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(1, color) }
export function GadgetListBoxSetDisabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(1, color) }
export function GadgetListBoxGetDisabledImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetListBoxGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetListBoxGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetListBoxGetDisabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetListBoxGetDisabledSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetListBoxGetDisabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(3) }
export function GadgetListBoxGetDisabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(4) }
export function GadgetListBoxGetDisabledSelectedItemColor(g: GameWindow | null): number { return g!.winGetDisabledColor(1) }
export function GadgetListBoxGetDisabledSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(1) }
export function GadgetListBoxSetHiliteImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetListBoxSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetListBoxSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetListBoxSetHiliteSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetListBoxSetHiliteSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetListBoxSetHiliteSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(3, image) }
export function GadgetListBoxSetHiliteSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(4, image) }
export function GadgetListBoxSetHiliteSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(1, color) }
export function GadgetListBoxSetHiliteSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(1, color) }
export function GadgetListBoxGetHiliteImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetListBoxGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetListBoxGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetListBoxGetHiliteSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetListBoxGetHiliteSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetListBoxGetHiliteSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetListBoxGetHiliteSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(4) }
export function GadgetListBoxGetHiliteSelectedItemColor(g: GameWindow | null): number { return g!.winGetHiliteColor(1) }
export function GadgetListBoxGetHiliteSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(1) }
export function GadgetListBoxGetSlider(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ListboxData | null
  if (data && data.slider) return data.slider
  return null
}

export function GadgetListBoxGetUpButton(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ListboxData | null
  if (data && data.upButton) return data.upButton
  return null
}

export function GadgetListBoxGetDownButton(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ListboxData | null
  if (data && data.downButton) return data.downButton
  return null
}
