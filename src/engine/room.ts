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
  AsciiStringToQuotedPrintable, AudioEventRTS, Clock, ControlBarObserverFile, G, GadgetListBoxAddEntryText, GadgetListBoxSetItemData, GameMakeColor, GameMessage_Type, GameSlot, LANEnableStartButton,
  LANGameInfo, LANGameOptionsMenuFile, LANPreferences, MAX_SLOTS, ROWS, RULES_LARGE_BATTLES, type MapMetaData, MessageBoxOk, Money, NAMEKEY, PLAYERTEMPLATE_RANDOM, type Player, PlayedBy, RGBColor, RTS, REPAIRS, RULES_COUNT, RULES_NUMBERS, STAND_IN, RULES_ORIGINAL, Relationship,
  ScoreScreenFile, ScoreScreenUpdate, SlotState, UnicodeStringToQuotedPrintable, atoi, canStartWith, type VictoryConditions, destroyLanMapSelectLayout, isMapOfPack, readChanges, format, type CrewMission, MOST_MEMBERS, mostArmies, isAmongOthers, mapOfCrewMission, startCrewGame, toLower, lanUpdateSlotList, leaveMultiPlayerMenu, nameOfWord, ownFiles, readProRules,
  ref, startNetworkGame, withinReach, isPathInDirectory, strtoul, sumOfMap, teamsOfMap, updateGameOptions, WOLLobbyMenuFile, WOLLobbyMenuUpdate, wordOfList, startWhenMapIsThere,
} from './all.ts'
import { whyNot } from '../packs/check.ts'
import { BATTLE, fileOfBattle, fromFile, wordOf } from '../net/battle.ts'
import { dealt } from '../net/dealt.ts'
import { startsIn } from '../net/beside.ts'
import type { LineEvent, PlayerChange } from '../net/line.ts'
import type { Lobby } from '../net/lobby.ts'
import { RUNS, runnerOf, STANDS_BY, standsByWords } from '../net/runs.ts'
import { cleanLine, withoutCode } from '../net/words.ts'
import type { Looker } from '../net/looker.ts'
import { type Army, type Closed, CREW, FILM, isSameWaiting, PARTS, ANTI_MAPHACK, COLORS, FIXED, FRAMES_PER_SECOND, GAME, isStopped, LATECOMERS, letsLatecomersPlay, LISTED, MOST as NET_MOST, NEAR, type Main, OTHER_GAME, type Room, ROOM_ON_MAP, SLOTS, slotsIn, type Seat, STARTS, TEAMS, THEN_SAYS, USUAL_SLOTS, type Waiting, WATCHING } from '../net/protocol.ts'
import type { Ending } from '../net/record.ts'
import { colourEach, onDark } from './manycolours.ts'
import { MatchEnd } from './matchend.ts'

/** Milliseconds. Mostly whoever is missing, or the line, is there again at once. */
const PATIENCE = 1500
/** The same while the map loads, which takes longer here than there. */
const LOADING = 20_000
/** The same after this player's own line has been gone: often the others had the same trouble, and are on their way back too. */
const RETURNING = 8000
/** Lines about what the others do: so many of one sort in so many milliseconds, and the same one not sooner than after so many. Any of them may do it as often as he likes. */
const SAID = 10
const SAID_IN = 60_000
const SAID_AGAIN = 20_000
/** So long the relay may take for its first answer. */
const NO_ANSWER = 15_000

const chatSystemColor = GameMakeColor(255, 255, 255, 255)

const levels: ReadonlyMap<string | undefined, SlotState> = new Map([['easy', SlotState.SLOT_EASY_AI], ['medium', SlotState.SLOT_MED_AI], ['hard', SlotState.SLOT_BRUTAL_AI], ['brutal', SlotState.SLOT_HARDEST_AI]])

function stateOf({ kind, values }: Seat): SlotState {
  if (kind === 'player') return SlotState.SLOT_PLAYER
  if (kind === 'computer') return levels.get(values.get('level')) ?? SlotState.SLOT_EASY_AI
  return kind === 'open' ? SlotState.SLOT_OPEN : SlotState.SLOT_CLOSED
}

/** A number that another player's page has sent, or -1 if it is none of those that may stand there. */
function numberOf(text: string | undefined, least: number, end: number): number {
  const value = atoi(text || '-1')
  return value >= least && value < end ? value : -1
}

/** So many seats stand open for it. */
export const CREW_SEATS = 4
/** Nobody waits long for whoever is gone: the others lead the army on. */
const CREW_WAITING: Waiting = { each: 2, inAll: 30, then: 'stands' }
export function crewOf({ values }: Pick<Room, 'values'>): CrewMission | null {
  const [campaign = '', mission = '', difficulty, rankPoints, armies, side] = (values.get(CREW) ?? '').split(' ')
  return campaign === '' ? null : { campaign, mission, difficulty: Math.max(0, numberOf(difficulty, 0, 3)) as CrewMission['difficulty'], rankPoints: Math.max(0, atoi(rankPoints ?? '0')), armies: Math.max(1, numberOf(armies, 1, MOST_MEMBERS + 1)), side: numberOf(side, 0, G.ThePlayerTemplateStore?.getPlayerTemplateCount() ?? 0) }
}
const wordOfCrew = ({ campaign, mission, difficulty, rankPoints, armies, side }: CrewMission): string => `${campaign} ${mission} ${difficulty} ${rankPoints} ${armies} ${side}`

/** What a machine has to have before its player can be ready: the map, and the balance set and the pack where there is one. */
const neededOf = (values: Room['values']): string => [values.get('mapCRC') ?? '', ...['balance', 'pack'].flatMap(name => (values.get(name) ? [values.get(name)!.slice(0, 16)] : []))].join(' ')

export const LANRoomFile = {
  /** Makes a room, or goes into the one with that code. Null where there is no relay. */
  enter: null as ((code: string, name: string) => Lobby) | null,
  /** Looks at the list of the open rooms. Null where there is none. */
  look: null as (() => Looker) | null,
  /** Why this player is out of the room, as the label of a text of the game, or in words of our own. */
  reason: '',
  /** All that lies in the folder of a map of the player's own, as one file, and back. */
  packMap: null as ((map: string) => Promise<Uint8Array>) | null,
  unpackMap: null as ((map: string, bytes: Uint8Array) => Promise<void>) | null,
  /** The pack of this page (docs/pack-brand.md). Null where nobody shows anything, and then no pack is missed. */
  pack: null as null | {
    /** By the first letters of its sum: whether it is the one that is here now, with all that the list names of it */
    has(sum: string): boolean
    bytes(): Uint8Array
    /** What a room says of it behind its sum */
    word(): string
    /** Its list when this is its own campaign (docs/campaigns.md), or ''. */
    listOf(campaign: string): string
    /** One that the host has sent, for this list. Throws with a word when it is not that one, or broken. */
    take(bytes: Uint8Array, list: string): Promise<void>
    /** From its author, when it is too large for the way over the room, or from this browser. False when it is at neither. */
    get(list: string): Promise<boolean>
  },
  /** Shows a match that a machine plays for a room with Anti-maphack (src/guest). It lies at play/MATCH beside the relay. */
  showMatch: null as ((played: NonNullable<Lobby['played']>, room: { game: LANGameInfo; hear(event: LineEvent): void; lost(is: boolean): void; ended(): void; late(): number; then(slot: number): string; hasAlly(slot: number): boolean; leave(): void; isUnderWay: boolean; begins(): void }) => void) | null,
  /** Gets a battle that the host has saved, and how many seconds of it have been played. */
  onBattle: null as ((bytes: Uint8Array, seconds: number) => void) | null,
  /** It is not played after all. */
  endMatch: null as (() => void) | null,
  /** Somebody in this room has other files than this player. */
  onOtherFiles: null as ((code: string) => void) | null,
  /** The room is for more than eight and this engine has no room for them (many.ts), or it was made for many and only the one in TypeScript can play here now. So another one has to begin, which comes back to this room. */
  onOtherSize: null as ((code: string, isForMany: boolean) => void) | null,
  /** To the room with this code, which is another one: beside this one, or back from there. */
  onOtherRoom: null as ((code: string, isForMany: boolean | null) => void) | null,
  /** The first room, when the page has come from there to one beside it. */
  main: '',
  /** How many units and buildings each player has, by his number. Null where the engine in Rust is not there. */
  strengths: null as (() => { units: number; buildings: number }[]) | null,
  /** In the running game the one in this slot has another name. */
  onName: null as ((slot: number, name: string) => void) | null,
  /** This browser can run the engine in Rust. Without it a host has eight places on every map, as before there were more: all in his room have to have that engine. */
  hasRoomForMany: false,
  /** The relay makes no more rooms. The page says how one hosts oneself, with a link, which no window of the game can have. */
  onFull: null as (() => void) | null,
  /** This player's rules are those of a mod, which no machine has that plays for all. */
  hasMod: false,
  /** A game begins whose frames this page works out itself. */
  onBegin: null as ((game: LANGameInfo) => void) | null,
  /** What this player alone has to know when he comes in. */
  note: '',
  /** The recording of a game against others lies there, and these have won, if that is known. */
  recorded: null as ((path: string, winners: string[]) => void) | null,
  /** Of a game against others of which this machine has only the end: the whole recording comes to this path, if anybody has it. */
  recordedByOthers: null as ((path: string) => void) | null,
}

/** For what the game has no text. */
const OWN_REASONS: { readonly [K in Closed]?: string } = { locked: 'The room is locked. Ask the host to unlock it.', removed: 'The host has removed you.', elsewhere: 'You are in this room from another window now.', version: 'This page is older than the program of the host. Load it again.', busy: 'This server has no room for a new match now. You can host one on your own computer: see the top right.' }

/** What somebody reads whose own army has gone on without him, for as long as it does, and then. His name would not tell him that he is meant. */
export const WITHOUT = { computer: 'A computer plays your army until you have caught up.', stands: 'Your army stands still until you have caught up.', back: 'You have your army back.', comes: 'The army is yours now.' } as const

/** The same where several lead one army. */
const CREW_WITHOUT = { computer: 'The others lead on until you have caught up.', stands: 'The others lead on until you have caught up.' } as const
const CREW_BACK = 'You are with the others again.'
const CREW_COMES = 'You lead the army with the others now.'
const CREW_GOES_ON = (name: string): string => `${name} is gone. The others lead on.`

/** Another one takes over within seconds. When it is this long neither of two is there. */
const SERVER_GONE = 20_000
export const WITHOUT_SERVER = 'The game server is down. Your match is saved, and goes on when the server is back.'

/** What has stopped the countdown of the host, who else sees only that it is gone. */
export function whyStopped(old: Room, now: Room): string {
  const playersOf = ({ seats }: Room): Seat[] => seats.filter(({ kind, place, isBeside }) => kind === 'player' && place < SLOTS && !isBeside), before = new Map(playersOf(old).map(seat => [seat.id, seat]))
  const here = playersOf(now), ids = new Set(here.map(({ id }) => id))
  const of = (seat: Seat | undefined, what: string): string => seat ? `${seat.name} ${what}.` : ''
  return of(here.find(({ id }) => !before.has(id)), 'has taken a place') || of([...before.values()].find(({ id }) => !ids.has(id)), 'has left the room')
    || of(here.find(({ id, isHere }) => !isHere && before.get(id)?.isHere), 'has lost the connection') || of(here.find(({ id, isReady }) => !isReady && before.get(id)?.isReady), 'is not ready any more')
}

export const OF_OTHERS = { computer: (name: string) => `A computer plays for ${name} until they are back.`, left: (name: string) => `A computer plays for ${name}.`, stands: (name: string) => `The army of ${name} stands still.`, allies: (name: string) => `The allies have the army of ${name}.`, back: (name: string) => `${name} is back.`, comes: (name: string) => `${name} plays the army of a computer now.` } as const

/** What a page looks like with which the host cannot start, and why. */
type Difference = '' | 'version' | 'files' | 'browser'

/** Once. */
export function sayWhyClosed(): void {
  const { reason } = LANRoomFile
  LANRoomFile.reason = ''
  if (reason !== '') MessageBoxOk(G.TheGameText!.fetch('LAN:JoinFailed'), reason.startsWith('LAN:') ? G.TheGameText!.fetch(reason) : reason, null)
}

/** The films before the main menu are not for somebody who comes to a room. */
function endIntro(): void {
  const TheGlobalData = G.TheWritableGlobalData!
  if (!TheGlobalData.m_playIntro && !TheGlobalData.m_afterIntro) return
  Object.assign(TheGlobalData, { m_playIntro: false, m_playSizzle: false, m_afterIntro: true })
  if (G.TheDisplay!.isMoviePlaying()) G.TheDisplay!.stopMovie()
}

/** Whether the main menu has come. The room would stand below a film, where no button hears anything, and there would be nothing to go back to. */
const isMenuThere = (): boolean => !G.TheWritableGlobalData!.m_playIntro && !G.TheWritableGlobalData!.m_afterIntro && G.TheShell!.top() !== null

/** As a player reads it. */
export function timeOfFrame(frame: number): string {
  const seconds = Math.floor(frame / FRAMES_PER_SECOND)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** What this program says of itself: rooms compare it, and what the files say (roomfiles.ts). For each of the rules the number of this engine, which every page has, and behind it, where it is there, the one in Rust with its build. */
export const ownProgram = (engine = PlayedBy.engine): string => RULES_NUMBERS.map(number => `${number}.${REPAIRS}.${STAND_IN}${engine && `+${engine}`}`).join()
/** `rust` is '' where that engine is not there. */
function programOf({ values }: Pick<Seat, 'values'>, rules: number): { number: string; rust: string } {
  const [number = '', rust = ''] = (values.get('program')?.split(',')[rules] ?? '').split('+')
  return { number, rust }
}
const rulesOf = ({ values }: Room): number => Math.max(RULES_ORIGINAL, numberOf(values.get('rules'), RULES_ORIGINAL, RULES_COUNT))
/** Whether this page has the engine of that game. Whoever comes to watch may lack it. */
const canPlay = (setup: Room): boolean => ['', PlayedBy.engine].includes(rustOf(setup))
const isPlayer = ({ kind, place }: Seat): boolean => kind === 'player' && place < SLOTS
/** The name of the one in Rust when it has the frames of a game in this room: when all who play have the same. Else '', and this engine has them, which is on every page. So whoever has an old browser plays with the others. */
function rustOf(room: Room): string {
  const [first = '', ...others] = room.seats.filter(isPlayer).map(seat => programOf(seat, rulesOf(room)).rust)
  return others.every(engine => engine === first) ? first : ''
}
/** Whether somebody who watches could play the next game. Nothing in the window of the original says how. */
const hasPlaceFor = (room: Room): boolean => room.phase === 'room' && room.me >= SLOTS && hasOpen(room)
const hasOpen = ({ seats }: Room): boolean => seats.some(({ kind, place }) => kind === 'open' && place < SLOTS)
/** Which of the two games a room in the list is for. */
export const titleOfGame = (): string => (RTS.GENERALS ? 'generals' : 'zerohour')

/** The menu from which this player has come, the main one or the list of rooms: he is in the room now, or did not get in. */
function leaveMenu(isInRoom: boolean): void {
  if (G.TheShell!.top()?.m_update === WOLLobbyMenuUpdate) WOLLobbyMenuFile.buttonPushed = isInRoom
  else leaveMultiPlayerMenu(isInRoom)
}

/** Goes into a room, at any moment, and shows it when the relay has answered and the main menu is there. A new one is in the list when it is made there. */
export function enterRoom(code: string, isMadeOnline = false): void {
  if (!LANRoomFile.enter) return
  endIntro()
  G.TheLAN?.destroy()
  G.TheLAN = new LANRoom(LANRoomFile.enter(code, withoutBadWords(new LANPreferences().getUserName())), isMadeOnline)
}

/** As the game shows what somebody says: with stars for the words of its list. A name belongs to the game's state, which has to be the same everywhere, so it gets them where it is chosen and not where it is read. */
function withoutBadWords(text: string): string {
  const line = ref(text)
  G.TheLanguageFilter?.filterLine(line)
  return line.value
}

/** Somebody for whom all others wait, for how long yet and what happens then, and how many of them want to go on without him. */
export interface Gone {
  slot: number
  name: string
  why: 'gone' | 'behind' | 'loading'
  time: string
  votes: number
  of: number
  canVote: boolean
}

/** What somebody reads who has no army any more, or never had one, while others fight on. */
export interface Out {
  /** His army was beaten. Else he only watches. */
  hasLost: boolean
  /** When, or '' when this page has not seen it. */
  time: string
  /** Null as long as it is not known here. */
  score: { destroyed: number; razed: number; lost: number; earned: number } | null
  /** So many others are out and still here. */
  others: number
}
/** The army of a computer that whoever has come late can take. */
export interface Offer { slot: number; name: string; units: number }
/** Milliseconds from one question for them to the next, as long as he has not chosen, and from one word of the host's page about what its computers have to the next. */
const OFFERS = 10_000
/** and so long he waits for the answer before he only watches */
const ANSWERED = 3000
/** In a room beside another one. */
export interface Beside {
  main: Main
  /** A match runs here. */
  isPlaying: boolean
  /** When it begins here, by the clock of the relay's machine in milliseconds since 1970. '': it waits for one more. */
  starts: string
  isHost: boolean
  /** He has an army in the first room's match again. */
  isNeeded: boolean
  /** Who takes the free places. */
  computers: Spare
}
/** The value of a room beside another one that says it. */
const SPARE = 'computers'
export type Spare = '' | 'easy' | 'medium' | 'hard' | 'brutal'
const spareOf = ({ values }: Room): Spare => (['easy', 'medium', 'hard', 'brutal'] as const).find(level => level === values.get(SPARE)) ?? ''
/** Milliseconds from one look at the map of such a room to the next: what was asked for has come until then. */
const FITS = 1000

/** What the room says of all players and of the game that they agree on. */
export class LANRoom {
  readonly m_lobby: Lobby
  readonly m_currentGame = new LANGameInfo()
  readonly m_isMadeOnline: boolean
  /** Whoever has no name yet has been shown where to write it. */
  m_hasAskedName = false
  private m_room: Room | null = null
  /** Since when only the relay is waited for, or 0. */
  private m_waitsSince = 0
  private m_isShown = false
  /** The map is there now. */
  private m_isStale = false
  /** What the menu shows. */
  private m_shown = ''
  /** The map that this machine gives, and the one that it has asked for. */
  private m_offeredMap = ''
  private m_wantedMap = ''
  private m_isMapHere = false
  /** The one that this page has had in its list last. */
  private m_hadMap = ''
  /** The balance sets that this machine has seen here, by what the room says of them, and as for a map the one that it gives and the one that it has asked for. */
  private readonly m_sets = new Map([['', '']])
  private m_offeredSet = ''
  private m_wantedSet = ''
  private m_isSetHere = false
  /** The same of the pack that the set is out of */
  private m_offeredPack = ''
  private m_wantedPack = ''
  private m_isPackHere = false
  /** Whether this machine has the map as the host has it, and his balance set. */
  private m_hasMap = false
  /** Those of whom it was said that they have not the engine in Rust, by their places. */
  private m_lacking = new Map<number, string>()
  private m_hasEnginesToSay = false
  /** When what was said of the others. */
  private readonly m_said = new Map<string, { at: number; message: string | null }[]>()
  /** The number of the game in this room that this machine has begun, and the room as it was at its start. */
  private m_begun = 0
  private m_setup: Room | null = null
  private m_played: Lobby['played'] = null
  private m_isOver = false
  /** Of the match that this page works out */
  private m_end: MatchEnd | null = null
  private m_isLost = false
  /** The same of the line to the machine that plays the match for all. */
  private m_isMatchLost = false
  /** And it has ended his line: whoever sees the match some minutes late is in the middle of it when the next one begins, and somebody else when he takes an army. */
  private m_isMatchClosed = false
  /** For this match of the room the game has been filled while the one before still stood on this page. */
  private m_filledFor = -1
  private m_matchLostAt = Infinity
  /** The last one that has come as a file */
  private m_battle: Lobby['file'] = null
  /** When this player was last gone himself. */
  private m_returnedAt = -Infinity
  /** Since when the clock stands still for a slot, or 0. */
  private readonly m_missingSince = new Array<number>(SLOTS).fill(0)
  /** For how many milliseconds the others still wait for a slot: what the relay has said last, and since then the time runs here. */
  private readonly m_left = new Array<number>(SLOTS).fill(0)
  /** And for how many a pause lasts that ends by itself. */
  private m_pauseLeft = 0
  private m_heldBefore: Room['held'] = null
  private m_countedAt = 0
  /** When this machine has seen that all have the map and the clock goes, or 0. */
  private m_playsSince = 0
  private m_wasLoading = false
  private m_gone: readonly Gone[] = []
  /** What this player's army does without him, or null. */
  private m_without: 'computer' | 'stands' | null = null
  /** One machine shall have the match that this page still works out (src/net/goesover.ts), and its first letters are on their way. */
  private m_comesOver = false
  /** The game goes on from this frame of the one before, and nobody has been told yet. */
  private m_goesOnFrom: number | null = null
  /** In the game with this number the player has lost, and looks on. */
  private m_looksOn = 0
  private m_late = 0
  /** The last frame in which he had an army. */
  private m_livedUntil = 0
  private m_aside: Lobby['aside'] = null
  /** He has come in the middle of this game, and may take the army of a computer as long as he has not said that he watches. */
  private m_mayCome = -1
  private m_askedAt = -Infinity
  /** The slot that he has asked for, until the relay has answered */
  private m_wants: number | null = null
  /** In this game whoever has come late has the army of a computer, by its slots. */
  private readonly m_hasCome = new Set<number>()
  private m_countedArmiesAt = -Infinity
  /** The map that was chosen here by how many they are. */
  private m_fitting = ''
  private m_fitAt = 0
  /** The mission behind the one that they have won, as soon as the room is open again */
  private m_nextCrew: CrewMission | null = null
  private m_gameStartTime = 0
  private m_gameStartSeconds = 0

  constructor(lobby: Lobby, isMadeOnline = false) {
    this.m_lobby = lobby
    this.m_isMadeOnline = isMadeOnline
    this.m_currentGame.enterGame()
  }

  destroy(): void {
    if (!this.m_lobby.closed) this.m_lobby.quit()
    this.m_currentGame.destroy()
    if (G.TheLAN === this) G.TheLAN = null
  }

  GetMyGame(): LANGameInfo { return this.m_currentGame }
  AmIHost(): boolean { return this.m_currentGame.amIHost() }
  GetMyName(): string { return this.m_room ? this.mySeat()?.name ?? '' : '' }

  /** Each round of the engine, as LANAPI in the original. */
  update(): void {
    this.m_lobby.step()
    if (!this.m_isShown && !isMenuThere()) return
    this.m_waitsSince ||= Clock.timeGetTime()
    const { closed, room } = this.m_lobby
    if (closed) return this.OnClosed()
    if (!room) {
      if (Clock.timeGetTime() - this.m_waitsSince > NO_ANSWER) this.OnClosed('LAN:ErrorTimeout')
      return
    }

    const { onOtherSize } = LANRoomFile, isMany = slotsIn(room) > ROWS
    if (onOtherSize && !this.m_currentGame.isGameInProgress() && (isMany ? MAX_SLOTS === ROWS : MAX_SLOTS > ROWS && room.phase === 'room' && rustOf(room) === '' && room.values.get(ANTI_MAPHACK) !== '1')) {
      LANRoomFile.onOtherSize = null
      onOtherSize(room.code, isMany)
      return
    }
    const old = this.m_room
    this.m_room = room
    this.countDown(old !== room)
    this.lookForBattle()
    const { aside } = this.m_lobby
    if (aside && aside !== this.m_aside) {
      this.m_aside = aside
      if (aside.code === '') this.say('No room for another match right now. You can watch.')
      else return this.goTo(aside.code, false)
    }
    if (!this.m_isShown) {
      this.m_isShown = true
      this.fillGame(room)
      this.OnGameJoin()
    }
    if (!G.TheNetwork) for (const event of this.m_lobby.events()) this.OnEvent(event)
    if (this.m_currentGame.isGameInProgress()) this.OnGameState(old)
    else if (old !== room || this.m_isStale) this.OnGameOptions(old)
    this.m_isStale = false
    // Whoever has just come has no window yet in which he could read it.
    if (this.m_hasEnginesToSay && LANGameOptionsMenuFile.listboxChatWindowLanGame) {
      this.m_hasEnginesToSay = false
      this.sayEngines()
    }
    if (old !== room) this.sayWhoWatches(old)
    if (old && old !== room) {
      this.sayWhoHosts(old)
      this.sayWhoRuns(old)
    }
    this.lookAtLine()
    this.moveMap()
    if (room.main && room.phase === 'room' && this.AmIHost() && LANGameOptionsMenuFile.parentLanGameOptions) this.fitMap()
    this.lookForArmies(old, room)
    if (this.hasArmy()) this.m_livedUntil = G.TheGameLogic!.getFrame()
    if (room.me < SLOTS && this.m_end && G.TheNetwork?.isInGame() && this.m_currentGame.isGameInProgress()) this.tellEnd(this.m_end.look(room, this.m_currentGame))
    // Whether he has got it is said beside the game, which begins anew either way.
    if (this.m_wants !== null && room.me !== this.m_wants && this.m_lobby.armies === null && room.phase !== 'room') return
    // Whoever comes to friends hears in a moment which seat is free, and the map is loaded once.
    if (this.m_mayCome === room.game && crewOf(room) && room.me >= SLOTS && room.phase === 'playing' && this.m_lobby.armies === null && Clock.timeGetTime() - this.m_askedAt < ANSWERED) return
    this.m_wants = null
    if (this.m_nextCrew && room.phase === 'room') {
      if (this.AmIHost()) this.RequestCrew(this.m_nextCrew)
      this.m_nextCrew = null
    }
    const { setup } = this.m_lobby
    // Who watches with a delay may come to a game when it is over for those who have played it.
    if (setup && (room.me >= SLOTS || (room.phase !== 'room' && setup.game === room.game)) && setup.game !== this.m_begun && LANGameOptionsMenuFile.parentLanGameOptions && this.m_hasMap && canPlay(setup)) {
      this.m_begun = setup.game
      this.OnGameStart(setup)
    }
    // What this machine had of it was not what the others have gone on with, so the line brings it from its beginning. Or all go on from an earlier moment of it, which is the next game of the room.
    if (setup && this.m_setup && setup !== this.m_setup && setup.game >= this.m_begun && G.TheNetwork?.isInGame()) {
      G.TheNetwork.detach()
      this.m_begun = setup.game
      this.OnGameStart(setup)
    }
    if (this.m_comesOver && !this.worksOut(room)) {
      this.m_comesOver = false
      LANRoomFile.endMatch?.()
    }
    if (this.m_isMatchClosed) this.goWithRoom(room)
    const { played } = this.m_lobby
    if (played && played !== this.m_played && (played.game === 0 || (played.game === room.game && (LANGameOptionsMenuFile.parentLanGameOptions || this.worksOut(room) || (this.m_isMatchClosed && this.m_filledFor === room.game)) && this.m_hasMap))) {
      // It is said again whenever the line to the relay is a new one.
      const isAnother = played.match !== this.m_played?.match || played.ticket.some((byte, i) => byte !== this.m_played!.ticket[i])
      this.m_played = played
      if (played.game === 0) {
        this.say(`${played.match === '' ? 'No machine is free to play the match.' : 'The machine cannot play this map.'}${!this.AmIHost() ? '' : runnerOf(room) ? ' Begin again, and every computer runs it for itself.' : played.match === '' ? ' Without Anti-maphack you can begin.' : ' Choose another one.'}`)
        LANRoomFile.endMatch?.()
      } else if (isAnother) this.OnMatch(room, played)
    }
    // Nobody waits for somebody who still looks at the score of the game that goes on.
    if (setup && setup.back !== null && setup.game > this.m_begun && room.phase === 'loading' && G.TheShell!.top()?.m_update === ScoreScreenUpdate) G.TheShell!.pop()
    if (this.m_goesOnFrom !== null && G.TheNetwork?.isInGame() && G.TheGameLogic!.getFrame() > 1) {
      this.say(`Back to ${timeOfFrame(this.m_goesOnFrom)}`)
      this.m_goesOnFrom = null
    }

    if (this.m_gameStartTime === 0 || this.m_gameStartTime > Clock.timeGetTime()) return
    if (this.m_gameStartSeconds > 0) this.RequestGameStartTimer(this.m_gameStartSeconds)
    else {
      this.ResetGameStartTimer()
      this.RequestGameStart()
    }
  }

  private countDown(isNews: boolean): void {
    const now = Clock.timeGetTime(), passed = now - this.m_countedAt
    this.m_countedAt = now
    if (this.m_room!.phase !== 'playing') this.m_playsSince = 0
    else if (isNews && this.m_wasLoading) this.m_playsSince = now
    this.m_wasLoading = this.m_room!.phase === 'loading'
    const { held } = this.m_room!
    this.m_pauseLeft = held === this.m_heldBefore ? Math.max(0, this.m_pauseLeft - passed) : held?.left ?? 0
    this.m_heldBefore = held
    for (const { place, left } of this.m_room!.seats) if (place < SLOTS) this.m_left[place] = isNews ? left : this.m_left[place]! - passed * this.lossBy(place)
  }
  /** The part of the time that a slot loses of its own, as the relay counts it (Game.count in src/net/game.ts). */
  private lossBy(slot: number): number {
    const { held, phase, seats } = this.m_room!
    const { progress } = this.m_lobby
    if (phase === 'loading') return seats[slot]!.loaded < 100 ? 1 : 0
    if (this.isLosing(slot)) return held?.reason === 'pause' || (slot === this.m_room!.me && progress.closed - progress.ran <= NEAR) ? 0 : 1
    return held !== null && held.reason !== 'pause' && held.slots.includes(slot) ? 1 : 0
  }
  /** The others go on without him, but his time runs until he is back, and then he has lost. */
  private isLosing(slot: number): boolean {
    const { seats, wait } = this.m_room!
    return seats[slot]!.isLetGo && !seats[slot]!.isOut && (wait.then === 'lost' || wait.then === 'allies')
  }
  /** How long the others still wait, and what happens then. */
  private timeOf(slot: number): string {
    const seconds = Math.max(0, Math.ceil(this.m_left[slot]! / 1000))
    if (this.isCrew()) return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}, then the others lead on`
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}, ${this.thenOf(slot)}`
  }
  /** What becomes of his army when he does not come back in time: as the host of the room has said it, and he has to have an ally who can get it. */
  private thenOf(slot: number): string {
    const { then } = this.m_room!.wait
    return THEN_SAYS[then === 'allies' && !hasLivingAlly(slot) ? 'lost' : then](this.m_room!.seats[slot]!.name)
  }

  /** Those who play shall know it. */
  /** The host has gone, or has made somebody else the host: then that one has to know it, and the others whom to ask. */
  private sayWhoHosts(old: Room): void {
    const room = this.m_room!, hostOf = ({ seats, host }: Room): Seat | undefined => seats.find(({ place }) => place === host), now = hostOf(room)
    if (!now || now.kind !== 'player' || now.id === hostOf(old)?.id) return
    this.m_partsSaid = null
    if (room.me !== room.host) this.sayOf('host', `${now.name} is the host now.`)
    else this.say(`You are the host now.${this.m_currentGame.isGameInProgress() ? ' Press Escape, then Players, for what a host can do.' : ''}`)
  }
  /** The match has gone over to another computer while it ran, or somebody else stands by, and whoever plays at these could see everything. In the words with which the room says it before the start. */
  private sayWhoRuns(old: Room): void {
    const room = this.m_room!, runner = runnerOf(room), isAnother = (name: string): boolean => old.values.get(name) !== room.values.get(name)
    if (room.phase === 'room' || room.game !== old.game || !runner) return
    if (isAnother(RUNS)) {
      if (runner.on === 'person') this.sayOf('runs', `Runs on ${runner.name}'s computer`)
      else if (runner.on === 'server') this.sayOf('runs', 'Runs on the server')
    }
    if (runner.standsBy !== '' && isAnother(STANDS_BY)) this.sayOf('stands by', standsByWords(runner.standsBy))
  }
  private sayWhoWatches(old: Room | null): void {
    if (this.isMany()) return // The list has room for it.
    const room = this.m_room!, before = new Map(old?.seats.map(({ id, place }) => [id, place]))
    // The host's friend is in none of the rows, and nobody else would tell him why.
    const isFull = room.phase === 'room' && room.me === room.host && !hasOpen(room)
    for (const { place, name, id } of room.seats) {
      if (place < SLOTS || place === room.me || (before.get(id) ?? 0) >= SLOTS) continue
      this.sayOf('watches', isFull && !before.has(id) ? `${name} can only watch: all places are taken. Open one, or choose a larger map.` : `${name} watches.`)
    }
  }

  private lookAtLine(): void {
    const isLost = this.m_lobby.isLost || this.m_isMatchLost
    if (isLost !== this.m_isLost) this.say(isLost ? 'Reconnecting' : 'Connected')
    this.m_isLost = isLost
    // The room is there, and who plays the match for all is not.
    if (!this.m_isMatchLost || this.m_lobby.isLost) this.m_matchLostAt = Infinity
    else if (this.m_matchLostAt === Infinity) this.m_matchLostAt = Clock.timeGetTime()
  }

  /** A map of the host's own goes to those who lack it. Its checksum is the name of the file. */
  private moveMap(): void {
    const { m_currentGame: game, m_lobby: lobby } = this
    const { packMap, unpackMap } = LANRoomFile
    if (!this.moveSet() || !this.movePack()) return // One file after the other, and the map can be in the pack.
    const map = game.getMap()
    const name = this.m_room!.values.get('mapCRC')
    // Everybody has that of a pack but the machine that plays for all.
    const isForMachine = this.isHosted() && this.AmIHost() && isMapOfPack(map)
    if (!name || !packMap || !unpackMap || !(isForMachine || isPathInDirectory(map, G.TheMapCache!.getUserMapDir()))) return
    if (this.m_hasMap) {
      this.m_hadMap = name
      if (!this.AmIHost() || name === this.m_offeredMap) return
      const old = this.m_offeredMap
      this.m_offeredMap = name
      packMap(map).then(bytes => lobby.offer(name, bytes, old)).catch(error => {
        console.warn(error)
        const file = map.slice(map.lastIndexOf('\\') + 1)
        this.say(error instanceof RangeError ? `${file} is too large to send. Choose another map.` : `${file} did not reach the others. Choose it once more.`)
      })
    } else if (name === this.m_hadMap) {
      // Seen once, after a match: then nobody could begin the next one, and nobody knew why. It is asked for like one that was never here.
      console.warn(`The map that came from the host is not in the list any more, and ${G.TheFileSystem!.doesFileExist(map) ? 'its file is there' : 'nor is its file there'}. It is fetched again.`)
      this.m_hadMap = this.m_wantedMap = ''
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

  /** So does his balance set. True when it is here. */
  private moveSet(): boolean {
    const { m_lobby: lobby, m_sets: sets } = this
    const word = this.m_room!.values.get('balance') ?? '', list = sets.get(word), name = `balance ${word.slice(0, 16)}`
    if (list !== undefined) {
      if (word !== '' && word !== this.m_offeredSet && this.AmIHost()) {
        lobby.offer(name, new TextEncoder().encode(list), `balance ${this.m_offeredSet.slice(0, 16)}`)
        this.m_offeredSet = word
      }
      return true
    }
    if (word !== this.m_wantedSet) {
      this.m_wantedSet = word
      this.m_isSetHere = false
      lobby.fetch(name)
    // Whether it can be is found out by doing it, and not in the middle of a game.
    } else if (!this.m_isSetHere && !this.m_currentGame.isGameInProgress() && lobby.file?.name === name && lobby.file.bytes) {
      this.m_isSetHere = true
      const list = new TextDecoder().decode(lobby.file.bytes), why = wordOfList(list) === word ? whyNot(list) : 'not sent'
      if (why === null) {
        sets.set(word, list)
        this.m_isStale = true
      } else this.say(`${nameOfWord(word)}: ${why}`)
    }
    return false
  }

  /** And the pack that it is out of, with what is seen and heard of it, and its maps. True when it is here, or none is wanted. */
  private movePack(): boolean {
    const { m_lobby: lobby } = this, { pack } = LANRoomFile, word = this.m_room!.values.get('pack') ?? '', sum = word.slice(0, 16), name = `pack ${sum}`
    if (!pack || word === '') return true
    if (pack.has(sum)) {
      if (this.AmIHost() && sum !== this.m_offeredPack) {
        const bytes = pack.bytes()
        if (bytes.length <= NET_MOST.file) lobby.offer(name, bytes, `pack ${this.m_offeredPack}`)
        this.m_offeredPack = sum
      }
      return true
    }
    const list = this.m_sets.get(this.m_room!.values.get('balance') ?? '') ?? ''
    const isHere = (coming: Promise<unknown>): void => void coming.then(() => void (this.m_isStale = true)).catch(error => this.say(`${nameOfWord(wordOfList(list))}: ${(error as Error).message}`))
    if (word !== this.m_wantedPack) {
      this.m_wantedPack = word
      this.m_isPackHere = false
      isHere(pack.get(list).then(is => {
        if (is || this.m_wantedPack !== word) return
        if (Number(word.split(' ')[1]) > NET_MOST.file) throw new Error('it does not come from its author. Open its own page once')
        lobby.fetch(name)
      }))
    } else if (!this.m_isPackHere && !this.m_currentGame.isGameInProgress() && lobby.file?.name === name && lobby.file.bytes) {
      this.m_isPackHere = true
      isHere(pack.take(lobby.file.bytes, list))
    }
    return false
  }

  // What the menus ask for.

  /** Another balance set (docs/balance.md) for the games of this room, by the host. '' is none. */
  RequestBalance(list: string): void {
    const word = wordOfList(list), mark = list === '' ? null : readChanges(list)?.pack
    this.m_sets.set(word, list)
    this.RequestGameSetting('pack', mark && LANRoomFile.pack?.has(mark.sum.slice(0, 16)) ? `${mark.sum.slice(0, 16)} ${LANRoomFile.pack.bytes().length}${LANRoomFile.pack.word()}` : '')
    this.RequestGameSetting('balance', word)
  }

  /** The side or the team in a slot. The relay takes the ready marks back. */
  RequestChoice(slot: number, name: 'side' | 'team', value: number): void { this.m_lobby.tell({ kind: 'set', place: slot, name, value: String(value) }) }
  /** A colour or a place on the map: only one may have it. */
  RequestSole(slot: number, name: 'color' | 'start', value: number): void { this.m_lobby.tell({ kind: 'set', place: slot, name, value: value < 0 ? '' : String(value) }) }

  private tellFact(place: number, name: string, value: string): void {
    const values = place === GAME ? this.m_room!.values : this.m_room!.seats.find(seat => seat.place === place)?.values
    if (values?.get(name) !== value) this.m_lobby.tell({ kind: 'set', place, name, value })
  }

  RequestSlotState(slot: number, state: SlotState): void {
    if (this.m_room!.seats[slot]!.kind === 'player') this.RequestRemoval(this.m_room!.seats[slot]!.id, false)
    const level = [...levels].find(([, of]) => of === state)?.[0]
    // Another level leaves a computer its side, color, team and place.
    if (!level || this.m_room!.seats[slot]!.kind !== 'computer') this.m_lobby.tell({ kind: 'slot', slot, becomes: level ? 'computer' : state === SlotState.SLOT_OPEN ? 'open' : 'closed' })
    if (level) this.m_lobby.tell({ kind: 'set', place: slot, name: 'level', value: level })
  }

  /** What stands in the game itself, by the host. */
  RequestGameSetting(name: 'cash' | 'limit' | typeof CREW | 'map' | 'mapOf' | 'mapCRC' | 'mapSize' | 'rules' | 'pro' | 'reach' | 'balance' | 'pack' | typeof ROOM_ON_MAP, value: string | number): void {
    if (this.m_room!.values.get(name) !== String(value)) this.m_lobby.tell({ kind: 'set', place: GAME, name, value: String(value) })
  }

  /** For all games of this room, whoever is the host. */
  FixRules(): void { this.m_lobby.tell({ kind: 'set', place: GAME, name: FIXED, value: 'rules,pro,reach,balance,pack' }) }
  areRulesFixed(): boolean { return this.m_room!.values.has(FIXED) }

  /** Whether everybody finds the room in the list, by the host. */
  RequestListing(isListed: boolean): void { this.tellFact(GAME, LISTED, isListed ? titleOfGame() : '') }
  /** The page asks already when the room has just answered, before the next round has looked at it. */
  isListed(): boolean { return (this.m_room?.values.get(LISTED) ?? '') !== '' }

  /** Whether a machine works the game out for all and tells each what he can see (docs/hosted.md), by the host. */
  RequestAntiMaphack(is: boolean): void { this.m_lobby.tell({ kind: 'set', place: GAME, name: ANTI_MAPHACK, value: is ? '1' : '' }) }
  isHosted(): boolean { return this.m_room?.values.get(ANTI_MAPHACK) === '1' }

  /** Whether a host has chosen a map here before. */
  hasSettings(): boolean { return this.m_room!.values.has('map') }

  /** So many seconds are those who watch behind the game, or null when nobody may watch, by the host. */
  RequestWatchDelay(seconds: number | null): void {
    this.m_lobby.tell({ kind: 'watch', seconds })
    const pref = new LANPreferences()
    pref.setWatchDelay(seconds)
    pref.write()
  }
  /** How long everybody waits for whoever is gone, and what happens then, by the host. Null: the usual. */
  RequestWaiting(wait: Waiting | null): void {
    this.m_lobby.tell({ kind: 'wait', wait })
    const pref = new LANPreferences()
    pref.setWaiting(wait)
    pref.write()
  }

  /** The host asks the others, or this player is ready. */
  RequestAccept(): void {
    const mine = this.mySeat()
    if (this.AmIHost()) this.tellFact(GAME, 'asked', String(atoi(this.m_room!.values.get('asked') ?? '0') + 1))
    else if (mine && this.differenceOf(mine) !== '') this.sayDifference(mine) // All the others would wait for him, and he alone can put it right.
    else this.m_lobby.ready()
  }

  RequestNameChange(name: string): void {
    this.m_lobby.tell({ kind: 'rename', name: withoutBadWords(name) })
    const pref = new LANPreferences()
    pref.set('UserName', UnicodeStringToQuotedPrintable(name))
    pref.write()
  }
  /** To an open slot. */
  RequestSlot(slot: number): void { this.m_lobby.tell({ kind: 'move', from: this.m_room!.me, to: slot }) }
  /** Out of the slot. An army of the original's for observers would see the game at once and could tell a player what it sees. */
  RequestWatch(): void {
    const { seats, me } = this.m_room!
    for (let place = SLOTS; place < SLOTS + WATCHING; ++place) if (!seats.some(seat => seat.place === place)) return this.m_lobby.tell({ kind: 'move', from: me, to: place })
  }
  /** Between two games. */
  isOpen(): boolean { return this.m_room!.phase === 'room' }
  delayOf(slot: number): number { return this.m_room!.seats[slot]!.delay }
  RequestChat(text: string, to: readonly number[] | null = null): void { this.m_lobby.tell({ kind: 'chat', to, text }) }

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

  /** Without those who are not ready, when the host has said so. Among many somebody always comes in the last seconds: he watches. */
  RequestGameStart(): void {
    this.RequestStartTime(null)
    this.m_lobby.tell({ kind: 'start', isWithout: this.m_isWithout })
  }
  /** All see how long it is until then: STARTS of src/net/protocol.ts. */
  RequestStartTime(at: number | null): void { if (at !== null || this.startTime() !== null) this.tellFact(GAME, STARTS, at === null ? '' : String(at)) }
  startTime(): number | null { return Number(this.m_room!.values.get(STARTS)) || null }
  m_isWithout = false

  RequestGameLeave(): void {
    this.writePreferences()
    LANGameOptionsMenuFile.LANbuttonPushed = true
    this.destroy()
    G.TheShell!.pop()
  }

  /** Whoever sees the match some minutes late has the map at once, and then nothing for these minutes. '' when it has begun for him. */
  private beginsLate(): string {
    const { phase } = this.m_room!
    const late = Math.max(this.getLeastLate(), this.getLate())
    if (late === 0 || phase !== 'playing' || this.isHosted() || this.m_lobby.progress.ran > 0) return ''
    const left = this.m_playsSince === 0 ? 0 : Math.ceil((this.m_playsSince - Clock.timeGetTime()) / 1000 + late)
    return `You see this match ${late / 60} min late. ${left > 0 ? `It begins in ${timeOfFrame(left * FRAMES_PER_SECOND)}.` : 'It begins soon.'}`
  }
  /** For whom the host of a room for up to eight waits before he can start. */
  getNotReady(): string[] {
    if (!this.m_room) return [] // The relay has answered, and the menu is not there yet.
    const { seats, phase, me, main } = this.m_room
    if (!this.AmIHost() || phase !== 'room' || main || this.isMany()) return [] // Beside another room it begins by itself.
    return seats.filter(({ place, kind, isReady, isHere, isBeside }) => place < SLOTS && place !== me && kind === 'player' && !isBeside && !(isReady && isHere)).map(({ name }) => name)
  }
  /** He looks at the score, and for the others the match may still go on: nothing of it waits for him any more. */
  hasLeft(): boolean { return this.m_currentGame.isGameInProgress() && G.TheNetwork === null }
  /** What this player's army does without him, or for how long he may still come back, or ''. */
  getWithout(): string {
    const { me } = this.m_room!
    // The line in the chat goes after some seconds, and the picture stands for as long as it takes.
    if (Clock.timeGetTime() - this.m_matchLostAt > SERVER_GONE) return `${WITHOUT_SERVER}${this.mayRule() ? ' To give it up press Escape, then End match.' : ''}`
    if (this.m_isLost) return 'Reconnecting'
    if (this.hasLeft()) return ''
    const { held, game } = this.m_room!, late = this.beginsLate()
    if (held?.reason === 'pause' && game === this.m_lobby.setup?.game) return this.sayPause()
    if (late !== '') return late
    if (me < SLOTS && this.isLosing(me)) return `${this.GetMyName()}  ${this.timeOf(me)}`
    return this.m_without ? (this.isCrew() ? CREW_WITHOUT : WITHOUT)[this.m_without] : ''
  }
  /** For whom the clock stands still. The original has a window for it in the middle of the picture, whose button to leave the game lies under the mouse of whoever is fighting. Here the page says it at the edge (src/browser/page/room.ts). */
  getGone(): readonly Gone[] { return this.m_gone }
  /** This player's machine does not keep up. The others notice nothing of it, and read nothing. */
  isSlow(): boolean {
    const { slow, me } = this.m_room!, mine = this.mySeat()
    return mine !== undefined && me < SLOTS && !mine.isOut && !this.m_isLost && !this.looksOn() && slow.includes(me)
  }
  /** For as long as it lasts, for all who are there and for whoever looks at somebody's screen. */
  private sayPause(): string {
    const { seats, host, me } = this.m_room!, seconds = Math.ceil(this.m_pauseLeft / 1000), isMany = this.isMatchOfMany()
    return [
      isMany ? `Paused by ${seats.find(({ place }) => place === host)?.name}.` : 'Paused.', seconds > 0 && timeOfFrame(seconds * FRAMES_PER_SECOND), (isMany ? me === host : me < SLOTS) && 'Shift P to go on.',
    ].filter(Boolean).join(' ')
  }
  /** More play in it than the original knows. */
  private isMatchOfMany(): boolean {
    return (this.m_lobby.setup?.seats ?? []).filter(({ place, kind }) => place < SLOTS && kind === 'player').length > USUAL_SLOTS
  }
  /** The clock stands still when all have asked for it, and goes on when all have taken it back. */
  TogglePause(): void {
    const isAsked = this.mySeat()?.asksPause ?? false
    const { me, host, held } = this.m_room!
    // Where more than eight play the host alone has a pause, also when he only watches.
    if (this.isMatchOfMany()) return void (me === host && this.m_lobby.tell({ kind: 'pause', is: held?.reason !== 'pause' }))
    if (me < SLOTS) this.m_lobby.tell({ kind: 'pause', is: !isAsked })
  }
  /** It happens when more than half of the others want it. */
  RequestGoOnWithout(slot: number): void { if (!this.m_isLost) this.m_lobby.tell({ kind: 'without', slot, is: true }) }
  /** What cannot be taken back is for the one whose room it is, and the relay asks once more. */
  mayRule(): boolean { return this.m_room !== null && this.m_room.me === this.m_room.host }
  /** Of those who play more than half are gone at once: nobody waits for that many. */
  isDown(): boolean {
    const playing = this.m_room!.seats.filter(({ place, kind, isOut, isBeside }) => place < SLOTS && kind === 'player' && !isOut && !isBeside)
    return playing.length > 2 && playing.filter(({ isHere }) => !isHere).length * 2 > playing.length
  }
  // Whoever comes late: docs/multiplayer.md

  /** He is asked once, and as long as he has not chosen the armies that he can have are looked at again. And the host's page says what its computers have, where no machine does. */
  private lookForArmies(old: Room | null, room: Room): void {
    const now = Clock.timeGetTime(), isCrew = crewOf(room) !== null, isOn = room.phase === 'playing' && (isCrew || letsLatecomersPlay(room.values, slotsIn(room))) && !room.main
    if (!old && isOn && room.me >= SLOTS) this.m_mayCome = room.game
    if (isOn && this.m_mayCome === room.game && room.me >= SLOTS && now - this.m_askedAt > OFFERS) {
      this.m_askedAt = now
      this.m_lobby.tell({ kind: 'armies' })
    }
    const [free] = isOn && isCrew && this.m_mayCome === room.game && room.me >= SLOTS && this.m_wants === null ? this.m_lobby.armies ?? [] : []
    if (free) this.RequestArmy(free.slot)
    if (!isOn || isCrew || !this.AmIHost() || this.isHosted() || !G.TheNetwork?.isInGame() || now - this.m_countedArmiesAt < OFFERS) return
    this.m_countedArmiesAt = now
    const armies: Army[] = [], strengths = LANRoomFile.strengths?.() ?? []
    if (strengths.length === 0) return
    for (const { place, kind } of room.seats) {
      if (place >= SLOTS || kind !== 'computer') continue
      const player = playerIn(place)
      const side = this.m_currentGame.getConstSlot(place)!.getPlayerTemplate()
      if (player && side >= 0) armies.push({ slot: place, side, ...strengths[player.getPlayerIndex()]! })
    }
    this.m_lobby.tell({ kind: 'counts', game: room.game, armies })
  }
  /** Null: there is nothing to choose, or he has chosen. */
  getOffers(): readonly Offer[] | null {
    const { armies } = this.m_lobby
    if (!this.m_room || this.isCrew() || this.m_mayCome !== this.m_room.game || this.m_room.phase === 'room' || this.m_room.me < SLOTS || !armies || armies.length === 0) return null
    return armies.map(({ slot, side, units }) => ({ slot, units, name: G.ThePlayerTemplateStore!.getNthPlayerTemplate(side)?.getDisplayName() ?? '' }))
  }
  /** The army in this slot, or null: he watches. */
  RequestArmy(slot: number | null): void {
    if (slot === null) this.m_mayCome = -1
    else if (this.m_room!.phase !== 'room') {
      this.m_lobby.takeArmy(slot)
      this.m_wants = slot
      this.m_askedAt = Clock.timeGetTime()
    }
  }
  /** Whether whoever comes late can have one, by the host. */
  RequestLatecomers(are: boolean): void { this.tellFact(GAME, LATECOMERS, are ? '1' : '0') }
  letsLatecomersPlay(): boolean { return this.m_room !== null && letsLatecomersPlay(this.m_room.values, slotsIn(this.m_room)) }

  // Beside a large match: docs/multiplayer.md

  private hasArmy(): boolean {
    return this.m_currentGame.isGameInProgress() && (G.TheNetwork?.isInGame() ?? false) && G.TheNetwork!.getLocalPlayerID() >= 0 && (G.ThePlayerList?.getLocalPlayer()?.isPlayerActive() ?? false)
  }
  /** Null: he still plays, nobody fights any more, or the host wants no matches beside this one. */
  getOut(): Out | null {
    const { beside = null, main = null, seats = [], me = 0 } = this.m_room ?? {}
    if (this.isCrew() || (beside === null && !main?.isPlaying) || !this.looksOn() || (G.TheVictoryConditions as VictoryConditions).m_singleAllianceRemaining) return null
    const isBeaten = ({ place, isOut }: Seat): boolean => isOut || G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(playerIn(place))
    const own = me < SLOTS ? playerIn(me)?.getScoreKeeper() : undefined, sum = (list: Int32Array): number => list.reduce((sum, count) => sum + count, 0)
    const score = own && { destroyed: sum(own.m_totalUnitsDestroyed), razed: sum(own.m_totalBuildingsDestroyed), lost: own.m_totalUnitsLost, earned: own.m_totalMoneyEarned }
    return {
      hasLost: me < SLOTS, time: this.m_livedUntil > FRAMES_PER_SECOND ? timeOfFrame(this.m_livedUntil) : '', score: score && Object.values(score).some(count => count > 0) ? score : null,
      others: seats.filter(seat => seat.kind === 'player' && seat.place !== me && (seat.isBeside || (seat.isHere && seat.place < SLOTS && isBeaten(seat)))).length,
    }
  }
  getBeside(): Beside | null {
    if (!this.m_room) return null
    const { main, phase, values, me, host } = this.m_room
    // Whoever still looks at the score is not taken away from it.
    return main && { main, isPlaying: phase !== 'room' || this.m_currentGame.isGameInProgress(), starts: startsIn(values), isHost: me === host, isNeeded: main.needs.includes(me), computers: spareOf(this.m_room) }
  }
  /** He goes to another match beside this one. The answer comes into the lobby. */
  RequestAside(): void { this.m_lobby.tell({ kind: 'aside' }) }
  /** And back to the first room. */
  RequestReturn(): void {
    const { main } = this.m_room!
    if (!main) return
    this.m_lobby.quit()
    this.goTo(main.code, main.isMany)
  }
  /** The page begins anew there, and this engine ends. */
  private goTo(code: string, isForMany: boolean | null): void {
    const { onOtherRoom } = LANRoomFile
    LANRoomFile.onOtherRoom = null
    onOtherRoom?.(code, isForMany)
  }
  /** Whether there are matches beside this room, by the host. */
  RequestBesides(are: boolean): void { this.m_lobby.tell({ kind: 'besides', are }) }
  RequestSpare(computers: Spare): void { this.m_lobby.tell({ kind: 'set', place: GAME, name: SPARE, value: computers || 'none' }) }

  /** Beside a large match nobody looks for a map: the host's page takes one for as many as they are, until he has chosen one himself, and puts computers into what is free on it when he wants that. */
  private fitMap(): void {
    const now = Clock.timeGetTime()
    if (now - this.m_fitAt < FITS) return
    this.m_fitAt = now
    const { seats, values } = this.m_room!, computers = seats.filter(({ kind }) => kind === 'computer'), people = seats.filter(isPlayer).length, maps = G.TheMapCache!
    const isManaged = values.has(SPARE), level = spareOf(this.m_room!), need = Math.max(2, people + (isManaged ? 0 : computers.length))
    const map = this.m_currentGame.getMap(), has = maps.findMap(map)?.m_numStarts ?? 0
    const slots = slotsIn(this.m_room!), isOut = isStopped(values), fitting = mapsFor(this.isMany() ? slots : need).filter(it => !isOut || it !== map), room = Math.min(slots, has)
    if (!values.has('map') || isOut || room < need || (map === this.m_fitting && !fitting.includes(map) && fitting.length > 0)) {
      this.m_fitting = fitting[Math.floor(Math.random() * fitting.length)] ?? map
      return this.RequestMap(this.m_fitting, slots)
    }
    this.RequestGameSetting(ROOM_ON_MAP, room)
    if (!isManaged) return
    const wanted = level === '' ? 0 : Math.max(0, room - people)
    const free = seats.filter(({ place, kind }) => place < SLOTS && kind === 'open')
    for (const { place } of computers.slice(wanted)) this.m_lobby.tell({ kind: 'slot', slot: place, becomes: 'open' })
    for (const { place, values } of computers.slice(0, wanted)) if (values.get('level') !== level) this.m_lobby.tell({ kind: 'set', place, name: 'level', value: level })
    for (const { place } of free.slice(0, Math.max(0, wanted - computers.length))) {
      this.m_lobby.tell({ kind: 'slot', slot: place, becomes: 'computer' })
      this.m_lobby.tell({ kind: 'set', place, name: 'level', value: level })
    }
  }

  /** This player sees the whole map and has nothing to do there any more. */
  looksOn(): boolean {
    if (!this.m_currentGame.isGameInProgress() || !G.TheNetwork?.isInGame()) return false
    return G.TheNetwork.getLocalPlayerID() < 0 || !(G.ThePlayerList?.getLocalPlayer()?.isPlayerActive() ?? true)
  }
  /** Whether the rest of the game can come to him some minutes later: an engine that cannot take a state would have to play all of it again. */
  canLookOn(): boolean { return PlayedBy.engine !== '' && this.looksOn() }
  /** So many seconds later than it happens he sees it by his own wish. */
  getLate(): number { return this.m_looksOn === this.m_setup?.game ? this.m_late : 0 }
  /** Nobody who looks on sees it sooner than this, in seconds: the host says so for those who only watch, and where a machine plays also for whoever has lost. There nobody has a wish of his own. */
  getLeastLate(): number { return this.isHosted() || this.m_room!.me >= SLOTS ? this.m_room!.watch ?? 0 : 0 }
  /** The game goes on from an earlier moment, by the host. */
  RequestGoBack(): void {
    const { game, back } = this.m_room!
    if (back !== null) this.m_lobby.tell({ kind: 'back', game, frame: back })
  }
  /** All see the score. */
  RequestEnd(): void { this.m_lobby.tell({ kind: 'end', game: this.m_room!.game }) }
  /** Somebody else is the host from now on, and this player stands in for him. */
  /** The match as it is now becomes a file for the host, and comes to LANRoomFile.onBattle. */
  RequestSave(): void { this.m_lobby.tell({ kind: 'save', game: this.m_room!.game }) }
  /** The next match of this room is the one in this file, by the host. */
  RequestBattle(bytes: Uint8Array): void {
    const battle = fromFile(bytes)
    if (battle === 'other') return this.say('This file is no saved battle.')
    // Of the one who was the host then. Guests of a match that a machine plays may have another browser.
    if (battle === 'version' || battle.room.seats.find(({ place }) => place === battle.room.host)?.values.get('program') !== ownProgram()) return this.say('This battle was saved with another version of the game. Only that version can open it.')
    const word = wordOf(bytes, battle.seconds)
    this.m_lobby.offer(fileOfBattle(word), bytes)
    this.m_lobby.tell({ kind: 'set', place: GAME, name: BATTLE, value: word })
  }
  /** It is not played after all. */
  RequestNoBattle(): void { this.m_lobby.tell({ kind: 'set', place: GAME, name: BATTLE, value: '' }) }
  private lookForBattle(): void {
    const { file } = this.m_lobby
    if (file?.name !== BATTLE || !file.bytes || file === this.m_battle) return
    this.m_battle = file
    const battle = fromFile(file.bytes)
    if (typeof battle !== 'string') LANRoomFile.onBattle?.(file.bytes, battle.seconds)
  }
  /** Who asks for the place of somebody who is missing is he, or not. */
  RequestAnswer(id: number, is: boolean): void { this.m_lobby.tell({ kind: 'answer', id, is }) }
  RequestHost(id: number): void { this.m_lobby.tell({ kind: 'host', id }) }
  /** This player has lost, and wants to see the rest so many seconds later than it happens. */
  RequestLookOn(seconds: number): void {
    this.m_looksOn = this.m_setup!.game
    this.m_late = seconds
    this.m_lobby.lookOn(seconds)
  }
  /** Nobody new comes in any more. */
  RequestLock(isLocked: boolean): void { this.m_lobby.tell({ kind: 'lock', is: isLocked }) }
  /** The address of the window of a stream, which shows the match so many seconds later. */
  RequestStream(late: number): void { this.m_lobby.tell({ kind: 'stream', late }) }
  /** Another link, and the old one is dead. */
  RequestRenewal(): void { this.m_lobby.tell({ kind: 'renew' }) }
  /** He has another name for everybody, and cannot take it back. */
  RequestHideName(id: number): void { this.m_lobby.tell({ kind: 'hide', id }) }
  RequestRemoval(id: number, isForGood: boolean): void { this.m_lobby.tell({ kind: 'remove', id, isForGood }) }
  /** Of one, or with 0 of all. */
  RequestMute(id: number, isMuted: boolean): void { this.m_lobby.tell({ kind: 'mute', id, is: isMuted }) }
  QuitGame(): void { G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA) }

  private mySeat(): Seat | undefined { return this.m_room!.seats.find(({ place }) => place === this.m_room!.me) }

  /** adjust the slots in the game to open or closed, depending on the players in there now and the number of players the map can hold. */
  private adjustSlotsForMap(md: MapMetaData): void {
    const seats = this.m_room!.seats.filter(({ place }) => place < ROWS)
    let numPlayerSlots = seats.filter(({ kind }) => kind === 'player' || kind === 'computer').length
    for (const { place, kind } of seats) {
      if (kind !== 'open' && kind !== 'closed') continue
      // we have room for more players, if this slot is unoccupied, set it to open. Else we don't have any more room, set this slot to closed.
      const wanted = numPlayerSlots < md.m_numPlayers ? 'open' : 'closed'
      if (wanted === 'open') ++numPlayerSlots
      if (wanted !== kind) this.m_lobby.tell({ kind: 'slot', slot: place, becomes: wanted })
    }
  }

  /** Whether more than eight can play here. Then the page has the list of them (src/browser/page/manyroom.ts), everybody has his color and his place by his number, and the game is Optimized. */
  isMany(): boolean { return this.m_room !== null && slotsIn(this.m_room) > ROWS }
  getRoom(): Room | null { return this.m_room }
  /** All slots in which nobody sits, by the host. */
  RequestFill(becomes: 'open' | 'computer', level = ''): void { this.m_lobby.tell({ kind: 'fill', becomes, level }) }

  /** Another map, by the host. `most`: so many can play there, or as many as it has starts. */
  RequestMap(map: string, most = Infinity): void {
    const md = G.TheMapCache!.findMap(map)
    if (!md) return
    const pref = new LANPreferences()
    pref.setPreferredSeats(most)
    pref.write()
    this.RequestGameSetting('mapCRC', sumOfMap(map))
    this.RequestGameSetting('mapSize', md.m_filesize)
    this.RequestGameSetting('mapOf', isMapOfPack(map) ? 'pack' : '')
    this.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(map))
    // reset the start positions. Each player does it for himself.
    for (const { place, kind, values } of this.m_room!.seats) if (kind === 'computer' && values.get('start')) this.RequestSole(place, 'start', -1)
    const canBeMany = !RTS.GENERALS && (LANRoomFile.hasRoomForMany || this.isHosted())
    const count = canBeMany ? Math.min(md.m_numStarts, most) : ROWS, slots = slotsIn(this.m_room!)
    if (this.teams() > 0) this.RequestTeams(count > ROWS ? this.teams() : 0, map)
    if (Math.max(count, ROWS) !== slots) this.m_lobby.tell({ kind: 'slots', count: Math.max(count, USUAL_SLOTS) })
    if (this.m_room!.main) return // Who comes there next needs a free slot, and then a larger map.
    if (count <= ROWS) return this.adjustSlotsForMap(md)
    for (const { place, kind } of this.m_room!.seats) if (kind === 'closed') this.m_lobby.tell({ kind: 'slot', slot: place, becomes: 'open' })
  }

  /** How many teams there are in a room for many. 0: everybody plays for himself. */
  teams(): number { return new Set((this.m_room!.values.get(TEAMS) || '').split(',').filter(team => team !== '')).size }
  /** Nobody chooses one: it goes by the place, so that those who belong together stand together. Whoever wants to be with somebody sits down near him. */
  RequestTeams(teams: number, map = this.m_currentGame.getMap()): void {
    this.m_lobby.tell({ kind: 'set', place: GAME, name: TEAMS, value: teams > 1 ? teamsOfMap(map, teams).join() : '' })
  }

  /** What the host's page says in a room for many: only Optimized has room for them, and which color each place of the map has, neighbours as unlike as can be. */
  private dealOut(): void {
    this.RequestGameSetting('rules', RULES_LARGE_BATTLES)
    const { m_currentGame: game } = this, map = game.getMap(), md = G.TheMapCache!.findMap(map), { TheMultiplayerSettings } = G
    if (!md || !this.m_hasMap || MAX_SLOTS === ROWS) return
    if (this.m_dealt.map !== map) {
      const places = Array.from({ length: md.m_numPlayers }, (_, i) => md.m_waypoints.get(`Player_${i + 1}_Start`)!)
      this.m_dealt = { map, colors: colourEach(places, Array.from({ length: TheMultiplayerSettings!.getNumColors() }, (_, i) => TheMultiplayerSettings!.getColor(i)!.getColor() & 0xffffff)).join() }
    }
    this.tellFact(GAME, COLORS, this.m_dealt.colors)
  }
  private m_dealt = { map: '', colors: '' }

  /** What this program says of itself. An older one that does not know a rule of the room would play another game, so it is none that can play here. */
  tellProgram(): void {
    const { me, values } = this.m_room!
    this.tellFact(me, 'program', readProRules(values.get('pro') ?? '') === null ? '?' : ownProgram(PlayedBy.leavesRooms && !this.isMany() ? '' : undefined))
  }

  // What the room says.

  OnGameJoin(): void {
    this.tellProgram()
    this.tellFact(this.m_room!.me, 'files', ownFiles())
    leaveMenu(true)
    G.TheShell!.push('Menus/LanGameOptionsMenu.wnd')
  }

  /** The room is gone, or there is none, or this player is no longer in it. */
  OnClosed(reason = ''): void {
    const { closed } = this.m_lobby
    const wasShown = this.m_isShown
    if (closed === 'seated' && this.m_room) return this.goTo(this.m_room.code, this.isMany())
    // Beside the first room there is always one to go back to.
    if (LANRoomFile.main !== '' && closed !== 'elsewhere') return this.goTo(LANRoomFile.main, this.m_room?.main?.isMany ?? null)
    LANRoomFile.reason = reason || (closed && OWN_REASONS[closed]) || (closed === 'full' ? 'LAN:ErrorGameFull' : 'LAN:ErrorGameGone')
    if (closed === 'busy') LANRoomFile.onFull?.()
    if (this.m_currentGame.isGameInProgress()) {
      // Behind the game comes its score, and then the menu, which sees that the room is gone.
      if (!this.m_isOver && G.TheNetwork) this.QuitGame()
      this.m_isOver = true
      return
    }
    this.destroy()
    destroyLanMapSelectLayout()
    if (LANGameOptionsMenuFile.parentLanGameOptions) {
      LANGameOptionsMenuFile.LANbuttonPushed = true
      G.TheShell!.pop()
    } else if (!wasShown) leaveMenu(false)
    sayWhyClosed()
  }

  /** Makes the game out of what the room says, the same on each machine. */
  private fillGame(room: Room): void {
    const { seats, values, host } = room
    const { m_currentGame: game } = this
    const { me } = this.m_room!, slots = slotsIn(room), deal = dealt(slots, values)
    if (deal) G.TheMultiplayerSettings!.addColorsForMany()
    else if (MAX_SLOTS > ROWS) G.TheMultiplayerSettings!.dropColorsForMany()
    game.m_hostSlot = host
    game.m_amIHost = me === host
    game.setLocalIP(me < SLOTS ? me + 1 : 0)

    const map = G.TheGameState!.portableMapPathToRealMapPath(values.get('map') ?? '')
    if (map !== game.getMap() && !G.TheMapCache!.findMap(map)) G.TheMapCache!.updateCache()
    const places = G.TheMapCache!.findMap(map)?.m_numPlayers ?? MAX_SLOTS
    const templates = G.ThePlayerTemplateStore!.getPlayerTemplateCount()
    for (let i = 0; i < MAX_SLOTS; ++i) {
      const slot = new GameSlot()
      if (i >= slots) {
        slot.setState(SlotState.SLOT_CLOSED)
        game.getSlot(i)!.set(slot)
        continue
      }
      const seat = seats[i]!
      const { name, isReady, isHere, isBeside, values } = seat, own = deal?.(i)
      slot.setState(stateOf(seat), name, i + 1)
      if (slot.isOccupied()) {
        const side = numberOf(values.get('side'), 0, templates)
        slot.setPlayerTemplate(canStartWith(game, side) ? side : PLAYERTEMPLATE_RANDOM)
        slot.setColor(numberOf(own ? String(own.color) : values.get('color'), 0, G.TheMultiplayerSettings!.getNumColors()))
        slot.setTeamNumber(numberOf(own ? String(own.team) : values.get('team'), 0, MAX_SLOTS / 2))
        slot.setStartPos(numberOf(own ? String(own.start) : values.get('start'), 0, places))
      }
      if ((isReady && isHere) || isBeside || i === host) slot.setAccept()
      game.getSlot(i)!.set(slot)
    }

    // Generals has neither of the two in its menu.
    if (!RTS.GENERALS) {
      const cash = new Money()
      cash.deposit(strtoul(values.get('cash') ?? '0'), false)
      game.setStartingCash(cash)
      game.setSuperweaponRestriction(atoi(values.get('limit') ?? '0'))
    }
    game.setRules(rulesOf(room))
    game.setEngine(rustOf(room))
    const proRules = values.get('pro') ?? ''
    game.setProRules(readProRules(proRules) === null ? '' : proRules)
    game.setReach(withinReach(atoi(values.get('reach') ?? '')))
    game.setMap(map)
    game.setMapSize(strtoul(values.get('mapSize') ?? '0'))
    game.setMapCRC(strtoul(values.get('mapCRC') ?? '0'))
    const list = this.m_sets.get(values.get('balance') ?? ''), crew = crewOf(room)
    game.setBalance(crew ? '' : list ?? '') // Who plays a mission alone plays it without the rules of its pack too.
    // A mission of a pack wants that pack: the room hands it over, and lays its maps (story.ts).
    this.m_hasMap = (!crew || mapOfCrewMission(crew) !== '') && values.has('mapCRC') && sumOfMap(map) === values.get('mapCRC') && list !== undefined && (!values.get('pack') || !LANRoomFile.pack || LANRoomFile.pack.has(values.get('pack')!.slice(0, 16)))
    for (let i = 0; i < Math.min(MAX_SLOTS, slots); ++i) game.getSlot(i)!.setMapAvailability(i === me ? this.m_hasMap : seats[i]!.isBeside || seats[i]!.values.get('has') === neededOf(values))
  }

  /** What differs from the host's: a word for how the program works out the rules of this room, or for the files with the rules. */
  private differenceOf({ kind, place, values }: Seat): Difference {
    const { seats, host } = this.m_room!, rules = rulesOf(this.m_room!)
    const other = seats.find(({ place }) => place === host)?.values
    if (kind !== 'player' || !other?.has('files') || !values.has('files')) return ''
    const his = programOf({ values }, rules), hosts = programOf({ values: other }, rules)
    if (this.isMany() && !this.isHosted() && place < SLOTS && values.has('program') && his.rust === '') return 'browser'
    return his.number !== hosts.number || (his.rust !== '' && hosts.rust !== '' && his.rust !== hosts.rust) ? 'version' : values.get('files') !== other.get('files') ? 'files' : ''
  }

  /** Before the game: who has not the engine in Rust, as in an old browser, and what comes of it for the others. Nothing where nobody has it, or where another machine plays for all. */
  private sayEngines(): void {
    if (this.isMany()) return // There it is no choice: differenceOf.
    const room = this.m_room!, isRust = rustOf(room) !== ''
    const programs = room.seats.filter(({ kind, values }) => kind === 'player' && values.has('program')).map(seat => ({ seat, ...programOf(seat, rulesOf(room)) }))
    const host = programs.find(({ seat }) => seat.place === room.host), hasAny = !this.isHosted() && programs.some(({ rust }) => rust !== '')
    const lacking = new Map(programs.filter(({ seat, number, rust }) => hasAny && rust === '' && number === host?.number && (isPlayer(seat) || isRust)).map(({ seat }) => [seat.place, seat.name]))
    for (const [place, name] of lacking) {
      if (this.m_lacking.get(place) === name) continue
      this.sayOf('engine', `${name} has only the older engine, ${place < SLOTS ? 'so this room plays with it. It is slower in large battles.' : 'and cannot watch the games of this room.'}`)
    }
    this.m_lacking = lacking
  }

  /** Whether all play the same program with the same files. Without those who are not ready it is enough when the others do. */
  isSame(): boolean { return this.m_room!.seats.every(seat => this.differenceOf(seat) === '' || (this.m_isWithout && !seat.isReady && seat.place !== this.m_room!.host)) }
  /** Until it is put right the host cannot start, so the line says what it is and not only that there is something. */
  private sayDifference(seat: Seat): void {
    const difference = this.differenceOf(seat)
    if (difference === 'browser') this.sayOf('difference', `${seat.name} needs a newer browser for more than ${ROWS} players.${this.AmIHost() ? ` Start without them, or choose ${ROWS} players.` : ''}`)
    // Which of the two is the older one nobody knows: the host may have left his open since yesterday.
    else if (difference === 'version' && seat.place === this.m_room!.me) this.sayOf('difference', 'Your page is another version than the one of the host, so the game cannot start. Load it again, and if that does not help the host has to.')
    else if (difference !== '') this.sayOf('difference', difference === 'files' ? `${seat.name} has a mod or an old version. Everybody needs the plain ${RTS.GENERALS ? 'Generals 1.08' : 'Zero Hour 1.04'}.` : `${seat.name} has another version of this page. It has to be loaded again there.`)
  }
  /** With this map the engines of most have stopped, twice. Whether that was said, and nobody can begin. */
  isStopped(): boolean {
    const { values } = this.m_room!
    if (!isStopped(values)) return false
    const map = this.m_currentGame.getMap(), name = G.TheMapCache!.findMap(map)?.m_displayName || map.slice(map.lastIndexOf('\\') + 1)
    this.say(`The map "${name}"${values.get('pack') ? ' with this pack' : ''} has stopped the game twice, so it cannot be played here.${this.AmIHost() ? ' Choose another one.' : ''}`)
    return true
  }
  sayDifferences(): void {
    for (const seat of this.m_room!.seats) this.sayDifference(seat)
  }

  OnGameOptions(old: Room | null = null): void {
    const { m_currentGame: game } = this
    const { seats, values, me, host, phase } = this.m_room!
    // How far somebody's line is changes all the time, and an open list of the menu would close.
    const shown = JSON.stringify([me, host, phase, [...values], seats.map(({ place, kind, name, isReady, isHere, isBeside, values }) => [place, kind, name, isReady && isHere, isBeside, ...values])])
    if (old && shown === this.m_shown && !this.m_isStale) return
    this.m_shown = shown
    this.fillGame(this.m_room!)
    if (this.AmIHost() && phase === 'room' && this.isMany()) this.dealOut()
    const other = RTS.GENERALS ? 'generals' : LANRoomFile.hasMod ? 'mod' : ''
    if (this.AmIHost() && other !== (values.get(OTHER_GAME) ?? '')) this.tellFact(GAME, OTHER_GAME, other)

    // The places on another map are others.
    if (old?.values.has('map') && old.values.get('map') !== values.get('map') && me < SLOTS && this.mySeat()!.values.get('start')) this.RequestSole(me, 'start', -1)
    if (old && old.values.get('pro') !== values.get('pro')) this.tellProgram()
    if (me < SLOTS && values.has('mapCRC')) this.tellFact(me, 'has', this.m_hasMap ? neededOf(values) : '')
    if (me < SLOTS && !this.mySeat()!.values.has('side')) {
      const pref = new LANPreferences()
      this.RequestChoice(me, 'side', Math.max(PLAYERTEMPLATE_RANDOM, pref.getPreferredFaction()))
      if (!this.isMany()) this.RequestSole(me, 'color', pref.getPreferredColor())
    }
    const playersIn = (room: Room): number => room.seats.filter(({ kind, place }) => kind === 'player' && place < SLOTS).length
    const isReady = playersIn(old ?? this.m_room!) === playersIn(this.m_room!) && seats.every(({ kind, isReady, isHere, isBeside, place }) => kind !== 'player' || (isReady && isHere) || isBeside || place >= SLOTS || place === me)
    const isWithout = this.m_isWithout && this.m_gameStartTime !== 0
    if (this.AmIHost() && phase === 'room' && !isReady && !isWithout) {
      const why = this.m_gameStartTime !== 0 && old ? whyStopped(old, this.m_room!) : ''
      if (why !== '') this.say(`${why} Press Play Game again.`)
      this.ResetGameStartTimer()
      LANEnableStartButton(true) // Also when the relay did not begin, since somebody was no longer ready.
    }
    const files = this.mySeat()!.values.get('files'), { onOtherFiles } = LANRoomFile
    if (onOtherFiles && phase === 'room' && files && seats.some(({ kind, values }) => kind === 'player' && values.has('files') && values.get('files') !== files)) onOtherFiles(this.m_room!.code)
    if (!old && LANRoomFile.note !== '') this.say(LANRoomFile.note)
    if (phase === 'room' && !(old?.phase === 'room' && isStopped(old.values))) this.isStopped()
    if (old) {
      for (const seat of seats) {
        const before = old.seats.find(({ place }) => place === seat.place)
        if (seat.values.has('files') && !before?.values.has('files')) this.sayDifference(seat)
      }
      if (values.get('asked') !== old.values.get('asked') && !this.AmIHost()) this.sayOf('asked', G.TheGameText!.fetch('GUI:HostWantsToStart'))
      if (values.get('timer') && values.get('timer') !== old.values.get('timer')) this.OnGameStartTimer(atoi(values.get('timer')!))
    }

    this.m_hasEnginesToSay = true
    if (!old && phase === 'room' && me >= SLOTS && !hasPlaceFor(this.m_room!)) this.say('All places are taken, so you watch. The host can open another one.')
    if (hasPlaceFor(this.m_room!) && !(old && (old.me < SLOTS || hasPlaceFor(old)))) this.say(this.isMany() ? 'A place is free. Press Play to take it.' : 'A place is free. To play, open its list and choose your name.')

    lanUpdateSlotList()
    updateGameOptions()
    startWhenMapIsThere()
  }

  OnGameStartTimer(seconds: number): void {
    this.say(format(G.TheGameText!.fetch(seconds === 1 ? 'LAN:GameStartTimerSingular' : 'LAN:GameStartTimerPlural'), seconds))
  }

  private writePreferences(): void {
    const { m_currentGame: game } = this
    const slot = game.getSlot(game.getLocalSlotNum())
    const pref = new LANPreferences()
    if (slot) {
      pref.set('PlayerTemplate', format('%d', slot.getPlayerTemplate()))
      pref.set('Color', format('%d', slot.getColor()))
    }
    if (game.amIHost() && !this.isCrew()) {
      pref.set('Map', AsciiStringToQuotedPrintable(game.getMap()))
      pref.setSuperweaponRestricted(game.getSuperweaponRestriction() > 0)
      pref.setStartingCash(game.getStartingCash())
      if (!this.isMany()) pref.setRules(game.getRules())
      pref.setProRules(game.getProRules())
      pref.setReach(game.getReach())
    }
    pref.write()
  }

  /** `setup` is what the room was when the game began, also for somebody who comes later. */
  OnGameStart(setup: Room): void {
    const { m_currentGame: game } = this
    this.m_setup = setup
    // A mission is won and lost by its own scripts.
    this.m_end = crewOf(setup) ? null : new MatchEnd(setup.game, this.m_end && setup.back !== null ? { end: this.m_end, frame: setup.back } : null)
    this.fillGame(setup)
    this.writePreferences()
    game.setSeed(setup.seed)
    this.m_goesOnFrom = setup.back
    const isOut = this.m_looksOn === setup.game || (this.mySeat()?.isOut ?? false)
    const { me, seats } = this.m_room!, hasCome = me < SLOTS && setup.seats[me]?.kind !== 'player'
    const crew = crewOf(setup), slot = isOut || me >= SLOTS ? -1 : me
    if (crew) this.startCrew(slot, crew)
    else startNetworkGame(game, slot, this.m_lobby)
    this.m_without = hasCome && seats[me]!.isLetGo ? 'computer' : null
    this.m_hasCome.clear()
    G.TheNetwork!.isItsGame = () => this.m_lobby.setup === setup
    G.TheNetwork!.onEvent = event => this.OnEvent(event)
    G.TheNetwork!.onChange = change => this.OnChange(change)
    LANRoomFile.onBegin?.(game)
  }

  private startCrew(slot: number, mission: CrewMission): void {
    startCrewGame(this.m_currentGame, slot, this.m_lobby, mission)
    G.TheCrew!.isHost = () => this.mayRule()
    G.TheCrew!.onRead = (seat, read, of) => void (read < of && this.say(`${this.nameIn(seat)} has read it: ${read} of ${of}.`))
  }
  /** Whether all in the room lead one army through a mission, or are about to. */
  isCrew(): boolean { return this.crew() !== null }
  /** Which one: of the game that runs, or else of the next. */
  crew(): CrewMission | null {
    const room = this.m_currentGame.isGameInProgress() ? this.m_setup : this.m_room
    return room && crewOf(room)
  }
  private nameIn(slot: number): string { return this.m_currentGame.getConstSlot(slot)?.getName() ?? '' }
  /** By the host: all lead one army through this mission, or null: a match as ever. */
  RequestCrew(mission: CrewMission | null, rules = this.isCrew() ? rulesOf(this.m_room!) : RULES_ORIGINAL): void {
    const pref = new LANPreferences(), { seats, values } = this.m_room!
    if (!mission) {
      if (!this.isCrew()) return
      this.RequestGameSetting(CREW, '')
      this.RequestGameSetting('rules', pref.getRules())
      this.m_lobby.tell({ kind: 'wait', wait: pref.getWaiting() })
      for (const { place, kind } of seats) if (kind === 'closed' && place < ROWS) this.m_lobby.tell({ kind: 'slot', slot: place, becomes: 'open' })
      return this.RequestMap(pref.getPreferredMap(), pref.getPreferredSeats())
    }
    const map = toLower(mapOfCrewMission(mission))
    if (map === '') return
    // One each: for as many as this mission has room for.
    mission = { ...mission, armies: mission.armies > 1 ? mostArmies(map) : 1 }
    pref.set('Crew', wordOfCrew(mission))
    pref.write()
    if (values.get(ANTI_MAPHACK) === '1') this.RequestAntiMaphack(false)
    if (slotsIn(this.m_room!) !== USUAL_SLOTS) this.m_lobby.tell({ kind: 'slots', count: USUAL_SLOTS })
    this.RequestGameSetting(CREW, wordOfCrew(mission))
    this.RequestGameSetting('rules', rules)
    for (const name of ['pro', 'mapOf'] as const) if (values.get(name)) this.RequestGameSetting(name, '')
    // A campaign of a pack goes to everybody in the room with its pack. All others are played without any.
    const list = LANRoomFile.pack?.listOf(mission.campaign) ?? ''
    if (list !== '' || values.get('balance') || values.get('pack')) this.RequestBalance(list)
    this.RequestGameSetting('mapCRC', sumOfMap(map))
    this.RequestGameSetting('mapSize', G.TheMapCache!.findMap(map)?.m_filesize ?? 0)
    this.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(map))
    if (!isSameWaiting(this.m_room!.wait, CREW_WAITING)) this.m_lobby.tell({ kind: 'wait', wait: CREW_WAITING })
    for (const { place, kind } of seats) {
      const wanted = place < CREW_SEATS ? 'open' : 'closed'
      if (place < USUAL_SLOTS && kind !== 'player' && kind !== wanted) this.m_lobby.tell({ kind: 'slot', slot: place, becomes: wanted })
    }
  }
  /** The one that the host has played last, with the room or another one. */
  lastCrew(): CrewMission | null { return crewOf({ values: new Map([[CREW, new LANPreferences().get('Crew') ?? '']]) }) }
  /** They have won, and this comes next. Null: that was the last one. */
  OnCrewWon(next: CrewMission | null): void { this.m_nextCrew = next }
  private m_partsSaid: string | null = null
  /** What each does, in words of the host's, by the places. */
  parts(): string[] { return (this.m_partsSaid ?? this.m_room!.seats.find(({ place }) => place === this.m_room!.host)?.values.get(PARTS) ?? '').split('|') }
  RequestPart(place: number, words: string): void {
    const all = Array.from({ length: USUAL_SLOTS }, (_, i) => this.parts()[i] ?? '')
    all[place] = cleanLine(words.replaceAll('|', ' '), 24)
    this.m_partsSaid = all.join('|') // He may write the next one before the relay has answered.
    this.tellFact(this.m_room!.me, PARTS, this.m_partsSaid)
  }
  /** His mouse, his choice and his lines have it: 0xrrggbb. Two never have the same. */
  colorIn(slot: number): number {
    const settings = G.TheMultiplayerSettings!, count = settings.getNumColors(), chosen = new Map<number, number>()
    // While they play each keeps his own, and whoever has come since gets one that is left.
    for (const { place, values } of [...(this.m_currentGame.isGameInProgress() && this.m_setup?.seats) || [], ...this.m_room?.seats ?? []].filter(isPlayer)) {
      const color = numberOf(values.get('color'), 0, count)
      if (!chosen.has(place)) chosen.set(place, [...chosen.values()].includes(color) ? -1 : color)
    }
    const taken = new Set([...chosen.values()].filter(color => color >= 0))
    for (const [place, color] of chosen) {
      const free = color >= 0 ? color : Array.from({ length: count }, (_, i) => (place + i) % count).find(color => !taken.has(color)) ?? 0
      taken.add(free)
      if (place === slot) return (settings.getColor(free)?.getColor() ?? 0xffffff) & 0xffffff
    }
    return 0xffffff
  }
  /** Whoever presses Escape in the film before a mission would be there alone, and wait for the others: so it ends for all, when all want it or the host does. */
  skipsFilm(isPressed: boolean): boolean {
    const { seats, host, me, phase } = this.m_room!, game = String(this.m_setup!.game), here = seats.filter(seat => isPlayer(seat) && seat.isHere && !seat.isOut)
    const wants = ({ values }: Seat): boolean => values.get(FILM) === game
    if (isPressed && me < SLOTS && !wants(this.mySeat()!)) this.tellFact(me, FILM, game)
    // Nobody sees it who comes when the others play already, or goes on in the middle.
    return this.m_setup!.back !== null || phase === 'playing' || here.every(wants) || here.some(seat => seat.place === host && wants(seat))
  }

  /** This page has worked out the match that runs in this room now, until a machine leads it (src/net/goesover.ts). */
  private worksOut({ game }: Room): boolean { return this.m_setup?.game === game && (G.TheNetwork?.isInGame() ?? false) }
  /** Nothing comes any more of the match that this page shows. The next one of the room is his too, which may have another map, and when there is none he comes to the score. */
  private goWithRoom(room: Room): void {
    if (!G.TheNetwork?.hasGame()) this.m_isMatchClosed = false // He has gone.
    else if (room.phase === 'room') this.QuitGame()
    else if (this.m_filledFor !== room.game || !this.m_hasMap) {
      this.m_filledFor = room.game
      this.fillGame(room)
    }
  }
  /** A machine plays the match for all, and this page only shows what its player sees. */
  private OnMatch(room: Room, played: NonNullable<Lobby['played']>): void {
    const isUnderWay = this.worksOut(room), detach = (): void => {
      G.TheNetwork?.detach()
      this.m_setup = this.m_end = this.m_without = null
      this.m_comesOver = false
    }
    // What this page works out itself goes on until the first letters of the machine are here, and when none come as long as it lasts.
    this.m_comesOver = isUnderWay
    this.m_isMatchClosed = false
    if (!isUnderWay) detach() // He may have watched this match so far, and has the army of a computer now.
    this.fillGame(room)
    this.writePreferences()
    LANRoomFile.showMatch?.(played, {
      game: this.m_currentGame, leave: () => this.m_lobby.leave(), isUnderWay, begins: detach, lost: is => void (this.m_isMatchLost = is), ended: () => void (this.m_isMatchClosed = true), late: () => this.m_room?.watch ?? 0, then: slot => this.thenOf(slot), hasAlly: hasLivingAlly,
      // What is said there does not come over the relay, which leaves out elsewhere whom this player does not hear.
      hear: event => event.kind === 'chat' && !this.hears(event.slot) ? undefined : this.OnEvent(event),
    })
  }
  /** Nothing of whom this player has muted. */
  hears(place: number): boolean {
    const { seats, me } = this.m_room!, { isAll, ids } = this.m_lobby.muted
    return place === me || !(isAll || ids.includes(seats.find(seat => seat.place === place)?.id ?? 0))
  }

  /** The host has taken somebody's name away while the game runs, or had done so before this page came into it. */
  private takeNames(): void {
    const { seats, game, phase } = this.m_room!
    if (phase === 'room' || game !== this.m_setup?.game || !G.TheNetwork?.isInGame()) return
    for (const { place, kind, name } of seats) {
      const slot = kind === 'player' && place < MAX_SLOTS ? this.m_currentGame.getSlot(place) : null
      if (!slot || (slot.getName() === name && slot.isHuman())) continue
      if (slot.isAI() || this.isCrew()) Object.assign(slot, { m_state: SlotState.SLOT_PLAYER, m_IP: place + 1 })
      slot.setName(name)
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${place}`))
      if (player) player.m_playerDisplayName = name
      LANRoomFile.onName?.(place, name)
    }
  }
  /** While a game runs: for whom the clock stands still, and who asks for a pause. */
  private OnGameState(old: Room | null): void {
    this.takeNames()
    const { seats, me, phase, game } = this.m_room!
    const held = game === this.m_lobby.setup?.game ? this.m_room!.held : null // Who watches may still see the end of the game before.
    const now = Clock.timeGetTime()
    // Somebody whose page never ends to load holds up the others too.
    const isLoading = phase === 'loading' && game === this.m_lobby.setup?.game
    const isMissing = ({ place, kind, loaded, isLetGo, isOut }: Seat): boolean =>
      place < SLOTS && place !== me && (isLoading ? this.mySeat()?.loaded === 100 && kind === 'player' && loaded < 100 && !isLetGo && !isOut : held !== null && held.reason !== 'pause' && held.slots.includes(place))
    // Whoever is gone himself, or has to catch up, is told only that.
    if (this.m_isLost || (held !== null && held.reason !== 'pause' && held.slots.includes(me))) {
      this.m_returnedAt = now
      this.m_missingSince.fill(0)
    }
    const patience = isLoading ? LOADING : now - this.m_returnedAt < RETURNING ? RETURNING : PATIENCE
    const missing = seats.filter(seat => {
      if (seat.place >= SLOTS) return false
      const since = (this.m_missingSince[seat.place] = this.m_returnedAt !== now && isMissing(seat) ? this.m_missingSince[seat.place] || now : 0)
      return since !== 0 && now - since > patience
    })
    const mine = this.mySeat()
    const others = (slot: number): Seat[] => seats.filter(({ place, kind, isHere, isOut }) => place < SLOTS && place !== slot && kind === 'player' && isHere && !isOut)
    // Where all wait two seconds only, a line would come and go at once: the chat says what happens then.
    this.m_gone = !isAmongOthers() ? [] : missing.filter(({ place }) => isLoading || this.m_left[place]! > PATIENCE).map(({ place: slot, name, isHere }) => ({
      slot, name, why: isLoading ? 'loading' : isHere ? 'behind' : 'gone', time: this.timeOf(slot), votes: others(slot).filter(({ without }) => without.includes(slot)).length, of: others(slot).length,
      canVote: me < SLOTS && mine !== undefined && !mine.isOut && !mine.without.includes(slot),
    }))

    // Who sees the game later is told by the game itself what happens.
    if (!old || old === this.m_room || (me >= SLOTS && this.m_room!.watch)) return
    if ((held?.reason === 'pause') !== (old.held?.reason === 'pause')) this.sayOf('pause', held?.reason === 'pause' ? 'Paused' : 'Resumed')
    else for (const { place, name, asksPause } of seats) if (asksPause && held === null && !old.seats.find(seat => seat.place === place)?.asksPause) this.sayOf('pause', `${name} wants a pause. Shift P: yes.`)
    if (held?.reason === 'pause' && old.held?.reason === 'pause') for (const { place, name, asksPause } of seats) if (!asksPause && old.seats[place]?.asksPause) this.sayOf('pause', `${name} wants to go on. Shift P: yes.`)
  }

  /** The menu is shown again after a game. */
  OnGameEnd(): void {
    this.m_currentGame.endGame()
    this.m_currentGame.enterGame()
  }

  /** A line of the game itself. */
  say(message: string): void { this.add(message, chatSystemColor) }
  /** One about the others. */
  private sayOf(sort: string, message: string): void { if (this.mayBeSaid(sort, message)) this.say(message) }
  /** `message`: null when each of them is another one. */
  private mayBeSaid(sort: string, message: string | null): boolean {
    const now = Clock.timeGetTime(), said = (this.m_said.get(sort) ?? []).filter(({ at }) => now - at < SAID_IN)
    this.m_said.set(sort, said)
    if (said.length >= SAID || said.some(({ at, message: other }) => message !== null && other === message && now - at < SAID_AGAIN)) return false
    said.push({ at: now, message })
    return true
  }
  /** Whether a beacon of the one in this slot is told, with its sound. He can place one and take it away again and again. */
  hearsOfBeacon(slot: number): boolean { return slot === this.m_room!.me || (this.hears(slot) && this.mayBeSaid(`beacon ${slot}`, null)) }

  private add(message: string, color: number): void {
    const isInGame = this.m_currentGame.isGameInProgress()
    const chatWindow = !isInGame ? LANGameOptionsMenuFile.listboxChatWindowLanGame : G.TheShell!.isShellActive() ? ScoreScreenFile.listboxChatWindowScoreScreen : null
    if (chatWindow) GadgetListBoxSetItemData(chatWindow, -1, GadgetListBoxAddEntryText(chatWindow, message, color, -1, -1))
    else if (isInGame && G.TheGameLogic!.isInGame()) G.TheInGameUI!.message('%s', message)
  }

  /** The relay has written it into this frame. That somebody has lost the game itself says. */
  private OnChange({ slot, change }: PlayerChange): void {
    const isMine = slot === G.TheNetwork!.getLocalPlayerID()
    const name = this.nameIn(slot)
    if (isMine) this.m_without = change === 'computer' || change === 'stands' ? change : null
    if (change === 'left') {
      if (!isMine) this.say(format(G.TheGameText!.fetch('Network:PlayerLeftGame'), name))
    } else if (change === 'back' && !this.m_hasCome.has(slot) && this.m_setup?.seats[slot]?.kind === (this.isCrew() ? 'open' : 'computer')) {
      this.m_hasCome.add(slot)
      if (this.isCrew()) this.say(isMine ? CREW_COMES : `${this.m_room!.seats[slot]?.name ?? ''} leads the army with you now.`)
      else this.say(isMine ? WITHOUT.comes : OF_OTHERS.comes(this.m_room!.seats[slot]?.name ?? ''))
    } else if (this.isCrew()) {
      if (change === 'computer' || change === 'stands') this.say(isMine ? CREW_WITHOUT[change] : CREW_GOES_ON(name))
      else if (change === 'back') this.say(isMine ? CREW_BACK : OF_OTHERS.back(name))
    } else if (isMine && (change === 'computer' || change === 'stands' || change === 'back')) this.say(WITHOUT[change])
    else if (change === 'computer' && this.m_room!.seats.find(({ place }) => place === slot)?.isOut !== false) this.say(OF_OTHERS.left(name)) // For good
    else if (change !== 'lost' && (change !== 'allies' || hasLivingAlly(slot))) this.say(OF_OTHERS[change](name))
    if (isMine && change === 'back') G.TheAudio!.addAudioEvent(new AudioEventRTS('GUIMessageReceived'))
  }

  /** What has happened on the line, in the room and in the game. */
  OnEvent(event: LineEvent): void {
    if (event.kind === 'chat') this.OnChat(event.slot, event.name, event.text)
    else if (event.kind === 'differs') this.say('Your game went another way than the others\'.')
    else if (event.kind === 'over') {
      if (this.m_end && this.m_room && this.m_room.me < SLOTS) this.tellEnd(this.m_end.ends(this.m_room))
      this.QuitGame()
    }
  }
  /** For the record of the host */
  private tellEnd(ending: Ending | null): void { if (ending) this.m_lobby.tell({ kind: 'ends', game: this.m_end!.game, ...ending }) }

  OnChat(place: number, name: string, text: string): void {
    const slot = this.m_currentGame.getSlot(place)
    // Do the language filtering. In a game the original leaves that to whoever sends it.
    const line = `[${withoutBadWords(name)}] ${withoutBadWords(withoutCode(text, this.m_room?.code ?? ''))}`
    if (G.TheNetwork?.isInGame() && !G.TheShell!.isShellActive()) return this.OnChatInGame(place, line)
    if (slot?.isMuted()) return
    const color = slot ? G.TheMultiplayerSettings!.getColor(slot.getColor())?.getColor() : undefined
    this.add(line, color === undefined ? GameMakeColor(255, 255, 255, 255) : this.isMany() ? onDark(color) : color)
  }

  /** ConnectionManager::processChat. What somebody says who only looks on, or has lost and sees everything, is not for those who still play. */
  private OnChatInGame(place: number, line: string): void {
    const player = place < 0 ? null : G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${place}`))
    if (player && G.ThePlayerList!.getLocalPlayer()!.isPlayerActive() && (!player.isPlayerActive() || this.m_currentGame.getConstSlot(place)!.isMuted())) return
    const isOfCrew = this.isCrew() && place >= 0 && place < MAX_SLOTS
    if (!player && !isOfCrew) return this.say(line)
    const rgb = new RGBColor()
    rgb.setFromInt(player ? player.getPlayerColor() : this.colorIn(place))
    G.TheInGameUI!.messageColor(rgb, '%s', line)
    // feedback for received chat messages in-game
    G.TheAudio!.addAudioEvent(new AudioEventRTS('GUICommunicatorIncoming'))
  }
}

const slotOf = (player: Player): number => Array.from({ length: MAX_SLOTS }, (_, slot) => slot).findIndex(slot => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`)) === player)
/** Who only watches, as somebody who films his screen, sees the beacons of all. So they go by what he wants to hear of each. */
export const hearsOfBeacon = (player: Player): boolean => G.TheLAN?.hearsOfBeacon(slotOf(player)) ?? true
/** What stands at a beacon. Anybody can have written it, as a line of the chat. */
export const textOfBeacon = (player: Player, text: string): string => (G.TheLAN && !G.TheLAN.hears(slotOf(player)) ? '' : withoutCode(cleanLine(text, text.length), G.TheLAN?.m_lobby.room?.code ?? ''))

/** Puts the camera over the base of whoever sits in this slot, or else over whatever he has, and shows in the bar of those who look on what he is. */
export function lookAtPlayer(slot: number): void {
  const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))
  if (!player) return
  let thing = player.findNaturalCommandCenter()
  if (!thing) player.iterateObjects(object => void (thing ??= object), null)
  if (thing) G.TheTacticalView!.lookAt(thing.getPosition())
  const { ObserverPlayerInfoWindow: info, ObserverPlayerListWindow: list } = ControlBarObserverFile
  if (!G.TheControlBar!.isObserverControlBarOn()) return
  info?.winHide(false)
  list?.winHide(true)
  G.TheControlBar!.setObserverLookAtPlayer(player)
  G.TheControlBar!.populateObserverInfoWindow()
}

const playerIn = (slot: number): Player | null => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))

/** The smallest maps with room for so many, of those that everybody has: the game's, and from seven on ours too, which have sixteen starts and whose first eight are made for eight. */
function mapsFor(people: number): string[] {
  const all = [...G.TheMapCache!].filter(([, { m_isMultiplayer, m_isOfficial, m_numStarts }]) => m_isMultiplayer && m_isOfficial && m_numStarts >= people && (people > ROWS || m_numStarts <= 2 * ROWS)).map(([map, { m_numStarts }]) => ({ map, size: people > ROWS ? m_numStarts : Math.min(ROWS, m_numStarts) }))
  const least = Math.min(...all.map(({ size }) => size))
  return all.filter(({ size }) => size === least).map(({ map }) => map)
}

/** Whether somebody is there who would get what the player of a slot has: MSG_SELF_DESTRUCT in gamelogicdispatch.ts. */
function hasLivingAlly(slot: number): boolean {
  const players = Array.from({ length: MAX_SLOTS }, (_, i) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`)))
  const player = players[slot]
  return players.some(other => other && player && other !== player && !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(other)
    && player.getRelationship(other.getDefaultTeam()) === Relationship.ALLIES && other.getRelationship(player.getDefaultTeam()) === Relationship.ALLIES)
}
