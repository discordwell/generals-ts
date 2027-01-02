// Whether a picture of ours is one of the game's, also made larger, smaller or packed another way. It looks at how light and dark lie in the whole of it: what is painted after the game's finds nothing here, and neither does a piece of one.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Engine from '../../src/engine/all.ts'
import type { PictureSize } from '../../src/formats/picturesize.ts'
import { pictureOf } from './game.ts'

const KEPT = fileURLToPath(new URL('../../build/models', import.meta.url))
/** So many fields on a side */
const SIDE = 24
/** As alike as this are two states of one picture and nothing else: 1 is the same. */
const SAME = 0.96
/** Less light and dark than this is an even ground, and all of those are alike. */
const LEAST = 4

/** How light each field is, beside the mean of all, as one arrow of length 1. Null: there is nothing to be seen in it. */
function signOf(light: ArrayLike<number>): Float32Array | null {
  const all = Float32Array.from(light), mean = all.reduce((sum, value) => sum + value, 0) / all.length
  const long = Math.hypot(...all.map(value => value - mean))
  return long / SIDE < LEAST ? null : all.map(value => (value - mean) / long)
}
/** Means over the fields */
function shrink({ width, height, points }: { width: number; height: number; points: Uint8Array }): Float32Array {
  const sums = new Float32Array(SIDE * SIDE), counts = new Uint32Array(SIDE * SIDE)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const field = Math.floor((y * SIDE) / height) * SIDE + Math.floor((x * SIDE) / width), at = 4 * (y * width + x)
    sums[field]! += 0.299 * points[at]! + 0.587 * points[at + 1]! + 0.114 * points[at + 2]!
    counts[field]!++
  }
  return sums.map((sum, i) => sum / Math.max(1, counts[i]!))
}
function lightOfFile(content: Uint8Array, type: PictureSize['type'], alpha: readonly string[]): Uint8Array {
  const { status, stdout, stderr } = spawnSync('convert', [`${type.slice(6)}:-`, ...alpha, '-scale', `${SIDE}x${SIDE}!`, '-colorspace', 'Gray', '-depth', '8', 'gray:-'], { input: content })
  if (status !== 0 || stdout.length !== SIDE * SIDE) throw new Error(`ImageMagick does not read it: ${String(stderr).trim().split('\n')[0]}`)
  return stdout
}
const GREY = 128
/** As one sees it: laid on grey, so that what lies behind its holes says nothing. */
export const onGrey = (points: ArrayLike<number>): Uint8Array => Uint8Array.from(points, (value, i) => (i % 4 === 3 ? 255 : GREY + ((value - GREY) * points[i - (i % 4) + 3]!) / 255))
const isMostlyHoles = (points: ArrayLike<number>): boolean => { let sum = 0; for (let i = 3; i < points.length; i += 4) sum += points[i]!; return sum < (255 * points.length) / 8 }
/** How alike two are, 1: the same. An even one is like none. */
export function alike(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const [one, other] = [signOf(a), signOf(b)]
  return one && other ? one.reduce((sum, value, i) => sum + value * other[i]!, 0) : 0
}

/** Of pictures of both games, one behind the other */
interface Signs { names: string[]; signs: Float32Array }
/** `plain`: of all, by their colour alone. `seen`: of those with more holes than substance, as one sees them: what lies behind the holes is anything, and WebP does not keep it. */
interface Theirs { plain: Signs; seen: Signs }
let theirs: Theirs | null = null
/** startGame has to have been there. */
function gameSigns(): Theirs {
  const plain = new Map<string, Float32Array>(), seen = new Map<string, Float32Array>(), looked = new Set<string>()
  for (const directory of ['Art\\Textures\\', 'Art\\Terrain\\', 'Data\\English\\Art\\Textures\\']) for (const mask of ['*.dds', '*.tga']) {
    const found: string[] = []
    Engine.G.TheFileSystem!.getFileListInDirectory(directory, mask, found, false)
    for (const path of found) {
      const name = `${path.split(/[\\/]/).at(-1)!.toLowerCase().slice(0, -4)}.tga`, picture = looked.has(name) ? null : pictureOf(name)
      if (!picture) continue
      looked.add(name)
      const sign = signOf(shrink(picture)), holes = isMostlyHoles(picture.points) ? signOf(shrink({ ...picture, points: onGrey(picture.points) })) : null
      if (sign) plain.set(name, sign)
      if (holes) seen.set(name, holes)
    }
  }
  const inARow = (all: Map<string, Float32Array>): Signs => {
    const signs = new Float32Array(all.size * SIDE * SIDE)
    ;[...all.values()].forEach((sign, i) => signs.set(sign, i * SIDE * SIDE))
    return { names: [...all.keys()], signs }
  }
  return { plain: inARow(plain), seen: inARow(seen) }
}
/** To look at all 6,000 takes a minute. So that is done once on a machine: what comes of it is made from the game's files and stays there, below build/. */
function keptSigns(): Theirs {
  const fileOf = (kind: string, end: string): string => join(KEPT, `${kind}.${end}`), kinds = [['plain', 'pictures'], ['seen', 'pictures-seen']] as const
  if (kinds.every(([, name]) => existsSync(fileOf(name, 'json')) && existsSync(fileOf(name, 'bin')))) {
    const [plain, seen] = kinds.map(([, name]) => ({ names: JSON.parse(readFileSync(fileOf(name, 'json'), 'utf8')) as string[], signs: new Float32Array(new Uint8Array(readFileSync(fileOf(name, 'bin'))).buffer) })) as [Signs, Signs]
    return { plain, seen }
  }
  const made = gameSigns()
  mkdirSync(KEPT, { recursive: true })
  for (const [kind, name] of kinds) {
    writeFileSync(fileOf(name, 'bin'), new Uint8Array(made[kind].signs.buffer))
    writeFileSync(fileOf(name, 'json'), JSON.stringify(made[kind].names))
  }
  return made
}
/** The one of the game's that it is, or null. */
export function whoseIs(content: Uint8Array, type: PictureSize['type']): string | null {
  // A coil of barbed wire over a ramp from light to dark was a wall of the game's, for the ramp behind its holes.
  const hasHoles = lightOfFile(content, type, ['-alpha', 'extract']).reduce((sum, value) => sum + value, 0) < (255 * SIDE * SIDE) / 2
  const own = signOf(lightOfFile(content, type, hasHoles ? ['-background', `gray(${GREY})`, '-alpha', 'remove'] : ['-alpha', 'off']))
  if (!own) return null
  const { names, signs } = (theirs ??= keptSigns())[hasHoles ? 'seen' : 'plain']
  return names.find((_, i) => {
    let alike = 0
    for (let k = 0, at = i * own.length; k < own.length; k++) alike += own[k]! * signs[at + k]!
    return alike > SAME
  }) ?? null
}
