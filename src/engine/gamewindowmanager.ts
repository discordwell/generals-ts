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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GameWindowManager.h. Take this line away when the file is translated.

import { type Bool, GameFont, GameWindow, GameWindowMessage, ICoord2D, Image, type Int, ModalWindow, type Ref, SubsystemInterface, type UnsignedShort, WinInputReturnCode, WinInstanceData, WindowLayout, WindowMsgHandledType, _ComboBoxData, _EntryData, _ListboxData, _RadioButtonData, _SliderData, _TabControlData, _TextData, untranslated } from './all.ts'

export class WindowLayoutInfo {
  version: number = 0
  init: ((...args: any[]) => any) | null = null
  update: ((...args: any[]) => any) | null = null
  shutdown: ((...args: any[]) => any) | null = null
  initNameString: string = ''
  updateNameString: string = ''
  shutdownNameString: string = ''
  windows: (GameWindow | null)[] = []
  constructor() {  }
}

export class GameWindowManager extends SubsystemInterface {
  m_windowList: GameWindow | null = null
  m_windowTail: GameWindow | null = null
  m_destroyList: GameWindow | null = null
  m_currMouseRgn: GameWindow | null = null
  m_mouseCaptor: GameWindow | null = null
  m_keyboardFocus: GameWindow | null = null
  m_modalHead: ModalWindow | null = null
  m_grabWindow: GameWindow | null = null
  m_loneWindow: GameWindow | null = null
  m_tabList: (GameWindow | null)[] = []
  m_cursorBitmap: Image | null = null
  m_captureFlags: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  /** Of the reference: true for the one that a run without a screen has. */
  isDummy(): boolean { return false }
  override destroy(): void { return untranslated('GameWindowManager::~GameWindowManager') }
  override init(): void { return untranslated('GameWindowManager::init') }
  override reset(): void { return untranslated('GameWindowManager::reset') }
  override update(): void { return untranslated('GameWindowManager::update') }
  allocateNewWindow(): GameWindow | null { return untranslated('GameWindowManager::allocateNewWindow = 0') }
  linkWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::linkWindow') }
  unlinkWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::unlinkWindow') }
  unlinkChildWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::unlinkChildWindow') }
  insertWindowAheadOf(window: GameWindow | null, aheadOf: GameWindow | null): void { return untranslated('GameWindowManager::insertWindowAheadOf') }
  getPushButtonImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getPushButtonImageDrawFunc = 0') }
  getPushButtonDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getPushButtonDrawFunc = 0') }
  getCheckBoxImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getCheckBoxImageDrawFunc = 0') }
  getCheckBoxDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getCheckBoxDrawFunc = 0') }
  getRadioButtonImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getRadioButtonImageDrawFunc = 0') }
  getRadioButtonDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getRadioButtonDrawFunc = 0') }
  getTabControlImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getTabControlImageDrawFunc = 0') }
  getTabControlDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getTabControlDrawFunc = 0') }
  getListBoxImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getListBoxImageDrawFunc = 0') }
  getListBoxDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getListBoxDrawFunc = 0') }
  getComboBoxImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getComboBoxImageDrawFunc = 0') }
  getComboBoxDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getComboBoxDrawFunc = 0') }
  getHorizontalSliderImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getHorizontalSliderImageDrawFunc = 0') }
  getHorizontalSliderDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getHorizontalSliderDrawFunc = 0') }
  getVerticalSliderImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getVerticalSliderImageDrawFunc = 0') }
  getVerticalSliderDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getVerticalSliderDrawFunc = 0') }
  getProgressBarImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getProgressBarImageDrawFunc = 0') }
  getProgressBarDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getProgressBarDrawFunc = 0') }
  getStaticTextImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getStaticTextImageDrawFunc = 0') }
  getStaticTextDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getStaticTextDrawFunc = 0') }
  getTextEntryImageDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getTextEntryImageDrawFunc = 0') }
  getTextEntryDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getTextEntryDrawFunc = 0') }
  getDefaultDraw(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getDefaultDraw') }
  getDefaultSystem(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getDefaultSystem') }
  getDefaultInput(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getDefaultInput') }
  getDefaultTooltip(): ((...args: any[]) => any) | null { return untranslated('GameWindowManager::getDefaultTooltip') }
  gogoMessageBox(x: number, y: number, width: number, height: number, buttonFlags: number, titleString: string, bodyString: string, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null, okCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null): GameWindow | null { return untranslated('GameWindowManager::gogoMessageBox') }
  gogoMessageBox_Int_Int_Int_Int_UnsignedShort_UnicodeString_UnicodeString_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_Bool(x: number, y: number, width: number, height: number, buttonFlags: number, titleString: string, bodyString: string, yesCallback: ((...args: any[]) => any) | null, noCallback: ((...args: any[]) => any) | null, okCallback: ((...args: any[]) => any) | null, cancelCallback: ((...args: any[]) => any) | null, useLogo: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoMessageBox(Int, Int, Int, Int, UnsignedShort, UnicodeString, UnicodeString, GameWinMsgBoxFunc, GameWinMsgBoxFunc, GameWinMsgBoxFunc, GameWinMsgBoxFunc, Bool)') }
  gogoGadgetPushButton(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetPushButton') }
  gogoGadgetCheckbox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetCheckbox') }
  gogoGadgetRadioButton(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, rData: _RadioButtonData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetRadioButton') }
  gogoGadgetTabControl(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, rData: _TabControlData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetTabControl') }
  gogoGadgetListBox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, listboxData: _ListboxData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetListBox') }
  gogoGadgetSlider(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, sliderData: _SliderData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetSlider') }
  gogoGadgetProgressBar(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetProgressBar') }
  gogoGadgetStaticText(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, textData: _TextData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetStaticText') }
  gogoGadgetTextEntry(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, entryData: _EntryData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetTextEntry') }
  gogoGadgetComboBox(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData | null, comboBoxDataTemplate: _ComboBoxData | null, defaultFont: GameFont | null, defaultVisual: boolean): GameWindow | null { return untranslated('GameWindowManager::gogoGadgetComboBox') }
  assignDefaultGadgetLook(gadget: GameWindow | null, defaultFont: GameFont | null, assignVisual: boolean): void { return untranslated('GameWindowManager::assignDefaultGadgetLook') }
  winCreateFromScript(filename: string, info?: WindowLayoutInfo | null): GameWindow | null { return untranslated('GameWindowManager::winCreateFromScript') }
  winCreateLayout(filename: string): WindowLayout | null { return untranslated('GameWindowManager::winCreateLayout') }
  freeStaticStrings(): void { return untranslated('GameWindowManager::freeStaticStrings') }
  winCreate(parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, system: ((...args: any[]) => any) | null, instData?: WinInstanceData | null): GameWindow | null { return untranslated('GameWindowManager::winCreate') }
  winDestroy(window: GameWindow | null): number { return untranslated('GameWindowManager::winDestroy') }
  winDestroyAll(): number { return untranslated('GameWindowManager::winDestroyAll') }
  winGetWindowList(): GameWindow | null { return untranslated('GameWindowManager::winGetWindowList') }
  hideWindowsInRange(baseWindow: GameWindow | null, first: number, last: number, hideFlag: boolean): void { return untranslated('GameWindowManager::hideWindowsInRange') }
  enableWindowsInRange(baseWindow: GameWindow | null, first: number, last: number, enableFlag: boolean): void { return untranslated('GameWindowManager::enableWindowsInRange') }
  windowHiding(window: GameWindow | null): void { return untranslated('GameWindowManager::windowHiding') }
  winRepaint(): void { return untranslated('GameWindowManager::winRepaint') }
  winNextTab(window: GameWindow | null): void { return untranslated('GameWindowManager::winNextTab') }
  winPrevTab(window: GameWindow | null): void { return untranslated('GameWindowManager::winPrevTab') }
  registerTabList(tabList: (GameWindow | null)[]): void { return untranslated('GameWindowManager::registerTabList') }
  clearTabList(): void { return untranslated('GameWindowManager::clearTabList') }
  winProcessMouseEvent(msg: GameWindowMessage, mousePos: ICoord2D | null, data: unknown): WinInputReturnCode { return untranslated('GameWindowManager::winProcessMouseEvent') }
  winProcessKey(key: number, state: number): WinInputReturnCode { return untranslated('GameWindowManager::winProcessKey') }
  winGetFocus(): GameWindow | null { return untranslated('GameWindowManager::winGetFocus') }
  winSetFocus(window: GameWindow | null): number { return untranslated('GameWindowManager::winSetFocus') }
  winSetGrabWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::winSetGrabWindow') }
  winGetGrabWindow(): GameWindow | null { return untranslated('GameWindowManager::winGetGrabWindow') }
  winSetLoneWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::winSetLoneWindow') }
  isEnabled(win: GameWindow | null): boolean { return untranslated('GameWindowManager::isEnabled') }
  isHidden(win: GameWindow | null): boolean { return untranslated('GameWindowManager::isHidden') }
  addWindowToParent(window: GameWindow | null, parent: GameWindow | null): void { return untranslated('GameWindowManager::addWindowToParent') }
  addWindowToParentAtEnd(window: GameWindow | null, parent: GameWindow | null): void { return untranslated('GameWindowManager::addWindowToParentAtEnd') }
  winSendSystemMsg(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType { return untranslated('GameWindowManager::winSendSystemMsg') }
  winSendInputMsg(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GameWindowManager::winSendInputMsg') }
  winGetWindowFromId(window: GameWindow | null, id: number): GameWindow | null { return untranslated('GameWindowManager::winGetWindowFromId') }
  winCapture(window: GameWindow | null): number { return untranslated('GameWindowManager::winCapture') }
  winRelease(window: GameWindow | null): number { return untranslated('GameWindowManager::winRelease') }
  winGetCapture(): GameWindow | null { return untranslated('GameWindowManager::winGetCapture') }
  winSetModal(window: GameWindow | null): number { return untranslated('GameWindowManager::winSetModal') }
  winUnsetModal(window: GameWindow | null): number { return untranslated('GameWindowManager::winUnsetModal') }
  winDrawImage(image: Image | null, startX: number, startY: number, endX: number, endY: number, color?: number): void { return untranslated('GameWindowManager::winDrawImage') }
  winFillRect(color: number, width: number, startX: number, startY: number, endX: number, endY: number): void { return untranslated('GameWindowManager::winFillRect') }
  winOpenRect(color: number, width: number, startX: number, startY: number, endX: number, endY: number): void { return untranslated('GameWindowManager::winOpenRect') }
  winDrawLine(color: number, width: number, startX: number, startY: number, endX: number, endY: number): void { return untranslated('GameWindowManager::winDrawLine') }
  winMakeColor(red: number, green: number, blue: number, alpha: number): number { return untranslated('GameWindowManager::winMakeColor') }
  winFindImage(name: string | null): Image | null { return untranslated('GameWindowManager::winFindImage') }
  winFontHeight(font: GameFont | null): number { return untranslated('GameWindowManager::winFontHeight') }
  winIsDigit(c: number): number { return untranslated('GameWindowManager::winIsDigit') }
  winIsAscii(c: number): number { return untranslated('GameWindowManager::winIsAscii') }
  winIsAlNum(c: number): number { return untranslated('GameWindowManager::winIsAlNum') }
  winFormatText(font: GameFont | null, text: string, color: number, x: number, y: number, width: number, height: number): void { return untranslated('GameWindowManager::winFormatText') }
  winGetTextSize(font: GameFont | null, text: string, width: Ref<number> | null, height: Ref<number> | null, maxWidth: number): void { return untranslated('GameWindowManager::winGetTextSize') }
  winTextLabelToText(label: string): string { return untranslated('GameWindowManager::winTextLabelToText') }
  winFindFont(fontName: string, pointSize: number, bold: boolean): GameFont | null { return untranslated('GameWindowManager::winFindFont') }
  initTestGUI(): boolean { return untranslated('GameWindowManager::initTestGUI') }
  getWindowUnderCursor(x: number, y: number, ignoreEnabled?: boolean): GameWindow | null { return untranslated('GameWindowManager::getWindowUnderCursor') }
  processDestroyList(): void { return untranslated('GameWindowManager::processDestroyList') }
  drawWindow(window: GameWindow | null): number { return untranslated('GameWindowManager::drawWindow') }
  dumpWindow(window: GameWindow | null): void { return untranslated('GameWindowManager::dumpWindow') }
}

export function PassSelectedButtonsToParentSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('PassSelectedButtonsToParentSystem') }

export function PassMessagesToParentSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('PassMessagesToParentSystem') }
