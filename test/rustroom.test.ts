// What the engine in Rust and the line to the others say to each other (Together in src/rust/line.ts).

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CommandList, G, type GameInfo, GameMessage, GameMessage_Type, Network, type Player, orderToBytes, RecorderModeType } from '../src/engine/all.ts'
import type { FrameEntry, Line, States } from '../src/net/line.ts'
import { type Healer, Together, Watched } from '../src/rust/line.ts'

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

test('a recording has the orders of each frame once and in their order, also when this machine goes back to play some of them again, and no sum of its own that is not the one of this frame', () => {
  const written: [frame: number, sums: number[]][] = []
  let line = 0
  const logic = { m_frame: 1, getFrame: () => logic.m_frame }
  const sumsNow = (): number[] => {
    const sums: number[] = []
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) sums.push(msg.getArgument(0)!.integer)
    return sums
  }
  G.TheNetwork = { m_line: {}, getLastFrame: () => line, getStanding: () => [], goOnFrom: (frame: number) => { line = frame }, keepSum() {} } as unknown as typeof G.TheNetwork
  G.TheRecorder = { UPDATE: () => void written.push([logic.m_frame, sumsNow()]), m_lacks: false, getMode: () => RecorderModeType.RECORDERMODETYPE_RECORD } as unknown as typeof G.TheRecorder
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) } as unknown as typeof G.ThePlayerList
  const room = new Together({ take: () => true, sum: () => 1, asks: () => {}, says: () => {} } as unknown as Healer, 1)
  const run = (frame: number, here: number): void => {
    line = frame
    logic.m_frame = here
    G.TheCommandList = new CommandList()
    room.record(logic as unknown as Parameters<Together['record']>[0])
  }
  const takeStateOf = (frame: number): void => {
    Object.assign(G.TheNetwork!.m_line, { state: () => ({ frame, bytes: new Uint8Array() }), took: () => {} })
    G.TheNetwork!.onRound!()
  }
  const says = (sum: number): void => room.hear({ healing: 0, healedFrom: 0, sums: [{ frame: line, sum }] } as unknown as Parameters<Together['hear']>[0])
  says(7)
  for (let frame = 97; frame <= 100; frame++) run(frame, frame)
  // The last seconds again: the game here is behind the line.
  room.isHealing = true
  run(200, 103)
  room.isHealing = false
  run(201, 201)
  // The state of another machine, from before. Until it has said something itself it has no sum.
  takeStateOf(199)
  for (const frame of [200, 201, 202, 300]) run(frame, frame)
  says(9)
  run(400, 400)
  assert.deepEqual(written, [[97, []], [98, []], [99, []], [100, [7]], [200, []], [201, []], [202, []], [300, []], [400, [9]]])
  assert.equal(G.TheRecorder!.m_lacks, false)
  takeStateOf(420)
  assert.equal(G.TheRecorder!.m_lacks, true)
})

test('a recording that is played is compared with the sum of the same frame, and the first frame, before Rust has said any, with none', () => {
  let differs = false
  G.TheNetwork = null
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) } as unknown as typeof G.ThePlayerList
  G.TheRecorder = { UPDATE() {}, getMode: () => RecorderModeType.RECORDERMODETYPE_PLAYBACK, m_crcInfo: { setSawCRCMismatch: () => { differs = true } } } as unknown as typeof G.TheRecorder
  const room = new Together({ says: () => {} } as unknown as Healer, 1)
  const plays = (frame: number, recorded: number): void => {
    G.TheCommandList = new CommandList()
    const msg = new GameMessage(GameMessage_Type.MSG_LOGIC_CRC)
    msg.appendIntegerArgument(recorded | 0)
    G.TheCommandList.appendMessage(msg)
    room.record({ m_frame: frame, getFrame: () => frame } as unknown as Parameters<Together['record']>[0])
  }
  const says = (frame: number, sum: number): void => room.hear({ healing: 0, healedFrom: 0, sums: [{ frame, sum }] } as unknown as Parameters<Together['hear']>[0])
  plays(1, 5)
  assert.deepEqual([differs, Watched.sums], [false, 0])
  // As large as a sum of 32 bits can be
  says(80, 0xfffffff0)
  plays(100, 0xfffffff0)
  assert.deepEqual([differs, Watched.sums], [false, 1])
  says(180, 6)
  plays(200, 7)
  assert.deepEqual([differs, Watched.sums], [true, 2])
})

test('whoever was healed writes no sum of his whole state into the recording in the place of the usual one', () => {
  const written: number[] = []
  let line = 0
  G.TheNetwork = { m_line: { asks: (frame: number) => (frame === 2186 ? 'sum' : null), again() {} }, getLastFrame: () => line, frameDone() {}, keepSum() {} } as unknown as typeof G.TheNetwork
  G.TheRecorder = { getMode: () => RecorderModeType.RECORDERMODETYPE_RECORD, UPDATE: () => {
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) written.push(msg.getArgument(0)!.integer)
  } } as unknown as typeof G.TheRecorder
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) } as unknown as typeof G.ThePlayerList
  const room = new Together({ sum: () => 99, asks() {}, says() {}, parted: () => '' } as unknown as Healer, 1)
  const says = (healing: number, ...sums: [frame: number, sum: number][]): void => room.hear({ healing, healedFrom: 2180, sums: sums.map(([frame, sum]) => ({ frame, sum })) } as unknown as Parameters<Together['hear']>[0])
  const runs = (frame: number): void => {
    line = frame
    G.TheCommandList = new CommandList()
    room.record({ m_frame: frame, getFrame: () => frame } as unknown as Parameters<Together['record']>[0])
  }
  // While he plays the last seconds again the relay asks for a state, and then he says his words again: the last is of that frame.
  line = 2186
  room.isHealing = true
  room.behind()
  room.isHealing = false
  const { warn } = console
  console.warn = () => {}
  says(1, [2180, 5], [2186, 99])
  console.warn = warn
  runs(2200)
  says(0, [2280, 6])
  runs(2300)
  assert.deepEqual(written, [6])
})
