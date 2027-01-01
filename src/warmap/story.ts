// What goes on in a match of many, for whoever switches on in hour two: who leads, how many are left, who fell last and to whom, and now and then one sentence. All of it is made out of what is counted, and says nothing that the numbers do not. Nothing here knows
// the engine or a page: a whole war can be told in a test.

import type { Fight, Place, Stands } from '../rust/match/director.ts'
import { type Person, worthOf } from './person.ts'

/** Seconds of the match from one sentence to the next, and for how long one stands there */
export const BETWEEN = 30, STAYS = 12
/** Who leads is somebody else when he has led for so long: two who are equally strong do not take turns. */
const LEADS = 10
/** What is looked back to: half an army lost in two minutes, and twice the army in five */
const LOSES = 120, GROWS = 300
/** An army of fewer is none whose half is worth a word, and a fight of fewer no fight. */
const ARMY = 24, FIGHT = 30
/** Seconds in which two have hit each other, or they do not fight: allies may stand side by side. */
const HITS = 15
/** So near to a place they fight for it, and so near to his buildings they are in his base. */
const AT_PLACE = 350, AT_BASE = 400
/** The same about the same one is not said again before so many seconds have passed. */
const AGAIN = 900

/** A number stands for the player with this number: his name, and the number in his colour. */
export type Words = readonly (string | { who: number })[]
export interface Line {
  /** The number of whoever is ahead */
  leader: number | null
  left: number
  of: number
  /** Who was out last, who has beaten him if anybody has, and how many seconds ago */
  fallen: { who: number; by: number | null; ago: number } | null
  /** The sentence that stands there now */
  says: Words | null
}
export interface Moment {
  /** Second of the match */
  at: number
  persons: readonly Person[]
  /** Where the most fight, the largest first */
  fights: readonly Fight[]
  stands: readonly Stands[]
  /** Superweapons that somebody has fired since the last time, and where they strike */
  strikes?: readonly (Place & { by: number })[]
}
export interface Spot extends Place { what: 'bridge' | 'tech' }

const SMALL = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
/** At the beginning of a sentence */
const count = (many: number): string => SMALL[many] ?? String(many)
const few = (many: number): string => (many < 10 ? count(many).toLowerCase() : String(many))
const dollars = (much: number): string => `$${String(Math.round(much / 1000)).replace(/\B(?=(\d{3})+$)/g, ',')},000`
const isNear = (a: Place, b: Place, far: number): boolean => Math.hypot(a.x - b.x, a.y - b.y) < far

interface Saying {
  /** Of two the one with the higher weight is said. */
  weight: number
  /** What it is and about whom */
  key: string
  words: Words
  /** A record, or a number on the way down: each step is said once in a match, and none below one that has been said. */
  step?: number
  /** What has to be as it was, or it is taken away before its time */
  holds?: number
}
/** So many are left, so much somebody has: then it is worth a word. */
const MILESTONES = [32, 20, 10, 5, 3], READY = [1, 3, 6, 12, 25, 50], PLENTY = [20, 40, 80, 160], ARMIES = [100, 200, 300, 500, 1000], BEATEN = [3, 5, 8, 12, 20]
/** So much less is something worth that is of the same kind as the sentence before, and as the one before that */
const SAME = [25, 12]
const stepOf = (steps: readonly number[], many: number): number | undefined => steps.findLast(it => many >= it)
/** Whose buildings stand around a place */
type Ground = number | 'nobody' | 'several'

export class Story {
  private readonly places: readonly Spot[]
  private readonly past: { at: number; units: ReadonlyMap<number, number> }[] = []
  private readonly hits = new Map<string, number>()
  private readonly said = new Map<string, number>()
  /** Of each record the highest step */
  private readonly steps = new Map<string, number>()
  private readonly texts = new Set<string>()
  /** What the last sentences were about, the newest first */
  private kinds: string[] = []
  private says: { words: Words; until: number; kind: string; holds: number | undefined } | null = null
  private spokeAt = -Infinity
  private leader: number | null = null
  private ahead: { who: number; since: number } | null = null
  private at = -1
  /** When somebody has looked first: what was before nobody knows. */
  private since = -1

  constructor(places: readonly Spot[] = []) { this.places = places }

  /** One has hurt something of the other. */
  hit(who: number, whom: number, at: number): void { this.hits.set(`${who} ${whom}`, at) }
  private haveFought(a: number, b: number, at: number): boolean { return at - Math.max(this.hits.get(`${a} ${b}`) ?? -Infinity, this.hits.get(`${b} ${a}`) ?? -Infinity) < HITS }

  /** About once a second. */
  hear(moment: Moment): Line {
    const { at, persons } = moment
    // The match has gone back to an earlier moment, and what was told may have to be told again.
    if (at < this.at) this.forget()
    this.at = at
    if (this.since < 0) this.since = at
    const alive = persons.filter(it => it.isAlive), [first] = [...alive].sort((a, b) => worthOf(b) - worthOf(a) || a.number - b.number)
    this.past.push({ at, units: new Map(alive.map(({ number, units }) => [number, units])) })
    while (this.past.length > 2 && this.past[1]!.at <= at - GROWS) this.past.shift()
    if (first && first.number !== this.ahead?.who) this.ahead = { who: first.number, since: at }
    const before = this.leader
    if (!alive.some(it => it.number === before) || (this.ahead && at - this.ahead.since >= LEADS)) this.leader = this.ahead && first ? first.number : null
    if (this.says && (at >= this.says.until || alive.length < 2 || !this.stillHolds(persons, alive.length))) this.says = null
    if (at - this.spokeAt >= BETWEEN && alive.length > 1) this.speak(moment, alive)
    const fallen = persons.filter(it => !it.isAlive && it.outAt !== null).reduce<Person | null>((last, it) => (!last || it.outAt! > last.outAt! ? it : last), null)
    return { leader: this.leader, left: alive.length, of: persons.length, fallen: fallen && { who: fallen.number, by: fallen.by, ago: Math.max(0, Math.round(at - fallen.outAt!)) }, says: this.says?.words ?? null }
  }
  private stillHolds(persons: readonly Person[], left: number): boolean {
    const { kind, holds } = this.says!
    if (holds === undefined) return true
    return kind === 'ready' ? persons.reduce((sum, it) => sum + it.ready, 0) === holds : left === holds
  }
  private forget(): void {
    this.past.length = 0
    this.hits.clear()
    this.says = this.ahead = this.leader = null
    this.spokeAt = this.since = -1
  }

  private speak(moment: Moment, alive: readonly Person[]): void {
    const { at } = moment
    let best: Saying | null = null, most = 0
    for (const saying of this.sayings(moment, alive)) {
      const { weight, key, step, words } = saying, kind = key.split(' ')[0]!, before = this.kinds.indexOf(kind), worth = weight - (SAME[before] ?? 0)
      const isSaid = step === undefined ? at - (this.said.get(key) ?? -Infinity) < AGAIN : step <= (this.steps.get(key) ?? 0)
      if (!isSaid && worth > most && !this.texts.has(JSON.stringify(words))) [best, most] = [saying, worth]
    }
    if (!best) return
    if (best.step === undefined) this.said.set(best.key, at)
    else this.steps.set(best.key, best.step)
    this.kinds = [best.key.split(' ')[0]!, ...this.kinds].slice(0, SAME.length)
    this.texts.add(JSON.stringify(best.words))
    this.says = { words: best.words, until: at + STAYS, kind: best.key.split(' ')[0]!, holds: best.holds }
    this.spokeAt = at
  }
  /** How many he had so many seconds ago, or null when nobody looked then. */
  private unitsOf(who: number, ago: number): number | null { return this.past.findLast(it => it.at <= this.at - ago)?.units.get(who) ?? null }

  /** All that is true now and worth a word. */
  private *sayings({ at, persons, fights, stands, strikes = [] }: Moment, alive: readonly Person[]): Generator<Saying> {
    const left = alive.length, [a, b] = alive, who = (number: number): { who: number } => ({ who: number })
    if (left === 2 && persons.length > 2) yield { weight: 100, key: 'left', step: persons.length - left, holds: left, words: ['Two are left: ', who(a!.number), ' and ', who(b!.number)] }
    if (MILESTONES.includes(left) && left < persons.length) yield { weight: 90, key: 'left', step: persons.length - left, holds: left, words: [`Only ${few(left)} of ${persons.length} are left`] }

    for (const strike of strikes) {
      const whose = this.baseAt(strike, stands)
      if (typeof whose === 'number' && whose !== strike.by && alive.some(it => it.number === strike.by)) yield { weight: 60, key: `strikes ${strike.by} ${whose}`, words: [who(strike.by), ' fires a superweapon at ', who(whose)] }
    }
    const usual = alive.reduce((sum, it) => sum + it.units, 0) / left
    for (const { number, units } of alive) {
      const before = this.unitsOf(number, LOSES), long = this.unitsOf(number, GROWS)
      // The more he had the more it is worth a word.
      if (before !== null && before >= Math.max(ARMY, usual) && units * 2 <= before) yield { weight: 60 + Math.min(19, before / 20), key: `lost ${number}`, words: [who(number), ' has lost half their army in two minutes'] }
      if (long !== null && long >= ARMY && units >= 2 * long && units >= 80) yield { weight: 32, key: `grown ${number}`, words: [who(number), ' has doubled their army in five minutes'] }
    }
    const ready = alive.reduce((sum, it) => sum + it.ready, 0), armed = alive.filter(it => it.ready > 0)
    if (ready === 1) yield { weight: 50, key: 'ready', step: 1, holds: ready, words: [who(armed[0]!.number), ' has a superweapon ready'] }
    else if (ready > 2) yield { weight: 48, key: 'ready', step: stepOf(READY, ready)!, holds: ready, words: [`${count(ready)} superweapons are ready`] }

    for (const { between: [one, other], count: many, ...place } of fights) {
      if (many < FIGHT || !this.haveFought(one, other, at)) continue
      const weight = 40 + Math.min(19, many / 15), base = this.baseAt(place, stands)
      if (base === one || base === other) {
        const attacker = base === one ? other : one
        if (at - (this.hits.get(`${attacker} ${base}`) ?? -Infinity) < HITS) yield { weight, key: `base ${attacker} ${base}`, words: [who(attacker), ' attacks the base of ', who(base)] }
        continue
      }
      const spot = base === 'nobody' ? this.places.filter(it => isNear(it, place, AT_PLACE)).sort((a, b) => Math.hypot(a.x - place.x, a.y - place.y) - Math.hypot(b.x - place.x, b.y - place.y))[0] : undefined
      const key = `fight ${Math.min(one, other)} ${Math.max(one, other)}`
      if (spot) yield { weight: weight + 5, key, words: [who(one), ' and ', who(other), spot.what === 'bridge' ? ` fight for ${this.places.filter(it => it.what === 'bridge').length > 1 ? 'a' : 'the'} bridge` : ' fight for a tech building'] }
      else if (base === 'nobody') yield { weight: weight - 5, key, words: [who(one), ' and ', who(other), ' fight in the open'] }
    }

    const most = (of: (it: Person) => number): [Person, number, number] => {
      const [first, second] = [...alive].sort((a, b) => of(b) - of(a))
      return [first!, of(first!), of(second!)]
    }
    // Those who are out may have beaten more.
    const [victor, next] = [...persons].sort((a, b) => b.beaten - a.beaten), { beaten } = victor!, won = stepOf(BEATEN, beaten)
    if (won && victor!.isAlive && beaten > (next?.beaten ?? 0)) yield { weight: 35 + Math.min(10, beaten), key: `beaten ${victor!.number}`, step: won, words: [who(victor!.number), ` has beaten ${few(beaten)} others, more than anyone else`] }
    const [rich, income, less] = most(it => it.income)
    if (income >= 5000 && less > 0 && income > 2 * less) yield { weight: 34, key: `rich ${rich.number}`, words: [who(rich.number), ` makes ${dollars(income)} a minute, more than twice as much as anyone else`] }
    for (const [name, of] of [['black markets', it => it.sources.markets], ['supply drop zones', it => it.sources.zones], ['hackers', it => it.sources.hackers]] as const satisfies readonly (readonly [string, (it: Person) => number])[]) {
      const [owner, many, others] = most(of), step = stepOf(PLENTY, many)
      if (step && many > others) yield { weight: 30, key: `${name.replaceAll(' ', '-')}`, step, words: [who(owner.number), ` has ${many} ${name}, more than anyone else`] }
    }
    const [strong, units, other] = most(it => it.units), step = stepOf(ARMIES, units)
    if (step && units > 1.2 * other) yield { weight: 28, key: 'largest', step, words: [who(strong.number), ` has the largest army: ${units} units`] }
    if (left === 2) yield { weight: 20, key: 'duel', words: [who(a!.number), ` has ${a!.units} units, `, who(b!.number), ` ${b!.units}`] }
    const last = persons.reduce((last, it) => Math.max(last, it.outAt ?? 0), 0), quiet = Math.floor((at - last) / 600) * 10
    // Who begins to look in the middle may not know of everybody when he fell.
    if (quiet > 0 && left < persons.length && (this.since < 5 || persons.every(it => it.isAlive || it.outAt !== null))) yield { weight: 26, key: `quiet ${last} ${quiet}`, holds: left, words: [`Nobody has fallen for ${few(quiet)} minutes`] }
  }

  private baseAt(place: Place, stands: readonly Stands[]): Ground {
    const has = new Map<number, number>()
    for (const it of stands) if (it.counts < 1 && isNear(it, place, AT_BASE)) has.set(it.owner, (has.get(it.owner) ?? 0) + 1)
    const [first, second] = [...has].sort((a, b) => b[1] - a[1])
    if (!first || first[1] < 3) return 'nobody'
    return first[1] >= 3 * (second?.[1] ?? 0) ? first[0] : 'several'
  }
}
