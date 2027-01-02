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

// Translated to TypeScript and changed: SkirmishMapSelectMenu.cpp.

import {
  chosenInList, G, GadgetGameMessage, GadgetListBoxGetEntryBasedOnXY, GadgetListBoxGetItemData, GadgetListBoxGetSelected, GadgetListBoxGetText, GadgetListBoxSetSelected, GadgetRadioSetSelection,
  GadgetStaticTextSetText, type GameWindow, GameWindowMessage, type GameWindows, HILONGTOSHORT, KEY_STATE_UP, KeyDefType, LANPreferences, LOLONGTOSHORT, ROWS, NAMEKEY, NameKeyType,
  type Ref, WIN_STATUS_IMAGE, type WinInstanceData, type WindowLayout, WindowMsgHandledType, destroySkirmishMapSelectLayout, getMapPreviewImage, populateMapListbox, populateMapListboxNoReset,
  positionStartSpots_AsciiString, ref, skirmishPositionStartSpots, skirmishUpdateSlotList, toLower, translate_UnicodeString,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const SkirmishMapSelectMenuFile = {
  buttonBack: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOK: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listboxMap: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  parent: null as GameWindow | null,
  mapList: null as GameWindow | null,

  radioButtonSystemMapsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonUserMapsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  buttonMapStartPosition: new Array<GameWindow | null>(ROWS).fill(null) as GameWindows,
  winMapPreview: null as GameWindow | null,
}
const file = SkirmishMapSelectMenuFile

function NullifyControls(): void {
  file.mapList = null
  file.winMapPreview = null
  file.parent = null
  file.buttonMapStartPosition.fill(null)
}

const successTooltips = ['MapNoSuccess', 'MapEasySuccess', 'MapMediumSuccess', 'MapHardSuccess', 'MapMaxBrutalSuccess']

function mapListTooltipFunc(window: GameWindow, instData: WinInstanceData, mouse: number): void {
  const row = ref(0)
  const col = ref(0)
  GadgetListBoxGetEntryBasedOnXY(window, LOLONGTOSHORT(mouse), HILONGTOSHORT(mouse), row, col)

  if (row.value === -1 || col.value === -1) {
    G.TheMouse!.setCursorTooltip('')
    return
  }

  const name = successTooltips[(GadgetListBoxGetItemData(window, row.value, 1) ?? 0) as number]
  G.TheMouse!.setCursorTooltip(name === undefined ? '' : G.TheGameText!.fetch(`TOOLTIP:${name}`))
}

const perPlayer = ['ComboBoxTeam', 'ComboBoxColor', 'ComboBoxPlayerTemplate']
const underlying = [
  'MapWindow', 'StaticTextTeam', 'StaticTextFaction', 'StaticTextColor', ...perPlayer.flatMap(name => Array.from({ length: ROWS }, (_, i) => `${name}${i}`)), 'TextEntryMapDisplay',
  'ButtonSelectMap', 'ButtonStart', 'StaticTextMapPreview',
]

export function showSkirmishGameOptionsUnderlyingGUIElements(show: boolean): void {
  const TheWindowManager = G.TheWindowManager!
  const parent = TheWindowManager.winGetWindowFromId(null, NAMEKEY('SkirmishGameOptionsMenu.wnd:SkirmishGameOptionsMenuParent'))
  if (!parent) return

  // hide some GUI elements of the screen underneath
  const win = (name: string): GameWindow => TheWindowManager.winGetWindowFromId(parent, NAMEKEY(`SkirmishGameOptionsMenu.wnd:${name}`))!
  for (const name of underlying) win(name).winHide(!show)

  win('ButtonReset').winEnable(show)
  win('ButtonBack').winEnable(show)
}

function listMaps(systemMaps: boolean): void {
  G.TheMapCache?.updateCache()
  const map = G.TheSkirmishGameInfo!.getMap()
  if (systemMaps) {
    populateMapListbox(file.mapList, true, true, map)
  } else {
    populateMapListbox(file.mapList, false, false, map)
    populateMapListboxNoReset(file.mapList, false, true, map)
  }
}

/** Initialize the MapSelect menu */
export function SkirmishMapSelectMenuInit(layout: WindowLayout, userData: unknown): void {
  const TheWindowManager = G.TheWindowManager!
  const key = (name: string): NameKeyType => NAMEKEY(`SkirmishMapSelectMenu.wnd:${name}`)

  // set keyboard focus to main parent
  const parent = (file.parent = TheWindowManager.winGetWindowFromId(null, key('SkrimishMapSelectMenuParent')))

  TheWindowManager.winSetFocus(parent)

  let usesSystemMapDir = new LANPreferences().usesSystemMapDir()

  const mmd = G.TheMapCache!.findMap(G.TheSkirmishGameInfo!.getMap())
  if (mmd) usesSystemMapDir = mmd.m_isOfficial

  file.winMapPreview = TheWindowManager.winGetWindowFromId(parent, key('WinMapPreview'))

  file.buttonBack = key('ButtonBack')
  file.buttonOK = key('ButtonOK')
  file.listboxMap = key('ListboxMap')

  file.radioButtonSystemMapsID = key('RadioButtonSystemMaps')
  file.radioButtonUserMapsID = key('RadioButtonUserMaps')
  GadgetRadioSetSelection(TheWindowManager.winGetWindowFromId(parent, usesSystemMapDir ? file.radioButtonSystemMapsID : file.radioButtonUserMapsID), false)

  for (let i = 0; i < ROWS; i++) {
    const button = (file.buttonMapStartPosition[i] = TheWindowManager.winGetWindowFromId(file.winMapPreview, key(`ButtonMapStartPosition${i}`)))!
    button.winHide(true)
    button.winEnable(false)
  }

  showSkirmishGameOptionsUnderlyingGUIElements(false)

  // get the listbox window
  file.mapList = TheWindowManager.winGetWindowFromId(parent, file.listboxMap)
  if (file.mapList) {
    listMaps(usesSystemMapDir)
    file.mapList.winSetTooltipFunc(mapListTooltipFunc)
  }
}

/** MapSelect menu shutdown method */
export function SkirmishMapSelectMenuShutdown(layout: WindowLayout, userData: unknown): void {
  // hide menu
  layout.hide(true)

  NullifyControls()

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** MapSelect menu update method */
export function SkirmishMapSelectMenuUpdate(layout: WindowLayout, userData: unknown): void {}

/** Map select menu input callback */
export function SkirmishMapSelectMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = NAMEKEY('SkirmishMapSelectMenu.wnd:ButtonBack')
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, G.TheWindowManager!.winGetWindowFromId(window, buttonID), buttonID)
    }
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

function acceptMap(): void {
  const game = G.TheSkirmishGameInfo!
  const mapWindow = G.TheWindowManager!.winGetWindowFromId(file.parent, file.listboxMap)

  // get the selected index
  const selected = ref(0)
  GadgetListBoxGetSelected(mapWindow, selected)
  if (selected.value === -1) return

  // set the map name in the global data map name
  const asciiMap = (GadgetListBoxGetItemData(mapWindow, selected.value) as string | null) ?? ''
  game.setMap(asciiMap)

  const md = G.TheMapCache!.findMap(asciiMap)
  game.setMapCRC(md ? md.m_CRC : 0)
  game.setMapSize(md ? md.m_filesize : 0)

  // reset the start positions
  for (let i = 0; i < ROWS; ++i) game.getSlot(i)!.setStartPos(-1)
  const win = G.TheWindowManager!.winGetWindowFromId(file.parent, NAMEKEY('SkirmishGameOptionsMenu.wnd:TextEntryMapDisplay'))
  if (win && md) GadgetStaticTextSetText(win, md.m_displayName)

  showSkirmishGameOptionsUnderlyingGUIElements(true)
  skirmishPositionStartSpots()
  skirmishUpdateSlotList()

  destroySkirmishMapSelectLayout()
}

/** MapSelect menu window system callback */
export function SkirmishMapSelectMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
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
      const mapWindow = G.TheWindowManager!.winGetWindowFromId(file.parent, file.listboxMap)
      const mapFname = GadgetListBoxGetItemData(mapWindow, rowSelected) as string | null
      const asciiMap = toLower(mapFname ?? translate_UnicodeString(GadgetListBoxGetText(mapWindow, rowSelected, 0)))
      const image = getMapPreviewImage(asciiMap)
      winMapPreview.winSetUserData(G.TheMapCache!.findMap(asciiMap))
      if (image) winMapPreview.winSetEnabledImage(0, image)
      else winMapPreview.winClearStatus(WIN_STATUS_IMAGE)
      positionStartSpots_AsciiString(asciiMap, file.buttonMapStartPosition, winMapPreview)
      chosenInList(mData1 as GameWindow, asciiMap, file.buttonMapStartPosition)
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.radioButtonSystemMapsID) {
        listMaps(true)
      } else if (controlID === file.radioButtonUserMapsID) {
        listMaps(false)
      } else if (controlID === file.buttonBack) {
        showSkirmishGameOptionsUnderlyingGUIElements(true)

        destroySkirmishMapSelectLayout()
        skirmishPositionStartSpots()
      } else if (controlID === file.buttonOK) {
        acceptMap()
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
