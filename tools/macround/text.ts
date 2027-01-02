// The one text at the end of tools/macround.ts: each number beside its aim and beside what the same line gave the last time, and one word.

import type { Aim, Part, Row } from './parts.ts'

/** What came of a part: what its calls have printed, who else worked meanwhile, and why there is nothing. */
export interface Result {
  /** Of each row, NaN for what was not found. As JSON that is null. */
  numbers: (number | null)[][]
  /** Processors that other programs took */
  others: number
  /** Of a call that failed, in a few words */
  why: string
}
export type Word = 'good' | 'not good' | 'not tried'
/** With more of them taken by others a number says little. */
export const QUIET = 2
export const MOST_LINES = 60

const holds = (number: number, { most, least }: Aim): boolean => (most === undefined || number <= most) && (least === undefined || number >= least)
export function wordFor({ aims }: Row, numbers: readonly (number | null)[] | undefined): Word {
  const judged = aims.map((aim, i) => ({ aim, number: numbers?.[i] ?? NaN })).filter(({ aim }) => aim.most !== undefined || aim.least !== undefined)
  // One of them is bad also where another one is missing.
  if (judged.some(({ aim, number }) => !Number.isNaN(number) && !holds(number, aim))) return 'not good'
  return judged.every(({ number }) => !Number.isNaN(number)) ? 'good' : 'not tried'
}
const written = (number: number | null | undefined): string => (number == null || Number.isNaN(number) ? '?' : Number.isInteger(number) || Math.abs(number) >= 100 ? number.toFixed(0) : number.toFixed(Math.abs(number) < 10 ? 2 : 1))
const aimOf = ({ most, least }: Aim): string => (most !== undefined ? `<= ${most}` : least !== undefined ? `>= ${least}` : '-')

/** Whoever reads it may be anybody: no folder, no address, no name of an account. */
export const scrub = (text: string, secrets: readonly string[] = []): string =>
  secrets.filter(secret => secret.length > 1).sort((a, b) => b.length - a.length).reduce((text, secret) => text.replaceAll(secret, '...'), text).replace(/\b(?:https?|wss?|file):\/\/[^\s)'"]+/g, '...').replace(/(^|[\s('"=])\/(?:[\w.@+~-]+\/)+[\w.@+~-]*/g, '$1...').replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '...')

export function textOf(head: readonly string[], parts: readonly Part[], results: Readonly<Record<string, Result>>, foot: readonly string[] = []): string {
  const lines: string[] = [], words: Word[] = []
  for (const { name, rows } of parts) {
    const result = results[name]
    for (const [i, row] of rows.entries()) {
      const numbers = result?.numbers[i], word = wordFor(row, numbers)
      words.push(word)
      const beside = result === undefined ? '' : ` | others ${result.others.toFixed(1)}${result.others > QUIET ? ', NOT QUIET' : ''}`
      lines.push(`${word.padEnd(9)} | ${name}: ${row.label} | ${word === 'not tried' && !numbers?.some(number => number !== null) ? result?.why || (result ? 'its text has no such number' : 'its turn did not come') : numbers!.map(written).join(', ')} | aim ${row.aims.map(aimOf).join(', ')} | last ${row.last}${beside}`)
    }
  }
  const count = (word: Word): number => words.filter(each => each === word).length
  const all = [...head, `${count('good')} good, ${count('not good')} not good, ${count('not tried')} not tried. "others" are the processors that other programs took meanwhile.`, ...lines, ...foot]
  return all.length <= MOST_LINES ? all.join('\n') : [...all.slice(0, MOST_LINES - 1), `and ${all.length - MOST_LINES + 1} lines more`].join('\n')
}
