// A bridge that a map lays like a road is made of two ends and as many spans as fit between them, a little longer or shorter than their file, and leans where one bank is higher. One of ours (docs/own-models.md) is put together
// in the same way: a tank drives where the engine has the way, so ours has to lie there too, and nobody may look through a gap between two spans.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CrateBridges, RESTS } from '../src/browser/bridges.ts'
import { CrateModels, type OwnAddress, type Sink } from '../src/browser/cratemodels.ts'
import { type CrateHere, Player } from '../src/browser/d3d8play.ts'
import { Recorder } from '../src/browser/d3d8record.ts'
import { OP } from '../src/browser/d3d8tape.ts'
import { D3DFMT_A8R8G8B8, D3DFMT_D24S8, Matrix3D, type MeshClass, Vector3, W3DBridge } from '../src/engine/all.ts'
import { fitOwnModel, type OwnMesh, type OwnModel, type Theirs } from '../src/formats/ownmodel.ts'
import { Drawing } from '../src/rust/drawing.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { built } from '../tools/rust/built.ts'

/** A plate as the game might have one: from x to x, 20 wide, its top at 0 */
const plate = (from: number, to: number): MeshClass => {
  const corners = new Float32Array([from, -10, 0, to, -10, 0, to, 10, 0, from, 10, -4])
  return { Peek_Model: () => ({ Get_Vertex_Array: () => corners, Get_Vertex_Count: () => 4 }) } as unknown as MeshClass
}
function bridge(from: Vector3, to: Vector3): W3DBridge {
  const one = new W3DBridge(), at = (x: number): Matrix3D => { const mtx = new Matrix3D(true); mtx.Row[3] = x; return mtx }
  one.init(from, to, 'Stone')
  return Object.assign(one, {
    m_modelName: 'stone', m_textureName: 'grey', m_changes: 1, m_scale: 1, m_bridgeType: 1, m_length: 100,
    m_leftMesh: plate(0, 20), m_leftMtx: at(-50), m_leftMinX: -50, m_leftMaxX: -30,
    m_sectionMesh: plate(0, 60), m_sectionMtx: at(-30), m_sectionMinX: -30, m_sectionMaxX: 30,
    m_rightMesh: plate(0, 20), m_rightMtx: at(30), m_rightMinX: 30, m_rightMaxX: 50,
  })
}
/** Ours, with its way where the game has it: what lies between these two along X */
const piece = (name: string, from: number, to: number): OwnMesh => ({
  name, trait: null, material: 0, places: new Float32Array([from, -10, 0, to, -10, 0, to, 10, 0]), normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), coordinates: new Float32Array(6), links: null, weights: null, shift: [0, 0], bone: -1, corners: new Uint32Array([0, 1, 2]),
})
const own: OwnModel = {
  replaces: [], treads: [], without: [], keep: [], carries: '', brings: [], together: false, asks: [], traits: [], bones: [], pictures: [],
  materials: [{ name: 'stone', isArmy: false, isTwoSided: false, holes: 0, colour: [1, 1, 1], metal: 0, rough: 1, shade: 0, bend: 1, lies: false, glow: [0, 0, 0], pictures: [-1, -1, -1, -1] }],
  meshes: [piece('bridge_left', -50, -30), piece('bridge_span', -30, 30), piece('bridge_right', 30, 50), piece('bridge_span shadow', -30, 30)],
}
/** It lies there for as many pictures as ours wait for. */
const rest = (bridges: CrateBridges, one: W3DBridge): void => { for (let i = 0; i < RESTS; i++) bridges.show([one]) }
/** What the crate is told of it */
function told(one: W3DBridge, ours: string[], addModel: Sink['addModel'] = () => 7): { bridges: CrateBridges; theirs: Theirs[] } {
  const theirs: Theirs[] = [], sink: Sink = { addModel, addAnimation: () => 0, addSkin: () => true, addOwn: (_, __, them) => void theirs.push(them) }
  const bridges = new CrateBridges(new CrateModels([], sink, new Map<string, OwnAddress>(ours.map(name => [name, { address: `${name}.glb`, men: null, treads: [] }]))))
  rest(bridges, one)
  return { bridges, theirs }
}
const near = (a: number[], b: number[]): void => a.forEach((value, i) => assert.ok(Math.abs(value - b[i]!) < 1e-3, `${a} and not ${b}`))

test('our bridge lies between its banks as the game\'s does, with as many spans and no gap between them', () => {
  const [from, to] = [new Vector3(100, 200, 10), new Vector3(300, 200, 30)], one = bridge(from, to), { theirs: [them] } = told(one, ['stone'])
  const words = fitOwnModel(own, them!, []), numbers = new Float32Array(words.buffer), corners = words[0]!, places = 8 + 17 * words[2]!
  assert.equal(corners, 3 * 8, 'two ends, and 200 from bank to bank are three spans in place of one, each with its shadow')
  const middle = [200, 200, 20], at = (corner: number): number[] => [0, 1, 2].map(i => numbers[places + 3 * corner + i]! + middle[i]!)
  // Of each piece: its first corner, and the one at its other end. Those that only throw a shadow come last.
  const ends = Array.from({ length: 5 }, (_, i) => [at(3 * i), at(3 * i + 1)] as const)
  near(ends[0]![0], [100, 190, 10])
  near(ends[4]![1], [300, 190, 30])
  ends.slice(1).forEach(([begin], i) => near(begin, ends[i]![1]))
  // What leans does not look straight up.
  const normal = [0, 1, 2].map(i => numbers[places + 3 * corners + i]!)
  assert.ok(Math.abs(normal[0]! + normal[2]! * 0.1) < 1e-3 && normal[2]! > 0.99, `${normal}`)
  const { list, x } = one.getPieces()!
  assert.deepEqual(list.map(({ name }) => name), ['left', 'span', 'span', 'span', 'right'])
  near([from.X + x.X * 220], [300])
})

test('a bridge is ours by its model, or by its model with one picture, and it is asked again when it has been hit', () => {
  const one = bridge(new Vector3(0, 0, 0), new Vector3(100, 0, 0))
  assert.equal(told(one, ['wood']).bridges.lookOf(one), null)
  assert.equal(told(one, ['stone red']).bridges.lookOf(one), null)
  const { bridges, theirs } = told(one, ['stone grey', 'stone_d'])
  assert.equal(bridges.lookOf(one), 7)
  Object.assign(one, { m_modelName: 'stone_d', m_changes: 2 })
  rest(bridges, one)
  assert.equal(theirs.length, 2)
})

// Each place is a model of its own on the graphics card: with the mouse a bridge would come to hundreds of them.
test('a bridge that goes along with the mouse in the editor is ours again when it lies still, and those beside it are ours all the time', () => {
  const [moves, lies] = [bridge(new Vector3(0, 0, 0), new Vector3(100, 0, 0)), bridge(new Vector3(0, 90, 0), new Vector3(100, 90, 0))], { bridges, theirs } = told(lies, ['stone'])
  for (let x = 0; x < 200; x++) {
    moves.m_end.X++
    for (const one of [moves, lies]) one.m_changes++
    bridges.show([moves, lies])
    assert.deepEqual([bridges.lookOf(moves), bridges.lookOf(lies)], [null, 7])
  }
  rest(bridges, moves)
  assert.equal(bridges.lookOf(moves), 7)
  assert.equal(theirs.length, 2)
})

// The material of a model had got four numbers more, and the box that stands for a bridge had not: the crate refused it, and on each map with such a bridge Upscaled went off for good.
const program = built('drawpage')
test('the crate takes the box that stands for a bridge', { skip: program ? false : 'the page is without the crate that draws: rust/x wasm drawpage' }, () => {
  const drawing = new Drawing(new IdleCard().gl, new WebAssembly.Module(program![0]!)), one = bridge(new Vector3(0, 0, 0), new Vector3(100, 0, 0))
  assert.equal(told(one, ['stone'], words => drawing.addModel(words)).bridges.lookOf(one), 0)
})

// The landmark bridge of two missions shows the broken form of such a bridge as a thing of its own, by the names of the same pieces.
test('the same file stands for a thing that has these pieces, and its shadow is not seen', () => {
  const thing: Theirs = { scale: 1, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }], parts: ['BRIDGE_LEFT', 'BRIDGE_SPAN', 'BRIDGE_RIGHT'].map(name => ({ name, bone: 0, isSkin: false, isSeen: true, isSolid: true, size: 4 })) }
  const [corners, triangles, materials, gone, ...rest] = fitOwnModel({ ...own, without: ['solid'] }, thing, [])
  assert.deepEqual([corners, triangles, materials, gone], [12, 4, 2, 0b111])
  assert.deepEqual(rest.slice(4 + 17 + 4, 4 + 17 + 6), [8, 1], 'one triangle that only throws the shadow')
})

// The bank is asphalt on one map and gravel on the next: a straight edge lies on both like a board, so the last units run out on them.
test('the end of a bridge lets the ground through by degrees, and nothing else of it does', () => {
  const { theirs: [them] } = told(bridge(new Vector3(0, 0, 0), new Vector3(100, 0, 0)), ['stone']), earth = { ...own.materials[0]!, name: 'earth', isSoft: true }
  const words = fitOwnModel({ ...own, materials: [own.materials[0]!, earth], meshes: [...own.meshes, { ...piece('bridge_left', -55, -50), material: 1 }] }, them!, [])
  const marks = Array.from({ length: words[2]! }, (_, material) => words.subarray(8 + 17 * material).slice(4, 6))
  assert.deepEqual(marks.map(([mark, triangles]) => [mark! & 16, triangles]), [[0, 3], [16, 1], [0, 1]], 'stone, earth and the shadow')
})

test('a file that lacks a span is an error in words', () => {
  const { theirs: [them] } = told(bridge(new Vector3(0, 0, 0), new Vector3(100, 0, 0)), ['stone'])
  assert.throws(() => fitOwnModel({ ...own, meshes: own.meshes.filter(({ name }) => name !== 'bridge_span') }, them!, []), /bridge_span/)
})

test('the game\'s bridge is left out where ours is drawn, and nowhere else', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {}), ours = new Set<number>()
  player.crate = { shows: (model: number) => ours.has(model) } as unknown as CrateHere
  const recorder = new Recorder(), draw = (): void => recorder.w.set([4, 0, 3, 0, 1], recorder.op(OP.DRAWINDEXED, 6))
  recorder.w.set([100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8], recorder.op(OP.RESET, 6))
  for (const model of [0, 1, null]) {
    recorder.instead(model)
    draw()
  }
  player.take(recorder.take({ frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  const count = (): number => {
    let draws = 0
    const device = (player as unknown as { device: { DrawIndexedPrimitive(): void } }).device
    device.DrawIndexedPrimitive = () => void draws++
    player.draw(1)
    return draws
  }
  assert.equal(count(), 3)
  ours.add(1)
  assert.equal(count(), 2)
})
