/**
 * Every thing of both games in seconds, measured by playing: how soon and how often each one shoots, what it does to whom, how it drives, turns and stops, what it costs in time to make it, what its powers do, and so on. It goes through the player's own files, so nothing is forgotten.
 *
 *   node judge/seconds.ts <folder of Zero Hour, with Generals in ZH_Generals> --unit NAME          one or several things, with commas, in some seconds. Part of a name will do
 *   node judge/seconds.ts <folder> --unit NAME --rust 30                                           the same in the engine in Rust by the rules Original, and what is different. --rust 60: by those of Optimized with 60 steps in a second, --rust 30,optimized: with 30
 *   node judge/seconds.ts <folder> [--only fire,drive] [--part 1/8] [--seeds 3,4] --to FILE        all of them, or a part, as lines of JSON
 *   node judge/seconds.ts --compare FILE,FILE [--to TABLE.md]                                      what two engines have measured: the first is right, the worst differences first, each with its name. The table names nobody
 *
 * --generals      the first game: <folder> is that of Generals
 * --list          only says what there is: things by number and name
 * --log           with --unit: also all that happened. --scenes: and what the engine was asked
 * --brief         without upgrades, scrap, and the ranks between none and the highest
 * --at-once 4     so many processes side by side, with --to
 * --engine "PROGRAM WORDS"   another engine than the one in TypeScript, a program that answers scenes (judge/seconds/program.ts), with --rate 60 and --rules optimized
 * --fault "weapon NAME m_clipReloadTime 1.05"    a mistake on purpose, to see that it is found: a number of a weapon, a thing or a power times so much. Only in the engine in TypeScript
 *
 * What is measured stands in judge/seconds/, a file for each area, how an engine is asked in judge/seconds/scene.ts.
 */
import { execFile } from 'node:child_process'
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { parseArgs, promisify } from 'node:util'
import { type Cell, nameOf, worldOf } from './seconds/cells.ts'
import { compare, type Measured, readMeasured } from './seconds/compare.ts'
import { plant } from './seconds/fault.ts'
import { fighting } from './seconds/fighting.ts'
import { factions, listKinds } from './seconds/kinds.ts'
import { lasting, living } from './seconds/living.ts'
import { making } from './seconds/making.ts'
import { moving } from './seconds/moving.ts'
import { pack, type Packed, unpack, WIDTHS } from './seconds/pack.ts'
import { powers } from './seconds/powers.ts'
import { playInProgram } from './seconds/program.ts'
import type { Values } from './seconds/reading.ts'
import { type Line, writeScene } from './seconds/scene.ts'
import { tell } from './seconds/table.ts'
import { openEngine, playInTypeScript } from './seconds/typescript.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { generals: { type: 'boolean', default: false }, unit: { type: 'string' }, only: { type: 'string', default: '' }, part: { type: 'string', default: '1/1' }, seeds: { type: 'string', default: '3' }, to: { type: 'string' }, list: { type: 'boolean' }, log: { type: 'boolean' }, scenes: { type: 'boolean' }, brief: { type: 'boolean' },
    'at-once': { type: 'string', default: '1' }, engine: { type: 'string' }, rate: { type: 'string', default: '30' }, rules: { type: 'string', default: 'original' }, fault: { type: 'string' }, compare: { type: 'string' }, rust: { type: 'string' } },
})
if (values.compare) {
  const [here, there] = values.compare.split(',') as [string, string]
  tell(compare(readMeasured(here), readMeasured(there)), values.to)
  process.exit()
}
const [game] = positionals
if (!game) throw new Error('usage: node judge/seconds.ts <folder of Zero Hour> --unit NAME | --to FILE, see the head of this file')
const [part, parts] = values.part.split('/').map(Number) as [number, number], atOnce = Number(values['at-once'])
if (atOnce > 1) {
  if (!values.to) throw new Error('--at-once goes with --to')
  const words = process.argv.slice(1).filter((word, i, all) => word !== '--at-once' && all[i - 1] !== '--at-once' && word !== '--part' && all[i - 1] !== '--part' && word !== '--to' && all[i - 1] !== '--to')
  const files = Array.from({ length: atOnce }, (_, i) => `${values.to}.${i}`)
  // Scene part - 1, part - 1 + parts, ... of all: of these each process takes every atOnce-th.
  await Promise.all(files.map((file, i) => promisify(execFile)(process.execPath, [...process.execArgv, ...words, '--part', `${part + i * parts}/${parts * atOnce}`, '--to', file]).then(({ stderr }) => console.error(stderr.trim()))))
  writeFileSync(values.to, files.map(file => readFileSync(file, 'utf8')).join(''))
  for (const file of files) rmSync(file)
  process.exit()
}
openEngine(game, values.generals, WIDTHS)
if (values.fault) plant(values.fault)
if (values.rust) {
  const [rate = '30', rules = rate === '60' ? 'optimized' : 'original'] = values.rust.split(',')
  Object.assign(values, { rate, rules })
}
const kinds = listKinds(), world = worldOf(kinds, factions())
if (values.list) {
  for (const { number, name, side, weapons, moves, makers } of kinds) console.log(`${number} ${name}: ${[side, weapons.length ? 'armed' : '', moves ? 'moves' : '', makers.length ? 'can be had' : ''].filter(Boolean).join(', ')}`)
  process.exit()
}
const EXPERIMENTS = { ...fighting, ...moving, ...making, ...living, ...powers }
const wanted = values.unit?.toLowerCase().split(','), abouts = values.only ? values.only.split(',') : [...Object.keys(EXPERIMENTS), ...Object.keys(lasting)]
for (const about of abouts) if (!EXPERIMENTS[about] && !lasting[about]) throw new Error(`nothing is called ${about}: ${[...Object.keys(EXPERIMENTS), ...Object.keys(lasting)].join(', ')}`)
// Whole names first, else those with it inside.
const chosen = !wanted ? kinds : wanted.flatMap(name => (exact => (exact.length ? exact : kinds.filter(kind => kind.makers.length > 0 && kind.name.toLowerCase().includes(name))))(kinds.filter(kind => kind.name.toLowerCase() === name)))
if (wanted && !chosen.length) throw new Error('there is no such thing: --list says what there is')
const cells = [...chosen.flatMap(kind => abouts.flatMap(about => EXPERIMENTS[about]?.(kind, world) ?? [])), ...(wanted ? [] : abouts.flatMap(about => lasting[about]?.(world) ?? []))].filter(({ how }) => !values.brief || !/, (Upgrade|scrap|veteran|elite)/.test(how)), sides = ['America', 'China'].map(side => world.factions.find(faction => faction.side === side)!.name) as [string, string]
const packed = pack(cells, sides).filter((_, i) => i % parts === part - 1), measured = new Map<Cell, Values[]>()
const began = performance.now()
if (values.to) writeFileSync(values.to, '')
/** Numbers as short as they can be, and once when all seeds have given the same. */
function alike(all: Values[]): Values[] {
  const short = all.map(one => Object.fromEntries(Object.entries(one).map(([name, [value, unit]]) => [name, [Number(value.toPrecision(7)), unit] as const]))), [first] = short
  return short.every(one => JSON.stringify(one) === JSON.stringify(first)) ? [first!] : short
}
const seeds = values.seeds.split(',').map(Number)
function read(scene: Packed, answers: Line[][]): void {
  const logs = answers.map(events => unpack(scene, events))
  scene.cells.forEach(({ cell }, i) => {
    if (values.log) for (const log of logs) console.log(`${nameOf(cell)}\n${log[i]!.events.filter(([, verb]) => verb !== 'place' && verb !== 'turret').map(line => `  ${line.map(word => (typeof word === 'number' ? Number(word.toFixed(4)) : word)).join(' ')}`).join('\n')}`)
    measured.set(cell, logs.map(log => cell.read(log[i]!)))
  })
}
const stops = (cell: Cell, why: string): void => {
  console.error(`${nameOf(cell)}: ${why}`)
  measured.set(cell, [{ 'the engine stops': [1, 'n'] }])
}
/** A game that stops with an error is played again in halves, until it is known who stops it. */
function play(scenes: readonly Packed[]): void {
  const asked = scenes.map(({ scene }) => seeds.map(seed => ({ ...scene, seed })))
  if (values.scenes) console.log(asked.flat().map(writeScene).join(''))
  const again: Packed[] = [], halve = (scene: Packed, why: string): void => {
    const inside = scene.cells.map(({ cell }) => cell), half = inside.length >> 1
    if (half) again.push(...pack(inside.slice(0, half), sides), ...pack(inside.slice(half), sides))
    else stops(inside[0]!, why)
  }
  if (engine) {
    const { answers, missing } = playInProgram(engine, asked.flat(), { rate: Number(values.rate), rules: values.rules, isGenerals: values.generals, game: game! })
    for (const what of missing) lacks.add(what)
    scenes.forEach((scene, i) => {
      const mine = answers.slice(i * seeds.length, (i + 1) * seeds.length), stopped = mine.flat().find(([, verb]) => verb === 'stopped')
      if (stopped) halve(scene, stopped.slice(2).join(' '))
      else read(scene, mine)
    })
  } else {
    scenes.forEach((scene, i) => {
      try {
        read(scene, asked[i]!.map(one => playInTypeScript(one, { isGenerals: values.generals })))
      } catch (error) {
        halve(scene, (error as Error).stack?.split('\n').slice(0, 2).join('') ?? String(error))
      }
    })
  }
  if (again.length) play(again)
}
const lacks = new Set<string>()
const measuredNow = (): Measured[] => packed.flatMap(({ cells }) => cells.map(({ cell }) => ({ about: cell.about, kind: cell.kind.name, how: cell.how, values: alike(measured.get(cell)!) })))
let engine = values.engine
if (values.rust && !values.to) {
  for (const scene of packed) play([scene])
  const here = measuredNow()
  measured.clear()
  engine = 'rust/x run seconds'
  play(packed)
  const there = measuredNow()
  if (lacks.size) console.log(`The engine says that it lacks: ${[...lacks].sort().join(', ')}`)
  tell(compare(here, there))
  process.exit()
}
if (values.rust) engine = 'rust/x run seconds'
// A program is asked for all at once, this engine for one after the other, so that what is done stands in the file.
for (const scenes of engine ? [packed] : packed.map(scene => [scene])) {
  play(scenes)
  if (values.to) appendFileSync(values.to, scenes.flatMap(({ cells }) => cells.map(({ cell }) => `${JSON.stringify({ about: cell.about, kind: cell.kind.name, how: cell.how, values: alike(measured.get(cell)!) })}\n`)).join(''))
}
if (lacks.size) console.error(`The engine says that it lacks: ${[...lacks].sort().join(', ')}`)
if (!values.to) {
  // Cells of one thing that come out alike are said once.
  const groups = new Map<string, { title: string; hows: string[]; text: string }>()
  for (const [cell, all] of [...measured].sort(([a], [b]) => a.kind.number - b.kind.number || abouts.indexOf(a.about) - abouts.indexOf(b.about) || cells.indexOf(a) - cells.indexOf(b))) {
    const lines = new Map<string, string[]>()
    for (const name of new Set(all.flatMap(Object.keys))) {
      const list = all.flatMap(one => (one[name] ? [one[name][0]] : [])), unit = all.find(one => one[name])![name]![1], show = (n: number): string => `${Number(n.toFixed(3))}${unit === 's' ? ' s' : ''}`
      const [, weapon = '', what] = /^(?:(.*): )?(.*)$/.exec(name) as unknown as [string, string | undefined, string]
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
