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

// Stands where the original has LANAPI: what the menus ask of the others goes to the room at the relay (src/net/lobby.ts), and what the room says goes to the menus.
// Written anew after LANAPICallbacks.cpp, whose functions begin with On.
//
// In the original the host keeps the settings and the others ask him for each change. Here the relay keeps them, and each player's machine makes the same game out of them.

import {
  AsciiStringToQuotedPrintable, Clock, DisconnectMenu, G, GadgetListBoxAddEntryText, GadgetListBoxSetItemData, GameMakeColor, GameMessage_Type, GameSlot, LANEnableStartButton, LANGameInfo,
  LANGameOptionsMenuFile, LANPreferences, MAX_SLOTS, type MapMetaData, MessageBoxOk, Money, PLAYERTEMPLATE_MIN, PLAYERTEMPLATE_OBSERVER, RTS, RULES_COUNT, RULES_ORIGINAL, ScoreScreenFile, SlotState,
  UnicodeStringToQuotedPrintable, atoi, format, lanUpdateSlotList, leaveMultiPlayerMenu, ref, startNetworkGame, startsWithNoCase, strtoul, updateGameOptions,
} from './all.ts'
import type { LineEvent } from '../net/line.ts'
import type { Lobby } from '../net/lobby.ts'
import { GAME, type Room, SLOTS, type Seat, TO_ALL } from '../net/protocol.ts'

/** Milliseconds. Mostly whoever is missing, or the line, is there again at once. */
const PATIENCE = 1500
/** The same while the map loads, which takes longer here than there. */
const LOADING = 20_000

const chatSystemColor = GameMakeColor(255, 255, 255, 255)

const levels: Record<string, SlotState> = { easy: SlotState.SLOT_EASY_AI, medium: SlotState.SLOT_MED_AI, hard: SlotState.SLOT_BRUTAL_AI }

function stateOf({ kind, values }: Seat): SlotState {
  if (kind === 'player') return SlotState.SLOT_PLAYER
  if (kind === 'computer') return levels[values.get('level') ?? ''] ?? SlotState.SLOT_EASY_AI
  return kind === 'open' ? SlotState.SLOT_OPEN : SlotState.SLOT_CLOSED
}

/** A number that another player's page has sent, or -1 if it is none of those that may stand there. */
function numberOf(text: string | undefined, least: number, end: number): number {
  const value = atoi(text || '-1')
  return value >= least && value < end ? value : -1
}

export const LANRoomFile = {
  /** Makes a room, or goes into the one with that code. Null where there is no relay. */
  enter: null as ((code: string, name: string) => Lobby) | null,
  /** What of the program has to be the same for all. */
  program: '',
  /** Why this player is out of the room, as the label of a text of the game. */
  reason: '',
  /** All that lies in the folder of a map of the player's own, as one file, and back. */
  packMap: null as ((map: string) => Promise<Uint8Array>) | null,
  unpackMap: null as ((map: string, bytes: Uint8Array) => Promise<void>) | null,
}

/** Once. */
export function sayWhyClosed(): void {
  const { reason } = LANRoomFile
  LANRoomFile.reason = ''
  if (reason !== '') MessageBoxOk(G.TheGameText!.fetch('LAN:JoinFailed'), G.TheGameText!.fetch(reason), null)
}

/** Goes into a room, and shows it when the relay has answered. */
export function enterRoom(code: string): void {
  if (!LANRoomFile.enter) return
  G.TheLAN?.destroy()
  G.TheLAN = new LANRoom(LANRoomFile.enter(code, new LANPreferences().getUserName()))
}

/** What the room says of all players and of the game that they agree on. */
export class LANRoom {
  readonly m_lobby: Lobby
  readonly m_currentGame = new LANGameInfo()
  private m_room: Room | null = null
  private m_isShown = false
  /** The map is there now. */
  private m_isStale = false
  /** What the menu shows. */
  private m_shown = ''
  /** The map that this machine gives, and the one that it has asked for. */
  private m_offeredMap = ''
  private m_wantedMap = ''
  private m_isMapHere = false
  /** The number of the game in this room that this machine has begun. */
  private m_begun = 0
  /** Since when nothing comes from the relay, or 0, and whether the player knows it. */
  private m_lostSince = 0
  private m_isOver = false
  private m_hasSaidLost = false
  /** Since when the clock stands still for a slot, or 0. */
  private readonly m_missingSince = new Array<number>(SLOTS).fill(0)
  private m_gameStartTime = 0
  private m_gameStartSeconds = 0

  constructor(lobby: Lobby) {
    this.m_lobby = lobby
    this.m_currentGame.enterGame()
  }

  destroy(): void {
    if (!this.m_lobby.closed) this.m_lobby.quit()
    G.TheDisconnectMenu?.hideScreen()
    this.m_currentGame.destroy()
    if (G.TheLAN === this) G.TheLAN = null
  }

  GetMyGame(): LANGameInfo { return this.m_currentGame }
  AmIHost(): boolean { return this.m_currentGame.amIHost() }
  GetMyName(): string { return this.m_room ? this.mySeat()?.name ?? '' : '' }

  /** Each round of the engine, as LANAPI in the original. */
  update(): void {
    this.m_lobby.step()
    const { closed, room } = this.m_lobby
    if (closed) return this.OnClosed()
    if (!room) return

    const old = this.m_room
    this.m_room = room
    if (!this.m_isShown) {
      this.m_isShown = true
      this.fillGame(room)
      this.OnGameJoin()
    }
    if (!G.TheNetwork) for (const event of this.m_lobby.events()) this.OnEvent(event)
    if (this.m_currentGame.isGameInProgress()) this.OnGameState(old)
    else if (old !== room || this.m_isStale) this.OnGameOptions(old)
    this.m_isStale = false
    this.lookAtLine()
    this.moveMap()
    const { setup } = this.m_lobby
    if (room.phase !== 'room' && setup?.game === room.game && room.game !== this.m_begun && LANGameOptionsMenuFile.parentLanGameOptions && this.hasMap()) {
      this.m_begun = room.game
      this.OnGameStart(setup)
    }

    if (this.m_gameStartTime === 0 || this.m_gameStartTime > Clock.timeGetTime()) return
    if (this.m_gameStartSeconds > 0) this.RequestGameStartTimer(this.m_gameStartSeconds)
    else {
      this.ResetGameStartTimer()
      this.RequestGameStart()
    }
  }

  private lookAtLine(): void {
    const now = Clock.timeGetTime()
    this.m_lostSince = this.m_lobby.isLost ? this.m_lostSince || now : 0
    const isLost = this.m_lostSince !== 0 && now - this.m_lostSince > PATIENCE
    if (isLost !== this.m_hasSaidLost) this.say(isLost ? 'Reconnecting' : 'Connected')
    this.m_hasSaidLost = isLost
  }

  private hasMap(): boolean { return G.TheMapCache!.findMap(this.m_currentGame.getMap())?.m_CRC === this.m_currentGame.getMapCRC() }

  /** A map of the host's own goes to those who lack it. Its checksum is the name of the file. */
  private moveMap(): void {
    const { m_currentGame: game, m_lobby: lobby } = this
    const { packMap, unpackMap } = LANRoomFile
    const map = game.getMap()
    const name = this.m_room!.values.get('mapCRC')
    if (!name || !packMap || !unpackMap || !startsWithNoCase(map, G.TheMapCache!.getUserMapDir())) return
    if (this.hasMap()) {
      if (!this.AmIHost() || name === this.m_offeredMap) return
      this.m_offeredMap = name
      packMap(map).then(bytes => lobby.offer(name, bytes)).catch(console.warn)
    } else if (name !== this.m_wantedMap) {
      this.m_wantedMap = name
      this.m_isMapHere = false
      lobby.fetch(name)
    } else if (!this.m_isMapHere && lobby.file?.name === name && lobby.file.bytes) {
      this.m_isMapHere = true
      unpackMap(map, lobby.file.bytes).then(() => {
        G.TheMapCache!.updateCache()
        this.m_isStale = true
      }).catch(console.warn)
    }
  }

  // What the menus ask for.

  /** The side or the team in a slot. The relay takes the ready marks back. */
  RequestChoice(slot: number, name: 'side' | 'team', value: number): void { this.m_lobby.tell({ kind: 'set', place: slot, name, value: String(value), as: 'choice' }) }
  /** A colour or a place on the map: only one may have it. */
  RequestSole(slot: number, name: 'color' | 'start', value: number): void { this.m_lobby.tell({ kind: 'set', place: slot, name, value: value < 0 ? '' : String(value), as: value < 0 ? 'choice' : 'sole' }) }

  private tellFact(place: number, name: string, value: string): void {
    const values = place === GAME ? this.m_room!.values : this.m_room!.seats.find(seat => seat.place === place)?.values
    if (values?.get(name) !== value) this.m_lobby.tell({ kind: 'set', place, name, value, as: 'fact' })
  }

  RequestSlotState(slot: number, state: SlotState): void {
    if (this.m_room!.seats[slot]!.kind === 'player') this.m_lobby.tell({ kind: 'remove', place: slot })
    const level = Object.keys(levels).find(name => levels[name] === state)
    this.m_lobby.tell({ kind: 'slot', slot, becomes: level ? 'computer' : state === SlotState.SLOT_OPEN ? 'open' : 'closed' })
    if (level) this.m_lobby.tell({ kind: 'set', place: slot, name: 'level', value: level, as: 'choice' })
  }

  /** What stands in the game itself, by the host. */
  RequestGameSetting(name: 'cash' | 'limit' | 'map' | 'mapCRC' | 'mapSize' | 'rules', value: string | number): void {
    if (this.m_room!.values.get(name) !== String(value)) this.m_lobby.tell({ kind: 'set', place: GAME, name, value: String(value), as: 'choice' })
  }

  /** Whether a host has chosen a map here before. */
  hasSettings(): boolean { return this.m_room!.values.has('map') }

  /** So many seconds are those who watch behind the game, by the host. */
  RequestWatchDelay(seconds: number): void { this.m_lobby.tell({ kind: 'rules', rules: { ...this.m_room!.rules, watch: seconds } }) }

  /** The host asks the others, or this player is ready. */
  RequestAccept(): void {
    if (this.AmIHost()) this.tellFact(GAME, 'asked', String(atoi(this.m_room!.values.get('asked') ?? '0') + 1))
    else this.m_lobby.tell({ kind: 'ready', is: true })
  }

  RequestNameChange(name: string): void {
    this.m_lobby.tell({ kind: 'rename', name })
    const pref = new LANPreferences()
    pref.set('UserName', UnicodeStringToQuotedPrintable(name))
    pref.write()
  }
  /** To an open slot. */
  RequestSlot(slot: number): void { this.m_lobby.tell({ kind: 'move', from: this.m_room!.me, to: slot }) }
  /** Between two games. */
  isOpen(): boolean { return this.m_room!.phase === 'room' }
  delayOf(slot: number): number { return this.m_room!.seats[slot]!.delay }
  RequestChat(text: string, to = TO_ALL): void { this.m_lobby.tell({ kind: 'chat', to, text }) }

  RequestGameStartTimer(seconds: number): void {
    this.m_gameStartTime = Clock.timeGetTime() + 1000
    this.m_gameStartSeconds = seconds > 0 ? seconds - 1 : 0
    this.tellFact(GAME, 'timer', String(seconds))
  }

  ResetGameStartTimer(): void {
    if (this.m_gameStartTime !== 0) this.tellFact(GAME, 'timer', '')
    this.m_gameStartTime = 0
    this.m_gameStartSeconds = 0
  }

  RequestGameStart(): void { this.m_lobby.tell({ kind: 'start' }) }

  RequestGameLeave(): void {
    this.writePreferences()
    LANGameOptionsMenuFile.LANbuttonPushed = true
    this.destroy()
    G.TheShell!.pop()
  }

  /** The clock stands still when all have asked for it, and goes on when all have taken it back. */
  TogglePause(): void {
    const isAsked = this.mySeat()?.asksPause ?? false
    if (this.m_room!.me < SLOTS) this.m_lobby.tell({ kind: 'pause', is: !isAsked })
  }
  /** It happens when more than half of the others want it. */
  RequestGoOnWithout(slot: number): void { this.m_lobby.tell({ kind: 'without', slot, is: true }) }
  QuitGame(): void { G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA) }

  private mySeat(): Seat | undefined { return this.m_room!.seats.find(({ place }) => place === this.m_room!.me) }

  /** adjust the slots in the game to open or closed, depending on the players in there now and the number of players the map can hold. */
  private adjustSlotsForMap(md: MapMetaData): void {
    const seats = this.m_room!.seats.slice(0, SLOTS)
    let numPlayerSlots = seats.filter(({ kind }) => kind === 'player' || kind === 'computer').length
    for (const { place, kind } of seats) {
      if (kind !== 'open' && kind !== 'closed') continue
      // we have room for more players, if this slot is unoccupied, set it to open. Else we don't have any more room, set this slot to closed.
      const wanted = numPlayerSlots < md.m_numPlayers ? 'open' : 'closed'
      if (wanted === 'open') ++numPlayerSlots
      if (wanted !== kind) this.m_lobby.tell({ kind: 'slot', slot: place, becomes: wanted })
    }
  }

  /** Another map, by the host. */
  RequestMap(map: string): void {
    const md = G.TheMapCache!.findMap(map)
    if (!md) return
    this.RequestGameSetting('mapCRC', md.m_CRC)
    this.RequestGameSetting('mapSize', md.m_filesize)
    this.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(map))
    // reset the start positions. Each player does it for himself.
    for (const { place, kind, values } of this.m_room!.seats) if (kind === 'computer' && values.get('start')) this.RequestSole(place, 'start', -1)
    this.adjustSlotsForMap(md)
  }

  // What the room says.

  OnGameJoin(): void {
    const { me } = this.m_room!
    const name = this.GetMyName()
    const others = this.m_room!.seats.filter(({ place }) => place !== me).map(({ name }) => name)
    if (others.includes(name)) {
      let count = 2
      while (others.includes(`${name} ${count}`)) count++
      this.m_lobby.tell({ kind: 'rename', name: `${name} ${count}` })
    }
    const { m_iniCRC, m_exeCRC } = G.TheWritableGlobalData!
    this.tellFact(me, 'program', LANRoomFile.program)
    this.tellFact(me, 'files', `${m_iniCRC >>> 0} ${m_exeCRC >>> 0}`)
    leaveMultiPlayerMenu(true)
    G.TheShell!.push('Menus/LanGameOptionsMenu.wnd')
  }

  /** The room is gone, or there is none, or this player is no longer in it. */
  OnClosed(): void {
    const { closed } = this.m_lobby
    const wasShown = this.m_isShown
    LANRoomFile.reason = closed === 'full' ? 'LAN:ErrorGameFull' : closed === 'version' ? 'LAN:ErrorCRCMismatch' : closed === 'busy' ? 'LAN:ErrorBusy' : 'LAN:ErrorGameGone'
    if (this.m_currentGame.isGameInProgress()) {
      // Behind the game comes its score, and then the menu, which sees that the room is gone.
      if (!this.m_isOver && G.TheNetwork) this.QuitGame()
      this.m_isOver = true
      return
    }
    this.destroy()
    if (LANGameOptionsMenuFile.parentLanGameOptions) {
      LANGameOptionsMenuFile.LANbuttonPushed = true
      G.TheShell!.pop()
    } else if (!wasShown) leaveMultiPlayerMenu(false)
    sayWhyClosed()
  }

  /** Makes the game out of what the room says, the same on each machine. */
  private fillGame({ seats, values, host }: Room): void {
    const { m_currentGame: game } = this
    const { me } = this.m_room!
    game.m_hostSlot = host
    game.setLocalIP(me < SLOTS ? me + 1 : 0)

    const templates = G.ThePlayerTemplateStore!.getPlayerTemplateCount()
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const seat = seats[i]!
      const { name, isReady, values } = seat
      const slot = new GameSlot()
      slot.setState(stateOf(seat), name, i + 1)
      if (slot.isOccupied()) {
        slot.setPlayerTemplate(numberOf(values.get('side'), PLAYERTEMPLATE_MIN, templates))
        if (slot.getPlayerTemplate() !== PLAYERTEMPLATE_OBSERVER) {
          slot.setColor(numberOf(values.get('color'), 0, G.TheMultiplayerSettings!.getNumColors()))
          slot.setTeamNumber(numberOf(values.get('team'), 0, MAX_SLOTS / 2))
          slot.setStartPos(numberOf(values.get('start'), 0, MAX_SLOTS))
        }
      }
      if (isReady || i === host) slot.setAccept()
      game.getSlot(i)!.set(slot)
    }

    // Generals has neither of the two in its menu.
    if (!RTS.GENERALS) {
      const cash = new Money()
      cash.deposit(strtoul(values.get('cash') ?? '0'), false)
      game.setStartingCash(cash)
      game.setSuperweaponRestriction(atoi(values.get('limit') ?? '0'))
    }
    game.setRules(Math.max(RULES_ORIGINAL, numberOf(values.get('rules'), RULES_ORIGINAL, RULES_COUNT)))
    const map = G.TheGameState!.portableMapPathToRealMapPath(values.get('map') ?? '')
    if (map !== game.getMap() && !G.TheMapCache!.findMap(map)) G.TheMapCache!.updateCache()
    game.setMap(map)
    game.setMapSize(strtoul(values.get('mapSize') ?? '0'))
    game.setMapCRC(strtoul(values.get('mapCRC') ?? '0')) // Asks whether this player has the map.
    for (let i = 0; i < MAX_SLOTS; ++i) if (i !== me) game.getSlot(i)!.setMapAvailability(seats[i]!.values.get('has') === values.get('mapCRC'))
  }

  /** What differs from the host's: a word for the program, or for the files with the rules. */
  private differenceOf({ kind, values }: Seat): '' | 'version' | 'files' {
    const other = this.m_room!.seats[this.m_room!.host]?.values
    if (kind !== 'player' || !other?.has('files') || !values.has('files')) return ''
    return values.get('program') !== other.get('program') ? 'version' : values.get('files') !== other.get('files') ? 'files' : ''
  }

  /** Whether all play the same program with the same files. */
  isSame(): boolean { return this.m_room!.seats.every(seat => this.differenceOf(seat) === '') }
  sayDifferences(): void {
    for (const seat of this.m_room!.seats) if (this.differenceOf(seat) !== '') this.say(`${seat.name}: ${this.differenceOf(seat)}`)
  }

  OnGameOptions(old: Room | null = null): void {
    const { m_currentGame: game } = this
    const { seats, values, me, host, phase } = this.m_room!
    // How far somebody's line is changes all the time, and an open list of the menu would close.
    const shown = JSON.stringify([me, host, phase, [...values], seats.map(({ place, kind, name, isReady, values }) => [place, kind, name, isReady, ...values])])
    if (old && shown === this.m_shown && !this.m_isStale) return
    this.m_shown = shown
    this.fillGame(this.m_room!)

    // The places on another map are others.
    if (old?.values.has('map') && old.values.get('map') !== values.get('map') && me < SLOTS && this.mySeat()!.values.get('start')) this.RequestSole(me, 'start', -1)
    if (me < SLOTS && values.has('mapCRC')) this.tellFact(me, 'has', game.getSlot(me)!.hasMap() ? values.get('mapCRC')! : '')
    if (me < SLOTS && !this.mySeat()!.values.has('side')) {
      const pref = new LANPreferences()
      this.RequestChoice(me, 'side', pref.getPreferredFaction())
      this.RequestSole(me, 'color', pref.getPreferredColor())
    }
    const playersIn = (room: Room): number => room.seats.filter(({ kind, place }) => kind === 'player' && place < SLOTS).length
    const isReady = playersIn(old ?? this.m_room!) === playersIn(this.m_room!) && seats.every(({ kind, isReady, place }) => kind !== 'player' || isReady || place >= SLOTS || place === me)
    if (this.m_gameStartTime !== 0 && !isReady) {
      this.ResetGameStartTimer()
      LANEnableStartButton(true)
    }
    if (old) {
      for (const seat of seats) {
        const before = old.seats.find(({ place }) => place === seat.place)
        if (seat.values.has('files') && !before?.values.has('files') && this.differenceOf(seat) !== '') this.say(`${seat.name}: ${this.differenceOf(seat)}`)
      }
      if (values.get('asked') !== old.values.get('asked') && !this.AmIHost()) this.say(G.TheGameText!.fetch('GUI:HostWantsToStart'))
      if (values.get('timer') && values.get('timer') !== old.values.get('timer')) this.OnGameStartTimer(atoi(values.get('timer')!))
    }

    lanUpdateSlotList()
    updateGameOptions()
  }

  OnGameStartTimer(seconds: number): void {
    this.say(format(G.TheGameText!.fetch(seconds === 1 ? 'LAN:GameStartTimerSingular' : 'LAN:GameStartTimerPlural'), seconds))
  }

  private writePreferences(): void {
    const { m_currentGame: game } = this
    const slot = game.getSlot(game.getLocalSlotNum())
    if (!slot) return
    const pref = new LANPreferences()
    pref.set('PlayerTemplate', format('%d', slot.getPlayerTemplate()))
    pref.set('Color', format('%d', slot.getColor()))
    if (game.amIHost()) {
      pref.set('Map', AsciiStringToQuotedPrintable(game.getMap()))
      pref.setSuperweaponRestricted(game.getSuperweaponRestriction() > 0)
      pref.setStartingCash(game.getStartingCash())
    }
    pref.write()
  }

  /** `setup` is what the room was when the game began, also for somebody who comes later. */
  OnGameStart(setup: Room): void {
    const { m_currentGame: game } = this
    this.fillGame(setup)
    this.writePreferences()
    game.setSeed(setup.seed)
    startNetworkGame(game, game.getLocalSlotNum(), this.m_lobby)
    G.TheNetwork!.onEvent = event => this.OnEvent(event)
  }

  /** While a game runs: for whom the clock stands still, and who asks for a pause. */
  private OnGameState(old: Room | null): void {
    const { held, seats, me, phase } = this.m_room!
    const now = Clock.timeGetTime()
    const menu = (G.TheDisconnectMenu ??= new DisconnectMenu())
    // Somebody whose page never ends to load holds up the others too.
    const isLoading = phase === 'loading'
    const isMissing = ({ place, kind, loaded, isLetGo, isOut }: Seat): boolean =>
      place < SLOTS && place !== me && (isLoading ? this.mySeat()?.loaded === 100 && kind === 'player' && loaded < 100 && !isLetGo && !isOut : held !== null && held.reason !== 'pause' && (held.slots & (1 << place)) !== 0)
    const missing = seats.filter(seat => {
      if (seat.place >= SLOTS) return false
      const since = (this.m_missingSince[seat.place] = isMissing(seat) ? this.m_missingSince[seat.place] || now : 0)
      return since !== 0 && now - since > (isLoading ? LOADING : PATIENCE)
    })
    if (missing.length === 0 || !G.TheGameLogic!.isInMultiplayerGame()) menu.hideScreen()
    else {
      if (!menu.isScreenVisible()) menu.showScreen()
      menu.setPlayers(missing.map(({ place: slot, name }) => ({
        slot, name, seconds: Math.floor((now - this.m_missingSince[slot]!) / 1000), votes: seats.filter(({ without }) => without & (1 << slot)).length, isVoted: ((this.mySeat()?.without ?? 0) & (1 << slot)) !== 0,
      })))
    }

    if (!old || old === this.m_room) return
    if ((held?.reason === 'pause') !== (old.held?.reason === 'pause')) this.say(held?.reason === 'pause' ? 'Paused' : 'Resumed')
    else for (const { place, name, asksPause } of seats) if (asksPause && held === null && !old.seats.find(seat => seat.place === place)?.asksPause) this.say(`${name}: Pause?`)
    for (const { place, name, isOut } of seats) {
      if (isOut && place < SLOTS && place !== me && !old.seats.find(seat => seat.place === place)?.isOut) this.say(format(G.TheGameText!.fetch('Network:PlayerLeftGame'), name))
    }
  }

  /** The menu is shown again after a game. */
  OnGameEnd(): void {
    this.m_currentGame.endGame()
    this.m_currentGame.enterGame()
  }

  /** A line of the game itself. */
  say(message: string): void { this.add(message, chatSystemColor) }

  private add(message: string, color: number): void {
    const isInGame = this.m_currentGame.isGameInProgress()
    const chatWindow = !isInGame ? LANGameOptionsMenuFile.listboxChatWindowLanGame : G.TheShell!.isShellActive() ? ScoreScreenFile.listboxChatWindowScoreScreen : null
    if (chatWindow) GadgetListBoxSetItemData(chatWindow, -1, GadgetListBoxAddEntryText(chatWindow, message, color, -1, -1))
    else if (isInGame && G.TheGameLogic!.isInGame()) G.TheInGameUI!.message('%s', message)
  }

  /** What has happened on the line, in the room and in the game. */
  OnEvent(event: LineEvent): void {
    if (event.kind === 'chat') this.OnChat(event.slot, event.name, event.text)
    else if (event.kind === 'differs') this.say('Out of sync')
  }

  OnChat(place: number, name: string, text: string): void {
    const slot = this.m_currentGame.getSlot(place)
    if (slot?.isMuted()) return
    // Do the language filtering.
    const line = ref(text)
    G.TheLanguageFilter!.filterLine(line)
    const color = slot ? G.TheMultiplayerSettings!.getColor(slot.getColor())?.getColor() : undefined
    this.add(`[${name}] ${line.value}`, color ?? GameMakeColor(255, 255, 255, 255))
  }
}
