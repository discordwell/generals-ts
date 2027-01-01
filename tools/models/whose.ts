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
function signOfFile(content: Uint8Array, type: PictureSize['type']): Float32Array | null {
  const { status, stdout, stderr } = spawnSync('convert', [`${type.slice(6)}:-`, '-alpha', 'off', '-scale', `${SIDE}x${SIDE}!`, '-colorspace', 'Gray', '-depth', '8', 'gray:-'], { input: content })
  if (status !== 0 || stdout.length !== SIDE * SIDE) throw new Error(`ImageMagick does not read it: ${String(stderr).trim().split('\n')[0]}`)
  return signOf(stdout)
}

/** Of all pictures of both games, one behind the other. startGame has to have been there. */
interface Signs { names: string[]; signs: Float32Array }
let theirs: Signs | null = null
function gameSigns(): Signs {
  const signs: Float32Array[] = [], names = new Set<string>()
  for (const directory of ['Art\\Textures\\', 'Art\\Terrain\\', 'Data\\English\\Art\\Textures\\']) for (const mask of ['*.dds', '*.tga']) {
    const found: string[] = []
    Engine.G.TheFileSystem!.getFileListInDirectory(directory, mask, found, false)
    for (const path of found) {
      const name = `${path.split(/[\\/]/).at(-1)!.toLowerCase().slice(0, -4)}.tga`, picture = names.has(name) ? null : pictureOf(name), sign = picture && signOf(shrink(picture))
      if (sign) names.add(name) && signs.push(sign)
    }
  }
  const all = new Float32Array(signs.length * SIDE * SIDE)
  signs.forEach((sign, i) => all.set(sign, i * SIDE * SIDE))
  return { names: [...names], signs: all }
}
/** To look at all 6,000 takes a minute. So that is done once on a machine: what comes of it is made from the game's files and stays there, below build/. */
function keptSigns(): Signs {
  const [names, signs] = ['json', 'bin'].map(end => join(KEPT, `pictures.${end}`)) as [string, string]
  if (existsSync(signs) && existsSync(names)) return { names: JSON.parse(readFileSync(names, 'utf8')) as string[], signs: new Float32Array(new Uint8Array(readFileSync(signs)).buffer) }
  const made = gameSigns()
  mkdirSync(KEPT, { recursive: true })
  writeFileSync(signs, new Uint8Array(made.signs.buffer))
  writeFileSync(names, JSON.stringify(made.names))
  return made
}
/** The one of the game's that it is, or null. */
export function whoseIs(content: Uint8Array, type: PictureSize['type']): string | null {
  const own = signOfFile(content, type)
  if (!own) return null
  const { names, signs } = (theirs ??= keptSigns())
  return names.find((_, i) => {
    let alike = 0
    for (let k = 0, at = i * own.length; k < own.length; k++) alike += own[k]! * signs[at + k]!
    return alike > SAME
  }) ?? null
}
