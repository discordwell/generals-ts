// How much of the surface of our own models has the light of another direction than it looks, in all faces of the file and in the three simpler forms that the crate makes of them (rust/draw/src/enhance_fewer.rs).
// Light falls on a face by the normals of its corners. Where a simpler form has those of another face, a wall is as bright as a roof.
//
//   node tools/models/facing.ts [NAME,NAME ...] [--crate FILE.wasm] [--folder models/towns] [--each]
//
// Without names all of them. --crate: another build of drawpage than the one that belongs to the source here, to hold both against each other. --each: a line for each model and not only for each kind.
// `other`: percent of the surface whose normal is more than 20 degrees beside that of the full form at the nearest place that looks the same way. This is what one sees when a unit changes its form.
// `beside`: more than 20 degrees beside that of its own face. Round things and what their makers want so have some of it in the full form already, and a round post with four faces has to.
// `seen`: that of the form that a unit has where a step of the world is three points of the picture, and how many triangles that has. `corners`: of the file, and how many more the simpler forms have.

import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fitOwnModel, readOwnModel } from '../../src/formats/ownmodel.ts'
import { type Men, readMen } from '../../src/formats/movements.ts'
import { built } from '../rust/built.ts'
import { alone } from './alone.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { crate: { type: 'string' }, folder: { type: 'string' }, each: { type: 'boolean', default: false } } })
const root = resolve(import.meta.dirname, '../..'), folder = values.folder ? resolve(values.folder) : join(root, 'models'), wanted = positionals.flatMap(names => names.split(','))

const FAR = Math.cos((20 * Math.PI) / 180)
/** Points of the picture for a step of the world, and how many of them a form may be off: `OFF` of rust/draw/src/enhance_shapes.rs */
const POINTS = 3, OFF = 0.5
/** The full one and the simpler ones: `FEWER` of rust/draw/src/enhance_own.rs. Behind them come those that throw the shadow. */
const FORMS = 4
/** So many places are looked at on a form, for `other`. */
const PLACES = 4000
/** Six places of a triangle with the same share of it */
const INSIDE = [[0.66, 0.17, 0.17], [0.17, 0.66, 0.17], [0.17, 0.17, 0.66], [0.43, 0.43, 0.14], [0.43, 0.14, 0.43], [0.14, 0.43, 0.43]] as const

const wasm = values.crate ? readFileSync(values.crate) : built('drawpage')?.[0]
if (!wasm) throw new Error('the crate that draws is not built: rust/x wasm drawpage')
// It draws nothing here, and asks for nothing of the system, as in src/browser/page/larger.ts.
const module = await WebAssembly.compile(wasm), imports: Record<string, Record<string, () => number>> = {}
for (const { module: from, name } of WebAssembly.Module.imports(module)) (imports[from] ??= {})[name] = () => 0
const crate = (await WebAssembly.instantiate(module, imports)).exports as unknown as { memory: WebAssembly.Memory; _initialize(): void; room(words: number): number; simplify_own(): number }
crate._initialize()
function simplerOf(words: Uint32Array): Uint32Array {
  // The memory is another one when it has grown.
  const roomFor = (count: number): Uint32Array => { const at = crate.room(count); return new Uint32Array(crate.memory.buffer, at, count) }
  roomFor(words.length).set(words)
  return roomFor(crate.simplify_own()).slice()
}

type Vector = readonly [number, number, number]
const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const even = (a: Vector): Vector => { const size = Math.hypot(...a) || 1; return [a[0] / size, a[1] / size, a[2] / size] }
const mixed = (of: readonly Vector[], by: readonly number[]): Vector => [0, 1, 2].map(k => of[0]![k]! * by[0]! + of[1]![k]! * by[1]! + of[2]![k]! * by[2]!) as unknown as Vector

/** A form: where its corners lie, how the light takes them, and its triangles */
interface Form { place(corner: number): Vector; normal(corner: number): Vector; triangles: Uint32Array; error: number }
interface Place { at: Vector; face: Vector; light: Vector; size: number }
function placesOf({ place, normal, triangles }: Form): Place[] {
  const all: Place[] = []
  for (let i = 0; i < triangles.length; i += 3) {
    const corners = [0, 1, 2].map(k => triangles[i + k]!), at = corners.map(place), lights = corners.map(normal), across = cross(minus(at[1]!, at[0]!), minus(at[2]!, at[0]!)), size = Math.hypot(...across) / 2
    if (size > 0) for (const by of INSIDE) all.push({ at: mixed(at, by), face: even(across), light: even(mixed(lights, by)), size: size / INSIDE.length })
  }
  return all
}
const share = (places: readonly Place[], isOff: (place: Place) => boolean): number => 100 * places.reduce((sum, place) => sum + (isOff(place) ? place.size : 0), 0) / (places.reduce((sum, { size }) => sum + size, 0) || 1)
const isBeside = ({ face, light }: Place): boolean => dot(face, light) < FAR

/** A few of them, each for the same share of the surface. Turns go by the golden number, so they are the same ones each time. */
function some(places: readonly Place[], count: number): Place[] {
  const all = places.reduce((sum, { size }) => sum + size, 0), step = all / count, few: Place[] = []
  let passed = 0
  for (const place of places) {
    passed += place.size
    while (few.length < count && passed > (few.length + 0.5) * step) few.push({ ...place, size: step })
  }
  return few
}
/** Who lies nearest to a place among those that look the same way */
function nearestOf(places: readonly Place[]): (to: Place) => Place | null {
  const ends = [0, 1, 2].map(k => [Math.min(...places.map(({ at }) => at[k]!)), Math.max(...places.map(({ at }) => at[k]!))] as const), wide = Math.max(...ends.map(([least, most]) => most - least)) / 24 || 1
  const cells = new Map<number, Place[]>(), cellOf = (at: Vector): number[] => at.map((value, k) => Math.floor((value - ends[k]![0]) / wide)), key = (x: number, y: number, z: number): number => ((x + 50) * 200 + y + 50) * 200 + z + 50
  for (const place of places) {
    const at = key(...(cellOf(place.at) as [number, number, number])), cell = cells.get(at)
    if (cell) cell.push(place)
    else cells.set(at, [place])
  }
  return to => {
    const [x, y, z] = cellOf(to.at) as [number, number, number]
    let best: Place | null = null, far = Infinity
    for (let out = 1; out <= 4 && !best; out += 1) for (let a = -out; a <= out; a++) for (let b = -out; b <= out; b++) for (let c = -out; c <= out; c++) for (const place of cells.get(key(x + a, y + b, z + c)) ?? []) {
      if (dot(place.face, to.face) < 0.5) continue
      const away = minus(place.at, to.at), square = dot(away, away)
      if (square < far) [best, far] = [place, square]
    }
    return best
  }
}

function formsOf(words: Uint32Array): { forms: Form[]; corners: number[] } {
  const floats = new Float32Array(words.buffer), [count, triangles, materials, , , , , traits] = words as unknown as [number, number, number, number, number, number, number, number]
  const MATERIAL = 17, places = 8 + traits + MATERIAL * materials, normals = places + 3 * count, corners = normals + 3 * count + 2 * count + 4 * count
  let seen = 0
  for (let i = 0; i < materials; i++) if (!(words[8 + traits + MATERIAL * i + 4]! & 8)) seen += words[8 + traits + MATERIAL * i + 5]!
  const three = (from: number) => (corner: number): Vector => [floats[from + 3 * corner]!, floats[from + 3 * corner + 1]!, floats[from + 3 * corner + 2]!]
  const place = three(places), normal = three(normals)
  const forms: Form[] = [{ place, normal, triangles: words.slice(corners, corners + 3 * Math.min(seen, triangles)), error: 0 }]
  // Behind the corners of the file those that only the simpler forms have: `Turned` of rust/draw/src/enhance_fewer.rs
  const less = simplerOf(words), errors = new Float32Array(less.buffer), turned = less[0]!, as = (corner: number, which: 0 | 1): number => (corner < count ? corner : less[1 + 2 * (corner - count) + which]!)
  for (let at = 1 + 2 * turned; forms.length < FORMS;) {
    const [error, size] = [errors[at]!, less[at + 1]!], own = new Uint32Array(3 * size)
    for (let i = 0; i < size; i++) own.set(less.subarray(at + 3 + 4 * i, at + 6 + 4 * i), 3 * i)
    forms.push({ place: corner => place(as(corner, 0)), normal: corner => normal(as(corner, 1)), triangles: own, error })
    at += 2 + 4 * size
  }
  return { forms, corners: [count, turned] }
}

interface Line { name: string; kind: string; beside: number[]; other: number[]; triangles: number[]; corners: number[]; errors: number[]; seen: number }
const kindOf = (name: string, isMan: boolean): string => (isMan ? 'men' : { v: 'vehicles', b: 'houses', i: 'men' }[name[1]!] ?? 'others')
let men: Men | null = null
const lines: Line[] = [], begun = performance.now()
let working = 0
for (const file of readdirSync(folder).filter(file => file.endsWith('.glb') && (wanted.length === 0 || wanted.some(name => file.includes(name)))).sort()) {
  const own = readOwnModel(readFileSync(join(folder, file)), file), { isMan, order } = alone(own, folder, file)
  if (isMan) men ??= readMen(readFileSync(join(root, 'models/men/movements.glb')))
  const words = fitOwnModel(own, order.wish, own.pictures.map((_, i) => i + 1), isMan ? men : null), before = performance.now(), { forms, corners } = formsOf(words)
  working += performance.now() - before
  const all = forms.map(placesOf), nearest = nearestOf(some(all[0]!, 8 * PLACES))
  const other = all.map((places, level) => (level === 0 ? 0 : share(some(places, PLACES), place => { const was = nearest(place); return was !== null && dot(was.light, place.light) < FAR })))
  lines.push({ name: basename(file, '.glb'), kind: kindOf(file, isMan), beside: all.map(places => share(places, isBeside)), other, triangles: forms.map(({ triangles }) => triangles.length / 3), corners, errors: forms.map(({ error }) => error), seen: forms.findLastIndex(({ error }) => error * POINTS <= OFF) })
}

const mean = (all: readonly number[]): number => all.reduce((sum, value) => sum + value, 0) / (all.length || 1), shown = (all: readonly number[], digits = 1): string => all.map(value => value.toFixed(digits).padStart(digits === 0 ? 6 : 5)).join(' ')
const head = `${''.padEnd(20)} ${'beside, full and 3 simpler'.padEnd(28)} ${'other'.padEnd(22)} ${'triangles'.padEnd(30)} seen: beside, other, triangles   corners`
const say = (name: string, all: readonly Line[]): void => {
  const levels = [...all[0]!.triangles.keys()], by = (of: (line: Line) => number): number => mean(all.map(of))
  console.log(`${name.padEnd(20)} ${shown(levels.map(level => by(({ beside }) => beside[level]!))).padEnd(28)} ${shown(levels.slice(1).map(level => by(({ other }) => other[level]!))).padEnd(22)} ${shown(levels.map(level => by(({ triangles }) => triangles[level]!)), 0).padEnd(30)} ${shown([by(({ beside, seen }) => beside[seen]!), by(({ other, seen }) => other[seen]!)])} ${shown([by(({ triangles, seen }) => triangles[seen]!)], 0)}              ${shown([0, 1].map(k => by(({ corners }) => corners[k]!)), 0)}${all.length === 1 ? `   form ${all[0]!.seen}, off ${all[0]!.errors.slice(1).map(error => error.toFixed(3)).join(' ')}` : ''}`)
}
console.log(head)
if (values.each) for (const line of lines) say(line.name, [line])
for (const kind of ['vehicles', 'men', 'houses', 'others']) {
  const all = lines.filter(line => line.kind === kind)
  if (all.length > 0) say(`${kind}, ${all.length}`, all)
}
console.log(`${lines.length} models in ${((performance.now() - begun) / 1000).toFixed(0)} s, ${(working / lines.length).toFixed(1)} ms for the simpler forms of one`)
