import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, type DisconnectMenu, G, LANRoom, Money } from '../src/engine/all.ts'
import type { Lobby } from '../src/net/lobby.ts'
import { type Held, type Room, usualWaiting } from '../src/net/protocol.ts'

test('whoever is gone himself is told that, and hears nothing of the others until they had time to come back too', () => {
  let now = 1_000_000
  Clock.timeGetTime = () => now
  const seat = (place: number) => ({ place, kind: 'player' as const, id: place + 1, name: `P${place}`, isHere: true, isReady: false, loaded: 100, isOut: false, isLetGo: false, left: 0, asksPause: false, without: [], delay: 0, values: new Map() })
  const roomWith = (held: Held | null): Room => ({ code: 'x', host: 0, phase: 'playing', game: 1, seed: 1, held, slow: [], wait: usualWaiting(8), watch: 0, isLocked: false, back: null, changes: 0, values: new Map(), seats: Array.from({ length: 8 }, (_, place) => seat(place)), me: 0 })
  const told: object[] = []
  const lobby = { room: roomWith(null), isLost: false, setup: roomWith(null), closed: null, step() {}, events: () => [], tell: (letter: object) => void told.push(letter) }
  let shown: string[] = []
  G.TheGameLogic = { isInMultiplayerGame: () => true, isInGame: () => true } as unknown as typeof G.TheGameLogic
  G.TheNetwork = {} as typeof G.TheNetwork
  G.TheDisconnectMenu = { hideScreen: () => void (shown = []), showScreen() {}, isScreenVisible: () => shown.length > 0, setPlayers: players => void (shown = players.map(({ name }) => name)) } as DisconnectMenu
  G.TheWritableGlobalData = { m_defaultStartingCash: new Money() } as typeof G.TheWritableGlobalData
  const room = new LANRoom(lobby as unknown as Lobby)
  Object.assign(room, { m_isShown: true, m_begun: 1 })
  room.m_currentGame.m_inProgress = true
  const words: string[] = []
  room.say = word => void words.push(word)
  const pass = (seconds: number): void => {
    for (let i = 0; i < seconds * 10; i++) {
      now += 100
      room.update()
    }
  }
  // Another one is missing: as always.
  pass(1)
  lobby.room = { ...roomWith({ reason: 'gone', slots: [1] }), slow: [2] }
  pass(1)
  assert.deepEqual(shown, [])
  pass(2)
  assert.deepEqual([shown, room.getSlow().map(({ name }) => name)], [['P1'], ['P2']])
  // Now this player's own line goes too.
  lobby.isLost = true
  pass(1)
  assert.deepEqual([shown, words, room.getSlow()], [[], ['Reconnecting'], []])
  room.RequestGoOnWithout(1)
  assert.deepEqual(told, [])
  pass(20)
  assert.deepEqual([shown, words], [[], ['Reconnecting']])
  // He is back, and has to catch up first.
  lobby.isLost = false
  lobby.room = roomWith({ reason: 'gone', slots: [0, 1] })
  pass(10)
  assert.deepEqual([shown, words], [[], ['Reconnecting', 'Connected']])
  lobby.room = roomWith({ reason: 'gone', slots: [1] })
  pass(5)
  assert.deepEqual(shown, [])
  pass(5)
  assert.deepEqual(shown, ['P1'])
})
