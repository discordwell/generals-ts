// A tree of ours in the place of one of the game's (docs/own-models.md, "Trees"). Trees are two fifths of what stands on a map: a file that is too heavy, or that is none, has to leave the game's own tree where it is.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OwnModels } from '../src/browser/ownmodels.ts'
import { type Gltf, GlbWriter } from '../src/formats/glb.ts'
import { fitOwnModel, plainName, readOwnModel, type Theirs } from '../src/formats/ownmodel.ts'
import { asThing, MOST_OF_TREE, wordsOfTree } from '../src/formats/owntree.ts'
import type { Drawing } from '../src/rust/drawing.ts'
import { IdleCard } from '../tools/idlecard.ts'

/** So many triangles near by and afar, each with a picture that lies beside the file. Y is up in it. */
function file({ near = 2, far = 1, tree = { cuts: [0.4, 0.5], hue: [0.1, 0, 9], loose: 0.5, fine: 24, afar: 3 } as unknown, pictures = ['leaf.webp'] } = {}): Uint8Array<ArrayBuffer> {
  const json: Gltf = {
    asset: { version: '2.0' }, scenes: [{ nodes: [0, 1], extras: { tree } }], nodes: [{ name: 'near', mesh: 0 }, { name: 'far', mesh: 1 }], meshes: [], images: pictures.map(uri => ({ uri })), textures: pictures.map((_, source) => ({ source })),
    materials: pictures.map((_, index) => ({ name: 'leaves', alphaMode: 'MASK', pbrMetallicRoughness: { baseColorTexture: { index } } })),
  }
  const glb = new GlbWriter(json), attributes = {
    POSITION: glb.numbers(new Float32Array([0, 30, 0, 4, 30, 0, 0, 34, -2]), 'VEC3'), NORMAL: glb.numbers(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 'VEC3'),
    TEXCOORD_0: glb.numbers(new Float32Array([0, 0, 1, 0, 0, 1]), 'VEC2'), COLOR_0: glb.numbers(new Uint8Array([255, 128, 0, 3, 255, 128, 0, 3, 10, 20, 30, 255]), 'VEC4', true),
  }
  const mesh = (triangles: number, material: number) => ({ primitives: [{ attributes, material, indices: glb.numbers(Uint32Array.from({ length: 3 * triangles }, (_, i) => i % 3), 'SCALAR') }] })
  json.meshes!.push(mesh(near, 0), mesh(far, pictures.length - 1))
  return glb.end() as Uint8Array<ArrayBuffer>
}
const HEAD = 23

test('a tree has both its forms, its light and its colours in the words for the crate, counted from the bone of the game\'s', () => {
  const words = wordsOfTree(readOwnModel(file()), 77, [1, 2, 3]), numbers = new Float32Array(words.buffer)
  assert.deepEqual([...words.subarray(0, 5)], [77, 3, 2, 3, 1])
  // Nobody makes a wood of all colours by a number that is too large, and what is missing behind the last border is as that one.
  assert.deepEqual([...numbers.subarray(5, HEAD)].map(value => Math.round(100 * value)), [10, 0, 50, 50, 2400, 300, 40, ...Array<number>(11).fill(50)])
  assert.equal(words.length, HEAD + 2 * 3 * 9 + 3 * 3)
  // Z is up in the game.
  assert.deepEqual([...numbers.subarray(HEAD + 18, HEAD + 24)].map(value => Math.round(value) + 0), [-1, 0, 31, 0, 0, 1])
  assert.deepEqual([words[HEAD + 8], words[HEAD + 26]], [(255 | (128 << 8) | (3 << 24)) >>> 0, (10 | (20 << 8) | (30 << 16) | (255 << 24)) >>> 0])
})

test('in the first game, where a tree is a thing like all others, its form for near by stands on the bone of the game\'s crown, turned this way or that, with the colours of its leaves', () => {
  const part = (name: string, bone: number, size: number) => ({ name, bone, isSkin: false, isSeen: size > 0, isSolid: true, size })
  const thing = asThing(readOwnModel(file()), { scale: 1, bones: [], parts: [part('BOX', 0, 0), part('TRUNK', 1, 8), part('CROWN', 2, 40)] }), [one, two] = thing.meshes
  assert.deepEqual([thing.without, new Set(thing.meshes.map(({ name }) => plainName(name))), thing.traits.length], [['trunk', 'crown'], new Set(['crown']), 5])
  assert.equal(one!.corners.length, 6, 'the one for near by alone')
  // The same tree, turned by a fifth of a circle: as high, and its foot where it was
  const [x, y, z] = one!.places.subarray(3), [a, b, c] = two!.places.subarray(3)
  assert.ok(Math.abs(Math.hypot(x!, y!) - Math.hypot(a!, b!)) < 1e-5 && z === c && Math.abs(Math.cos(2 * Math.PI / 5) - (x! * a! + y! * b!) / (x! * x! + y! * y!)) < 1e-5)
  assert.deepEqual(two!.colours, one!.colours)
})

test('the crate takes such a thing, with a colour for each corner in the place of its side', () => {
  const bone = (name: string) => ({ name, place: [0, 0, 0], turn: [0, 0, 0, 1] }), theirs: Theirs = { scale: 1, bones: ['ROOTTRANSFORM', 'CROWN'].map(bone), parts: [{ name: 'CROWN', bone: 1, isSkin: false, isSeen: true, isSolid: true, size: 40 }] }
  const words = fitOwnModel(readOwnModel(file()), theirs, [7]), colours = [255 | (128 << 8), 255 | (128 << 8), 10 | (20 << 8) | (30 << 16)].map(colour => (colour << 8) >>> 0), sides = words.findIndex((_, i) => colours.every((colour, k) => words[i + k] === colour))
  assert.equal(words[0], 5 * 3)
  assert.ok(sides > 0, 'its colours are there')
  assert.deepEqual([...words.subarray(sides, sides + 15)], Array.from({ length: 5 }, () => colours).flat())
})

test('what is no tree, has two pictures or is too heavy for a wood is refused in words', () => {
  const refused = (what: Parameters<typeof file>[0]): string => {
    try {
      wordsOfTree(readOwnModel(file(what)), 1, [0, 0, 0])
      return ''
    } catch (error) {
      return (error as Error).message
    }
  }
  assert.match(refused({ tree: null }), /does not say that it is a tree/)
  assert.match(refused({ pictures: ['leaf.webp', 'bark.webp'] }), /one picture/)
  assert.match(refused({ near: MOST_OF_TREE.near + 1 }), /the most of a tree/)
  assert.match(refused({ far: MOST_OF_TREE.far + 1 }), /the most of a tree/)
  assert.equal(refused({}), '')
})

test('the trees of a map come once each, with one picture for a family, and only with the better graphics; without a file the game\'s own stays', async () => {
  const before = [globalThis.fetch, globalThis.createImageBitmap, (globalThis as { self?: unknown }).self, console.warn] as const, asked: string[] = [], told: [number, number][] = [], said: string[] = []
  Object.assign(globalThis, {
    self: { location: { href: 'https://example.com/' } }, createImageBitmap: async () => ({ width: 4, height: 4, close() {} }),
    fetch: async (address: URL) => {
      asked.push(address.pathname.slice(1))
      return address.pathname === '/gone.glb' ? new Response(null, { status: 404 }) : new Response(address.pathname.endsWith('.glb') ? file() : new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))
    },
  })
  console.warn = (text: string) => void said.push(text)
  try {
    const models = new OwnModels(new IdleCard(true).gl, [0]), drawing = { addTexture() {}, setOwnTree: (kind: number, words: Uint32Array) => told.push([kind, words[0]!]) > 0 } as unknown as Drawing, wish = (address: string) => ({ address, pictures: { 'leaf.webp': 'leaf.webp' }, offset: [0, 0, 0] as [number, number, number] })
    models.wantTrees([null, wish('oak.glb'), wish('gone.glb'), wish('ash.glb')])
    models.look(drawing, null, () => true, false)
    assert.deepEqual(asked, [], 'with the original\'s graphics nobody asks for them')
    for (let i = 0; i < 20; i++) {
      models.look(drawing)
      await new Promise(resolve => setTimeout(resolve, 1))
    }
    assert.deepEqual(asked.sort(), ['ash.glb', 'gone.glb', 'leaf.webp', 'oak.glb'])
    assert.deepEqual([told.map(([kind]) => kind).sort(), new Set(told.map(([, skin]) => skin)).size], [[1, 3], 1])
    assert.equal(said.length, 1)
    // The map gets another kind: the crate has begun anew with its trees, and hears of those that have come already at once.
    told.length = 0
    models.wantTrees([wish('ash.glb')])
    models.look(drawing)
    assert.deepEqual(told.map(([kind]) => kind), [0])
  } finally {
    Object.assign(globalThis, { fetch: before[0], createImageBitmap: before[1], self: before[2] })
    console.warn = before[3]
  }
})
