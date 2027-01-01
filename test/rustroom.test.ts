// What the engine in Rust and the line to the others say to each other (Together in src/rust/line.ts).

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CommandList, G, type GameInfo, GameMessage, GameMessage_Type, Network, type Player, orderToBytes } from '../src/engine/all.ts'
import type { FrameEntry, Line, States } from '../src/net/line.ts'
import { type Healer, Together } from '../src/rust/line.ts'

const { TheCommandList, ThePlayerList, TheNameKeyGenerator, TheNetwork, TheRecorder } = G
afterEach(() => void Object.assign(G, { TheCommandList, ThePlayerList, TheNameKeyGenerator, TheNetwork, TheRecorder }))

test('a round that still runs when the game is over stops nobody', () => {
  const network = { m_line: {}, onRound: null as (() => void) | null }
  G.TheNetwork = network as unknown as typeof G.TheNetwork
  new Together({} as Healer, 1)
  G.TheNetwork = null
  assert.doesNotThrow(() => network.onRound!())
})

test('whoever goes on from the state of another machine knows whose army stands still and who has gone', () => {
  const player = (slot: number): Player => ({ getPlayerIndex: () => slot + 2 }) as Player
  G.TheNameKeyGenerator = { nameToKey: (name: string) => Number(name.at(-1)) } as typeof G.TheNameKeyGenerator
  const rich = { getMoney: () => ({ countMoney: () => 700 }), getEnergy: () => ({ getProduction: () => 3, getConsumption: () => 1 }) }
  G.ThePlayerList = { findPlayerWithNameKey: player, getLocalPlayer: () => player(0), getPlayerCount: () => 1, getNthPlayer: () => rich } as unknown as typeof G.ThePlayerList
  const stop: (slot: number) => FrameEntry = slot => ({ slot, bytes: orderToBytes(new GameMessage(GameMessage_Type.MSG_DO_STOP))! })
  const frames: FrameEntry[][] = [[{ slot: 1, change: 'stands' }, { slot: 2, change: 'left' }], [stop(0), stop(1), stop(2)]]
  G.TheRecorder = {} as typeof G.TheRecorder
  const given: Uint8Array[] = [], state = Uint8Array.of(7, 8, 9)
  let taken: readonly number[] = []
  const healer = { sum: () => 5, asks: () => {}, state: () => state, take: (bytes: Uint8Array) => { taken = [...bytes]; return true } } as Partial<Healer> as Healer
  const begin = (line: Partial<Line & States>): Network => {
    const network = new Network({ take: (frame: number) => frames[frame - 1] ?? null, send() {}, ran() {}, loaded() {}, events: () => [], ...line } as Line & States, { getConstSlot: () => ({ isHuman: () => true }) } as unknown as GameInfo, 0)
    G.TheNetwork = network
    G.TheCommandList = new CommandList()
    network.loadProgressComplete()
    return network
  }
  const said: (number | null)[] = []
  const one = begin({ asks: () => 'state', give: (_, bytes) => void given.push(bytes), ran: (_, sum) => void said.push(sum) }), together = new Together(healer, 1)
  one.update()
  together.behind()

  let coming: ReturnType<States['state']> = { frame: 1, bytes: given[0]! }
  const other = begin({ state: () => coming, took: sum => { said.push(sum); coming = null } })
  new Together(healer, 1)
  other.liteupdate()
  assert.deepEqual(taken, [...state])
  assert.deepEqual(said, [5, 5], 'who gives a state and who takes it say another sum of it')
  other.update()
  const heard: number[] = []
  for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) heard.push(msg.getPlayerIndex())
  assert.deepEqual(heard, [2])
})

test('a recording has the orders of each frame once and in their order, also when this machine goes back to play some of them again', () => {
  const written: number[] = []
  let line = 0
  const logic = { m_frame: 1, getFrame: () => logic.m_frame }
  G.TheNetwork = { m_line: {}, getLastFrame: () => line, getStanding: () => [], goOnFrom: (frame: number) => { line = frame } } as unknown as typeof G.TheNetwork
  G.TheRecorder = { UPDATE: () => void written.push(logic.m_frame), m_lacks: false } as unknown as typeof G.TheRecorder
  G.TheCommandList = { getFirstMessage: () => null } as unknown as typeof G.TheCommandList
  const room = new Together({ take: () => true, sum: () => 1, asks: () => {} } as unknown as Healer, 1)
  const run = (frame: number, here: number): void => {
    line = frame
    logic.m_frame = here
    room.record(logic as unknown as Parameters<Together['record']>[0])
  }
  const takeStateOf = (frame: number): void => {
    Object.assign(G.TheNetwork!.m_line, { state: () => ({ frame, bytes: new Uint8Array() }), took: () => {} })
    G.TheNetwork!.onRound!()
  }
  for (let frame = 1; frame <= 5; frame++) run(frame, frame)
  // The last seconds again: the game here is behind the line.
  run(6, 3)
  run(7, 7)
  // The state of another machine, from before.
  takeStateOf(5)
  run(6, 6)
  run(7, 7)
  run(8, 8)
  assert.deepEqual(written, [1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(G.TheRecorder!.m_lacks, false)
  takeStateOf(20)
  assert.equal(G.TheRecorder!.m_lacks, true)
})
