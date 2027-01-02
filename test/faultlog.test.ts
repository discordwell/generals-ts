// The log of a game out of which it is played again (src/browser/page/faultlog.ts)
import assert from 'node:assert/strict'
import test from 'node:test'
import { G, GAME_SKIRMISH, GameMessage, GameMessage_Type } from '../src/engine/all.ts'
import type { Link } from '../src/browser/link.ts'
import { type Piece, toLine } from '../src/browser/page/faultfile.ts'
import { keepFaultLog } from '../src/browser/page/faultlog.ts'
import type { RunningFile } from '../src/browser/storage.ts'

// On 1 January 2027 a game waited behind its loading screen for the card, each time counted as a round: 74,208 of them up to frame 701. When the file was played, where nobody waits, each order came so much later, and the game was another one in its second round.
test('an order has the round that it has when the file is played, however long the game has waited for the card', () => {
  Object.assign(globalThis, { addEventListener() {} }) // In a page errors that nobody has caught come there.
  const nothing = (): number => 0, before = { ...G }, pieces: Piece[] = []
  let frame = 0, waits = 0, first: GameMessage | null = null
  const logic = {
    m_isWaitingForOthers: false, m_CRC: 0, getFrame: () => frame, getGameMode: () => GAME_SKIRMISH, isInGame: () => false,
    update() {
      logic.m_isWaitingForOthers = --waits > 0
      if (!logic.m_isWaitingForOthers) frame++
    },
  }
  try {
    Object.assign(G, {
      TheGameLogic: logic, TheGameState: { saveGame: nothing, loadGame: nothing }, TheNetwork: null, TheGameEngine: null, TheMapCache: { getUserMapDir: () => 'of the player' }, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: nothing }) }, TheCommandList: { m_lastMessage: null, getFirstMessage: () => first },
      TheTacticalView: { isTimeFrozen: nothing, isCameraMovementFinished: nothing }, TheDisplay: { isMoviePlaying: nothing, getWidth: nothing, getHeight: nothing }, TheGameLODManager: { getStaticLODLevel: nothing, getSlowDeathScale: nothing, isDebrisSkipped: nothing },
      TheInGameUI: { getFrameSelectionChanged: nothing, getAllSelectedDrawables: () => [] }, TheAudio: { getAudioLengthMS: nothing, hasMusicTrackCompleted: nothing },
      TheWritableGlobalData: { m_mapName: '', m_pendingFile: '' }, TheCampaignManager: { getCurrentCampaign: () => null, getCurrentMission: () => null, getGameDifficulty: nothing, getRankPoints: nothing },
    })
    const log = keepFaultLog({ on() {}, send: (kind: string, data: unknown) => void (kind === 'fault piece' && pieces.push(data as Piece)) } as unknown as Link, [], () => '')
    log.watch()
    const say = (kind: GameMessage_Type): void => {
      first = new GameMessage(kind)
      logic.update()
      first = null
    }
    G.TheGameLogic!.update()
    first = new GameMessage(GameMessage_Type.MSG_NEW_GAME)
    first.appendIntegerArgument(GAME_SKIRMISH)
    waits = 500
    logic.update()
    first = null
    while (logic.m_isWaitingForOthers) logic.update()
    for (let i = 0; i < 9; i++) logic.update()
    say(GameMessage_Type.MSG_DO_STOP)
  } finally {
    Object.assign(G, before)
  }
  const orders = pieces.flatMap(piece => piece.orders)
  assert.deepEqual(orders.map(([round, kind]) => [round, kind]), [[0, GameMessage_Type.MSG_NEW_GAME], [10, GameMessage_Type.MSG_DO_STOP]])
})

test('a saved game of fifty megabytes goes into the journal behind the rounds, and what is told meanwhile stands behind it', () => {
  const heard = new Map<string, (data: unknown) => void>(), written: Uint8Array[] = []
  Object.assign(globalThis, { addEventListener() {} }) // In a page errors that nobody has caught come there.
  const log = keepFaultLog({ on: (kind: string, hears: (data: unknown) => void) => void heard.set(kind, hears), send() {} } as unknown as Link, [], () => '')
  log.journal({ write: (piece: Uint8Array) => void written.push(piece.slice()) } as unknown as RunningFile)
  const tell = (data: unknown): void => heard.get('fault visit')!(data), text = (): string => Buffer.concat(written).toString()
  tell('small')
  assert.equal(text(), toLine('fault visit' as never, 'small' as never), 'what is small is there at once')
  // A letter of more than one byte, and of more than one unit, may lie where a piece ends.
  const large = `a${'😀'.repeat(400_000)}${'aü€😀'.repeat(400_000)}`
  tell(large)
  tell('behind it')
  assert.equal(written.length, 1, 'nobody waits for what is large')
  const before = G.TheInGameUI
  G.TheInGameUI = { isQuitMenuVisible: () => false } as unknown as NonNullable<typeof G.TheInGameUI>
  try {
    for (let round = 0; round < 20; round++) log.round()
  } finally {
    G.TheInGameUI = before
  }
  assert.ok(written.every(piece => piece.length <= 1 << 19))
  assert.equal(text(), ['small', large, 'behind it'].map(data => toLine('fault visit' as never, data as never)).join(''))
})
