import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Card, Texture } from '../src/browser/d3d8resources.ts'
import { Larger, type LargerWorkers, type Source } from '../src/browser/larger.ts'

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

test('whoever goes back to the original’s picture has the room of the larger ones again after a while, and gets them anew when he wants them', context => {
  let now = 1000
  context.mock.method(performance, 'now', () => now)
  const { card, calls } = silentCard(), asked: number[] = []
  const workers = { send: (_: string, { id }: { id: number }) => void asked.push(id), expect() {} } as unknown as LargerWorkers
  const swapped: unknown[] = [], larger = Larger.on(card, workers, (_, to) => swapped.push(to))!, sum = [1, 2] as [number, number]
  const source = { sum, colour: 0, wanted: null, larger: null as WebGLTexture | null }, texture = { width: 64, height: 64, name: { its: 'own' }, source } as unknown as Texture, skin = { the: 'skin' } as unknown as WebGLTexture
  card.live.add(texture as unknown as { forget(): void })
  const come = (): void => {
    const picture = { width: 128, height: 128, format: 0x8e8c, levels: [new Uint8Array(128 * 128)] }
    larger.setStep(1)
    larger.of(texture, source, false)
    larger.onBound(skin)
    for (const id of asked.splice(0)) larger.there({ id, picture })
    while (larger.hasWork && !(source.larger && swapped.length > 0)) larger.work()
  }
  larger.addSkin(1, [texture], skin, [], 2)
  come()
  assert.ok(source.larger && source.larger === larger.of(texture, source, false))
  const deleted = (): number => calls.filter(([name]) => name === 'deleteTexture').length
  larger.setStep(0)
  now += 5000
  larger.setStep(0)
  assert.equal(deleted(), 0, 'whoever only compares')
  now += 6000
  larger.setStep(0)
  assert.deepEqual([deleted(), source.larger, larger.of(texture, source, false)], [2, null, texture.name])
  swapped.length = 0
  come()
  assert.ok(source.larger)
  assert.equal(swapped.length, 1)
})

// When the room for larger pictures was full those of our own models were not packed any more, and stayed four times as large: on a weak machine soonest.
test('the pictures of our own models are packed also when there is no room for larger ones', () => {
  const { card } = silentCard(), asked: number[] = []
  const workers = { send: (_: string, { id }: { id: number }) => void asked.push(id), expect() {}, isWeak: true } as unknown as LargerWorkers
  const larger = Larger.on(card, workers, () => {})!
  for (let i = 0; i < 200; i++) larger.pack({}, 1024, 1024, [], () => {})
  assert.equal(asked.length, 200)
})

/** A texture with what stands beside it, that nobody has asked for yet */
const pictured = (size: number): { texture: Texture; source: Source } => {
  const source: Source = { sum: [1, 2], colour: 0, wanted: null, larger: null }
  return { source, texture: { width: size, height: size, name: {}, source } as unknown as Texture }
}

// With the room full between the first and the last of its layers a picture lay on the card for ever, half filled, and was never shown.
test('when the room is full a picture of several layers is asked for with all of them or with none', () => {
  const { card } = silentCard(), asked: number[] = []
  const larger = Larger.on(card, { send: (_: string, { id }: { id: number }) => void asked.push(id), expect() {} } as unknown as LargerWorkers, () => {})!
  larger.setStep(1)
  const skins = Array.from({ length: 60 }, (_, number) => {
    const skin = { number } as unknown as WebGLTexture
    larger.addSkin(number, [1, 2, 3].map(() => pictured(1024).texture), skin, [], 2)
    return skin
  })
  const counts = skins.map(skin => {
    const before = asked.length
    larger.onBound(skin)
    return asked.length - before
  })
  assert.deepEqual([...new Set(counts)], [3, 0], 'until it is full, and then no more')
  for (const id of asked.splice(0)) larger.failed(id)
  larger.onBound(skins.at(-1)!)
  assert.equal(asked.length, 3, 'there is room again')
})

test('of a picture that nobody wants any more nothing stays on the card, also when only some of its layers had come', () => {
  const { card, calls } = silentCard(), asked: number[] = []
  const larger = Larger.on(card, { send: (kind: string, { id }: { id: number }) => void (kind === 'ask' && asked.push(id)), expect() {} } as unknown as LargerWorkers, () => {})!, skin = {} as WebGLTexture
  const count = (what: string): number => calls.filter(([name]) => name === what).length
  larger.setStep(1)
  larger.addSkin(1, [pictured(64).texture, pictured(64).texture], skin, [], 2)
  larger.onBound(skin)
  larger.there({ id: asked[0]!, picture: { width: 128, height: 128, format: 0x8e8c, levels: [new Uint8Array(128 * 128)] } })
  larger.work()
  assert.deepEqual([count('createTexture'), count('deleteTexture')], [1, 0])
  larger.dropSkin(1)
  larger.missing(asked[1]!)
  larger.work()
  assert.deepEqual([count('createTexture'), count('deleteTexture'), larger.waiting], [1, 1, 0])
})

test('the larger ground is shown when its last square has come, and never when one of them cannot', () => {
  for (const [last, isShown] of [['there', true], ['failed', false]] as const) {
    const { card, calls } = silentCard(), asked: { id: number; scale: number }[] = []
    const larger = Larger.on(card, { send: (kind: string, order: { id: number; scale: number }) => void (kind === 'ask' && asked.push(order)), expect() {} } as unknown as LargerWorkers, () => {})!
    const source: Source = { sum: [0, 0], colour: 0, pieces: [0, 1, 2].map(k => ({ sum: [k, 1], x: 4 + 72 * k, y: 4, size: 64 })), wanted: null, larger: null }, texture = { width: 256, height: 128, levels: 3, name: {}, source } as unknown as Texture
    Object.assign(card.gl, { getParameter: () => 8192 })
    larger.setStep(2)
    const look = (): WebGLTexture => {
      for (let i = 0; i < 20; i++) larger.work()
      return larger.of(texture, source, false)
    }
    const come = ({ id, scale }: { id: number; scale: number }): void => {
      const [width, height] = scale > 1 ? [128, 128] : id === asked.at(-1)!.id ? [64, 32] : [128, 64]
      larger.there({ id, picture: { width, height, format: 0x8e8c, levels: [0, 1].map(level => new Uint8Array(width * height >> 2 * level)) } })
    }
    look()
    assert.equal(asked.length, 5, 'three squares and two smaller levels')
    const [late, ...others] = asked as [typeof asked[0], ...typeof asked]
    others.forEach(come)
    assert.equal(look(), texture.name, 'until then the game’s own stands')
    if (last === 'there') come(late)
    else larger.failed(late.id)
    assert.equal(look() !== texture.name, isShown)
    assert.equal(calls.filter(([name]) => name === 'deleteTexture').length, isShown ? 0 : 1, 'what had come of it lies nowhere')
  }
})
