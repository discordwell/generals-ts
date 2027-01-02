// What a match of the nightly thousand is (tools/thousand.ts): all of it follows from the name of the night and a number, so a bad one can be played again. People as they come: two, four or eight, on lines from next door to the other side of
// the world, each with another browser and processor, and in every match somebody loads his page again.

import { Dice } from '../../judge/dice.ts'
import { PRO_RULES, type ProRule, writeProRules } from '../../src/engine/prorules.ts'

/** Each machine works the game out for itself, or one plays it and the pages show what it says: one of ours, or the computer of a player. */
export const WAYS = { each: 'each works it out', machine: 'one machine plays', page: 'the computer of a player plays' } as const
export type Way = keyof typeof WAYS
export const PLACES = ['node', 'chromium', 'firefox', 'webkit', 'page', 'page-firefox', 'page-webkit'] as const
export type Place = (typeof PLACES)[number]
/** What the compiler of WebAssembly may use in Node: all that this processor has, what one from before 2011 had, or the quick compiler alone. */
export type Chips = '' | 'sse' | 'baseline'

export interface Player {
  place: Place
  /** Milliseconds there and back, of a hundred packets so many lost each way, milliseconds by which one is late */
  line: string
  threads: number
  chips: Chips
  /** His page calls for each frame, as where memory cannot be shared, which is so as well on a whole page with one thread. Else the rules have a thread and a clock of their own. */
  isCalled: boolean
}
export interface Match {
  night: string
  number: number
  way: Way
  players: Player[]
  computers: number
  isOptimized: boolean
  /** Somebody has a page without the engine in Rust, so all play the one in TypeScript. */
  isTypeScript: boolean
  /** The number of the map among those for so many */
  map: number
  /** Of each slot, people first. '' : everybody for himself */
  teams: string
  /** The armies, by their places in the list of those that one can choose */
  sides: string
  cash: number
  pro: string
  /** The number of a set with other numbers or events, or null */
  set: number | null
  seed: number
  /** In this second the others give up, whom one side is to win against, and who they are. */
  endsAt: number
  givesUp: number[]
  /** He sits at another machine, when there is one that takes him (away.ts). */
  away: number | null
  /** As tools/netrobot.ts reads them: PLAYER:SECOND+SECONDS */
  troubles: Partial<Record<Trouble, string>>
}
/** `reload` is in every match. */
export const TROUBLES = ['reload', 'cut', 'sleep', 'snip', 'tired', 'slower', 'watch', 'crash', 'pause', 'cheat'] as const
export type Trouble = (typeof TROUBLES)[number]

const weighted = <T>(dice: Dice, all: readonly (readonly [T, number])[]): T => {
  let at = dice.real() * all.reduce((sum, [, weight]) => sum + weight, 0)
  return (all.find(([, weight]) => (at -= weight) < 0) ?? all.at(-1)!)[0]
}
const seedOf = (text: string): number => [...text].reduce((sum, letter) => Math.imul(sum ^ letter.codePointAt(0)!, 16777619), 2166136261)

/** What one does in the last seconds says nothing any more, and who was away has to have been back for a while. */
const RESTS = 45
/** A browser with the whole game needs as much memory as three players in Node. */
const MOST_BROWSERS = 3
/** One match in so many is played by one machine for all, and every second of these by the computer of a player. */
const MACHINE = 10

export function matchOf(night: string, number: number): Match {
  const dice = new Dice(seedOf(`${night}/${number}`)), way: Way = number % MACHINE > 0 ? 'each' : number % (2 * MACHINE) === 0 ? 'page' : 'machine'
  const people = weighted(dice, [[2, 50], [4, 34], [8, 16]] as const), room = 8 - people
  const computers = room > 0 && dice.chance(0.3) ? dice.one([1, 2, 4].filter(count => count <= room)) : 0
  const isTypeScript = way === 'each' && dice.chance(0.05), isOptimized = dice.chance(0.7), total = people + computers
  const all = Array.from({ length: people }, (_, i) => i), endsAt = dice.one([120, 150, 180, 240])
  // The first one makes the room, and a whole page does that here for nobody.
  const placeOf = (i: number): Place => (way !== 'each' ? weighted<Place>(dice, [['node', 70], ['page', i === 0 ? 0 : 14], ['page-firefox', i === 0 ? 0 : 8], ['page-webkit', i === 0 ? 0 : 8]]) : weighted<Place>(dice, [['node', 46], ['chromium', i === 0 ? 0 : 4], ['firefox', i === 0 ? 0 : 4], ['webkit', i === 0 ? 0 : 4], ['page', i === 0 ? 0 : 16], ['page-firefox', i === 0 ? 0 : 12], ['page-webkit', i === 0 ? 0 : 14]]))
  let browsers = 0
  const players = all.map((i): Player => {
    const drawn = placeOf(i), place = drawn !== 'node' && ++browsers > MOST_BROWSERS ? 'node' : drawn, isBare = ['chromium', 'firefox', 'webkit'].includes(place)
    return {
      place, isCalled: isTypeScript || isBare || dice.chance(place === 'node' ? 0.3 : 0.1), threads: isTypeScript || isBare ? 1 : weighted(dice, place === 'node' ? [[1, 45], [4, 40], [8, 15]] : [[1, 10], [4, 65], [8, 25]]), chips: place === 'node' ? weighted<Chips>(dice, [['', 60], ['sse', 25], ['baseline', 15]]) : '',
      line: [dice.one([20, 30, 50, 80, 120, 180, 240, 300]), dice.one([0, 0, 0, 0.5, 1, 2]), dice.one([0, 0, 5, 15, 30])].join('/'),
    }
  })
  // Computers are one side, or they would fight on when everybody has given up.
  const isTeams = computers > 0 || (people > 2 && dice.chance(0.45)), halves = computers > 0 && people > 2 && dice.chance(0.5)
  const teams = !isTeams ? '' : [...all.map(i => (computers > 0 ? Number(halves && i % 2 === 1) : i % 2)), ...Array<number>(computers).fill(1)].join(',')
  const winner = dice.below(people), givesUp = all.filter(i => (isTeams ? teams.split(',')[i] === '0' : i !== winner))
  const time = (long = 0): number => Math.round(dice.between(12, endsAt - RESTS - long)), one = (): number => dice.below(people)
  const away = (who: number, lengths: readonly number[]): string => {
    const length = dice.one(lengths)
    return `${who}:${time(length)}+${length}`
  }
  const reloads = one(), cut = people > 1 ? (reloads + 1 + dice.below(people - 1)) % people : reloads
  const troubles: Match['troubles'] = { reload: away(reloads, [1, 2, 4, 10]) }
  // Whoever is tired is so from a second on that his program counts, and it would begin anew when his page is loaded again.
  const more: [Trouble, number, () => string][] = [
    ['cut', 30, () => away(cut, [3, 5, 8, 15, 25])], ['sleep', 8, () => away(cut, [3, 15, 35])], ['snip', 10, () => `${one()}:${dice.one([10, 20, 45])}`], ['tired', 8, () => `${(reloads + 1 + dice.below(people - 1)) % people}:${time(40)}+40`], ['slower', 8, () => `${one()}:2`],
    ['watch', 10, () => String(dice.one([1, time()]))], ['crash', 5, () => `${time(5)}+${dice.one([1, 5])}`], ['pause', 6, () => `${time(10)}+${dice.one([5, 10])}`], ['cheat', 5, () => `${one()}:${time(20)}+20`],
  ]
  for (let count = dice.one([0, 1, 1, 2]); count > 0; count--) {
    const [name, , make] = weighted(dice, more.map(each => [each, each[1]] as const))
    troubles[name] ??= make()
  }
  return {
    night, number, way, players, computers, isOptimized, isTypeScript, map: 1 + dice.below(60), teams, sides: Array.from({ length: total }, () => dice.below(12)).join(','), cash: dice.one([10000, 10000, 50000]), pro: dice.chance(0.12) ? proRules(dice) : '', set: way === 'each' && isOptimized && players.every(({ place }) => !place.startsWith('page')) && dice.chance(0.12) ? 1 + dice.below(10_000) : null,
    seed: 1 + dice.below(1_000_000), endsAt, givesUp, away: way === 'each' && dice.chance(0.4) ? 1 + dice.below(people - 1) : null, troubles,
  }
}
/** The same with somebody at another machine in any case, in one browser after the other. */
export function awayMatchOf(night: string, number: number): Match {
  // No number that one machine plays, and not the engine in TypeScript.
  const match = matchOf(night, number % MACHINE === 0 ? 1000 + number + 1 : number), away = match.away ?? 1, place = (['webkit', 'node', 'page', 'chromium', 'firefox'] as const)[number % 5]!
  return { ...match, number, away, isTypeScript: false, set: null, players: match.players.map((player, i) => (i === away ? { ...player, place, chips: '', threads: place === 'node' || place === 'page' ? 4 : 1, isCalled: place !== 'node' && place !== 'page' } : player)) }
}
function proRules(dice: Dice): string {
  // Their maps have no places with limits, and not all of them play in Rust.
  const names = (Object.keys(PRO_RULES) as ProRule[]).filter(name => name !== 'truce' && name !== 'placedDefences')
  return writeProRules(Object.fromEntries(dice.some(names, dice.one([1, 2, 4])).map(name => [name, PRO_RULES[name] === 1 ? 1 : 1 + dice.below(Math.min(PRO_RULES[name], 20))])))
}

/** So many of a hundred megabytes, as measured with trim.ts: what has to be free on a machine before it begins another one. */
const MEMORY: Record<Place, number> = { node: 8, chromium: 17, firefox: 20, webkit: 20, page: 24, 'page-firefox': 26, 'page-webkit': 26 }
/** `isAway`: who sits at another machine needs nothing here. */
export const megabytesFor = ({ players, troubles, away }: Match, isAway = false): number => 100 * (4 + players.reduce((sum, { place }, i) => sum + (isAway && i === away ? 0 : MEMORY[place]), 0) + (troubles.watch ? MEMORY.node : 0))

/** In a few words, for a table. */
export function describe({ way, players, computers, isOptimized, isTypeScript, teams, pro, set, troubles, endsAt }: Match): string {
  const counts = new Map<string, number>()
  for (const { place, threads, chips, isCalled } of players) {
    const name = `${place}${threads > 1 ? `x${threads}` : ''}${chips && ` ${chips}`}${isCalled && !isTypeScript && way === 'each' ? ' called' : ''}`
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [`${players.length}${computers ? `+${computers}` : ''}${teams && ' in teams'}`, WAYS[way], `${isOptimized ? 'Optimized' : 'Original'}${isTypeScript ? ' in TypeScript' : ''}`, [...counts].map(([name, count]) => (count > 1 ? `${count} ${name}` : name)).join(', '), `lines ${players.map(({ line }) => line).join(' ')}`,
    ...(pro ? [`pro rules ${pro}`] : []), ...(set ? [`set ${set}`] : []), `${endsAt} s`, Object.entries(troubles).map(([name, text]) => `${name} ${text}`).join(', ')].join('; ')
}
