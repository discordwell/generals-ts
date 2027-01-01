// What the engine in Rust and the line to the others say to each other (Together in src/rust/line.ts).

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CommandList, G, type GameInfo, GameMessage, GameMessage_Type, Network, type Player, orderToBytes } from '../src/engine/all.ts'
import type { FrameEntry, Line, States } from '../src/net/line.ts'
import { type Healer, Together } from '../src/rust/line.ts'

const { TheCommandList, ThePlayerList, TheNameKeyGenerator, TheNetwork } = G
afterEach(() => void Object.assign(G, { TheCommandList, ThePlayerList, TheNameKeyGenerator, TheNetwork }))

test('a round that still runs when the game is over stops nobody', () => {
  const network = { m_line: {}, onRound: null as (() => void) | null }
  G.TheNetwork = network as unknown as typeof G.TheNetwork
  new Together({} as Healer)
  G.TheNetwork = null
  assert.doesNotThrow(() => network.onRound!())
})

test('whoever goes on from the state of another machine knows whose army stands still and who has gone', () => {
  const player = (slot: number): Player => ({ getPlayerIndex: () => slot + 2 }) as Player
  G.TheNameKeyGenerator = { nameToKey: (name: string) => Number(name.at(-1)) } as typeof G.TheNameKeyGenerator
  G.ThePlayerList = { findPlayerWithNameKey: player, getLocalPlayer: () => player(0) } as typeof G.ThePlayerList
  const stop: (slot: number) => FrameEntry = slot => ({ slot, bytes: orderToBytes(new GameMessage(GameMessage_Type.MSG_DO_STOP))! })
  const frames: FrameEntry[][] = [[{ slot: 1, change: 'stands' }, { slot: 2, change: 'left' }], [stop(0), stop(1), stop(2)]]
  const given: Uint8Array[] = [], state = Uint8Array.of(7, 8, 9)
  let taken: readonly number[] = []
  const healer = { sum: () => 5, state: () => state, take: (bytes: Uint8Array) => { taken = [...bytes]; return true } } as Partial<Healer> as Healer
  const begin = (line: Partial<Line & States>): Network => {
    const network = new Network({ take: (frame: number) => frames[frame - 1] ?? null, send() {}, ran() {}, loaded() {}, events: () => [], ...line } as Line & States, { getConstSlot: () => ({ isHuman: () => true }) } as unknown as GameInfo, 0)
    G.TheNetwork = network
    G.TheCommandList = new CommandList()
    network.loadProgressComplete()
    return network
  }
  const one = begin({ asks: () => 'state', give: (_, bytes) => void given.push(bytes) }), together = new Together(healer)
  one.update()
  together.behind()

  let coming: ReturnType<States['state']> = { frame: 1, bytes: given[0]! }
  const other = begin({ state: () => coming, took: () => { coming = null } })
  new Together(healer)
  other.liteupdate()
  assert.deepEqual(taken, [...state])
  other.update()
  const heard: number[] = []
  for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) heard.push(msg.getPlayerIndex())
  assert.deepEqual(heard, [2])
})
