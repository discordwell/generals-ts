import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Card, Texture } from '../src/browser/d3d8resources.ts'
import { Larger, type LargerWorkers } from '../src/browser/larger.ts'

/** A card that does nothing and says what was asked of it. Its numbers have the names of WebGL. */
function silentCard(): { card: Card; calls: [name: string, ...words: unknown[]][] } {
  const calls: [string, ...unknown[]][] = []
  const answers: Record<string, unknown> = { getExtension: { COMPRESSED_RGBA_BPTC_UNORM_EXT: 0x8e8c }, isContextLost: false, drawingBufferHeight: 900 }
  const gl = new Proxy({}, {
    get: (_, name: string) => /^[A-Z]/.test(name) || name === 'drawingBufferHeight' ? answers[name] ?? name : (...words: unknown[]) => {
      calls.push([name, ...words])
      return name in answers ? answers[name] : {}
    },
  })
  return { card: { gl, live: new Set(), larger: null } as unknown as Card, calls }
}

test('a picture that is read back for a larger one has all four parts, whatever the world has masked before', () => {
  const { card, calls } = silentCard(), asked: number[] = []
  const workers = { send: (kind: string, order: { id: number }) => void (kind === 'ask' && asked.push(order.id)), expect() {} } as unknown as LargerWorkers
  const larger = Larger.on(card, workers, () => {})!
  const source = { sum: [1, 2] as [number, number], colour: 0, wanted: null, larger: null }
  const texture = { width: 64, height: 64, name: {}, source } as unknown as Texture
  larger.setStep(1)
  assert.equal(larger.of(texture, source, false), texture.name, 'the game’s own is bound until the larger one is there')
  larger.missing(asked[0]!)
  card.gl.colorMask(true, true, true, false)
  larger.work()
  const drawn = calls.findIndex(([name]) => name === 'drawArrays')
  assert.ok(drawn > 0)
  assert.deepEqual(calls.slice(0, drawn).findLast(([name]) => name === 'colorMask'), ['colorMask', true, true, true, true])
})

test('no larger picture is made for a weak card: it gets what is there, and the rest stays the game’s own', () => {
  for (const isWeak of [false, true]) {
    const { card, calls } = silentCard(), asked: number[] = [], made: string[] = []
    const workers = { send: (kind: string, order: { id: number }) => void (kind === 'ask' ? asked.push(order.id) : made.push(kind)), expect() {}, isWeak } as unknown as LargerWorkers
    const larger = Larger.on(card, workers, () => {})!, source = { sum: [1, 2] as [number, number], colour: 0, wanted: null, larger: null }
    const texture = { width: 64, height: 64, name: {}, source } as unknown as Texture
    larger.setStep(1)
    larger.of(texture, source, false)
    larger.missing(asked[0]!)
    assert.equal(larger.hasWork, !isWeak)
    larger.work()
    assert.equal(calls.some(([name]) => name === 'readPixels'), !isWeak, 'it is read back from the card for the net')
    assert.equal(larger.of(texture, source, false), texture.name)
  }
})
