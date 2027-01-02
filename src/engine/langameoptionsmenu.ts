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

// Translated to TypeScript and changed: LanGameOptionsMenu.cpp, and the enum PostToLanGameType of LANAPICallbacks.h. TheLAN is the room at the relay (room.ts).
//
// Left out: emotes, which nobody has to tell from a line of the chat.
// Changed: the host may stand in any slot and can become somebody else, a player types his name where it stands, and after a game the menu shows the same room again.

import {
  BRUTAL, BRUTAL_CHOICE, Clock, whyNoBrutal, GadgetComboBoxSetItemData, MessageBoxOk,
  type _EntryData, AreSlotListUpdatesEnabled, EnableAcceptControls, EnableSlotListUpdates, G, GadgetCheckBoxIsChecked, GadgetCheckBoxSetChecked, GadgetComboBoxAddEntry, GadgetComboBoxGetEditBox,
  GadgetComboBoxGetItemData, GadgetComboBoxGetLength, GadgetComboBoxGetListBox, GadgetComboBoxGetSelectedPos, GadgetComboBoxGetText, GadgetComboBoxReset, GadgetComboBoxSetSelectedPos,
  GadgetGameMessage, GadgetListBoxReset, GadgetStaticTextSetText, GadgetTextEntryGetText, GadgetTextEntryMark, GadgetTextEntrySetText, GameMakeColor, type GameWindow, GameWindowMessage, type GameWindows, HILONGTOSHORT,
  ICoord2D, KEY_STATE_UP, KeyDefType, type LANGameInfo, LANPreferences, LOLONGTOSHORT, MAX_SLOTS, ROWS, MapSelectorTooltip, Money, Mouse_MouseCursor, NAMEKEY, NameKeyType, PLAYERTEMPLATE_OBSERVER,
  PopulateColorComboBox, PopulatePlayerTemplateComboBox, PopulateStartingCashComboBox, PopulateTeamComboBox, RTS, type Ref, SlotState, UpdateSlotList, WIN_STATUS_NO_INPUT, type WinInstanceData,
  type WindowLayout, WindowMsgHandledType, format, playerTemplateComboBoxTooltip, playerTemplateListBoxTooltip, positionStartSpots,
  positionStartSpots_AsciiString, ref, refTo, sayWhyClosed, translate_AsciiString, trim, updateMapStartSpots,
} from './all.ts'
import { MOST } from '../net/protocol.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const windows = (): GameWindows => new Array<GameWindow | null>(ROWS).fill(null)
const windowIDs = (): NameKeyType[] => new Array<NameKeyType>(ROWS).fill(NameKeyType.NAMEKEY_INVALID)

export const LANGameOptionsMenuFile = {
  /** LanLobbyMenu.cpp has these two. */
  LANbuttonPushed: false,
  LANisShuttingDown: false,
  s_isIniting: false,
  /** With this map the host has pressed the button while it was still on its way to somebody. */
  s_startsWithMap: '',
  /** And without those who are not ready. */
  s_startsWithout: false,
  /** What the player writes over his name in his own line. Null: he is somewhere else with the keys. */
  written: null as string | null,
  /** He has never chosen one, and shall be asked for it. */
  asksName: false,

  // window ids
  comboBoxPlayerID: windowIDs(),
  comboBoxColorID: windowIDs(),
  comboBoxPlayerTemplateID: windowIDs(),
  comboBoxTeamID: windowIDs(),
  buttonMapStartPositionID: windowIDs(),
  textEntryChatID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonBackID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonStartID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonEmoteID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSelectMapID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  checkboxLimitSuperweaponsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  comboBoxStartingCashID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  // Window Pointers
  parentLanGameOptions: null as GameWindow | null,
  buttonBack: null as GameWindow | null,
  buttonStart: null as GameWindow | null,
  buttonSelectMap: null as GameWindow | null,
  textEntryChat: null as GameWindow | null,
  textEntryMapDisplay: null as GameWindow | null,
  checkboxLimitSuperweapons: null as GameWindow | null,
  comboBoxStartingCash: null as GameWindow | null,
  windowMap: null as GameWindow | null,
  comboBoxPlayer: windows(),
  buttonAccept: windows(),
  comboBoxColor: windows(),
  comboBoxPlayerTemplate: windows(),
  comboBoxTeam: windows(),
  buttonMapStartPosition: windows(),
  listboxChatWindowLanGame: null as GameWindow | null,

  mapSelectLayout: null as WindowLayout | null,
  /** Whom the controls are laid out for. */
  localSlot: -1,
  hostSlot: -1,
  myName: '',
  /** The others still play, and nobody can touch anything. */
  isShut: false,
  /** When the menu came up. 0: whoever finds it shut has been told why. */
  cameAt: 0,
  /** Of a room for more than eight (roomForMany): what lies between the rows and the chat, whether the page has the list, and whether the chat has given it a part of its height. */
  forMany: null as { between: GameWindow[]; isOn: boolean; isTall: boolean } | null,
  /** Whether a computer can be chosen a side for in each slot, for whom there is no observer. */
  isAI: new Array<boolean>(ROWS).fill(false),
}
const file = LANGameOptionsMenuFile

/** The number that stands behind the chosen line of a combo box. */
function selectedData(combo: GameWindow | null): number {
  const selIndex = ref(0)
  GadgetComboBoxGetSelectedPos(combo, selIndex)
  return (GadgetComboBoxGetItemData(combo, selIndex.value) ?? -1) as number
}

/** it's one of my type */
const isMine = (game: LANGameInfo, slot: number): boolean => slot === game.getLocalSlotNum() || (game.amIHost() && game.getSlot(slot)!.isAI())

function getNextSelectablePlayer(start: number): number {
  const game = G.TheLAN!.GetMyGame()
  if (!game.amIHost()) return -1
  for (let j = start; j < MAX_SLOTS; ++j) {
    const slot = game.getSlot(j)!
    if (slot.getStartPos() === -1 && ((j === game.getLocalSlotNum() && slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER) || slot.isAI())) return j
  }
  return -1
}

function getFirstSelectablePlayer(game: LANGameInfo): number {
  const slot = game.getConstSlot(game.getLocalSlotNum())
  if (!game.amIHost() || (slot && slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER)) return game.getLocalSlotNum()
  for (let i = 0; i < MAX_SLOTS; ++i) if (game.getConstSlot(i)!.isAI()) return i
  return game.getLocalSlotNum()
}

export function LanPositionStartSpots(): void {
  const game = G.TheLAN!.GetMyGame()
  if (game.getLocalSlotNum() < 0) positionStartSpots_AsciiString(game.getMap(), file.buttonMapStartPosition, file.windowMap)
  else positionStartSpots(game, file.buttonMapStartPosition, file.windowMap)
}

/** WOLGameSetupMenu.cpp */
export function gameAcceptTooltip(window: GameWindow, _instData: WinInstanceData, mouse: number): void {
  const x = LOLONGTOSHORT(mouse)
  const y = HILONGTOSHORT(mouse)
  const position = new ICoord2D()
  const size = new ICoord2D()
  window.winGetScreenPosition(refTo(position, 'x'), refTo(position, 'y'))
  window.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
  if (x > position.x && x < position.x + size.x && y > position.y && y < position.y + size.y) G.TheMouse!.setCursorTooltip(G.TheGameText!.fetch('TOOLTIP:GameAcceptance'), -1, null)
}

/** The original says a player's login and machine here. */
function playerTooltip(window: GameWindow): void {
  const slot = file.comboBoxPlayer.findIndex(combo => combo !== null && GadgetComboBoxGetEditBox(combo) === window)
  const isHuman = slot >= 0 && G.TheLAN?.GetMyGame().getSlot(slot)!.isHuman()
  G.TheMouse!.setCursorTooltip(isHuman ? `${G.TheLAN!.GetMyGame().getSlot(slot)!.getName()}\n${G.TheLAN!.delayOf(slot)} ms` : '')
}

/** The original says that a map goes over at game start. Here it goes at once, and the game that the host has asked for begins when all have it, if nothing else has changed. */
export function startWhenMapIsThere(): void {
  const wanted = file.s_startsWithMap, isWithout = file.s_startsWithout
  if (wanted === '') return
  const game = G.TheLAN!.GetMyGame(), people = Array.from({ length: MAX_SLOTS }, (_, i) => game.getSlot(i)!).filter(slot => slot.isHuman() && (!isWithout || slot.isAccepted()))
  const isOff = !game.amIHost() || game.getMap() !== wanted || !people.every(slot => slot.isAccepted())
  if (!isOff && !people.every(slot => slot.hasMap())) return
  file.s_startsWithMap = ''
  if (!isOff) StartPressed(isWithout)
}

/** `isWithout`: those who are not ready watch this game. */
export function StartPressed(isWithout = false): void {
  file.s_startsWithMap = ''
  file.s_startsWithout = isWithout
  const TheLAN = G.TheLAN!
  TheLAN.m_isWithout = isWithout
  const TheGameText = G.TheGameText!
  const myGame = TheLAN.GetMyGame()
  const { m_netMinPlayers } = G.TheWritableGlobalData!

  let numUsers = 0
  let numHumans = 0
  // Check for too few teams
  let numRandom = 0
  const teams = new Set<number>()
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = myGame.getSlot(i)!
    if (!slot.isOccupied() || slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER) continue
    if (slot.isHuman()) numHumans++
    numUsers++
    if (slot.getTeamNumber() >= 0) teams.add(slot.getTeamNumber())
    else ++numRandom
  }

  // Beside a large match it begins when all are ready, or after a minute: nobody has to start it.
  if (TheLAN.getBeside() && numHumans > 1) return TheLAN.m_lobby.ready()

  if (TheLAN.isStopped()) return

  // Check for too many players
  const md = G.TheMapCache!.findMap(myGame.getMap())
  // Those who lead one army (crew.ts) are as many as they like on the map of one, and one of them can begin alone.
  const isCrew = TheLAN.isCrew()
  if (!md || (md.m_numPlayers < numUsers && !isCrew)) return TheLAN.say(format(TheGameText.fetch('LAN:TooManyPlayers'), md ? md.m_numPlayers : 0))

  // Check for observer + AI players
  if (m_netMinPlayers !== 0 && numHumans === 0) return TheLAN.say(TheGameText.fetch('GUI:NeedHumanPlayers'))

  // Check for too few players
  if (numUsers < m_netMinPlayers && !isCrew) return TheLAN.say(format(TheGameText.fetch('LAN:NeedMorePlayers'), numUsers))

  if (numRandom + teams.size < m_netMinPlayers && !isCrew) return TheLAN.say(TheGameText.fetch('LAN:NeedMoreTeams'))

  if (numRandom + teams.size < 2 && !isCrew) TheLAN.say(TheGameText.fetch('GUI:SandboxMode'))

  if (!TheLAN.isSame()) return TheLAN.sayDifferences()

  // see if everyone's accepted and count the number of players in the game
  let isReady = true
  let allHaveMap = true
  for (let i = 0; i < MAX_SLOTS; i++) {
    const slot = myGame.getSlot(i)!
    if (!slot.isHuman()) continue
    if (isWithout && !slot.isAccepted()) continue
    if (!slot.isAccepted()) isReady = false
    if (!slot.hasMap()) {
      TheLAN.say(format(TheGameText.fetch(md.m_isOfficial ? 'GUI:PlayerNoMap' : 'GUI:PlayerNoMapWillTransfer'), slot.getName(), md.m_displayName))
      allHaveMap = false
    }
  }
  if (!allHaveMap) {
    if (isReady && !md.m_isOfficial) file.s_startsWithMap = myGame.getMap()
    return
  }

  if (isReady) {
    TheLAN.m_isWithout = isWithout || TheLAN.isMany()
    const seconds = G.TheMultiplayerSettings!.getStartCountdownTimerSeconds()
    if (seconds) TheLAN.RequestGameStartTimer(seconds)
    else TheLAN.RequestGameStart()
    LANEnableStartButton(false)
  } else {
    TheLAN.say(TheGameText.fetch('GUI:NotifiedStartIntent'))
    TheLAN.RequestAccept()
  }
}

export function LANEnableStartButton(enabled: boolean): void {
  file.buttonStart?.winEnable(enabled)
  file.buttonSelectMap?.winEnable(enabled)
}

function handleColorSelection(index: number): void {
  const color = selectedData(file.comboBoxColor[index]!)
  const myGame = G.TheLAN!.GetMyGame()
  const slot = myGame.getSlot(index)!
  if (color === slot.getColor() || !isMine(myGame, index)) return
  if (color >= 0 && myGame.isColorTaken(color, index)) return

  slot.setColor(color)
  G.TheLAN!.RequestSole(index, 'color', color)
  lanUpdateSlotList()
}

function handlePlayerTemplateSelection(index: number): void {
  const playerTemplate = selectedData(file.comboBoxPlayerTemplate[index]!)
  const myGame = G.TheLAN!.GetMyGame()
  const slot = myGame.getSlot(index)!
  if (playerTemplate === slot.getPlayerTemplate() || !isMine(myGame, index)) return
  if (playerTemplate === PLAYERTEMPLATE_OBSERVER) return G.TheLAN!.RequestWatch()

  slot.setPlayerTemplate(playerTemplate)
  G.TheLAN!.RequestChoice(index, 'side', playerTemplate)
  lanUpdateSlotList()
}

function handleStartPositionSelection(player: number, startPos: number): void {
  const myGame = G.TheLAN!.GetMyGame()
  const slot = myGame.getSlot(player)
  if (!slot || startPos === slot.getStartPos()) return
  if (startPos >= 0 && myGame.isStartPositionTaken(startPos, player)) return

  slot.setStartPos(startPos)
  G.TheLAN!.RequestSole(player, 'start', startPos)
  lanUpdateSlotList()
}

function handleTeamSelection(index: number): void {
  const team = selectedData(file.comboBoxTeam[index]!)
  const myGame = G.TheLAN!.GetMyGame()
  const slot = myGame.getSlot(index)!
  if (team === slot.getTeamNumber() || !isMine(myGame, index)) return

  slot.setTeamNumber(team)
  G.TheLAN!.RequestChoice(index, 'team', team)
  lanUpdateSlotList()
}

function handleStartingCashSelection(): void {
  const myGame = G.TheLAN!.GetMyGame()
  if (!myGame.amIHost()) return
  const startingCash = new Money()
  startingCash.deposit(selectedData(file.comboBoxStartingCash) >>> 0, false)
  if (startingCash.amountEqual(myGame.getStartingCash())) return
  myGame.setStartingCash(startingCash)
  G.TheLAN!.RequestGameSetting('cash', startingCash.countMoney())
}

function handleLimitSuperweaponsClick(): void {
  const myGame = G.TheLAN!.GetMyGame()
  if (!myGame.amIHost()) return
  // At the moment, 1 and 0 are the only choices supported in the GUI, though the system could
  // support more.
  const restriction = GadgetCheckBoxIsChecked(file.checkboxLimitSuperweapons) ? 1 : 0
  if (restriction === myGame.getSuperweaponRestriction()) return
  myGame.setSuperweaponRestriction(restriction)
  G.TheLAN!.RequestGameSetting('limit', restriction)
}

/** The host has opened or closed a slot, or put a computer or nobody in place of a player. */
function handlePlayerSelection(index: number): void {
  const myGame = G.TheLAN!.GetMyGame()
  const pos = ref(-1)
  GadgetComboBoxGetSelectedPos(file.comboBoxPlayer[index]!, pos)
  const state = (pos.value < 0 ? null : GadgetComboBoxGetItemData(file.comboBoxPlayer[index]!, pos.value)) as SlotState | null
  if (state === null || state === myGame.getSlot(index)!.getState()) return
  if (state === SlotState.SLOT_PLAYER && !myGame.getSlot(index)!.isOccupied()) return G.TheLAN!.RequestSlot(index)
  if (!myGame.amIHost()) return lanUpdateSlotList()
  if (state === SlotState.SLOT_PLAYER) return
  G.TheLAN!.RequestSlotState(index, state)
  const why = whyNoBrutal(myGame.getRules())
  if (state === SlotState.SLOT_HARDEST_AI && why) MessageBoxOk(BRUTAL, why, null)
}

export function lanUpdateSlotList(): void {
  if (!AreSlotListUpdatesEnabled() || file.s_isIniting || !file.parentLanGameOptions) return
  const myGame = G.TheLAN!.GetMyGame(), wasShut = file.isShut
  file.isShut = !G.TheLAN!.isOpen()
  if (file.localSlot !== myGame.getLocalSlotNum() || file.hostSlot !== myGame.getHostSlotNum() || file.myName !== G.TheLAN!.GetMyName() || (wasShut && !file.isShut)) layOutControls()
  for (let i = 0; i < ROWS; ++i) {
    const isAI = myGame.getSlot(i)!.isAI()
    if (isAI !== file.isAI[i]) PopulatePlayerTemplateComboBox(i, file.comboBoxPlayerTemplate, myGame, !isAI)
    file.isAI[i] = isAI
  }
  UpdateSlotList(myGame, file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, file.buttonAccept, file.buttonStart, file.buttonMapStartPosition)
  updateMapStartSpots(myGame, file.buttonMapStartPosition)
  if (file.isShut) disableControls()
  else for (let i = 0; i < ROWS; ++i) if (i === file.localSlot || (!myGame.amIHost() && myGame.getSlot(i)!.getState() === SlotState.SLOT_OPEN)) file.comboBoxPlayer[i]!.winEnable(true)
}

/** What lies where the page has its list in a room for more than eight (src/browser/page/manyroom.ts). */
const ROWS_OF_EIGHT = ['StaticTextTitle', 'StaticTextPlayers', 'StaticTextColor', 'StaticTextFaction', 'StaticTextTeam', 'StaticTextMapPreview', 'MapWindow', 'TextEntryMapDisplay', 'ButtonSelectMap']
/** With more rows than this the list needs height more than the chat does, which gives it a part of its own. */
const TALL = 40, GIVEN = 0.25
interface Corners { left: number; top: number; right: number; bottom: number }
/** In points of the picture */
function cornersOf(window: GameWindow): Corners {
  const corner = new ICoord2D(), size = new ICoord2D()
  window.winGetScreenPosition(refTo(corner, 'x'), refTo(corner, 'y'))
  window.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
  return { left: corner.x, top: corner.y, right: corner.x + size.x, bottom: corner.y + size.y }
}
/** The money and the limit of superweapons, with their words, which have no names: they hang somewhere below the menu. */
function windowsBetween(window: GameWindow, top: number, bottom: number): GameWindow[] {
  const all: GameWindow[] = []
  for (let child = window.winGetChild(); child; child = child.winGetNext()) {
    const at = cornersOf(child)
    if (at.top >= top && at.top < bottom) all.push(child)
    else if (at.top < top) all.push(...windowsBetween(child, top, bottom))
  }
  return all
}
/** Shows or hides what the page has in its list, and says where the list may be. `rows`: so many has it, or none. Null: the menu is not there, or something lies over it. */
export function roomForMany(rows: number): Corners | null {
  const isMany = rows > 0, parent = file.parentLanGameOptions, chat = file.listboxChatWindowLanGame
  if (!parent || !chat || file.mapSelectLayout) return null
  const ofEach = [file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, file.buttonAccept].flat()
  const eight = [...ROWS_OF_EIGHT.map(name => G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY(`LanGameOptionsMenu.wnd:${name}`))), ...ofEach].filter(window => window !== null), all = eight.map(cornersOf)
  const box = { left: Math.min(...all.map(({ left }) => left)), top: Math.min(...all.map(({ top }) => top)), right: Math.max(...all.map(({ right }) => right)), bottom: Math.max(...all.map(({ bottom }) => bottom)) }
  // The window of the browser may have another size at any time, and everything here with it. So what the chat had at first follows from what it has now.
  const place = new ICoord2D(), now = cornersOf(chat), part = now.bottom - now.top
  chat.winGetPosition(refTo(place, 'x'), refTo(place, 'y'))
  const forMany = file.forMany ??= { between: windowsBetween(parent, box.bottom, now.top), isOn: false, isTall: false }, above = forMany.isTall ? Math.round(part * GIVEN / (1 - GIVEN)) : 0, height = part + above
  const hidden = [...eight, ...forMany.between], isTall = rows > TALL, lowered = isTall ? Math.round(height * GIVEN) : 0
  // Whoever comes back from the choice of a map shows them again, and so does a menu that fades in.
  if (isMany) for (const window of hidden) if (!window.winIsHidden()) window.winHide(true)
  if (!isMany && forMany.isOn) {
    for (const window of hidden) window.winHide(false)
    lanUpdateSlotList() // Which of the marks of who is ready are seen it knows.
  }
  forMany.isOn = isMany
  if (isTall !== forMany.isTall) {
    chat.winSetPosition(place.x, place.y - above + lowered)
    chat.winSetSize(now.right - now.left, height - lowered)
    forMany.isTall = isTall
  }
  box.bottom = now.top - above + lowered - Math.ceil(height / 16)
  return G.TheShell!.top()?.m_update === LanGameOptionsMenuUpdate && !file.LANisShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished() ? box : null
}
/** As if the button for it had been pressed. */
export function chooseMapForMany(): void {
  const { parentLanGameOptions, buttonSelectMap, buttonSelectMapID } = file
  if (parentLanGameOptions) G.TheWindowManager!.winSendSystemMsg(parentLanGameOptions, GadgetGameMessage.GBM_SELECTED, buttonSelectMap, buttonSelectMapID)
}

/** While the others play. */
function disableControls(): void {
  for (const list of [file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, file.buttonMapStartPosition]) for (const win of list) win!.winEnable(false)
  for (const win of [file.buttonStart, file.buttonSelectMap, file.checkboxLimitSuperweapons, file.comboBoxStartingCash]) win?.winEnable(false)
}

/** Initialize the Gadgets Options Menu */
function InitLanGameGadgets(): void {
  const TheWindowManager = G.TheWindowManager!
  const myGame = G.TheLAN!.GetMyGame()
  const key = (name: string): NameKeyType => NAMEKEY(`LanGameOptionsMenu.wnd:${name}`)

  // Initialize the gadget IDs
  file.buttonBackID = key('ButtonBack')
  file.buttonStartID = key('ButtonStart')
  file.textEntryChatID = key('TextEntryChat')
  file.buttonEmoteID = key('ButtonEmote')
  file.buttonSelectMapID = key('ButtonSelectMap')
  file.checkboxLimitSuperweaponsID = key('CheckboxLimitSuperweapons')
  file.comboBoxStartingCashID = key('ComboBoxStartingCash')

  // Initialize the pointers to our gadgets
  const parent = (file.parentLanGameOptions = TheWindowManager.winGetWindowFromId(null, key('LanGameOptionsMenuParent')))
  const find = (id: NameKeyType): GameWindow | null => TheWindowManager.winGetWindowFromId(parent, id)
  file.buttonSelectMap = find(file.buttonSelectMapID)
  file.buttonStart = find(file.buttonStartID)
  file.buttonBack = find(file.buttonBackID)
  file.listboxChatWindowLanGame = find(key('ListboxChatWindowLanGame'))
  file.textEntryChat = find(file.textEntryChatID)
  file.textEntryMapDisplay = find(key('TextEntryMapDisplay'))
  file.checkboxLimitSuperweapons = find(file.checkboxLimitSuperweaponsID)
  file.comboBoxStartingCash = find(file.comboBoxStartingCashID)
  file.comboBoxStartingCash?.winEnable(true) // It was switched off while the last match ran, and its lines would keep that dark colour.
  if (!RTS.GENERALS) PopulateStartingCashComboBox(file.comboBoxStartingCash, myGame)
  file.windowMap = find(key('MapWindow'))
  file.windowMap!.winSetTooltipFunc(MapSelectorTooltip)

  for (let i = 0; i < ROWS; i++) {
    file.comboBoxPlayerID[i] = key(`ComboBoxPlayer${i}`)
    file.comboBoxPlayer[i] = find(file.comboBoxPlayerID[i]!)
    GadgetComboBoxGetEditBox(file.comboBoxPlayer[i]!)!.winSetTooltipFunc(playerTooltip)

    file.comboBoxColorID[i] = key(`ComboBoxColor${i}`)
    file.comboBoxColor[i] = find(file.comboBoxColorID[i]!)
    PopulateColorComboBox(i, file.comboBoxColor, myGame)
    GadgetComboBoxSetSelectedPos(file.comboBoxColor[i]!, 0)

    file.comboBoxPlayerTemplateID[i] = key(`ComboBoxPlayerTemplate${i}`)
    file.comboBoxPlayerTemplate[i] = find(file.comboBoxPlayerTemplateID[i]!)
    PopulatePlayerTemplateComboBox(i, file.comboBoxPlayerTemplate, myGame, true)
    file.isAI[i] = false

    // add tooltips to the player template combobox and listbox. Generals has no texts for them.
    if (!RTS.GENERALS) {
      file.comboBoxPlayerTemplate[i]!.winSetTooltipFunc(playerTemplateComboBoxTooltip)
      GadgetComboBoxGetListBox(file.comboBoxPlayerTemplate[i]!)!.winSetTooltipFunc(playerTemplateListBoxTooltip)
    }

    file.comboBoxTeamID[i] = key(`ComboBoxTeam${i}`)
    file.comboBoxTeam[i] = find(file.comboBoxTeamID[i]!)
    PopulateTeamComboBox(i, file.comboBoxTeam, myGame)

    file.buttonAccept[i] = find(key(`ButtonAccept${i}`))
    file.buttonAccept[i]!.winSetTooltipFunc(gameAcceptTooltip)
    file.buttonAccept[i]!.winHide(true)

    file.buttonMapStartPositionID[i] = key(`ButtonMapStartPosition${i}`)
    file.buttonMapStartPosition[i] = find(file.buttonMapStartPositionID[i]!)
  }
}

/** What the C++ does once when the menu opens: who may touch what, in which slot this player stands, and who is the host. */
function layOutControls(): void {
  const TheGameText = G.TheGameText!
  const myGame = G.TheLAN!.GetMyGame()
  const amIHost = myGame.amIHost()
  const localSlot = (file.localSlot = myGame.getLocalSlotNum())
  file.hostSlot = myGame.getHostSlotNum()
  file.myName = G.TheLAN!.GetMyName()
  const white = GameMakeColor(255, 255, 255, 255)

  EnableSlotListUpdates(false)
  for (let i = 0; i < ROWS; i++) {
    const combo = file.comboBoxPlayer[i]!, editBox = GadgetComboBoxGetEditBox(combo)!, entry = editBox.winGetUserData() as _EntryData
    const isWriting = i === localSlot && G.TheWindowManager!.winGetFocus() === editBox, written = GadgetTextEntryGetText(editBox), { isMarked } = entry
    GadgetComboBoxReset(combo)
    if (i === localSlot) {
      entry.maxTextLen = MOST.player + 1 // What is longer the relay would cut off.
      GadgetComboBoxAddEntry(combo, file.myName, white)
      if (isWriting) {
        GadgetTextEntrySetText(editBox, written)
        entry.isMarked = isMarked
      }
      editBox.winClearStatus(WIN_STATUS_NO_INPUT)
    } else {
      const lines: [string, SlotState][] = [
        [TheGameText.fetch('GUI:Open'), SlotState.SLOT_OPEN], [TheGameText.fetch('GUI:Closed'), SlotState.SLOT_CLOSED], [TheGameText.fetch('GUI:EasyAI'), SlotState.SLOT_EASY_AI],
        [TheGameText.fetch('GUI:MediumAI'), SlotState.SLOT_MED_AI], [TheGameText.fetch('GUI:HardAI'), SlotState.SLOT_BRUTAL_AI], [BRUTAL_CHOICE, SlotState.SLOT_HARDEST_AI],
      ]
      // Who is not the host, or watches, can go into an open slot. His name is at the top: the list shows five lines, and below Brutal nobody found it.
      if (!amIHost || localSlot < 0) lines.unshift([file.myName, SlotState.SLOT_PLAYER])
      lines.forEach(([label, state], line) => {
        GadgetComboBoxAddEntry(combo, label, white)
        GadgetComboBoxSetItemData(combo, line, state)
      })
      GadgetComboBoxSetSelectedPos(combo, lines.findIndex(([, state]) => state === SlotState.SLOT_OPEN))
      editBox.winSetStatus(WIN_STATUS_NO_INPUT)
    }
    combo.winEnable(amIHost || i === localSlot)
    for (const other of [file.comboBoxColor[i]!, file.comboBoxPlayerTemplate[i]!, file.comboBoxTeam[i]!]) other.winEnable(false)
  }
  file.buttonStart!.winSetText(TheGameText.fetch(amIHost ? 'GUI:Start' : 'GUI:Accept'))
  file.buttonStart!.winEnable(amIHost || localSlot >= 0)
  file.buttonStart!.winHide(!amIHost && localSlot < 0)
  file.buttonSelectMap!.winEnable(amIHost)
  // Can look but only host can touch
  file.checkboxLimitSuperweapons?.winEnable(amIHost)
  file.comboBoxStartingCash?.winEnable(amIHost)
  EnableSlotListUpdates(true)
}

function DeinitLanGameGadgets(): void {
  file.parentLanGameOptions = null
  file.buttonSelectMap = null
  file.buttonStart = null
  file.buttonBack = null
  file.listboxChatWindowLanGame = null
  file.textEntryChat = null
  file.textEntryMapDisplay = null
  file.checkboxLimitSuperweapons = null
  file.comboBoxStartingCash = null
  file.windowMap = null
  for (const list of [file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, file.buttonAccept, file.buttonMapStartPosition]) list.fill(null)
}

/** The host's settings of last time. */
function setPreferredGame(): void {
  const pref = new LANPreferences()
  G.TheLAN!.RequestGameSetting('cash', pref.getStartingCash().countMoney())
  G.TheLAN!.RequestGameSetting('limit', pref.getSuperweaponRestricted() ? 1 : 0)
  G.TheLAN!.RequestGameSetting('rules', pref.getRules())
  G.TheLAN!.RequestGameSetting('pro', pref.getProRules())
  G.TheLAN!.RequestGameSetting('reach', pref.getReach())
  G.TheLAN!.RequestWaiting(pref.getWaiting())
  G.TheLAN!.RequestWatchDelay(pref.getWatchDelay())
  G.TheLAN!.RequestMap(pref.getPreferredMap(), pref.getPreferredSeats())
  if (G.TheLAN!.m_isMadeOnline) G.TheLAN!.RequestListing(true)
}

/** Initialize the Lan Game Options Menu */
export function LanGameOptionsMenuInit(layout: WindowLayout, userData: unknown): void {
  const { TheLAN } = G
  // The room closed while the game ran.
  if (!TheLAN || TheLAN.m_lobby.closed) {
    TheLAN?.destroy()
    G.TheShell!.popImmediate()
    sayWhyClosed()
    return
  }
  const game = TheLAN.GetMyGame()
  if (game.isGameInProgress()) TheLAN.OnGameEnd()

  file.s_isIniting = true
  file.s_startsWithMap = ''
  file.forMany = null
  file.isShut = false
  file.cameAt = Clock.timeGetTime()
  file.LANbuttonPushed = false
  file.LANisShuttingDown = false

  // initialize the gadgets
  EnableSlotListUpdates(false)
  G.TheMultiplayerSettings!.dropColorsForMany()
  InitLanGameGadgets()
  layOutControls()

  // Make sure the text fields are clear
  GadgetListBoxReset(file.listboxChatWindowLanGame)
  GadgetTextEntrySetText(file.textEntryChat, '')

  G.TheMapCache!.updateCache()

  // Show the Menu
  layout.hide(false)

  // Set Keyboard to Main Parent
  G.TheWindowManager!.winSetFocus(file.parentLanGameOptions)

  file.s_isIniting = false
  if (TheLAN.AmIHost() && !TheLAN.hasSettings() && !TheLAN.getBeside()) setPreferredGame()
  TheLAN.OnGameOptions()
  LanPositionStartSpots()
  file.written = null
  file.asksName = !TheLAN.m_hasAskedName && new LANPreferences().get('UserName') === undefined

  G.TheTransitionHandler!.setGroup('LanGameOptionsFade')
}

/** Update options on screen */
export function updateGameOptions(): void {
  if (!AreSlotListUpdatesEnabled() || !file.parentLanGameOptions) return
  const theGame = G.TheLAN!.GetMyGame()
  const localSlot = theGame.getConstSlot(theGame.getLocalSlotNum())
  const mapData = G.TheMapCache!.findMap(theGame.getMap())
  const mapDisplayName = mapData && (!localSlot || localSlot.hasMap()) ? mapData.m_displayName : translate_AsciiString(theGame.getMap().slice(theGame.getMap().lastIndexOf('\\') + 1))

  LanPositionStartSpots()
  updateMapStartSpots(theGame, file.buttonMapStartPosition)
  GadgetStaticTextSetText(file.textEntryMapDisplay, mapDisplayName)

  if (RTS.GENERALS) return
  GadgetCheckBoxSetChecked(file.checkboxLimitSuperweapons, theGame.getSuperweaponRestriction() !== 0)
  const itemCount = GadgetComboBoxGetLength(file.comboBoxStartingCash)
  for (let index = 0; index < itemCount; index++) {
    if (GadgetComboBoxGetItemData(file.comboBoxStartingCash, index) === theGame.getStartingCash().countMoney()) {
      GadgetComboBoxSetSelectedPos(file.comboBoxStartingCash, index, true)
      break
    }
  }
}

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  DeinitLanGameGadgets()
  file.LANisShuttingDown = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** Lan Game Options menu shutdown method */
export function LanGameOptionsMenuShutdown(layout: WindowLayout, userData: unknown): void {
  G.TheMouse!.setCursor(Mouse_MouseCursor.ARROW)
  G.TheMouse!.setMouseText('', null, null)
  EnableSlotListUpdates(false)
  file.LANisShuttingDown = true

  // if we are shutting down for an immediate pop, skip the animations
  if ((userData as Ref<boolean>).value) {
    shutdownComplete(layout)
    return
  }

  G.TheShell!.reverseAnimatewindow()
  G.TheTransitionHandler!.reverse('LanGameOptionsFade')
  G.TheLAN?.ResetGameStartTimer()
}

/** The player's own line of the list, or null when he watches. */
const ownLine = (): GameWindow | null => file.comboBoxPlayer[file.localSlot] ?? null

/** Whoever has never chosen a name finds his own line open, and the first letter that he types is his name. Once in a room, and not when he is somewhere else with the keys already. While the menu comes up its windows are hidden for a moment, and a hidden one loses the keys. */
function askForName(): void {
  const line = ownLine(), entry = line && GadgetComboBoxGetEditBox(line), focus = G.TheWindowManager!.winGetFocus()
  if (!file.asksName || !entry || !G.TheTransitionHandler!.isFinished() || G.TheLAN!.isCrew() || G.TheLAN!.isMany()) return // There the page's own list lies over it and asks (crewroom.ts, manyroom.ts).
  file.asksName = false
  G.TheLAN!.m_hasAskedName = true
  if (focus === null || focus === file.parentLanGameOptions) GadgetTextEntryMark(entry)
}
/** Enter takes the name, and so does a click elsewhere. */
function takeName(written: string): void {
  file.written = null
  const name = trim(written)
  if (name !== '' && name !== G.TheLAN!.GetMyName()) G.TheLAN!.RequestNameChange(name)
}
function followName(): void {
  const line = ownLine(), entry = line && GadgetComboBoxGetEditBox(line), focus = G.TheWindowManager!.winGetFocus()
  if (entry && (focus === entry || focus === line)) file.written = GadgetTextEntryGetText(entry)
  else if (file.written !== null) takeName(file.written)
}

/** Not at once: whoever is the last to leave a match sees the room shut for a moment too. */
function sayWhyShut(): void {
  if (!file.cameAt || Clock.timeGetTime() - file.cameAt < 2000) return
  file.cameAt = 0
  if (file.isShut) G.TheLAN!.say('The others still play. The room opens again when they have finished.')
}

/** Lan Game Options menu update method */
export function LanGameOptionsMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (!file.LANisShuttingDown && !file.LANbuttonPushed && G.TheLAN && file.parentLanGameOptions) {
    askForName()
    followName()
    sayWhyShut()
  }
  if (file.LANisShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) shutdownComplete(layout)
}

/** Lan Game Options menu input callback */
export function LanGameOptionsMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && !file.LANbuttonPushed && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // Whoever writes his name keeps the old one, and the room.
    if (file.written !== null) {
      if (!((mData2 as number) & KEY_STATE_UP)) return MSG_HANDLED
      file.written = null
      GadgetTextEntrySetText(GadgetComboBoxGetEditBox(ownLine()!), G.TheLAN!.GetMyName())
      G.TheWindowManager!.winSetFocus(null)
      return MSG_HANDLED
    }
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonBack, file.buttonBackID)
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

export function destroyLanMapSelectLayout(): void {
  if (!file.mapSelectLayout) return
  file.mapSelectLayout.destroyWindows()
  file.mapSelectLayout.destroy()
  file.mapSelectLayout = null
}

/** Send what stands in the line of the chat to the others. */
function sendChat(): void {
  // read the user's input
  const txtInput = trim(GadgetTextEntryGetText(file.textEntryChat))
  // Clear the text entry line
  GadgetTextEntrySetText(file.textEntryChat, '')
  if (txtInput !== '') G.TheLAN!.RequestChat(txtInput)
}

function playerAtPosition(game: LANGameInfo, position: number): number {
  for (let j = 0; j < MAX_SLOTS; ++j) if (game.getSlot(j)!.getStartPos() === position) return j
  return -1
}

function selectStartPosition(position: number): void {
  const game = G.TheLAN!.GetMyGame()
  const playerIdxInPos = playerAtPosition(game, position)
  if (playerIdxInPos >= 0) {
    if (!isMine(game, playerIdxInPos)) return
    // it's one of my type.  Try to change it.
    const nextPlayer = getNextSelectablePlayer(playerIdxInPos + 1)
    handleStartPositionSelection(playerIdxInPos, -1)
    if (nextPlayer >= 0) handleStartPositionSelection(nextPlayer, position)
  } else {
    // nobody in the slot - put us in
    let nextPlayer = getNextSelectablePlayer(0)
    if (nextPlayer < 0) nextPlayer = getFirstSelectablePlayer(game)
    handleStartPositionSelection(nextPlayer, position)
  }
}

/** Lan Game Options menu window system callback */
export function LanGameOptionsMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (!G.TheLAN) return MSG_IGNORED
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GCM_SELECTED: {
      // What this menu fills in itself comes here too.
      if (file.LANbuttonPushed || file.s_isIniting || !AreSlotListUpdatesEnabled()) break
      const controlID = (mData1 as GameWindow).winGetWindowId() as NameKeyType
      if (controlID === file.comboBoxStartingCashID) {
        handleStartingCashSelection()
        break
      }
      const player = file.comboBoxPlayerID.indexOf(controlID)
      if (player >= 0 && player === file.localSlot) {
        takeName(GadgetComboBoxGetText(file.comboBoxPlayer[player]!))
        G.TheWindowManager!.winSetFocus(null) // The menu itself takes no keys.
      } else if (player >= 0) handlePlayerSelection(player)
      else if (file.comboBoxColorID.includes(controlID)) handleColorSelection(file.comboBoxColorID.indexOf(controlID))
      else if (file.comboBoxPlayerTemplateID.includes(controlID)) handlePlayerTemplateSelection(file.comboBoxPlayerTemplateID.indexOf(controlID))
      else if (file.comboBoxTeamID.includes(controlID)) handleTeamSelection(file.comboBoxTeamID.indexOf(controlID))
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      if (file.LANbuttonPushed) break
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.buttonBackID) {
        destroyLanMapSelectLayout()
        if (G.TheLAN.getBeside()) return G.TheLAN.RequestReturn(), MSG_HANDLED
        G.TheLAN.RequestGameLeave()
      } else if (controlID === file.buttonEmoteID) {
        sendChat()
      } else if (controlID === file.buttonSelectMapID) {
        const layout = (file.mapSelectLayout = G.TheWindowManager!.winCreateLayout('Menus/LanMapSelectMenu.wnd')!)
        layout.runInit()
        layout.hide(false)
        layout.bringForward()
      } else if (controlID === file.buttonStartID) {
        if (G.TheLAN.AmIHost()) {
          StartPressed()
        } else {
          // I'm the Client... send an accept message to the host.
          G.TheLAN.RequestAccept()

          // Disable the accept button
          EnableAcceptControls(true, G.TheLAN.GetMyGame(), file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, file.buttonAccept, file.buttonStart, file.buttonMapStartPosition)
        }
      } else if (controlID === file.checkboxLimitSuperweaponsID) {
        handleLimitSuperweaponsClick()
      } else {
        const position = file.buttonMapStartPositionID.indexOf(controlID as NameKeyType)
        if (position >= 0) selectStartPosition(position)
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED_RIGHT: {
      if (file.LANbuttonPushed) break
      const game = G.TheLAN.GetMyGame()
      const position = file.buttonMapStartPositionID.indexOf((mData1 as GameWindow).winGetWindowId() as NameKeyType)
      const playerIdxInPos = position >= 0 ? playerAtPosition(game, position) : -1
      // it's one of my type.  Remove it.
      if (playerIdxInPos >= 0 && isMine(game, playerIdxInPos)) handleStartPositionSelection(playerIdxInPos, -1)
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE:
      if (!file.LANbuttonPushed && (mData1 as GameWindow).winGetWindowId() === file.textEntryChatID) sendChat()
      break

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}
