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

// Translated to TypeScript and changed: WOLLobbyMenu.cpp, and the list of games of LobbyUtils.cpp.
//
// GameSpy is gone, and what this window shows is the list of the open rooms on the host that has handed out this page (src/net/looker.ts). Left out: the chat, the group rooms and the communicator, whose windows are
// hidden, and the lists take their places; ladders, passwords and statistics. The line of the chat is that of the player's name now, beside the list of who is in the chosen room.

import {
  Clock, G, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxFile, GadgetListBoxGetItemData, GadgetListBoxGetSelected, GadgetListBoxGetTopVisibleEntry, GadgetListBoxReset,
  GadgetListBoxSetItemData, GadgetListBoxSetListLength, GadgetListBoxSetSelected, GadgetListBoxSetTopVisibleEntry, GadgetTextEntryGetText, GadgetTextEntrySetText, GameMakeColor, type GameWindow,
  GameWindowMessage, KEY_STATE_UP, KeyDefType, LANPreferences, LANRoomFile, NAMEKEY, NameKeyType, RULES_LARGE_BATTLES, RTS, type Ref, UnicodeStringToQuotedPrintable,
  WIN_STATUS_ONE_LINE, type WindowLayout, WindowMsgHandledType, type _EntryData, type _ListboxData, atoi, enterRoom, nameOfProRules, nameOfWord, ownFiles, readProRules, ref, sayWhyClosed, titleOfGame, translate_AsciiString,
  trim, crewOf, titleOfMission,
} from './all.ts'
import type { Listed } from '../net/listing.ts'
import type { Looker } from '../net/looker.ts'
import { ANTI_MAPHACK, LISTED, MOST } from '../net/protocol.ts'
import { contrast } from '../packs/brand.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** The columns of the list and their widths in percent. */
const COLUMN_NAME = 0
const COLUMN_MAP = 1
const COLUMN_RULES = 2
const COLUMN_NUMPLAYERS = 3
const COLUMN_STATE = 4
const COLUMN_PING = 5
const WIDTHS = [15, 26, 34, 7, 9, 9]
/** The list of the players, and what lies between the two lists, as parts of the width of both. */
const NAMES = 0.2
const GAP = 0.01
/** As many as listing.ts says at most. */
const ROWS = 500
/** Milliseconds. A smaller change of the distance is not worth new lines. */
const STEP = 5

const COLOR_OPEN = GameMakeColor(255, 255, 255, 255)
/** GSCOLOR_GAME_FULL: nobody can go in, or the files are others. */
const COLOR_CLOSED = GameMakeColor(128, 128, 128, 255)

const invalid = (): NameKeyType => NameKeyType.NAMEKEY_INVALID

export const WOLLobbyMenuFile = {
  isShuttingDown: false,
  buttonPushed: false,
  justEntered: false,
  initialGadgetDelay: 2,

  // window ids
  buttonBackID: invalid(),
  buttonHostID: invalid(),
  buttonJoinID: invalid(),
  buttonSortAlphaID: invalid(),
  listboxGamesID: invalid(),

  // Window Pointers
  parent: null as GameWindow | null,
  buttonBack: null as GameWindow | null,
  buttonJoin: null as GameWindow | null,
  textEntryName: null as GameWindow | null,
  listboxPlayers: null as GameWindow | null,
  listboxGames: null as GameWindow | null,
  windowSortAlpha: null as GameWindow | null,

  looker: null as Looker | null,
  isAscending: true,
  /** What the list shows. */
  shown: null as ReadonlyMap<string, Listed> | null,
  shownDistance: null as number | null,
}
const file = WOLLobbyMenuFile

const find = (name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(file.parent, NAMEKEY(`WOLCustomLobby.wnd:${name}`))

function boundsOf(window: GameWindow): { x: number; y: number; width: number; height: number } {
  const x = ref(0), y = ref(0), width = ref(0), height = ref(0)
  window.winGetPosition(x, y)
  window.winGetSize(width, height)
  return { x: x.value, y: y.value, width: width.value, height: height.value }
}

/** They count from the next change of its size on. */
function setColumns(listbox: GameWindow, widths: number[]): void {
  GadgetListBoxReset(listbox)
  Object.assign(listbox.winGetUserData() as _ListboxData, { columns: widths.length, columnWidthPercentage: widths, columnWidth: widths.map(() => 0) })
}

/** The lists take the place of the chat too, and the line of the chat that of the group rooms. Names are short, so the rooms get a part of the players' width. The same however often it is done. */
function layOut(): void {
  for (const name of ['ButtonRefresh', 'ButtonBuddy', 'ButtonEmote', 'ListboxChat', 'ComboBoxGroupRooms', 'ButtonSortPing', 'WindowSortPing', 'ButtonSortBuddies', 'WindowSortBuddies']) find(name)?.winHide(true)
  setColumns(file.listboxPlayers!, [100])
  setColumns(file.listboxGames!, WIDTHS)
  GadgetListBoxSetListLength(file.listboxGames, ROWS)
  file.listboxGames!.winSetStatus(WIN_STATUS_ONE_LINE)
  ;(file.textEntryName!.winGetUserData() as _EntryData).maxTextLen = MOST.player + 1

  // What is hidden stays where it was.
  const chat = boundsOf(find('ListboxChat')!), emote = boundsOf(find('ButtonEmote')!), rooms = boundsOf(find('ComboBoxGroupRooms')!), refresh = boundsOf(find('ButtonRefresh')!)
  const right = chat.x + chat.width, bottom = emote.y + emote.height
  const names = Math.round(chat.width * NAMES), gap = Math.round(chat.width * GAP)
  const players = boundsOf(file.listboxPlayers!)
  file.textEntryName!.winSetPosition(right - names, rooms.y)
  file.textEntryName!.winSetSize(names, rooms.height)
  file.listboxPlayers!.winSetPosition(right - names, players.y)
  file.listboxPlayers!.winSetSize(names, bottom - players.y)

  const parent = find('ParentGameListLarge')!, buttons = find('ParentSortButtons')!
  const around = boundsOf(parent), inner = boundsOf(file.listboxGames!), sort = boundsOf(find('ButtonSortAlpha')!), icon = boundsOf(file.windowSortAlpha!)
  const width = right - names - gap - around.x
  parent.winSetSize(width, bottom - around.y)
  file.listboxGames!.winSetSize(width - 2 * inner.x, bottom - around.y - 2 * inner.y)
  buttons.winSetSize(width, boundsOf(buttons).height)
  find('ButtonSortAlpha')!.winSetPosition(refresh.x, sort.y)
  file.windowSortAlpha!.winSetPosition(refresh.x + icon.x - sort.x, icon.y)
}

/** Initialize the WOL Lobby Menu */
export function WOLLobbyMenuInit(layout: WindowLayout, userData: unknown): void {
  file.buttonPushed = false
  file.isShuttingDown = false

  file.parent = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('WOLCustomLobby.wnd:WOLLobbyMenuParent'))
  file.buttonBackID = NAMEKEY('WOLCustomLobby.wnd:ButtonBack')
  file.buttonHostID = NAMEKEY('WOLCustomLobby.wnd:ButtonHost')
  file.buttonJoinID = NAMEKEY('WOLCustomLobby.wnd:ButtonJoin')
  file.buttonSortAlphaID = NAMEKEY('WOLCustomLobby.wnd:ButtonSortAlpha')
  file.listboxGamesID = NAMEKEY('WOLCustomLobby.wnd:ListboxGamesLarge')
  file.buttonBack = find('ButtonBack')
  file.buttonJoin = find('ButtonJoin')
  file.textEntryName = find('TextEntryChat')
  file.listboxPlayers = find('ListboxPlayers')
  file.listboxGames = find('ListboxGamesLarge')
  file.windowSortAlpha = find('WindowSortAlpha')
  file.buttonJoin!.winEnable(false)
  layOut()
  GadgetListBoxReset(file.listboxPlayers)
  GadgetTextEntrySetText(file.textEntryName, new LANPreferences().getUserName())
  showSortIcons()

  // Show Menu
  layout.hide(false)

  G.TheShell!.showShellMap(true)

  // Set Keyboard to Main Parent
  G.TheWindowManager!.winSetFocus(file.parent)

  file.shown = null
  file.looker ??= LANRoomFile.look?.() ?? null
  file.justEntered = true
  file.initialGadgetDelay = 2
  find('GadgetParent')?.winHide(true)
}

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  file.isShuttingDown = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** Under this name the player comes into a room. */
function saveName(): void {
  const name = trim(GadgetTextEntryGetText(file.textEntryName))
  const pref = new LANPreferences()
  if (name === '' || name === pref.getUserName()) return
  pref.set('UserName', UnicodeStringToQuotedPrintable(name))
  pref.write()
}

/** WOL Lobby Menu shutdown method */
export function WOLLobbyMenuShutdown(layout: WindowLayout, userData: unknown): void {
  saveName()
  file.looker?.end()
  file.looker = null
  file.isShuttingDown = true

  // if we are shutting down for an immediate pop, skip the animations
  if ((userData as Ref<boolean>).value) {
    shutdownComplete(layout)
    return
  }

  G.TheShell!.reverseAnimatewindow()
  G.TheTransitionHandler!.reverse('WOLCustomLobbyFade')
}

/** WOL Lobby Menu update method */
export function WOLLobbyMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      G.TheTransitionHandler!.remove('MainMenuDefaultMenuLogoFade')
      G.TheTransitionHandler!.setGroup('WOLCustomLobbyFade')
      file.initialGadgetDelay = 2
      file.justEntered = false
    } else {
      file.initialGadgetDelay--
    }
  }

  // We'll only be successful if we've requested to
  if (file.isShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) return shutdownComplete(layout)

  const { looker } = file
  if (!looker) return // Another screen lies on this one.
  looker.step()
  if (file.buttonPushed) return
  if (looker.closed) {
    if (!G.TheShell!.isAnimFinished() || !G.TheTransitionHandler!.isFinished()) return
    file.buttonPushed = true
    LANRoomFile.reason = looker.closed === 'version' ? 'LAN:ErrorCRCMismatch' : 'LAN:ErrorBusy'
    G.TheShell!.pop()
    sayWhyClosed()
    return
  }
  // Between the two clicks of a double click each room stays where it is.
  if (Clock.timeGetTime() < (file.listboxGames!.winGetUserData() as _ListboxData).doubleClickTime + GadgetListBoxFile.doubleClickTime) return
  const { rooms, distance } = looker
  const { shownDistance } = file
  const isAsFar = distance === shownDistance || (distance !== null && shownDistance !== null && Math.abs(distance - shownDistance) < STEP)
  if (rooms !== file.shown || !isAsFar) refreshGameList(rooms, isAsFar ? shownDistance : distance)
}

function showSortIcons(): void {
  file.windowSortAlpha!.winHide(false)
  file.windowSortAlpha!.winEnable(file.isAscending)
}

// The list

/** The files are those of this player, and the rules are known here, or the game would not start with him. */
const isSame = ({ values }: Listed): boolean => values.get('files') === ownFiles() && readProRules(values.get('pro')!) !== null
const isOpen = ({ hasBegun, taken, places }: Listed): boolean => !hasBegun && taken < places
const canEnter = (room: Listed): boolean => (isOpen(room) || room.canWatch) && isSame(room)

/** For the eyes: nothing that is longer than a name should be, and none of the words that the game does not say. */
function filtered(text: string): string {
  const line = ref(text)
  G.TheLanguageFilter!.filterLine(line)
  return line.value
}
function nameOfMap({ values }: Listed): string {
  const crew = crewOf({ values }), title = crew && titleOfMission(crew)
  if (title) return `Campaign together: ${title}`
  const map = values.get('map')!
  const md = G.TheMapCache!.findMap(G.TheGameState!.portableMapPathToRealMapPath(map))
  return md ? md.m_displayName : filtered(translate_AsciiString(map.slice(map.lastIndexOf('\\') + 1).replace(/\.map$/i, '')))
}
/** "Optimized", "Original" and "Anti-maphack" are the owner's words of 2026-12-31. */
const nameOfRules = ({ values }: Listed): string => [
  // The game of a pack goes by its name first.
  values.get('pack') ? filtered(nameOfWord(values.get('balance')!)) : '', atoi(values.get('rules')!) === RULES_LARGE_BATTLES ? 'Optimized' : 'Original', values.get(ANTI_MAPHACK) === '1' ? 'Anti-maphack' : '', nameOfProRules(values.get('pro')!, RTS.GENERALS), values.get('pack') ? '' : filtered(nameOfWord(values.get('balance')!)),
].filter(Boolean).join(', ')
/** In the colour of its brand, when that can be read on the dark of this list */
function colorOfRules(room: Listed, usual: number): number {
  const color = /#[\da-f]{6}$/.exec(room.values.get('pack') ?? '')?.[0]
  if (color === undefined || !canEnter(room) || contrast(color, '#000000') < 4.5) return usual
  const [r, g, b] = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)) as [number, number, number]
  return GameMakeColor(r, g, b, 255)
}

/** GameSortStruct */
function compareGames(a: Listed, b: Listed): number {
  // sort CRC mismatches to the bottom, and full games
  const place = (room: Listed): number => (!canEnter(room) ? 2 : isOpen(room) ? 0 : 1)
  const byName = a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : a.code < b.code ? -1 : 1
  return place(a) - place(b) || (file.isAscending ? byName : -byName)
}

function insertGame(win: GameWindow, room: Listed, distance: number | null): number {
  const gameColor = canEnter(room) ? COLOR_OPEN : COLOR_CLOSED
  const index = GadgetListBoxAddEntryText(win, filtered(room.name), gameColor, -1, COLUMN_NAME)
  GadgetListBoxSetItemData(win, room.code, index)
  GadgetListBoxAddEntryText(win, nameOfMap(room), gameColor, index, COLUMN_MAP)
  GadgetListBoxAddEntryText(win, nameOfRules(room), colorOfRules(room, gameColor), index, COLUMN_RULES)
  GadgetListBoxAddEntryText(win, `${room.taken}/${room.places}`, gameColor, index, COLUMN_NUMPLAYERS)
  GadgetListBoxAddEntryText(win, isOpen(room) ? '' : crewOf(room) && room.taken < room.places ? 'Join' : room.canWatch ? 'Watch' : room.hasBegun ? 'Playing' : '', gameColor, index, COLUMN_STATE)
  GadgetListBoxAddEntryText(win, distance === null ? '' : `${Math.ceil(distance)} ms`, gameColor, index, COLUMN_PING)
  return index
}

/** The code of the room in a row, or of the chosen one. */
function roomAt(row?: number): Listed | undefined {
  const selected = ref(row ?? -1)
  if (row === undefined) GadgetListBoxGetSelected(file.listboxGames, selected)
  return selected.value < 0 ? undefined : file.shown?.get(GadgetListBoxGetItemData(file.listboxGames, selected.value) as string)
}

/** RefreshGameListBox */
function refreshGameList(rooms: ReadonlyMap<string, Listed>, distance: number | null): void {
  const win = file.listboxGames!
  // save off selection
  const selected = roomAt()?.code
  const prevPos = GadgetListBoxGetTopVisibleEntry(win)
  file.shown = rooms
  file.shownDistance = distance

  // empty listbox
  GadgetListBoxReset(win)

  // populate listbox with the sorted games
  let indexToSelect = -1
  for (const room of [...rooms.values()].filter(({ values }) => values.get(LISTED) === titleOfGame()).sort(compareGames)) {
    const index = insertGame(win, room, distance)
    if (room.code === selected) indexToSelect = index
  }

  // restore selection
  GadgetListBoxSetSelected(win, indexToSelect) // even for -1, so we can disable the 'Join Game' button
  GadgetListBoxSetTopVisibleEntry(win, prevPos)
  showChosen()
}

/** Who is in the chosen room, and whether one can go in. */
function showChosen(): void {
  const room = roomAt()
  file.buttonJoin!.winEnable(room !== undefined && canEnter(room))
  GadgetListBoxReset(file.listboxPlayers)
  for (const name of room?.players ?? []) GadgetListBoxAddEntryText(file.listboxPlayers, filtered(name), COLOR_OPEN, -1)
}

/** The room comes on top of this menu when the relay has answered. */
function enter(code: string): void {
  file.buttonPushed = true
  saveName()
  enterRoom(code, code === '')
}

/** WOL Lobby Menu input callback */
export function WOLLobbyMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && !file.buttonPushed && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonBack, file.buttonBackID)
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

/** WOL Lobby Menu window system callback */
export function WOLLobbyMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GLM_SELECTED:
      if ((mData1 as GameWindow).winGetWindowId() === file.listboxGamesID && !file.buttonPushed) showChosen()
      break

    case GadgetGameMessage.GLM_DOUBLE_CLICKED: {
      if (file.buttonPushed || (mData1 as GameWindow).winGetWindowId() !== file.listboxGamesID) break
      const room = roomAt(mData2 as number)
      if (room && canEnter(room)) enter(room.code)
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      if (file.buttonPushed) break
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.buttonBackID) {
        file.buttonPushed = true
        G.TheShell!.pop()
      } else if (controlID === file.buttonHostID) {
        enter('')
      } else if (controlID === file.buttonJoinID) {
        const room = roomAt()
        if (room) enter(room.code)
      } else if (controlID === file.buttonSortAlphaID) {
        file.isAscending = !file.isAscending
        showSortIcons()
        if (file.shown) refreshGameList(file.shown, file.shownDistance)
      }
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE:
      saveName()
      break

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}
