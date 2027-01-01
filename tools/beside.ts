// Holds games that tools/robot.ts has played in two engines beside each other: what he said, each page in a file of its own, and both of a pair by the same name in two folders.
//
//   node tools/beside.ts FOLDER FOLDER [--least 2]
//
// Says of each game how it ended, after how many minutes, and what was earned, trained, lost and destroyed; of all together how they stood after 3, 5, 8 and 12 minutes; and each sound, effect, smoke
// and mark that there was in so many games of one engine and never in the other. No two games are the same, so one game proves nothing, and ten say a lot.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values: options, positionals: [here, there] } = parseArgs({ allowPositionals: true, options: { least: { type: 'string', default: '2' } } })
if (!here || !there) throw new Error('usage: node tools/beside.ts FOLDER FOLDER')

const COUNTS = ['money', 'earned', 'trained', 'lost', 'killed'] as const
type Stand = Record<(typeof COUNTS)[number] | 'frame', number>
interface Played { title: string; end: string; frame: number; stands: Stand[]; /** By kind and name, with how often */ witnessed: Map<string, number> }

function read(path: string): Played[] {
  const games: Played[] = []
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const [, frame = '', text = ''] = /^\[army \d+ (\d+)\] (.*)/.exec(line) ?? []
    if (text.startsWith('chosen: ')) games.push({ title: text.slice(8), end: 'not ended', frame: 0, stands: [], witnessed: new Map() })
    const game = games.at(-1)
    if (!game || text === '') continue
    game.frame = Number(frame)
    const end = /^(won|lost|left|too long)\. /.exec(text), stand = /^money \d+, earned/.test(text), [, kind, names] = /^(heard|said|shown|smokes|marked): (.*)/.exec(text) ?? []
    if (end) game.end = end[1]!
    if (stand) game.stands.push(Object.fromEntries([['frame', game.frame], ...COUNTS.map(what => [what, Number(new RegExp(`${what} (\\d+)`).exec(text)?.[1] ?? 0)])]) as Stand)
    for (const [, count, name] of names?.matchAll(/(\d+) ([^,]+)/g) ?? []) game.witnessed.set(`${kind} ${name!.trim()}`, Number(count))
  }
  return games
}

const pairs = readdirSync(here).filter(name => existsSync(join(there, name))).flatMap(name => {
  const [one, other] = [read(join(here, name)), read(join(there, name))]
  return one.slice(0, other.length).map((game, at) => [game, other[at]!] as const)
})
const minutes = (frame: number): string => (frame / 1800).toFixed(1)
const tell = ({ end, frame, stands }: Played): string => `${end} ${minutes(frame)}: ${COUNTS.slice(1).map(what => `${what} ${stands.at(-1)?.[what] ?? 0}`).join(', ')}`
for (const [one, other] of pairs) console.log(`${one.title}\n  ${tell(one)}\n  ${tell(other)}`)

const nearest = ({ stands }: Played, frame: number): Stand | undefined => stands.filter(stand => Math.abs(stand.frame - frame) < 900).toSorted((a, b) => Math.abs(a.frame - frame) - Math.abs(b.frame - frame))[0]
for (const minute of [3, 5, 8, 12]) {
  const stood = pairs.map(pair => pair.map(game => nearest(game, minute * 1800))).filter((pair): pair is [Stand, Stand] => pair.every(Boolean))
  const mean = (side: 0 | 1, what: (typeof COUNTS)[number]): string => (stood.reduce((sum, pair) => sum + pair[side][what], 0) / stood.length).toFixed()
  if (stood.length > 0) console.log(`after ${minute} minutes, ${stood.length} games: ${COUNTS.map(what => `${what} ${mean(0, what)} and ${mean(1, what)}`).join(', ')}`)
}

const over = pairs.filter(pair => pair.every(({ witnessed }) => witnessed.size > 0)), least = Number(options.least)
const names = [...new Set(over.flatMap(pair => pair.flatMap(({ witnessed }) => [...witnessed.keys()])))].toSorted()
console.log(`${over.length} games have ended in both`)
for (const name of names) {
  const [one, other] = [0, 1].map(side => over.map(pair => pair[side]!.witnessed.get(name) ?? 0).filter(count => count > 0)) as [number[], number[]]
  const sum = (counts: number[]): number => counts.reduce((a, b) => a + b, 0)
  if (one.length === 0 && other.length >= least) console.log(`never in ${here}: ${name}, ${sum(other)} times in ${other.length} games of the other`)
  if (other.length === 0 && one.length >= least) console.log(`never in ${there}: ${name}, ${sum(one)} times in ${one.length} games of the other`)
}
