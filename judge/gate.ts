/**
 * Whether a change of the computer player Brutal is a gain. Who only learns to beat Hard learns to wait for somebody who breaks himself on him, and loses to a person who does not. So five play against it, all twelve armies on both sides, with both seats:
 * Hard, Hard without the money that its scripts hand it, one that waits and comes late with all, one that presses and does not stop (rust/computer/src/ways.rs), and Medium.
 *
 *   node judge/gate.ts <folder of Zero Hour> [--ways "HOLD:5;HOLD:5,GUARDS:1"] [--base origin/main] [--games 48] [--full 24] [--seed 1] [--closed] [--costs] [--jobs 8] [--to FOLDER]
 *
 * It holds Brutal as the sources here have it against Brutal of `--base`. With `--ways` each set of numbers in place of those of ways.rs is somebody who wants to come in, and the sources as they are are what each has to beat, unless `--base` says otherwise.
 * First all of them in macro mode (docs/macro.md), `--games` against each of the five; then the best of them and the base in `--full` whole battles against each, the same ones for both. It comes in when it is better in all together and worse against
 * nobody and with none of the three nations, each by more than chance makes: GAIN and LOSS, in errors. Where the best of several was chosen in macro mode only the whole battles say so, since of many who are all alike one always looks better. It ends with 0 then, with 1 when it is worse against somebody, and with 3 when so few battles cannot tell.
 * It plays on the open maps (mapsOf in duel.ts). With `--closed`, once and when a piece is finished, it says on the others whether the gain holds where nobody has chosen by it.
 * With `--costs` it says at the end what 64 of them cost in each step of a match, beside 64 of Hard: that is what a turn of Brutal may take.
 * Foes are made of the same parts as Brutal, so a base of other sources plays against its own. Where this is a copy of a folder, name the base by its number: `--base $(git merge-base HEAD origin/main)`.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { rulesOf } from './battles-rules.ts'
import { ARMIES, type Battle, costOf, LEVELS, mapsOf, middle, NATIONS, places, play, playAll, programOf, ratio, share, table } from './duel.ts'
import { withOurMaps } from './ourmaps.ts'

/** So many times what chance makes counts as better in all together, and as worse against one of them. */
const GAIN = 2, LOSS = 1.5
const FOES = ['H', 'N', 'W', 'P', 'M']
/** Macro mode, and a whole battle as levels.ts plays it with `--steps 30` */
const MACRO = 5, WHOLE = 30

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  ways: { type: 'string' }, base: { type: 'string' }, games: { type: 'string', default: '48' }, full: { type: 'string', default: '24' }, seed: { type: 'string', default: '1' }, closed: { type: 'boolean', default: false }, costs: { type: 'boolean', default: false }, jobs: { type: 'string', default: '8' }, to: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/gate.ts <folder of Zero Hour> [--ways "HOLD:5;HOLD:8"] [--base origin/main]')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(game), env = places(folder), maps = mapsOf(rulesOf(game, false).maps, 2, values.closed ? 'closed' : 'open', 0)

/** Somebody who plays as Brutal: a program, and numbers of his own */
interface Brutal { name: string; program: string; words: string[] }
type Played = Battle & { foe: string; side: string }

/** In each pair of battles both change places. The armies go round on each side so that each meets each, and the maps beside them. */
async function against(who: Brutal, steps: number, games: number): Promise<Played[]> {
  const pairs = Math.ceil(games / 2)
  const all = FOES.flatMap((foe, i) => Array.from({ length: 2 * pairs }, (_, number) => ({ foe, pair: number >> 1, side: ARMIES[(number >> 1) % ARMIES.length]![0], isSwapped: number % 2 === 1, at: (number >> 1) + i * pairs })))
  return playAll(all, Number(values.jobs), ({ foe, pair, side, isSwapped, at }) => {
    const round = Math.floor(pair / ARMIES.length), his = ARMIES[(5 * pair + 1 + 2 * round) % ARMIES.length]![0], map = maps[at % maps.length]!
    return play(who.program, env, { map, levels: `B${foe}`, sides: [side, his], seed: Number(values.seed) + at, isSwapped, steps, minutes: 60, words: who.words }, values.to && join(values.to, `${who.name}-${steps}-${foe}-${pair}${isSwapped ? 'b' : 'a'}.txt`.replaceAll(/[^\w.-]/g, '_')))
  })
}
/** Who is meant: one of the five, or those with these armies, or all */
type Which = (it: Played) => boolean
/** So much better in points of 100, and how far that may be off. Both have played the same battles, in the same order, so each is held against its own: what the armies and the map make of it falls out. */
function gain(base: Played[], now: Played[], which: Which = () => true): { is: number; off: number } {
  const won = (it: Played): number => it.winner === 0 ? 100 : 0
  const each = now.map((it, i) => won(it) - won(base[i]!)).filter((_, i) => which(now[i]!)), is = middle(each)
  return { is, off: Math.sqrt(Math.max(middle(each.map(it => (it - is) ** 2)), 1e4 / (each.length + 2)) / Math.max(1, each.length - 1)) }
}
const said = ({ is, off }: { is: number; off: number }, digits = 0): string => `${is.toFixed(digits)} ± ${off.toFixed(digits)}`
function show(title: string, base: Played[], all: [Brutal, Played[]][]): void {
  const row = (name: string, which: Which): string[] => [name, said(share(base.filter(which))), ...all.flatMap(([, now]) => [said(share(now.filter(which))), `${gain(base, now, which).is > 0 ? '+' : ''}${said(gain(base, now, which))}`])]
  const trades = ['Takes for 1 lost', said(ratio(base), 2), ...all.flatMap(([, now]) => [said(ratio(now), 2), ''])]
  console.log(`\n${title}: won of 100, and how much better than the base\n\n${table([['Against', 'Base', ...all.flatMap(([who]) => [who.name, 'Better'])], ...FOES.map(foe => row(LEVELS[foe]!, it => it.foe === foe)), ...Object.entries(NATIONS).filter(([, sides]) => base.some(it => sides.includes(it.side))).map(([name, sides]) => row(name, it => sides.includes(it.side))), row('All', () => true), trades])}`)
}
/** Against whom, and with which armies, it is worse by more than chance makes */
function losses(base: Played[], now: Played[]): string[] {
  const all: [name: string, which: Which][] = [...FOES.map((foe): [string, Which] => [`against ${LEVELS[foe]!}`, it => it.foe === foe]), ...Object.entries(NATIONS).map(([name, sides]): [string, Which] => [`with ${name.replace('The', 'the')}`, it => sides.includes(it.side)])]
  return all.filter(([, which]) => now.some(which)).filter(([, which]) => { const it = gain(base, now, which); return it.is < -LOSS * it.off }).map(([name]) => name)
}

const beside = mkdtempSync(join(tmpdir(), 'gate-'))
try {
  const here = programOf(root, env), ref = values.base ?? (values.ways === undefined ? 'origin/main' : undefined)
  let base: Brutal = { name: 'base', program: here, words: [] }
  if (ref) {
    execFileSync('git', ['-C', root, 'worktree', 'add', '-q', '--detach', join(beside, 'base'), ref], { stdio: 'inherit' })
    base = { ...base, program: programOf(join(beside, 'base'), env) }
  }
  const wanted: Brutal[] = values.ways === undefined ? [{ name: 'here', program: here, words: [] }] : values.ways.split(';').filter(ways => ways).map(ways => ({ name: ways, program: here, words: [`ways=${ways}`] }))
  const before = await against(base, MACRO, Number(values.games)), tried: [Brutal, Played[]][] = []
  for (const who of wanted) tried.push([who, await against(who, MACRO, Number(values.games))])
  show(`MACRO MODE, ${values.games} against each`, before, tried)
  // Who has lost against somebody comes behind all who have not.
  const order = ([, now]: [Brutal, Played[]]): number => gain(before, now).is - 1000 * losses(before, now).length
  const [best, quick] = tried.reduce((best, it) => order(it) > order(best) ? it : best)
  let [all, now] = [before, quick]
  if (Number(values.full)) {
    const [whole, his] = [await against(base, WHOLE, Number(values.full)), await against(best, WHOLE, Number(values.full))]
    show(`WHOLE BATTLES, ${values.full} against each`, whole, [[best, his]]);
    [all, now] = [[...before, ...whole], [...quick, ...his]]
    show('BOTH TOGETHER', all, [[best, now]])
    if (tried.length > 1) [all, now] = [whole, his]
  }
  if (values.costs) {
    const [hard, was, is] = await Promise.all([costOf(here, env, 'H', []), costOf(base.program, env, 'B', base.words), costOf(best.program, env, 'B', best.words)])
    const said = ({ mean, longest }: typeof hard): string => `${mean.toFixed(2)} ms a step, the longest ${longest.toFixed(1)}`
    console.log(`\nWHAT 64 OF THEM COST: hard ${said(hard)}; base ${said(was)}; ${best.name} ${said(is)}`)
  }
  const worse = losses(all, now), better = gain(all, now), isBetter = better.is > GAIN * better.off
  console.log(worse.length ? `\n${best.name} DOES NOT COME IN: it is worse ${worse.join(', ')}` : isBetter ? `\n${best.name} COMES IN: ${said(better)} points of 100 better, and nowhere worse`
    : `\n${best.name}: NOBODY CAN TELL, ${said(better)} points of 100. More battles say more: --games and --full`)
  process.exitCode = worse.length ? 1 : isBetter ? 0 : 3
} finally {
  rmSync(beside, { recursive: true, force: true })
  execFileSync('git', ['-C', root, 'worktree', 'prune'])
  rmSync(folder, { recursive: true, force: true })
}
