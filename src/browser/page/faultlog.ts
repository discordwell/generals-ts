// Writes down each game while it runs, so that it can be played again without its player: faultfile.ts says what. The page's thread keeps it, since the worker may stop or never answer again.

import { type AudioEventRTS, CRC_RECALC, G, GAME_NONE, GAME_REPLAY, GAME_SHELL, GameInfoToAsciiString, type GameMessage, GameMessage_Type, NetworkFile, parentPath, pathKey, RandomValue, RecorderFile, ViewLocation, WouldMapTransfer, XferDisk } from '../../engine/all.ts'
import type { Link } from '../link.ts'
import type { RunningFile } from '../storage.ts'
import type { RustLogic } from '../../rust/logic.ts'
import { type Answer, type Beginning, type Details, listen, musicQuestion, type Order, type KeptFile, type Piece, type Place, seedSum, type Seeds, GlobalSettings, type Standing, type Sum, type Theft, toBase64, toLine } from './faultfile.ts'
import { behindReset, firstNew, Trail } from './faulttrail.ts'

/** So many rounds of the logic go to the page at once: three seconds. An order goes at once, before it is carried out. */
const AT_ONCE = 90
/** So many bytes of the journal go to the disk at once. The saved game of a large war has fifty megabytes as a line: that goes by pieces behind the rounds, and nobody waits for it while it is loaded. */
const PIECE = 1 << 19

export interface FaultLog {
  /** Whatever the page is told goes into this file too, for the case that the page is gone as well. Null where there can be none. */
  journal(file: RunningFile | null): void
  /** When the engine is ready. */
  watch(): void
  /** After each frame of the engine. */
  round(): void
  /** The engine has stopped. */
  failed(): void
}

const seedsNow = (): Seeds => ({
  client: [...RandomValue.theGameClientSeed], audio: [...RandomValue.theGameAudioSeed], logic: [...RandomValue.theGameLogicSeed], base: RandomValue.theGameLogicBaseSeed,
})

export function keepFaultLog(link: Link, times: number[], graphics: () => string): FaultLog {
  let orders: Order[] = []
  let answers: Answer[] = []
  let sums: Sum[] = []
  let thefts: Theft[] = []
  let saves: number[] = []
  const seeds = new Uint32Array(AT_ONCE)
  let waiting = 0
  /** Rounds since the game began. -1 before the first game. */
  let rounds = -1
  /** Of the logic behind the last round: a menu can clear the game away before the next. */
  let frame = 0
  let isInRound = false
  let isBroken = false
  let isMenuOpen = false

  /** What is said before there is a journal. */
  let lines: string[] | null = []
  let journal: RunningFile | null = null
  const write = (line: string): void => {
    if (journal === null) return void lines?.push(line)
    waitingLines.push(line)
    if (waitingLines.length === 1 && line.length * 3 <= PIECE) writePiece()
  }
  const waitingLines: string[] = []
  const piece = new Uint8Array(PIECE)
  function writePiece(): void {
    let length = 0
    while (waitingLines.length > 0) {
      // Chromium copies all of a string for encodeInto, also when a hundredth of it has room.
      const line = waitingLines[0]!, end = Math.min(line.length, PIECE - length), isCutInTwo = end < line.length && /[\ud800-\udbff]/.test(line.charAt(end - 1))
      const { read, written } = new TextEncoder().encodeInto(line.slice(0, isCutInTwo ? end - 1 : end), piece.subarray(length))
      length += written
      if (read < line.length) {
        waitingLines[0] = line.slice(read)
        break
      }
      waitingLines.shift()
    }
    try {
      if (length > 0) journal?.write(piece.subarray(0, length))
    } catch {
      journal = lines = null // There is no room for it. It would be of no use with a hole in it.
    }
  }
  for (const kind of ['fault about', 'fault visit']) link.on(kind, data => write(toLine(kind, data)))
  const say = (kind: string, data: unknown): void => {
    link.send(kind, data)
    if (journal !== null || lines !== null) write(toLine(kind, data))
  }
  listen(text => say('fault said', text))

  function standing(): Standing {
    let camera: Place | null = null
    if (G.TheTacticalView && G.TheGameLogic!.isInGame()) {
      const at = new ViewLocation()
      G.TheTacticalView.getLocation(at)
      camera = { x: at.m_pos.x, y: at.m_pos.y, z: at.m_pos.z, angle: at.m_angle, pitch: at.m_pitch, zoom: at.m_zoom }
    }
    return { rounds, frame, camera }
  }

  const inRust = (): RustLogic['kept'] | null => (G.TheGameEngine?.m_logicElsewhere as RustLogic | null)?.kept ?? null
  function send(): void {
    if (rounds < 0) return
    frame = Math.max(frame, G.TheGameLogic!.getFrame())
    say('fault piece', { orders, answers, sums, thefts, saves, seeds: seeds.slice(0, waiting), end: standing(), rust: inRust()?.news() } satisfies Piece)
    orders = []
    answers = []
    sums = []
    thefts = []
    saves = []
    waiting = 0
  }

  /** Nobody else has a map of the player's own. */
  function ownMap(path: string): KeptFile[] {
    const folder = `${parentPath(pathKey(path))}\\`
    return !WouldMapTransfer(path) ? [] : XferDisk.files.keys().filter(name => pathKey(name).startsWith(folder)).map(name => ({ name, content: toBase64(XferDisk.files.get(name)!) }))
  }

  function begin(kind: Beginning['kind'], mode: number, map: string, file?: { name: string; path: string }): void {
    send()
    rounds = 0
    asked.clear()
    const campaigns = G.TheCampaignManager!
    const content = file && XferDisk.files.get(file.path)
    say('fault begin', {
      kind, mode, mapName: G.TheWritableGlobalData!.m_mapName, pendingFile: G.TheWritableGlobalData!.m_pendingFile, frame: G.TheGameLogic!.getFrame(),
      skirmish: G.TheSkirmishGameInfo && GameInfoToAsciiString(G.TheSkirmishGameInfo), challenge: G.TheChallengeGameInfo && GameInfoToAsciiString(G.TheChallengeGameInfo),
      network: G.TheNetwork && { settings: GameInfoToAsciiString(G.TheNetwork.getGameInfo()), slot: G.TheNetwork.getLocalPlayerID() },
      settings: Object.fromEntries(GlobalSettings.map(name => [name, G.TheWritableGlobalData![name]])),
      campaign: {
        name: campaigns.getCurrentCampaign()?.m_name ?? '', mission: campaigns.getCurrentMission()?.m_name ?? '', difficulty: campaigns.getGameDifficulty(), rankPoints: campaigns.getRankPoints(),
        playerTemplate: G.TheChallengeGenerals?.getCurrentPlayerTemplateNum() ?? 0,
      },
      seeds: seedsNow(),
      ...(content && { file: { name: file.name, content: toBase64(content) } }), map: ownMap(map),
    } satisfies Beginning)
  }

  /** What of the command list the logic will act upon. Its own checksum comes to it by the same way, and in each frame where the camera is, which only somebody who watches a recording needs. */
  function takeOrders(): void {
    // While a script holds the time the orders stay in the list, for the round in which it goes on.
    for (let msg = firstNew(kept); msg; msg = msg.next()) {
      const type = msg.getType()
      if (type === GameMessage_Type.MSG_LOGIC_CRC || type === GameMessage_Type.MSG_SET_REPLAY_CAMERA) continue
      if (type === GameMessage_Type.MSG_NEW_GAME) {
        const mode = msg.getArgument(0).integer
        const recording = mode === GAME_REPLAY ? G.TheRecorder!.getCurrentReplayFilename() : ''
        begin('new', mode, G.TheWritableGlobalData!.m_pendingFile || G.TheWritableGlobalData!.m_mapName, recording === '' ? undefined : { name: recording, path: G.TheRecorder!.getReplayDir() + recording })
      } else if (type !== GameMessage_Type.MSG_CLEAR_GAME_DATA && (type <= GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES || type >= GameMessage_Type.MSG_END_NETWORK_MESSAGES)) continue
      if (rounds < 0) continue
      const order: Order = [rounds, type, msg.getPlayerIndex()]
      for (let arg = msg.m_argList; arg; arg = arg.m_next) order.push([arg.m_type, ...arg.m_data.ints])
      orders.push(order)
    }
    if (orders.length > 0) send()
  }

  /** The last message that was in the list behind the round before. */
  let kept: GameMessage | null = null

  function watchRounds(): void {
    const logic = G.TheGameLogic!
    const update = logic.update.bind(logic)
    const trail = new Trail(false)
    /** seedSum() behind the last round, and who has taken a number since then. */
    let seed = 0
    let thief = ''
    RandomValue.TheJudgeDrawLog = kind => {
      if (!isInRound && thief === '' && !kind.startsWith('client')) thief = new Error('the client takes random numbers of the simulation').stack ?? ''
    }
    logic.update = () => {
      takeOrders()
      if (rounds > 0 && seedSum() !== seed) thefts.push([rounds, [...RandomValue.theGameLogicSeed], thief])
      thief = ''
      trail.clear()
      const before = logic.getFrame()
      const waits = G.TheNetwork?.m_waits
      isInRound = isBroken = true
      update()
      isInRound = isBroken = false
      kept = G.TheCommandList!.m_lastMessage
      frame = logic.getFrame()
      if (rounds < 0) return
      if (G.TheNetwork?.m_waits !== waits || logic.m_isWaitingForOthers) {
        seed = seedSum() // Nobody waits for the others or for the card when the file is played: all this is one round.
        return
      }
      if (frame !== before && before % RecorderFile.REPLAY_CRC_INTERVAL === 0 && logic.getGameMode() !== GAME_SHELL && logic.getGameMode() !== GAME_NONE) sums.push([rounds, before, logic.m_CRC >>> 0, toBase64(trail.bytes)])
      rounds++
      seeds[waiting++] = seed = seedSum()
      if (waiting === AT_ONCE) send()
    }
    const state = G.TheGameState!
    const saveGame = state.saveGame.bind(state)
    state.saveGame = (...about) => {
      if (rounds >= 0) saves.push(rounds)
      return saveGame(...about)
    }
    const loadGame = state.loadGame.bind(state)
    state.loadGame = info => {
      begin('load', GAME_NONE, info.saveGameInfo.pristineMapName, { name: info.filename, path: state.getFilePathInSaveDirectory(info.filename) })
      behindReset(() => say('fault seeds', seedsNow()))
      const code = loadGame(info)
      frame = logic.getFrame()
      return code
    }
  }

  /** By the question: the last answer, and how often it was asked in which round. */
  const asked = new Map<string, { answer: Answer[3]; text: string; round: number; count: number }>()
  function note(question: string, answer: Answer[3]): void {
    let last = asked.get(question)
    if (last === undefined) asked.set(question, (last = { answer: false, text: '', round: -1, count: 0 }))
    if (last.round !== rounds) {
      last.round = rounds
      last.count = 0
    }
    const before = last.count++
    if (last.text !== '' && last.answer === answer) return
    const text = String(answer)
    if (last.text === text) return
    last.answer = answer
    last.text = text
    answers.push([rounds, before, question, answer])
  }

  /** The questions of the simulation to the client. faultplay.ts gives the same answers again. */
  function watchQuestions(): void {
    const watch = <A extends unknown[], R>(object: object, name: string, noteOf: (result: R, ...args: A) => void): void => {
      const functions = object as Record<string, (...args: A) => R>
      const ask = functions[name]!.bind(object)
      functions[name] = (...args) => {
        const result = ask(...args)
        if (isInRound && rounds >= 0) noteOf(result, ...args)
        return result
      }
    }
    for (const name of ['isTimeFrozen', 'isCameraMovementFinished']) watch(G.TheTacticalView!, name, (is: boolean) => note(name, is))
    watch(G.TheDisplay!, 'isMoviePlaying', (is: boolean) => note('isMoviePlaying', is))
    watch(G.TheGameLODManager!, 'getStaticLODLevel', (level: number) => note('getStaticLODLevel', level))
    watch(G.TheGameLODManager!, 'getSlowDeathScale', (scale: number) => note('getSlowDeathScale', scale))
    watch(G.TheGameLODManager!, 'isDebrisSkipped', (is: boolean) => note('isDebrisSkipped', is))
    watch(G.TheInGameUI!, 'getFrameSelectionChanged', (frame: number) => {
      const last = asked.get('getFrameSelectionChanged')?.answer
      note('getFrameSelectionChanged', frame)
      if (frame !== last) note('getAllSelectedDrawables', G.TheInGameUI!.getAllSelectedDrawables().map(drawable => drawable.getObject()?.getID() ?? 0))
    })
    watch(G.TheAudio!, 'getAudioLengthMS', (length: number, event: AudioEventRTS) => note(`getAudioLengthMS ${event.getEventName()}`, length))
    watch(G.TheAudio!, 'hasMusicTrackCompleted', (is: boolean, track: string, times: number) => note(musicQuestion(track, times), is))
  }

  function details(): Details {
    const options = XferDisk.files.keys().find(name => name.endsWith('\\Options.ini'))
    const isInGame = G.TheGameLogic?.isInGame() ?? false
    return {
      crc: isInGame && !isBroken ? G.TheGameLogic!.getCRC(CRC_RECALC) >>> 0 : null,
      selected: isInGame ? G.TheInGameUI!.getAllSelectedDrawables().map(drawable => ({ id: drawable.getObject()?.getID() ?? 0, name: drawable.getTemplate()!.getName() })) : [],
      times: times.slice(-300).map(time => Math.round(time * 10) / 10),
      graphics: graphics(), options: options === undefined ? '' : new TextDecoder().decode(XferDisk.files.get(options)),
      width: G.TheDisplay?.getWidth() ?? 0, height: G.TheDisplay?.getHeight() ?? 0, difference: NetworkFile.difference,
    }
  }
  /** Something of it may be what has broken. */
  function tell(): void {
    send()
    say('fault details', details())
  }
  link.on('fault', tell)

  return {
    journal(file) {
      const before = lines!.join('')
      journal = file
      lines = null
      write(before)
    },
    watch() {
      watchRounds()
      watchQuestions()
      const rust = inRust()
      if (rust) rust.onNews = send
      say('fault details', details()) // Without a game yet, for the case that it never answers.
    },
    round() {
      writePiece()
      const isOpen = G.TheInGameUI!.isQuitMenuVisible()
      if (isOpen === isMenuOpen) return
      isMenuOpen = isOpen
      link.send('fault menu', isOpen ? G.TheGameLogic!.getFrame() : null)
    },
    failed() {
      try {
        tell()
        while (waitingLines.length > 0) writePiece()
      } catch (error) {
        console.error(error)
      }
    },
  }
}
