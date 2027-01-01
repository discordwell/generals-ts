/**
 * Groups by chance, in the engine in TypeScript and in the one in Rust: who stands where a player would have put them, is ordered to go somewhere together, and where each of them is in every step.
 *
 *   node judge/rustgroups.ts ~/original/run/zerohour [--groups 40] [--seed 1] [--kinds NAME,NAME] [--rules optimized] [--show 3] [--only 19] [--itself]
 *
 * Whose turn comes first among those that have one in the same frame follows from all things that have ever been in the world, far away ones too, and it decides who gets a place that two want. So not all groups can go the same way in two worlds that
 * are not the same in everything. --itself shows how much that is: the engine in TypeScript against itself, with and without the command centers with which a game begins.
 *
 * It says how many groups went the same way to the last bit, and of the others when the first one parted, and by how much at the end. --only plays one of them and writes it out, for judge/seconds/typescript-program.ts and rust/x run seconds. In Optimized the two need not agree: a large battle has other ways.
 */
import { parseArgs } from 'node:util'
import { KindOfType as K } from '../src/engine/all.ts'
import { type Faction, factions, type Kind, listKinds } from './seconds/kinds.ts'
import { playInProgram } from './seconds/program.ts'
import { type Line, type Scene, writeScene } from './seconds/scene.ts'
import { openEngine, playInTypeScript } from './seconds/typescript.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { groups: { type: 'string', default: '40' }, seed: { type: 'string', default: '1' }, rules: { type: 'string', default: 'original' }, show: { type: 'string', default: '3' }, only: { type: 'string' }, itself: { type: 'boolean', default: false }, kinds: { type: 'string' } } })
if (!positionals[0]) throw new Error('say where the game lies')
const WIDTH = 2000, PUT = 0.2, END = 25, APART = 32
let chance = Number(values.seed)
const upTo = (n: number): number => (chance = (Math.imul(chance, 1103515245) + 12345) & 0x7fffffff, (chance >> 8) % n)
openEngine(positionals[0], false, [WIDTH])
// Out of the player's own files: one side, and all of it that goes by itself on the ground and is made somewhere.
const [mine, enemy] = factions() as [Faction, Faction]
const goes = ({ side, moves, flies, makers, is }: Kind): boolean => side === mine.side && moves && !flies && makers.length > 0 && (is(K.KINDOF_INFANTRY) || is(K.KINDOF_VEHICLE)) && !is(K.KINDOF_DRONE) && !is(K.KINDOF_AIRCRAFT)
const kinds = values.kinds?.split(',') ?? listKinds().filter(goes).map(({ name }) => name)
console.log(`${kinds.length} kinds of ${mine.side}`)

/** What is asked of a group. Each order is a line by its name, so that one sees at once what does not work yet. */
const ORDERS: Record<string, (all: string, x: number, y: number) => Line[]> = {
  move: (all, x, y) => [[1, 'move', all, x, y]],
  'move twice': (all, x, y) => [[1, 'move', all, x, y], [6, 'move', all, 2300 - x, y]],
  'move, then there': (all, x, y) => [[1, 'move', all, x, y], [1.1, 'then', all, 2300 - x, y]],
  formation: (all, x, y) => [[1, 'form', all], [1.5, 'move', all, x, y]],
  'here, in the middle of them': all => [[1, 'move', all, 1000, 1000]],
  scatter: all => [[1, 'scatter', all]],
  'move and stop': (all, x, y) => [[1, 'move', all, x, y], [5, 'stop', all]],
}
const names = Object.keys(ORDERS)
const all: Scene[] = Array.from({ length: Number(values.groups) }, (_, i) => {
  const count = 2 + upTo(20), all = Array.from({ length: count }, (_, k) => 101 + k), isMixed = upTo(3) === 0, kind = kinds[upTo(kinds.length)]!
  const order = names[i % names.length]!, places: [x: number, y: number][] = []
  for (let spread = 40; places.length < count; spread++) {
    const x = 1000 + upTo(spread * 2) - spread, y = 1000 + upTo(spread * 2) - spread
    if (places.every(([p, q]) => Math.hypot(x - p, y - q) > APART)) places.push([x, y])
  }
  const lines: Line[] = all.flatMap((who, k): Line[] => [[PUT, 'put', who, isMixed ? kinds[upTo(kinds.length)]! : kind, 1, ...places[k]!, upTo(7)], [PUT, 'watch', who]])
  // Each needs a building, or the game is over.
  return { name: `${i} ${order}, ${count} of ${isMixed ? 'several kinds' : kind}`.replaceAll(' ', '_'), width: WIDTH, factions: [mine.name, enemy.name], seed: 1 + upTo(1000), end: END, lines: [[0, 'clear'], [0, 'put', 1, mine.template.getStartingBuilding(), 1, 1900, 1900, 0], [0, 'put', 2, enemy.template.getStartingBuilding(), 2, 1900, 100, 0], ...lines, ...ORDERS[order]!(all.join('+'), 500 + upTo(1300), 500 + upTo(1300))] }
})

const scenes = values.only ? [all[Number(values.only)]!] : all
if (values.only) console.log(scenes.map(writeScene).join(''))
const how = { rate: 30, rules: values.rules, isGenerals: false, game: positionals[0] }
const inTypeScript = (scenes: Scene[]): Line[][] => scenes.map(scene => playInTypeScript(scene, how))
const ts = inTypeScript(scenes)
const rust = values.itself ? inTypeScript(scenes.map(scene => ({ ...scene, lines: scene.lines.filter(([, verb]) => verb !== 'clear') }))) : playInProgram('rust/x run seconds', scenes, how).answers
/** The one engine writes them as doubles, the other as the singles that they are. */
const exactly = (line: Line | undefined): string => line?.slice(3).map(word => Math.fround(Number(word))).join(' ') ?? 'nobody'
const places = (answer: Line[]): Map<string, Line> => new Map(answer.filter(([, verb]) => verb === 'place').map(line => [`${line[0].toFixed(2)} ${line[2]}`, line]))
let same = 0, shown = 0
for (const [i, { name, lines }] of scenes.entries()) {
  const [a, b] = [places(ts[i]!), places(rust[i]!)], parted = new Map<string, { when: number; there: Line; here: Line | undefined }>()
  for (const [key, there] of a) {
    const here = b.get(key), who = String(there[2])
    if (!parted.has(who) && exactly(here) !== exactly(there)) parted.set(who, { when: there[0], there, here })
  }
  const isSame = parted.size === 0 && a.size === b.size
  if (isSame) same++
  const last = (answer: Map<string, Line>, who: string): Line | undefined => [...answer.values()].filter(line => String(line[2]) === who).at(-1)
  const all = lines.filter(([, verb]) => verb === 'watch').map(([, , who]) => String(who))
  const far = all.map(who => { const [p, q] = [last(a, who), last(b, who)]; return p && q ? Math.hypot(Number(p[3]) - Number(q[3]), Number(p[4]) - Number(q[4])) : Infinity })
  const first = [...parted.values()].sort((p, q) => p.when - q.when)[0]
  console.log(`${isSame ? 'same  ' : 'differ'} ${name.replaceAll('_', ' ')}${first ? `: ${parted.size} of ${all.length} part, the first after ${first.when.toFixed(2)} s, at the end ${Math.max(...far).toFixed(1)} from each other at most` : ''}`)
  if (first && shown++ < Number(values.show)) for (const line of [first.there, first.here]) console.log(`         ${first.there[2]} ${exactly(line)}`)
}
console.log(`${same} of ${scenes.length} groups go the same way to the last bit`)
