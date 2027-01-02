/**
 * Every thing of both games in seconds, measured by playing: how soon and how often each one shoots, what it does to whom, how it drives, turns and stops, what it costs in time to make it, what its powers do, and so on. It goes through the player's own files, so nothing is forgotten.
 *
 *   node judge/seconds.ts <folder of Zero Hour, with Generals in ZH_Generals> --unit NAME          one or several things, with commas, in some seconds. Part of a name will do
 *   node judge/seconds.ts <folder> --unit NAME --rust 30                                           the same in the engine in Rust by the rules Original, and what is different. --rust 60: by those of Optimized with 60 steps in a second, --rust 30,optimized: with 30
 *   node judge/seconds.ts <folder> [--only fire,drive] [--part 1/8] [--seeds 3,4] --to FILE        all of them, or a part, as lines of JSON
 *   node judge/seconds.ts --from FILE --unit NAME [--only fire]                                    what such a file has of a thing, at once
 *   node judge/seconds.ts --compare FILE,FILE [--rate 60]                                          what two engines have measured: the first is right, the worst differences first, each with its name
 *   node judge/seconds.ts --table FILE,FILE,FILE,FILE[,FILE] --to docs/seconds.md                  the table of the document, which names nobody: the original, and Rust by the rules Original, Optimized with 30 and with 60 steps, and the engine in TypeScript by Optimized
 *   node judge/seconds.ts --table FILE,FILE,FILE,FILE,FILE --worst 10                                of the same files the ten weapons that differ most, by name, and why: a repair, the finer steps, or this engine
 *
 * --generals      the first game: <folder> is that of Generals
 * --list          only says what there is: things by number and name
 * --log           with --unit: also all that happened. --scenes: and what the engine was asked
 * --brief         without upgrades, scrap, and the ranks between none and the highest
 * --first         with --rust 30: where the two engines part. Each small game is played by itself and with the same random numbers, so both say the same to the last digit, and the first line that is different is the fault
 * --bases         with --first: what the engine has put there by itself stays, so who has his turn first within a step hangs on that too
 * --short         with --compare and --rust: each kind of number that differs once, how often, and where it is worst
 * --at-once 4     so many processes side by side, with --to
 * --engine "PROGRAM WORDS"   another engine than the one in TypeScript, a program that answers scenes (judge/seconds/program.ts), with --rate 60 and --rules optimized
 * --here optimized   the engine in TypeScript goes by the rules Optimized too, which have 30 steps there: with --rust 30,optimized the same rules in both
 * --balance FILE  with a balance set (docs/balance.md) over the files, in both engines: what it says is what one measures then
 * --fault "weapon NAME m_clipReloadTime 1.05"    a mistake on purpose, to see that it is found: a number of a weapon, a thing or a power times so much. Only in the engine in TypeScript
 *
 * What is measured stands in judge/seconds/, a file for each area, how an engine is asked in judge/seconds/scene.ts.
 */
import { execFile } from 'node:child_process'
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { applyChanges, REPAIRS, RULES_LARGE_BATTLES } from '../src/engine/all.ts'
import { listOfFile } from './balances.ts'
import { type Cell, nameOf, worldOf } from './seconds/cells.ts'
import { compare, type Comparison, isAsGood, type Measured, readMeasured } from './seconds/compare.ts'
import { ABOUTS, experiments } from './seconds/experiments.ts'
import { plant } from './seconds/fault.ts'
import { factions, listKinds } from './seconds/kinds.ts'
import { whereTheyPart } from './seconds/parting.ts'
import { moved, pack, type Packed, unpack, WIDTHS } from './seconds/pack.ts'
import { playInProgram } from './seconds/program.ts'
import type { Values } from './seconds/reading.ts'
import { type Line, writeScene } from './seconds/scene.ts'
import { print, tell, tellWorst, writeTable } from './seconds/table.ts'
import { openEngine, playInTypeScript } from './seconds/typescript.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { generals: { type: 'boolean', default: false }, unit: { type: 'string' }, only: { type: 'string', default: '' }, part: { type: 'string', default: '1/1' }, seeds: { type: 'string' }, to: { type: 'string' }, list: { type: 'boolean' }, log: { type: 'boolean' }, scenes: { type: 'boolean' }, brief: { type: 'boolean' },
    'at-once': { type: 'string', default: '1' }, engine: { type: 'string' }, rate: { type: 'string', default: '30' }, rules: { type: 'string', default: 'original' }, fault: { type: 'string' }, balance: { type: 'string' }, here: { type: 'string', default: 'original' }, compare: { type: 'string' }, table: { type: 'string' }, from: { type: 'string' }, short: { type: 'boolean', default: false }, rust: { type: 'string' }, worst: { type: 'string' }, first: { type: 'boolean', default: false }, bases: { type: 'boolean', default: false }, threads: { type: 'string', default: '4' } },
})
if (values.compare) {
  const [here, there] = values.compare.split(',') as [string, string]
  tell(compare(readMeasured(here), readMeasured(there), values.rate === '60'), values.short)
  process.exit()
}
const isBrief = (how: string): boolean => !/, (Upgrade|scrap|veteran|elite)|^(Upgrade|veteran|elite)/.test(how)
if (values.from) {
  // Whole names first, else those with it inside.
  const all = readMeasured(values.from).filter(({ about, how }) => (!values.only || values.only.split(',').includes(about)) && (!values.brief || isBrief(how)))
  for (const name of (values.unit ?? '').toLowerCase().split(',')) {
    const exact = all.filter(({ kind }) => kind.toLowerCase() === name)
    print(exact.length ? exact : all.filter(({ kind }) => kind.toLowerCase().includes(name)))
  }
  process.exit()
}
if (values.table) {
  const files = values.table.split(',').map(path => (path ? readMeasured(path) : null))
  if (values.worst) {
    tellWorst(files, Number(values.worst))
    process.exit()
  }
  const [here, original, coarse, fine, typescript] = files, held = (one: Measured[] | null | undefined, other: Measured[] | null | undefined, isFiner = false): Comparison | null => (one && other ? compare(one, other, isFiner) : null)
  writeTable(values.to!, values.generals, [held(here, original), held(here, coarse), held(here, fine, true), held(coarse, fine, true), held(typescript, coarse)])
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
/** In the settings of each game, and for the other engine in a file */
const behind = `${values.here === 'optimized' ? `R${RULES_LARGE_BATTLES}:F${REPAIRS}:` : ''}${values.balance === undefined ? '' : listOfFile(values.balance)}`, balance = !behind.includes('B1*') ? '' : ` --balance ${join(tmpdir(), `balance-${process.pid}`)}`
if (behind.includes('B1*')) {
  applyChanges(behind.slice(behind.indexOf('B1*'), -1)) // What is to be measured goes by what the things are then.
  writeFileSync(balance.slice(' --balance '.length), behind.slice(behind.indexOf('B1*'), -1))
}
if (values.rust) {
  const [rate = '30', rules = rate === '60' ? 'optimized' : 'original'] = values.rust.split(',')
  Object.assign(values, { rate, rules })
}
const kinds = listKinds(), world = worldOf(kinds, factions())
if (values.list) {
  for (const { number, name, side, weapons, moves, makers } of kinds) console.log(`${number} ${name}: ${[side, weapons.length ? 'armed' : '', moves ? 'moves' : '', makers.length ? 'can be had' : ''].filter(Boolean).join(', ')}`)
  process.exit()
}
const wanted = values.unit?.toLowerCase().split(','), abouts = values.only.split(',').filter(Boolean)
// Whole names first, else those with it inside.
const chosen = !wanted ? kinds : wanted.flatMap(name => (exact => (exact.length ? exact : kinds.filter(kind => kind.makers.length > 0 && kind.name.toLowerCase().includes(name))))(kinds.filter(kind => kind.name.toLowerCase() === name)))
if (wanted && !chosen.length) throw new Error('there is no such thing: --list says what there is')
const cells = experiments(chosen, world, abouts, !wanted).flat().filter(({ how }) => !values.brief || isBrief(how)), sides = ['America', 'China'].map(side => world.factions.find(faction => faction.side === side)!.name) as [string, string]
const packed = pack(cells, sides).filter((_, i) => i % parts === part - 1), measured = new Map<Cell, Values[]>()
const began = performance.now()
if (values.to) writeFileSync(values.to, '')
/** Numbers as short as they can be, and once when all seeds have given the same. */
function alike(all: Values[]): Values[] {
  const short = all.map(one => Object.fromEntries(Object.entries(one).map(([name, [value, unit]]) => [name, [Number(value.toPrecision(7)), unit] as const]))), first = short[0]!
  return short.every(one => Object.keys({ ...first, ...one }).every(name => first[name] && one[name] && isAsGood(name, first[name], one[name]))) ? [first] : short
}
// By the rules Optimized others get other random numbers than in the original, so what goes by chance has to be seen as such.
const seeds = (values.seeds ?? (values.rules === 'optimized' ? '3,4,5,6' : '3')).split(',').map(Number)
function read(scene: Packed, answers: Line[][]): void {
  const logs = answers.map((events, i) => unpack(moved(scene, i), events))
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
  const asked = scenes.map(packed => seeds.map((seed, i) => ({ ...moved(packed, i).scene, seed })))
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
        read(scene, asked[i]!.map(one => playInTypeScript(one, { isGenerals: values.generals, behind })))
      } catch (error) {
        halve(scene, (error as Error).stack?.split('\n').slice(0, 2).join('') ?? String(error))
      }
    })
  }
  if (again.length) play(again)
}
const lacks = new Set<string>(), RUST = `rust/x run seconds --threads ${values.threads}${balance}`
/** By things, and each as its small games are listed. */
const measuredNow = (): Measured[] => {
  const place = new Map(cells.map((cell, i) => [cell, i]))
  return [...measured].sort(([a], [b]) => a.kind.number - b.kind.number || ABOUTS.indexOf(a.about) - ABOUTS.indexOf(b.about) || place.get(a)! - place.get(b)!).map(([cell, values]) => ({ about: cell.about, kind: cell.kind.name, how: cell.how, values: alike(values) }))
}
let engine = values.engine
if (values.rust && values.first) {
  const how = { rate: Number(values.rate), rules: values.rules, isGenerals: values.generals, game: game! }, alone = cells.filter((_, i) => i % parts === part - 1).flatMap((cell, i) => pack([cell], sides).map(scene => ({ ...scene, scene: { ...scene.scene, name: `${i}`, seed: seeds[0]!, lines: [...(values.bases ? [] : [[0, 'clear']]), [0, 'chance'], ...scene.scene.lines] as Line[] } })))
  let same = 0
  for (let from = 0; from < alone.length; from += 40) {
    const some = alone.slice(from, from + 40), { answers, missing } = playInProgram(RUST, some.map(({ scene }) => scene), how)
    for (const what of missing) lacks.add(what)
    some.forEach((one, i) => {
      let mine: Line[] = []
      try {
        mine = playInTypeScript(one.scene, { isGenerals: values.generals, behind })
      } catch (error) {
        return void console.log(`${nameOf(one.cells[0]!.cell)}: this engine stops: ${(error as Error).message}`)
      }
      const parting = whereTheyPart(unpack(one, mine)[0]!.events, unpack(one, answers[i]!)[0]!.events), most = values.short ? 1 : 6
      if (!parting) return void same++
      console.log(`${nameOf(one.cells[0]!.cell)}: at ${Number(parting.second.toFixed(3))} s\n${[...parting.here.slice(0, most).map(line => `  here  ${line}`), ...parting.there.slice(0, most).map(line => `  there ${line}`)].join('\n')}`)
    })
  }
  if (lacks.size) console.log(`The engine says that it lacks: ${[...lacks].sort().join(', ')}`)
  console.log(`${same} of ${alone.length} small games are the same to the last digit`)
  process.exit()
}
if (values.rust && !values.to) {
  for (const scene of packed) play([scene])
  const here = measuredNow()
  measured.clear()
  engine = RUST
  // All things with several seeds say more than there is room for.
  for (let from = 0; from < packed.length; from += 10) play(packed.slice(from, from + 10))
  const there = measuredNow()
  if (lacks.size) console.log(`The engine says that it lacks: ${[...lacks].sort().join(', ')}`)
  tell(compare(here, there, values.rate === '60'), values.short)
  process.exit()
}
if (values.rust) {
  // For many games the fast program, but one whose scenes stop alone when a rule stops with an error. Whoever asks for one thing gets the one that his tests use.
  Object.assign(process.env, { FAST: '1', CARGO_PROFILE_FAST_PANIC: 'unwind', CARGO_PROFILE_FAST_LTO: 'off', CARGO_PROFILE_FAST_CODEGEN_UNITS: '16' })
  engine = RUST
}
// This engine is asked for one after the other, a program for some at once: to begin takes it longer than a scene. What is done stands in the file.
const atOneTime = engine ? 300 / Number(values.rate) : 1
for (const scenes of Array.from({ length: Math.ceil(packed.length / atOneTime) }, (_, i) => packed.slice(i * atOneTime, (i + 1) * atOneTime))) {
  play(scenes)
  if (values.to) appendFileSync(values.to, scenes.flatMap(({ cells }) => cells.map(({ cell }) => `${JSON.stringify({ about: cell.about, kind: cell.kind.name, how: cell.how, games: seeds.length, values: alike(measured.get(cell)!) })}\n`)).join(''))
}
if (lacks.size) console.error(`The engine says that it lacks: ${[...lacks].sort().join(', ')}`)
if (!values.to) print(measuredNow())
console.error(`${cells.length} small games of ${chosen.length} things in ${packed.length} scenes, ${((performance.now() - began) / 1000).toFixed(0)} s`)
process.exit()
