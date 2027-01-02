/**
 * Whether a change of the computer player Brutal is a gain. Who only learns to beat Hard learns to wait for somebody who breaks himself on him, and loses to a person who does not. So five play against it, all twelve armies on both sides, with both seats:
 * Hard, Hard without the money that its scripts hand it, one that waits and comes late with all, one that presses and does not stop (rust/computer/src/ways.rs), and Medium.
 *
 *   node judge/gate.ts <folder of Zero Hour> [--ways "HOLD:5;HOLD:5,GUARDS:1"] [--both WAYS] [--base origin/main] [--early 48] [--full 48] [--seed 1] [--closed] [--costs] [--jobs 8] [--to FOLDER]
 *
 * It holds Brutal as the sources here have it against Brutal of `--base`. With `--ways` each set of numbers in place of those of ways.rs is somebody who wants to come in, and the sources as they are are what each has to beat, unless `--base` says otherwise. What `--both` says of numbers is so for the base too: that asks what one more is worth on top of a setting.
 * Of several the best is chosen by how much of all that stands is theirs at minute 10 (standing in duel.ts), in `--early` battles of ten minutes against each of the five. Then it and the base play `--full` whole battles against each, the same ones for both. It
 * comes in when it is better in all together and worse against nobody and with none of the three nations, each by more than chance makes: GAIN and LOSS, in errors. Only the whole battles say so, since of many who are all alike one always looks better. It
 * ends with 0 then, with 1 when it is worse against somebody, and with 3 when so few battles cannot tell. With `--full 0` it ends behind the first ones.
 * Macro mode (docs/macro.md) is not asked any more: of a setting that held and mended it said -8 +- 6 against Hard where whole battles said +19 +- 8.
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
import { ARMIES, type Battle, costOf, LEVELS, mapsOf, middle, NATIONS, places, play, playAll, programOf, ratio, standing, table } from './duel.ts'
import { withOurMaps } from './ourmaps.ts'

/** So many times what chance makes counts as better in all together, and as worse against one of them. */
const GAIN = 2, LOSS = 1.5
const FOES = ['H', 'N', 'W', 'P', 'M']
/** Minutes of a battle that is played to its end, and of one that is asked only how it stands at minute 10 */
const WHOLE = 60, EARLY = 10

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  ways: { type: 'string' }, both: { type: 'string', default: '' }, base: { type: 'string' }, early: { type: 'string', default: '48' }, full: { type: 'string', default: '48' }, seed: { type: 'string', default: '1' }, closed: { type: 'boolean', default: false }, costs: { type: 'boolean', default: false }, jobs: { type: 'string', default: '8' }, to: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/gate.ts <folder of Zero Hour> [--ways "HOLD:5;HOLD:8"] [--base origin/main]')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(game), env = places(folder), maps = mapsOf(rulesOf(game, false).maps, 2, values.closed ? 'closed' : 'open', 0)

/** Somebody who plays as Brutal: a program, and numbers of his own */
interface Brutal { name: string; program: string; words: string[] }
type Played = Battle & { foe: string; side: string }

/** In each pair of battles both change places. The armies go round on each side so that each meets each, and the maps beside them. */
async function against(who: Brutal, minutes: number, games: number): Promise<Played[]> {
  const pairs = Math.ceil(games / 2)
  const all = FOES.flatMap((foe, i) => Array.from({ length: 2 * pairs }, (_, number) => ({ foe, pair: number >> 1, side: ARMIES[(number >> 1) % ARMIES.length]![0], isSwapped: number % 2 === 1, at: (number >> 1) + i * pairs })))
  return playAll(all, Number(values.jobs), ({ foe, pair, side, isSwapped, at }) => {
    const round = Math.floor(pair / ARMIES.length), his = ARMIES[(5 * pair + 1 + 2 * round) % ARMIES.length]![0], map = maps[at % maps.length]!
    return play(who.program, env, { map, levels: `B${foe}`, sides: [side, his], seed: Number(values.seed) + at, isSwapped, steps: 30, minutes, words: who.words }, values.to && join(values.to, `${who.name}-${minutes}-${foe}-${pair}${isSwapped ? 'b' : 'a'}.txt`.replaceAll(/[^\w.-]/g, '_')))
  })
}
/** Who is meant: one of the five, or those with these armies, or all */
type Which = (it: Played) => boolean
/** What is counted of a battle, of 100 */
type Counts = (it: Played) => number
const won: Counts = it => it.winner === 0 ? 100 : 0
interface Mean { is: number; off: number }
/** The middle of some numbers and how far it may be off by chance: in two of three cases it is less. Where all are alike something may still have been missed. */
function mean(each: number[]): Mean {
  const is = middle(each)
  return { is, off: Math.sqrt(Math.max(middle(each.map(it => (it - is) ** 2)), 1e3 / (each.length + 2)) / Math.max(1, each.length - 1)) }
}
const of = (all: Played[], counts: Counts, which: Which): Mean => mean(all.filter(which).map(counts))
/** So much better. Both have played the same battles, in the same order, so each is held against its own: what the armies and the map make of it falls out. */
const gain = (base: Played[], now: Played[], counts: Counts, which: Which = () => true): Mean => mean(now.map((it, i) => counts(it) - counts(base[i]!)).filter((_, i) => which(now[i]!)))

const said = ({ is, off }: Mean, digits = 0): string => `${is.toFixed(digits)} ± ${off.toFixed(digits)}`
const GROUPS: [name: string, which: Which][] = [...FOES.map((foe): [string, Which] => [`against ${LEVELS[foe]!}`, it => it.foe === foe]), ...Object.entries(NATIONS).map(([name, sides]): [string, Which] => [`with ${name.replace('The', 'the')}`, it => sides.includes(it.side)])]
function show(title: string, base: Played[], all: [Brutal, Played[]][], counts: Counts): void {
  const digits = counts === won ? 0 : 1
  const row = (name: string, which: Which, counts_ = counts, digits_ = digits): string[] => [name, said(of(base, counts_, which), digits_), ...all.flatMap(([, now]) => { const it = gain(base, now, counts_, which); return [said(of(now, counts_, which), digits_), `${it.is > 0 ? '+' : ''}${said(it, digits_)}`] })]
  const rest = [...counts === won ? [row('Stands at minute 10', () => true, standing, 1)] : [], ['Takes for 1 lost', said(ratio(base), 2), ...all.flatMap(([, now]) => [said(ratio(now), 2), ''])]]
  console.log(`\n${title}\n\n${table([['Brutal', 'Base', ...all.flatMap(([who]) => [who.name, 'Better'])], ...GROUPS.filter(([, which]) => base.some(which)).map(([name, which]) => row(name, which)), row('All', () => true), ...rest])}`)
}
/** Against whom, and with which armies, it is worse by more than chance makes */
const losses = (base: Played[], now: Played[], counts: Counts): string[] =>
  GROUPS.filter(([, which]) => now.some(which)).filter(([, which]) => { const it = gain(base, now, counts, which); return it.is < -LOSS * it.off }).map(([name]) => name)

const beside = mkdtempSync(join(tmpdir(), 'gate-'))
try {
  const here = programOf(root, env), ref = values.base ?? (values.ways === undefined ? 'origin/main' : undefined)
  let base: Brutal = { name: 'base', program: here, words: values.both ? [`ways=${values.both}`] : [] }
  if (ref) {
    execFileSync('git', ['-C', root, 'worktree', 'add', '-q', '--detach', join(beside, 'base'), ref], { stdio: 'inherit' })
    base = { ...base, program: programOf(join(beside, 'base'), env) }
  }
  const wanted: Brutal[] = values.ways === undefined ? [{ name: 'here', program: here, words: base.words }] : values.ways.split(';').filter(ways => ways).map(ways => ({ name: ways, program: here, words: [`ways=${[values.both, ways].filter(it => it).join(',')}`] }))
  const full = Number(values.full)
  let best = wanted[0]!, counts: Counts = won, before: Played[] = [], now: Played[] = []
  if (wanted.length > 1 || !full) {
    counts = standing
    before = await against(base, EARLY, Number(values.early))
    const tried: [Brutal, Played[]][] = []
    for (const who of wanted) tried.push([who, await against(who, EARLY, Number(values.early))])
    show(`TEN MINUTES, ${values.early} against each: of 100 of all that stands then so many are its own`, before, tried, standing)
    // Who has lost against somebody comes behind all who have not.
    const order = ([, now]: [Brutal, Played[]]): number => gain(before, now, standing).is - 1000 * losses(before, now, standing).length;
    [best, now] = tried.reduce((best, it) => order(it) > order(best) ? it : best)
  }
  if (full) {
    counts = won;
    [before, now] = [await against(base, WHOLE, full), await against(best, WHOLE, full)]
    show(`WHOLE BATTLES, ${full} against each: won of 100`, before, [[best, now]], won)
  }
  if (values.costs) {
    const [hard, was, is] = await Promise.all([costOf(here, env, 'H', []), costOf(base.program, env, 'B', base.words), costOf(best.program, env, 'B', best.words)])
    const said = ({ mean, longest }: typeof hard): string => `${mean.toFixed(2)} ms a step, the longest ${longest.toFixed(1)}`
    console.log(`\nWHAT 64 OF THEM COST: hard ${said(hard)}; base ${said(was)}; ${best.name} ${said(is)}`)
  }
  const worse = losses(before, now, counts), better = gain(before, now, counts), isBetter = better.is > GAIN * better.off, points = `${said(better, 1)} of 100 ${full ? 'won' : 'at minute 10'}`
  console.log(worse.length ? `\n${best.name} DOES NOT COME IN: it is worse ${worse.join(', ')}; in all ${points}` : isBetter ? `\n${best.name} ${full ? 'COMES IN' : 'IS WORTH WHOLE BATTLES'}: ${points}, and nowhere worse` : `\n${best.name}: NOBODY CAN TELL, ${points}. More battles say more: --early and --full`)
  process.exitCode = worse.length ? 1 : isBetter ? 0 : 3
} finally {
  rmSync(beside, { recursive: true, force: true })
  execFileSync('git', ['-C', root, 'worktree', 'prune'])
  rmSync(folder, { recursive: true, force: true })
}
