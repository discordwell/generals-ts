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

// Translated to TypeScript and changed: PopupSaveLoad.cpp, and what GUICallbacks.h declares of it.
//
// Of the reference: a selection without a saved game loads and deletes nothing. SaveLoadFeedback.cpp is the reference's; what it tells the player stands in gamestate.ts, as in Electronic Arts' code.

import {
  type AvailableGameInfo, Comfort, DeleteFile, G, GAME_SINGLE_PLAYER, GadgetGameMessage, GadgetListBoxGetItemData, GadgetListBoxGetSelected, GadgetListBoxSetSelected, GadgetTextEntryGetText, GadgetTextEntrySetText,
  GameDifficulty, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, NAMEKEY, NameKeyType, type Ref, SaveCode, SaveFileType, SaveLoadLayoutType, ScoreScreenFile, type WindowLayout,
  type WindowMsgData, WindowMsgHandledType, destroyQuitMenu, format, ref, MessageBoxOk,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType
const { SLLT_INVALID, SLLT_SAVE_AND_LOAD, SLLT_LOAD_ONLY } = SaveLoadLayoutType

export const PopupSaveLoadFile = {
  buttonBackKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonLoadKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonDeleteKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listboxGamesKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOverwriteCancel: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOverwriteConfirm: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonLoadCancel: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonLoadConfirm: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveDescCancel: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveDescConfirm: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonDeleteConfirm: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonDeleteCancel: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  buttonFrame: null as GameWindow | null,
  overwriteConfirm: null as GameWindow | null,
  loadConfirm: null as GameWindow | null,
  saveDesc: null as GameWindow | null,
  listboxGames: null as GameWindow | null,
  editDesc: null as GameWindow | null,
  deleteConfirm: null as GameWindow | null,

  parent: null as GameWindow | null,
  currentLayoutType: SLLT_INVALID as SaveLoadLayoutType,
  isPopup: false,
  initialGadgetDelay: 2,
  justEntered: false,
  isShuttingDown: false,
}
const file = PopupSaveLoadFile

const windowOf = (parent: GameWindow | null, id: NameKeyType): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(parent, id)

/** The saved game of the selected row, null for the row of a new one. */
function getSelectedSaveFileInfo(): AvailableGameInfo | null {
  // which item is selected
  const selected = ref(-1)
  GadgetListBoxGetSelected(file.listboxGames, selected)

  // get the item data of the selection
  return GadgetListBoxGetItemData(file.listboxGames, selected.value) as AvailableGameInfo | null
}

/** Given the current layout and selection in the game listbox, update the main save/load menu buttons to be enabled or disabled */
function updateMenuActions(): void {
  // for loading only, disable the save button, otherwise enable it
  windowOf(null, file.buttonSaveKey)!.winEnable(file.currentLayoutType !== SLLT_LOAD_ONLY)

  // if something with a game file is selected we can use load and delete
  const selectedGameInfo = getSelectedSaveFileInfo()
  windowOf(null, file.buttonLoadKey)!.winEnable(selectedGameInfo !== null)
  windowOf(null, file.buttonDeleteKey)!.winEnable(selectedGameInfo !== null)
}

/** What both kinds of the menu do first. `wnd` is the file of their windows. */
function initGadgets(wnd: string, modal: boolean): void {
  const key = (name: string): NameKeyType => NAMEKEY(`${wnd}:${name}`)

  // get ids for our children controls
  file.buttonBackKey = key('ButtonBack')
  file.buttonSaveKey = key('ButtonSave')
  file.buttonLoadKey = key('ButtonLoad')
  file.buttonDeleteKey = key('ButtonDelete')
  file.listboxGamesKey = key('ListboxGames')
  file.buttonOverwriteCancel = key('ButtonOverwriteCancel')
  file.buttonOverwriteConfirm = key('ButtonOverwriteConfirm')
  file.buttonLoadCancel = key('ButtonLoadCancel')
  file.buttonLoadConfirm = key('ButtonLoadConfirm')
  file.buttonSaveDescCancel = key('ButtonSaveDescCancel')
  file.buttonSaveDescConfirm = key('ButtonSaveDescConfirm')
  file.buttonDeleteConfirm = key('ButtonDeleteConfirm')
  file.buttonDeleteCancel = key('ButtonDeleteCancel')

  // set keyboard focus to main parent and set modal
  const parent = (file.parent = windowOf(null, key('SaveLoadMenu')))
  G.TheWindowManager!.winSetFocus(parent)
  if (modal) G.TheWindowManager!.winSetModal(parent)

  // enable the menu action buttons
  file.buttonFrame = windowOf(parent, key('MenuButtonFrame'))
  file.buttonFrame!.winEnable(true)

  // get confirmation windows and hide
  file.overwriteConfirm = windowOf(parent, key('OverwriteConfirmParent'))
  file.overwriteConfirm!.winHide(true)
  file.loadConfirm = windowOf(parent, key('LoadConfirmParent'))
  file.loadConfirm!.winHide(true)
  file.saveDesc = windowOf(parent, key('SaveDescParent'))
  file.saveDesc!.winHide(true)
  file.deleteConfirm = windowOf(parent, key('DeleteConfirmParent'))
  file.editDesc = windowOf(parent, key('EntryDesc'))
  // get the listbox that will have the save games in it
  file.listboxGames = windowOf(null, file.listboxGamesKey)

  // populate the listbox with the save games on disk
  G.TheGameState!.populateSaveGameListbox(file.listboxGames, file.currentLayoutType)

  // update the availability of the menu buttons
  updateMenuActions()
}

/** Initialize the SaveLoad menu */
export function SaveLoadMenuInit(layout: WindowLayout | null, userData: unknown): void {
  // set default behavior for this menu
  file.currentLayoutType = SLLT_SAVE_AND_LOAD
  file.isPopup = true
  // get layout type if present
  if (userData) file.currentLayoutType = (userData as Ref<SaveLoadLayoutType>).value

  initGadgets('PopupSaveLoad.wnd', true)
}

/** Initialize the SaveLoad menu */
export function SaveLoadMenuFullScreenInit(layout: WindowLayout | null, userData: unknown): void {
  G.TheShell!.showShellMap(true)

  file.isPopup = false
  // set default behavior for this menu
  file.currentLayoutType = SLLT_LOAD_ONLY

  // get layout type if present
  if (userData) file.currentLayoutType = (userData as Ref<SaveLoadLayoutType>).value

  initGadgets('SaveLoad.wnd', false)

  layout!.hide(false)
  file.justEntered = true
  file.initialGadgetDelay = 2
  if (file.parent) file.parent.winHide(true)
  file.isShuttingDown = false
}

/** SaveLoad menu shutdown method */
export function SaveLoadMenuShutdown(layout: WindowLayout | null, userData: unknown): void {
  const popImmediate = (userData as Ref<boolean>).value
  if (popImmediate) {
    layout!.hide(true)
    G.TheShell!.shutdownComplete(layout)
    return
  }

  // our shutdown is complete
  G.TheTransitionHandler!.reverse('SaveLoadMenuFade')
  file.isShuttingDown = true
}

/** SaveLoad menu update method */
export function SaveLoadMenuUpdate(layout: WindowLayout | null, userData: unknown): void {
  if (ScoreScreenFile.DontShowMainMenu && file.justEntered) file.justEntered = false
  if (ScoreScreenFile.ReplayWasPressed && file.justEntered) {
    file.justEntered = false
    ScoreScreenFile.ReplayWasPressed = false
  }
  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      G.TheTransitionHandler!.remove('MainMenuDefaultMenuLogoFade')
      G.TheTransitionHandler!.setGroup('SaveLoadMenuFade')
      file.initialGadgetDelay = 2
      file.justEntered = false
    } else file.initialGadgetDelay--
  }

  if (file.isShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) G.TheShell!.shutdownComplete(layout)
}

export function SaveLoadMenuInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    //
    // send a simulated selected event to the parent window of the
    // back/exit button
    //
    if ((mData2 as number) & KEY_STATE_UP) {
      const button = windowOf(file.parent, file.buttonBackKey)

      // Kris: Patch 1.01 - November 12, 2003
      // If you are in the game, then bring up the popup save menu, select a save game, click delete,
      // hit ESC (brings you back to menu), then hit save/load again, the delete confirmation is still up
      // and clicking on yes causes it to crash. So whenever we hit esc to leave this interface, kill
      // the confirmation, and re-enable the listbox and buttonFrame.
      file.deleteConfirm!.winHide(true)
      file.listboxGames!.winEnable(true)
      file.buttonFrame!.winEnable(true)

      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, button, file.buttonBackKey)
    }

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

function doLoadGame(): void {
  // get selected game info
  const selectedGameInfo = getSelectedSaveFileInfo()
  if (selectedGameInfo === null) return

  // when loading a game we also close the quit/esc menu for the user when in-game
  if (G.TheShell!.isShellActive() === false) {
    destroyQuitMenu()
  } else {
    G.TheTransitionHandler!.remove('MainMenuLoadReplayMenu')
    G.TheTransitionHandler!.remove('MainMenuLoadReplayMenuBack')
    G.TheGameLogic!.prepareNewGame(GAME_SINGLE_PLAYER, GameDifficulty.DIFFICULTY_NORMAL, 0)
  }

  if (G.TheGameState!.loadGame(selectedGameInfo) !== SaveCode.SC_OK) {
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    G.TheGameEngine!.reset()
    G.TheShell!.showShell(true)
  }
}

/** Close the save/load menu */
function closeSaveMenu(window: GameWindow): void {
  if (file.isPopup) {
    const saveLoadMenuLayout = window.winGetLayout()
    if (saveLoadMenuLayout) saveLoadMenuLayout.hide(true)
  } else G.TheShell!.hideShell()
}

function setEditDescription(editControl: GameWindow | null): void {
  let defaultDesc: string
  const campaign = G.TheCampaignManager!.getCurrentCampaign()

  //
  // if we have a campaign we will use a default description that describes the
  // location and map in the campaign nicely, otherwise we will default to just
  // the map name (which is really only used in debug)
  //
  if (campaign) {
    defaultDesc = format('%s %d', G.TheGameText!.fetch(campaign.m_campaignNameLabel), G.TheCampaignManager!.getCurrentMissionNumber() + 1)
  } else {
    const mapName = G.TheWritableGlobalData!.m_mapName
    defaultDesc = format('%S', mapName.slice(mapName.lastIndexOf('\\') + 1))

    // Keep the extension out of the descriptive name.
    if (defaultDesc.length >= 4 && defaultDesc[defaultDesc.length - 4] === '.') defaultDesc = defaultDesc.slice(0, -4)
  }

  // set into edit control
  GadgetTextEntrySetText(editControl, defaultDesc)
}

function processLoadButtonPress(window: GameWindow): void {
  // get the filename of the selected savegame in the listbox
  const selectedGameInfo = getSelectedSaveFileInfo()
  if (selectedGameInfo === null) return
  // Not in the C++. The menu stays, and what runs behind it.
  if (G.TheGameState!.isForRustAlone(selectedGameInfo.filename)) {
    MessageBoxOk(G.TheGameText!.fetch('GUI:Error'), 'Only the engine in Rust goes on with this game: Settings, Engine.', null)
    return
  }

  //
  // if we're in the shell we do not need a confirmation dialog that states we will
  // lose the current loaded game data cause we're not in a game
  //
  if (G.TheShell!.isShellActive() === true) {
    // just close the menu and do the load game logic
    closeSaveMenu(window)
    doLoadGame()
  } else {
    // disable listbox and buttons
    file.listboxGames!.winEnable(false)
    file.buttonFrame!.winEnable(false)

    // show the load confirm dialog
    file.loadConfirm!.winHide(false)
  }
}

/** After a dialog: the list and the buttons of the menu can be used again. */
function enableMenu(): void {
  // enable the listbox of games
  file.listboxGames!.winEnable(true)

  // enable the frame window of buttons for the main save/load menu
  file.buttonFrame!.winEnable(true)
  updateMenuActions()
}

function saveGame(filename: string, description: string): void {
  //
  // given the context of this menu figure out which type of save game we're acutally
  // saving right now.  As it turns out, when this menu is used in the save only
  // mode it means that the save is a mission save between maps because you can only
  // save the game between maps and can of course not load one
  //
  const fileType = file.currentLayoutType === SLLT_SAVE_AND_LOAD ? SaveFileType.SAVE_FILE_TYPE_NORMAL : SaveFileType.SAVE_FILE_TYPE_MISSION
  G.TheGameState!.saveGame(filename, description, fileType)
}

/** SaveLoad menu system callback */
export function SaveLoadMenuSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GLM_DOUBLE_CLICKED: {
      const listboxGames = windowOf(window, file.listboxGamesKey)

      if (listboxGames !== null) {
        GadgetListBoxSetSelected(listboxGames, mData2 as number)

        if (mData1 === listboxGames) processLoadButtonPress(window)
      }
      break
    }

    case GadgetGameMessage.GLM_SELECTED:
      //
      // handle games listbox, when certain items are selected in the listbox only some
      // commands are available
      //
      if (mData1 === windowOf(window, file.listboxGamesKey)) updateMenuActions()
      break

    // With the extra keys Enter saves, as it does in the window for the name of a recording. In the original it does nothing here.
    case GadgetGameMessage.GEM_EDIT_DONE:
      if (Comfort.m_moreKeys && mData1 === file.editDesc) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, windowOf(window, file.buttonSaveDescConfirm), file.buttonSaveDescConfirm)
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.buttonLoadKey) {
        processLoadButtonPress(window)
      } else if (controlID === file.buttonSaveKey) {
        // if there is no file info, this is a new game
        if (getSelectedSaveFileInfo() === null) {
          // show the save description window
          file.saveDesc!.winHide(false)

          // set the description text entry field to default value
          setEditDescription(file.editDesc)

          // disable the listbox of games
          file.listboxGames!.winEnable(false)

          G.TheWindowManager!.winSetFocus(file.editDesc)
        } else {
          // disable listbox of games
          file.listboxGames!.winEnable(false)

          // disable and therefore lock out main save/load menu buttons
          file.buttonFrame!.winEnable(false)

          // show the save save confirm
          file.overwriteConfirm!.winHide(false)
        }
      } else if (controlID === file.buttonDeleteKey) {
        if (getSelectedSaveFileInfo()) {
          // disable games listbox
          file.listboxGames!.winEnable(false)

          // disable menu buttons
          file.buttonFrame!.winEnable(false)

          // unhide confirmation dialog
          file.deleteConfirm!.winHide(false)
        }
      } else if (controlID === file.buttonBackKey) {
        // close the save/load menu
        if (file.isPopup) closeSaveMenu(window)
        else G.TheShell!.pop()
      } else if (controlID === file.buttonDeleteConfirm || controlID === file.buttonDeleteCancel) {
        // delete if confirm
        if (controlID === file.buttonDeleteConfirm) {
          const selectedGameInfo = getSelectedSaveFileInfo()

          // delete the file
          if (selectedGameInfo) DeleteFile(G.TheGameState!.getFilePathInSaveDirectory(selectedGameInfo.filename))

          // repopulate the listbox
          G.TheGameState!.populateSaveGameListbox(file.listboxGames, file.currentLayoutType)
        }

        // hide the confirm dialog
        file.deleteConfirm!.winHide(true)

        enableMenu()
      } else if (controlID === file.buttonOverwriteCancel || controlID === file.buttonOverwriteConfirm) {
        // hide save confirm dialog
        file.overwriteConfirm!.winHide(true)

        // get save game info for the currently selected game in the listbox
        const selectedGameInfo = getSelectedSaveFileInfo()

        // enable buttons and list box on main parent
        enableMenu()

        // if saving, do the save for the selected listbox item
        if (controlID === file.buttonOverwriteConfirm) {
          closeSaveMenu(window)
          if (selectedGameInfo) saveGame(selectedGameInfo.filename, selectedGameInfo.saveGameInfo.description)
        }
      } else if (controlID === file.buttonSaveDescConfirm) {
        // get description text
        const desc = GadgetTextEntryGetText(file.editDesc)

        // hide desc window
        file.saveDesc!.winHide(true)

        enableMenu()

        // close save menuu
        closeSaveMenu(window)

        // get save filename
        saveGame(getSelectedSaveFileInfo()?.filename ?? '', desc)
      } else if (controlID === file.buttonSaveDescCancel) {
        // hide the desc window
        file.saveDesc!.winHide(true)

        enableMenu()
      } else if (controlID === file.buttonLoadConfirm || controlID === file.buttonLoadCancel) {
        // hide confirm dialog
        file.loadConfirm!.winHide(true)

        enableMenu()

        // do the load game
        if (controlID === file.buttonLoadConfirm) {
          // close save/load layout menu
          closeSaveMenu(window)
          doLoadGame()
        }
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
