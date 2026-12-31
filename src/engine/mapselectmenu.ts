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

// Translated to TypeScript and changed: MapSelectMenu.cpp.

import {
  AnimTypes, Comfort, G, GAME_SINGLE_PLAYER, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxGetItemData, GadgetListBoxGetNumEntries, GadgetListBoxGetSelected, GadgetListBoxSetSelected,
  GadgetRadioSetSelection, GameDifficulty, GameMakeColor, GameMessage_Type, type GameWindow, GameWindowMessage, InitRandom, KEY_STATE_UP, KeyDefType, NAMEKEY, NameKeyType, OptionPreferences, type Ref,
  type WindowLayout, WindowMsgHandledType, populateMapListbox, ref,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const MapSelectMenuFile = {
  mapList: null as GameWindow | null,

  showSoloMaps: true,
  isShuttingDown: false,
  startGame: false,
  buttonPushed: false,
  s_AIDiff: GameDifficulty.DIFFICULTY_NORMAL as GameDifficulty,
}
const file = MapSelectMenuFile

const key = (name: string): NameKeyType => NAMEKEY(`MapSelectMenu.wnd:${name}`)

function setupGameStart(mapName: string): void {
  file.startGame = true
  G.TheWritableGlobalData!.m_pendingFile = mapName
  G.TheShell!.reverseAnimatewindow()
}

function doGameStart(): void {
  file.startGame = false

  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData()
  // TheScriptEngine->setGlobalDifficulty(s_AIDiff); // CANNOT DO THIS! REPLAYS WILL BREAK!!!
  // send a message to the logic for a new game
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  msg.appendIntegerArgument(GAME_SINGLE_PLAYER)
  msg.appendIntegerArgument(file.s_AIDiff)
  msg.appendIntegerArgument(0)

  InitRandom(0)

  file.isShuttingDown = true
}

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  file.isShuttingDown = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

export function SetDifficultyRadioButton(): void {
  if (!G.TheScriptEngine) {
    file.s_AIDiff = GameDifficulty.DIFFICULTY_EASY
    return
  }
  const difficulty = G.TheScriptEngine.getGlobalDifficulty()
  const name = ['RadioButtonEasyAI', 'RadioButtonMediumAI', 'RadioButtonHardAI'][difficulty]
  if (name === undefined) return
  const parent = G.TheWindowManager!.winGetWindowFromId(null, key('MapSelectMenuParent'))
  GadgetRadioSetSelection(G.TheWindowManager!.winGetWindowFromId(parent, key(name)), false)
  file.s_AIDiff = difficulty
}

/** An empty list says why it is empty, and nothing can be started. */
function explainEmptyList(): void {
  if (Comfort.m_noMissions === '') return
  const isEmpty = GadgetListBoxGetNumEntries(file.mapList) === 0
  file.mapList?.winEnable(!isEmpty)
  G.TheWindowManager!.winGetWindowFromId(null, key('ButtonOK'))?.winEnable(!isEmpty)
  if (isEmpty) GadgetListBoxAddEntryText(file.mapList, Comfort.m_noMissions, GameMakeColor(255, 255, 255, 255), -1)
}

/** Initialize the MapSelect menu */
export function MapSelectMenuInit(layout: WindowLayout, userData: unknown): void {
  const TheWindowManager = G.TheWindowManager!
  file.showSoloMaps = true
  file.buttonPushed = false
  file.isShuttingDown = false
  file.startGame = false
  G.TheShell!.showShellMap(true)
  // show menu
  layout.hide(false)

  // Electronic Arts' code asks the options, and lists the maps that its designers tried things on. The button that leads here came with a later patch, whose menu has the player's own maps only.
  const usesSystemMapDir = false

  // get the listbox window
  file.mapList = TheWindowManager.winGetWindowFromId(null, key('ListboxMap'))
  if (file.mapList) {
    G.TheMapCache?.updateCache()
    populateMapListbox(file.mapList, usesSystemMapDir, !file.showSoloMaps)
    explainEmptyList()
  }

  // set keyboard focus to main parent
  const parent = TheWindowManager.winGetWindowFromId(null, key('MapSelectMenuParent'))
  TheWindowManager.winSetFocus(parent)

  G.TheShell!.registerWithAnimateManager(TheWindowManager.winGetWindowFromId(null, key('ButtonBack')), AnimTypes.WIN_ANIMATION_SLIDE_RIGHT, true, 0)
  G.TheShell!.registerWithAnimateManager(TheWindowManager.winGetWindowFromId(null, key('ButtonOK')), AnimTypes.WIN_ANIMATION_SLIDE_LEFT, true, 0)

  SetDifficultyRadioButton()

  GadgetRadioSetSelection(TheWindowManager.winGetWindowFromId(parent, key(usesSystemMapDir ? 'RadioButtonSystemMaps' : 'RadioButtonUserMaps')), false)
}

/** MapSelect menu shutdown method */
export function MapSelectMenuShutdown(layout: WindowLayout, userData: unknown): void {
  if (!file.startGame) file.isShuttingDown = true

  // if we are shutting down for an immediate pop, skip the animations
  if ((userData as Ref<boolean>).value) {
    shutdownComplete(layout)
    return
  }

  if (!file.startGame) G.TheShell!.reverseAnimatewindow()
}

/** MapSelect menu update method */
export function MapSelectMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (file.startGame && G.TheShell!.isAnimFinished()) doGameStart()

  // We'll only be successful if we've requested to
  if (file.isShuttingDown && G.TheShell!.isAnimFinished()) shutdownComplete(layout)
}

/** Map select menu input callback */
export function MapSelectMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && !file.buttonPushed && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = key('ButtonBack')
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, G.TheWindowManager!.winGetWindowFromId(window, buttonID), buttonID)
    }
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

function showMaps(systemMaps: boolean): void {
  G.TheMapCache?.updateCache()
  populateMapListbox(file.mapList, systemMaps, !file.showSoloMaps)
  explainEmptyList()
  const pref = new OptionPreferences()
  pref.set('UseSystemMapDir', systemMaps ? 'yes' : 'no')
  pref.write()
}

/** MapSelect menu window system callback */
export function MapSelectMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      if (file.buttonPushed) break

      switch ((mData1 as GameWindow).winGetWindowId()) {
        case key('ButtonSinglePlayer'):
        case key('ButtonMultiplayer'):
          file.showSoloMaps = (mData1 as GameWindow).winGetWindowId() === key('ButtonSinglePlayer')
          populateMapListbox(file.mapList, new OptionPreferences().usesSystemMapDir(), !file.showSoloMaps)
          explainEmptyList()
          break
        case key('RadioButtonSystemMaps'):
          showMaps(true)
          break
        case key('RadioButtonUserMaps'):
          showMaps(false)
          break
        case key('ButtonBack'):
          // go back one screen
          G.TheShell!.pop()
          file.buttonPushed = true
          break
        case key('ButtonOK'): {
          const mapWindow = G.TheWindowManager!.winGetWindowFromId(null, key('ListboxMap'))

          // get the selected index
          const selected = ref(0)
          GadgetListBoxGetSelected(mapWindow, selected)

          if (selected.value !== -1) {
            file.buttonPushed = true
            // reset the campaign manager to empty
            G.TheCampaignManager?.setCampaign('')
            // get text of the map to load
            const mapFname = GadgetListBoxGetItemData(mapWindow, selected.value) as string | null
            if (mapFname) setupGameStart(mapFname)
          }
          break
        }
        case key('RadioButtonEasyAI'):
          file.s_AIDiff = GameDifficulty.DIFFICULTY_EASY
          break
        case key('RadioButtonMediumAI'):
          file.s_AIDiff = GameDifficulty.DIFFICULTY_NORMAL
          break
        case key('RadioButtonHardAI'):
          file.s_AIDiff = GameDifficulty.DIFFICULTY_HARD
          break
      }
      break
    }

    case GadgetGameMessage.GLM_DOUBLE_CLICKED: {
      if (file.buttonPushed) break

      const control = mData1 as GameWindow
      const rowSelected = mData2 as number
      if (control.winGetWindowId() === key('ListboxMap') && rowSelected >= 0) {
        GadgetListBoxSetSelected(control, rowSelected)
        const buttonOKID = key('ButtonOK')
        G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, G.TheWindowManager!.winGetWindowFromId(null, buttonOKID), buttonOKID)
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
