// Makes the set of enlarged pictures as players get it (src/browser/artform.ts) from the pictures as they were made.
//
//   node tools/art/pack.ts MASTERS LIST OUT [--quality 50] [--half-quality 60] [--speed 4] [--pieces FOLDER]
//                                              with --pressed only what is pressed already
//   node tools/art/pack.ts MASTERS LIST [...]   without OUT: only what takes long, so that several machines can share it, with --part 2/5 each a fifth
//
// MASTERS has a picture without loss for each file of the game, SUM.png by its checksum. LIST is that of `artset list`, with a line for each. Pictures of the same sides go into the same packs. OUT becomes the folder that is handed out: index and packs. What was packed there before and has not changed stays as it is, and nothing is packed twice:
// build/art/pieces keeps each picture in the form of the line, by what was in the master. Pictures are packed by ImageMagick (`convert`, with AVIF).
//
// Neither the pictures nor the list belong into this repository. docs/better-graphics.md

import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { type ArtPicture, INDEX, type IndexEntry, nameOf, type PackEntry, pathOf, type Sum, writeIndex, writePack } from '../../src/browser/artform.ts'
import { checksum } from '../../src/browser/checksum.ts'

/**
 * A pack is full with so many bytes. What is larger has one of its own. Of two battles that were counted, a player with these gets a third more than the pictures that he needs, in two thirds of the questions that single pictures would
 * take; with packs of 400 KB it was four times as much.
 */
const PACK = 64_000
/** So many times as large as the player's own is a picture of the half set. */
const HALF = 2

const run = promisify(execFile)
type Piece = ArtPicture & { sum: Sum; belongs: string }

/** Its file is null where only its pieces came here from the machine that made it. */
export interface Master { sum: string; file: string | null; width: number; height: number; belongs: string }
/** One of the set as it was made: a PNG says how large it is in its head. */
const sizeOf = (png: Uint8Array): { width: number; height: number } => {
  const view = new DataView(png.buffer, png.byteOffset)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}
/** What lies beside a pressed picture: whether it has a cover, and how large its master was. */
interface Pressed { hasCover: boolean; width: number; height: number }
let pressed: { pieces: string; of: Map<string, string> } | null = null
/** Of which making the pieces of each picture are. Who brings new ones takes the old ones away. */
function pressedOf(pieces: string): Map<string, string> {
  if (pressed?.pieces !== pieces) pressed = { pieces, of: new Map((existsSync(pieces) ? readdirSync(pieces) : []).filter(name => name.endsWith('.json')).map(name => name.split('-') as [string, string])) }
  return pressed.of
}
/** One picture in the form of the line, `part` as large as its master. */
async function press({ sum, file, belongs }: Master, part: 1 | 0.5, quality: number, speed: number | null, pieces: string): Promise<Piece | null> {
  const png = file && readFileSync(file), made = png ? createHash('sha1').update(png).digest('hex').slice(0, 8) : pressedOf(pieces).get(sum)
  const base = join(pieces, `${sum}-${made}-${part}-${quality}`), done = `${base}.json`
  if (!existsSync(done) && (speed === null || !file)) return null
  if (!existsSync(done) && file) {
    const small = part === 1 ? [] : ['-filter', 'Box', '-resize', '50%'], form = ['-depth', '8', '-define', `heic:speed=${speed}`, '-quality', String(quality)]
    const { stdout } = await run('convert', [file, '-format', '%[opaque]', 'info:']), hasCover = !/true/i.test(stdout)
    await run('convert', [file, '-alpha', 'off', ...small, ...form, '-define', 'heic:chroma=444', `avif:${base}.colour`])
    if (hasCover) await run('convert', [file, '-alpha', 'extract', ...small, ...form, `avif:${base}.cover`])
    writeFileSync(done, JSON.stringify({ hasCover, ...sizeOf(png as Uint8Array) }))
  }
  const said = JSON.parse(readFileSync(done, 'utf8')) as Pressed, { hasCover } = said, { width, height } = png ? sizeOf(png) : said
  return {
    sum: [parseInt(sum.slice(8), 16), parseInt(sum.slice(0, 8), 16)], belongs, width: Math.max(1, width * part), height: Math.max(1, height * part),
    colour: new Uint8Array(readFileSync(`${base}.colour`)), cover: hasCover ? new Uint8Array(readFileSync(`${base}.cover`)) : null,
  }
}

async function each<T, U>(list: readonly T[], act: (one: T) => Promise<U>): Promise<U[]> {
  const done: U[] = []
  let next = 0
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    while (next < list.length) {
      const at = next++
      done[at] = await act(list[at]!)
    }
  }))
  return done
}

/** What belongs together, in packs that are not too large. */
export function group(pieces: readonly Piece[]): Piece[][] {
  const groups: Piece[][] = []
  let size = 0
  for (const piece of [...pieces].sort((a, b) => (a.belongs < b.belongs ? -1 : a.belongs > b.belongs ? 1 : 0))) {
    const bytes = piece.colour.length + (piece.cover?.length ?? 0), last = groups.at(-1)
    if (last && size + bytes <= PACK && last[0]!.belongs.split('\t')[0] === piece.belongs.split('\t')[0]) {
      last.push(piece)
      size += bytes
    } else {
      groups.push([piece])
      size = bytes
    }
  }
  return groups
}

/** How near each comes, up to 100, and how quickly it is packed, up to 9: at 8 in a fifth of the time and a little larger than at 4. */
export interface Qualities { full: number; half: number; /** Null: what is not packed yet is left out. */ speed: number | null }
/** All in the form of the line. A picture that is at most twice as large is the same one in both sets. */
async function pressAll(masters: readonly Master[], pieces: string, quality: Qualities): Promise<{ full: Piece[]; half: Piece[]; both: Piece[] }> {
  mkdirSync(pieces, { recursive: true })
  const widthOf = ({ sum, file }: Master): number => {
    if (file) return sizeOf(readFileSync(file)).width
    const name = [`1-${quality.full}`, `1-${quality.half}`].map(end => join(pieces, `${sum}-${pressedOf(pieces).get(sum)}-${end}.json`)).find(existsSync)
    return name ? (JSON.parse(readFileSync(name, 'utf8')) as Pressed).width : 0
  }
  const isLarge = (master: Master): boolean => widthOf(master) > HALF * master.width
  const large = masters.filter(isLarge), small = masters.filter(master => !isLarge(master))
  const all = async (masters: readonly Master[], part: 1 | 0.5, near: number): Promise<Piece[]> => (await each(masters, one => press(one, part, near, quality.speed, pieces))).filter(piece => piece !== null)
  return { full: await all(large, 1, quality.full), half: await all(large, 0.5, quality.half), both: await all(small, 1, quality.half) }
}

export async function packSet(masters: readonly Master[], out: string, pieces: string, quality: Qualities): Promise<{ pictures: number; packs: number; full: number; half: number }> {
  const { full, half, both } = await pressAll(masters, pieces, quality)
  const packs: PackEntry[] = [], found = new Map<string, { sum: Sum; packs: [number | null, number | null] }>(), names = new Set<string>()
  const bytes = { full: 0, half: 0 }
  for (const [pieces, isFull, isHalf] of [[full, true, false], [half, false, true], [both, true, true]] as const) for (const pack of group(pieces)) {
    const content = writePack(pack), sum = checksum(content), path = pathOf(nameOf(sum)), number = packs.push({ sum, bytes: content.length }) - 1
    if (isFull) bytes.full += content.length
    if (isHalf) bytes.half += content.length
    names.add(path)
    if (!existsSync(join(out, path))) {
      mkdirSync(join(out, path.slice(0, 2)), { recursive: true })
      writeFileSync(join(out, `${path}.new`), content)
      renameSync(join(out, `${path}.new`), join(out, path))
    }
    for (const { sum } of pack) {
      const entry = found.get(nameOf(sum)) ?? { sum, packs: [null, null] }
      if (isFull) entry.packs[0] = number
      if (isHalf) entry.packs[1] = number
      found.set(nameOf(sum), entry)
    }
  }
  writeFileSync(join(out, '.nojekyll'), '') // So GitHub's pages hand the files out as they are.
  writeFileSync(join(out, INDEX), writeIndex(packs, [...found.values()] satisfies IndexEntry[]))
  for (const folder of readdirSync(out)) if (/^[0-9a-f]{2}$/.test(folder)) for (const name of readdirSync(join(out, folder))) if (!names.has(`${folder}/${name}`)) rmSync(join(out, folder, name))
  return { pictures: found.size, packs: packs.length, ...bytes }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals: [folder, list, out] } = parseArgs({
    allowPositionals: true, options: { quality: { type: 'string', default: '50' }, 'half-quality': { type: 'string', default: '60' }, speed: { type: 'string', default: '4' }, pressed: { type: 'boolean', default: false }, pieces: { type: 'string' }, part: { type: 'string', default: '1/1' } },
  })
  if (!folder || !list) throw new Error('usage: node tools/art/pack.ts MASTERS LIST [OUT]')
  const [part, parts] = values.part.split('/').map(Number) as [number, number]
  const pieces = values.pieces ?? join(dirname(fileURLToPath(import.meta.url)), '../../build/art/pieces'), quality = { full: Number(values.quality), half: Number(values['half-quality']), speed: values.pressed ? null : Number(values.speed) }
  const masters = readFileSync(list, 'utf8').split('\n').filter(line => /^[0-9a-f]{16}\t/.test(line)).flatMap((line): Master[] => {
    const [sum, width, height, ...words] = line.split('\t') as [string, string, string, ...string[]], png = join(folder, `${sum}.png`), file = existsSync(png) ? png : null
    // Whose it is, then by name: a building and its ruins are beside each other.
    return file || (out && pressedOf(pieces).has(sum)) ? [{ sum, file, width: Number(width), height: Number(height), belongs: words.slice(5, 7).join('\t') }] : []
  }).filter((_, i) => i % parts === part - 1)
  if (!out) {
    await pressAll(masters, pieces, quality)
    console.log(`${masters.length} pictures`)
  } else {
    mkdirSync(out, { recursive: true })
    const { pictures, packs, full, half } = await packSet(masters, out, pieces, quality)
    console.log(`${pictures} pictures in ${packs} packs: ${(full / 1e6).toFixed(1)} MB for the full set, ${(half / 1e6).toFixed(1)} for the half one`)
  }
}
