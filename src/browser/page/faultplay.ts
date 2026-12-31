// Plays a game again that faultlog.ts has written down: the same beginning, the same orders in the same rounds, and to each question of the simulation the answer that the client gave then.
// It runs in Node without a screen as well as in the page. After each round it compares the generator of random numbers, and each 100 frames the checksum.

import {
  AvailableGameInfo, G, GameMessage, GameMessage_Type, type GameInfo, ParseAsciiStringToGameInfo, RandomValue, SaveCode, SkirmishGameInfo, XferDisk,
} from '../../engine/all.ts'
import { type Answer, type Beginning, fromBase64, type Log, type Order, seedSum } from './faultfile.ts'

/** Where the game that is played again leaves the one that was written down. */
export interface Parting {
  round: number
  frame: number
  what: string
}

function gameInfoOf(settings: string | null): GameInfo | null {
  if (settings === null) return null
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('the settings of the game are not understood')
  info.setLocalIP(info.getSlot(0)!.getIP())
  info.startGame(0)
  return info
}

/** What the menus had done when the game began. */
function beginAgain({ kind, mapName, pendingFile, skirmish, challenge, campaign, seeds, file }: Beginning): void {
  G.TheSkirmishGameInfo?.destroy()
  G.TheSkirmishGameInfo = gameInfoOf(skirmish) as typeof G.TheSkirmishGameInfo
  G.TheChallengeGameInfo = gameInfoOf(challenge) as typeof G.TheChallengeGameInfo
  const campaigns = G.TheCampaignManager!
  campaigns.setCampaignAndMission(campaign.name, campaign.mission)
  campaigns.setGameDifficulty(campaign.difficulty as Parameters<typeof campaigns.setGameDifficulty>[0])
  campaigns.setRankPoints(campaign.rankPoints)
  G.TheChallengeGenerals?.setCurrentPlayerTemplateNum(campaign.playerTemplate)

  if (kind === 'new' && file) {
    XferDisk.files.set(G.TheRecorder!.getReplayDir() + file.name, fromBase64(file.content))
    if (!G.TheRecorder!.playbackFile(file.name)) throw new Error('the recording cannot be opened')
  }
  G.TheWritableGlobalData!.m_mapName = mapName
  G.TheWritableGlobalData!.m_pendingFile = pendingFile
  RandomValue.theGameClientSeed.set(seeds.client)
  RandomValue.theGameAudioSeed.set(seeds.audio)
  RandomValue.theGameLogicSeed.set(seeds.logic)
  RandomValue.theGameLogicBaseSeed = seeds.base
  if (kind === 'load') {
    if (!file) throw new Error('the saved game is missing')
    const info = new AvailableGameInfo()
    info.filename = file.name
    const path = G.TheGameState!.getFilePathInSaveDirectory(file.name)
    XferDisk.files.set(path, fromBase64(file.content))
    G.TheGameState!.getSaveGameInfoFromFile(path, info.saveGameInfo)
    if (G.TheGameState!.loadGame(info) !== SaveCode.SC_OK) throw new Error('the saved game cannot be loaded')
  }
}

/** Orders of anybody else, also those that the client gives by itself: the ones that it gave then are written down. */
function clearOrders(): void {
  for (let msg = G.TheCommandList!.getFirstMessage(), next; msg; msg = next) {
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

export class Replay {
  readonly log: Log
  /** Rounds that are done. */
  rounds = 0
  parting: Parting | null = null
  readonly #seeds: Uint32Array
  readonly #sums: Map<number, number>
  readonly #questions = new Map<string, { answers: Answer[]; at: number; round: number; count: number }>()
  #order = 0
  #isInRound = false

  /** To be made when the engine is ready. From then on each call of GameLogic::update is the next round. */
  constructor(log: Log) {
    this.log = log
    this.#seeds = new Uint32Array(fromBase64(log.seeds).buffer)
    this.#sums = new Map(log.sums.map(([round, , crc]) => [round, crc]))
    for (const answer of log.answers) {
      const known = this.#questions.get(answer[2])
      if (known) known.answers.push(answer)
      else this.#questions.set(answer[2], { answers: [answer], at: -1, round: -1, count: 0 })
    }
    this.#answer(G.TheTacticalView!, 'isTimeFrozen')
    this.#answer(G.TheTacticalView!, 'isCameraMovementFinished')
    this.#answer(G.TheDisplay!, 'isMoviePlaying')
    this.#answer(G.TheInGameUI!, 'getFrameSelectionChanged')
    this.#answer(G.TheInGameUI!, 'getAllSelectedDrawables')
    this.#answer(G.TheAudio!, 'getAudioLengthMS', event => ` ${(event as { getEventName(): string }).getEventName()}`)
    this.#answer(G.TheAudio!, 'hasMusicTrackCompleted', (track, times) => ` ${track} ${times}`)

    beginAgain(log.begin)
    const logic = G.TheGameLogic!
    const update = logic.update.bind(logic)
    logic.update = () => this.#round(update)
  }

  #answer(object: object, name: string, about: (...args: unknown[]) => string = () => ''): void {
    const functions = object as Record<string, (...args: unknown[]) => unknown>
    const ask = functions[name]!.bind(object)
    functions[name] = (...args) => {
      const known = this.#isInRound ? this.#questions.get(name + about(...args)) : undefined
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
    }
  }

  #round(update: () => void): void {
    clearOrders()
    for (let order; (order = this.log.orders[this.#order]) && order[0] <= this.rounds; this.#order++) give(order)
    const frame = G.TheGameLogic!.getFrame()
    this.#isInRound = true
    try {
      update()
    } finally {
      this.#isInRound = false
    }
    const crc = this.#sums.get(this.rounds)
    if (crc !== undefined && crc !== G.TheGameLogic!.m_CRC >>> 0) this.#part(frame, 'the checksum')
    if (this.rounds < this.#seeds.length && this.#seeds[this.rounds] !== seedSum()) this.#part(frame, 'the random numbers')
    this.rounds++
  }

  #part(frame: number, what: string): void {
    this.parting ??= { round: this.rounds, frame, what }
  }
}
