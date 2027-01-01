// A model of our own (docs/own-models.md) is a file that somebody has made by hand or that came over a line. Whatever is wrong with it, the game goes on with its own model.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OwnModels } from '../src/browser/ownmodels.ts'
import { type Gltf, GlbWriter } from '../src/formats/glb.ts'
import { fitOwnModel, MOST, readOwnModel, type Theirs } from '../src/formats/ownmodel.ts'
import type { Drawing } from '../src/rust/drawing.ts'

/** What the game would have: a root, an arm above it, a skin and a flash that hangs on the arm. */
const theirs: Theirs = {
  scale: 2, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }, { name: 'ARM', place: [0, 0, 6], turn: [0, 0, 0, 1] }],
  parts: [{ name: 'SKIN', bone: 0, isSkin: true, isSeen: true, size: 9 }, { name: 'FLASH', bone: 1, isSkin: false, isSeen: true, size: 3 }],
}
/** One triangle whose last corner hangs on both bones */
function file({ bone = 'arm', at = 3, corners = [0, 1, 2], names = ['body', 'flash'] } = {}): Uint8Array {
  const json: Gltf = {
    asset: { version: '2.0' }, nodes: [{ name: 'root', children: [1] }, { name: bone, translation: [0, at, 0], children: [3] }, { name: names[0]!, mesh: 0, skin: 0 }, { name: names[1]!, mesh: 1 }], skins: [{ joints: [0, 1] }],
    meshes: [], materials: [{ name: 'cloth_army' }],
  }
  const glb = new GlbWriter(json), attributes = { POSITION: glb.numbers(new Float32Array([0, 0, 0, 1, 0, 0, 0, 3, 0]), 'VEC3'), NORMAL: glb.numbers(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 'VEC3') }, indices = glb.numbers(new Uint32Array(corners), 'SCALAR')
  json.skins![0]!.inverseBindMatrices = glb.numbers(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -at, 0, 1]), 'MAT4')
  json.meshes!.push(
    { primitives: [{ attributes: { ...attributes, JOINTS_0: glb.numbers(new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0]), 'VEC4'), WEIGHTS_0: glb.numbers(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 0.75, 0.25, 0, 0]), 'VEC4') }, indices, material: 0 }] },
    { primitives: [{ attributes, indices, material: 0 }] },
  )
  return glb.end()
}

test('a good file is laid on the bones and the size of the game\'s model', () => {
  const own = readOwnModel(file(), 'some/Folder/THING_SKN.glb')
  assert.deepEqual([own.replaces, own.materials[0]!.isArmy, own.meshes.length], [['thing_skn'], true, 2])
  const words = fitOwnModel(own, theirs, []), numbers = new Float32Array(words.buffer)
  const [corners, triangles, materials, gone] = words, places = 7 + 17 * materials!, links = places + 8 * corners!
  assert.deepEqual([corners, triangles, materials, gone], [6, 2, 1, 0b11])
  // Z is up in the game, and it is twice as large there.
  assert.deepEqual([...numbers.subarray(places + 6, places + 9)].map(Math.round), [0, -0, 6])
  assert.deepEqual([words[links + 2], words[links + 8]], [1 | (0 << 8), 191 | (64 << 8)])
  // The flash hangs on the arm with all of it, and comes and goes with the game's.
  assert.deepEqual([words[links + 3], words[links + 9], words[links + 12], words[links + 15]], [1, 255, 0, 1])
})

// A house stood twice in the snow: its walls have another name there than by day.
test('a house takes the place of all that is solid, whatever its name, and its shadow body is no part of what is seen', () => {
  const part = (name: string, isSolid: boolean) => ({ name, bone: 0, isSkin: false, isSeen: true, isSolid, size: 9 })
  const house: Theirs = { ...theirs, parts: [part('MESH85', true), part('FENCE', false), part('FLAG', true)] }
  const own = { ...readOwnModel(file({ names: ['walls', 'shadow'] })), without: ['solid'], keep: ['flag'] }
  const [, triangles, materials, gone, ...rest] = fitOwnModel(own, house, [])
  assert.deepEqual([triangles, materials, gone], [2, 2, 0b001])
  // Of each material: four pictures, marks, how many triangles
  assert.deepEqual([rest.slice(3 + 4, 3 + 6), rest.slice(3 + 17 + 4, 3 + 17 + 6)], [[1, 1], [8, 1]])
})

test('what is cut off, hangs on other bones or has too many faces is an error and nothing worse', () => {
  const good = file()
  for (let end = 0; end < good.length; end++) assert.throws(() => readOwnModel(good.subarray(0, end)), Error)
  assert.throws(() => fitOwnModel(readOwnModel(file({ bone: 'leg' })), theirs, []), /leg/)
  assert.throws(() => fitOwnModel(readOwnModel(file({ at: 9 })), theirs, []), /somewhere else/)
  assert.throws(() => readOwnModel(file({ corners: [0, 1, 7] })), /fit together/)
  assert.throws(() => readOwnModel(file({ corners: new Array<number>(3 * (MOST.triangles + 1)).fill(0) })), /too many faces/)
  // Whatever a byte of it becomes, it is read or it is an error. Nothing is read for ever.
  for (let i = 0; i < good.length; i += 3) {
    const other = good.slice()
    other[i]! ^= 0x55
    try {
      fitOwnModel(readOwnModel(other), theirs, [])
    } catch (error) {
      assert.ok(error instanceof Error)
    }
  }
})

test('the drawing goes on without a file that is of no use', async () => {
  const before = [globalThis.fetch, globalThis.self, console.warn] as const, answers: Record<string, () => Promise<Response>> = {
    '/good.glb': async () => new Response(file() as Uint8Array<ArrayBuffer>), '/cut.glb': async () => new Response(file().slice(0, 300) as Uint8Array<ArrayBuffer>), '/other.glb': async () => new Response(file({ bone: 'leg' }) as Uint8Array<ArrayBuffer>),
    '/gone.glb': async () => new Response(null, { status: 404 }), '/away.glb': () => Promise.reject(new TypeError('no line')),
  }
  const said: string[] = [], taken: number[] = []
  Object.assign(globalThis, { self: { location: { href: 'http://localhost/picture.js' } }, fetch: (address: URL) => answers[address.pathname]!() })
  console.warn = (text: string) => void said.push(text)
  try {
    const models = new OwnModels({} as WebGL2RenderingContext, [0]), drawing = { setOwn: (number: number) => taken.push(number) > 0 } as unknown as Drawing
    Object.keys(answers).forEach((address, number) => models.want(number, { address: address.slice(1), men: null, ...theirs }))
    models.look(drawing)
    while (models.waiting > 0) await new Promise(resolve => setTimeout(resolve, 1))
    assert.equal(models.look(drawing), true)
    assert.equal(models.look(drawing), false)
    assert.deepEqual(taken, [0])
    assert.deepEqual(said.map(text => text.split('.')[0]).sort(), ['away', 'cut', 'gone', 'other'])
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1] })
    console.warn = before[2]
  }
})

// The first sight of each of our models held up the picture for as long as it takes to make its simpler forms.
test('a model comes when a worker beside has made its simpler forms, and without them when none does', async () => {
  const before = [globalThis.fetch, globalThis.self] as const, asked: ((less: Uint32Array | null) => void)[] = [], taken: [number, number | undefined][] = []
  Object.assign(globalThis, { self: { location: { href: 'http://localhost/picture.js' } }, fetch: async () => new Response(file() as Uint8Array<ArrayBuffer>) })
  try {
    const models = new OwnModels({} as WebGL2RenderingContext, [0]), drawing = { setOwn: (number: number, _: Uint32Array, less: Uint32Array | null) => taken.push([number, less?.length]) > 0 } as unknown as Drawing
    const beside = { pack: () => {}, simplify: (_: Uint32Array, done: (less: Uint32Array | null) => void) => void asked.push(done) }
    for (const number of [0, 1]) models.want(number, { address: 'good.glb', men: null, ...theirs })
    models.look(drawing, beside, () => false)
    assert.equal(models.waiting, 0, 'nobody on the map has it, so it is not fetched')
    models.look(drawing, beside)
    while (models.waiting > 0) await new Promise(resolve => setTimeout(resolve, 1))
    for (let i = 0; i < 4; i++) assert.equal(models.look(drawing, beside), false)
    assert.deepEqual([asked.length, models.waiting, taken.length], [2, 2, 0])
    asked[0]!(null)
    asked[1]!(new Uint32Array(7))
    assert.ok(models.look(drawing, beside) && models.look(drawing, beside) && !models.look(drawing, beside))
    assert.deepEqual([taken, models.waiting], [[[0, undefined], [1, 7]], 0])
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1] })
  }
})
