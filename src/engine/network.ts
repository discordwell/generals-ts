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

// Written anew after Network.cpp, NetworkInterface.h, NetCommandMsg.cpp, LANGameInfo.cpp and LANAPICallbacks.cpp, translated to TypeScript and changed.
//
// The original's ConnectionManager sends the orders of each player to all others, for a frame that lies ahead. Here a relay puts them into frames, and Line (src/net/line.ts) hands these over:
// docs/multiplayer.md. What is left of the class is what the engine asks it, under the names of the C++.

import { type FrameChange, type FrameEntry, isOfPlayer, type Line, type LineEvent, type PlayerChange, type States } from '../net/line.ts'
import {
  Clock, G, GAME_LAN, GameDifficulty, type GameInfo, GameMessage, GameMessage_Type, LOGICFRAMES_PER_SECOND, MAX_SLOTS, MSG_HAND_BACK, MSG_TAKE_OVER, NAMEKEY, type Player, RandomValue, RecorderModeType, SubsystemInterface, XferCRC, orderFromBytes, orderToBytes, ref, isAnswer,
} from './all.ts'

type Held = Extract<LineEvent, { kind: 'held' }>
/** An object by its number, or what comes behind the objects by its name, and the checksum up to there. */
export type CRCStep = [part: number | string, crc: number]
/** A frame that has come before its time. `wait`: in so many milliseconds it is due. `asks`: what the line wants to know behind it. `standing`: what getStanding gives there. */
export interface AheadFrame { frame: number; messages: GameMessage[]; wait: number; asks: 'sum' | 'state' | null; standing: Uint8Array }

export interface Difference { frame: number; sums: { slot: number; sum: number }[]; steps: CRCStep[] }
export const NetworkFile = {
  /** Of the last game, until the score screen has said it. */
  winners: [] as string[],
  /** What is needed to find the place where the players of the last game have parted. It goes into the file of a fault. */
  difference: null as Difference | null,
}
/** The relay says that two differ when both have sent their sums, and the slower one is behind by some seconds at most. */
const KEPT_STEPS = 6
/** Behind the others by any number of frames, all of them shall run. */
const MANY = 1e6

export type NetLocalStatus = 'PREGAME' | 'INGAME' | 'LEFT'

/** These are the affair of one machine. They stay on TheCommandList for its recording, and the logic of a game does nothing with them. */
const STAYS_HERE = new Set<GameMessage_Type>([GameMessage_Type.MSG_LOGIC_CRC, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE])
/** Does this command need to be transfered to the other game clients? */
const isTransferCommand = (msg: GameMessage): boolean => msg.getType() > GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && msg.getType() < GameMessage_Type.MSG_END_NETWORK_MESSAGES
/** Whether no line takes it, and it is over with the next frame of this machine, as all that stands on TheCommandList. */
export const isOwnAffair = (msg: GameMessage): boolean => !isTransferCommand(msg) || STAYS_HERE.has(msg.getType())
/** With these a building is placed. */
const PLACES = new Set<GameMessage_Type>([GameMessage_Type.MSG_DOZER_CONSTRUCT, GameMessage_Type.MSG_DOZER_CONSTRUCT_LINE, GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION])

export class Network extends SubsystemInterface {
  readonly m_line: Line
  private readonly m_game: GameInfo
  private readonly m_localSlot: number
  private m_localStatus: NetLocalStatus = 'PREGAME'
  private m_isLoaded = false
  /** The last frame of the line that has been handed to the logic. They are counted from 1 on, as the frames of the logic. */
  private m_lastFrame = 0
  /** The next one, when it was asked for before its time. */
  private m_nextFrame: readonly FrameEntry[] | null = null
  private m_frameDataReady = false
  /** What has come from the line. While a script stops the time it waits on TheCommandList, and must not go out again as an order of this player. */
  private readonly m_relayed = new WeakSet<GameMessage>()
  /** Rounds of the logic in which nothing happened, since others were still loading. */
  m_waits = 0
  private m_sawCRCMismatch = false
  /** The line has said that the game is over, or that it is closed for good. */
  private m_isOver = false
  /**
   * Whether what comes over the line is still the game that began here. It comes anew to whoever takes a seat in the middle, also while the map of the one that he has watched still loads here: then its frames are for the one that begins next.
   */
  isItsGame: () => boolean = () => true
  /** The logic's random numbers behind its last frame. Whatever the client of this machine takes meanwhile does not count. */
  private readonly m_seed = [0, 0, 0, 0, 0, 0]
  private m_hasSeed = false
  private readonly m_steps: { frame: number; steps: CRCStep[] }[] = []
  private m_CRC: number | null = null
  private m_held: Held | null = null
  private m_due = 0
  private readonly m_isConnected: boolean[]
  /** Whose armies stand still until they are back. */
  private readonly m_standing = new Set<number>()
  /** Whoever shows what happens on the line: chat, for whom the others wait, who is gone. */
  onEvent: ((event: LineEvent) => void) | null = null
  /** For an engine that heals itself when its state differs (src/rust/line.ts). Without one the game is out of sync. */
  onDiffers: ((event: Extract<LineEvent, { kind: 'differs' }>) => void) | null = null
  /** In each round, also when no frame is due. */
  onRound: (() => void) | null = null
  /** In the frame in which it happens. */
  onChange: ((change: PlayerChange) => void) | null = null

  constructor(line: Line, game: GameInfo, localSlot: number) {
    super()
    this.m_line = line
    this.m_game = game
    this.m_localSlot = localSlot
    this.m_isConnected = Array.from({ length: MAX_SLOTS }, (_, i) => game.getConstSlot(i)!.isHuman())
  }

  override init(): void {}
  override reset(): void {}

  override destroy(): void {
    this.leave()
  }

  getGameInfo(): GameInfo { return this.m_game }
  /** The place of this machine's player, or -1 for somebody who watches. */
  getLocalPlayerID(): number { return this.m_localSlot }
  getPlayerName(playerNum: number): string { return this.m_game.getConstSlot(playerNum)?.getName() ?? '' }
  getNumPlayers(): number { return this.m_isConnected.filter(Boolean).length }
  isPlayerConnected(playerID: number): boolean { return this.m_isConnected[playerID] ?? false }
  /** Whether the frames come from the line now. */
  isInGame(): boolean { return this.m_localStatus === 'INGAME' }
  /** The same, and while the map is loaded */
  hasGame(): boolean { return this.m_localStatus === 'INGAME' || this.m_localStatus === 'PREGAME' }

  /** Frames of the logic from an order to its execution. */
  getRunAhead(): number { return Math.round((this.m_line.delay * LOGICFRAMES_PER_SECOND) / 1000) }
  /** How many frames of the logic shall run now. */
  framesDue(): number { return (this.m_due = this.m_line.due(Clock.QueryPerformanceCounter(), MANY)) }
  /** Milliseconds until the next frame that has come is due. */
  getWait(): number { return this.m_line.wait(Clock.QueryPerformanceCounter()) }
  /** The time of the game that a picture shows, in frames, and the last frame that has run. */
  getTime(): number { return this.m_line.time(Clock.QueryPerformanceCounter()) }
  getLastFrame(): number { return this.m_lastFrame }
  /** So many milliseconds what comes over the line is later than it would be if nothing else came. */
  getLate(): number { return this.m_line.behind?.(Clock.QueryPerformanceCounter()) ?? 0 }
  /** Whoever comes back runs thousands of frames in a hurry, and nobody wants to hear them. A machine that is only too slow is not so far behind: the relay slows the clock for it. */
  isCatchingUp(): boolean { return this.m_due > 3 * LOGICFRAMES_PER_SECOND }
  /** So far that a computer leads his army until he is here again (FAR in src/net/game.ts): all that his machine has is for the way there. */
  isFarBehind(): boolean { return this.m_due > 15 * LOGICFRAMES_PER_SECOND }
  /** For whom the clock of the game stands still, or null. */
  getHeld(): Held | null { return this.m_held }

  sendChat(text: string, to: readonly number[]): void { this.m_line.chat(text, to) }

  sawCRCMismatch(): boolean { return this.m_sawCRCMismatch }

  updateLoadProgress(percent: number): void {
    G.TheGameLogic!.processProgress(this.getLocalPlayerID(), percent)
    if (percent < 100) this.m_line.loaded(percent)
  }

  loadProgressComplete(): void {
    this.m_isLoaded = true
    this.m_line.loaded(100)
  }

  /** The first frame comes when everybody has loaded the map. */
  isProgressComplete(): boolean {
    this.restoreSeed()
    this.framesDue() // The line has to be asked all the time.
    this.readEvents()
    if (this.m_isOver || !this.isItsGame()) return true // No first frame comes any more, and only a game that has begun can be left.
    this.m_nextFrame ??= this.m_line.take(1)
    if (this.m_nextFrame === null) this.m_waits++
    return this.m_nextFrame !== null
  }

  /** Take commands from TheCommandList and give them to the line. */
  private GetCommandsFromCommandList(): void {
    let next: GameMessage | null
    const orders: Uint8Array[] = []
    const send = (): void => {
      if (orders.length > 0) this.m_line.send(...orders.splice(0))
    }
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = next) {
      next = msg.next()
      if (isTransferCommand(msg)) {
        if (STAYS_HERE.has(msg.getType()) || this.m_relayed.has(msg)) continue
        if (this.m_localStatus === 'INGAME' && this.getLocalPlayerID() >= 0) {
          const order = orderToBytes(msg)
          if (order) orders.push(order)
        }
        msg.destroy()
      } else {
        send()
        this.processCommand(msg)
      }
    }
    send()
  }

  /** Are we leaving the game? The orders before it are on their way already. */
  private processCommand(msg: GameMessage): void {
    if (msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) this.leave()
  }

  /** The same game begins again here, so the others hear nothing of it. */
  detach(): void { this.m_localStatus = 'LEFT' }
  /** It runs here already, and only its line is another one: no map is loaded. */
  goesOn(): void {
    this.m_isLoaded = true
    this.m_localStatus = 'INGAME'
  }

  private leave(): void {
    if (this.m_localStatus === 'LEFT') return
    this.m_localStatus = 'LEFT'
    NetworkFile.winners = winnersOf(this.m_game)
    this.m_line.leave()
  }

  /** Of those who lead one army whoever is there, by the frames. */
  seatsHere(): number[] { return [...this.m_isConnected.keys()].filter(slot => this.m_isConnected[slot] && !this.m_standing.has(slot)) }

  private playerOf(slot: number): Player | null {
    if (G.TheCrew) return this.isPlayerConnected(slot) ? G.TheCrew.playerOf(slot) : null
    return this.isPlayerConnected(slot) ? G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`)) : null
  }

  /** Put the commands of a frame onto TheCommandList. They come in the same order for everybody, and what is no order is dropped by everybody. */
  private RelayCommandsToCommandList(entries: readonly FrameEntry[]): void {
    for (const entry of entries) {
      if ('change' in entry && !isOfPlayer(entry)) {
        const msg = messageOfSteps(entry)
        G.TheCommandList!.appendMessage(msg)
        this.m_relayed.add(msg)
        continue
      }
      // Whoever has come late is back in a slot where a computer has played so far: it is his from now on.
      if ('change' in entry && entry.change === 'back' && !this.isPlayerConnected(entry.slot) && (G.TheCrew || this.m_game.getConstSlot(entry.slot)?.isOccupied())) this.m_isConnected[entry.slot] = true
      const player = this.playerOf(entry.slot)
      if (!player) continue
      let msg: GameMessage | null
      if ('change' in entry) {
        // The others lead the army on. Where he was alone with one of his own it stands still, and when he does not come back it goes to them.
        const isForGood = entry.change === 'left' || entry.change === 'lost'
        msg = !G.TheCrew ? messageOfChange(entry.change) : isForGood && G.TheCrew.isAlone(entry.slot) ? messageOfChange('allies') : null
        if (msg && G.TheCrew) G.TheCrew.leaves(entry.slot)
        // A battle from another day to which he has not come gives his place to a computer; here the others lead on.
        if (entry.change === 'stands' || G.TheCrew && entry.change === 'computer') this.m_standing.add(entry.slot)
        else this.m_standing.delete(entry.slot)
        if (msg?.getType() === GameMessage_Type.MSG_SELF_DESTRUCT || (G.TheCrew && (entry.change === 'left' || entry.change === 'lost'))) this.m_isConnected[entry.slot] = false
        this.onChange?.(entry)
      } else msg = orderFromBytes(entry.bytes)
      if (!msg) continue
      if (entry.slot === this.m_localSlot && PLACES.has(msg.getType())) G.TheInGameUI!.placedIsBack(msg.getArgument(1).location)
      if (this.m_standing.has(entry.slot) && msg.getType() !== GameMessage_Type.MSG_SELF_DESTRUCT) continue
      msg.friend_setPlayerIndex(player.getPlayerIndex())
      if (G.TheCrew) {
        if (msg.getType() === GameMessage_Type.MSG_SELF_DESTRUCT && !('change' in entry)) continue // One alone does not give up for all.
        msg.m_seat = entry.slot
        if (isAnswer(msg.getType())) G.TheCrew.hear(msg) // Also while a script has stopped the time
      }
      G.TheCommandList!.appendMessage(msg)
      this.m_relayed.add(msg)
    }
  }

  private readEvents(): void {
    for (const event of this.m_line.events()) {
      if (event.kind === 'differs' && this.onDiffers) {
        this.onDiffers(event)
        continue
      }
      if (event.kind === 'differs' && !this.m_sawCRCMismatch) {
        this.m_sawCRCMismatch = true
        NetworkFile.difference = { ...event, steps: this.m_steps.find(({ frame }) => frame === event.frame)?.steps ?? [] }
        G.TheRecorder!.logCRCMismatch()
      }
      if (event.kind === 'over' || event.kind === 'closed') this.m_isOver = true
      if (event.kind === 'loads') G.TheGameLogic!.processProgress(event.slot, event.percent)
      else if (event.kind === 'held') this.m_held = event
      else if (event.kind === 'goes on') this.m_held = null
      this.onEvent?.(event)
    }
  }

  /** In each round, also when no frame is due: hands over the player's orders and hears what has happened. */
  liteupdate(): void {
    this.GetCommandsFromCommandList()
    this.readEvents()
    this.onRound?.()
  }
  /** What the frames so far have said of the players and no logic has in its state: for each slot 1 as long as his orders count, and 2 while his army stands still. */
  getStanding(): Uint8Array { return this.m_stood ?? this.standingNow() }
  private standingNow(): Uint8Array { return Uint8Array.from(this.m_isConnected, (is, slot) => Number(is) + (this.m_standing.has(slot) ? 2 : 0)) }
  /** The logic has taken the state that another machine had behind this frame, with its getStanding: the line goes on with the next one. */
  goOnFrom(frame: number, standing: Uint8Array): void {
    this.m_lastFrame = this.m_given = frame
    this.m_nextFrame = this.m_stood = null
    this.m_back.clear()
    for (const slot of this.m_isConnected.keys()) {
      this.m_isConnected[slot] = (standing[slot]! & 1) !== 0
      if ((standing[slot]! & 2) !== 0) this.m_standing.add(slot)
      else this.m_standing.delete(slot)
    }
  }

  // ---- for rules that go by a clock of their own (RustLogic.goes): they get each frame as soon as it has come, and the page hears later that it has run

  /** The last frame that they have, and those that have come back from them unplayed */
  private m_given = -1
  private readonly m_back = new Map<number, AheadFrame>()
  /** What `getStanding` was behind such a frame */
  private m_stood: Uint8Array | null = null
  private take(frame: number): readonly FrameEntry[] | null { return this.isItsGame() ? this.m_line.take(frame) : null }
  /** What has come of the line and the rules do not have yet. */
  ahead(): AheadFrame[] {
    const all: AheadFrame[] = [], { m_line: line } = this, now = Clock.QueryPerformanceCounter(), list = G.TheCommandList!, waiting = list.takeMessages()
    line.due(now, MANY) // The line has to be asked all the time.
    for (let frame = this.m_given = Math.max(this.m_given, this.m_lastFrame); ; all.push(Object.assign(this.m_back.get(frame)!, { wait: line.until!(frame, now) }))) {
      if (!this.m_back.has(++frame)) {
        const entries = this.take(frame)
        if (entries === null) break
        this.RelayCommandsToCommandList(entries)
        this.m_back.set(frame, { frame, messages: list.takeMessages(), wait: 0, asks: (line as Partial<States>).asks?.(frame) ?? null, standing: this.standingNow() })
      }
      this.m_given = frame
    }
    for (const { frame } of all) this.m_back.delete(frame)
    for (const msg of waiting) list.appendMessage(msg)
    return all
  }
  /** One of them has run. */
  hasRun({ frame, standing }: AheadFrame): void {
    this.m_lastFrame = frame
    this.m_nextFrame = null
    this.m_stood = standing
    G.TheFramePacer!.m_ranSince++
  }
  /** These do not run there any more. */
  takeBack(frames: readonly AheadFrame[]): void {
    for (const it of frames) this.m_back.set(it.frame, it)
    this.m_given = this.m_lastFrame
  }

  /** Before each frame of the logic: fetches the orders of the frame. */
  override update(): void {
    this.m_frameDataReady = false
    if (this.m_localStatus === 'INGAME') G.TheCrew?.tell()
    this.liteupdate()
    if (this.m_localStatus === 'PREGAME' && this.m_isLoaded) this.m_localStatus = 'INGAME'
    if (this.m_localStatus === 'INGAME') {
      const back = this.m_back.get(this.m_lastFrame + 1), entries = back ? [] : this.m_nextFrame ?? this.take(this.m_lastFrame + 1)
      if (entries === null) return
      this.m_nextFrame = null
      this.m_lastFrame++
      this.restoreSeed()
      this.RelayCommandsToCommandList(entries)
      for (const msg of back?.messages ?? []) G.TheCommandList!.appendMessage(msg)
      this.m_back.delete(this.m_lastFrame)
      this.m_stood = back?.standing ?? null
    }
    this.m_frameDataReady = true
  }

  /** What the client has taken of the logic's random numbers since the last frame does not count. */
  private restoreSeed(): void {
    if (this.m_hasSeed) for (let i = 0; i < 6; i++) RandomValue.theGameLogicSeed[i] = this.m_seed[i]!
  }

  /** Are the commands for the next frame available? */
  isFrameDataReady(): boolean { return this.m_frameDataReady }

  /**
   * The checksum goes to the relay and is no order as in the original. That of frame 0, in which the game begins, goes with the first frame of the line. `steps` is how it stood behind each part of the game: two machines
   * that differ find the first object that is not the same.
   */
  keepCRC(crc: number, steps: CRCStep[]): void { this.keepSum(withMoney(crc, steps), steps) }
  /** The same of an engine whose sums know all of its state. It compares them with those of the others itself, so nothing may be added here. */
  keepSum(sum: number, steps: CRCStep[] = []): void {
    this.m_CRC = sum >>> 0
    this.m_steps.push({ frame: this.m_lastFrame + (this.m_localStatus === 'INGAME' ? 0 : 1), steps })
    if (this.m_steps.length > KEPT_STEPS) this.m_steps.shift()
  }

  /** Behind each frame of the logic */
  frameDone(): void {
    if (!this.m_isLoaded) return
    for (let i = 0; i < 6; i++) this.m_seed[i] = RandomValue.theGameLogicSeed[i]!
    this.m_hasSeed = true
    if (this.m_localStatus !== 'INGAME' || !this.isItsGame()) return
    this.m_line.ran(this.m_lastFrame, this.m_CRC)
    this.m_CRC = null
  }
}

/** The original's checksum knows nothing of money and power, and a difference in them would show only when somebody builds what he cannot pay for the others. The recording keeps the original's. */
function withMoney(crc: number, steps: CRCStep[]): number {
  const sum = new XferCRC()
  sum.open('money')
  sum.xferUnsignedInt(ref(crc >>> 0))
  for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
    const player = G.ThePlayerList!.getNthPlayer(i)!, energy = player.getEnergy()
    for (const part of [player.getMoney().countMoney(), energy.getProduction(), energy.getConsumption()]) sum.xferInt(ref(part | 0))
    steps.push([`money and power of player ${i}`, sum.getCRC()])
  }
  sum.close()
  return sum.getCRC() >>> 0
}

/** An order that no player can give, beside those of takeover.ts: from this frame on the game has so many steps a second. Only the engine in Rust knows it. One integer: 30 or 60. */
export const MSG_STEPS = 1802 as GameMessage_Type
export function messageOfSteps({ change }: Pick<FrameChange, 'change'>): GameMessage {
  const msg = new GameMessage(MSG_STEPS)
  msg.appendIntegerArgument(change === 'steps30' ? 30 : 60)
  msg.friend_setPlayerIndex(0)
  return msg
}

/** What becomes of the army of somebody who has left, is gone for too long, or is back. Null: nothing. */
function messageOfChange(change: PlayerChange['change']): GameMessage | null {
  if (change === 'stands') return null
  const msg = new GameMessage(change === 'computer' ? MSG_TAKE_OVER : change === 'back' ? MSG_HAND_BACK : GameMessage_Type.MSG_SELF_DESTRUCT)
  if (change === 'computer') msg.appendIntegerArgument(GameDifficulty.DIFFICULTY_NORMAL)
  else if (change !== 'back') msg.appendBooleanArgument(change === 'allies')
  return msg
}

/** Who has won, as this machine sees it when its player goes. Nobody as long as it is open. */
export function winnersOf(game: GameInfo): string[] {
  if (G.TheCrew) return G.TheCampaignManager!.isVictorious() ? G.TheNetwork!.seatsHere().map(seat => game.getConstSlot(seat)!.getName()) : []
  const slots = Array.from({ length: MAX_SLOTS }, (_, i) => i).filter(i => game.getConstSlot(i)!.isOccupied())
  return slots.filter(i => G.TheVictoryConditions!.hasAchievedVictory(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`)))).map(i => game.getConstSlot(i)!.getName())
}

/** Is this a game over a network, or the recording of one? Then nothing may count in the logic that differs from one machine to the other. */
export function isNetworkGame(): boolean {
  return G.TheNetwork !== null || (G.TheRecorder !== null && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder.getGameMode() === GAME_LAN)
}

/** The game that runs here goes on over another line, and everything stands where it stood. */
export function goOnOverLine(game: GameInfo, localSlot: number, line: Line): void {
  G.TheNetwork?.detach()
  G.TheNetwork = new Network(line, game, localSlot)
  G.TheNetwork.goesOn()
  NetworkFile.difference = null
  if (G.TheRecorder!.m_file !== null) G.TheRecorder!.stopRecording() // As far as this page has worked it out itself.
}

/** In front of a game over a line: what runs here ends at once, and what has only been asked for does not happen any more: another game, such as the battle behind the menu, would take its map, and an end would be that of this one. */
export function makeRoomForMatch(): void {
  for (const list of [G.TheMessageStream!, G.TheCommandList!]) {
    for (let msg = list.getFirstMessage(), next; msg; msg = next) {
      next = msg.next()
      if (msg.getType() === GameMessage_Type.MSG_NEW_GAME || msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) msg.destroy()
    }
  }
  const logic = G.TheGameLogic!
  if (logic.isInGame()) logic.clearGameData(false)
  logic.m_startNewGame = false
}

/**
 * Begins a game over a line, as LANAPI::OnGameStart does. The settings are the same on all machines. Only which slot is the player's own differs, and it is said by the numbers in place of addresses:
 * slot 0 has 1, and so on, and somebody who watches has 0.
 */
export function startNetworkGame(game: GameInfo, localSlot: number, line: Line): void {
  makeRoomForMatch()
  G.TheNetwork?.destroy()

  for (let i = 0; i < MAX_SLOTS; ++i) if (game.getConstSlot(i)!.isHuman()) game.getSlot(i)!.setIP(i + 1)
  game.m_inGame = true
  game.setLocalIP(localSlot + 1)
  G.TheNetwork = new Network(line, game, localSlot)
  NetworkFile.difference = null
  game.startGame(0)

  // The logic would wait for the end of a film and take the game for begun, and what is left of a film that was broken off would keep the screen black.
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false, m_breakTheMovie: false })
  if (G.TheDisplay!.isMoviePlaying()) G.TheDisplay!.stopMovie()

  // Names in the scripts of a map mean the local player when the last campaign was the Generals Challenge.
  G.TheCampaignManager!.setCampaign('')

  // setup the Global Data with the Map and Seed
  G.TheWritableGlobalData!.m_pendingFile = game.getMap()

  // send a message to the logic for a new game. The original gives the first number only, and its pictures have no limit then.
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  for (const argument of [GAME_LAN, GameDifficulty.DIFFICULTY_NORMAL, 0, LOGICFRAMES_PER_SECOND]) msg.appendIntegerArgument(argument)
}
