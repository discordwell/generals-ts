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

// Translated to TypeScript and changed: LanMapSelectMenu.cpp.

import {
  chosenInList, G, GadgetGameMessage, GadgetListBoxGetItemData, GadgetListBoxGetSelected, GadgetListBoxGetText, GadgetListBoxSetSelected, GadgetRadioSetSelection, type GameWindow, GameWindowMessage,
  type GameWindows, KEY_STATE_UP, KeyDefType, LANPreferences, LanPositionStartSpots, ROWS, NAMEKEY, NameKeyType, type Ref, ShowUnderlyingGUIElements, WIN_STATUS_IMAGE, type WindowLayout,
  WindowMsgHandledType, destroyLanMapSelectLayout, getMapPreviewImage, populateMapListbox, positionStartSpots_AsciiString, ref, toLower, translate_UnicodeString,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const LanMapSelectMenuFile = {
  buttonBack: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOK: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listboxMap: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonSystemMapsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonUserMapsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  parent: null as GameWindow | null,
  mapList: null as GameWindow | null,
  winMapPreview: null as GameWindow | null,
  buttonMapStartPosition: new Array<GameWindow | null>(ROWS).fill(null) as GameWindows,
}
const file = LanMapSelectMenuFile

const gadgetsToHide = ['MapWindow', 'StaticTextTeam', 'StaticTextFaction', 'StaticTextColor', 'TextEntryMapDisplay', 'ButtonSelectMap', 'ButtonStart', 'StaticTextMapPreview']
const perPlayerGadgetsToHide = ['ComboBoxTeam', 'ComboBoxColor', 'ComboBoxPlayerTemplate']

function showLANGameOptionsUnderlyingGUIElements(show: boolean): void {
  ShowUnderlyingGUIElements(show, 'LanGameOptionsMenu.wnd', 'LanGameOptionsMenuParent', gadgetsToHide, perPlayerGadgetsToHide)
  G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('LanGameOptionsMenu.wnd:ButtonBack'))?.winEnable(show)
}

function NullifyControls(): void {
  file.mapList = null
  file.winMapPreview = null
  file.parent = null
  file.buttonMapStartPosition.fill(null)
}

function listMaps(systemMaps: boolean): void {
  G.TheMapCache?.updateCache()
  populateMapListbox(file.mapList, systemMaps, true, G.TheLAN!.GetMyGame().getMap())
}

/** Initialize the MapSelect menu */
export function LanMapSelectMenuInit(layout: WindowLayout, userData: unknown): void {
  const TheWindowManager = G.TheWindowManager!
  const key = (name: string): NameKeyType => NAMEKEY(`LanMapSelectMenu.wnd:${name}`)
  showLANGameOptionsUnderlyingGUIElements(false)

  // set keyboard focus to main parent
  const parent = (file.parent = TheWindowManager.winGetWindowFromId(null, key('LanMapSelectMenuParent')))
  TheWindowManager.winSetFocus(parent)

  const mmd = G.TheMapCache!.findMap(G.TheLAN!.GetMyGame().getMap())
  const usesSystemMapDir = mmd ? mmd.m_isOfficial : new LANPreferences().usesSystemMapDir()

  file.buttonBack = key('ButtonBack')
  file.buttonOK = key('ButtonOK')
  file.listboxMap = key('ListboxMap')
  file.winMapPreview = TheWindowManager.winGetWindowFromId(parent, key('WinMapPreview'))

  file.radioButtonSystemMapsID = key('RadioButtonSystemMaps')
  file.radioButtonUserMapsID = key('RadioButtonUserMaps')
  GadgetRadioSetSelection(TheWindowManager.winGetWindowFromId(parent, usesSystemMapDir ? file.radioButtonSystemMapsID : file.radioButtonUserMapsID), false)

  for (let i = 0; i < ROWS; i++) {
    const button = (file.buttonMapStartPosition[i] = TheWindowManager.winGetWindowFromId(file.winMapPreview, key(`ButtonMapStartPosition${i}`)))!
    button.winHide(true)
    button.winEnable(false)
  }

  // get the listbox window
  file.mapList = TheWindowManager.winGetWindowFromId(parent, file.listboxMap)
  if (file.mapList) listMaps(usesSystemMapDir)
}

/** MapSelect menu shutdown method */
export function LanMapSelectMenuShutdown(layout: WindowLayout, userData: unknown): void {
  // hide menu
  layout.hide(true)

  NullifyControls()

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** MapSelect menu update method */
export function LanMapSelectMenuUpdate(layout: WindowLayout, userData: unknown): void {}

/** Map select menu input callback */
export function LanMapSelectMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = NAMEKEY('LanMapSelectMenu.wnd:ButtonBack')
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, G.TheWindowManager!.winGetWindowFromId(window, buttonID), buttonID)
    }
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

function preferSystemMaps(isYes: boolean): void {
  listMaps(isYes)
  const pref = new LANPreferences()
  pref.set('UseSystemMapDir', isYes ? 'yes' : 'no')
  pref.write()
}

function close(): void {
  destroyLanMapSelectLayout()
  // set the controls to NULL since they've been destroyed.
  NullifyControls()
  showLANGameOptionsUnderlyingGUIElements(true)
}

function acceptMap(): void {
  // get the selected index
  const selected = ref(-1)
  if (file.mapList) GadgetListBoxGetSelected(file.mapList, selected)
  if (selected.value === -1) return

  // set the map name in the global data map name
  const map = (GadgetListBoxGetItemData(file.mapList, selected.value) as string | null) ?? translate_UnicodeString(GadgetListBoxGetText(file.mapList, selected.value, 0))
  close()
  LanPositionStartSpots() // The same map is no news for the room, and the supplies of the small picture still stand where this menu had them.
  G.TheLAN!.RequestMap(map)
}

/** MapSelect menu window system callback */
export function LanMapSelectMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      NullifyControls()
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GLM_DOUBLE_CLICKED: {
      const control = mData1 as GameWindow
      const rowSelected = mData2 as number
      if (control.winGetWindowId() === file.listboxMap && rowSelected >= 0) {
        GadgetListBoxSetSelected(control, rowSelected)
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, G.TheWindowManager!.winGetWindowFromId(window, file.buttonOK), file.buttonOK)
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.radioButtonSystemMapsID) {
        preferSystemMaps(true)
      } else if (controlID === file.radioButtonUserMapsID) {
        preferSystemMaps(false)
      } else if (controlID === file.buttonBack) {
        close()
        LanPositionStartSpots()
      } else if (controlID === file.buttonOK) {
        acceptMap()
      }
      break
    }

    case GadgetGameMessage.GLM_SELECTED: {
      if ((mData1 as GameWindow).winGetWindowId() !== file.listboxMap) break

      const winMapPreview = file.winMapPreview!
      const rowSelected = mData2 as number
      if (rowSelected < 0) {
        positionStartSpots_AsciiString('', file.buttonMapStartPosition, winMapPreview)
        chosenInList(mData1 as GameWindow, null, file.buttonMapStartPosition)
        break
      }
      winMapPreview.winSetStatus(WIN_STATUS_IMAGE)

      // set the map name in the global data map name
      const mapFname = GadgetListBoxGetItemData(file.mapList, rowSelected) as string | null
      const asciiMap = toLower(mapFname ?? translate_UnicodeString(GadgetListBoxGetText(file.mapList, rowSelected, 0)))
      const image = getMapPreviewImage(asciiMap)
      winMapPreview.winSetUserData(G.TheMapCache!.findMap(asciiMap))
      if (image) winMapPreview.winSetEnabledImage(0, image)
      else winMapPreview.winClearStatus(WIN_STATUS_IMAGE)
      positionStartSpots_AsciiString(asciiMap, file.buttonMapStartPosition, winMapPreview)
      chosenInList(mData1 as GameWindow, asciiMap, file.buttonMapStartPosition)
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
