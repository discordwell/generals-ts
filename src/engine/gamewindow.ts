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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GameWindow.h. Take this line away when the file is translated.

import { GameFont, ICoord2D, IRegion2D, Image, type Ref, type TransitionWindow, WinInstanceData, WindowLayout, WindowMsgHandledType, blank, untranslated } from './all.ts'

export class WindowMessageBoxData {
  yesCallback: ((...args: any[]) => any) | null = null
  noCallback: ((...args: any[]) => any) | null = null
  okCallback: ((...args: any[]) => any) | null = null
  cancelCallback: ((...args: any[]) => any) | null = null
}

export class GameWindowEditData {
  systemCallbackString: string = ''
  inputCallbackString: string = ''
  tooltipCallbackString: string = ''
  drawCallbackString: string = ''
}

export class GameWindow {
  m_status: number = 0
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_region: IRegion2D = blank(() => new IRegion2D())
  m_cursorX: number = 0
  m_cursorY: number = 0
  m_userData: void | null = null
  m_instData: WinInstanceData = blank(() => new WinInstanceData())
  m_inputData: void | null = null
  m_input: ((...args: any[]) => any) | null = null
  m_system: ((...args: any[]) => any) | null = null
  m_draw: ((...args: any[]) => any) | null = null
  m_tooltip: ((...args: any[]) => any) | null = null
  m_next: GameWindow | null = null
  m_prev: GameWindow | null = null
  m_parent: GameWindow | null = null
  m_child: GameWindow | null = null
  m_nextLayout: GameWindow | null = null
  m_prevLayout: GameWindow | null = null
  m_layout: WindowLayout | null = null
  m_editData: GameWindowEditData | null = null
  m_transitionWindows: TransitionWindow[] = []
  constructor() {  }
  destroy(): void { return untranslated('GameWindow::~GameWindow') }
  winDrawBorder(): void { return untranslated('GameWindow::winDrawBorder = 0') }
  winSetWindowId(id: number): number { return untranslated('GameWindow::winSetWindowId') }
  winGetWindowId(): number { return untranslated('GameWindow::winGetWindowId') }
  winSetSize(width: number, height: number): number { return untranslated('GameWindow::winSetSize') }
  winGetSize(width: Ref<number> | null, height: Ref<number> | null): number { return untranslated('GameWindow::winGetSize') }
  winActivate(): number { return untranslated('GameWindow::winActivate') }
  winBringToTop(): number { return untranslated('GameWindow::winBringToTop') }
  winEnable(enable: boolean): number { return untranslated('GameWindow::winEnable') }
  winGetEnabled(): boolean { return untranslated('GameWindow::winGetEnabled') }
  winHide(hide: boolean): number { return untranslated('GameWindow::winHide') }
  winIsHidden(): boolean { return untranslated('GameWindow::winIsHidden') }
  winSetStatus(status: number): number { return untranslated('GameWindow::winSetStatus') }
  winClearStatus(status: number): number { return untranslated('GameWindow::winClearStatus') }
  winGetStatus(): number { return untranslated('GameWindow::winGetStatus') }
  winGetStyle(): number { return untranslated('GameWindow::winGetStyle') }
  winNextTab(): number { return untranslated('GameWindow::winNextTab') }
  winPrevTab(): number { return untranslated('GameWindow::winPrevTab') }
  winSetPosition(x: number, y: number): number { return untranslated('GameWindow::winSetPosition') }
  winGetPosition(x: Ref<number> | null, y: Ref<number> | null): number { return untranslated('GameWindow::winGetPosition') }
  winGetScreenPosition(x: Ref<number> | null, y: Ref<number> | null): number { return untranslated('GameWindow::winGetScreenPosition') }
  winGetRegion(region: IRegion2D | null): number { return untranslated('GameWindow::winGetRegion') }
  winSetCursorPosition(x: number, y: number): number { return untranslated('GameWindow::winSetCursorPosition') }
  winGetCursorPosition(x: Ref<number> | null, y: Ref<number> | null): number { return untranslated('GameWindow::winGetCursorPosition') }
  winSetEnabledImage(index: number, image: Image | null): number { return untranslated('GameWindow::winSetEnabledImage') }
  winSetEnabledColor(index: number, color: number): number { return untranslated('GameWindow::winSetEnabledColor') }
  winSetEnabledBorderColor(index: number, color: number): number { return untranslated('GameWindow::winSetEnabledBorderColor') }
  winGetEnabledImage(index: number): Image | null { return untranslated('GameWindow::winGetEnabledImage') }
  winGetEnabledColor(index: number): number { return untranslated('GameWindow::winGetEnabledColor') }
  winGetEnabledBorderColor(index: number): number { return untranslated('GameWindow::winGetEnabledBorderColor') }
  winSetDisabledImage(index: number, image: Image | null): number { return untranslated('GameWindow::winSetDisabledImage') }
  winSetDisabledColor(index: number, color: number): number { return untranslated('GameWindow::winSetDisabledColor') }
  winSetDisabledBorderColor(index: number, color: number): number { return untranslated('GameWindow::winSetDisabledBorderColor') }
  winGetDisabledImage(index: number): Image | null { return untranslated('GameWindow::winGetDisabledImage') }
  winGetDisabledColor(index: number): number { return untranslated('GameWindow::winGetDisabledColor') }
  winGetDisabledBorderColor(index: number): number { return untranslated('GameWindow::winGetDisabledBorderColor') }
  winSetHiliteImage(index: number, image: Image | null): number { return untranslated('GameWindow::winSetHiliteImage') }
  winSetHiliteColor(index: number, color: number): number { return untranslated('GameWindow::winSetHiliteColor') }
  winSetHiliteBorderColor(index: number, color: number): number { return untranslated('GameWindow::winSetHiliteBorderColor') }
  winGetHiliteImage(index: number): Image | null { return untranslated('GameWindow::winGetHiliteImage') }
  winGetHiliteColor(index: number): number { return untranslated('GameWindow::winGetHiliteColor') }
  winGetHiliteBorderColor(index: number): number { return untranslated('GameWindow::winGetHiliteBorderColor') }
  winDrawWindow(): number { return untranslated('GameWindow::winDrawWindow') }
  winSetDrawOffset(x: number, y: number): void { return untranslated('GameWindow::winSetDrawOffset') }
  winGetDrawOffset(x: Ref<number> | null, y: Ref<number> | null): void { return untranslated('GameWindow::winGetDrawOffset') }
  winSetHiliteState(state: boolean): void { return untranslated('GameWindow::winSetHiliteState') }
  winSetTooltip(tip: string): void { return untranslated('GameWindow::winSetTooltip') }
  getTooltipDelay(): number { return untranslated('GameWindow::getTooltipDelay') }
  setTooltipDelay(delay: number): void { return untranslated('GameWindow::setTooltipDelay') }
  winSetText(newText: string): number { return untranslated('GameWindow::winSetText') }
  winGetText(): string { return untranslated('GameWindow::winGetText') }
  winGetTextLength(): number { return untranslated('GameWindow::winGetTextLength') }
  winGetFont(): GameFont | null { return untranslated('GameWindow::winGetFont') }
  winSetFont(font: GameFont | null): void { return untranslated('GameWindow::winSetFont') }
  winSetEnabledTextColors(color: number, borderColor: number): void { return untranslated('GameWindow::winSetEnabledTextColors') }
  winSetDisabledTextColors(color: number, borderColor: number): void { return untranslated('GameWindow::winSetDisabledTextColors') }
  winSetIMECompositeTextColors(color: number, borderColor: number): void { return untranslated('GameWindow::winSetIMECompositeTextColors') }
  winSetHiliteTextColors(color: number, borderColor: number): void { return untranslated('GameWindow::winSetHiliteTextColors') }
  winGetEnabledTextColor(): number { return untranslated('GameWindow::winGetEnabledTextColor') }
  winGetEnabledTextBorderColor(): number { return untranslated('GameWindow::winGetEnabledTextBorderColor') }
  winGetDisabledTextColor(): number { return untranslated('GameWindow::winGetDisabledTextColor') }
  winGetDisabledTextBorderColor(): number { return untranslated('GameWindow::winGetDisabledTextBorderColor') }
  winGetIMECompositeTextColor(): number { return untranslated('GameWindow::winGetIMECompositeTextColor') }
  winGetIMECompositeBorderColor(): number { return untranslated('GameWindow::winGetIMECompositeBorderColor') }
  winGetHiliteTextColor(): number { return untranslated('GameWindow::winGetHiliteTextColor') }
  winGetHiliteTextBorderColor(): number { return untranslated('GameWindow::winGetHiliteTextBorderColor') }
  winSetInstanceData(data: WinInstanceData | null): number { return untranslated('GameWindow::winSetInstanceData') }
  winGetInstanceData(): WinInstanceData | null { return untranslated('GameWindow::winGetInstanceData') }
  winGetUserData(): void | null { return untranslated('GameWindow::winGetUserData') }
  winSetUserData(userData: void | null): void { return untranslated('GameWindow::winSetUserData') }
  winSetParent(parent: GameWindow | null): number { return untranslated('GameWindow::winSetParent') }
  winGetParent(): GameWindow | null { return untranslated('GameWindow::winGetParent') }
  winIsChild(child: GameWindow | null): boolean { return untranslated('GameWindow::winIsChild') }
  winGetChild(): GameWindow | null { return untranslated('GameWindow::winGetChild') }
  winSetOwner(owner: GameWindow | null): number { return untranslated('GameWindow::winSetOwner') }
  winGetOwner(): GameWindow | null { return untranslated('GameWindow::winGetOwner') }
  winSetNext(next: GameWindow | null): void { return untranslated('GameWindow::winSetNext') }
  winSetPrev(prev: GameWindow | null): void { return untranslated('GameWindow::winSetPrev') }
  winGetNext(): GameWindow | null { return untranslated('GameWindow::winGetNext') }
  winGetPrev(): GameWindow | null { return untranslated('GameWindow::winGetPrev') }
  winSetNextInLayout(next: GameWindow | null): void { return untranslated('GameWindow::winSetNextInLayout') }
  winSetPrevInLayout(prev: GameWindow | null): void { return untranslated('GameWindow::winSetPrevInLayout') }
  winSetLayout(layout: WindowLayout | null): void { return untranslated('GameWindow::winSetLayout') }
  winGetLayout(): WindowLayout | null { return untranslated('GameWindow::winGetLayout') }
  winGetNextInLayout(): GameWindow | null { return untranslated('GameWindow::winGetNextInLayout') }
  winGetPrevInLayout(): GameWindow | null { return untranslated('GameWindow::winGetPrevInLayout') }
  winSetSystemFunc(system: ((...args: any[]) => any) | null): number { return untranslated('GameWindow::winSetSystemFunc') }
  winSetInputFunc(input: ((...args: any[]) => any) | null): number { return untranslated('GameWindow::winSetInputFunc') }
  winSetDrawFunc(draw: ((...args: any[]) => any) | null): number { return untranslated('GameWindow::winSetDrawFunc') }
  winSetTooltipFunc(tooltip: ((...args: any[]) => any) | null): number { return untranslated('GameWindow::winSetTooltipFunc') }
  winSetCallbacks(input: ((...args: any[]) => any) | null, draw: ((...args: any[]) => any) | null, tooltip: ((...args: any[]) => any) | null): number { return untranslated('GameWindow::winSetCallbacks') }
  winPointInWindow(x: number, y: number): boolean { return untranslated('GameWindow::winPointInWindow') }
  winPointInChild(x: number, y: number, ignoreEnableCheck?: boolean, playDisabledSound?: boolean): GameWindow | null { return untranslated('GameWindow::winPointInChild') }
  winPointInAnyChild(x: number, y: number, ignoreHidden: boolean, ignoreEnableCheck?: boolean): GameWindow | null { return untranslated('GameWindow::winPointInAnyChild') }
  winGetInputFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindow::winGetInputFunc') }
  winGetSystemFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindow::winGetSystemFunc') }
  winGetDrawFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindow::winGetDrawFunc') }
  winGetTooltipFunc(): ((...args: any[]) => any) | null { return untranslated('GameWindow::winGetTooltipFunc') }
  winSetEditData(editData: GameWindowEditData | null): void { return untranslated('GameWindow::winSetEditData') }
  winGetEditData(): GameWindowEditData | null { return untranslated('GameWindow::winGetEditData') }
  freeImages(): void { return untranslated('GameWindow::freeImages') }
  linkTransitionWindow(transitionWindow: TransitionWindow): void { return untranslated('GameWindow::linkTransitionWindow') }
  unlinkTransitionWindow(transitionWindow: TransitionWindow): void { return untranslated('GameWindow::unlinkTransitionWindow') }
  unlinkFromTransitionWindows(): void { return untranslated('GameWindow::unlinkFromTransitionWindows') }
  isEnabled(): boolean { return untranslated('GameWindow::isEnabled') }
  normalizeWindowRegion(): void { return untranslated('GameWindow::normalizeWindowRegion') }
  findFirstLeaf(): GameWindow | null { return untranslated('GameWindow::findFirstLeaf') }
  findLastLeaf(): GameWindow | null { return untranslated('GameWindow::findLastLeaf') }
  findPrevLeaf(): GameWindow | null { return untranslated('GameWindow::findPrevLeaf') }
  findNextLeaf(): GameWindow | null { return untranslated('GameWindow::findNextLeaf') }
}

export class ModalWindow {
  window: GameWindow | null = null
  next: ModalWindow | null = null
  destroy(): void { return untranslated('ModalWindow::~ModalWindow') }
}

export function GameWinDefaultDraw(window: GameWindow | null, instData: WinInstanceData | null): void { return untranslated('GameWinDefaultDraw') }

export function GameWinDefaultSystem(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GameWinDefaultSystem') }

export function GameWinDefaultInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GameWinDefaultInput') }

export function GameWinBlockInput(window: GameWindow | null, msg: number, mData1: number, mData2: number): WindowMsgHandledType { return untranslated('GameWinBlockInput') }

export function GameWinDefaultTooltip(window: GameWindow | null, instData: WinInstanceData | null, mouse: number): void { return untranslated('GameWinDefaultTooltip') }
