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
    assert.ok(network.hasGame() && !network.isInGame(), 'an engine that stops while it loads the map has stopped in this game')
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

  // The referee of a room writes only as many slots as the room has: of eight here the last ones are missing, and nobody sits there.
  coming = { frame: 2, bytes: Uint8Array.of(3, 1, 3, 0, ...state) }
  taken = []
  other.liteupdate()
  assert.deepEqual([taken, [...other.getStanding()]], [[...state], [1, 3, 0, 0, 0, 0, 0, 0]])
})

/** A room whose line is at `line`, and what its recorder writes: in which frame, and each sum with the frame of which it is. */
function recordedRoom(healer: Partial<Healer> = {}, line: object = {}) {
  const written: [frame: number, ...sums: [sum: number, of: number][]][] = [], at = { line: 0 }, logic = { m_frame: 1, getFrame: () => logic.m_frame }
  const UPDATE = (): void => {
    const sums: [number, number][] = []
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) sums.push([msg.getArgument(0)!.integer, msg.getArgument(1)!.integer])
    written.push([logic.m_frame, ...sums])
  }
  G.TheNetwork = { m_line: { again() {}, ...line }, getLastFrame: () => at.line, getStanding: () => [], goOnFrom: (frame: number) => { at.line = frame }, keepSum() {}, frameDone() {} } as unknown as typeof G.TheNetwork
  G.TheRecorder = { UPDATE, m_lacks: false, getMode: () => RecorderModeType.RECORDERMODETYPE_RECORD } as unknown as typeof G.TheRecorder
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) } as unknown as typeof G.ThePlayerList
  const room = new Together({ take: () => true, sum: () => 99, asks() {}, says() {}, parted: () => '', ...healer } as unknown as Healer, 1)
  const runs = (frame: number, here = frame): void => {
    at.line = frame
    logic.m_frame = here
    G.TheCommandList = new CommandList()
    room.record(logic as unknown as Parameters<Together['record']>[0])
  }
  const says = (healing: number, ...sums: [frame: number, sum: number][]): void => room.hear({ healing, healedFrom: sums[0]![0], sums: sums.map(([frame, sum]) => ({ frame, sum })) } as unknown as Parameters<Together['hear']>[0])
  return { room, written, runs, says, at }
}
const { warn } = console
afterEach(() => { console.warn = warn })

test('a recording has the orders of each frame once and in their order, also when this machine goes back to play some of them again, and no sum from before it took the state of another one', () => {
  const { room, written, runs, says } = recordedRoom()
  const takeStateOf = (frame: number): void => {
    Object.assign(G.TheNetwork!.m_line, { state: () => ({ frame, bytes: new Uint8Array() }), took: () => {} })
    G.TheNetwork!.onRound!()
  }
  says(0, [100, 7], [400, 8])
  for (let frame = 497; frame <= 500; frame++) runs(frame)
  // The last seconds again: the game here is behind the line.
  room.isHealing = true
  runs(601, 503)
  room.isHealing = false
  runs(602)
  // The state of another machine, from before.
  takeStateOf(599)
  for (const frame of [601, 602, 603, 700]) runs(frame)
  says(0, [720, 9])
  runs(800)
  says(0, [1020, 10])
  runs(1100)
  assert.deepEqual(written, [[497], [498], [499], [500, [7, 100]], [601], [602], [603], [700], [800], [1100, [9, 720]]])
  assert.equal(G.TheRecorder!.m_lacks, false)
  takeStateOf(1120)
  assert.equal(G.TheRecorder!.m_lacks, true)
})

test('a bit that has flipped leaves no wrong sum in the recording, also when it was written before anybody had noticed', () => {
  const { written, runs, says } = recordedRoom()
  console.warn = () => {}
  says(0, [180, 5], [200, 66])
  runs(200)
  // The others have said that it is wrong, and the last seconds were played again.
  says(1, [200, 6], [220, 7])
  for (let frame = 240; frame <= 500; frame += 20) says(0, [frame, frame])
  runs(500)
  assert.deepEqual(written, [[200], [500, [6, 200]]])
})

test('whoever waits for the state of another machine writes none of his own sums, however long it takes', () => {
  const { written, runs, says } = recordedRoom()
  says(0, [180, 5])
  says(3, [200, 66])
  says(0, [600, 67])
  runs(600)
  Object.assign(G.TheNetwork!.m_line, { state: () => ({ frame: 590, bytes: new Uint8Array() }), took: () => {} })
  G.TheNetwork!.onRound!()
  says(0, [600, 7])
  says(0, [900, 8])
  runs(900)
  assert.deepEqual(written, [[600], [900, [7, 600]]])
})

test('a page that has taken a frame of the rules for another one says no sum, and records none, until it has the state of another machine', () => {
  const said: (number | string)[] = [], { room, written, runs, says } = recordedRoom({}, { again: (sums: { sum: number }[]) => said.push(...sums.map(({ sum }) => `again ${sum}`)), took: (sum: number) => said.push(`took ${sum}`) })
  Object.assign(G.TheNetwork!, { keepSum: (sum: number) => said.push(sum), frameDone: () => said.push('|') })
  console.warn = () => {}
  runs(20)
  says(0, [20, 5])
  room.behindAhead(null, null)
  runs(39)
  room.goesAstray(40, 39)
  says(0, [40, 6])
  room.behindAhead(0, null)
  says(0, [400, 7])
  runs(500)
  Object.assign(G.TheNetwork!.m_line, { state: () => ({ frame: 499, bytes: new Uint8Array() }) })
  G.TheNetwork!.onRound!()
  runs(520)
  says(0, [520, 8])
  room.behindAhead(null, null)
  assert.deepEqual(said, [5, '|', '|', 'took 99', 8, '|'])
  assert.deepEqual(written, [[20], [39], [500], [520]])
})

test('a recording that is played is compared with the sum of the same frame, and the first frame, before Rust has said any, with none', () => {
  let differs = false
  G.TheNetwork = null
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) } as unknown as typeof G.ThePlayerList
  G.TheRecorder = { UPDATE() {}, getMode: () => RecorderModeType.RECORDERMODETYPE_PLAYBACK, m_crcInfo: { setSawCRCMismatch: () => { differs = true } } } as unknown as typeof G.TheRecorder
  const room = new Together({ says: () => {} } as unknown as Healer, 1)
  const plays = (frame: number, recorded: number, of: number): void => {
    G.TheCommandList = new CommandList()
    const msg = new GameMessage(GameMessage_Type.MSG_LOGIC_CRC)
    msg.appendIntegerArgument(recorded | 0)
    msg.appendIntegerArgument(of)
    G.TheCommandList.appendMessage(msg)
    room.record({ m_frame: frame, getFrame: () => frame } as unknown as Parameters<Together['record']>[0])
  }
  const says = (frame: number, sum: number): void => room.hear({ healing: 0, healedFrom: 0, sums: [{ frame, sum }] } as unknown as Parameters<Together['hear']>[0])
  plays(1, 5, 0)
  assert.deepEqual([differs, Watched.sums], [false, 0])
  // As large as a sum of 32 bits can be
  says(80, 0xfffffff0)
  says(380, 6)
  plays(400, 0xfffffff0, 80)
  assert.deepEqual([differs, Watched.sums], [false, 1])
  plays(700, 7, 380)
  assert.deepEqual([differs, Watched.sums], [true, 2])
})

test('whoever was healed writes no sum of his whole state into the recording in the place of the usual one', () => {
  const { room, written, runs, says, at } = recordedRoom({}, { asks: (frame: number) => (frame === 2200 ? 'sum' : null) })
  // While he plays the last seconds again the relay asks for a state, and then he says his words again, this one as the sum of the whole.
  at.line = 2200
  room.isHealing = true
  room.behind()
  room.isHealing = false
  console.warn = () => {}
  says(1, [2180, 5], [2200, 99])
  says(0, [2500, 7])
  runs(2500)
  assert.deepEqual(written, [[2500, [5, 2180]]])
})
