/** Holds what one engine measured against another one. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Unit, Values } from './reading.ts'

/** A line of the file that seconds.ts writes: one cell, with what was measured with each seed, or once when all were alike. */
export interface Measured { about: string; kind: string; how: string; values: Values[] }
export function readMeasured(path: string): Measured[] {
  const bytes = readFileSync(path)
  return (path.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString().split('\n').filter(Boolean).map(line => JSON.parse(line) as Measured)
}
export const titleOf = ({ about, kind, how }: Measured): string => [about, kind, how].filter(Boolean).join(' | ')

/** One step of 60 in a second, and a little for what rounding does to it. */
const STEP = 1 / 60 + 0.002
/** What adds up may differ by 1 of 100. */
const SHARE = 0.01
export interface Difference { title: string; about: string; kind: string; what: string; unit: Unit; here: number; there: number; /** How many times what is allowed. */ worth: number; isChance: boolean }
export interface Comparison { same: number; byChance: number; differences: Difference[]; about: Map<string, { same: number; all: number }>; missing: string[] }

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length
/** How far the means of two lists may lie apart by chance: two standard errors, by how much the numbers of both spread. */
function doubt(a: readonly number[], b: readonly number[]): number {
  const squares = (list: readonly number[]): number => list.reduce((sum, n) => sum + (n - mean(list)) ** 2, 0), freedom = Math.max(0, a.length - 1) + Math.max(0, b.length - 1)
  return freedom === 0 || a.length === 0 || b.length === 0 ? 0 : 2 * Math.sqrt((squares(a) + squares(b)) / freedom * (1 / a.length + 1 / b.length))
}

/** With `here` the one that counts as right. */
export function compare(here: readonly Measured[], there: readonly Measured[]): Comparison {
  const other = new Map(there.map(cell => [titleOf(cell), cell])), result: Comparison = { same: 0, byChance: 0, differences: [], about: new Map(), missing: [] }
  for (const cell of here) {
    const title = titleOf(cell), match = other.get(title), count = result.about.get(cell.about) ?? result.about.set(cell.about, { same: 0, all: 0 }).get(cell.about)!
    if (!match) {
      result.missing.push(title)
      continue
    }
    for (const what of new Set([...cell.values, ...match.values].flatMap(Object.keys))) {
      const [a, b] = [cell, match].map(({ values }) => values.flatMap(one => (one[what] ? [one[what][0]] : []))) as [number[], number[]], unit = [...cell.values, ...match.values].find(one => one[what])![what]![1]
      const isChance = new Set(a).size > 1 || new Set(b).size > 1 || (a.length > 0 && a.length < cell.values.length) || (b.length > 0 && b.length < match.values.length)
      const allowed = (unit === 's' ? STEP : unit === 'x' ? Math.max(SHARE * Math.abs(a.length ? mean(a) : 0), 0.005) : 0.001) + doubt(a, b), worth = a.length && b.length ? Math.abs(mean(a) - mean(b)) / allowed : a.length + b.length > 0 && !isChance ? Infinity : 0
      count.all++
      if (worth <= 1) {
        count.same++
        result.same++
        if (isChance) result.byChance++
      } else result.differences.push({ title, about: cell.about, kind: cell.kind, what, unit, here: a.length ? mean(a) : NaN, there: b.length ? mean(b) : NaN, worth, isChance })
    }
  }
  // The worst first, and of these what is not chance.
  result.differences.sort((p, q) => Number(p.isChance) - Number(q.isChance) || (p.worth === q.worth ? 0 : q.worth - p.worth))
  return result
}
