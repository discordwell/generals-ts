import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KINDS } from '../src/browser/owngrounds.ts'
import { OwnGrounds } from '../src/browser/ownpaint.ts'
import type { Drawing } from '../src/rust/drawing.ts'

/** What takes orders to paint, and hands back a picture for each kind when it is told to. */
class Painter {
  static all: Painter[] = []
  private hear: ((event: { data: unknown }) => void) | null = null
  private kinds: number[] = []
  constructor() { Painter.all.push(this) }
  addEventListener(_type: string, hear: (event: { data: unknown }) => void): void { this.hear = hear }
  postMessage([, { grounds }]: [string, { grounds: number[] }]): void { this.kinds = grounds }
  terminate(): void {}
  static work(): void { for (const { hear, kinds } of Painter.all.splice(0)) for (const kind of kinds) hear!({ data: ['painted', { kind, look: new ArrayBuffer(0), slope: new ArrayBuffer(0) }] }) }
}

// The ground of the second game of a page began with hard-edged dark patches: where both maps had a kind of ground the crate went on with a picture that the card no longer had.
test('on another map the crate draws with none of our grounds until those of that map are there', t => {
  Object.assign(globalThis, { Worker: Painter, self: globalThis })
  Object.assign(globalThis, { location: { href: 'http://here/' } })
  t.after(() => { for (const name of ['Worker', 'location', 'self']) Reflect.deleteProperty(globalThis, name) })
  const gone = new Set<object | null>()
  const gl = new Proxy({ canvas: { addEventListener() {} }, createTexture: () => ({}), deleteTexture: (texture: object | null) => void gone.add(texture), getExtension: () => null } as Record<string, unknown>, {
    get: (own, name: string) => own[name] ?? (/^[A-Z]/.test(name) ? 0 : () => {}),
  }) as unknown as WebGL2RenderingContext
  let wanted = 0b0110, looks: object | null = null, layers: number[] = []
  const drawing = { ownGrounds: () => wanted, prepare: () => 0, setOwnGrounds: (now: object, _slopes: object, of: Int32Array) => { looks = now; layers = [...of] } } as unknown as Drawing
  const own = new OwnGrounds(gl), shown = (): number[] => { own.look(drawing, 0x324); return KINDS.flatMap((_, kind) => (layers[kind]! >= 0 ? [kind] : [])) }
  shown()
  Painter.work()
  for (let picture = 0; picture < 3; picture++) shown()
  assert.deepEqual(shown(), [1, 2])

  wanted = 0b1100
  assert.deepEqual(shown(), [])
  Painter.work()
  for (let picture = 0; picture < 3; picture++) assert.ok(shown().length === 0 || !gone.has(looks))
  assert.deepEqual(shown(), [2, 3])
})
