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

// Translated to TypeScript and changed: GadgetComboBox.cpp and GadgetComboBox.h.

import {
  type _ComboBoxData, type _ListboxData, AudioEventRTS, G, GadgetButtonSetDisabledBorderColor, GadgetButtonSetDisabledColor, GadgetButtonSetDisabledSelectedBorderColor, GadgetButtonSetDisabledSelectedColor,
  GadgetButtonSetEnabledBorderColor, GadgetButtonSetEnabledColor, GadgetButtonSetEnabledSelectedBorderColor, GadgetButtonSetEnabledSelectedColor, GadgetButtonSetHiliteBorderColor, GadgetButtonSetHiliteColor,
  GadgetButtonSetHiliteSelectedBorderColor, GadgetButtonSetHiliteSelectedColor, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxGetItemData, GadgetListBoxGetSelected, GadgetListBoxGetTextAndColor,
  GadgetListBoxReset, GadgetListBoxSetColors, GadgetListBoxSetItemData, GadgetListBoxSetListLength, GadgetListBoxSetSelected, GadgetTextEntryGetText, GadgetTextEntrySetText, GadgetTextEntrySetTextColor,
  type GameFont, type GameWindow, GameWindowMessage, GWS_COMBO_BOX, GWS_MOUSE_TRACK, type Image, KEY_STATE_DOWN, KeyDefType, type Ref, ref, WIN_STATE_HILITED, WIN_STATUS_NO_INPUT, type WindowMsgData,
  WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** The arrows and the slider of the list box, which it only needs for more entries than it shows. */
function hideScrollbar(listData: _ListboxData, hide: boolean): void {
  if (listData.upButton) listData.upButton.winHide(hide)
  if (listData.downButton) listData.downButton.winHide(hide)
  if (listData.slider) listData.slider.winHide(hide)
}

/** Shows the list box, or hides it if it is there. It stands twice in the C++: for a click on the combo box and for one on its button. */
function toggleListBox(window: GameWindow, comboData: _ComboBoxData): void {
  const listBox = GadgetComboBoxGetListBox(window)

  if (listBox) {
    G.TheWindowManager!.winSetLoneWindow(window)
    // If the Listbox isn't showing, Show it.
    if (listBox.winIsHidden()) {
      const winSizeX = ref(0)
      const winSizeY = ref(0)
      let multiplier: number

      listBox.winHide(false)
      window.winGetSize(winSizeX, winSizeY)
      const listInstData = listBox.winGetInstanceData()
      const listData = listBox.winGetUserData() as _ListboxData

      // If we have less entries then our max display is set to, only show
      // those entries and not additional blank lines. Also, just so it looks
      // pretty, hide the list box's sliders if we don't need to scroll.
      if (comboData.entryCount <= comboData.maxDisplay) {
        multiplier = comboData.entryCount
        hideScrollbar(listData, true)
      } else {
        multiplier = comboData.maxDisplay
        hideScrollbar(listData, false)
      }
      const listX = winSizeX.value
      const newSizeY = G.TheWindowManager!.winFontHeight(listInstData.getFont()) * multiplier + multiplier * 2 + 4
      window.winSetSize(winSizeX.value, winSizeY.value + newSizeY)
      listBox.winSetPosition(0, winSizeY.value)
      listBox.winSetSize(listX, newSizeY)
    } else {
      // if the Listbox was showing, hide it.
      HideListBox(window)
    }
  }
}

/** Handle input for Combo box */
export function GadgetComboBoxInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GameWindowMessage.GWM_CHAR: {
      const keyDown = ((mData2 as number) & KEY_STATE_DOWN) !== 0
      switch (mData1) {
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
          return G.TheWindowManager!.winSendInputMsg(GadgetComboBoxGetEditBox(window), GameWindowMessage.GWM_CHAR, mData1, mData2)
      }
      break
    }

    case GameWindowMessage.GWM_WHEEL_DOWN:
      break

    case GameWindowMessage.GWM_WHEEL_UP:
      break

    case GameWindowMessage.GWM_LEFT_UP: {
      const comboData = window.winGetUserData() as _ComboBoxData

      comboData.dontHide = false

      const buttonClick = new AudioEventRTS('GUIClick')
      if (G.TheAudio) G.TheAudio.addAudioEvent(buttonClick)

      toggleListBox(window, comboData)
      break
    }

    case GameWindowMessage.GWM_RIGHT_UP:
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, 0)
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Called to close the listbox if it is opened */
export function HideListBox(window: GameWindow): void {
  const listBox = GadgetComboBoxGetListBox(window)
  if (!listBox) return
  if (!listBox.winIsHidden()) {
    const winSizeX = ref(0)
    const winSizeY = ref(0)
    const newSizeX = ref(0)
    const newSizeY = ref(0)
    listBox.winHide(true)
    const editBox = GadgetComboBoxGetEditBox(window)!
    editBox.winGetSize(winSizeX, winSizeY)
    window.winGetSize(newSizeX, newSizeY)
    window.winSetSize(newSizeX.value, winSizeY.value)
  }
}

/** Handle system messages for combo box */
export function GadgetComboBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const instData = window.winGetInstanceData()
  const comboData = window.winGetUserData() as _ComboBoxData

  switch (msg) {
    case GadgetGameMessage.GGM_SET_LABEL:
      instData.setText((mData1 as Ref<string>).value)
      break

    case GadgetGameMessage.GCM_GET_TEXT:
      if (comboData.editBox) (mData2 as Ref<string>).value = GadgetTextEntryGetText(comboData.editBox)
      break

    case GadgetGameMessage.GCM_SET_TEXT:
      if (comboData.editBox) GadgetTextEntrySetText(comboData.editBox, (mData1 as Ref<string>).value)
      break

    case GadgetGameMessage.GEM_UPDATE_TEXT:
      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GCM_UPDATE_TEXT, window, 0)
      if (comboData.listBox) {
        GadgetListBoxSetSelected(comboData.listBox, -1)
        HideListBox(window)
      }
      break

    // if we get sent an edit done message from the text box, lets notify the parent
    case GadgetGameMessage.GEM_EDIT_DONE:
      if (mData1 === comboData.editBox) {
        HideListBox(window)
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GCM_SELECTED, window, 0)
      }
      break

    // Set the selection in the listbox, this will trigger the listbox selected message
    // which will set the edit box.
    case GadgetGameMessage.GCM_SET_SELECTION: {
      const listBox = GadgetComboBoxGetListBox(window)

      if (listBox) {
        if (!listBox.winIsHidden() && mData2) comboData.dontHide = true
        GadgetListBoxSetSelected(listBox, mData1 as number)
      }
      break
    }

    // Get what the listbox has selected.
    case GadgetGameMessage.GCM_GET_SELECTION:
      if (comboData.listBox) GadgetListBoxGetSelected(comboData.listBox, mData2 as Ref<number>)
      else (mData2 as Ref<number>).value = -1
      break

    // Set the User Data for the specified listbox element
    case GadgetGameMessage.GCM_SET_ITEM_DATA:
      if (comboData.listBox) GadgetListBoxSetItemData(comboData.listBox, mData2, mData1 as number)
      break

    // Get the user Data for the specified listbox element
    case GadgetGameMessage.GCM_GET_ITEM_DATA:
      if (comboData.listBox) (mData2 as Ref<unknown>).value = GadgetListBoxGetItemData(comboData.listBox, mData1 as number, 0)
      break

    // Pass onto the parent window the selection the listbox just made
    case GadgetGameMessage.GLM_SELECTED:
      if (mData1 === comboData.listBox) {
        if (comboData.dontHide) comboData.dontHide = false
        else HideListBox(window)

        // Nothing was actually selected, so we just want to
        if (mData2 === -1) break

        // Grab the text that was selected
        const color = ref(0)
        const tempUString = GadgetListBoxGetTextAndColor(comboData.listBox, color, mData2 as number, 0)

        GadgetTextEntrySetTextColor(comboData.editBox, color.value)

        GadgetTextEntrySetText(comboData.editBox, tempUString)
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GCM_SELECTED, window, 0)
      }
      break

    case GadgetGameMessage.GGM_LEFT_DRAG:
      break

    case GadgetGameMessage.GCM_DEL_ALL:
      if (comboData.listBox) GadgetListBoxReset(comboData.listBox)
      if (comboData.editBox) GadgetTextEntrySetText(comboData.editBox, '')
      comboData.entryCount = 0
      break

    case GadgetGameMessage.GCM_DEL_ENTRY:
      break

    case GadgetGameMessage.GGM_CLOSE:
      HideListBox(window)
      break

    case GadgetGameMessage.GCM_ADD_ENTRY: {
      const listBox = GadgetComboBoxGetListBox(window)
      let addedIndex = -1
      if (listBox) {
        const listData = listBox.winGetUserData() as _ListboxData
        // Increase our internal entry count
        comboData.entryCount++

        // If we've exceeded the set listlength, resize it to twice the size
        if (comboData.entryCount >= listData.listLength) GadgetListBoxSetListLength(listBox, listData.listLength * 2)

        // Add the entry to the Listbox
        addedIndex = GadgetListBoxAddEntryText(listBox, (mData1 as Ref<string>).value, mData2 as number, -1, 0)

        // Now resize the list box
        const winSizeX = ref(0)
        const winSizeY = ref(0)
        const editBoxSizeX = ref(0)
        const editBoxSizeY = ref(0)
        let listX: number
        let multiplier: number
        const listInstData = listBox.winGetInstanceData()
        const editBox = GadgetComboBoxGetEditBox(window)!
        window.winGetSize(winSizeX, winSizeY)
        editBox.winGetSize(editBoxSizeX, editBoxSizeY)

        // If the listbox has less entries then the MaxDisplay, size it smaller
        if (comboData.entryCount <= comboData.maxDisplay) {
          multiplier = comboData.entryCount
          listX = winSizeX.value + 16
          hideScrollbar(listData, true)
        } else {
          // Else size it to the MaxDisplay Size
          multiplier = comboData.maxDisplay
          listX = winSizeX.value
          hideScrollbar(listData, false)
        }
        const newSizeY = G.TheWindowManager!.winFontHeight(listInstData.getFont()) * multiplier + multiplier * 2 + 4
        listBox.winSetPosition(0, editBoxSizeY.value)
        listBox.winSetSize(listX, newSizeY)
      }
      return addedIndex as WindowMsgHandledType
    }

    case GameWindowMessage.GWM_CREATE:
      break

    case GadgetGameMessage.GGM_RESIZED: {
      const width = mData1 as number
      const height = mData2 as number
      const dropDownSizeX = ref(0)
      const dropDownSizeY = ref(0)

      // get needed window sizes
      comboData.dropDownButton!.winGetSize(dropDownSizeX, dropDownSizeY)

      const listBox = GadgetComboBoxGetListBox(window)!
      if (listBox.winIsHidden()) {
        listBox.winSetSize(width, height)

        if (comboData.dropDownButton) comboData.dropDownButton.winSetPosition(width - dropDownSizeX.value, 0)
        if (comboData.editBox) {
          comboData.editBox.winSetPosition(0, 0)
          comboData.editBox.winSetSize(width - dropDownSizeX.value, height)
        }
      }
      break
    }

    case GameWindowMessage.GWM_DESTROY:
      G.TheWindowManager!.winSetLoneWindow(null) // if we are transitioning screens, close all combo boxes
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS: {
      // If we're losing focus
      if (!mData1) instData.m_state &= ~WIN_STATE_HILITED
      else instData.m_state |= WIN_STATE_HILITED

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      const wantsFocus = ref(false)
      const editBox = GadgetComboBoxGetEditBox(window)

      // we need to tell the text entry box to take the focus.
      G.TheWindowManager!.winSendSystemMsg(editBox, GameWindowMessage.GWM_INPUT_FOCUS, mData1, wantsFocus)
      ;(mData2 as Ref<boolean>).value = true
      break
    }

    case GadgetGameMessage.GBM_SELECTED:
      // See if the drop down button was selected
      if (mData1 === comboData.dropDownButton) {
        comboData.dontHide = false

        toggleListBox(window, comboData)
      }
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the colors for a Combo box, note that this will also automatically change the colors of any attached slider, slider thumb, and slider buttons */
export function GadgetComboBoxSetColors(
  comboBox: GameWindow | null, enabledColor: number, enabledBorderColor: number, enabledSelectedItemColor: number, enabledSelectedItemBorderColor: number, disabledColor: number, disabledBorderColor: number,
  disabledSelectedItemColor: number, disabledSelectedItemBorderColor: number, hiliteColor: number, hiliteBorderColor: number, hiliteSelectedItemColor: number, hiliteSelectedItemBorderColor: number,
): void {
  // enabled
  GadgetComboBoxSetEnabledColor(comboBox, enabledColor)
  GadgetComboBoxSetEnabledBorderColor(comboBox, enabledBorderColor)
  GadgetComboBoxSetEnabledSelectedItemColor(comboBox, enabledSelectedItemColor)
  GadgetComboBoxSetEnabledSelectedItemBorderColor(comboBox, enabledSelectedItemBorderColor)
  // disabled
  GadgetComboBoxSetDisabledColor(comboBox, disabledColor)
  GadgetComboBoxSetDisabledBorderColor(comboBox, disabledBorderColor)
  GadgetComboBoxSetDisabledSelectedItemColor(comboBox, disabledSelectedItemColor)
  GadgetComboBoxSetDisabledSelectedItemBorderColor(comboBox, disabledSelectedItemBorderColor)
  // hilite
  GadgetComboBoxSetHiliteColor(comboBox, hiliteColor)
  GadgetComboBoxSetHiliteBorderColor(comboBox, hiliteBorderColor)
  GadgetComboBoxSetHiliteSelectedItemColor(comboBox, hiliteSelectedItemColor)
  GadgetComboBoxSetHiliteSelectedItemBorderColor(comboBox, hiliteSelectedItemBorderColor)

  // the text entry, as if it were a button, and then the button
  for (const button of [GadgetComboBoxGetEditBox(comboBox), GadgetComboBoxGetDropDownButton(comboBox)]) {
    if (button) {
      // enabled
      GadgetButtonSetEnabledColor(button, enabledColor)
      GadgetButtonSetEnabledBorderColor(button, enabledBorderColor)
      GadgetButtonSetEnabledSelectedColor(button, enabledSelectedItemColor)
      GadgetButtonSetEnabledSelectedBorderColor(button, enabledSelectedItemBorderColor)
      // disabled
      GadgetButtonSetDisabledColor(button, disabledColor)
      GadgetButtonSetDisabledBorderColor(button, disabledBorderColor)
      GadgetButtonSetDisabledSelectedColor(button, disabledSelectedItemColor)
      GadgetButtonSetDisabledSelectedBorderColor(button, disabledSelectedItemBorderColor)
      // hilite
      GadgetButtonSetHiliteColor(button, hiliteColor)
      GadgetButtonSetHiliteBorderColor(button, hiliteBorderColor)
      GadgetButtonSetHiliteSelectedColor(button, hiliteSelectedItemColor)
      GadgetButtonSetHiliteSelectedBorderColor(button, hiliteSelectedItemBorderColor)
    }
  }

  const listBox = GadgetComboBoxGetListBox(comboBox)
  if (listBox) {
    GadgetListBoxSetColors(
      listBox, enabledColor, enabledBorderColor, enabledSelectedItemColor, enabledSelectedItemBorderColor, disabledColor, disabledBorderColor, disabledSelectedItemColor, disabledSelectedItemBorderColor,
      hiliteColor, hiliteBorderColor, hiliteSelectedItemColor, hiliteSelectedItemBorderColor,
    )
  }
}

/** Sets up the Text Entry gadget as editable or not. winSetStatus only adds bits, so a combo box that was not editable stays so: so it is in the C++. */
export function GadgetComboBoxSetIsEditable(comboBox: GameWindow | null, isEditable: boolean): void {
  const comboData = comboBox!.winGetUserData() as _ComboBoxData
  const editBox = GadgetComboBoxGetEditBox(comboBox)
  if (!editBox) return
  comboData.isEditable = isEditable
  let status = editBox.winGetStatus()
  if (isEditable) status &= ~WIN_STATUS_NO_INPUT
  else status |= WIN_STATUS_NO_INPUT
  editBox.winSetStatus(status)
}

export function GadgetComboBoxSetLettersAndNumbersOnly(comboBox: GameWindow | null, isLettersAndNumbersOnly: boolean): void {
  // sanity
  if (comboBox === null) return
  const comboData = comboBox.winGetUserData() as _ComboBoxData
  comboData.lettersAndNumbersOnly = isLettersAndNumbersOnly
  if (comboData.entryData) comboData.entryData.alphaNumericalOnly = isLettersAndNumbersOnly
}

export function GadgetComboBoxSetAsciiOnly(comboBox: GameWindow | null, isAsciiOnly: boolean): void {
  // sanity
  if (comboBox === null) return
  const comboData = comboBox.winGetUserData() as _ComboBoxData
  comboData.asciiOnly = isAsciiOnly
  if (comboData.entryData) comboData.entryData.aSCIIOnly = isAsciiOnly
}

export function GadgetComboBoxSetMaxChars(comboBox: GameWindow | null, maxChars: number): void {
  // sanity
  if (comboBox === null) return

  const comboData = comboBox.winGetUserData() as _ComboBoxData
  comboData.maxChars = maxChars
  comboData.entryData!.maxTextLen = (maxChars << 16) >> 16
}

/** Sets the MaxDisplay variable to the new Max Display */
export function GadgetComboBoxSetMaxDisplay(comboBox: GameWindow | null, maxDisplay: number): void {
  const comboData = comboBox!.winGetUserData() as _ComboBoxData
  comboData.maxDisplay = maxDisplay
}

/** Get the text the Combo Box */
export function GadgetComboBoxGetText(comboBox: GameWindow | null): string {
  // sanity
  if (comboBox === null) return ''

  // verify that this is a combo box
  if (!(comboBox.winGetStyle() & GWS_COMBO_BOX)) return ''

  return GadgetTextEntryGetText(GadgetComboBoxGetEditBox(comboBox))
}

/** Set the text the Combo Box */
export function GadgetComboBoxSetText(comboBox: GameWindow | null, text: string): void {
  if (comboBox === null) return
  GadgetTextEntrySetText(GadgetComboBoxGetEditBox(comboBox), text)
}

/** Convenience wrapper function for adding an entry */
export function GadgetComboBoxAddEntry(comboBox: GameWindow | null, text: string, color: number): number {
  // sanity
  if (comboBox === null) return -1
  return G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_ADD_ENTRY, ref(text), color)
}

/** Convenience wrapper function for resetting the Combo Box entries */
export function GadgetComboBoxReset(comboBox: GameWindow | null): void {
  // sanity
  if (comboBox === null) return

  // reset via system message
  G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_DEL_ALL, 0, 0)
}

/** Convenience wrapper function hiding the list */
export function GadgetComboBoxHideList(comboBox: GameWindow | null): void {
  // sanity
  if (comboBox === null) return

  // reset via system message
  G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GGM_CLOSE, 0, 0)
}

/** Function used to set the Font of the combo box and all sub gadgets */
export function GadgetComboBoxSetFont(comboBox: GameWindow | null, font: GameFont | null): void {
  // sanity
  if (comboBox === null) return

  // set the ListBox gadget's font
  const listBox = GadgetComboBoxGetListBox(comboBox)
  if (listBox) listBox.winSetFont(font)

  // set the Text Entry gadget's font
  const editBox = GadgetComboBoxGetEditBox(comboBox)
  if (editBox) editBox.winSetFont(font)

  // Need to setup the default window font
  // set the font for the display strings all windows have
  let dString = comboBox.winGetInstanceData().getTextDisplayString()
  if (dString) dString.setFont(font)
  dString = comboBox.winGetInstanceData().getTooltipDisplayString()
  if (dString) dString.setFont(font)
}

/** Set the Enabled Text Colors for the Sub Gadgets */
export function GadgetComboBoxSetEnabledTextColors(comboBox: GameWindow | null, color: number, borderColor: number): void {
  // sanity
  if (comboBox === null) return
  const comboBoxData = comboBox.winGetUserData() as _ComboBoxData
  if (comboBoxData.listBox) comboBoxData.listBox.winSetEnabledTextColors(color, borderColor)
  if (comboBoxData.editBox) comboBoxData.editBox.winSetEnabledTextColors(color, borderColor)
}

/** Set the Disabled Text Colors for the Sub Gadgets */
export function GadgetComboBoxSetDisabledTextColors(comboBox: GameWindow | null, color: number, borderColor: number): void {
  // sanity
  if (comboBox === null) return
  const comboBoxData = comboBox.winGetUserData() as _ComboBoxData
  if (comboBoxData.listBox) comboBoxData.listBox.winSetDisabledTextColors(color, borderColor)
  if (comboBoxData.editBox) comboBoxData.editBox.winSetDisabledTextColors(color, borderColor)
}

/** Set the Hilite Text Colors for the Sub Gadgets */
export function GadgetComboBoxSetHiliteTextColors(comboBox: GameWindow | null, color: number, borderColor: number): void {
  // sanity
  if (comboBox === null) return
  const comboBoxData = comboBox.winGetUserData() as _ComboBoxData
  if (comboBoxData.listBox) comboBoxData.listBox.winSetHiliteTextColors(color, borderColor)
  if (comboBoxData.editBox) comboBoxData.editBox.winSetHiliteTextColors(color, borderColor)
}

/** Set the IME Composite Text Colors Text Colors for the Sub Gadgets */
export function GadgetComboBoxSetIMECompositeTextColors(comboBox: GameWindow | null, color: number, borderColor: number): void {
  // sanity
  if (comboBox === null) return
  const comboBoxData = comboBox.winGetUserData() as _ComboBoxData
  if (comboBoxData.listBox) comboBoxData.listBox.winSetIMECompositeTextColors(color, borderColor)
  if (comboBoxData.editBox) comboBoxData.editBox.winSetIMECompositeTextColors(color, borderColor)
}

/** Convenience wrapper function for getting the selected Position */
export function GadgetComboBoxGetSelectedPos(comboBox: GameWindow | null, selectedIndex: Ref<number> | null): void {
  // sanity
  if (comboBox === null) return

  // get selected indeces via system message
  G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_GET_SELECTION, 0, selectedIndex)
}

/** Convenience wrapper function for setting the selected Position, if don't hide is set to true, the listbox won't be forced to hide when the Selected call is passed back */
export function GadgetComboBoxSetSelectedPos(comboBox: GameWindow | null, selectedIndex: number, dontHide = false): void {
  // sanity
  if (comboBox === null) return

  // get selected indeces via system message
  G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_SET_SELECTION, selectedIndex, dontHide)
}

/** Convenience wrapper function for setting the Item data for the listbox under the combo box */
export function GadgetComboBoxSetItemData(comboBox: GameWindow | null, index: number, data: unknown): void {
  if (comboBox) G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_SET_ITEM_DATA, index, data)
}

/** Convenience wrapper function for getting the Item data from the listbox under the combo Box */
export function GadgetComboBoxGetItemData(comboBox: GameWindow | null, index: number): unknown {
  const data = ref<unknown>(null)
  if (comboBox) G.TheWindowManager!.winSendSystemMsg(comboBox, GadgetGameMessage.GCM_GET_ITEM_DATA, index, data)
  return data.value
}

/** Get the list length data contained in the listboxData parameter. */
export function GadgetComboBoxGetLength(comboBox: GameWindow | null): number {
  const comboboxData = comboBox!.winGetUserData() as _ComboBoxData | null
  if (comboboxData) return comboboxData.entryCount

  return 0
}

// GadgetComboBox.h

export function GadgetComboBoxSetEnabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetComboBoxSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetComboBoxSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetComboBoxSetEnabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetComboBoxSetEnabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetComboBoxSetEnabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(3, image) }
export function GadgetComboBoxSetEnabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(4, image) }
export function GadgetComboBoxSetEnabledSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(1, color) }
export function GadgetComboBoxSetEnabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(1, color) }
export function GadgetComboBoxGetEnabledImage(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetComboBoxGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetComboBoxGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetComboBoxGetEnabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetComboBoxGetEnabledSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetComboBoxGetEnabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(3) }
export function GadgetComboBoxGetEnabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(4) }
export function GadgetComboBoxGetEnabledSelectedItemColor(g: GameWindow | null): number { return g!.winGetEnabledColor(1) }
export function GadgetComboBoxGetEnabledSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(1) }
export function GadgetComboBoxSetDisabledImage(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetComboBoxSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetComboBoxSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetComboBoxSetDisabledSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetComboBoxSetDisabledSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetComboBoxSetDisabledSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(3, image) }
export function GadgetComboBoxSetDisabledSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(4, image) }
export function GadgetComboBoxSetDisabledSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(1, color) }
export function GadgetComboBoxSetDisabledSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(1, color) }
export function GadgetComboBoxGetDisabledImage(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetComboBoxGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetComboBoxGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetComboBoxGetDisabledSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetComboBoxGetDisabledSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetComboBoxGetDisabledSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(3) }
export function GadgetComboBoxGetDisabledSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(4) }
export function GadgetComboBoxGetDisabledSelectedItemColor(g: GameWindow | null): number { return g!.winGetDisabledColor(1) }
export function GadgetComboBoxGetDisabledSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(1) }
export function GadgetComboBoxSetHiliteImage(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetComboBoxSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetComboBoxSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetComboBoxSetHiliteSelectedItemImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetComboBoxSetHiliteSelectedItemImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetComboBoxSetHiliteSelectedItemImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(3, image) }
export function GadgetComboBoxSetHiliteSelectedItemImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(4, image) }
export function GadgetComboBoxSetHiliteSelectedItemColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(1, color) }
export function GadgetComboBoxSetHiliteSelectedItemBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(1, color) }
export function GadgetComboBoxGetHiliteImage(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetComboBoxGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetComboBoxGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetComboBoxGetHiliteSelectedItemImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetComboBoxGetHiliteSelectedItemImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetComboBoxGetHiliteSelectedItemImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetComboBoxGetHiliteSelectedItemImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(4) }
export function GadgetComboBoxGetHiliteSelectedItemColor(g: GameWindow | null): number { return g!.winGetHiliteColor(1) }
export function GadgetComboBoxGetHiliteSelectedItemBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(1) }
export function GadgetComboBoxGetDropDownButton(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ComboBoxData | null
  if (data && data.dropDownButton) return data.dropDownButton
  return null
}

export function GadgetComboBoxGetListBox(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ComboBoxData | null
  if (data && data.listBox) return data.listBox
  return null
}

export function GadgetComboBoxGetEditBox(g: GameWindow | null): GameWindow | null {
  const data = g!.winGetUserData() as _ComboBoxData | null
  if (data && data.editBox) return data.editBox
  return null
}
