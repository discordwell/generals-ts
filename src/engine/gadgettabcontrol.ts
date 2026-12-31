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

// Translated to TypeScript and changed: GadgetTabControl.cpp and GadgetTabControl.h.

import {
  type _TabControlData, G, GadgetGameMessage, type GameWindow, GameWindowMessage, GWS_TAB_PANE, HILONGTOSHORT, LOLONGTOSHORT, NUM_TAB_PANES, PassSelectedButtonsToParentSystem,
  type Ref, ref, TP_BOTTOM_SIDE, TP_BOTTOMRIGHT, TP_CENTER, TP_LEFT_SIDE, TP_RIGHT_SIDE, TP_TOP_SIDE, TP_TOPLEFT, WIN_STATUS_ENABLED, WIN_STATUS_NONE, type WindowMsgData,
  WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

// for GadgetTabControlInput
const tabX = ref(0)
const tabY = ref(0)

/** Handle input for TabControl */
export function GadgetTabControlInput(tabControl: GameWindow, msg: number, mData1: WindowMsgData, _mData2: WindowMsgData): WindowMsgHandledType {
  const tabData = tabControl.winGetUserData() as _TabControlData
  tabControl.winGetScreenPosition(tabX, tabY)
  const mouseX = LOLONGTOSHORT(mData1 as number) - tabX.value // mData1 is packedMouseCoords in screen space
  const mouseY = HILONGTOSHORT(mData1 as number) - tabY.value

  const tabsLeft = tabData.tabsLeftLimit
  const tabsRight = tabData.tabsRightLimit
  const tabsBottom = tabData.tabsBottomLimit
  const tabsTop = tabData.tabsTopLimit

  switch (msg) {
    case GameWindowMessage.GWM_LEFT_DOWN: {
      if (mouseX < tabsLeft || mouseX > tabsRight || mouseY < tabsTop || mouseY > tabsBottom) {
        // I eat input on myself that isn't a tab (a button click would mean I don't see the input ever.)
        return MSG_HANDLED
      }
      let distanceIn: number
      let tabSize: number
      if (tabData.tabEdge === TP_RIGHT_SIDE || tabData.tabEdge === TP_LEFT_SIDE) {
        // scan down to find which button
        distanceIn = mouseY - tabsTop
        tabSize = tabData.tabHeight
      } else {
        // scan right to find which button
        distanceIn = mouseX - tabsLeft
        tabSize = tabData.tabWidth
      }
      const tabPressed = (distanceIn / tabSize) | 0
      if (!tabData.subPaneDisabled[tabPressed] && tabPressed !== tabData.activeTab) GadgetTabControlShowSubPane(tabControl, tabPressed)
      return MSG_IGNORED // the C++ falls through here
    }

    default:
      return MSG_IGNORED
  }
}

/** Handle system messages for TabControl */
export function GadgetTabControlSystem(tabControl: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      // free tab control user data
      tabControl.winSetUserData(null)
      break

    case GadgetGameMessage.GGM_RESIZED:
      // On resize, we need to upkeep the pane sizes and tabs since they are bound to us
      GadgetTabControlResizeSubPanes(tabControl)
      GadgetTabControlComputeTabRegion(tabControl)
      break

    case GadgetGameMessage.GBM_SELECTED: {
      // Pass buttons messages up
      const parent = tabControl.winGetParent()
      if (parent) return G.TheWindowManager!.winSendSystemMsg(parent, msg, mData1, mData2)
      return MSG_IGNORED // the C++ falls through here
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Recalc the tab positions based on userData */
export function GadgetTabControlComputeTabRegion(tabControl: GameWindow | null): void {
  const winWidth = tabControl!.m_size.x
  const winHeight = tabControl!.m_size.y

  const tabData = tabControl!.winGetUserData() as _TabControlData

  let horzOffset = 0
  let vertOffset = 0
  if (tabData.tabEdge === TP_TOP_SIDE || tabData.tabEdge === TP_BOTTOM_SIDE) {
    if (tabData.tabOrientation === TP_CENTER) {
      horzOffset = winWidth - 2 * tabData.paneBorder - tabData.tabCount * tabData.tabWidth
      horzOffset = (horzOffset / 2) | 0
    } else if (tabData.tabOrientation === TP_BOTTOMRIGHT) {
      horzOffset = winWidth - 2 * tabData.paneBorder - tabData.tabCount * tabData.tabWidth
    } else if (tabData.tabOrientation === TP_TOPLEFT) {
      horzOffset = 0
    }
  } else {
    if (tabData.tabOrientation === TP_CENTER) {
      vertOffset = winHeight - 2 * tabData.paneBorder - tabData.tabCount * tabData.tabHeight
      vertOffset = (vertOffset / 2) | 0
    } else if (tabData.tabOrientation === TP_BOTTOMRIGHT) {
      vertOffset = winHeight - 2 * tabData.paneBorder - tabData.tabCount * tabData.tabHeight
    } else if (tabData.tabOrientation === TP_TOPLEFT) {
      vertOffset = 0
    }
  }

  if (tabData.tabEdge === TP_TOP_SIDE) {
    tabData.tabsTopLimit = tabData.paneBorder
    tabData.tabsBottomLimit = tabData.paneBorder + tabData.tabHeight
    tabData.tabsLeftLimit = tabData.paneBorder + horzOffset
    tabData.tabsRightLimit = tabData.paneBorder + horzOffset + tabData.tabWidth * tabData.tabCount
  } else if (tabData.tabEdge === TP_BOTTOM_SIDE) {
    tabData.tabsTopLimit = winHeight - tabData.paneBorder - tabData.tabHeight
    tabData.tabsBottomLimit = winHeight - tabData.paneBorder
    tabData.tabsLeftLimit = tabData.paneBorder + horzOffset
    tabData.tabsRightLimit = tabData.paneBorder + horzOffset + tabData.tabWidth * tabData.tabCount
  } else if (tabData.tabEdge === TP_RIGHT_SIDE) {
    tabData.tabsLeftLimit = winWidth - tabData.paneBorder - tabData.tabWidth
    tabData.tabsRightLimit = winWidth - tabData.paneBorder
    tabData.tabsTopLimit = tabData.paneBorder + vertOffset
    tabData.tabsBottomLimit = tabData.paneBorder + vertOffset + tabData.tabHeight * tabData.tabCount
  } else if (tabData.tabEdge === TP_LEFT_SIDE) {
    tabData.tabsLeftLimit = tabData.paneBorder
    tabData.tabsRightLimit = tabData.paneBorder + tabData.tabWidth
    tabData.tabsTopLimit = tabData.paneBorder + vertOffset
    tabData.tabsBottomLimit = tabData.paneBorder + vertOffset + tabData.tabHeight * tabData.tabCount
  }
}

/** Helper to calc subPanes' dependent size */
export function GadgetTabControlComputeSubPaneSize(tabControl: GameWindow | null, width: Ref<number> | null, height: Ref<number> | null, x: Ref<number> | null, y: Ref<number> | null): void {
  const winWidth = tabControl!.m_size.x
  const winHeight = tabControl!.m_size.y

  const tabData = tabControl!.winGetUserData() as _TabControlData

  if (tabData.tabEdge === TP_TOP_SIDE || tabData.tabEdge === TP_BOTTOM_SIDE) height!.value = winHeight - 2 * tabData.paneBorder - tabData.tabHeight
  else height!.value = winHeight - 2 * tabData.paneBorder

  if (tabData.tabEdge === TP_LEFT_SIDE || tabData.tabEdge === TP_RIGHT_SIDE) width!.value = winWidth - 2 * tabData.paneBorder - tabData.tabWidth
  else width!.value = winWidth - 2 * tabData.paneBorder

  if (tabData.tabEdge === TP_LEFT_SIDE) x!.value = tabData.paneBorder + tabData.tabWidth
  else x!.value = tabData.paneBorder

  if (tabData.tabEdge === TP_TOP_SIDE) y!.value = tabData.paneBorder + tabData.tabHeight
  else y!.value = tabData.paneBorder
}

/** Show specified SubPane */
export function GadgetTabControlShowSubPane(tabControl: GameWindow | null, whichPane: number): void {
  const tabData = tabControl!.winGetUserData() as _TabControlData
  for (let paneIndex = 0; paneIndex < NUM_TAB_PANES; paneIndex++) {
    if (tabData.subPanes[paneIndex] !== null) tabData.subPanes[paneIndex]!.winHide(true)
  }
  if (tabData.subPanes[whichPane]) tabData.activeTab = whichPane
  else tabData.activeTab = 0

  tabData.activeTab = Math.min(tabData.activeTab, tabData.tabCount - 1)
  tabData.subPanes[tabData.activeTab]!.winHide(false)
}

/** Create User Windows attached to userData as Panes. It is called after all the Editor set data is updated */
export function GadgetTabControlCreateSubPanes(tabControl: GameWindow | null): void {
  const tabData = tabControl!.winGetUserData() as _TabControlData

  const width = ref(0)
  const height = ref(0)
  const x = ref(0)
  const y = ref(0)
  GadgetTabControlComputeSubPaneSize(tabControl, width, height, x, y)

  for (let paneIndex = 0; paneIndex < NUM_TAB_PANES; paneIndex++) {
    // This one is blank
    if (tabData.subPanes[paneIndex] === null) {
      const pane = G.TheWindowManager!.winCreate(tabControl, WIN_STATUS_NONE, x.value, y.value, width.value, height.value, PassSelectedButtonsToParentSystem, null)!
      tabData.subPanes[paneIndex] = pane
      const instData = pane.winGetInstanceData()
      instData.m_style |= GWS_TAB_PANE
      instData.m_decoratedNameString = `Pane ${paneIndex}`
      // set enabled status to that of Parent
      pane.winEnable((tabControl!.winGetStatus() & WIN_STATUS_ENABLED) !== 0)
    } else {
      // this one exists, tabCount will control keeping extra panes perma-hidden
      tabData.subPanes[paneIndex]!.winSetSize(width.value, height.value)
      tabData.subPanes[paneIndex]!.winSetPosition(x.value, y.value)
    }
  }
  GadgetTabControlShowSubPane(tabControl, tabData.activeTab)
}

/** Parent's size has changed, resize panes */
export function GadgetTabControlResizeSubPanes(tabControl: GameWindow | null): void {
  const tabData = tabControl!.winGetUserData() as _TabControlData
  const width = ref(0)
  const height = ref(0)
  const x = ref(0)
  const y = ref(0)
  GadgetTabControlComputeSubPaneSize(tabControl, width, height, x, y)
  for (let paneIndex = 0; paneIndex < NUM_TAB_PANES; paneIndex++) {
    if (tabData.subPanes[paneIndex]) {
      tabData.subPanes[paneIndex]!.winSetSize(width.value, height.value)
      tabData.subPanes[paneIndex]!.winSetPosition(x.value, y.value)
    }
  }
}

/** In game creation finished, hook up Children to SubPane array */
export function GadgetTabControlFixupSubPaneList(tabControl: GameWindow | null): void {
  let childIndex = 0
  const tabData = tabControl!.winGetUserData() as _TabControlData
  let child = tabControl!.winGetChild()
  if (child) {
    // need to write down children, and they are reversed from our array
    while (child.winGetNext() !== null) child = child.winGetNext()!
    while (child) {
      tabData.subPanes[childIndex] = child
      childIndex++
      child = child.winGetPrev()
    }
  }
}

// GadgetTabControl.h
