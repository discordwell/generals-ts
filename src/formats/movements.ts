// The movements of our own men (docs/men.md): one .glb with the skeleton that they all have, and each movement as an animation. Read here, and given to the crate that draws as rust/draw/src/enhance_men.rs takes it.

import { giveBack } from '../engine/giveback.ts'
import { Glb } from './glb.ts'

type Vector = [number, number, number]
type Turn = [number, number, number, number]

/** What a track says of its bone */
export const TURN = 0, PLACE = 1, SIZE = 2
export interface Track { bone: number; what: number; times: Float32Array; /** Four, three or one for each time */ values: Float32Array }
export interface Movement {
  /** The way to carry something and what he does: tube/run */
  name: string
  seconds: number
  isRound: boolean
  /** How far one round carries him. 0: he stays. */
  way: number
  tracks: Track[]
}
export interface Men {
  /** Each behind the one that it hangs on. Turn and place at rest, on that one. */
  bones: { name: string; parent: number; turn: Turn; place: Vector }[]
  movements: Movement[]
}

/** glTF has Y up and looks along X too. */
const turnedUp = (x: number, y: number, z: number): Vector => [x, -z + 0, y]
const WIDE = [4, 3, 1], PATHS = ['rotation', 'translation', 'scale']
/** What the drawing bears */
const MOST = { bones: 64, movements: 4000, seconds: 30 }

/** What the extras of a movement say. `also`: what two ways to carry something have in common stands there once. */
interface About { name?: string; seconds?: number; round?: boolean; way?: number; also?: string[] }
/** All movements in five rows of numbers, as tools/models/smaller.py lays them: as animations of glTF 24,000 tracks took more room for their description than for what they say. In `rows` a track has three numbers: its bone, `what` and how many
 * points it has, where its `times` begin, and where its `turns` or `places`. `of` has the numbers of the tracks of all movements, one movement after the other, and its `rows` say which of them are its own. */
interface LongRows { rows: number; of: number; times: number; turns: number; places: number; step: number; all: (About & { rows: [first: number, count: number] })[] }
/** Pictures a second */
const RATE = 30

/** `four` of tools/models/smaller.py: of the four numbers of a turn the largest is left out, and the lowest bits say which one that is and whether it is below 0. */
function wholeTurn([a, b, c]: readonly [number, number, number], turn: number[]): void {
  const left = (a & 1) | ((b & 1) << 1), small = [a, b, c].map(part => (part >> 1) / (16383 * Math.SQRT2)), largest = Math.sqrt(Math.max(0, 1 - small.reduce((sum, part) => sum + part * part, 0)))
  for (let k = 0, next = 0; k < 4; k++) turn.push(k === left ? (c & 1 ? -largest : largest) : small[next++]!)
}

function readLong(glb: Glb, { all, step, ...row }: LongRows, trackOf: (name: string, bone: number, what: number, times: Float32Array, values: readonly number[], given: number) => Track, named: (about: About, tracks: Track[]) => Movement[]): Movement[] {
  const read = (number: number, kind: string): Float64Array => glb.numbers(number, kind).values, [rows, of, times, turns, places] = [read(row.rows, 'SCALAR'), read(row.of, 'SCALAR'), read(row.times, 'SCALAR'), read(row.turns, 'VEC3'), read(row.places, 'VEC3')]
  // Each is there once, and all movements that have it share it.
  const tracks = Array.from({ length: Math.floor(rows.length / 3) }, (_, number) => {
    const [head, at, first] = [rows[3 * number]!, rows[3 * number + 1]!, rows[3 * number + 2]!], count = head >>> 16, what = (head >>> 8) & 255, name = `with the track ${number}`, values: number[] = []
    if (what === TURN) for (let i = first; i < first + count && 3 * i < turns.length; i++) wholeTurn([turns[3 * i]!, turns[3 * i + 1]!, turns[3 * i + 2]!], values)
    else for (const value of places.subarray(3 * first, 3 * (first + count))) values.push(value * step)
    return trackOf(name, head & 255, what, Float32Array.from(times.subarray(at, at + count), time => time / RATE), values, what === TURN ? 4 : 3)
  })
  return all.flatMap(({ rows: [first, count], ...about }) => named(about, Array.from(of.subarray(first, first + count), number => {
    if (!tracks[number]) throw new Error(`The movement ${about.name} has a track that is not there.`)
    return tracks[number]
  })))
}

export function readMen(file: Uint8Array): Men {
  const glb = new Glb(file), { json } = glb, nodes = json.nodes ?? [], joints = json.skins?.[0]?.joints ?? []
  const parents = new Map(nodes.flatMap((node, i) => (node.children ?? []).map(child => [child, i] as const)))
  const order = [...joints], numberOf = new Map(order.map((joint, i) => [joint, i]))
  if (order.length === 0 || order.length > MOST.bones) throw new Error(`The skeleton has ${order.length} bones.`)
  const bones = order.map((joint, i) => {
    const node = nodes[joint], parent = numberOf.get(parents.get(joint) ?? -1) ?? -1
    if (!node || parent >= i) throw new Error('A bone of the skeleton does not stand behind the one that it hangs on.')
    const [x, y, z] = node.translation ?? [0, 0, 0], [a, b, c, d] = node.rotation ?? [0, 0, 0, 1]
    return { name: (node.name ?? '').toLowerCase(), parent, turn: [...turnedUp(a!, b!, c!), d!] as Turn, place: turnedUp(x!, y!, z!) }
  })
  const trackOf = (name: string, bone: number | undefined, what: number, times: Float32Array, values: ArrayLike<number>, given: number): Track => {
    if (bone === undefined || !bones[bone] || !WIDE[what]) throw new Error(`The movement ${name} moves something that is no bone.`)
    if (times.length === 0 || values.length !== given * times.length || times.some((time, i) => i > 0 && time < times[i - 1]!)) throw new Error(`The times of the movement ${name} do not fit together.`)
    const own = new Float32Array(WIDE[what] * times.length)
    for (let i = 0; i < times.length; i++) {
      const [x, y, z] = [values[given * i]!, values[given * i + 1]!, values[given * i + 2]!]
      if (what === TURN) own.set([...turnedUp(x, y, z), values[4 * i + 3]!], 4 * i)
      else if (what === PLACE) own.set(turnedUp(x, y, z), 3 * i)
      else own[i] = x
    }
    return { bone, what, times, values: own }
  }
  const named = ({ name = '', seconds, round, way, also = [] }: About, tracks: Track[]): Movement[] => {
    const lasts = seconds ?? Math.max(0, ...tracks.map(({ times }) => times.at(-1)!))
    if (!(lasts > 0 && lasts <= MOST.seconds)) throw new Error(`The movement ${name} lasts ${lasts} seconds.`)
    return [name, ...also].map(each => ({ name: each.toLowerCase(), seconds: lasts, isRound: round === true, way: way ?? 0, tracks }))
  }
  const long = ((json.scenes?.[json.scene ?? 0]?.extras ?? {}) as { movements?: LongRows }).movements
  const movements = long ? readLong(glb, long, trackOf, named) : (json.animations ?? []).flatMap(({ name = '', channels, samplers, ...more }) => named({ ...(more as { extras?: About }).extras, name }, channels.map(({ sampler, target: { node, path } }) => {
    const from = samplers[sampler], what = PATHS.indexOf(path), kind = what === TURN ? 'VEC4' : 'VEC3'
    if (!from || what < 0) throw new Error(`The movement ${name} moves something that is no bone.`)
    return trackOf(name, numberOf.get(node ?? -1), what, Float32Array.from(glb.numbers(from.input, 'SCALAR').values), glb.numbers(from.output, kind).values, what === TURN ? 4 : 3)
  })))
  if (movements.length === 0 || movements.length > MOST.movements) throw new Error(`There are ${movements.length} movements in it.`)
  return { bones, movements }
}

/** `Men::read` of rust/draw/src/enhance_men.rs. A movement that has several names is there once, and so is a track that several movements have. */
export function wordsOfMen({ bones, movements }: Men): Uint32Array {
  // Two million words: as a list of numbers they took 120 MB for a moment.
  let words = new Uint32Array(1 << 18), floats = new Float32Array(words.buffer), count = 0
  const room = (more: number): number => {
    if (count + more > words.length) {
      const larger = new Uint32Array(Math.max(2 * words.length, count + more))
      larger.set(words)
      giveBack(words.buffer)
      words = larger
      floats = new Float32Array(words.buffer)
    }
    return (count += more) - more
  }
  const push = (...values: number[]): void => {
    const at = room(values.length)
    words.set(values, at)
  }
  const float = (values: ArrayLike<number>): void => {
    const at = room(values.length)
    floats.set(values, at)
  }
  // Names that share a movement have the same list of tracks (`also`).
  const known = new Map(movements.map(movement => [movement.tracks, movement])), tracks = new Set([...known.keys()].flat())
  const numberOf = new Map([...known.keys()].map((its, number) => [its, number])), trackNumberOf = new Map([...tracks].map((track, number) => [track, number]))
  // What hangs on `other` is seen only in movements that name it.
  push(bones.length, tracks.size, known.size, movements.length, bones.findIndex(({ name }) => name === 'other') >>> 0)
  for (const { parent, turn, place } of bones) {
    push(parent < 0 ? 0xffffffff : parent)
    float([...turn, ...place, 1])
  }
  for (const { bone, what, times, values } of tracks) {
    push(bone, what, times.length)
    float(times)
    float(values)
  }
  for (const { seconds, isRound, way, tracks } of known.values()) {
    float([seconds])
    push(isRound ? 1 : 0)
    float([way])
    push(tracks.length, ...tracks.map(track => trackNumberOf.get(track)!))
  }
  for (const { name, tracks } of movements) push(...wordsOfText(name), numberOf.get(tracks)!)
  push(...['leg_l', 'shin_l', 'foot_l', 'toes_l', 'leg_r', 'shin_r', 'foot_r', 'toes_r'].map(name => bones.findIndex(bone => bone.name === name) >>> 0))
  return words.subarray(0, count)
}
/** How many letters it has, and these, four in a word: `text` of rust/draw/src/enhance_men.rs */
export function wordsOfText(text: string): number[] {
  const letters = new TextEncoder().encode(text), padded = new Uint8Array((letters.length + 3) & ~3)
  padded.set(letters)
  return [letters.length, ...new Uint32Array(padded.buffer)]
}
