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

// Translated to TypeScript and changed: W3DTabControl.cpp. The eight copies of the C++, one for each tab, are a loop here.

import {
  G, GTC_TAB_0, type GameWindow, NUM_TAB_PANES, TP_BOTTOM_SIDE, TP_TOP_SIDE, W3DGameWinDefaultDraw, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH, WIN_STATUS_BORDER, WIN_STATUS_SEE_THRU,
  type WinInstanceData, type _TabControlData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)

/** The background, and then drawTab for each tab, with its number and its place. */
function drawTabs(tabControl: GameWindow, instData: WinInstanceData, drawTab: (tabControl: GameWindow, tabData: _TabControlData, tab: number, tabX: number, tabY: number) => void): void {
  // Draw the background
  W3DGameWinDefaultDraw(tabControl, instData)
  if (BitTest(tabControl.winGetStatus(), WIN_STATUS_BORDER) && !BitTest(tabControl.winGetStatus(), WIN_STATUS_SEE_THRU)) tabControl.winDrawBorder()

  const tabData = tabControl.winGetUserData() as _TabControlData
  tabControl.winGetScreenPosition(x, y)
  let tabX = x.value + tabData.tabsLeftLimit
  let tabY = y.value + tabData.tabsTopLimit
  const horizontal = tabData.tabEdge === TP_TOP_SIDE || tabData.tabEdge === TP_BOTTOM_SIDE

  for (let i = 0; i < NUM_TAB_PANES && i < tabData.tabCount; i++) {
    drawTab(tabControl, tabData, i, tabX, tabY)
    if (horizontal) tabX += tabData.tabWidth
    else tabY += tabData.tabHeight
  }
}

function drawColoredTab(tabControl: GameWindow, tabData: _TabControlData, i: number, tabX: number, tabY: number): void {
  let color: number
  let border: number
  if (tabData.subPaneDisabled[i]) {
    color = tabControl.winGetDisabledColor(GTC_TAB_0 + i)
    border = tabControl.winGetDisabledBorderColor(GTC_TAB_0 + i)
  } else if (tabData.activeTab === i) {
    color = tabControl.winGetHiliteColor(GTC_TAB_0 + i)
    border = tabControl.winGetHiliteBorderColor(GTC_TAB_0 + i)
  } else {
    color = tabControl.winGetEnabledColor(GTC_TAB_0 + i)
    border = tabControl.winGetEnabledBorderColor(GTC_TAB_0 + i)
  }

  // box and border
  const endX = tabX + tabData.tabWidth
  const endY = tabY + tabData.tabHeight
  if (border !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(border, WIN_DRAW_LINE_WIDTH, tabX, tabY, endX, endY)
  if (color !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(color, WIN_DRAW_LINE_WIDTH, tabX + 1, tabY + 1, endX - 1, endY - 1)
}

function drawImageTab(tabControl: GameWindow, tabData: _TabControlData, i: number, tabX: number, tabY: number): void {
  const image = tabData.subPaneDisabled[i] ? tabControl.winGetDisabledImage(GTC_TAB_0 + i)
    : tabData.activeTab === i ? tabControl.winGetHiliteImage(GTC_TAB_0 + i)
    : tabControl.winGetEnabledImage(GTC_TAB_0 + i)
  if (image !== null) G.TheWindowManager!.winDrawImage(image, tabX, tabY, tabX + tabData.tabWidth, tabY + tabData.tabHeight)
}

/** Draw tabs with standard graphics */
export function W3DGadgetTabControlDraw(tabControl: GameWindow, instData: WinInstanceData): void { drawTabs(tabControl, instData, drawColoredTab) }

/** Draw tabs with user supplied images */
export function W3DGadgetTabControlImageDraw(tabControl: GameWindow, instData: WinInstanceData): void { drawTabs(tabControl, instData, drawImageTab) }
