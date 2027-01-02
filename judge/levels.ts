/**
 * Which level of the computer players is the better one: many battles in the Rust engine, natively, by the rules Optimized, and a table of who has won.
 *
 *   node judge/levels.ts <folder of Zero Hour, with Generals in ZH_Generals> --levels BH [--maps 12] [--sides 2,3,4,5,6,7,8,9,10,11,12,13] [--against the same] [--games 6] [--count 2] [--minutes 60] [--steps 60] [--jobs 8] [--cash 10000] [--seed 1] [--long] [--to FOLDER] [--ways HOLD:5,GUARDS:1]
 *
 * The first letter plays against the second one (E, M, H, and B for Brutal). Three more are in no menu and there to be measured by, as LEVELS says: a computer that waits, one that presses, and Hard without the money that its scripts hand it.
 * `--levels brutal,waits` says the same as `--levels BW`. Each army of `--sides` plays so many games on each map, against those of `--against` in turn, which go on from map to map, and every second game both change places. With
 * `--count 16` they take turns on the places of a map for so many, everybody against everybody, and the one who is left at the end has won for his level. Who has not won when the time is over has not won.
 * If nothing else is said all twelve armies play against all twelve: the three plain ones alone say little of the generals. With twelve maps and 6 games each pair of armies meets three times, or so.
 * `--write FOLDER` writes each battle down second by second, in the lines of judge/watch.ts.
 * `--ways` sets numbers of rust/computer/src/ways.rs, by which Brutal plays, for whoever tries others; those who wait and press keep theirs.
 * `--maps 12` are twelve by lot, which hangs on `--seed`, of those on which one may try and choose; `--maps open` are all of these, `--maps closed` the others, on which one plays once when a setting is finished (mapsOf in duel.ts), and `--maps "NAME,NAME"` these. Armies are those of the rules, 2 to 13, as in ARMIES.
 */
import { mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { rulesOf } from './battles-rules.ts'
import { ARMIES, fightsOf, LEVELS, losing, mapsOf, middle, NATIONS, places, play, playAll, programOf, ratio, score, share, type Stand, table } from './duel.ts'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  levels: { type: 'string', default: 'BH' }, maps: { type: 'string', default: '12' }, sides: { type: 'string' }, against: { type: 'string' }, games: { type: 'string', default: '6' }, count: { type: 'string', default: '2' },
  minutes: { type: 'string', default: '60' }, steps: { type: 'string', default: '60' }, jobs: { type: 'string', default: '8' }, cash: { type: 'string', default: '10000' }, seed: { type: 'string', default: '1' }, long: { type: 'boolean', default: false }, to: { type: 'string' }, ways: { type: 'string' }, write: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/levels.ts <folder of Zero Hour> --levels BH')
const count = Number(values.count), steps = Number(values.steps)
const [one, other] = values.levels.includes(',') ? values.levels.split(',').map(name => Object.keys(LEVELS).find(letter => LEVELS[letter] === name)) : values.levels
if (!one || !other || !LEVELS[one] || !LEVELS[other]) throw new Error(`--levels: two of ${Object.entries(LEVELS).map(it => it.join(' ')).join(', ')}`)
const folder = withOurMaps(game), env = places(folder), ALL = ARMIES.map(([side]) => side).join(',')
const maps = mapsOf(rulesOf(game, false).maps, count, values.maps, Number(values.seed))
if (!maps.length) throw new Error(`the game has no map for ${count}: name some, as --maps Meridian,Whitehorn (maps/ has ours)`)
const program = programOf(join(import.meta.dirname, '..'), env)
const sides = count === 2 ? (values.sides ?? ALL).split(',') : ['all'], against = (values.against ?? ALL).split(','), games = Number(values.games)
const battles = maps.flatMap((map, i) => sides.flatMap((side, j) => Array.from({ length: games }, (_, number) => (
  { map, side, his: against[((number >> 1) + i * Math.ceil(games / 2) + (games < 2 * against.length ? j : 0)) % against.length]!, number }))))

try {
  if (values.write) mkdirSync(values.write, { recursive: true })
  const done = await playAll(battles, Number(values.jobs), async ({ map, side, his, number }) => {
    // Everybody against everybody: the sides go round too, each level having the same ones.
    const who = count === 2 ? [side, his] : Array.from({ length: count }, (_, i) => against[(i >> 1) % against.length]!)
    const name = `${map.replaceAll(' ', '-')}-${side}-${number}`
    const match = { map, levels: `${one}${other}`, sides: who, seed: Number(values.seed) + (number >> 1), isSwapped: number % 2 === 1, count, steps, minutes: Number(values.minutes), cash: values.cash, words: [...values.ways ? [`ways=${values.ways}`] : [], ...values.write ? [`write=${join(resolve(values.write), `${name}.jsonl`)}`] : [], ...values.to ? ['deaths=yes'] : []] }
    const battle = await play(program, env, match, values.to && join(values.to, `${name}.txt`))
    if (values.long) console.log(`${map}, ${side}, ${number}: ${battle.winner === null ? 'nobody' : [one, other][battle.winner]} after ${battle.minutes} min (sides ${who.join(' ')}, seed ${match.seed}${match.isSwapped ? ', places changed' : ''})`)
    return battle
  })
  console.log(`\n${LEVELS[one]} against ${LEVELS[other]}, ${done.length} battles of ${count} on ${maps.length} maps. How far a number may be off by chance stands behind it: in two of three cases it is less\n`)
  const row = (name: string, all: typeof done): string[] => [name, score(all), `${share(all).is.toFixed(0)} ± ${share(all).off.toFixed(0)}`, `${ratio(all).is.toFixed(2)} ± ${ratio(all).off.toFixed(2)}`]
  const head = ['Won : lost', 'Of 100', 'Takes for 1 lost'], nations = count === 2 ? Object.entries(NATIONS).filter(([, all]) => all.every(side => sides.includes(side))) : []
  const armies = (of: 'side' | 'his', all: string[]): string[][] => ARMIES.filter(([side]) => all.includes(side)).map(([side, name]) => row(name, done.filter(it => it[of] === side)))
  if (count === 2) console.log(`${table([[`With ${LEVELS[one]}`, ...head], ...armies('side', sides), ...nations.map(([name, all]) => row(name, done.filter(it => all.includes(it.side)))), row('All', done)])}\n\n${table([[`Against ${LEVELS[other]} with`, ...head], ...armies('his', against)])}\n`)
  /** In the middle of those whose battle still went on then */
  const means = (all: typeof done, minute: number, isFirst: boolean): string => {
    const stands = all.flatMap(it => it.stands.filter(stand => stand.minute === minute && stand.isFirst === isFirst))
    return stands.length ? `${middle(stands.map(it => it.money)).toFixed(0)} + ${middle(stands.map(it => it.field)).toFixed(0)}` : ''
  }
  const has = (name: string, all: typeof done): string[] => [name, ...[10, 20].flatMap(minute => [means(all, minute, true), means(all, minute, false)])]
  if (count === 2) console.log(`In hand + what the units have cost, ${LEVELS[one]} and then ${LEVELS[other]}\n\n${table([[`With ${LEVELS[one]}`, ...[10, 20].flatMap(minute => [`Minute ${minute}`, 'the other'])], ...ARMIES.filter(([side]) => sides.includes(side)).map(([side, name]) => has(name, done.filter(it => it.side === side))), has('All', done)])}\n`)
  const fights = ['In a battle', 'seconds', 'of 100 came late', 'takes for 1 lost']
  console.log(`Fights of ${LEVELS[one]} in which 1,000 and more fell: away from home, and then in its own base\n\n${table([[`With ${LEVELS[one]}`, ...fights, ...fights], ...(count === 2 ? ARMIES : []).filter(([side]) => sides.includes(side)).map(([side, name]) => [name, ...fightsOf(done.filter(it => it.side === side), false), ...fightsOf(done.filter(it => it.side === side), true)]), ['All', ...fightsOf(done, false), ...fightsOf(done, true)]])}\n`)
  console.log(table([['Map', ...head], ...maps.map((map, i) => row(`${i + 1}`, done.filter(it => it.map === map))), row('All', done)]))
  const won = done.filter(it => it.winner === 0), lost = done.filter(it => it.winner === 1)
  console.log(`\n${one} has won ${(100 * won.length / done.length).toFixed(0)} of 100, after ${middle(won.map(it => it.minutes)).toFixed(1)} min in the middle; ${other} ${lost.length}, after ${middle(lost.map(it => it.minutes)).toFixed(1)}; undecided ${done.length - won.length - lost.length}. ${middle(done.map(it => it.ms)).toFixed(2)} ms a step`)
  console.log(`  ${one}: ${losing(done, true)}\n  ${other}: ${losing(done, false)}`)
  for (const minute of [2, 4, 6, 8, 10, 15, 20, 30]) {
    const at = (isFirst: boolean): Stand[] => done.flatMap(it => it.stands.filter(stand => stand.minute === minute && stand.isFirst === isFirst))
    const said = (all: Stand[]): string => `${all.length} alive: ${(['units', 'buildings', 'money', 'trained', 'lost', 'built', 'fallen'] as const).map(key => `${key} ${middle(all.map(it => it[key])).toFixed(0)}`).join(', ')}`
    if (at(true).length + at(false).length) console.log(`  ${String(minute).padStart(2)} min  ${one}: ${said(at(true))}\n          ${other}: ${said(at(false))}`)
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
