// Plays a game again that faultlog.ts has written down: the same beginning, the same orders in the same rounds, and to each question of the simulation the answer that the client gave then.
// It runs in Node without a screen as well as in the page. After each round it compares the generator of random numbers, and each 100 frames the checksum.

import {
  type AudioEventRTS, AvailableGameInfo, G, GameMessage, GameMessage_Type, type GameInfo, Network, ParseAsciiStringToGameInfo, RandomValue, SaveCode, SaveFileType, SkirmishGameInfo, XferDisk,
} from '../../engine/all.ts'
import type { Line } from '../../net/line.ts'
import { type Answer, type Beginning, fromBase64, type Log, musicQuestion, type Order, seedSum, GlobalSettings, type Sum, type Theft } from './faultfile.ts'
import { States } from './faultstate.ts'
import { behindReset, firstNew, Trail } from './faulttrail.ts'

/** Where the game that is played again leaves the one that was written down. */
export interface Parting {
  round: number
  frame: number
  what: string
}

/** A random number of the simulation, and the functions that asked for it, the nearest first. */
export interface Draw {
  text: string
  from: string
}
/** The rounds from the first to the last are kept as faultstate.ts does it. */
export type Watched = readonly [first: number, last: number]

/** Of a game against others all orders are in the file, and nobody else is there. */
const silentLine = (slot: number): Line => ({
  slot, delay: 0, take: () => [], due: () => 1, wait: () => 0, time: () => 0, events: () => [], send() {}, ran() {}, loaded() {}, chat() {}, askPause() {}, leave() {},
})

function gameInfoOf(settings: string | null, slot = 0): GameInfo | null {
  if (settings === null) return null
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('the settings of the game are not understood')
  info.setLocalIP(info.getSlot(slot)?.getIP() ?? 0)
  info.startGame(0)
  return info
}

/** What the menus had done when the game began. */
function beginAgain({ kind, mapName, pendingFile, frame = 0, skirmish, challenge, network, settings, campaign, seeds, file, map = [] }: Beginning): void {
  for (const { name, content } of map) XferDisk.files.set(name, fromBase64(content))
  if (map.length > 0) G.TheMapCache!.updateCache()
  G.TheSkirmishGameInfo?.destroy()
  G.TheSkirmishGameInfo = gameInfoOf(skirmish) as typeof G.TheSkirmishGameInfo
  G.TheChallengeGameInfo = gameInfoOf(challenge) as typeof G.TheChallengeGameInfo
  G.TheNetwork = network ? new Network(silentLine(network.slot), gameInfoOf(network.settings, network.slot)!, network.slot) : null
  const campaigns = G.TheCampaignManager!
  campaigns.setCampaignAndMission(campaign.name, campaign.mission)
  campaigns.setGameDifficulty(campaign.difficulty as Parameters<typeof campaigns.setGameDifficulty>[0])
  campaigns.setRankPoints(campaign.rankPoints)
  G.TheChallengeGenerals?.setCurrentPlayerTemplateNum(campaign.playerTemplate)

  if (kind === 'new' && file) {
    XferDisk.files.set(G.TheRecorder!.getReplayDir() + file.name, fromBase64(file.content))
    if (!G.TheRecorder!.playbackFile(file.name)) throw new Error('the recording cannot be opened')
  }
  for (const name of GlobalSettings) G.TheWritableGlobalData![name] = settings[name] ?? G.TheWritableGlobalData![name]
  G.TheWritableGlobalData!.m_mapName = mapName
  G.TheWritableGlobalData!.m_pendingFile = pendingFile
  const setSeeds = (): void => {
    RandomValue.theGameClientSeed.set(seeds.client)
    RandomValue.theGameAudioSeed.set(seeds.audio)
    RandomValue.theGameLogicSeed.set(seeds.logic)
    RandomValue.theGameLogicBaseSeed = seeds.base
  }
  if (kind === 'new' && G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  G.TheGameLogic!.m_frame = frame
  setSeeds()
  if (kind === 'load') {
    if (!file) throw new Error('the saved game is missing')
    const info = new AvailableGameInfo()
    info.filename = file.name
    const path = G.TheGameState!.getFilePathInSaveDirectory(file.name)
    XferDisk.files.set(path, fromBase64(file.content))
    G.TheGameState!.getSaveGameInfoFromFile(path, info.saveGameInfo)
    behindReset(setSeeds)
    if (G.TheGameState!.loadGame(info) !== SaveCode.SC_OK) throw new Error('the saved game cannot be loaded')
  }
}

/** Orders of anybody else go, also those that the client gives by itself: the ones that it gave then are written down. */
function clearOrders(kept: GameMessage | null): void {
  for (let msg = firstNew(kept), next; msg; msg = next) {
    next = msg.next()
    const type = msg.getType()
    const isOrder = type > GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && type < GameMessage_Type.MSG_END_NETWORK_MESSAGES && type !== GameMessage_Type.MSG_LOGIC_CRC
    if (isOrder || type === GameMessage_Type.MSG_NEW_GAME || type === GameMessage_Type.MSG_CLEAR_GAME_DATA) msg.destroy()
  }
}

function give([, type, player, ...args]: Order): void {
  const msg = new GameMessage(type as GameMessage_Type)
  msg.friend_setPlayerIndex(player)
  for (const [kind, ...bits] of args) {
    const arg = msg.allocArg()
    arg.m_type = kind as typeof arg.m_type
    arg.m_data.ints.set(bits)
  }
  G.TheCommandList!.appendMessage(msg)
}

/** The name of a file that is there for a moment. */
const SAVED = 'fault.sav'

export class Replay {
  declare readonly log: Log
  /** Rounds that are done. */
  rounds = 0
  parting: Parting | null = null
  readonly states = new States()
  readonly #watched: Watched
  readonly #seeds: Uint32Array
  readonly #sums: Map<number, Sum>
  readonly #thefts: Map<number, Theft>
  readonly #trail = new Trail(true)
  readonly #questions = new Map<string, { answers: Answer[]; at: number; round: number; count: number }>()
  #order = 0
  #save = 0
  #kept: GameMessage | null = null
  #draws: { text: string; from: { stack?: string } }[] = []
  #isInRound = false
  /** Takes away what the replay has put before functions of the engine. */
  readonly #restore: (() => void)[] = []

  /** To be made when the engine is ready. From then on each call of GameLogic::update is the next round. */
  constructor(log: Log, watched: Watched = [Infinity, 0]) {
    this.log = log
    this.#watched = watched
    this.#seeds = new Uint32Array(fromBase64(log.seeds).buffer)
    this.#sums = new Map(log.sums.map(sum => [sum[0], sum]))
    this.#thefts = new Map(log.thefts.map(theft => [theft[0], theft]))
    for (const answer of log.answers) {
      const known = this.#questions.get(answer[2])
      if (known) known.answers.push(answer)
      else this.#questions.set(answer[2], { answers: [answer], at: -1, round: -1, count: 0 })
    }
    this.#answer(G.TheTacticalView!, 'isTimeFrozen')
    this.#answer(G.TheTacticalView!, 'isCameraMovementFinished')
    this.#answer(G.TheDisplay!, 'isMoviePlaying')
    this.#answer(G.TheGameLODManager!, 'getStaticLODLevel')
    this.#answer(G.TheGameLODManager!, 'getSlowDeathScale')
    this.#answer(G.TheGameLODManager!, 'isDebrisSkipped')
    this.#answer(G.TheInGameUI!, 'getFrameSelectionChanged')
    this.#answer(G.TheInGameUI!, 'getAllSelectedDrawables')
    this.#answer(G.TheAudio!, 'getAudioLengthMS', event => `getAudioLengthMS ${(event as AudioEventRTS).getEventName()}`)
    this.#answer(G.TheAudio!, 'hasMusicTrackCompleted', (track, times) => musicQuestion(track as string, times as number))

    // V8 writes a stack out only when somebody reads it.
    Error.stackTraceLimit = 20
    RandomValue.TheJudgeDrawLog = (kind, lo, hi, value) => {
      if (kind.startsWith('client')) return
      const from = {}
      ;(Error as { captureStackTrace?(target: object): void }).captureStackTrace?.(from)
      this.#draws.push({ text: `${kind} ${lo} ${hi} ${value}`, from })
    }

    beginAgain(log.begin)
    this.#saveAgain()
    this.#replace<[], void>(G.TheGameLogic!, 'update', update => this.#round(update))
  }

  /** Before another game is played again in the same engine. */
  end(): void {
    for (const restore of this.#restore.splice(0)) restore()
    this.#trail.end()
  }

  #replace<A extends unknown[], R>(object: object, name: string, by: (usual: (...args: A) => R, ...args: A) => R): void {
    const functions = object as Record<string, (...args: A) => R>
    const [isOwn, before] = [Object.hasOwn(object, name), functions[name]!]
    const usual = before.bind(object)
    functions[name] = (...args) => by(usual, ...args)
    this.#restore.push(() => {
      if (isOwn) functions[name] = before
      else delete functions[name]
    })
  }

  #answer(object: object, name: string, questionOf: (...args: unknown[]) => string = () => name): void {
    this.#replace<unknown[], unknown>(object, name, (ask, ...args) => {
      const known = this.#isInRound ? this.#questions.get(questionOf(...args)) : undefined
      if (known === undefined) return ask(...args)
      if (known.round !== this.rounds) {
        known.round = this.rounds
        known.count = 0
      }
      const before = known.count++
      for (let next; (next = known.answers[known.at + 1]) && (next[0] < this.rounds || (next[0] === this.rounds && next[1] <= before));) known.at++
      if (known.at < 0) return ask(...args)
      const answer = known.answers[known.at]![3]
      return Array.isArray(answer) ? answer.flatMap(id => G.TheGameLogic!.findObjectByID(id)?.getDrawable() ?? []) : answer
    })
  }

  #round(update: () => void): void {
    clearOrders(this.#kept)
    for (let order; (order = this.log.orders[this.#order]) && order[0] <= this.rounds; this.#order++) give(order)
    const theft = this.#thefts.get(this.rounds)
    if (theft) RandomValue.theGameLogicSeed.set(theft[1])
    const frame = G.TheGameLogic!.getFrame()
    this.#trail.clear()
    this.#isInRound = true
    this.#draws.length = 0
    try {
      update()
    } finally {
      this.#isInRound = false
    }
    this.#kept = G.TheCommandList!.m_lastMessage
    if (G.TheGameLogic!.m_isWaitingForOthers) return // The page waits for its card, and the log has one round for all of it.
    if (this.rounds >= this.#watched[0] && this.rounds <= this.#watched[1]) this.states.take(this.rounds, this.#watched[0] === this.#watched[1])
    const sum = this.#sums.get(this.rounds)
    if (sum && sum[2] !== G.TheGameLogic!.m_CRC >>> 0) this.#part(frame, `the checksum is another one, first by ${this.#trail.firstOther(fromBase64(sum[3]))}`)
    if (this.rounds < this.#seeds.length && this.#seeds[this.rounds] !== seedSum()) this.#part(frame, 'the random numbers are others')
    this.rounds++
    this.#saveAgain()
  }

  #saveAgain(): void {
    const { saves = [] } = this.log
    for (; saves[this.#save] === this.rounds; this.#save++) {
      G.TheGameState!.saveGame(SAVED, '', SaveFileType.SAVE_FILE_TYPE_NORMAL)
      XferDisk.files.delete(G.TheGameState!.getFilePathInSaveDirectory(SAVED))
    }
  }

  /** The random numbers that the simulation took in the last round, and who asked for them. */
  draws(): Draw[] {
    return this.#draws.map(({ text, from }) => ({ text, from: (from.stack ?? '').split("\n").slice(3).map(line => /^ *at (\S+(?: \[.*?\])?)/.exec(line)?.[1]).join(' < ') }))
  }

  #part(frame: number, what: string): void {
    this.parting ??= { round: this.rounds, frame, what }
  }
}
