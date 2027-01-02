// A model of our own (docs/own-models.md) is a file that somebody has made by hand or that came over a line. Whatever is wrong with it, the game goes on with its own model.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { OwnModels } from '../src/browser/ownmodels.ts'
import { type Gltf, GlbWriter } from '../src/formats/glb.ts'
import { type Men, PLACE, readMen, SIZE, TURN, wordsOfMen } from '../src/formats/movements.ts'
import { fitOwnModel, MOST, readOwnModel, type Theirs } from '../src/formats/ownmodel.ts'
import { traitsIn } from '../src/formats/traits.ts'
import type { Drawing } from '../src/rust/drawing.ts'
import { CardCount } from '../tools/cardcount.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { asDifferences } from '../tools/models/differences.ts'

/** Words of a material: `Material` of rust/draw/src/enhance_own.rs */
const MATERIAL = 17
/** What the game would have: a root, an arm above it, a skin and a flash that hangs on the arm. */
const theirs: Theirs = {
  scale: 2, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }, { name: 'ARM', place: [0, 0, 6], turn: [0, 0, 0, 1] }],
  parts: [{ name: 'SKIN', bone: 0, isSkin: true, isSeen: true, size: 9 }, { name: 'FLASH', bone: 1, isSkin: false, isSeen: true, size: 3 }],
}
/** One triangle whose last corner hangs on both bones */
/** `beside`: the name of a picture that lies beside it */
function file({ bone = 'arm', at = 3, corners = [0, 1, 2], names = ['body', 'flash'], hasPicture = false, beside = '', extras = {}, change = (_: Gltf): void => {} } = {}): Uint8Array {
  const json: Gltf = {
    asset: { version: '2.0', extras }, nodes: [{ name: 'root', children: [1] }, { name: bone, translation: [0, at, 0], children: [3] }, { name: names[0]!, mesh: 0, skin: 0 }, { name: names[1]!, mesh: 1 }], skins: [{ joints: [0, 1] }],
    meshes: [], materials: [{ name: 'cloth_army' }],
  }
  const glb = new GlbWriter(json), attributes = { POSITION: glb.numbers(new Float32Array([0, 0, 0, 1, 0, 0, 0, 3, 0]), 'VEC3'), NORMAL: glb.numbers(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 'VEC3'), ...(hasPicture && { TEXCOORD_0: glb.numbers(new Float32Array(6), 'VEC2') }) }, indices = glb.numbers(new Uint32Array(corners), 'SCALAR')
  json.skins![0]!.inverseBindMatrices = glb.numbers(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -at, 0, 1]), 'MAT4')
  json.meshes!.push(
    { primitives: [{ attributes: { ...attributes, JOINTS_0: glb.numbers(new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0]), 'VEC4'), WEIGHTS_0: glb.numbers(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 0.75, 0.25, 0, 0]), 'VEC4') }, indices, material: 0 }] },
    { primitives: [{ attributes, indices, material: 0 }] },
  )
  if (hasPicture) Object.assign(json, { images: [beside ? { uri: beside } : { mimeType: 'image/png', bufferView: glb.bytes(new Uint8Array(8)) }], textures: [{ source: 0 }], materials: [{ name: 'cloth_army', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }] })
  change(json)
  return glb.end()
}

test('a good file is laid on the bones and the size of the game\'s model', () => {
  const own = readOwnModel(file(), 'some/Folder/THING_SKN.glb')
  assert.deepEqual([own.replaces, own.materials[0]!.isArmy, own.meshes.length], [['thing_skn'], true, 2])
  const words = fitOwnModel(own, theirs, []), numbers = new Float32Array(words.buffer)
  const [corners, triangles, materials, gone] = words, places = 8 + MATERIAL * materials!, links = places + 8 * corners!
  assert.deepEqual([corners, triangles, materials, gone], [6, 2, 1, 0b11])
  // Z is up in the game, and it is twice as large there.
  assert.deepEqual([...numbers.subarray(places + 6, places + 9)].map(Math.round), [0, -0, 6])
  assert.deepEqual([words[links + 2], words[links + 8]], [1 | (0 << 8), 191 | (64 << 8)])
  // The flash hangs on the arm with all of it, and comes and goes with the game's.
  assert.deepEqual([words[links + 3], words[links + 9], words[links + 12], words[links + 15]], [1, 255, 0, 1])
})

test('an aerial goes with the part whose name it has and says how high each corner is over its foot, and a track is no tyre', () => {
  const sidesOf = (name: string, extras = {}): number[] => {
    const own = readOwnModel(file({ names: ['body', name], extras })), words = fitOwnModel(own, theirs, []), [corners, , materials] = words, parts = 8 + MATERIAL * materials! + 10 * corners!
    assert.equal(words[parts + 3], name.startsWith('flash') ? 1 : 0)
    return [...words.subarray(parts + corners! + 3, parts + 2 * corners!)]
  }
  // 6 long in the game, in parts of 64
  assert.deepEqual(sidesOf('flash_aerial'), [3 | (384 << 17), 3 | (384 << 17), 3 | (384 << 2) | (384 << 17)])
  assert.deepEqual(sidesOf('flash_aerial.001'), sidesOf('flash_aerial'))
  // A strip of cloth that only some have is tied to the tip of it: it bends with the aerial, and not from a foot of its own.
  const own = readOwnModel(file({ names: ['body', 'flash_aerial'] })), aerial = own.meshes[1]!, raised = aerial.places.map((value, i) => (i % 3 === 2 ? value + 2 : value))
  const tied = { ...own, meshes: [own.meshes[0]!, aerial, { ...aerial, name: 'v:1/1 flash_aerial', trait: 'v:1', places: raised }], traits: readOwnModel(file({ names: ['body', 'v:1/1 flash_aerial'] })).traits }
  const words = fitOwnModel(tied, theirs, [])
  assert.ok(words.includes(3 | (256 << 2) | (384 << 17)) && words.includes(3 | (640 << 2) | (384 << 17)))
  const tread = (pattern: string) => ({ tread: { width: 2, apart: 12, link: 1, pattern } })
  assert.deepEqual([sidesOf('flash'), sidesOf('track_left', tread('pads')), sidesOf('track_right', tread('tyre')), sidesOf('track_right')].map(([side]) => side), [0, 1 | 4, 2, 2])
})

test('one shape in other paint is one shape, and the shift of its picture goes with the choice', () => {
  const offset = [-0.25, 0.5], texture = { index: 0 }, shifted = { ...texture, extensions: { KHR_texture_transform: { offset } } }
  const read = (second: object) => readOwnModel(file({ names: ['a:1 shirt', 'a:2 shirt'], hasPicture: true, change: json => {
    json.meshes![1]!.primitives = [{ ...json.meshes![0]!.primitives[0]!, material: 1 }]
    Object.assign(json.nodes![3]!, { skin: 0 })
    json.nodes![1]!.children = []
    json.nodes![0]!.children = [1, 2, 3]
    json.materials = [{ baseColorTexture: texture, metallicRoughnessTexture: texture }, { baseColorTexture: shifted, metallicRoughnessTexture: shifted, ...second }].map(pbrMetallicRoughness => ({ name: 'cloth_army', pbrMetallicRoughness }))
  } }))
  const own = read({}), [one, other] = own.meshes
  assert.deepEqual([own.materials.length, one!.shift, other!.shift, other!.trait], [1, [0, 0], offset, 'a:2'])
  assert.ok(one!.places === other!.places && one!.corners === other!.corners)
  // Who is none of our men has no row for it, so each has its own corners.
  const words = fitOwnModel({ ...own, without: [] }, theirs, []), numbers = new Float32Array(words.buffer), [corners, , , , , , , traits] = words, at = 8 + traits! + MATERIAL + 6 * corners!
  assert.deepEqual([corners, ...numbers.subarray(at, at + 2), ...numbers.subarray(at + 6, at + 8)], [6, 0, 0, -0.25, 0.5])
  assert.throws(() => read({ metallicRoughnessTexture: texture }), /different offsets/)
  assert.throws(() => read({ baseColorTexture: { ...texture, extensions: { KHR_texture_transform: { scale: [2, 2] } } } }), /Only an offset/)
})

// A house stood twice in the snow: its walls have another name there than by day.
test('a house takes the place of all that is solid, whatever its name, and its shadow body is no part of what is seen', () => {
  const part = (name: string, isSolid: boolean) => ({ name, bone: 0, isSkin: false, isSeen: true, isSolid, size: 9 })
  const house: Theirs = { ...theirs, parts: [part('MESH85', true), part('FENCE', false), part('FLAG', true)] }
  const own = { ...readOwnModel(file({ names: ['walls', 'shadow'] })), without: ['solid'], keep: ['flag'] }
  const [, triangles, materials, gone, ...rest] = fitOwnModel(own, house, [])
  assert.deepEqual([triangles, materials, gone], [2, 2, 0b001])
  // Of each material: four pictures, marks, how many triangles
  assert.deepEqual([rest.slice(4 + 4, 4 + 6), rest.slice(4 + MATERIAL + 4, 4 + MATERIAL + 6)], [[1, 1], [8, 1]])
})

// The snowball of the pack "Snow Hill" was refused: whoever makes one ball in Blender has no bones.
test('one mesh without any bone is the whole thing when a pack brings it, and of our own it is a mistake', () => {
  const ball = readOwnModel(file())
  for (const mesh of ball.meshes) Object.assign(mesh, { name: 'ball', links: null, weights: null, bone: -1 })
  const shell: Theirs = { scale: 1, bones: [theirs.bones[0]!], parts: [{ name: 'MISSILE', bone: 0, isSkin: false, isSeen: true, isSolid: true, size: 9 }, { name: 'FLARE', bone: 0, isSkin: false, isSeen: true, isSolid: false, size: 3 }] }
  assert.equal(fitOwnModel(ball, shell, [], null, true)[3], 0b01, 'the missile goes, and what shines on it stays')
  assert.throws(() => fitOwnModel(ball, shell, []), /hangs on no bone/)
})

// An awning of a barracks hangs on bones that lie higher by night, and one file stands for it by day and by night.
test('a cloth hangs still on the one model that lacks a bone of it or has it elsewhere, and a body is refused there', () => {
  const whole = readOwnModel(file({ names: ['arm', 'flash'] })), cloth = { ...whole, meshes: whole.meshes.slice(0, 1) }, body = { ...cloth, meshes: cloth.meshes.map(mesh => ({ ...mesh, name: 'body' })) }
  const day: Theirs = { ...theirs, parts: [...theirs.parts, { name: 'ARM', bone: 1, isSkin: false, isSeen: true, size: 9 }] }
  const other = (name: string, place: number[]): Theirs => ({ ...day, bones: [theirs.bones[0]!, { ...theirs.bones[1]!, name, place }] })
  /** What its three corners hang on, and how much, and which parts of the game's are gone */
  const hangs = (own: typeof cloth, theirs: Theirs): number[] => {
    const words = fitOwnModel(own, theirs, []), links = 8 + MATERIAL * words[2]! + 8 * words[0]!
    return [...words.subarray(links, links + 6), words[3]!]
  }
  assert.deepEqual(hangs(cloth, day), [0, 0, 1 | (0 << 8), 255, 255, 191 | (64 << 8), 0b100])
  for (const night of [other('ARM', [0, 0, 8]), other('LEG', [0, 0, 6])]) {
    assert.deepEqual(hangs(cloth, night), [0, 0, 0, 255, 255, 255, 0b100])
    assert.throws(() => fitOwnModel(body, night, []), /The bone arm|the bone arm/)
  }
})

test('a part and a bone are found whose names end in a tab in the game\'s file', () => {
  const tab = <Named extends { name: string }>(named: Named): Named => ({ ...named, name: `${named.name}\t` }), tabs = { ...theirs, bones: theirs.bones.map(tab), parts: theirs.parts.map(tab) }
  assert.deepEqual(fitOwnModel(readOwnModel(file()), tabs, []), fitOwnModel(readOwnModel(file()), theirs, []))
  const without = { ...readOwnModel(file()), without: ['flash'], meshes: [] }
  assert.equal(fitOwnModel(without, tabs, [])[3], 0b10)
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
  const before = [globalThis.fetch, globalThis.self] as const, asked: ((less: Uint32Array | null) => void)[] = [], taken: [number, number | undefined][] = [], many = file({ corners: Array.from({ length: 3000 }, (_, k) => k % 3) })
  Object.assign(globalThis, { self: { location: { href: 'http://localhost/picture.js' } }, fetch: async () => new Response(many as Uint8Array<ArrayBuffer>) })
  try {
    const models = new OwnModels({} as WebGL2RenderingContext, [0]), drawing = { setOwn: (number: number, _: Uint32Array, less: Uint32Array | null) => taken.push([number, less?.length]) > 0 } as unknown as Drawing
    const beside = { pack: () => {}, letGo() {}, simplify: (_: Uint32Array, done: (less: Uint32Array | null) => void) => void asked.push(done) }
    for (const number of [0, 1]) models.want(number, { address: 'good.glb', men: null, ...theirs })
    models.look(drawing, beside, () => false)
    assert.equal(models.waiting, 0, 'nobody on the map has it, so it is not fetched')
    models.look(drawing, beside)
    while (models.waiting > 0) await new Promise(resolve => setTimeout(resolve, 1))
    for (let i = 0; i < 4; i++) assert.equal(models.look(drawing, beside), false)
    assert.deepEqual([asked.length, models.waiting, taken.length], [2, 2, 0])
    asked[0]!(null)
    asked[1]!(new Uint32Array(7))
    assert.ok(models.look(drawing, beside))
    while (models.look(drawing, beside));
    assert.deepEqual([taken, models.waiting], [[[0, undefined], [1, 7]], 0])
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1] })
  }
})

// Behind "Original" the pictures of our models stayed on the card until the page was left, and each game left those of its armies to the next.
test('with Original our own models have no picture on the card, and they come again; a game keeps those of the one before it and no older ones', async () => {
  const before = [globalThis.fetch, globalThis.self, globalThis.createImageBitmap] as const
  Object.assign(globalThis, { self: { location: { href: 'http://localhost/picture.js' } }, fetch: async () => new Response(file({ hasPicture: true }) as Uint8Array<ArrayBuffer>), createImageBitmap: async () => ({ width: 64, height: 64, close() {} }) })
  try {
    const card = new CardCount(new IdleCard(true).gl), models = new OwnModels(card.gl, [0]), told: string[] = [], packs: { done(packed: WebGLTexture): void; isGone(): boolean }[] = []
    const drawing = { setOwn: () => true, addTexture: (number: number) => void told.push(`picture ${number & 255}`), ownBack: () => void told.push('back') } as unknown as Drawing
    const beside = { pack: (_from: WebGLTexture, _width: number, _height: number, _filters: number[], done: (packed: WebGLTexture) => void, isGone = (): boolean => false) => void packs.push({ done, isGone }), letGo: (texture: WebGLTexture) => card.gl.deleteTexture(texture), simplify: (_: Uint32Array, done: (less: null) => void) => done(null) }
    const count = (): number => card.look().kinds.textures.alive, settle = async (): Promise<void> => {
      for (let i = 0; i < 20; i++) {
        models.look(drawing, beside)
        await new Promise(resolve => setTimeout(resolve, 1))
      }
    }
    const play = async (...names: string[]): Promise<void> => {
      models.restart()
      names.forEach((address, number) => models.want(number, { address, men: null, ...theirs }))
      await settle()
    }
    await play('tank.glb', 'house.glb')
    assert.deepEqual([count(), packs.map(({ isGone }) => isGone())], [2, [false, false]])
    packs[0]!.done(card.gl.createTexture()) // It is packed, and nobody has looked since.
    told.length = 0
    models.giveBack()
    assert.deepEqual([count(), packs[1]!.isGone()], [0, true])
    await settle()
    assert.deepEqual([count(), told.sort()], [2, ['back', 'picture 0', 'picture 1']], 'the same numbers, and the crate shows them once all are there')
    // All at once they held a picture up for as long as some hundred megabytes take.
    models.giveBack()
    for (told.length = 0; told.length === 0; await new Promise(resolve => setTimeout(resolve, 1))) models.look(drawing, beside)
    assert.equal(count(), 1, 'one for each look')
    models.giveBack()
    assert.equal(count(), 0, 'somebody has gone back before all of them were there')
    await settle()
    assert.deepEqual([count(), told.filter(text => text === 'back').length], [2, 1])
    await play('tank.glb')
    assert.equal(count(), 2, 'the next game may have the same armies')
    await play('tank.glb')
    assert.equal(count(), 1)
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1], createImageBitmap: before[2] })
  }
})

// After ten minutes with eight armies the pictures of our models had 384 MB on the card, and nobody near the picture had any longer what 329 of these were for.
test('pictures of a model that nobody near has had for a minute are small on the card until somebody has it again', async context => {
  const before = [globalThis.fetch, globalThis.self, globalThis.createImageBitmap] as const, sides: number[] = []
  let now = 1000, here = 0
  context.mock.method(performance, 'now', () => now)
  Object.assign(globalThis, {
    self: { location: { href: 'http://localhost/picture.js' } }, fetch: async () => new Response(file({ hasPicture: true }) as Uint8Array<ArrayBuffer>),
    createImageBitmap: async (_: Blob, { resizeWidth = 2048, resizeHeight = 1024 }) => { sides.push(resizeWidth); return { width: resizeWidth, height: resizeHeight, close() {} } },
  })
  try {
    const card = new CardCount(new IdleCard(true).gl), models = new OwnModels(card.gl, [0]), taken = (): number => Math.round(card.look().bytes / 1e6)
    const drawing = { setOwn: () => true, addTexture() {}, ownBack() {} } as unknown as Drawing, play = async (seconds: number): Promise<void> => {
      for (let i = 0; i < 20 * seconds; i++, now += 50) {
        models.look(drawing, null, number => number >= here)
        await new Promise(resolve => setImmediate(resolve))
      }
    }
    for (let number = 0; number < 8; number++) models.want(number, { address: `tank${number}.glb`, men: null, ...theirs })
    await play(3)
    here = 6
    await play(55)
    assert.deepEqual([taken(), sides], [89, Array(8).fill(2048)])
    await play(20)
    // It ends when they have less than 64 MB together.
    assert.deepEqual([taken(), sides.splice(0).slice(8)], [56, [256, 256, 256]])
    here = 0
    await play(1)
    assert.deepEqual([taken(), sides], [89, [2048, 2048, 2048]])
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1], createImageBitmap: before[2] })
  }
})

/** A page that fetches from a line of these files, by the ends of their addresses, and what it has asked for */
async function withLine(files: Record<string, Uint8Array>, play: (asked: string[]) => Promise<void>): Promise<void> {
  const before = [globalThis.fetch, globalThis.self, globalThis.createImageBitmap, console.warn] as const, asked: string[] = []
  const answer = async (address: URL): Promise<Response> => {
    const name = address.pathname.split('/').at(-1)!
    asked.push(name)
    await new Promise(resolve => setTimeout(resolve, 2))
    return files[name] ? new Response(files[name] as Uint8Array<ArrayBuffer>) : new Response(null, { status: 404 })
  }
  Object.assign(globalThis, { self: { location: { href: 'http://localhost/picture.js' } }, fetch: answer, createImageBitmap: async () => ({ width: 64, height: 64, close() {} }) })
  console.warn = () => {}
  try {
    await play(asked)
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1], createImageBitmap: before[2] })
    console.warn = before[3]
  }
}
// What was gone before its pictures were unpacked kept one of three turns, and after three of them no other model of ours came until the game was over.
test('models whose things are gone from the map before their pictures are unpacked keep nobody waiting, and are there when there is such a thing again', async () => {
  const before = [globalThis.fetch, globalThis.self, globalThis.createImageBitmap] as const, taken: number[] = []
  let open = 0
  Object.assign(globalThis, {
    self: { location: { href: 'http://localhost/picture.js' } }, fetch: async () => new Response(file({ hasPicture: true }) as Uint8Array<ArrayBuffer>),
    createImageBitmap: async () => (open++, { width: 64, height: 64, close() { open-- } }),
  })
  try {
    const models = new OwnModels(new CardCount(new IdleCard(true).gl).gl, [0]), drawing = { setOwn: (number: number) => taken.push(number) > 0, addTexture() {} } as unknown as Drawing
    const settle = async (isThere: (number: number) => boolean): Promise<void> => {
      for (let i = 0; i < 20; i++) {
        models.look(drawing, null, isThere)
        await new Promise(resolve => setTimeout(resolve, 1))
      }
    }
    for (let number = 0; number < 5; number++) models.want(number, { address: `${number}.glb`, men: null, ...theirs })
    models.look(drawing, null, number => number < 3)
    await settle(() => false)
    assert.deepEqual([taken.toSorted(), open], [[0, 1, 2], 0])
    await settle(number => number >= 3)
    assert.deepEqual([taken.sort(), open, models.waiting], [[0, 1, 2, 3, 4], 0, 0])
  } finally {
    Object.assign(globalThis, { fetch: before[0], self: before[1], createImageBitmap: before[2] })
  }
})

const sumOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')

test('a picture that lies beside twelve houses is fetched once and on the card once, and goes with the last of them', async () => {
  const house = file({ hasPicture: true, beside: 'walls.png' }), names = Array.from({ length: 12 }, (_, i) => `house${i}.glb`)
  await withLine({ ...Object.fromEntries(names.map(name => [name, house])), 'walls.png': new Uint8Array(8) }, async asked => {
    const card = new CardCount(new IdleCard(true).gl), models = new OwnModels(card.gl, [0]), fitted: number[] = []
    const drawing = { setOwn: (number: number, words: Uint32Array) => fitted.push(number, words[7]!) > 0, addTexture() {}, ownBack() {} } as unknown as Drawing, count = (): number => card.look().kinds.textures.alive
    const play = async (names: readonly string[]): Promise<void> => {
      models.restart()
      names.forEach((address, number) => models.want(number, { address, men: null, pictures: { 'walls.png': 'walls.png' }, ...theirs }))
      do {
        models.look(drawing)
        await new Promise(resolve => setTimeout(resolve, 1))
      } while (models.waiting > 0 || models.look(drawing))
    }
    await play(names)
    assert.deepEqual([asked.filter(name => name === 'walls.png').length, count()], [1, 1])
    assert.deepEqual([fitted.filter((_, i) => i % 2 === 0), new Set(fitted.filter((_, i) => i % 2)).size], [names.map((_, number) => number), 1], 'all twelve are there, and the crate knows their picture by one number')
    models.giveBack()
    assert.equal(count(), 0)
    await play(names.slice(0, 1))
    assert.equal(count(), 1, 'one of them has it still')
    await play(['none.glb'])
    await play(['none.glb'])
    assert.equal(count(), 0)
  })
})

test('the store is asked behind the first picture that somebody sees, for two at a time, and what has another sum is not shown', async () => {
  const houses = [0, 1, 2, 3].map(i => file({ corners: Array.from({ length: 3 * (i + 1) }, (_, k) => k % 3) })), names = houses.map(house => `${sumOf(house)}.glb`), wrong = `${'0'.repeat(64)}.glb`
  await withLine({ ...Object.fromEntries(names.map((name, i) => [name, houses[i]!])), [wrong]: houses[0]! }, async asked => {
    const models = new OwnModels({} as WebGL2RenderingContext, [0], 20), taken: number[] = [], drawing = { setOwn: (number: number) => taken.push(number) > 0 } as unknown as Drawing
    ;[wrong, ...names].forEach((name, number) => models.want(number, { address: `https://example.com/files/${name}`, men: null, ...theirs }))
    const look = (isSeen: boolean): boolean => models.look(drawing, null, () => true, true, isSeen), wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))
    look(false)
    await wait(30)
    look(false)
    look(true)
    assert.deepEqual(asked, [], 'pictures behind the loading screen do not count')
    await wait(30)
    look(true)
    assert.equal(asked.length, 2)
    for (let i = 0; i < 40; i++, await wait(2)) look(true)
    assert.deepEqual([asked.toSorted(), taken.toSorted()], [[wrong, ...names].toSorted(), [1, 2, 3, 4]])
  })
})

test('the store has packed models beside plain ones: one that is damaged on its way, gets far too large or has a head that makes no sense is not shown', async () => {
  const gzip = (bytes: Uint8Array): Uint8Array => gzipSync(bytes), house = file({ corners: Array.from({ length: 90 }, (_, k) => k % 3) }), changed = asDifferences(house)
  const [plain, packed, rows, damaged, large, headless, cut] = [file(), gzip(file()), gzip(changed), gzip(file({ at: 2 })), gzip(new Uint8Array(MOST.bytes + 1)), gzip(changed.map((byte, i) => (i === 7 ? 1 : byte))), gzip(changed.subarray(0, 200))] as const
  const files = { [`${sumOf(plain)}.glb`]: plain, ...Object.fromEntries([packed, rows, damaged, large, headless, cut].map(bytes => [`${sumOf(bytes)}.glb.gz`, bytes])) }, names = Object.keys(files)
  await withLine({ ...files, [`${sumOf(damaged)}.glb.gz`]: damaged.map((byte, i) => (i === 30 ? byte ^ 1 : byte)) }, async asked => {
    const models = new OwnModels({} as WebGL2RenderingContext, [0], 0), taken: [number, number][] = [], drawing = { setOwn: (number: number, words: Uint32Array) => taken.push([number, words[1]!]) > 0 } as unknown as Drawing, said: string[] = []
    console.warn = (text: string) => void said.push(text.replace(/^.*gz is/, 'is'))
    names.forEach((name, number) => models.want(number, { address: `https://example.com/files/${name}`, men: null, ...theirs }))
    do {
      models.look(drawing)
      await new Promise(resolve => setTimeout(resolve, 1))
    } while (models.waiting > 0 || asked.length < names.length || models.look(drawing))
    assert.deepEqual([asked.toSorted(), taken.toSorted()], [names.toSorted(), [[0, 2], [1, 2], [2, 60]]], 'triangles')
    assert.equal(said.length, 4)
    assert.deepEqual([said.filter(text => /another file/.test(text)).length, said.filter(text => /too large/.test(text)).length, said.filter(text => /as its head says/.test(text)).length], [1, 1, 2], said.join())
  })
})

test('a model of an army is fetched packed where that is there, and otherwise as it lies in the repository', async () => {
  const tank = file(), lies = new Uint8Array(gzipSync(asDifferences(tank))), other = file({ corners: [0, 1, 2, 0, 1, 2] })
  await withLine({ 'tank.gz': lies, 'tank.glb': tank, 'other.glb': other }, async asked => {
    const models = new OwnModels({} as WebGL2RenderingContext, [0]), taken: [number, number][] = [], drawing = { setOwn: (number: number, words: Uint32Array) => taken.push([number, words[1]!]) > 0 } as unknown as Drawing
    ;['tank', 'other'].forEach((name, number) => models.want(number, { address: `own-${name}.glb https://example.com/files/${name}.gz https://example.com/models/${name}.glb`, men: null, ...theirs }))
    do {
      models.look(drawing)
      await new Promise(resolve => setTimeout(resolve, 1))
    } while (models.waiting > 0 || models.look(drawing))
    assert.deepEqual([asked.toSorted(), taken.toSorted()], [['other.glb', 'other.gz', 'own-other.glb', 'own-tank.glb', 'tank.gz'], [[0, 2], [1, 4]]])
  })
})

test('on a line that the letters of a match need the models are asked for behind it, and the next match has them', async () => {
  const house = file(), name = `${sumOf(house)}.glb`, wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))
  await withLine({ [name]: house }, async asked => {
    const models = new OwnModels({} as WebGL2RenderingContext, [0], 0), taken: number[] = [], drawing = { setOwn: (number: number) => taken.push(number) > 0 } as unknown as Drawing
    const plays = async (): Promise<void> => {
      models.restart()
      models.want(1, { address: `https://example.com/files/${name}`, men: null, ...theirs })
      for (let i = 0; i < 10; i++, await wait(1)) models.look(drawing)
    }
    models.turn.is = 'stop'
    await plays()
    assert.deepEqual([asked, taken], [[], []])
    models.turn.is = 'free' // They sit in the room again.
    await wait(5)
    assert.deepEqual([asked, taken], [[name], []])
    models.turn.is = 'stop'
    await plays()
    assert.deepEqual([asked, taken], [[name], [1]])
  })
})

// Some of the game's hit tanks have no headlights, or call the chassis by another name. Ours did not fit on them, and turned into the game's for as long as its hit form took to come.
test('a whole one of ours stands for a hit one whose parts have other names', () => {
  const part = (name: string, isSolid: boolean, size = 3) => ({ name, bone: 0, isSkin: false, isSeen: true, isSolid, size }), hull = file({ names: ['hull', 'lamp'] })
  const own = readOwnModel(hull)
  for (const mesh of own.meshes) Object.assign(mesh, { links: null, weights: null, bone: -1 })
  const before: Theirs = { ...theirs, parts: [part('HULL', true), part('LAMP', true), part('DISH', true)] }, hit: Theirs = { ...theirs, parts: [part('WRECK', true), part('DISH', true), part('SMOKE', false)] }
  assert.equal(fitOwnModel(own, before, [])[3], 0b011)
  assert.throws(() => fitOwnModel(own, hit, []), /hangs on no bone/)
  assert.equal(fitOwnModel(own, hit, [], null, false, before.parts.map(({ name }) => name))[3], 0b001, 'what was the game\'s before stays, and so does what shines')
})

// Our tank was hit, turned into the game's old one, and then into our hit one.
test('what is hit goes on as it was until its next form has come, and if that takes long it is the game\'s', async t => {
  const names = ['whole.glb', 'hit.glb', 'lost.glb'], files = Object.fromEntries(names.slice(0, 2).map((name, i) => [name, file({ corners: Array.from({ length: 3 * (i + 1) }, (_, k) => k % 3) })]))
  await withLine(files, async () => {
    let now = 1
    t.mock.method(performance, 'now', () => now)
    const models = new OwnModels({} as WebGL2RenderingContext, [0]), said: string[] = [], there = new Set([0])
    const drawing = { setOwn: (number: number, words: Uint32Array) => said.push(`${number} has ${words[1]}`) > 0, dropOwn: (number: number) => void said.push(`${number} has none`) } as unknown as Drawing
    const look = (): boolean => models.look(drawing, null, number => there.has(number)), settle = async (): Promise<void> => { do { look(); await new Promise(resolve => setTimeout(resolve, 1)) } while (models.waiting > 0 || look()) }
    const until = [{ address: names[0]! }]
    names.forEach((address, number) => models.want(number, { address, men: null, ...(number > 0 && { until }), ...theirs }))
    await settle()
    there.add(1)
    assert.equal(look(), true)
    assert.deepEqual(said, ['0 has 2', '1 has 2'], 'in the first picture in which it is hit')
    await settle()
    assert.deepEqual(said.splice(0), ['0 has 2', '1 has 2', '1 has 4'])
    there.add(2)
    await settle()
    now = 5000
    await settle()
    assert.deepEqual(said, ['2 has 2', '2 has none'])
  })
})

test('what may fall apart is fetched before it does, one file at a time and behind all that is wanted now', async () => {
  const names = ['tank', 'gun', 'wheel', 'tower'].map(name => `${name}.glb`), card = new CardCount(new IdleCard(true).gl)
  await withLine(Object.fromEntries(names.map(name => [name, file({ hasPicture: true })])), async asked => {
    const models = new OwnModels(card.gl, [0], 0), taken: number[] = [], drawing = { setOwn: (number: number) => taken.push(number) > 0, addTexture() {} } as unknown as Drawing, most: number[] = []
    let unpacked = 0
    Object.assign(globalThis, { createImageBitmap: async () => { unpacked++; return { width: 64, height: 64, close() {} } } })
    models.want(0, { address: names[0]!, men: null, ...theirs })
    models.expect(names.map(address => ({ address })))
    models.look(drawing)
    assert.deepEqual(asked, ['tank.glb'])
    for (let i = 0, before = 0; i < 40; i++, await new Promise(resolve => setTimeout(resolve, 1))) {
      models.look(drawing)
      most.push(asked.length - before)
      before = asked.length
    }
    assert.deepEqual([asked, Math.max(...most), taken, unpacked, card.look().kinds.textures.alive], [names, 1, [0], 1, 1])
    models.want(1, { address: 'gun.glb', men: null, ...theirs })
    for (let i = 0; i < 4; i++, await new Promise(resolve => setTimeout(resolve, 1))) models.look(drawing)
    assert.deepEqual([asked.length, taken], [4, [0, 1]])
  })
})

test('a model names a picture beside it by a plain name, and nothing in it leads anywhere else', () => {
  assert.deepEqual(readOwnModel(file({ hasPicture: true, beside: 'walls.webp' })).pictures, [{ beside: 'walls.webp' }])
  for (const beside of ['https://example.com/a.png', '../a.png', 'a/b.png', 'data:image/png;base64,AAAA', 'a.svg']) assert.throws(() => readOwnModel(file({ hasPicture: true, beside })), /plain name/, beside)
})

test('a file that names its parts over and over is refused before anything is worked out, and so are corners outside of the world', () => {
  const changed = (change: (json: Gltf) => void): Uint8Array => {
    const good = file(), view = new DataView(good.buffer), size = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(good.subarray(20, 20 + size))) as Gltf
    change(json)
    const text = new TextEncoder().encode(JSON.stringify(json)), wide = (text.length + 3) & ~3, all = new Uint8Array(good.length - size + wide).fill(32, 0, 20 + wide), out = new DataView(all.buffer)
    all.set(good.subarray(0, 20))
    all.set(text, 20)
    all.set(good.subarray(20 + size), 20 + wide)
    out.setUint32(8, all.length, true)
    out.setUint32(12, wide, true)
    return all
  }
  assert.equal(readOwnModel(changed(() => {})).meshes.length, 2)
  const began = performance.now()
  // 100,000 nodes with a skin of 100,000 joints are some megabytes, and were ten thousand million matrices.
  assert.throws(() => readOwnModel(changed(json => void (json.nodes!.push(...Array.from({ length: 100_000 }, () => ({ mesh: 0, skin: 0 }))), json.skins![0]!.joints.push(...new Array<number>(100_000).fill(0))))), /nodes/)
  assert.throws(() => readOwnModel(changed(json => void json.skins![0]!.joints.push(...new Array<number>(100_000).fill(0)))), /bones/)
  assert.throws(() => readOwnModel(changed(json => void json.meshes![0]!.primitives.push(...Array.from({ length: 5000 }, () => json.meshes![0]!.primitives[0]!)))), /pieces/)
  assert.throws(() => readOwnModel(changed(json => void json.nodes!.forEach((node, i) => void (node.children = [(i + 1) % json.nodes!.length])))), /ring/)
  for (const translation of [[1e30, 0, 0], [0, 'x', 0]]) assert.throws(() => readOwnModel(changed(json => void (json.nodes![0]!.translation = translation as number[]))), /outside of the world/, String(translation))
  assert.ok(performance.now() - began < 2000)
})

// tools/models/smaller.py writes our files so: normals and weights as bytes, places in the picture as numbers of two bytes, and rows that are equally wide in one piece, each corner of it four bytes.
test('a file whose corners take a few bytes says the same as one with long numbers', () => {
  const plain = readOwnModel(file({ hasPicture: true })), glb = new GlbWriter({ asset: { version: '2.0' }, nodes: [{ name: 'root', children: [1] }, { name: 'arm', translation: [0, 3, 0] }, { name: 'body', mesh: 0, skin: 0 }], skins: [{ joints: [0, 1] }], meshes: [], materials: [{ name: 'cloth_army', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }] })
  glb.json.images = [{ mimeType: 'image/png', bufferView: glb.bytes(new Uint8Array(8)) }]
  glb.json.skins![0]!.inverseBindMatrices = glb.numbers(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -3, 0, 1]), 'MAT4')
  // Normals of which the longest number is 120 and not 127, then the picture, the bones and the weights
  const rows = new Uint8Array([0, 0, 120, 0, 0, 0, 120, 0, 0, 0, 120, 0, ...new Uint8Array(new Uint16Array([0, 0, 65535, 0, 0, 65535]).buffer), 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 191, 64, 0, 0]), piece = glb.bytes(rows)
  Object.assign(glb.json.bufferViews![piece]!, { byteStride: 4 })
  const row = (number: number, componentType: number, type: string, normalized: boolean): number => glb.json.accessors!.push({ bufferView: piece, ...(number && { byteOffset: 12 * number }), componentType, count: 3, type, normalized }) - 1
  const attributes = { POSITION: glb.numbers(new Float32Array([0, 0, 0, 1, 0, 0, 0, 3, 0]), 'VEC3'), NORMAL: row(0, 5120, 'VEC3', true), TEXCOORD_0: row(1, 5123, 'VEC2', true), JOINTS_0: row(2, 5121, 'VEC4', false), WEIGHTS_0: row(3, 5121, 'VEC4', true) }
  glb.json.meshes!.push({ primitives: [{ attributes, indices: glb.numbers(new Uint8Array([0, 1, 2]), 'SCALAR'), material: 0 }] })
  const [body] = readOwnModel(glb.end()).meshes, [was] = plain.meshes
  assert.deepEqual([body!.places, body!.normals, body!.links, body!.weights, body!.corners], [was!.places, was!.normals, was!.links, was!.weights, was!.corners])
  assert.deepEqual([...body!.coordinates], [0, 0, 1, 0, 0, 1])
})

test('a man says how he carries what he has, and what brings him another way', () => {
  const turn = [0, 0, 0, 1] as const, men = { bones: [{ name: 'root', parent: -1, turn: [...turn], place: [0, 0, 0] }, { name: 'hips', parent: 0, turn: [...turn], place: [0, 0, 3] }], movements: [] } as unknown as Men
  const wordsOf = (extras: Record<string, unknown>): string => {
    const words = fitOwnModel(readOwnModel(file({ bone: 'hips', extras }), 'man.glb'), theirs, [], men), behind = words[6]!
    return Buffer.from(words.slice(words.length - behind).buffer).toString('latin1')
  }
  const [armed, other] = [wordsOf({ carries: 'angry', brings: { armed: 'angry_rifle' } }), wordsOf({ carries: 'angry' })]
  assert.equal(armed.slice(0, 36), '\x05\0\0\0angry\0\0\0\x01\0\0\0\xff\xff\xff\xff\x0b\0\0\0angry_rifle\0')
  assert.equal(other.slice(0, 16), '\x05\0\0\0angry\0\0\0\0\0\0\0')
  assert.equal(armed.slice(36), other.slice(16))
  // What he wears is known by its bit, and by 64 more where it brings him something only by night.
  const own = readOwnModel(file({ bone: 'hips', extras: { carries: 'rifle' } }), 'man.glb'), traits = traitsIn(['l:1 tubes', 'l:2 bracket'])
  const wordOf = (way: string): number => {
    const words = fitOwnModel({ ...own, traits, brings: [{ by: 'l:2', carries: way }] }, theirs, [], men)
    return words[words.length - words[6]! + 4]!
  }
  assert.deepEqual(['pitch', 'night', 'rifle_night', 'midnight'].map(wordOf), [1, 65, 65, 1])
  assert.deepEqual(readOwnModel(file({ extras: { carries: 'bayonet', brings: { 'd:2': 'Bayonet_Hat', armed: 'angry_rifle', 'd:3': 7, 'd:4': '' } } }), 'man.glb').brings, [{ by: 'd:2', carries: 'bayonet_hat' }, { by: 'armed', carries: 'angry_rifle' }])
})

test('the movements of our men are the same as animations of glTF and in the long rows of tools/models/smaller.py', () => {
  const nodes = [{ name: 'root', children: [1] }, { name: 'hips', translation: [0, 0, 8] }], scene = { scene: 0, skins: [{ joints: [0, 1] }] }, times = [0, 0.5, 1]
  const turns = [0, 0, 0, 1, 0.6, 0, 0, -0.8, 0.5, -0.5, 0.5, -0.5], places = [0, 0, 8, 0.5, 0, 7.5, -1, 0, 8], sizes = [1, 1, 1, 0, 0, 0]
  const plain = new GlbWriter({ asset: { version: '2.0' }, nodes, ...scene, scenes: [{ nodes: [0] }] })
  const long = new GlbWriter({ asset: { version: '2.0' }, nodes, ...scene, scenes: [{ nodes: [0] }] }), put = (glb: GlbWriter, numbers: number[], type: string): number => glb.numbers(new Float32Array(numbers), type)
  const all = put(plain, times, 'SCALAR'), ends = put(plain, [0, 1], 'SCALAR')
  const samplers = [{ input: all, output: put(plain, turns, 'VEC4') }, { input: all, output: put(plain, places, 'VEC3') }, { input: ends, output: put(plain, sizes, 'VEC3') }], channel = (sampler: number, path: string) => ({ sampler, target: { node: 1, path } })
  plain.json.animations = [
    { name: 'tube/run', samplers, channels: [channel(0, 'rotation'), channel(1, 'translation')], ...{ extras: { seconds: 1, round: true, way: 9, also: ['rpg/run'] } } },
    { name: 'tube/load', samplers, channels: [channel(0, 'rotation'), channel(2, 'scale')], ...{ extras: { seconds: 1 } } },
  ]
  // Three numbers of each turn, twice 16383 for the root of a half, with which one is left out in the lowest bits of the first two, and whether it is below 0 in that of the third
  const part = (value: number, bit: number): number => 2 * Math.round(value * 16383 * Math.SQRT2) + bit
  const short = [part(0, 1), part(0, 1), part(0, 0), part(0.6, 1), part(0, 1), part(0, 1), part(-0.5, 0), part(0.5, 0), part(-0.5, 0)], head = (what: number, count: number): number => 1 | (what << 8) | (count << 16)
  const movements = (of: number[]) => ({
    rows: long.numbers(new Uint32Array([head(TURN, 3), 0, 0, head(PLACE, 3), 0, 0, head(SIZE, 2), 3, 3]), 'SCALAR'), of: long.numbers(new Uint32Array(of), 'SCALAR'), times: put(long, [0, 15, 30, 0, 30], 'SCALAR'), turns: put(long, short, 'VEC3'), places: put(long, [...places, ...sizes].map(value => 8 * value), 'VEC3'), step: 1 / 8,
    all: [{ name: 'tube/run', seconds: 1, round: true, way: 9, also: ['rpg/run'], rows: [0, 2] }, { name: 'tube/load', seconds: 1, rows: [2, 2] }],
  })
  const read = (of: number[]) => { long.json.scenes![0]!.extras = { movements: movements(of) }; return readMen(long.end()) }
  const was = readMen(plain.end()), is = read([0, 1, 0, 2])
  assert.deepEqual(is.bones, was.bones)
  assert.deepEqual(is.movements.map(({ tracks, ...about }) => ({ ...about, tracks: tracks.map(({ bone, what, times }) => [bone, what, ...times]) })), was.movements.map(({ tracks, ...about }) => ({ ...about, tracks: tracks.map(({ bone, what, times }) => [bone, what, ...times]) })))
  // A turn and the same one below 0 in all four are one.
  is.movements.forEach(({ tracks }, i) => tracks.forEach(({ what, values }, k) => { const before = was.movements[i]!.tracks[k]!.values; values.forEach((value, n) => {
    const four = 4 * Math.floor(n / 4), sign = what === TURN && values[four]! * before[four]! + values[four + 1]! * before[four + 1]! + values[four + 2]! * before[four + 2]! + values[four + 3]! * before[four + 3]! < 0 ? -1 : 1
    assert.ok(Math.abs(sign * value - before[n]!) < 1e-4, `${i} ${k} ${n}: ${value} and ${before[n]}`)
  }) }))
  assert.equal(is.movements[0]!.tracks[0], is.movements[2]!.tracks[0], 'what two movements have in common is there once')
  // Three names for two movements, of whose four tracks two are one
  assert.deepEqual([...wordsOfMen(is).subarray(0, 4)], [2, 3, 2, 3])
  assert.throws(() => read([0, 1, 0, 7]), /track that is not there/)
})
