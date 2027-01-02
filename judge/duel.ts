/** Battles of computer players in the Rust engine, natively and by the rules Optimized: playing them side by side, and counting them. judge/levels.ts holds two levels against each other with it, and judge/gate.ts asks whether a change of Brutal is a gain. */
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

/** By the letters that the program knows them by (rust/start/src/everybody.rs). The last three are in no menu and there to be measured by: made of the same parts as Brutal, with no more money and no more sight, one waits and one presses. */
export const LEVELS: Record<string, string> = { E: 'easy', M: 'medium', H: 'hard', B: 'brutal', N: 'hard without gifts', W: 'waits', P: 'presses' }
/** By their numbers in the rules, each nation's four together */
export const ARMIES: [side: string, name: string][] = [
  ['2', 'America'], ['5', 'Superweapon General'], ['6', 'Laser General'], ['7', 'Air Force General'], ['3', 'China'], ['8', 'Tank General'], ['9', 'Infantry General'], ['10', 'Nuclear General'],
  ['4', 'GLA'], ['11', 'Toxin General'], ['12', 'Demolition General'], ['13', 'Stealth General'],
]
export const NATIONS: Record<string, string[]> = { 'The four of America': ['2', '5', '6', '7'], 'The four of China': ['3', '8', '9', '10'], 'The four of the GLA': ['4', '11', '12', '13'] }

/** How everybody stood in a minute, and whether his level is the first one. `money` is in his hand, and `field` what all his units have cost. */
export interface Stand { minute: number; isFirst: boolean; units: number; buildings: number; money: number; trained: number; built: number; lost: number; fallen: number; field: number }
/** In money, units and buildings together: what the first level has taken from the other one, and lost to it */
export interface Trade { took: number; lost: number }
/** One in which soldiers for 1,000 or more fell, as the first level had it: in his own base or not, how long from the first one who fell to the last, what of his stood there then and what came afterwards (rust/losses/src/fights.rs) */
export interface Fight { isHome: boolean; seconds: number; there: number; came: number; took: number; lost: number }
export interface Battle { winner: 0 | 1 | null; minutes: number; stands: Stand[]; trade: Trade; fights: Fight[]; ms: number }
/** Everything that makes a battle the one that it is. `levels`: two letters. `sides`: for each place in turn. Whoever has changed places stands second, and is still the first one in what comes of it. */
export interface Match { map: string; levels: string; sides: string[]; seed: number; isSwapped: boolean; count?: number; steps: number; minutes: number; cash?: string; words?: string[] }

/** The folder of Zero Hour may have Generals in it. */
export function places(folder: string): NodeJS.ProcessEnv {
  const first = join(folder, 'ZH_Generals')
  return { ...process.env, FAST: '1', ZEROHOUR: folder, GENERALS: existsSync(first) ? first : '' }
}
/** The program `start` as the sources below `root` say it */
export const programOf = (root: string, env: NodeJS.ProcessEnv): string => execFileSync(resolve(root, 'rust/x'), ['run', 'start', 'where'], { env, encoding: 'utf8' }).trim()

/** `to`: a file for all that the program says */
export async function play(program: string, env: NodeJS.ProcessEnv, match: Match, to?: string): Promise<Battle> {
  const { map, levels, sides, seed, isSwapped, count = 2, steps, minutes, cash = '10000' } = match
  const pair = <T>(all: T[]): T[] => isSwapped ? [all[1]!, all[0]!] : all
  const words = ['everybody', `count=${count}`, `map=${map}`, `levels=${pair([...levels]).join('')}`, `sides=${(count === 2 ? pair(sides) : sides).join(',')}`, ...count === 2 ? ['places=0,1'] : [], `seed=${seed}`, `cash=${cash}`, `steps=${steps}`, `last=${minutes * 60 * steps}`, `every=${60 * steps}`, 'long=yes', 'sums=no', 'losses=yes', ...match.words ?? []]
  const text = await promisify(execFile)(program, words, { env, maxBuffer: 1 << 28 }).then(({ stdout }) => stdout, (error: { stdout?: string; stderr?: string }) => `${error.stdout ?? ''}\n${error.stderr ?? String(error)}`)
  if (to) { mkdirSync(resolve(to, '..'), { recursive: true }); writeFileSync(to, `${words.join(' ')}\n${text}`) }
  const end = /^END (?:(\d+) \(\S+\) has won|nobody has won, \d+ are alive) after ([\d.]+) min; ([\d.]+) ms/m.exec(text)
  if (!end) console.log(`STOPPED: ${words.join(' ')}: ${text.slice(Math.max(0, text.indexOf('panicked at'))).split('\n').slice(0, 3).join(' ').slice(0, 600)}`)
  const isFirst = (player: number): boolean => player % 2 === (isSwapped ? 0 : 1)
  let minute = 0
  const stands = text.split('\n').flatMap((line): Stand[] => {
    const time = /^([\d.]+) min, frame/.exec(line), m = /^ {4}(\d+) \S+ at .*: (\d+) units, (\d+) buildings, (\d+) dollars, .*built (\d+) and (\d+), lost (\d+) and (\d+), .*units (\d+)$/.exec(line)
    if (time) minute = Number(time[1])
    if (!m) return []
    const [player, units, buildings, money, trained, built, lost, fallen, field] = m.slice(1).map(Number) as [number, number, number, number, number, number, number, number, number]
    return [{ minute, isFirst: isFirst(player), units, buildings, money, trained, built, lost, fallen, field }]
  })
  const trade = { took: 0, lost: 0 }
  for (const [, player, took, lost] of text.matchAll(/^TRADE (\d+) took (\d+) lost (\d+)/mg)) if (isFirst(Number(player))) { trade.took += Number(took); trade.lost += Number(lost) }
  const fights = [...text.matchAll(/^FIGHT (\d+) (home|away) at \d+ s for (\d+) s: (\d+) there, (\d+) came, took (\d+) lost (\d+)/mg)].filter(it => isFirst(Number(it[1]))).map((it): Fight => {
    const [seconds, there, came, took, lost] = it.slice(3).map(Number) as [number, number, number, number, number]
    return { isHome: it[2] === 'home', seconds, there, came, took, lost }
  })
  return { winner: end?.[1] ? isFirst(Number(end[1])) ? 0 : 1 : null, minutes: Number(end?.[2] ?? 0), stands, trade, fights, ms: Number(end?.[3] ?? 0) }
}
/** So many at a time, and what comes of each in the order in which they stand */
export async function playAll<T>(all: T[], jobs: number, one: (it: T) => Promise<Battle>): Promise<(T & Battle)[]> {
  const done: (T & Battle)[] = []
  let next = 0
  await Promise.all(Array.from({ length: jobs }, async () => { while (next < all.length) { const at = next++; done[at] = { ...all[at]!, ...await one(all[at]!) } } }))
  return done
}

export const middle = (all: number[]): number => all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0
/** Won by the first one of how many, and by the other one */
export const score = (all: Battle[]): string => `${all.filter(it => it.winner === 0).length}:${all.filter(it => it.winner === 1).length}`
/** How many of 100 the first one has won, and how far that may be off by chance: in two of three cases it is less. Who has won none of six may still win one of eight. */
export function share(all: Battle[]): { is: number; off: number } {
  const is = all.filter(it => it.winner === 0).length / Math.max(1, all.length)
  return { is: 100 * is, off: 100 * Math.sqrt(Math.max(is * (1 - is), 1 / (all.length + 2)) / Math.max(1, all.length)) }
}
/** What the first one has taken for 1 lost, and how far that may be off */
export function ratio(all: Battle[]): { is: number; off: number } {
  const sum = (of: (trade: Trade) => number): number => all.reduce((sum, it) => sum + of(it.trade), 0), lost = Math.max(1, sum(it => it.lost)), is = sum(it => it.took) / lost
  return { is, off: Math.sqrt(sum(it => (it.took - is * it.lost) ** 2)) / lost }
}
/** Of fights at home, or away: how many in a battle, how long one lasts in the middle, which share of his soldiers came after the first one had fallen, and what they took for 1 lost */
export function fightsOf(all: Battle[], isHome: boolean): string[] {
  const fights = all.flatMap(it => it.fights).filter(it => it.isHome === isHome), sum = (key: 'there' | 'came' | 'took' | 'lost'): number => fights.reduce((sum, it) => sum + it[key], 0)
  if (!fights.length) return ['0', '', '', '']
  return [(fights.length / all.length).toFixed(1), middle(fights.map(it => it.seconds)).toFixed(0), (100 * sum('came') / Math.max(1, sum('there') + sum('came'))).toFixed(0), (sum('took') / Math.max(1, sum('lost'))).toFixed(2)]
}
export function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map(row => row[i]!.length)))
  return rows.map(row => `| ${row.map((cell, i) => i ? cell.padStart(widths[i]!) : cell.padEnd(widths[i]!)).join(' | ')} |`).join('\n')
}
