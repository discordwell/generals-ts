// What a model of ours asks of the graphics card, counted without one: a hundred of it stand in one place, each with what he wears, and the crate draws them with a card that does nothing (tools/idlecard.ts).
//
//   node tools/models/faces.ts [NAME,NAME ...] [--folder models] [--points 6] [--all]
//
// Without names all men and vehicles of the folder, those that ask the most first; --all: all that is in it. --points: so many points of the picture is a step of the world. Six are the middle of a screen with 1,080 lines, seen from
// where one plays: there a man is seventy points high. For one of them, in the mean of the hundred:
//   corners    that the card works out for the picture, which is what a model costs, and triangles that it draws with them
//   nobody's   percent of these triangles that he does not wear
//   shadow     corners for the walls of his shadow
//   calls      for all hundred
//   file       triangles in the file, with everything that anybody of his kind may have

import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { outfitOfNumber } from '../../src/engine/outfit.ts'
import { type Men, readMen, wordsOfMen } from '../../src/formats/movements.ts'
import { fitOwnModel, readOwnModel } from '../../src/formats/ownmodel.ts'
import { byTable } from '../../src/formats/traitstable.ts'
import { Drawing } from '../../src/rust/drawing.ts'
import { USUAL } from '../../src/rust/enhance.ts'
import { FrameWriter } from '../draw/intake.ts'
import { IdleCard } from '../idlecard.ts'
import { built } from '../rust/built.ts'
import { alone } from './alone.ts'
import { allBuilt } from './show.ts'
import { tableIn, traitsFor } from './table.ts'
import { viewOf } from './view.ts'

export const FOLDER = fileURLToPath(new URL('../../models', import.meta.url)), MIDDLE = 6, COUNT = 100
const MOVEMENTS = join(FOLDER, 'men/movements.glb')
export type Kind = 'men' | 'vehicles' | 'houses' | 'others'
export interface Asked { name: string; kind: Kind; corners: number; faces: number; nobodys: number; shadow: number; calls: number; file: number }
interface Asks { corners: number; shadow: number }
/** So many corners may one of a kind ask for where a step of the world is MIDDLE points, and its shadow: a little more than the dearest one that there is. */
export const MOST: Record<Kind, Asks> = { men: { corners: 3000, shadow: 3000 }, vehicles: { corners: 11_000, shadow: 13_500 }, houses: { corners: 20_000, shadow: 30_000 }, others: { corners: 11_000, shadow: 13_500 } }
/** And all men and all vehicles in the mean: this is what an army costs. */
export const MEAN: Partial<Record<Kind, Asks>> = { men: { corners: 1750, shadow: 150 }, vehicles: { corners: 4200, shadow: 4000 } }

export const kindOf = (file: string, isMan = false): Kind => (isMan || /_skn\.glb$/.test(file) ? 'men' : ({ v: 'vehicles', b: 'houses' } as const)[file[1]!] ?? 'others')
/** Those that somebody can have: nothing that is shot, falls off or lies about */
export const isUnit = (file: string): boolean => /^(?:[anu]v[a-z]+|[a-z0-9]+_skn)\.glb$/.test(file)

let module: WebAssembly.Module | null = null, last: Drawing | null = null, men: Men | null = null
const gl = new IdleCard(true).gl

export async function askedBy(path: string, points = MIDDLE): Promise<Asked> {
  const program = built('drawpage')
  if (!program) throw new Error('the crate that draws is not built: rust/x wasm drawpage')
  const file = basename(path), folder = join(path, '..'), whole = readOwnModel(readFileSync(path), file), { order, isMan } = alone(whole, folder, file, [], '', MOVEMENTS, true), own = byTable(whole, traitsFor(tableIn(folder).table, file).traits ?? [])
  if (isMan) men ??= readMen(readFileSync(MOVEMENTS))
  const drawing = last = new Drawing(gl, module ??= new WebAssembly.Module(program[0]!), undefined, last)
  drawing.addModel(new Uint32Array(Uint8Array.from(Buffer.from(order.model, 'base64')).buffer))
  if (isMan) drawing.setMen(wordsOfMen(men!))
  const words = fitOwnModel(own, order.wish, own.pictures.map(() => 0), isMan ? men : null)
  if (!drawing.setOwn(0, words)) throw new Error(`${file}: the crate does not take it.`)
  drawing.setShadows('volumes')
  drawing.setEnhance(USUAL)
  await allBuilt(drawing, USUAL)
  const writer = new FrameWriter()
  for (const frame of [1, 2, 3]) {
    writer.begin()
    for (let i = 0; i < COUNT; i++) {
      const row = { place: [0, 0, 0] as [number, number, number], turn: [0, 0, 0, 1] as [number, number, number, number], scale: 1, look: 0, animation: 0, frame: 0, hidden: 0, treads: [0, 0] as [number, number], house: 1, controls: [] }
      writer.unit(row, i + 1, 0, { set: isMan ? 1 : 0, outfit: outfitOfNumber(i + 1), ...(isMan && { did: { states: 0, shots: 0, lasts: 0, number: i + 1 } }) })
    }
    drawing.takeFrame(writer.end(frame, 1000 + 33 * frame))
    drawing.draw(viewOf([0, 0, 5], 0.5, 0.65, points, 1024))
  }
  const rows = drawing.account(), sums = [0, 1].map(() => new Array<number>(8).fill(0))
  for (let at = 0; at < rows.length; at += 8) for (let k = 0; k < 8; k++) sums[rows[at + 1]!]![k]! += rows[at + k]!
  const [picture, shadow] = sums as [number[], number[]]
  return { name: basename(file, '.glb'), kind: kindOf(file, isMan), corners: picture[5]! / COUNT, faces: picture[6]! / COUNT, nobodys: 100 * (1 - picture[7]! / picture[6]!), shadow: shadow[5]! / COUNT, calls: picture[4]! + shadow[4]!, file: words[1]! }
}
const compared = (who: string, is: Asks, may: Asks): string | null => {
  const said = ([['corners', 'the picture'], ['shadow', 'its shadow']] as const).filter(([what]) => is[what] > may[what]).map(([what, where]) => `${Math.round(is[what])} corners for ${where}, where ${may[what]} are the most`)
  return said.length > 0 ? `${who}: from where one plays the graphics card works out ${said.join(' and ')}` : null
}
/** In words, or null: it asks for no more than it may. */
export const tooMuch = (one: Asked): string | null => compared(one.name, one, MOST[one.kind])
/** The same for all of a kind, in the mean */
export const tooMuchOf = (all: readonly Asked[]): string[] => (Object.keys(MEAN) as Kind[]).flatMap(kind => {
  const own = all.filter(one => one.kind === kind), mean = (of: (one: Asked) => number): number => own.reduce((sum, one) => sum + of(one), 0) / own.length
  return own.length === 0 ? [] : compared(`all ${kind} in the mean`, { corners: mean(one => one.corners), shadow: mean(one => one.shadow) }, MEAN[kind]!) ?? []
})

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { folder: { type: 'string', default: FOLDER }, points: { type: 'string', default: String(MIDDLE) }, all: { type: 'boolean', default: false } } })
  const wanted = positionals.flatMap(names => names.split(',')), folder = resolve(values.folder)
  const all: Asked[] = []
  for (const file of readdirSync(folder)) if (file.endsWith('.glb') && (wanted.length > 0 ? wanted.some(name => file.includes(name)) : values.all || isUnit(file))) all.push(await askedBy(join(folder, file), Number(values.points)))
  const row = (name: string, { corners, faces, nobodys, shadow, calls, file }: Omit<Asked, 'name' | 'kind'>): void => console.log([name.padEnd(22), ...[corners, faces, nobodys, shadow, calls, file].map(value => value.toFixed(0).padStart(9))].join(''))
  console.log(['one of a hundred'.padEnd(22), ...['corners', 'faces', "nobody's", 'shadow', 'calls', 'file'].map(head => head.padStart(9))].join(''))
  for (const one of all.toSorted((a, b) => b.corners + b.shadow - a.corners - a.shadow)) row(one.name, one)
  for (const kind of Object.keys(MOST) as Kind[]) {
    const own = all.filter(one => one.kind === kind), mean = (of: (one: Asked) => number): number => own.reduce((sum, one) => sum + of(one), 0) / own.length
    if (own.length > 1) row(`${kind}, ${own.length}`, { corners: mean(one => one.corners), faces: mean(one => one.faces), nobodys: mean(one => one.nobodys), shadow: mean(one => one.shadow), calls: mean(one => one.calls), file: mean(one => one.file) })
  }
  for (const said of [...all.map(tooMuch), ...(wanted.length === 0 && !values.all ? tooMuchOf(all) : [])].filter(said => said !== null)) {
    console.log(said)
    process.exitCode = 1
  }
}
