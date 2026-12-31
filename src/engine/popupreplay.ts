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

// Translated to TypeScript and changed: PopupReplay.cpp, and what GUICallbacks.h declares of it.

import {
  Clock, CopyFile, DeleteFile, G, GadgetGameMessage, GadgetListBoxGetText, GadgetTextEntryGetText, GadgetTextEntrySetText, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, MessageBoxOk,
  MessageBoxOkCancel, NAMEKEY, NameKeyType, PopulateReplayFileListbox, type Ref, ScoreScreenEnableControls, ScoreScreenFile, type WindowLayout, type WindowMsgData, WindowMsgHandledType,
  lastErrorText, translate_UnicodeString,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const s_fileSavePopupDuration = 1000

export const PopupReplayFile = {
  buttonBackKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listboxGamesKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  textEntryReplayNameKey: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  parent: null as GameWindow | null,
  replaySavedParent: null as GameWindow | null,

  s_fileSavePopupStartTime: 0,

  replayPath: '',
  messageBoxWin: null as GameWindow | null,
}
const file = PopupReplayFile

const windowOf = (parent: GameWindow | null, id: NameKeyType): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(parent, id)

/** Show or hide the "Replay Saved" popup */
export function ShowReplaySavedPopup(show: boolean): void {
  if (file.replaySavedParent !== null) file.replaySavedParent.winHide(!show)
}

/** Close the save/load menu */
function closeSaveMenu(window: GameWindow): void {
  const layout = window.winGetLayout()
  if (layout) layout.hide(true)
}

/** Initialize the SaveLoad menu */
export function PopupReplayInit(layout: WindowLayout | null, userData: unknown): void {
  // get ids for our children controls
  file.buttonBackKey = NAMEKEY('PopupReplay.wnd:ButtonBack')
  file.buttonSaveKey = NAMEKEY('PopupReplay.wnd:ButtonSave')
  file.listboxGamesKey = NAMEKEY('PopupReplay.wnd:ListboxGames')
  file.textEntryReplayNameKey = NAMEKEY('PopupReplay.wnd:TextEntryReplayName')

  // set keyboard focus to main parent and set modal
  const parent = (file.parent = windowOf(null, NAMEKEY('PopupReplay.wnd:PopupReplayMenu')))
  G.TheWindowManager!.winSetFocus(parent)

  file.replaySavedParent = windowOf(null, NAMEKEY('PopupReplay.wnd:PopupReplaySaved'))

  ShowReplaySavedPopup(false)

  // enable the menu action buttons
  windowOf(parent, NAMEKEY('PopupReplay.wnd:MenuButtonFrame'))!.winEnable(true)

  // populate the listbox with the save games on disk
  PopulateReplayFileListbox(windowOf(null, file.listboxGamesKey))

  const textEntryReplayName = windowOf(parent, file.textEntryReplayNameKey)
  GadgetTextEntrySetText(textEntryReplayName, '')
  G.TheWindowManager!.winSetFocus(textEntryReplayName)

  // Disable the button immediately as the code above us starts off with an empty string.
  windowOf(parent, file.buttonSaveKey)?.winEnable(false)
}

/** SaveLoad menu shutdown method */
export function PopupReplayShutdown(layout: WindowLayout | null, userData: unknown): void {
  file.parent = null
}

/** SaveLoad menu update method */
export function PopupReplayUpdate(layout: WindowLayout | null, userData: unknown): void {
  if (file.s_fileSavePopupStartTime !== 0) {
    // the replay save confirmation popup is up
    // check to see if its time to take it down.
    if (Clock.timeGetTime() - file.s_fileSavePopupStartTime >= s_fileSavePopupDuration) {
      ShowReplaySavedPopup(false)

      // close the save/load menu
      closeSaveMenu(file.parent!)
      ScoreScreenEnableControls(true)

      // reset the timer to 0 cause we have to.
      file.s_fileSavePopupStartTime = 0
    }
  }
}

export function PopupReplayInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    //
    // send a simulated selected event to the parent window of the
    // back/exit button
    //
    if ((mData2 as number) & KEY_STATE_UP) {
      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, windowOf(file.parent, file.buttonBackKey), file.buttonBackKey)
    }

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** Save the replay */
function saveReplay(filename: string): void {
  let translated: string
  if (filename === G.TheGameText!.fetch('GUI:LastReplay')) translated = G.TheRecorder!.getLastReplayFileName()
  else translated = translate_UnicodeString(filename)

  file.replayPath = G.TheRecorder!.getReplayDir() + translated + G.TheRecorder!.getReplayExtention()
  file.messageBoxWin = null
  if (G.TheLocalFileSystem!.doesFileExist(file.replayPath)) {
    file.messageBoxWin = MessageBoxOkCancel(G.TheGameText!.fetch('GUI:OverwriteReplayTitle'), G.TheGameText!.fetch('GUI:OverwriteReplay'), reallySaveReplay, null)
  } else {
    reallySaveReplay()
  }
}

function showError(): void {
  if (file.messageBoxWin) {
    G.TheWindowManager!.winUnsetModal(file.messageBoxWin)
    file.messageBoxWin = null
  }
  MessageBoxOk(G.TheGameText!.fetch('GUI:Error'), lastErrorText(), null)
}

function reallySaveReplay(): void {
  const filename = file.replayPath

  const oldFilename = G.TheRecorder!.getReplayDir() + ScoreScreenFile.LastReplayFileName + G.TheRecorder!.getReplayExtention()

  if (oldFilename === filename) return

  if (G.TheLocalFileSystem!.doesFileExist(filename)) {
    if (!DeleteFile(filename)) {
      showError()

      // populate the listbox with the save games on disk
      PopulateReplayFileListbox(windowOf(file.parent, file.listboxGamesKey))
      return
    }
  }

  // copy the replay to the right place
  if (!CopyFile(oldFilename, filename, false)) {
    showError()
    return
  }

  // populate the listbox with the save games on disk
  PopulateReplayFileListbox(windowOf(file.parent, file.listboxGamesKey))

  ShowReplaySavedPopup(true)
  file.s_fileSavePopupStartTime = Clock.timeGetTime()
}

/** SaveLoad menu system callback */
export function PopupReplaySystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GLM_SELECTED: {
      const listboxGames = windowOf(window, file.listboxGamesKey)

      //
      // handle games listbox, when certain items are selected in the listbox only some
      // commands are available
      //
      if (mData1 === listboxGames) {
        const rowSelected = mData2 as number
        if (rowSelected >= 0) GadgetTextEntrySetText(windowOf(window, file.textEntryReplayNameKey), GadgetListBoxGetText(listboxGames, rowSelected))
      }
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE: {
      const control = mData1 as GameWindow
      if (control.winGetWindowId() === file.textEntryReplayNameKey) {
        const filename = GadgetTextEntryGetText(control)
        if (filename === '') break

        saveReplay(filename)
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.buttonSaveKey) {
        // get the filename, and see if we are overwriting
        const filename = GadgetTextEntryGetText(windowOf(window, file.textEntryReplayNameKey))
        if (filename === '') break

        saveReplay(filename)
      } else if (controlID === file.buttonBackKey) {
        // close the save/load menu
        closeSaveMenu(window)
        ScoreScreenEnableControls(true)
      }
      break
    }

    case GadgetGameMessage.GEM_UPDATE_TEXT: {
      // Enable or disable the save button -- disabled when empty.
      const control = windowOf(file.parent, file.textEntryReplayNameKey)
      if (control) windowOf(file.parent, file.buttonSaveKey)?.winEnable(GadgetTextEntryGetText(control) !== '')
      return MSG_IGNORED
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
