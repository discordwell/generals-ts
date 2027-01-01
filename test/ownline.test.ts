import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, G, LANRoom, Money } from '../src/engine/all.ts'
import type { Lobby } from '../src/net/lobby.ts'
import { type Held, type Room, SLOTS, usualWaiting } from '../src/net/protocol.ts'

test('whoever is gone himself is told that, and hears nothing of the others until they had time to come back too', () => {
  let now = 1_000_000
  Clock.timeGetTime = () => now
  const seat = (place: number) => ({ place, kind: 'player' as const, id: place + 1, name: `P${place}`, isHere: true, isReady: false, loaded: 100, isOut: false, isLetGo: false, left: 30_000, asksPause: false, isBeside: false, without: [], delay: 0, values: new Map() })
  const roomWith = (held: Held | null): Room => ({ code: 'x', host: 0, phase: 'playing', game: 1, seed: 1, held, slow: [], wait: usualWaiting(4), watch: 0, isLocked: false, beside: null, main: null, back: null, battle: null, changes: 0, values: new Map(), seats: Array.from({ length: 8 }, (_, place) => seat(place)), me: 0 })
  const told: object[] = []
  const lobby = { room: roomWith(null), isLost: false, setup: roomWith(null), closed: null, step() {}, events: () => [], tell: (letter: object) => void told.push(letter) }
  G.TheGameLogic = { isInMultiplayerGame: () => true, isInGame: () => true } as unknown as typeof G.TheGameLogic
  G.TheNetwork = { isInGame: () => false } as unknown as typeof G.TheNetwork
  G.TheWritableGlobalData = { m_defaultStartingCash: new Money() } as typeof G.TheWritableGlobalData
  const room = new LANRoom(lobby as unknown as Lobby)
  Object.assign(room, { m_isShown: true, m_begun: 1 })
  room.m_currentGame.m_inProgress = true
  const words: string[] = []
  room.say = word => void words.push(word)
  const shown = (): string[] => room.getGone().map(({ name }) => name)
  const pass = (seconds: number): void => {
    for (let i = 0; i < seconds * 10; i++) {
      now += 100
      room.update()
    }
  }
  // Another one is missing: as always.
  pass(1)
  lobby.room = { ...roomWith({ reason: 'gone', slots: [1], left: 0 }), slow: [0, 2] }
  pass(1)
  assert.deepEqual(shown(), [])
  pass(2)
  assert.deepEqual([shown(), room.isSlow()], [['P1'], true])
  // Now this player's own line goes too.
  lobby.isLost = true
  pass(1)
  assert.deepEqual([shown(), words, room.isSlow(), room.getWithout()], [[], ['Reconnecting'], false, 'Reconnecting'])
  room.RequestGoOnWithout(1)
  assert.deepEqual(told, [])
  pass(20)
  assert.deepEqual([shown(), words], [[], ['Reconnecting']])
  // He is back, and has to catch up first.
  lobby.isLost = false
  lobby.room = roomWith({ reason: 'gone', slots: [0, 1], left: 0 })
  pass(10)
  assert.deepEqual([shown(), words, room.getWithout()], [[], ['Reconnecting', 'Connected'], ''])
  lobby.room = roomWith({ reason: 'gone', slots: [1], left: 0 })
  pass(5)
  assert.deepEqual(shown(), [])
  pass(5)
  assert.deepEqual(shown(), ['P1'])
})

test('whoever has his army led by a computer is told that it is his, and the others whose it is', () => {
  const lobby = { room: null, isLost: false, setup: null, closed: null, step() {}, events: () => [], tell() {} }, words: string[] = []
  const room = new LANRoom(lobby as unknown as Lobby), seats = [{ place: 0, name: 'Fred', isLetGo: true, isOut: false }, { place: 1, name: 'Anna', isLetGo: false, isOut: false }]
  Object.assign(room, { m_room: { me: 0, seats, values: new Map(), wait: usualWaiting(8) }, say: (word: string) => void words.push(word) })
  Object.assign(room.m_currentGame, { getConstSlot: (slot: number) => ({ getName: () => seats[slot]!.name }) })
  Object.assign(G, { TheNetwork: { getLocalPlayerID: () => 0 }, TheAudio: { addAudioEvent() {} } })
  const hear = (slot: number, change: string): void => (room as unknown as { OnChange(change: object): void }).OnChange({ slot, change })
  hear(1, 'computer')
  hear(0, 'computer')
  assert.equal(room.getWithout(), 'A computer plays your army until you have caught up.')
  hear(0, 'back')
  assert.equal(room.getWithout(), '')
  // The host has sent her away.
  seats[1]!.isOut = true
  hear(1, 'computer')
  assert.deepEqual(words, ['A computer plays for Anna until they are back.', 'A computer plays your army until you have caught up.', 'You have your army back.', 'A computer plays for Anna.'])
})

test('whoever looks at the score while the others play on is not told that a computer plays his army, or that they have paused', () => {
  const lobby = { room: null, isLost: false, setup: { game: 1 }, closed: null, progress: { ran: 9, closed: 900 }, step() {}, events: () => [], tell() {} }
  const room = new LANRoom(lobby as unknown as Lobby), now = { me: 0, seats: [{ isLetGo: true, isOut: true }], phase: 'playing', game: 1, watch: 0, held: null, wait: usualWaiting(2), values: new Map() }
  Object.assign(room, { m_room: now, m_without: 'computer' })
  room.m_currentGame.m_inProgress = true
  const says = (network: object | null, held: Held | null = null): string => {
    G.TheNetwork = network as typeof G.TheNetwork
    Object.assign(room, { m_room: { ...now, held } })
    return room.getWithout()
  }
  const pause: Held = { reason: 'pause', slots: [1], left: 0 }
  assert.deepEqual([says({}), says({}, pause), room.hasLeft()], ['A computer plays your army until you have caught up.', 'Paused. Shift P to go on.', false])
  assert.deepEqual([says(null), says(null, pause), room.hasLeft()], ['', '', true])
  room.m_currentGame.m_inProgress = false
  assert.equal(room.hasLeft(), false)
})

test('whoever sees a match three minutes late is told why it has not begun yet', () => {
  let now = 1_000_000
  Clock.timeGetTime = () => now
  const roomWith = (phase: Room['phase']): Room => ({ code: 'x', host: 0, phase, game: 1, seed: 1, held: null, slow: [], wait: usualWaiting(2), watch: 180, isLocked: false, beside: null, main: null, back: null, battle: null, changes: 0, values: new Map(), seats: [], me: SLOTS })
  const lobby = { room: roomWith('loading'), isLost: false, setup: null, closed: null, progress: { ran: 0, closed: 0 }, step() {}, events: () => [], tell() {} }
  const room = new LANRoom(lobby as unknown as Lobby), inner = room as unknown as { m_room: Room; countDown(isNews: boolean): void }
  const at = (phase: Room['phase'], seconds: number): string => {
    now += seconds * 1000
    const isNews = phase !== inner.m_room?.phase
    if (isNews) inner.m_room = roomWith(phase)
    inner.countDown(isNews)
    return room.getWithout()
  }
  assert.deepEqual([at('loading', 0), at('playing', 5), at('playing', 19)], ['', 'You see this match 3 min late. It begins in 3:00.', 'You see this match 3 min late. It begins in 2:41.'])
  lobby.progress.ran = 1
  assert.equal(at('playing', 161), '')
})

test('as long as all have paused it says so, and how it goes on', () => {
  const held: Held = { reason: 'pause', slots: [0, 1], left: 0 }, lobby = { room: null, isLost: false, setup: { game: 1 }, closed: null, progress: { ran: 9, closed: 9 }, step() {}, events: () => [], tell() {} }
  const room = new LANRoom(lobby as unknown as Lobby), now = { me: 0, seats: [], phase: 'playing', game: 1, watch: 0, held, values: new Map() }
  Object.assign(room, { m_room: now })
  assert.equal(room.getWithout(), 'Paused. Shift P to go on.')
  Object.assign(room, { m_room: { ...now, held: null, seats: [{ isLetGo: false, isOut: false }], wait: usualWaiting(2) } })
  assert.equal(room.getWithout(), '')
})

test('in a match of many all read who has paused and how long it still lasts, also between two letters of the relay', () => {
  let now = 1_000_000
  Clock.timeGetTime = () => now
  const seats = Array.from({ length: 9 }, (_, place) => ({ place, kind: 'player', name: `P${place}`, left: 0, loaded: 100, isHere: true, isOut: false, isLetGo: false })), room = { me: 3, host: 1, seats, phase: 'playing', game: 1, watch: 0, slow: [], held: { reason: 'pause', slots: [], left: 165_000 }, values: new Map() }
  const lobby = { room: null, isLost: false, setup: { game: 1, seats }, closed: null, speed: 1, progress: { ran: 9, closed: 9 }, step() {}, events: () => [], tell() {} }
  const engine = new LANRoom(lobby as unknown as Lobby), inner = engine as unknown as { m_room: unknown; countDown(isNews: boolean): void }
  const says = (me: number, seconds: number, isNews = false): string => {
    now += seconds * 1000
    inner.m_room = { ...room, me }
    inner.countDown(isNews)
    return engine.getWithout()
  }
  assert.deepEqual([says(3, 0, true), says(3, 20), says(1, 40, true)], ['Paused by P1. 2:45', 'Paused by P1. 2:25', 'Paused by P1. 1:45 Shift P to go on.'])
})

test('whoever still looks at the score of a match beside a large one does not count as one who only waits there, and is not taken away from it', () => {
  const main = { code: 'y', isPlaying: false, isMany: true, starts: '', needs: [] }
  const room = new LANRoom({ room: null, isLost: false, closed: null, step() {}, events: () => [] } as unknown as Lobby)
  Object.assign(room, { m_room: { code: 'x', host: 0, phase: 'room', game: 1, seed: 1, held: null, slow: [], wait: usualWaiting(2), watch: 0, isLocked: false, beside: null, main, back: null, battle: null, changes: 0, values: new Map(), seats: [], me: 0 } satisfies Room })
  room.m_currentGame.m_inProgress = true
  assert.equal(room.getBeside()!.isPlaying, true)
  room.m_currentGame.m_inProgress = false
  assert.equal(room.getBeside()!.isPlaying, false)
})
