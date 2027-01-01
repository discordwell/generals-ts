/**
 * Two halves of the same battles beside each other, as judge/rustbattle.ts --keep has left them: who wins and when, and where what the players have done differs by more than chance.
 *
 *   node judge/hardtable.ts DIR [--one ts] [--two rust] [--battles 0-19] [--at 5,10,15,20,30] [--kinds 40] [--each]
 *
 * The two halves have the same battles, so each player is held against himself: t is the mean difference divided by its own error. Some hundred kinds are looked at, and one of a hundred is above 2.6 by chance alone.
 * --each: a line for each battle, until which minute it was the same in both, and how it ended.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Fact, Scripts } from './battlefacts.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  one: { type: 'string', default: 'ts' }, two: { type: 'string', default: 'rust' }, battles: { type: 'string' }, at: { type: 'string', default: '5,10,15,20,30' }, kinds: { type: 'string', default: '40' }, each: { type: 'boolean', default: false },
} })
const keep = positionals[0] ?? (() => { throw new Error('usage: node judge/hardtable.ts DIR') })()

interface Battle { head: string; draws: Map<number, string[]>; minutes: Map<number, { facts: Fact[]; scripts: Scripts | null; text: string }>; frame: number; winner: Fact | null }
function read(path: string): Battle {
  const lines = readFileSync(path, 'utf8').split('\n'), minutes: Battle['minutes'] = new Map()
  const at = (frame: number): { facts: Fact[]; scripts: Scripts | null; text: string } => {
    const it = minutes.get(frame) ?? { facts: [], scripts: null, text: '' }
    minutes.set(frame, it)
    return it
  }
  let over = { frame: 0, alive: [] as number[] }
  const draws = new Map<number, string[]>()
  for (const line of lines) {
    if (line.startsWith('facts ')) {
      const fact = JSON.parse(line.slice(6)) as Fact, it = at(fact.frame)
      it.facts.push(fact)
      it.text += line
    } else if (line.startsWith('scripts ')) {
      const scripts = JSON.parse(line.slice(8)) as Scripts, it = at(scripts.frame)
      it.scripts = scripts
      it.text += line
    } else if (line.startsWith('x ')) draws.set(Number(line.split(' ')[1]), line.split(' ').slice(2))
    else if (line.startsWith('over ')) over = JSON.parse(line.slice(5)) as typeof over
  }
  const last = [...minutes.values()].at(-1)
  return { head: lines[0]!.slice(2), draws, minutes, frame: over.frame, winner: over.alive.length === 1 ? last?.facts.find(it => it.player === over.alive[0]) ?? null : null }
}
const [from, to = from] = (values.battles ?? '0-99999').split('-').map(Number) as [number, number?]
const numbers = readdirSync(join(keep, values.one)).filter(name => name.endsWith('.txt')).map(name => Number(name.slice(0, -4))).filter(n => n >= from && n <= to && existsSync(join(keep, values.two, `${n}.txt`))).sort((a, b) => a - b)
const pairs = numbers.map(n => ({ n, one: read(join(keep, values.one, `${n}.txt`)), two: read(join(keep, values.two, `${n}.txt`)) }))
const mean = (all: number[]): number => all.reduce((sum, n) => sum + n, 0) / Math.max(1, all.length)

/** The last minute that is the same, letter for letter */
const sameUntil = (one: Battle, two: Battle): number => {
  let last = 0
  for (const [frame, { text }] of one.minutes) {
    if (two.minutes.get(frame)?.text !== text) return last / 1800
    last = frame
  }
  return last / 1800
}
/** The first seconds in which somebody stands elsewhere, and in which one of the two has drawn more random numbers */
const partsAt = (one: Battle, two: Battle): string => {
  const [count, sum] = [0, 1].map(i => [...one.draws].find(([frame, words]) => words[i] !== undefined && two.draws.get(frame)?.[i] !== words[i])?.[0])
  return sum || count ? ` (things part before ${sum ?? '-'}, random numbers before ${count ?? '-'})` : ''
}
const ends = (it: Battle): string => `${it.winner ? `${it.winner.side} (${it.winner.player})` : 'nobody'} at ${(it.frame / 1800).toFixed(1)}`
const names = [values.one, values.two]
const same = pairs.map(({ one, two }) => sameUntil(one, two))
if (values.each) for (const [i, { n, one, two }] of pairs.entries()) console.log(`${one.head}: the same for ${same[i]!.toFixed(1)} min${partsAt(one, two)}. ${names[0]}: ${ends(one)}, ${names[1]}: ${ends(two)}`)
const whole = pairs.filter(({ one, two }, i) => one.frame === two.frame && same[i]! * 1800 >= [...one.minutes.keys()].at(-1)!).length
console.log(`${pairs.length} battles, ${whole} of them the same to their end; the others for ${mean(same.filter((_, i) => pairs[i]!.one.frame !== pairs[i]!.two.frame || same[i]! * 1800 < pairs[i]!.one.frame - 1800)).toFixed(1)} min in the middle`)
for (const [name, half] of [[names[0], pairs.map(it => it.one)], [names[1], pairs.map(it => it.two)]] as const) {
  const won = half.filter(it => it.winner), sides = new Map<string, [number, number]>()
  for (const it of half) for (const { side, player } of [...it.minutes.values()][0]?.facts ?? []) {
    const count = sides.get(side) ?? [0, 0]
    sides.set(side, [count[0] + Number(it.winner?.player === player), count[1] + 1])
  }
  console.log(`${name}: ${won.length} of ${half.length} won, after ${mean(won.map(it => it.frame / 1800)).toFixed(1)} min. ${[...sides].sort().map(([side, [wins, all]]) => `${side} ${wins}/${all}`).join(', ')}`)
}
const both = pairs.filter(({ one, two }) => one.winner && two.winner)
console.log(`the same one wins in ${both.filter(({ one, two }) => one.winner!.player === two.winner!.player).length} of ${both.length} that both have decided; decided only by ${names[0]}: ${pairs.filter(({ one, two }) => one.winner && !two.winner).length}, only by ${names[1]}: ${pairs.filter(({ one, two }) => !one.winner && two.winner).length}`)

const sum = (all: Record<string, number>): number => Object.values(all).reduce((a, b) => a + b, 0)
/** All numbers of a player, by a name */
function* numbersOf(it: Fact): Generator<[string, number]> {
  for (const key of ['money', 'earned', 'spent', 'made', 'used', 'rank', 'points', 'killed', 'trucks'] as const) yield [`. ${key}`, it[key]]
  for (const key of ['houses', 'units', 'built', 'lost', 'captured', 'teams'] as const) {
    yield [`. ${key}`, sum(it[key])]
    // What a team is called ends in the place of its player.
    for (const [name, n] of Object.entries(it[key])) yield [`${key} ${key === 'teams' ? name.replace(/\d+$/, '') : name}`, n]
  }
  for (const name of it.sciences) yield [`science ${name}`, 1]
  for (const name of it.upgrades) yield [`upgrade ${name}`, 1]
}
interface Row { kind: string; n: number; one: number; two: number; t: number }
function rowsOf(frame: number): Row[] {
  const couples = pairs.flatMap(({ one, two }) => (one.minutes.get(frame)?.facts ?? []).flatMap(a => { const b = two.minutes.get(frame)?.facts.find(it => it.player === a.player); return b ? [[a, b] as const] : [] }))
  const all = new Map<string, [number, number][]>()
  for (const [i, couple] of couples.entries()) for (const [j, it] of couple.entries()) for (const [kind, n] of numbersOf(it)) {
    const list = all.get(kind) ?? []
    all.set(kind, list)
    const at = list[i] ??= [0, 0]
    at[j as 0 | 1] += n
  }
  return [...all].map(([kind, sparse]) => {
    const list = couples.map((_, i) => sparse[i] ?? [0, 0]), differences = list.map(([a, b]) => b - a), middle = mean(differences)
    const error = Math.sqrt(differences.reduce((s, d) => s + (d - middle) ** 2, 0) / Math.max(1, differences.length - 1) / Math.max(1, differences.length))
    return { kind, n: couples.length, one: mean(list.map(it => it[0])), two: mean(list.map(it => it[1])), t: error ? middle / error : 0 }
  })
}
const show = (n: number): string => Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(2)
const minutes = values.at.split(',').map(Number), tables = minutes.map(minute => rowsOf(minute * 1800))
const print = (kinds: string[]): void => {
  console.log(`${''.padEnd(52)}${minutes.map((minute, i) => `${minute} min (${tables[i]![0]?.n ?? 0})`.padEnd(26)).join('')}`)
  for (const kind of kinds) console.log(kind.padEnd(52) + tables.map(rows => { const it = rows.find(row => row.kind === kind); return (it ? `${show(it.one)} | ${show(it.two)}  t ${it.t.toFixed(1)}` : '').padEnd(26) }).join(''))
}
console.log(`\nIn the middle, ${names.join(' | ')}, of each player whose battle goes on in both`)
print([...new Set(tables.flatMap(rows => rows.map(row => row.kind)).filter(kind => kind.startsWith('. ')))])
const worst = new Map<string, number>()
for (const row of tables.flat()) if (!row.kind.startsWith('. ')) worst.set(row.kind, Math.max(worst.get(row.kind) ?? 0, Math.abs(row.t)))
console.log(`\nWhat differs most of ${worst.size} kinds`)
print([...worst].sort((a, b) => b[1] - a[1]).slice(0, Number(values.kinds)).map(([kind]) => kind))
// Of the scripts: who has raised a flag that stays down in the other
console.log('\nFlags of the scripts that are up in one and not in the other, battles of each')
for (const minute of minutes) {
  const counts = new Map<string, [number, number]>()
  for (const { one, two } of pairs) {
    const a = one.minutes.get(minute * 1800)?.scripts, b = two.minutes.get(minute * 1800)?.scripts
    if (!a || !b) continue
    for (const flag of new Set([...a.flags, ...b.flags])) {
      const count = counts.get(flag) ?? [0, 0]
      counts.set(flag, [count[0] + Number(a.flags.includes(flag)), count[1] + Number(b.flags.includes(flag))])
    }
  }
  const apart = [...counts].filter(([, [a, b]]) => a !== b).sort(([, a], [, b]) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1])).slice(0, 15)
  console.log(`${minute} min: ${apart.map(([flag, [a, b]]) => `${flag} ${a} | ${b}`).join(', ') || 'none'}`)
}
