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


// Translated to TypeScript and changed: Gadget.h. The functions stand in the files of their C++ files. The C++'s other name of each struct is without the _.
// memcpy of a gadget's data is clone(): it copies the numbers and the pointers, and not what these point to.

import { type DisplayString, type GameWindow, type Image, NUM_TAB_PANES } from './all.ts'

export class _GadgetMsg {
  /** Originator of message */
  window: GameWindow | null = null
  data = 0
  data2 = 0
}

export class _SliderMsg {
  /** Originator of message */
  window: GameWindow | null = null
  minVal = 0
  maxVal = 0
  position = 0
}

export class _ListboxMsg {
  /** Originator of message */
  window: GameWindow | null = null
  position = 0
}

export class _SliderData {
  minVal = 0
  maxVal = 0
  /** Number of ticks between min and max, a Real */
  numTicks = 0
  /** Current position of the slider */
  position = 0

  clone(): _SliderData {
    const that = new _SliderData()
    that.minVal = this.minVal
    that.maxVal = this.maxVal
    that.numTicks = this.numTicks
    that.position = this.position
    return that
  }
}

export class _EntryData {
  /** the entry text */
  text: DisplayString | null = null
  /** for displaying 'secret' text */
  sText: DisplayString | null = null
  /** for foriegn text construction */
  constructText: DisplayString | null = null
  /** If TRUE text appears as astericks */
  secretText = false
  numericalOnly = false
  alphaNumericalOnly = false
  aSCIIOnly = false
  /** Max length of edit text, a Short */
  maxTextLen = 0
  /** If TRUE system just processed a UniChar */
  receivedUnichar = false
  /** if FALSE, make sure end of text is visible */
  drawTextFromStart = false
  /** Listbox for construct list. */
  constructList: GameWindow | null = null
  /** Position of current character, an UnsignedShort */
  charPos = 0
  /** Position of current contruct character, an UnsignedShort */
  conCharPos = 0

  clone(): _EntryData {
    const that = new _EntryData()
    that.text = this.text
    that.sText = this.sText
    that.constructText = this.constructText
    that.secretText = this.secretText
    that.numericalOnly = this.numericalOnly
    that.alphaNumericalOnly = this.alphaNumericalOnly
    that.aSCIIOnly = this.aSCIIOnly
    that.maxTextLen = this.maxTextLen
    that.receivedUnichar = this.receivedUnichar
    that.drawTextFromStart = this.drawTextFromStart
    that.constructList = this.constructList
    that.charPos = this.charPos
    that.conCharPos = this.conCharPos
    return that
  }
}

export class _TextData {
  text: DisplayString | null = null
  /** horizontal */
  centered = false
  /** vertical */
  centeredVertically = false
  /** left justification margin width */
  leftMargin = 0
  /** top justification margin width */
  topMargin = 0

  clone(): _TextData {
    const that = new _TextData()
    that.text = this.text
    that.centered = this.centered
    that.centeredVertically = this.centeredVertically
    that.leftMargin = this.leftMargin
    that.topMargin = this.topMargin
    return that
  }
}

export class _ListEntryCell {
  /** Holds either LISTBOX_TEXT or LISTBOX_IMAGE */
  cellType = 0
  color = 0
  /** either a DisplayString or an Image */
  data: unknown = null
  /** Attach user data to the cell */
  userData: unknown = null
  /** Used if this is an image and we don't want to use the default */
  width = 0
  height = 0
}

export class _ListEntryRow {
  /** calculated total Height at the bottom of this entry */
  listHeight = 0
  /** Maintain the height of the row. A Byte in the original, which has no room for several lines on a large screen. */
  height = 0
  /** Holds the array of ListEntry Cells */
  cell: _ListEntryCell[] | null = null

  /** memcpy: both rows have the same cells afterwards */
  set(that: _ListEntryRow): this { this.listHeight = that.listHeight; this.height = that.height; this.cell = that.cell; return this }
}

export class _ListboxData {
  /** Max Number of entries in the list, a Short */
  listLength = 0
  /** Number of Columns each line has, a Short */
  columns = 0
  /** Holds the percentage value of each column */
  columnWidthPercentage: number[] | null = null
  /** If add exceeds number of lines in display scroll up automatically */
  autoScroll = false
  /** If add exceeds number of entries in list delete top entry automatically */
  autoPurge = false
  /** Automatically create the up/down/slider buttons */
  scrollBar = false
  /** Allow for multiple selections */
  multiSelect = false
  /** Do not allow users to unselect from a listbox */
  forceSelect = false
  /** If we're looking at the bottom of the listbox when a new entry is added, scroll up automatically */
  scrollIfAtEnd = false
  /** Audio click feedback? */
  audioFeedback = false
  /** column widths based off of user input */
  columnWidth: number[] | null = null
  /** ListEntryRows that we create when we first create the List */
  listData: _ListEntryRow[] | null = null
  upButton: GameWindow | null = null
  downButton: GameWindow | null = null
  slider: GameWindow | null = null
  /** total height of all entries */
  totalHeight = 0
  /** End Insertion position, a Short */
  endPos = 0
  /** Insertion position, a Short */
  insertPos = 0
  /** Position of current selected entry (for SINGLE select) */
  selectPos = 0
  /** selections (for MULTI select) */
  selections: number[] | null = null
  /** Height in pixels of listbox display region this is computed based on the existance of a title or not. */
  displayHeight = 0
  doubleClickTime = 0
  /** Position of current display entry in pixels. A Short in the original, as displayHeight is. */
  displayPos = 0

  clone(): _ListboxData {
    const that = new _ListboxData()
    that.listLength = this.listLength
    that.columns = this.columns
    that.columnWidthPercentage = this.columnWidthPercentage
    that.autoScroll = this.autoScroll
    that.autoPurge = this.autoPurge
    that.scrollBar = this.scrollBar
    that.multiSelect = this.multiSelect
    that.forceSelect = this.forceSelect
    that.scrollIfAtEnd = this.scrollIfAtEnd
    that.audioFeedback = this.audioFeedback
    that.columnWidth = this.columnWidth
    that.listData = this.listData
    that.upButton = this.upButton
    that.downButton = this.downButton
    that.slider = this.slider
    that.totalHeight = this.totalHeight
    that.endPos = this.endPos
    that.insertPos = this.insertPos
    that.selectPos = this.selectPos
    that.selections = this.selections
    that.displayHeight = this.displayHeight
    that.doubleClickTime = this.doubleClickTime
    that.displayPos = this.displayPos
    return that
  }
}

export class _ComboBoxData {
  /** Determines if the Combo box is a combo box or a dropdown box */
  isEditable = false
  /** Holds the count for the maximum displayed in the lisbox before the slider appears */
  maxDisplay = 0
  /** Holds how many characters can be in the listbox/edit box. */
  maxChars = 0
  asciiOnly = false
  lettersAndNumbersOnly = false
  /** Needed for the listbox component of the combo box */
  listboxData: _ListboxData | null = null
  /** Needed for the text entry component of the combo box */
  entryData: _EntryData | null = null
  /** A flag we'll use that'll determine if we hide the listbox or not when selected */
  dontHide = false
  /** Current number of entries. */
  entryCount = 0
  dropDownButton: GameWindow | null = null
  editBox: GameWindow | null = null
  listBox: GameWindow | null = null

  clone(): _ComboBoxData {
    const that = new _ComboBoxData()
    that.isEditable = this.isEditable
    that.maxDisplay = this.maxDisplay
    that.maxChars = this.maxChars
    that.asciiOnly = this.asciiOnly
    that.lettersAndNumbersOnly = this.lettersAndNumbersOnly
    that.listboxData = this.listboxData
    that.entryData = this.entryData
    that.dontHide = this.dontHide
    that.entryCount = this.entryCount
    that.dropDownButton = this.dropDownButton
    that.editBox = this.editBox
    that.listBox = this.listBox
    return that
  }
}

export class _RadioButtonData {
  /** screen identifier */
  screen = 0
  /** group identifier */
  group = 0

  clone(): _RadioButtonData {
    const that = new _RadioButtonData()
    that.screen = this.screen
    that.group = this.group
    return that
  }
}

export class _PushButtonData {
  /** We only want to draw the clock if, well, we want to. An UnsignedByte */
  drawClock = 0
  /** The percentage of the clock we want to draw */
  percentClock = 0
  colorClock = 0
  drawBorder = false
  colorBorder = 0
  /** random additional data we can set */
  userData: unknown = null
  /** An overlay image (like a veterancy symbol) */
  overlayImage: Image | null = null
  /** use an alternitive sound if one is set */
  altSound = ''
}

export class _TabControlData {
  tabOrientation = 0
  tabEdge = 0
  tabWidth = 0
  tabHeight = 0
  tabCount = 0
  subPanes: (GameWindow | null)[] = Array.from({ length: NUM_TAB_PANES }, () => null)
  /** tabCount will control how many even exist. Individual ones can be disabled */
  subPaneDisabled: boolean[] = Array.from({ length: NUM_TAB_PANES }, () => false)
  paneBorder = 0
  activeTab = 0
  tabsLeftLimit = 0
  tabsRightLimit = 0
  tabsTopLimit = 0
  tabsBottomLimit = 0

  clone(): _TabControlData {
    const that = new _TabControlData()
    that.tabOrientation = this.tabOrientation
    that.tabEdge = this.tabEdge
    that.tabWidth = this.tabWidth
    that.tabHeight = this.tabHeight
    that.tabCount = this.tabCount
    that.subPanes = this.subPanes.slice()
    that.subPaneDisabled = this.subPaneDisabled.slice()
    that.paneBorder = this.paneBorder
    that.activeTab = this.activeTab
    that.tabsLeftLimit = this.tabsLeftLimit
    that.tabsRightLimit = this.tabsRightLimit
    that.tabsTopLimit = this.tabsTopLimit
    that.tabsBottomLimit = this.tabsBottomLimit
    return that
  }
}
