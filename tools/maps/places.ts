// What each start of a map has around it, by the engine's own ways, and which starts stand out:
//
//   rust/x run travel ours=maps maps=Meridian places=yes > places.jsonl
//   node tools/maps/places.ts places.jsonl [--all]        --all: a line for each start too
//
// Ways are lengths by land, from corner to corner of the path that a single unit gets. `wide`: the largest group, in cells across, that gets through without a longer way.

import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

interface Place {
  start: number; x: number; y: number; /** The share of the ground around it that takes a building */ room: number
  goods: { name: string; x: number; y: number; crow: number; way: number | null }[]
  neighbours: { start: number; crow: number; way: number; wide: number }[]
}
const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { all: { type: 'boolean', default: false } } })
if (!file) throw new Error('usage: node tools/maps/places.ts <what rust/travel says with places=yes> [--all]')
const places = readFileSync(file, 'utf8').split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line) as Place)

const rows = places.map(({ start, room, goods, neighbours }): Record<string, number> => {
  const ways = (name: RegExp): number[] => goods.filter(it => name.test(it.name)).map(it => it.way ?? Infinity).sort((a, b) => a - b)
  const docks = ways(/^SupplyDock$/), wells = ways(/^TechOilDerrick$/), tech = ways(/^Tech(?!OilDerrick)/), enemies = [...neighbours].sort((a, b) => a.way - b.way)
  return {
    start, room: Math.round(100 * room), dock: docks[0] ?? Infinity, dock2: docks[1] ?? Infinity, dock3: docks[2] ?? Infinity, well: wells[0] ?? Infinity, well2: wells[1] ?? Infinity, tech: tech[0] ?? Infinity,
    near: enemies[0]?.way ?? Infinity, near2: enemies[1]?.way ?? Infinity, near3: enemies[2]?.way ?? Infinity, straight3: [...neighbours].sort((a, b) => a.crow - b.crow)[2]?.crow ?? Infinity, wide: enemies[0]?.wide ?? 0, wide2: enemies[1]?.wide ?? 0,
  }
})
const names = Object.keys(rows[0]!), line = (words: readonly (string | number)[]): void => console.log(words.map(word => String(word).padStart(9)).join(''))
if (values.all) {
  line(names)
  for (const row of rows) line(names.map(name => Math.round(row[name]!)))
}
for (const name of names.slice(1)) {
  const list = rows.map(row => row[name]!), sorted = [...list].sort((a, b) => a - b), middle = sorted[sorted.length >> 1]!, out = rows.filter(row => Math.abs(row[name]! / middle - 1) > 0.1)
  console.log(`${name.padEnd(9)} ${sorted[0]} to ${sorted.at(-1)}, middle ${middle}${out.length ? `; more than a tenth off: ${out.map(row => `${row.start} (${row[name]})`).join(', ')}` : ''}`)
}
