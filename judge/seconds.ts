/**
 * Every thing of both games in seconds, measured by playing: how soon and how often each one shoots, what it does to whom, how it drives, turns and stops, and so on. It goes through the player's own files, so nothing is forgotten.
 *
 *   node judge/seconds.ts <folder of Zero Hour, with Generals in ZH_Generals> --unit NAME          one or several things, with commas, in some seconds. Part of a name will do
 *   node judge/seconds.ts <folder> [--only fire,drive] [--part 1/8] [--seeds 3,4] --to FILE        all of them, or a part, as lines of JSON
 *
 * --generals  the first game: <folder> is that of Generals
 * --list      only says what there is: things by number and name
 * --log       with --unit: also all that happened
 * --brief     without upgrades, scrap, and the ranks between none and the highest
 *
 * What is measured stands in judge/seconds/cells.ts, how an engine is asked in judge/seconds/scene.ts.
 */
import { appendFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { type Cell, EXPERIMENTS, nameOf, worldOf } from './seconds/cells.ts'
import { factions, listKinds } from './seconds/kinds.ts'
import { pack, unpack, WIDTHS } from './seconds/pack.ts'
import type { Values } from './seconds/reading.ts'
import { writeScene } from './seconds/scene.ts'
import { openEngine, playInTypeScript } from './seconds/typescript.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { generals: { type: 'boolean', default: false }, unit: { type: 'string' }, only: { type: 'string', default: '' }, part: { type: 'string', default: '1/1' }, seeds: { type: 'string', default: '3' }, to: { type: 'string' }, list: { type: 'boolean' }, log: { type: 'boolean' }, scenes: { type: 'boolean' }, brief: { type: 'boolean' } },
})
const [game] = positionals
if (!game) throw new Error('usage: node judge/seconds.ts <folder of Zero Hour> --unit NAME | --to FILE, see the head of this file')
openEngine(game, values.generals, WIDTHS)
const kinds = listKinds(), world = worldOf(kinds, factions())
if (values.list) {
  for (const { number, name, side, weapons, moves, makers } of kinds) console.log(`${number} ${name}: ${[side, weapons.length ? 'armed' : '', moves ? 'moves' : '', makers.length ? 'can be had' : ''].filter(Boolean).join(', ')}`)
  process.exit()
}
const wanted = values.unit?.toLowerCase().split(','), abouts = values.only ? values.only.split(',') : Object.keys(EXPERIMENTS)
for (const about of abouts) if (!EXPERIMENTS[about]) throw new Error(`nothing is called ${about}: ${Object.keys(EXPERIMENTS).join(', ')}`)
// Whole names first, else those with it inside.
const chosen = !wanted ? kinds : wanted.flatMap(name => (exact => (exact.length ? exact : kinds.filter(kind => kind.makers.length > 0 && kind.name.toLowerCase().includes(name))))(kinds.filter(kind => kind.name.toLowerCase() === name)))
if (wanted && !chosen.length) throw new Error('there is no such thing: --list says what there is')
const [part, parts] = values.part.split('/').map(Number) as [number, number]
const cells = chosen.flatMap(kind => abouts.flatMap(about => EXPERIMENTS[about]!(kind, world))).filter(({ how }) => !values.brief || !/, (Upgrade|scrap|veteran|elite)/.test(how)), sides = ['America', 'China'].map(side => world.factions.find(faction => faction.side === side)!.name) as [string, string]
const packed = pack(cells, sides).filter((_, i) => i % parts === part - 1), measured = new Map<Cell, Values[]>()
const began = performance.now()
if (values.to) writeFileSync(values.to, '')
for (const scene of packed) {
  if (values.scenes) console.log(writeScene(scene.scene))
  for (const { cell } of scene.cells) measured.set(cell, [])
  for (const seed of values.seeds.split(',').map(Number)) {
    const logs = unpack(scene, playInTypeScript(scene.scene, { seed, isGenerals: values.generals }))
    scene.cells.forEach(({ cell }, i) => {
      if (values.log) console.log(`${nameOf(cell)}\n${logs[i]!.events.filter(([, verb]) => verb !== 'place' && verb !== 'turret').map(line => `  ${line.map(word => (typeof word === 'number' ? Number(word.toFixed(4)) : word)).join(' ')}`).join('\n')}`)
      measured.get(cell)!.push(cell.read(logs[i]!))
    })
  }
  if (values.to) appendFileSync(values.to, scene.cells.map(({ cell }) => `${JSON.stringify({ about: cell.about, kind: cell.kind.name, how: cell.how, values: measured.get(cell) })}\n`).join(''))
}
if (!values.to) {
  // Cells of one thing that come out alike are said once.
  const groups = new Map<string, { title: string; hows: string[]; text: string }>()
  for (const [cell, all] of [...measured].sort(([a], [b]) => a.kind.number - b.kind.number || abouts.indexOf(a.about) - abouts.indexOf(b.about) || cells.indexOf(a) - cells.indexOf(b))) {
    const lines = new Map<string, string[]>()
    for (const name of new Set(all.flatMap(Object.keys))) {
      const list = all.flatMap(one => (one[name] ? [one[name][0]] : [])), unit = all.find(one => one[name])![name]![1], show = (n: number): string => `${Number(n.toFixed(3))}${unit === 's' ? ' s' : ''}`
      const [weapon, what] = name.includes(': ') ? name.split(': ') as [string, string] : ['', name]
      ;(lines.get(weapon) ?? lines.set(weapon, []).get(weapon)!).push(`${what} ${[...new Set(list.map(show))].join(' or ')}`)
    }
    const text = [...lines].map(([weapon, says]) => `    ${weapon ? `${weapon}: ` : ''}${says.join(', ')}`).join('\n') || '    nothing happens'
    const title = `${cell.kind.name}, ${cell.about}`, key = title + text
    groups.get(key)?.hows.push(cell.how) ?? groups.set(key, { title, hows: [cell.how], text })
  }
  for (const { title, hows, text } of groups.values()) console.log(`${title}: ${hows.join('; ')}\n${text}`)
}
console.error(`${cells.length} small games of ${chosen.length} things in ${packed.length} scenes, ${((performance.now() - began) / 1000).toFixed(0)} s`)
process.exit()
