// The movements of our own men (docs/men.md): one .glb with the skeleton that they all have, and each movement as an animation. Read here, and given to the crate that draws as rust/draw/src/enhance_men.rs takes it.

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
const WIDE = [4, 3, 1]
/** What the drawing bears */
const MOST = { bones: 64, movements: 1000, seconds: 30 }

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
  const movements = (json.animations ?? []).flatMap(({ name = '', channels, samplers, ...more }): Movement[] => {
    // `also`: what two ways to carry something have in common stands there once.
    const extras = ((more as { extras?: unknown }).extras ?? {}) as { seconds?: number; round?: boolean; way?: number; also?: string[] }
    const tracks = channels.map(({ sampler, target: { node, path } }): Track => {
      const from = samplers[sampler], bone = numberOf.get(node ?? -1), what = ['rotation', 'translation', 'scale'].indexOf(path)
      if (!from || bone === undefined || what < 0) throw new Error(`The movement ${name} moves something that is no bone.`)
      const times = Float32Array.from(glb.numbers(from.input, 'SCALAR').values), { values } = glb.numbers(from.output, what === TURN ? 'VEC4' : 'VEC3'), given = what === TURN ? 4 : 3
      if (times.length === 0 || values.length !== given * times.length || times.some((time, i) => i > 0 && time < times[i - 1]!)) throw new Error(`The times of the movement ${name} do not fit together.`)
      const own = new Float32Array(WIDE[what]! * times.length)
      for (let i = 0; i < times.length; i++) {
        const [x, y, z] = [values[given * i]!, values[given * i + 1]!, values[given * i + 2]!]
        if (what === TURN) own.set([...turnedUp(x, y, z), values[4 * i + 3]!], 4 * i)
        else if (what === PLACE) own.set(turnedUp(x, y, z), 3 * i)
        else own[i] = x
      }
      return { bone, what, times, values: own }
    })
    const seconds = extras.seconds ?? Math.max(0, ...tracks.map(({ times }) => times.at(-1)!))
    if (!(seconds > 0 && seconds <= MOST.seconds)) throw new Error(`The movement ${name} lasts ${seconds} seconds.`)
    return [name, ...(extras.also ?? [])].map(each => ({ name: each.toLowerCase(), seconds, isRound: extras.round === true, way: extras.way ?? 0, tracks }))
  })
  if (movements.length === 0 || movements.length > MOST.movements) throw new Error(`There are ${movements.length} movements in it.`)
  return { bones, movements }
}

/** `Men::read` of rust/draw/src/enhance_men.rs */
export function wordsOfMen({ bones, movements }: Men): Uint32Array {
  const words: number[] = [], bits = new Float32Array(1), word = new Uint32Array(bits.buffer)
  const float = (...values: number[]): void => {
    for (const value of values) {
      bits[0] = value
      words.push(word[0]!)
    }
  }
  // What hangs on `other` is seen only in movements that name it.
  words.push(bones.length, movements.length, bones.findIndex(({ name }) => name === 'other') >>> 0)
  for (const { parent, turn, place } of bones) {
    words.push(parent < 0 ? 0xffffffff : parent)
    float(...turn, ...place, 1)
  }
  for (const { name, seconds, isRound, way, tracks } of movements) {
    const letters = new TextEncoder().encode(name), padded = new Uint8Array((letters.length + 3) & ~3)
    padded.set(letters)
    words.push(letters.length, ...new Uint32Array(padded.buffer))
    float(seconds)
    words.push(isRound ? 1 : 0)
    float(way)
    words.push(tracks.length)
    for (const { bone, what, times, values } of tracks) {
      words.push(bone, what, times.length)
      float(...times, ...values)
    }
  }
  return Uint32Array.from(words)
}
