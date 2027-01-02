/**
 * Which level of the computer players is the better one: many battles in the Rust engine, natively, by the rules Optimized, and a table of who has won.
 *
 *   node judge/levels.ts <folder of Zero Hour, with Generals in ZH_Generals> --levels BH [--maps 5] [--sides 2,3,4] [--against 2,3,4] [--games 10] [--count 2] [--minutes 60] [--steps 60] [--jobs 8] [--cash 10000] [--seed 1] [--long] [--to FOLDER] [--ways NAME:1,OTHER:0.5]
 *
 * The first letter plays against the second one (E, M, H, and B for Brutal). Each side of `--sides` plays so many games on each map, against those of `--against` in turn, and every second game both change places. With `--count 16` they take turns on the
 * places of a map for so many, everybody against everybody, and the one who is left at the end has won for his level. Who has not won when the time is over has not won.
 * `--ways` sets numbers of rust/computer/src/ways.rs, by which Brutal plays, for whoever tries others.
 * `--maps 5` are the first five maps for so many players in the order of their names, or `--maps "NAME,NAME"`. Sides are those of the rules, 2 to 13: USA, China, GLA and their generals.
 */
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { rulesOf } from './battles-rules.ts'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  levels: { type: 'string', default: 'BH' }, maps: { type: 'string', default: '5' }, sides: { type: 'string', default: '2,3,4' }, against: { type: 'string', default: '2,3,4' }, games: { type: 'string', default: '10' }, count: { type: 'string', default: '2' },
  minutes: { type: 'string', default: '60' }, steps: { type: 'string', default: '60' }, jobs: { type: 'string', default: '8' }, cash: { type: 'string', default: '10000' }, seed: { type: 'string', default: '1' }, long: { type: 'boolean', default: false }, to: { type: 'string' }, ways: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/levels.ts <folder of Zero Hour> --levels BH')
const count = Number(values.count), steps = Number(values.steps), [one, other] = values.levels as unknown as [string, string]
const folder = withOurMaps(game), first = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: '1', ZEROHOUR: folder, GENERALS: existsSync(first) ? first : '' }
const wanted = Number(values.maps), maps = wanted ? rulesOf(game, false).maps.filter(map => map.players === count).slice(0, wanted).map(map => map.name) : values.maps.split(',')
if (!maps.length) throw new Error(`the game has no map for ${count}: name some, as --maps Meridian,Whitehorn (maps/ has ours)`)
const program = execFileSync(resolve(import.meta.dirname, '../rust/x'), ['run', 'start', 'where'], { env, encoding: 'utf8' }).trim()
const sides = values.sides.split(','), against = values.against.split(',')

/** How everybody stood in a minute, and whether his level is the first one */
interface Stand { minute: number; isFirst: boolean; units: number; buildings: number; money: number; trained: number; built: number; lost: number; fallen: number }
interface Battle { map: string; side: string; winner: 0 | 1 | null; minutes: number; stands: Stand[]; ms: number }
const battles: { map: string; side: string; number: number }[] = maps.flatMap(map => sides.flatMap(side => Array.from({ length: Number(values.games) }, (_, number) => ({ map, side, number }))))

async function play({ map, side, number }: typeof battles[number]): Promise<Battle> {
  const isSwapped = number % 2 === 1, his = count === 2 ? against[(number >> 1) % against.length]! : against.join(','), pair = <T>(a: T, b: T): T[] => isSwapped ? [b, a] : [a, b]
  // Everybody against everybody: the sides go round too, each level having the same ones.
  const who = count === 2 ? pair(side, his) : Array.from({ length: count }, (_, i) => against[(i >> 1) % against.length]!)
  const words = ['everybody', `count=${count}`, `map=${map}`, `levels=${pair(one, other).join('')}`, `sides=${who.join(',')}`, ...count === 2 ? ['places=0,1'] : [], `seed=${Number(values.seed) + (number >> 1)}`, `cash=${values.cash}`, `steps=${steps}`, `last=${Number(values.minutes) * 60 * steps}`, `every=${60 * steps}`, 'long=yes', 'sums=no', ...values.ways ? [`ways=${values.ways}`] : [], ...values.to ? ['deaths=yes'] : []]
  const name = `${map.replaceAll(' ', '-')}-${side}-${number}`
  const text = await promisify(execFile)(program, words, { env, maxBuffer: 1 << 28 }).then(({ stdout }) => stdout, (error: { stdout?: string; stderr?: string }) => `${error.stdout ?? ''}\n${error.stderr ?? String(error)}`)
  if (values.to) { mkdirSync(values.to, { recursive: true }); writeFileSync(join(values.to, `${name}.txt`), `${words.join(' ')}\n${text}`) }
  const end = /^END (?:(\d+) \(\S+\) has won|nobody has won, \d+ are alive) after ([\d.]+) min; ([\d.]+) ms/m.exec(text)
  if (!end) console.log(`${name} STOPPED: ${text.slice(Math.max(0, text.indexOf('panicked at'))).split('\n').slice(0, 3).join(' ').slice(0, 600)}`)
  const isFirst = (player: number): boolean => player % 2 === (isSwapped ? 0 : 1)
  let minute = 0
  const stands = text.split('\n').flatMap((line): Stand[] => {
    const time = /^([\d.]+) min, frame/.exec(line), m = /^ {4}(\d+) \S+ at .*: (\d+) units, (\d+) buildings, (\d+) dollars, .*built (\d+) and (\d+), lost (\d+) and (\d+)/.exec(line)
    if (time) minute = Number(time[1])
    if (!m) return []
    const [player, units, buildings, money, trained, built, lost, fallen] = m.slice(1).map(Number) as [number, number, number, number, number, number, number, number]
    return [{ minute, isFirst: isFirst(player), units, buildings, money, trained, built, lost, fallen }]
  })
  const winner = end?.[1] ? isFirst(Number(end[1])) ? 0 : 1 : null
  if (values.long) console.log(`${name}: ${winner === null ? 'nobody' : values.levels[winner]} after ${end?.[2]} min (sides ${who.join(' ')}, seed ${Number(values.seed) + (number >> 1)}${isSwapped ? ', places changed' : ''})`)
  return { map, side, winner, minutes: Number(end?.[2] ?? 0), stands, ms: Number(end?.[3] ?? 0) }
}
const middle = (all: number[]): number => all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0
/** Won by the first one of how many, and by the other one */
const score = (all: Battle[]): string => `${all.filter(it => it.winner === 0).length}:${all.filter(it => it.winner === 1).length}`
function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map(row => row[i]!.length)))
  return rows.map(row => `| ${row.map((cell, i) => i ? cell.padStart(widths[i]!) : cell.padEnd(widths[i]!)).join(' | ')} |`).join('\n')
}

try {
  const waiting = [...battles], done: Battle[] = []
  await Promise.all(Array.from({ length: Number(values.jobs) }, async () => { for (let next = waiting.shift(); next; next = waiting.shift()) done.push(await play(next)) }))
  const NAMES: Record<string, string> = { 2: 'USA', 3: 'China', 4: 'GLA' }
  console.log(`\n${one} against ${other}, ${done.length} battles of ${count}: won by ${one} : by ${other}, each ${values.games} games\n`)
  const row = (name: string, of: (battle: Battle) => boolean): string[] => [name, ...sides.map(side => score(done.filter(it => of(it) && it.side === side))), score(done.filter(of))]
  console.log(table([['Map', ...sides.map(side => NAMES[side] ?? side), 'All'], ...maps.map((map, i) => row(`${i + 1}`, it => it.map === map)), row('All', () => true)]))
  const won = done.filter(it => it.winner === 0), lost = done.filter(it => it.winner === 1)
  console.log(`\n${one} has won ${(100 * won.length / done.length).toFixed(0)} of 100, after ${middle(won.map(it => it.minutes)).toFixed(1)} min in the middle; ${other} ${lost.length}, after ${middle(lost.map(it => it.minutes)).toFixed(1)}; undecided ${done.length - won.length - lost.length}. ${middle(done.map(it => it.ms)).toFixed(2)} ms a step`)
  for (const minute of [2, 4, 6, 8, 10, 15, 20, 30]) {
    const at = (isFirst: boolean): Stand[] => done.flatMap(it => it.stands.filter(stand => stand.minute === minute && stand.isFirst === isFirst))
    const said = (all: Stand[]): string => `${all.length} alive: ${(['units', 'buildings', 'money', 'trained', 'lost', 'built', 'fallen'] as const).map(key => `${key} ${middle(all.map(it => it[key])).toFixed(0)}`).join(', ')}`
    if (at(true).length + at(false).length) console.log(`  ${String(minute).padStart(2)} min  ${one}: ${said(at(true))}\n          ${other}: ${said(at(false))}`)
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
