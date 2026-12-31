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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Gadget.h. Take this line away when the file is translated.

import { DisplayString, GameWindow, Image, WindowMsgHandledType, untranslated } from './all.ts'

export class _GadgetMsg {
  window: GameWindow | null = null
  data: number = 0
  data2: number = 0
}

export class _SliderMsg {
  window: GameWindow | null = null
  minVal: number = 0
  maxVal: number = 0
  position: number = 0
}

export class _ListboxMsg {
  window: GameWindow | null = null
  position: number = 0
}

export class _SliderData {
  minVal: number = 0
  maxVal: number = 0
  numTicks: number = 0
  position: number = 0
}

export class _EntryData {
  text: DisplayString | null = null
  sText: DisplayString | null = null
  constructText: DisplayString | null = null
  secretText: boolean = false
  numericalOnly: boolean = false
  alphaNumericalOnly: boolean = false
  aSCIIOnly: boolean = false
  maxTextLen: number = 0
  receivedUnichar: boolean = false
  drawTextFromStart: boolean = false
  constructList: GameWindow | null = null
  charPos: number = 0
  conCharPos: number = 0
}

export class _TextData {
  text: DisplayString | null = null
  centered: boolean = false
  centeredVertically: boolean = false
  leftMargin: number = 0
  topMargin: number = 0
}

export class _ListEntryCell {
  cellType: number = 0
  color: number = 0
  data: void | null = null
  userData: void | null = null
  width: number = 0
  height: number = 0
}

export class _ListEntryRow {
  listHeight: number = 0
  height: number = 0
  cell: _ListEntryCell | null = null
}

export class _ListboxData {
  listLength: number = 0
  columns: number = 0
  columnWidthPercentage: number | null = null
  autoScroll: boolean = false
  autoPurge: boolean = false
  scrollBar: boolean = false
  multiSelect: boolean = false
  forceSelect: boolean = false
  scrollIfAtEnd: boolean = false
  audioFeedback: boolean = false
  columnWidth: number | null = null
  listData: _ListEntryRow | null = null
  upButton: GameWindow | null = null
  downButton: GameWindow | null = null
  slider: GameWindow | null = null
  totalHeight: number = 0
  endPos: number = 0
  insertPos: number = 0
  selectPos: number = 0
  selections: number | null = null
  displayHeight: number = 0
  doubleClickTime: number = 0
  displayPos: number = 0
}

export class _ComboBoxData {
  isEditable: boolean = false
  maxDisplay: number = 0
  maxChars: number = 0
  asciiOnly: boolean = false
  lettersAndNumbersOnly: boolean = false
  listboxData: _ListboxData | null = null
  entryData: _EntryData | null = null
  dontHide: boolean = false
  entryCount: number = 0
  dropDownButton: GameWindow | null = null
  editBox: GameWindow | null = null
  listBox: GameWindow | null = null
}

export class _RadioButtonData {
  screen: number = 0
  group: number = 0
}

export class _PushButtonData {
  drawClock: number = 0
  percentClock: number = 0
  colorClock: number = 0
  drawBorder: boolean = false
  colorBorder: number = 0
  userData: void | null = null
  overlayImage: Image | null = null
  altSound: string = ''
}

export class _TabControlData {
  tabOrientation: number = 0
  tabEdge: number = 0
  tabWidth: number = 0
  tabHeight: number = 0
  tabCount: number = 0
  subPanes: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  subPaneDisabled: (boolean)[] = Array.from({ length: 8 }, () => false)
  paneBorder: number = 0
  activeTab: number = 0
  tabsLeftLimit: number = 0
  tabsRightLimit: number = 0
  tabsTopLimit: number = 0
  tabsBottomLimit: number = 0
}

export function GadgetPushButtonSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetPushButtonSystem') }

export function GadgetPushButtonInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetPushButtonInput') }

export function GadgetCheckBoxInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetCheckBoxInput') }

export function GadgetCheckBoxSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetCheckBoxSystem') }

export function GadgetRadioButtonInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetRadioButtonInput') }

export function GadgetRadioButtonSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetRadioButtonSystem') }

export function GadgetTabControlInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetTabControlInput') }

export function GadgetTabControlSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetTabControlSystem') }

export function GadgetListBoxInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetListBoxInput') }

export function GadgetListBoxMultiInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetListBoxMultiInput') }

export function GadgetListBoxSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetListBoxSystem') }

export function GadgetHorizontalSliderInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetHorizontalSliderInput') }

export function GadgetHorizontalSliderSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetHorizontalSliderSystem') }

export function GadgetVerticalSliderInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetVerticalSliderInput') }

export function GadgetVerticalSliderSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetVerticalSliderSystem') }

export function GadgetProgressBarSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetProgressBarSystem') }

export function GadgetStaticTextInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetStaticTextInput') }

export function GadgetStaticTextSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetStaticTextSystem') }

export function GadgetTextEntryInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetTextEntryInput') }

export function GadgetTextEntrySystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetTextEntrySystem') }

export function GadgetComboBoxInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetComboBoxInput') }

export function GadgetComboBoxSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GadgetComboBoxSystem') }

export function InitializeEntryGadget(): boolean { return untranslated('InitializeEntryGadget') }

export function ShutdownEntryGadget(): boolean { return untranslated('ShutdownEntryGadget') }

export function InformEntry(c: number): void { return untranslated('InformEntry') }

export function GetListboxTopEntry(list: _ListboxData): number { return untranslated('GetListboxTopEntry') }
