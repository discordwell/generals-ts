// Forty of a kind side by side, as the dice give them in the game (docs/own-models.md, "No two quite alike"), near by and from where one plays, standing and under way; or forty who all have a trait that one wants to see. Needs no file of the game.
//
//   node tools/models/forty.ts KIND ["TRAIT, TRAIT"] [--rank heroic] [--thing Rock] [--count 40] [--folder FOLDER] [--men movements.glb] [--out .audit/forty]
//   node tools/models/forty.ts --check [--folder FOLDER]
//
// KIND is a word of models/traits.json5 (ranger, "China's soldiers"), the name of a file or a path to one; TRAIT a name of that table ("face 3, ace") or the letter and number of its meshes (a:3). What waits for something, as a shade for a parked plane, is seen when it is named here. --folder: models of one's own, with a traits.json5
// beside them or else with ours; of a pack it is that of the pack. --thing: a thing that has the model is called so, for the word `kind` of the table. --check says what is wrong in the table and draws nothing.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { type OwnModel, readOwnModel } from '../../src/formats/ownmodel.ts'
import { type Drawn, keyOf, mixed, OUTFIT_BITS, OUTFITS, wornBy as wornAt } from '../../src/formats/traits.ts'
import { byTable, checkTable, neverWorn, RANK_NAMES, sharesOf } from '../../src/formats/traitstable.ts'
import { FrameWriter } from '../draw/intake.ts'
import { alone, MOVING, words } from './alone.ts'
import type { Cell } from './show.ts'
import { ShowPage } from './showpage.ts'
import { allSo, calledWith, shownAt, modelsIn, TABLE, tableIn, traitsFor } from './table.ts'
import { viewOf } from './view.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { thing: { type: 'string', default: '' }, rank: { type: 'string', default: 'recruit' }, count: { type: 'string', default: '40' }, folder: { type: 'string' }, men: { type: 'string' }, out: { type: 'string', default: '.audit/forty' }, check: { type: 'boolean', default: false } } })
const rank = RANK_NAMES.indexOf(values.rank), wornBy = (outfit: number, traits: readonly Drawn[]): Drawn[] => wornAt(outfit, traits, rank)
const [kind = '', wanted = ''] = positionals, COUNT = Number(values.count), ACROSS = 10
const folder = /\.glb$/i.test(kind) ? dirname(resolve(kind)) : values.folder ? resolve(values.folder) : resolve(import.meta.dirname, '../../models')
const { table, mistakes } = tableIn(folder)
const end = (text: string): never => {
  console.log(text)
  process.exit(1)
}
const read = (file: string): OwnModel => readOwnModel(readFileSync(join(folder, file)), file)

if (rank < 0) end(`There are the ranks ${RANK_NAMES.join(', ')}.`)
if (values.check) {
  const files = modelsIn(folder)
  const wrong = [...mistakes, ...checkTable(table, files)], silent = [...files].filter(([file, traits]) => traits.length > 0 && !traitsFor(table, file).traits).map(([file]) => file.replace(/\.glb$/, ''))
  for (const { line, text } of wrong) console.log(`WRONG: ${TABLE}, line ${line}: ${text}`)
  if (silent.length > 0) console.log(`The table says nothing of these, and their traits are as the names of their meshes say: ${silent.join(', ')}`)
  end(wrong.length === 0 ? `${TABLE} is right.` : `${wrong.length} things are wrong.`)
}
for (const { line, text } of mistakes) console.log(`WRONG: ${TABLE}, line ${line}: ${text}`)
const word = basename(kind).replace(/\.glb$/i, '').toLowerCase(), files = [...(table.kinds.get(word)?.files ?? [word])].map(name => `${name}.glb`).filter(name => readdirSync(folder).includes(name))
if (kind === '' || files.length === 0) end(`Which kind? One of ${[...table.kinds.keys()].join(', ')}, or the name of a file in ${folder}.`)

const page = new ShowPage(), NEAR = 200, FIELD = 1000
mkdirSync(values.out, { recursive: true })
for (const file of files) await show(file)
process.exit(0)

async function show(file: string): Promise<void> {
  const own = read(file), lines = traitsFor(table, file).traits ?? [], name = file.replace(/\.glb$/, '')
  let { traits } = own
  try {
    ;({ traits } = byTable(own, lines, values.thing))
  } catch (error) {
    console.log(`WRONG: ${(error as Error).message} So the table does not count for ${name}.`)
  }
  for (const text of neverWorn(traits)) console.log(`WRONG: ${text}`)
  const names = wanted.split(',').map(word => word.trim().toLowerCase()).filter(word => word !== ''), isCalled = (one: Drawn, word: string): boolean => one.name === word || keyOf(one) === word || one.name.replace(/ \d+$/, '') === word
  for (const word of names) if (!traits.some(one => isCalled(one, word))) return console.log(`${name} has no ${word}. It has ${traits.map(one => `${one.name} (${keyOf(one)})`).join(', ') || 'no traits'}.`)
  // Things that were made one after the other, as src/engine/outfit.ts has them
  const outfits: number[] = []
  for (let number = 1000; outfits.length < COUNT && number < 1000 + OUTFITS; number++) {
    const outfit = mixed(number) >>> (32 - OUTFIT_BITS), worn = wornBy(outfit, traits)
    if (names.every(word => worn.some(one => isCalled(one, word)))) outfits.push(outfit)
  }
  if (outfits.length < COUNT) return console.log(`Of ${name} nobody, or hardly anybody, has ${names.join(' and ')} together.`)

  const { order, isMan, least, most } = alone(own, folder, file, lines, values.thing, values.men), writer = new FrameWriter()
  /** Of several steps the first one shows the first, the second one the second, and so on. */
  const isSo = traits.some(one => one.when.length > 0 && names.some(word => isCalled(one, word)))
  const [low, high] = isMan ? [[-4, -4, 0], [4, 4, 14]] : [least, most], middle = low.map((value, k) => (value + high[k]!) / 2), wide = high.map((value, k) => value - low[k]!)
  /** Who stands where, and what they do for so long. Each picture has others, who begin anew. `isFacing`: one looks at them from before, and else from behind. The camera has the sun in its back. */
  let last = 0
  const frames = (all: readonly { outfit: number; x: number; y: number; step: number }[], isGoing: boolean, isFacing = !isGoing): string[] => {
    const before = isMan && isGoing ? 15 : 1, count = before + (isGoing ? 27 : 8), speed = isGoing ? (isMan ? 20 : 12) * (isFacing ? -1 : 1) : 0, first = last
    last += all.length
    return Array.from({ length: count }, (_, at) => {
      writer.begin()
      all.forEach(({ outfit, x, y, step }, i) => writer.unit(
        { place: [x - (speed * (count - 1 - at)) / 30, y, 0], turn: isFacing ? [0, 0, 1, 0] : [0, 0, 0, 1], scale: 1, look: 1, animation: 0, frame: 0, hidden: 2, treads: [0, 0], house: 1, controls: [] }, 1 + first + i, i,
        { set: isMan ? 1 : 0, outfit: outfit | (rank << OUTFIT_BITS), answers: isSo ? allSo(lines, step) : 0, ...(isMan && { did: { states: isGoing && at >= before ? MOVING : 0, shots: 0, lasts: 0, number: 1 + first + i } }) },
      ))
      return words(writer.end(at + 1, 1000 + Math.round((at * 1000) / 30)))
    })
  }
  const TURN = 0.6 + Math.PI, near = ((isMan ? 0.94 : 1.2) * NEAR) / Math.hypot(...wide), rows: Cell[][] = []
  for (const isGoing of [false, true]) for (let from = 0; from < COUNT; from += ACROSS) {
    rows.push(Array.from({ length: ACROSS }, (_, i): Cell => {
      const outfit = outfits[from + i]
      return {
        isOurs: true, isNight: false, view: words(viewOf(middle, TURN, isGoing ? 0.5 : 0.25, near, NEAR)), frames: frames(outfit === undefined ? [] : [{ outfit, x: 0, y: 0, step: from + i }], isGoing),
        // What everybody has in turns one sees. What few have stands below.
        says: outfit === undefined ? '' : `${from + i + 1} ${shownAt(wornBy(outfit, traits).filter(({ shares }) => shares.length > 0), from + i).map(calledWith).join(', ')}`,
      }
    }))
  }
  const sheet = await page.show({ ...order, size: NEAR, rows, heads: Array<string>(ACROSS).fill(''), names: rows.map(() => '') })
  // From where one plays: five rows, each two steps behind the next
  const apart = [1.15 * wide[0]! + 4, 1.15 * wide[1]! + 2], columns = Math.ceil(COUNT / 5), spread = outfits.map((outfit, i) => ({ outfit, step: i, x: apart[0]! * (Math.floor(i / columns) - 2), y: -apart[1]! * ((i % columns) - (columns - 1) / 2) }))
  const points = Math.min(8, (0.94 * FIELD) / (Math.hypot(5 * apart[0]!, columns * apart[1]!))), view = words(viewOf([0, 0, middle[2]!], TURN, 0.65, points, FIELD))
  const field = await page.show({ ...order, size: FIELD, rows: [[false, true].map((isGoing): Cell => ({ isOurs: true, isNight: false, frames: frames(spread, isGoing, true), view, onGround: true }))], heads: ['', ''], names: [''] })
  const said = [...new Set([...sheet.said, ...field.said])], path = join(values.out, `${name}${names.map(word => `-${word.replace(/\W+/g, '')}`).join('')}${rank > 0 ? `-${values.rank}` : ''}`)
  for (const text of said) console.log(`WRONG: ${text.replace(/^blob:\S+/, file)}`)
  writeFileSync(`${path}.png`, Buffer.from(sheet.picture, 'base64'))
  writeFileSync(`${path}-field.png`, Buffer.from(field.picture, 'base64'))
  console.log(`\n${name}, ${COUNT} of them${names.length > 0 ? ` with ${names.join(' and ')}` : ''}: ${path}.png (standing, and below the same ones under way, from behind), ${path}-field.png (from where one plays)`)
  outfits.forEach((outfit, i) => console.log(`  ${String(i + 1).padStart(2)}  ${shownAt(wornBy(outfit, traits), i).map(calledWith).join(', ')}`))
  const shares = sharesOf(traits, rank)
  if (traits.length > 0) console.log(`Of all of this rank have: ${traits.map(({ name, movements, when }) => `${calledWith({ name, when })} ${(100 * shares.get(name)!).toFixed(1)} %${movements ? ` (moves: ${movements})` : ''}`).join(', ')}`)
}
