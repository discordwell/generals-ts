// Faults that are put into matches on purpose. Each has to be found and called by its name, or the number of the night is worth nothing; and the same match without any has to be good.

import type { Match } from './mixture.ts'
import type { Line } from './sum.ts'

/** Two in Node and one in a browser, on ordinary lines, and nothing else happens. */
const plain: Match = {
  night: 'planted', number: 0, way: 'each', players: [{ place: 'node', line: '40/0/0', threads: 1, chips: '', isCalled: false }, { place: 'node', line: '90/0.5/5', threads: 4, chips: 'sse', isCalled: false }, { place: 'chromium', line: '60/0/5', threads: 1, chips: '', isCalled: true }],
  computers: 0, isOptimized: true, isTypeScript: false, map: 3, teams: '', sides: '0,1,2', cash: 10000, pro: '', set: null, seed: 5, endsAt: 80, givesUp: [0, 1], away: null, troubles: {},
}
const hosted: Partial<Match> = { way: 'machine', players: plain.players.map(player => ({ ...player, place: 'node', chips: '' })) }
/** Whose state is compared as a whole, and not only by the sums that the relay gets */
const called: Partial<Match> = { players: plain.players.map(player => ({ ...player, isCalled: true })) }
const two: Partial<Match> = { players: plain.players.slice(0, 2), sides: '0,1', givesUp: [0] }

/** Now and then a bit hits what the next frame makes anew, and then nothing has happened. */
const FLIPS = '1:30,1:42,1:54'
interface Plant {
  name: string
  match?: Partial<Match>
  words: string[]
  /** What the verdict has to say. Null: nothing. */
  says: RegExp | null
  isHealed?: boolean
  isSeen?: boolean
}
export const PLANTS: readonly Plant[] = [
  { name: 'nothing', words: [], says: null },
  { name: 'nothing, two', match: two, words: [], says: null },
  { name: 'a bit', words: ['--flip', FLIPS], says: /^the same orders, and something else has come out$/, isHealed: true, isSeen: true },
  { name: 'a bit, two', match: two, words: ['--flip', FLIPS], says: /^the same orders, and something else has come out$/, isHealed: true, isSeen: true },
  { name: 'an order lost', words: ['--miss', '1:40'], says: /^an order was lost/ },
  { name: 'a page of an older version', words: ['--old', '1'], says: /^another version of the engine/ },
  { name: 'no sums', words: ['--mute', '1:30'], says: /^he played on and gave no sums/ },
  { name: 'nothing, one machine plays', match: hosted, words: [], says: null },
  { name: 'a spoilt letter, one machine plays', match: hosted, words: ['--flip', '1:40'], says: /^all had to be told him anew/, isHealed: true, isSeen: false },
  { name: 'an order lost, one machine plays', match: hosted, words: ['--miss', '1:40'], says: /^an order has not arrived/ },
  { name: 'healed in secret', words: ['--flip', FLIPS, '--secret', '1'], says: /healed without a word$/, isHealed: true, isSeen: false },
  { name: 'nothing, each frame called', match: called, words: [], says: null },
  { name: 'healed in secret, each frame called', match: called, words: ['--flip', FLIPS, '--secret', '1'], says: /something else has come out, healed without a word$/, isHealed: true, isSeen: false },
  { name: 'an order lost, each frame called', match: called, words: ['--miss', '1:40'], says: /^an order was lost/ },
]

const AT_ONCE = 3
/** `only`: those whose name has this in it */
export async function plants(play: (match: Match, planted: readonly string[]) => Promise<Line>, only?: string): Promise<boolean> {
  const all = PLANTS.map((plant, number) => ({ ...plant, number: number + 1 })).filter(({ name }) => !only || name.includes(only))
  const waiting = [...all.entries()], found: { name: string; isFound: boolean; said: string }[] = []
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [at, { name, match, words, says, isHealed, isSeen, number }] = next, { faults } = await play({ ...plain, ...match, number }, words)
      const isFound = says === null ? faults.length === 0 : faults.some(fault => says.test(fault.name) && (isHealed === undefined || fault.isHealed === isHealed) && (isSeen === undefined || fault.isSeen === isSeen))
      found[at] = { name, isFound, said: faults.map(fault => fault.name).join(' | ') || 'nothing' }
    }
  }))
  for (const { name, isFound, said } of found) console.log(`${isFound ? 'yes' : 'NO '}  planted: ${name}; found: ${said}`)
  return found.every(({ isFound }) => isFound)
}
