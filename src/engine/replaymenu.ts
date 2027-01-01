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

// Translated to TypeScript and changed: ReplayMenu.cpp, and what GUICallbacks.h declares of it.
//
// Of the reference: a map that is not here is shown by the name of its file, a recording that cannot be played leaves the menu open, and one whose map is not here says so.
// A browser has no desktop to copy a recording to: whoever runs the engine may give Desktop.copy, which offers the file to the player. Without it the button is out of sight.

import {
  DeleteFile, G, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxGetSelected, GadgetListBoxGetText, GadgetListBoxReset, GadgetListBoxSetSelected, GameMakeColor, type GameWindow,
  GameWindowMessage, KEY_STATE_UP, KeyDefType, MessageBoxOk, MessageBoxOkCancel, MessageBoxYesNo, NameKeyType, ParseAsciiStringToGameInfo, RecorderClass_ReplayHeader, type Ref, ReplayGameInfo,
  type WindowLayout, type WindowMsgData, WindowMsgHandledType, compareNoCase, getUnicodeTimeBuffer, lastErrorText, readWholeFile, ref, translate_AsciiString, translate_UnicodeString,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const Desktop = { copy: null as ((name: string, content: Uint8Array) => void) | null }
/** Whoever runs the engine may have another one for the recordings of the program of 2005 (RecorderClass.isOfSoldProgram), and plays them there. */
export const Elsewhere = { play: null as ((name: string) => void) | null }

export const ReplayMenuFile = {
  parentReplayMenuID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonLoadID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonBackID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  listboxReplayFilesID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonDeleteID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonCopyID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  isShuttingDown: false,

  parentReplayMenu: null as GameWindow | null,
  buttonLoad: null as GameWindow | null,
  buttonBack: null as GameWindow | null,
  listboxReplayFiles: null as GameWindow | null,
  buttonDelete: null as GameWindow | null,
  buttonCopy: null as GameWindow | null,
  initialGadgetDelay: 2,
  justEntered: false,

  callCopy: false,
  callDelete: false,
}
const file = ReplayMenuFile

const fetch = (label: string): string => G.TheGameText!.fetch(label)
const leafName = (path: string): string => path.slice(path.lastIndexOf('\\') + 1)

function deleteReplayFlag(): void { file.callDelete = true }
function copyReplayFlag(): void { file.callCopy = true }

export function GetReplayFilenameFromListbox(listbox: GameWindow | null, index: number): string {
  let fname = GadgetListBoxGetText(listbox, index)

  if (fname === fetch('GUI:LastReplay')) fname = translate_AsciiString(G.TheRecorder!.getLastReplayFileName())

  return fname + translate_AsciiString(G.TheRecorder!.getReplayExtention())
}

/** Populate the listbox with the names of the available replay files */
export function PopulateReplayFileListbox(listbox: GameWindow | null): void {
  if (!G.TheMapCache) return

  GadgetListBoxReset(listbox)

  const COLOR_SP = GameMakeColor(255, 255, 255, 255)
  const COLOR_SP_CRC_MISMATCH = GameMakeColor(128, 128, 128, 255)
  const COLOR_MP = GameMakeColor(255, 255, 255, 255)
  const COLOR_MP_CRC_MISMATCH = GameMakeColor(128, 128, 128, 255)

  const recorder = G.TheRecorder!
  const version = G.TheVersion!
  const globalData = G.TheWritableGlobalData!
  const extension = recorder.getReplayExtention()

  const replayFilenames: string[] = []
  G.TheFileSystem!.getFileListInDirectory(recorder.getReplayDir(), '*' + extension, replayFilenames, true)

  G.TheMapCache.updateCache()

  for (const path of replayFilenames) {
    // just want the filename
    const asciistr = leafName(path)

    // lets get some info about the replay
    const header = new RecorderClass_ReplayHeader()
    header.forPlayback = false
    header.filename = asciistr
    if (!recorder.readReplayHeader(header)) continue

    const info = new ReplayGameInfo()
    if (!ParseAsciiStringToGameInfo(info, header.gameOptions)) continue

    // columns are: name, date, version, map, extra

    // name
    header.replayName = translate_AsciiString(asciistr.slice(0, -extension.length))

    let replayNameToShow = header.replayName
    if (compareNoCase(recorder.getLastReplayFileName() + extension, asciistr) === 0) replayNameToShow = fetch('GUI:LastReplay')

    const displayTimeBuffer = getUnicodeTimeBuffer(header.timeVal)

    // map
    const md = G.TheMapCache.findMap(info.getMap())
    const mapStr = md ? md.m_displayName : translate_AsciiString(leafName(info.getMap()))

    // pick a color
    const multiplayer = header.localPlayerIndex >= 0
    const goodVersion =
      header.versionString === version.getUnicodeVersion() && header.versionNumber === version.getVersionNumber() && header.exeCRC === globalData.m_exeCRC && header.iniCRC === globalData.m_iniCRC
    const color = goodVersion ? (multiplayer ? COLOR_MP : COLOR_SP) : multiplayer ? COLOR_MP_CRC_MISMATCH : COLOR_SP_CRC_MISMATCH

    const insertionIndex = GadgetListBoxAddEntryText(listbox, replayNameToShow, color, -1, 0)
    GadgetListBoxAddEntryText(listbox, displayTimeBuffer, color, insertionIndex, 1)
    GadgetListBoxAddEntryText(listbox, header.versionString, color, insertionIndex, 2)
    GadgetListBoxAddEntryText(listbox, mapStr, color, insertionIndex, 3)
  }
  GadgetListBoxSetSelected(listbox, 0)
}

/** Initialize the single player menu */
export function ReplayMenuInit(layout: WindowLayout | null, userData: unknown): void {
  G.TheShell!.showShellMap(true)

  // get ids for our children controls
  const nameToKey = (name: string): NameKeyType => G.TheNameKeyGenerator!.nameToKey(name)
  file.parentReplayMenuID = nameToKey('ReplayMenu.wnd:ParentReplayMenu')
  file.buttonLoadID = nameToKey('ReplayMenu.wnd:ButtonLoadReplay')
  file.buttonBackID = nameToKey('ReplayMenu.wnd:ButtonBack')
  file.listboxReplayFilesID = nameToKey('ReplayMenu.wnd:ListboxReplayFiles')
  file.buttonDeleteID = nameToKey('ReplayMenu.wnd:ButtonDeleteReplay')
  file.buttonCopyID = nameToKey('ReplayMenu.wnd:ButtonCopyReplay')

  const manager = G.TheWindowManager!
  file.parentReplayMenu = manager.winGetWindowFromId(null, file.parentReplayMenuID)
  file.buttonLoad = manager.winGetWindowFromId(file.parentReplayMenu, file.buttonLoadID)
  file.buttonBack = manager.winGetWindowFromId(file.parentReplayMenu, file.buttonBackID)
  file.listboxReplayFiles = manager.winGetWindowFromId(file.parentReplayMenu, file.listboxReplayFilesID)
  file.buttonDelete = manager.winGetWindowFromId(file.parentReplayMenu, file.buttonDeleteID)
  file.buttonCopy = manager.winGetWindowFromId(file.parentReplayMenu, file.buttonCopyID)
  if (!Desktop.copy) file.buttonCopy?.winHide(true)

  // Load the listbox shiznit
  GadgetListBoxReset(file.listboxReplayFiles)
  PopulateReplayFileListbox(file.listboxReplayFiles)

  // show menu
  layout!.hide(false)

  // set keyboard focus to main parent
  manager.winSetFocus(file.parentReplayMenu)
  file.justEntered = true
  file.initialGadgetDelay = 2
  const win = manager.winGetWindowFromId(null, nameToKey('ReplayMenu.wnd:GadgetParent'))
  if (win) win.winHide(true)
  file.isShuttingDown = false
}

/** single player menu shutdown method */
export function ReplayMenuShutdown(layout: WindowLayout | null, userData: unknown): void {
  const popImmediate = (userData as Ref<boolean>).value
  if (popImmediate) {
    layout!.hide(true)
    G.TheShell!.shutdownComplete(layout)
    return
  }

  // our shutdown is complete
  G.TheTransitionHandler!.reverse('ReplayMenuFade')
  file.isShuttingDown = true
}

/** single player menu update method */
export function ReplayMenuUpdate(layout: WindowLayout | null, userData: unknown): void {
  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      G.TheTransitionHandler!.remove('MainMenuDefaultMenuLogoFade')
      G.TheTransitionHandler!.setGroup('ReplayMenuFade')
      file.initialGadgetDelay = 2
      file.justEntered = false
    } else file.initialGadgetDelay--
  }

  if (file.callCopy) copyReplay()
  if (file.callDelete) deleteReplay()
  // We'll only be successful if we've requested to
  if (file.isShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) G.TheShell!.shutdownComplete(layout)
}

/** Replay menu input callback */
export function ReplayMenuInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    //
    // send a simulated selected event to the parent window of the
    // back/exit button
    //
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonBack, file.buttonBackID)

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** The number of the row, or -1 and a message to the player. */
function selectedReplay(): number {
  const selected = ref(-1)
  GadgetListBoxGetSelected(file.listboxReplayFiles, selected)
  if (selected.value < 0) MessageBoxOk(fetch('GUI:NoFileSelected'), fetch('GUI:PleaseSelectAFile'), null)
  return selected.value
}

const isForElsewhere = (asciiFilename: string): boolean => Elsewhere.play !== null && G.TheRecorder!.isOfSoldProgram(asciiFilename)

function playReplay(asciiFilename: string): void {
  const header = new RecorderClass_ReplayHeader()
  header.filename = asciiFilename
  const info = new ReplayGameInfo()
  if (G.TheRecorder!.readReplayHeader(header) && ParseAsciiStringToGameInfo(info, header.gameOptions) && !G.TheMapCache!.findMap(info.getMap())) {
    MessageBoxOk(fetch('GUI:ErrorStartingGame'), fetch('GUI:CantFindMap'), null)
    return
  }

  if (isForElsewhere(asciiFilename)) return Elsewhere.play!(asciiFilename)

  if (!G.TheRecorder!.playbackFile(asciiFilename)) {
    PopulateReplayFileListbox(file.listboxReplayFiles)
    return
  }

  if (file.parentReplayMenu !== null) file.parentReplayMenu.winHide(true)
}

function reallyLoadReplay(): void {
  const selected = selectedReplay()
  if (selected < 0) return

  playReplay(translate_UnicodeString(GetReplayFilenameFromListbox(file.listboxReplayFiles, selected)))
}

/** single player menu window system callback */
export function ReplayMenuSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true

      return MSG_HANDLED

    case GadgetGameMessage.GLM_DOUBLE_CLICKED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.listboxReplayFilesID) {
        const rowSelected = mData2 as number
        if (rowSelected >= 0) playReplay(translate_UnicodeString(GetReplayFilenameFromListbox(file.listboxReplayFiles, rowSelected)))
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.buttonLoadID) {
        if (file.listboxReplayFiles) {
          const selected = selectedReplay()
          if (selected < 0) break

          const asciiFilename = translate_UnicodeString(GetReplayFilenameFromListbox(file.listboxReplayFiles, selected))

          const isOther = !isForElsewhere(asciiFilename) && G.TheRecorder!.testVersionPlayback(asciiFilename)
          if (isOther === 'engine') MessageBoxOk(fetch('GUI:OlderReplayVersionTitle'), 'Only the engine in Rust plays this recording: Settings, Engine.', null)
          else if (isOther) MessageBoxOkCancel(fetch('GUI:OlderReplayVersionTitle'), fetch('GUI:OlderReplayVersion'), reallyLoadReplay, null)
          else playReplay(asciiFilename)
        }
      } else if (controlID === file.buttonBackID) {
        // thou art directed to return to thy known solar system immediately!
        G.TheShell!.pop()
      } else if (controlID === file.buttonDeleteID) {
        if (selectedReplay() < 0) break
        MessageBoxYesNo(fetch('GUI:DeleteFile'), fetch('GUI:AreYouSureDelete'), deleteReplayFlag, null)
      } else if (controlID === file.buttonCopyID) {
        if (selectedReplay() < 0) break
        MessageBoxYesNo(fetch('GUI:CopyReplay'), fetch('GUI:AreYouSureCopy'), copyReplayFlag, null)
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

function deleteReplay(): void {
  file.callDelete = false
  const selected = selectedReplay()
  if (selected < 0) return

  const filename = G.TheRecorder!.getReplayDir() + translate_UnicodeString(GetReplayFilenameFromListbox(file.listboxReplayFiles, selected))
  if (!DeleteFile(filename)) MessageBoxOk(fetch('GUI:Error'), lastErrorText(), null)

  // Load the listbox shiznit
  GadgetListBoxReset(file.listboxReplayFiles)
  PopulateReplayFileListbox(file.listboxReplayFiles)
}

function copyReplay(): void {
  file.callCopy = false
  const selected = selectedReplay()
  if (selected < 0) return

  const name = translate_UnicodeString(GetReplayFilenameFromListbox(file.listboxReplayFiles, selected))
  const content = readWholeFile(G.TheRecorder!.getReplayDir() + name)
  if (content === null) MessageBoxOk(fetch('GUI:Error'), lastErrorText(), null)
  else Desktop.copy?.(name, content)
}
