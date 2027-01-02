// The rules of the engine in Rust on a thread of their own (rust/engine/src/desk.rs): the page hears of several frames at once, some time behind, and every order has to stand in its recording in the frame in which it counted.

import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { CommandList, G, GameMessage, GameMessage_Type, ScriptEngine_TFade } from '../src/engine/all.ts'
import { RustLogic } from '../src/rust/logic.ts'

const before = { ...G }
afterEach(() => void Object.assign(G, before))

/** In the place of the program: what was said to it, and what it has laid down. */
class Desk {
  readonly buffer = new ArrayBuffer(1 << 16)
  readonly heard: string[] = []
  private size = 0
  private words = 0
  /** Of frames that are over: how many orders counted in each, */
  ran: number[] = []
  /** and in a room which one of the line each was */
  of: number[] = []
  private frame = 5
  exports = {
    _initialize() {}, room: (size: number) => (this.size = size, 1 << 15), play_rows: () => 0, play_words: () => this.words, play_sit() {}, play_eyes() {}, play_frame() {},
    play_go: () => 1, play_say: () => void this.heard.push(`${new Int32Array(this.buffer.slice(1 << 15, (1 << 15) + this.size))[0]}`),
    play_ahead: () => {}, play_rest: () => void this.heard.push('rest'),
    play_news: () => {
      if (this.ran.length === 0) return 0
      const rows = this.ran.splice(0).flatMap(said => [1, said, 2000, 500, 300, 0, 0, this.of.shift() ?? 0, 0, this.frame++, 60, 0, 0, 0, 0])
      new Int32Array(this.buffer).set([rows.length / 15, ...rows])
      this.words = rows.length + 1
      return 1
    },
  }
}

const recorded: [frame: number, type: GameMessage_Type][] = []
let desk: Desk, logic: RustLogic
beforeEach(() => {
  recorded.length = 0
  desk = new Desk()
  const game = { m_frame: 5, getFrame: () => game.m_frame, isInGame: () => true, isInSinglePlayerGame: () => false, isInReplayGame: () => false, m_startNewGame: false, isPaused: false, m_movedObjects: [], logicMessageDispatcher() {} }, quiet = { UPDATE() {}, setFrame() {} }
  const record = (): void => {
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) recorded.push([game.m_frame, msg.getType()])
  }
  Object.assign(G, {
    TheGameLogic: game, TheCommandList: new CommandList(), TheGameClient: quiet, TheTerrainLogic: quiet, TheVictoryConditions: quiet, TheNetwork: null, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => 2, isLogicalRetaliationModeEnabled: () => false }) }, TheWritableGlobalData: { m_headless: true, m_clientRetaliationModeEnabled: false },
    TheScriptEngine: { m_closeWindowTimer: 0, m_endGameTimer: 0, m_fade: ScriptEngine_TFade.FADE_NONE }, TheRecorder: { getMode: () => 0, UPDATE: record },
  } as unknown as typeof G)
  logic = new RustLogic({ exports: desk.exports, memory: { buffer: desk.buffer }, end() {} } as unknown as ConstructorParameters<typeof RustLogic>[0], 'TEST', 1, [], () => {}, false, true)
  Object.assign(logic, { frame: 5, beganAt: 1, hasHooks: true, scripts: { answers: () => [] }, eyes: { tell: () => new Uint8Array(0) }, together: { record, behind() {}, hear() {}, isLate: false, isHealing: false } })
})
const order = (type: GameMessage_Type): void => G.TheCommandList!.appendMessage(new GameMessage(type))
const waiting = (): GameMessage_Type[] => {
  const all: GameMessage_Type[] = []
  for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) all.push(msg.getType())
  return all
}
const { MSG_DO_STOP, MSG_DO_SCATTER, MSG_CLEAR_GAME_DATA, MSG_SET_REPLAY_CAMERA } = GameMessage_Type

test('an order stands in the frame in which it counted, however late the page hears of that', () => {
  const frames: number[] = []
  logic.onFrame = () => void frames.push(G.TheGameLogic!.getFrame())
  assert.ok(logic.goes(33))
  order(MSG_DO_STOP)
  logic.say()
  order(MSG_DO_SCATTER)
  logic.say()
  assert.deepEqual([desk.heard, waiting()], [[`${MSG_DO_STOP}`, `${MSG_DO_SCATTER}`], []])
  // Three frames had nothing to do, then both came, and the page was busy all the while.
  desk.ran = [0, 0, 0, 2, 0]
  assert.equal(logic.news(), 5)
  assert.equal(frames.length, 5)
  assert.deepEqual(recorded, [[8, MSG_DO_STOP], [8, MSG_DO_SCATTER]])
  assert.equal(logic.news(), 0)
})

test('an order for which no frame has come before the rules stand still is not lost, and stays before what came behind it', () => {
  assert.ok(logic.goes(33))
  order(MSG_DO_STOP)
  logic.say()
  desk.ran = [0]
  order(MSG_DO_SCATTER)
  logic.rest()
  assert.deepEqual([waiting(), recorded], [[MSG_DO_STOP, MSG_DO_SCATTER], []])
})

test('the game does not end beside the rules: they stand still first', () => {
  assert.ok(logic.goes(33))
  order(MSG_CLEAR_GAME_DATA)
  logic.say()
  assert.deepEqual(waiting(), [MSG_CLEAR_GAME_DATA])
  assert.equal(logic.goes(33), false)
  assert.ok(desk.heard.includes('rest') && !logic.isFree)
})

// The engine lets its stream flow before a frame that no picture was made of: an order that came out of it there was obeyed by the page alone, and the end of the game cleared the world under what was still being read.
test('what the player orders while several frames are read counts in none of them, and is not lost', () => {
  assert.ok(logic.goes(33))
  order(MSG_DO_STOP)
  logic.say()
  let isFirst = true
  logic.onFrame = () => {
    if (!isFirst) return
    isFirst = false
    order(MSG_DO_SCATTER)
    order(MSG_CLEAR_GAME_DATA)
  }
  desk.ran = [0, 1, 0]
  assert.equal(logic.news(), 3)
  assert.deepEqual([recorded, waiting()], [[[6, MSG_DO_STOP]], [MSG_DO_SCATTER, MSG_CLEAR_GAME_DATA]])
})


test('whoever leaves a game, or loads another, hears nothing more of it', () => {
  const game = G.TheGameLogic as unknown as { isInGame: () => boolean; m_frame: number; m_startNewGame: boolean }
  for (const leave of [() => (game.isInGame = () => false), () => (game.m_startNewGame = true), () => (game.m_frame = 300)]) {
    Object.assign(game, { isInGame: () => true, m_frame: 5, m_startNewGame: false })
    let frames = 0
    logic.onFrame = () => void frames++
    assert.ok(logic.goes(33))
    order(MSG_DO_STOP)
    logic.say()
    // What stood there is gone, and the rules are two frames farther, in which somebody was made for whom there is no player any more.
    leave()
    desk.ran = [0, 1]
    assert.equal(logic.goes(33), false)
    assert.deepEqual([frames, desk.ran, waiting(), recorded], [0, [], [], []])
  }
})

// A letter of the rules was laid over one that the page had not read (rust/engine/src/desk.rs): it took each frame for the one before it, for the rest of the match, and nobody heard of it.
test('in a room the page knows when a frame of the rules is another one than it takes it for', () => {
  const astray: number[][] = [], coming = [6, 7, 8, 9].map(frame => ({ frame, messages: [], wait: 0, asks: null, standing: new Uint8Array(8) }))
  G.TheNetwork = { isInGame: () => true, isCatchingUp: () => false, m_line: { until: () => 0 }, ahead: () => coming.splice(0), hasRun() {} } as unknown as typeof G.TheNetwork
  Object.assign((logic as unknown as { together: object }).together, { behindAhead() {}, goesAstray: (...frames: number[]) => void astray.push(frames) })
  assert.ok(logic.goes(33))
  Object.assign(desk, { ran: [1, 1], of: [6, 7] })
  assert.deepEqual([logic.news(), astray], [2, []])
  Object.assign(desk, { ran: [1], of: [9] })
  assert.deepEqual([logic.news(), astray], [1, [[9, 8]]])
})

// It was put back in each round, 30 times a second, and each round walked through all of it: after minutes the largest part of the page's time in a room, and growing.
test('in a room what concerns this machine alone stands once in the recording and is gone, and an order that has not gone out yet stays', () => {
  Object.assign(G, { TheNetwork: { isInGame: () => true, hasRun() {}, ahead: () => [] } })
  logic.isFree = true
  order(MSG_DO_STOP)
  for (let round = 0; round < 50; round++) {
    order(MSG_SET_REPLAY_CAMERA)
    desk.ran = [0, 0]
    logic.news()
  }
  assert.deepEqual(waiting(), [MSG_DO_STOP])
  assert.equal(recorded.length, 50)
  assert.ok(recorded.every(([, type]) => type === MSG_SET_REPLAY_CAMERA))
  order(MSG_CLEAR_GAME_DATA)
  desk.ran = [0]
  logic.news()
  assert.deepEqual(waiting(), [MSG_DO_STOP, MSG_CLEAR_GAME_DATA], 'the end of the game is for the rules, which stand still first')
})
