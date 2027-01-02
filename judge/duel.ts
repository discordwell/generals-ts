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

/** How everybody stood in a minute, and whether his level is the first one. `money` is in his hand, `field` what all his units have cost, and `worth` all that he has. */
export interface Stand { minute: number; isFirst: boolean; units: number; buildings: number; money: number; trained: number; built: number; lost: number; fallen: number; worth: number; field: number }
/** In money, units and buildings together: what the first level has taken from the other one, and lost to it */
export interface Trade { took: number; lost: number }
/** One in which soldiers for 1,000 or more fell, as the first level had it: in his own base or not, how long from the first one who fell to the last, what of his stood there then and what came afterwards (rust/losses/src/fights.rs) */
export interface Fight { isHome: boolean; seconds: number; there: number; came: number; took: number; lost: number }
/** What a player has lost and taken in money, by kinds, and how much of his soldiers fell how: rust/losses/src/lib.rs says what each word means. */
export interface Loss { isFirst: boolean; lost: Record<string, number>; taken: Record<string, number>; spent: number; alone: number; leftOver: number; few: number }
export interface Battle { winner: 0 | 1 | null; minutes: number; stands: Stand[]; trade: Trade; fights: Fight[]; losses: Loss[]; ms: number }
/** Everything that makes a battle the one that it is. `levels`: two letters. `sides`: for each place in turn. Whoever has changed places stands second, and is still the first one in what comes of it. */
export interface Match { map: string; levels: string; sides: string[]; seed: number; isSwapped: boolean; count?: number; steps: number; minutes: number; cash?: string; words?: string[] }

/** Once a number is chosen because it wins on some maps, it wins there more often than elsewhere. So the game's maps for two fall into two lists that never touch: on the open ones one tries and chooses, and the closed ones only say at the end what it is
 * worth, once for each setting. In the order of their names every second one from the sixth on is closed: the first five were all that anybody played on for a day.
 * `words`: open, closed, all, or so many of the open ones by lot, or some of all by their places in that order, as 1-15, or their names. */
export function mapsOf(maps: { name: string; players: number }[], count: number, words: string, seed: number): string[] {
  const all = maps.filter(map => map.players === count).map(map => map.name), isClosed = (i: number): boolean => count === 2 && i >= 5 && i % 2 === 1
  const open = all.filter((_, i) => !isClosed(i)), range = /^(\d+)-(\d+)$/.exec(words)
  if (words === 'all') return all
  if (words === 'open') return open
  if (words === 'closed') return all.filter((_, i) => isClosed(i))
  if (range) return all.slice(Number(range[1]) - 1, Number(range[2]))
  if (!Number(words)) return words.split(',')
  const lot = (name: string): number => [...`${seed} ${name}`].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5)
  return open.sort((a, b) => lot(a) - lot(b)).slice(0, Number(words))
}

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
    const time = /^([\d.]+) min, frame/.exec(line), m = /^ {4}(\d+) \S+ at .*: (\d+) units, (\d+) buildings, (\d+) dollars, .*built (\d+) and (\d+), lost (\d+) and (\d+), .*worth (\d+), units (\d+)$/.exec(line)
    if (time) minute = Number(time[1])
    if (!m) return []
    const [player, units, buildings, money, trained, built, lost, fallen, worth, field] = m.slice(1).map(Number) as [number, number, number, number, number, number, number, number, number, number]
    return [{ minute, isFirst: isFirst(player), units, buildings, money, trained, built, lost, fallen, worth, field }]
  })
  const trade = { took: 0, lost: 0 }
  for (const [, player, took, lost] of text.matchAll(/^TRADE (\d+) took (\d+) lost (\d+)/mg)) if (isFirst(Number(player))) { trade.took += Number(took); trade.lost += Number(lost) }
  const fights = [...text.matchAll(/^FIGHT (\d+) (home|away) at \d+ s for (\d+) s: (\d+) there, (\d+) came, took (\d+) lost (\d+)/mg)].filter(it => isFirst(Number(it[1]))).map((it): Fight => {
    const [seconds, there, came, took, lost] = it.slice(3).map(Number) as [number, number, number, number, number]
    return { isHome: it[2] === 'home', seconds, there, came, took, lost }
  })
  const losses = [...text.matchAll(/^LOSSES (.*)$/mg)].map((it, i): Loss => ({ ...JSON.parse(it[1]!) as Loss, isFirst: isFirst(i + 1) }))
  return { winner: end?.[1] ? isFirst(Number(end[1])) ? 0 : 1 : null, minutes: Number(end?.[2] ?? 0), stands, trade, fights, losses, ms: Number(end?.[3] ?? 0) }
}
/** So many at a time, and what comes of each in the order in which they stand */
export async function playAll<T>(all: T[], jobs: number, one: (it: T) => Promise<Battle>): Promise<(T & Battle)[]> {
  const done: (T & Battle)[] = []
  let next = 0
  await Promise.all(Array.from({ length: jobs }, async () => { while (next < all.length) { const at = next++; done[at] = { ...all[at]!, ...await one(all[at]!) } } }))
  return done
}

/** What 64 computers of one level cost in each step of their first five minutes on one map: their turns and their scripts together, in milliseconds of one processor */
export async function costOf(program: string, env: NodeJS.ProcessEnv, level: string, words: string[]): Promise<{ mean: number; longest: number }> {
  const steps = 30, all = ['everybody', 'count=64', 'map=Meridian', `levels=${level}`, 'seed=7', `steps=${steps}`, `last=${300 * steps}`, `every=${300 * steps}`, 'sums=no', 'plans=yes', ...words]
  const { stdout } = await promisify(execFile)(program, all, { env, maxBuffer: 1 << 28 })
  const parts = [...stdout.matchAll(/^PLANS (?:scripts|turns): ([\d.]+) ms a step.* the longest ([\d.]+)/mg)]
  return { mean: parts.reduce((sum, it) => sum + Number(it[1]), 0), longest: Math.max(...parts.map(it => Number(it[2]))) }
}

export const middle = (all: number[]): number => all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0
/** Won by the first one of how many, and by the other one, and how many nobody has won */
export function score(all: Battle[]): string {
  const [won, lost] = [0, 1].map(winner => all.filter(it => it.winner === winner).length) as [number, number], open = all.length - won - lost
  return `${won}:${lost}${open ? `, ${open} open` : ''}`
}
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
/** How one of the two loses what he loses: one by one, or together */
export function losing(all: Battle[], isFirst: boolean): string {
  const losses = all.flatMap(it => it.losses.filter(loss => loss.isFirst === isFirst)), sum = (of: (loss: Loss) => number): number => losses.reduce((a, loss) => a + of(loss), 0)
  const whole = (of: Record<string, number>): number => Object.values(of).reduce((a, b) => a + b, 0), soldiers = Math.max(1, sum(loss => loss.lost.soldiers!)), share = (part: number): string => (100 * part / soldiers).toFixed(1)
  return `of 100 of its soldiers ${share(sum(loss => loss.alone + loss.leftOver))} fell while less than a fifth of its army was within reach, and ${share(sum(loss => loss.few))} by ones and twos; all in all it takes ${(sum(loss => whole(loss.taken)) / Math.max(1, sum(loss => whole(loss.lost) + loss.spent))).toFixed(2)} for 1 lost`
}
/** Of fights at home, or away: how many in a battle, how long one lasts in the middle, which share of his soldiers came after the first one had fallen, and what they took for 1 lost */
export function fightsOf(all: Battle[], isHome: boolean): string[] {
  const fights = all.flatMap(it => it.fights).filter(it => it.isHome === isHome), sum = (key: 'there' | 'came' | 'took' | 'lost'): number => fights.reduce((sum, it) => sum + it[key], 0)
  if (!fights.length) return ['0', '', '', '']
  return [(fights.length / all.length).toFixed(1), middle(fights.map(it => it.seconds)).toFixed(0), (100 * sum('came') / Math.max(1, sum('there') + sum('came'))).toFixed(0), (sum('took') / Math.max(1, sum('lost'))).toFixed(2)]
}
/** Of 100 of all that both have at minute 10 the first one has so many, and 100 or 0 when it is over before. Who has more then wins nearly always: of 1,080 battles of Brutal against Hard 52 of 89 with .8 to 1.25 times his worth, 70 of 74 above, 65 of
 * 675 below. So it says of a change what it is worth in a third of the time of whole battles, and with fewer of them. */
export function standing(it: Battle): number {
  const [own, his] = [true, false].map(isFirst => it.stands.find(stand => stand.minute === 10 && stand.isFirst === isFirst)?.worth)
  return own !== undefined && his !== undefined ? 100 * own / Math.max(1, own + his) : it.winner === 0 ? 100 : 0
}
export function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map(row => row[i]!.length)))
  return rows.map(row => `| ${row.map((cell, i) => i ? cell.padStart(widths[i]!) : cell.padEnd(widths[i]!)).join(' | ')} |`).join('\n')
}
