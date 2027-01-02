import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Order } from '../src/browser/miles-orders.ts'
import * as Engine from '../src/engine/all.ts'
import { beginFilm, goOnFilm } from '../tools/film/inside.ts'
import { mix, RATE } from '../tools/film/sound.ts'
import { settledSlots } from '../tools/film/slots.ts'
import { type Point, viewAt } from '../tools/film/way.ts'

const way: Point[] = [{ at: 0, x: 0, y: 100, high: 1, turn: 0 }, { at: 2, x: 80, y: 100, high: 1.2, turn: 10 }, { at: 5, x: 100, y: 190, high: 1.5, turn: 10, down: 50 }]

test('a film\'s camera is at each point at its time, and turns nowhere sharply', () => {
  for (const { at, ...point } of way) for (const [part, value] of Object.entries({ down: 37, ...point })) assert.ok(Math.abs(viewAt(way, at, 37)[part as 'x'] - value) < 1e-9, `${part} at ${at}`)
  const paceAt = (seconds: number): number[] => (['x', 'y', 'high', 'turn'] as const).map(part => (viewAt(way, seconds + 1e-4, 37)[part] - viewAt(way, seconds, 37)[part]) / 1e-4)
  paceAt(2 - 2e-4).forEach((pace, i) => assert.ok(Math.abs(pace - paceAt(2 + 1e-4)[i]!) < 0.02 * (1 + Math.abs(pace))))
})
test('two points are a straight way at one pace', () => {
  const [half, whole] = [1, 2].map(seconds => viewAt(way.slice(0, 2), seconds, 37).x)
  assert.equal(half, 40)
  assert.equal(whole, 80)
})

test('a sound of a film begins, comes from its side and ends when the engine says so', () => {
  const samples = new Int16Array(RATE).fill(16384), place = { isFlat: false, volume: 0.5, x: 1, ahead: 0, up: 0 }
  const orders: Order[] = [{ do: 'sound', sound: 1, channels: 1, rate: RATE, samples }, { do: 'play', handle: 7, sound: 1, rate: RATE, from: 0, after: false, muffle: 0, place }]
  const sound = mix([{ at: 0.25, orders: { orders, changes: [] } }, { at: 0.75, orders: { orders: [{ do: 'stop', handle: 7 }], changes: [] } }], 1)
  const at = (seconds: number, side: number): number => sound[2 * Math.round(seconds * RATE) + side]!
  assert.equal(at(0.2, 1), 0)
  assert.ok(at(0.5, 1) > 0.2 && at(0.5, 0) < 0.01)
  assert.ok(Math.abs(at(0.95, 1)) < 1e-3)
})

// Its steps run one behind the other, and no word of the card comes in between two: whoever waits for one waits for ever.
test('a match begins in a film also when the card never says that it is ready for the first picture', () => {
  const { D3D8, G, W3DDisplay } = Engine, nothing = (): void => {}, ends = { lo: {}, hi: {} }
  D3D8.Rehearse = () => () => 0
  Object.assign(G, {
    TheFramePacer: {}, TheWritableGlobalData: { m_maxCameraHeight: 300, m_cameraPitch: 37 }, TheInGameUI: {}, TheMouse: {}, TheWindowManager: {}, TheAudio: { setOn: nothing }, ThePlayerList: { newGame: nothing },
    TheTacticalView: { m_cameraConstraint: ends }, TheDisplay: Object.create(W3DDisplay.prototype),
  })
  Object.assign(globalThis, { Engine, self: globalThis, postMessage: nothing })
  assert.equal(G.TheDisplay!.rehearse(nothing)?.(), 0)
  assert.equal(beginFilm({ seed: 1, colours: [] }), 37)
  assert.equal(G.TheDisplay!.rehearse(nothing), null)
})

// A state says how the match stands, and not what people order after it.
test('a film of a match in which people play has their orders, each in its step', async () => {
  const nothing = (): void => {}, rust = { goOn: nothing, ordersOf: () => new Uint8Array([9]) }, { G } = Engine
  Object.assign(G, { TheGameLogic: { getFrame: () => 40 }, TheGameClient: { getDrawableList: () => null }, TheTacticalView: { setHeight: nothing }, TheDisplay: { getHeight: () => 1080 } })
  Object.assign(globalThis, { rust, Engine: { ...Engine, HideControlBar: nothing } })
  await goOnFilm({ address: 'data:,state', step: 40, ordered: [{ step: 41, bytes: '01ff' }, { step: 43, bytes: '20' }] })
  assert.deepEqual([40, 41, 42, 43, 44].map(() => [...rust.ordersOf()]), [[], [1, 255], [], [32], []])
})

// With other places the scripts of the computers ask for other bases, and behind a state it is another match.
test('a page begins a film\'s match with the armies and places that the native one has', () => {
  const slots = 'HAnn,0,0,TT,3,-1,-1,0,1:X:CH,-1,2,-1,0:CM,-1,-1,-1,1'
  assert.equal(settledSlots(slots, 'army 4 place 7\narmy 2 place 0\narmy 9 place 12\n'), 'HAnn,0,0,TT,3,4,7,0,1:X:CH,-1,2,0,0:CM,-1,9,12,1')
  assert.throws(() => settledSlots(slots, 'army 4 place 7\n'), /3 play by the settings, and 1 in the native match/)
})
