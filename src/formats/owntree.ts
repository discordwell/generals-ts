// A tree of our own in the place of one of the game's (docs/own-models.md, "Trees"), in the words that `Trees::take_own` of rust/draw/src/trees.rs takes.

import type { OwnMesh, OwnModel, Theirs } from './ownmodel.ts'
import { traitOf, traitsIn } from './traits.ts'

/** What the file says beside `replaces`, as `tree` */
export interface TreeFacts {
  /** Below so much alpha is a hole: in the picture, in its form of half the size, and so on. Each leaves as large a share of leaves. */
  cuts: number[]
  /** How far the colour of one may be from that of the next: red, green and blue, as parts of it */
  hue: [number, number, number]
  /** How much its boughs sway by themselves, from 0 to 1 */
  loose: number
  /** So many points of its picture lie along a unit of length. */
  fine: number
  /** Below so many points of the screen for a unit of length it has its simpler form. */
  afar: number
}
/** `OwnHead` in trees.rs */
const CUTS = 12, HEAD = 1 + 4 + 3 + 1 + 1 + 1 + CUTS, CORNER = 9
/** A wood of these is drawn in one call, and has to be light: about 120 triangles near by, 40 for afar. */
export const MOST_OF_TREE = { near: 400, far: 120 }

const within = (value: unknown, low: number, high: number, usual: number): number => (typeof value === 'number' && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : usual)
/** Null: the file is none of a tree. */
export function treeIn(said: readonly { tree?: unknown }[]): TreeFacts | null {
  const tree = said.map(({ tree }) => tree).find(tree => typeof tree === 'object' && tree !== null) as { cuts?: unknown; hue?: unknown; loose?: unknown; fine?: unknown; afar?: unknown } | undefined
  if (!tree) return null
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []), cuts = list(tree.cuts).slice(0, CUTS).map(cut => within(cut, 0.02, 0.98, 0.4)), hue = list(tree.hue)
  return { cuts: cuts.length ? cuts : [0.4], hue: [0, 1, 2].map(i => within(hue[i], 0, 0.5, 0)) as [number, number, number], loose: within(tree.loose, 0, 1, 0), fine: within(tree.fine, 1, 1000, 20), afar: within(tree.afar, 0.1, 20, 2) }
}

const isFar = ({ name }: OwnMesh): boolean => name.toLowerCase() === 'far'
/** `skin`: the number of its picture in the crate. `offset`: so far the game moves its own tree, whose corners are counted from its bone; ours are counted from where the tree stands. */
export function wordsOfTree(model: OwnModel, skin: number, [x, y, z]: readonly [number, number, number]): Uint32Array {
  const { tree, meshes } = model, near = meshes.filter(mesh => !isFar(mesh)), far = meshes.filter(isFar), forms = [near, far.length ? far : near]
  if (!tree) throw new Error('The file does not say that it is a tree.')
  if (new Set(meshes.map(({ material }) => model.materials[material]!.pictures[0])).size !== 1 || model.materials[meshes[0]!.material]!.pictures[0] < 0) throw new Error('A tree has one picture.')
  const counts = forms.map(form => [form.reduce((sum, { places }) => sum + places.length / 3, 0), form.reduce((sum, { corners }) => sum + corners.length / 3, 0)] as const)
  if (counts[0]![1] > MOST_OF_TREE.near || (far.length > 0 && counts[1]![1] > MOST_OF_TREE.far)) throw new Error(`It has ${counts[0]![1]} triangles and ${counts[1]![1]} for afar. ${MOST_OF_TREE.near} and ${MOST_OF_TREE.far} are the most of a tree.`)
  const words = new Uint32Array(HEAD + counts.reduce((sum, [corners, triangles]) => sum + CORNER * corners + 3 * triangles, 0)), numbers = new Float32Array(words.buffer)
  words.set([skin, ...counts.flat()])
  numbers.set([...tree.hue, tree.loose, tree.fine, tree.afar, ...Array.from({ length: CUTS }, (_, i) => tree.cuts[Math.min(i, tree.cuts.length - 1)]!)], 5)
  let at = HEAD
  for (const form of forms) {
    for (const { places, normals, coordinates, colours } of form) {
      for (let i = 0; i < places.length / 3; i++, at += CORNER) {
        numbers.set([places[3 * i]! - x, places[3 * i + 1]! - y, places[3 * i + 2]! - z, normals[3 * i]!, normals[3 * i + 1]!, normals[3 * i + 2]!, coordinates[2 * i]!, coordinates[2 * i + 1]!], at)
        words[at + 8] = colours ? (colours[4 * i]! | (colours[4 * i + 1]! << 8) | (colours[4 * i + 2]! << 16) | (colours[4 * i + 3]! << 24)) >>> 0 : 0xffffffff
      }
    }
    let first = 0
    for (const { places, corners } of form) {
      for (const corner of corners) words[at++] = first + corner
      first += places.length / 3
    }
  }
  return words
}

/** So many ways such a tree stands, turned a little further each. Each of them has one by chance, and keeps it. */
const WAYS = 5
const turned = (list: Float32Array, angle: number): Float32Array<ArrayBuffer> => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return Float32Array.from(list, (value, i) => (i % 3 === 0 ? value * cos - list[i + 1]! * sin : i % 3 === 1 ? list[i - 1]! * sin + value * cos : value))
}
/** In the first game, and here and there in Zero Hour, a tree is a thing like all others: it stands in the way, burns, and sways as a whole. So its form for near by takes the place of the game's largest part, and what else the game's has goes. */
export function asThing(model: OwnModel, theirs: Theirs): OwnModel {
  const parts = theirs.parts.filter(({ isSeen }) => isSeen), crown = parts.toSorted((a, b) => b.size - a.size)[0]
  if (!crown) throw new Error("The game's own tree has no part that one sees.")
  const meshes = Array.from({ length: WAYS }, (_, way) => model.meshes.filter(mesh => !isFar(mesh)).map(mesh => {
    const name = `w:${way + 1} ${crown.name}`, angle = (2 * Math.PI * way) / WAYS
    return { ...mesh, name, trait: traitOf(name), places: turned(mesh.places, angle), normals: turned(mesh.normals, angle) }
  })).flat()
  return { ...model, without: parts.map(({ name }) => name.trim().toLowerCase()), meshes, traits: traitsIn(meshes.map(({ name }) => name)) }
}
