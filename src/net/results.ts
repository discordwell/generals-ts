// What a room keeps of its matches that are over (record.ts), for the page of its host. A machine that plays for all says how one ended. Where the computers of the players work it out their pages do, and it counts when they agree; a referee counts
// before them. All of it goes with the room.

import { fromBytes, list, Malformed, record, text, toBytes, uint, upTo, type ValueOf } from './bytes.ts'
import type { Machines } from './machines.ts'
import { MOST, type Seat, SLOTS } from './protocol.ts'
import { agreed, type Ending, type Result, result, resultOf, withoutSet } from './record.ts'
import type { Referee } from './referee.ts'
import type { Shelf } from './shelf.ts'

/** So many stay. */
const KEEPS = 50
/** Milliseconds: so long the pages of the others have when most have said how it ended, as long as it runs, and when it is over. So long a referee has, and a machine. */
const LOOKS_ON = 60_000, SAYS = 5000, JUDGES = 25_000, COMES = 600_000

/** A match whose record has not come yet, as the shelf keeps it with the room */
export const begun = record({
  began: uint, number: uint,
  /** By which name the machine knows it that plays it, or '' */
  match: text(40),
  settings: text(0x1000), pack: text(MOST.value), names: list(record({ slot: upTo(SLOTS - 1), name: text(MOST.name) }), SLOTS),
})
/** So many at once: of one the players still look at the end while the next one has begun. */
export const MOST_OPEN = 8
type Begun = ValueOf<typeof begun>
const kept = list(result, KEEPS)
interface Open extends Omit<Begun, 'names'> {
  names: Map<number, string>
  /** What the pages of the players have said, by their tokens, and when somebody has said something first */
  said: Map<string, Ending>
  saidAt: number
  overAt: number | null
  /** Who still played it when it was last looked at, by their tokens */
  players: readonly string[]
  referee: Referee | null
}
/** What a room knows of the match that runs */
export interface Running {
  number: number
  /** 'over': everybody has left it. */
  isOver: boolean
  /** Of those who still play it and are here */
  players: readonly string[]
}

export class Results {
  /** Each with a number that goes up with every change. */
  readonly all: { version: number; result: Result }[] = []
  private open: Open[] = []
  private version = 0
  private isChanged = false

  /** `names`: of a room that stands again */
  begins(one: Omit<Begun, 'names'>, names: Begun['names'] = []): void {
    const settings = withoutSet(one.settings).slice(0, 0x1000)
    this.open = [...this.open.filter(({ number }) => number !== one.number), { ...one, settings, names: new Map(names.map(({ slot, name }) => [slot, name])), said: new Map(), saidAt: 0, overAt: null, players: [], referee: null }].slice(-MOST_OPEN)
  }
  /** Who sits there as long as this match runs. Names change, and somebody comes late. */
  sit(number: number, seats: readonly Seat[]): void {
    const names = this.find(number)?.names
    if (names) for (const { kind, place, name } of seats) if (kind === 'player') names.set(place, name)
  }
  judges(number: number, referee: Referee): void {
    const open = this.find(number)
    if (open) open.referee = referee
  }
  /** Somebody who plays it has seen how it ended. */
  says(number: number, token: string, ending: Ending, now: number): void {
    const open = this.find(number)
    if (!open || open.match !== '') return
    if (!open.said.has(token)) open.saidAt = now
    open.said.set(token, ending)
  }
  /** A machine plays it from now on, which knows it by this name. */
  goesOver(number: number, match: string): void {
    const open = this.find(number)
    if (open) Object.assign(open, { match, referee: null, said: new Map() })
  }
  /** It goes on from an earlier moment, as another one. */
  takeBack(number: number): void {
    this.open = this.open.filter(open => open.number !== number)
    const one = this.all.find(({ result }) => result.number === number)
    if (one) Object.assign(one, { version: ++this.version, result: { ...one.result, isTakenBack: true } })
    this.isChanged = true
  }
  private find(number: number): Open | undefined { return this.open.find(open => open.number === number) }

  /** `running`: the last match of the room. */
  step(now: number, running: Running | null, machines: Machines | null): void {
    for (const open of [...this.open]) {
      if (running?.number !== open.number || running.isOver) open.overAt ??= now
      else open.players = running.players
      const since = now - (open.overAt ?? now), result = open.match === '' ? this.ofPlayers(open, now) : this.ofMachine(open, machines)
      if (result) {
        this.all.push({ version: ++this.version, result })
        this.all.splice(0, this.all.length - KEEPS)
        this.isChanged = true
      }
      if (!result && since <= (open.match === '' ? JUDGES + SAYS : COMES)) continue
      this.open = this.open.filter(other => other !== open)
    }
  }
  private ofMachine(open: Open, machines: Machines | null): Result | null {
    const said = machines?.recordOf(open.match)
    return said ? resultOf({ ...open, settings: said.settings, names: open.names }, { ...said, by: said.isOfPage ? 'page' : 'machine', same: 1, otherwise: 0 }, said.recording) : null
  }
  private ofPlayers(open: Open, now: number): Result | null {
    const { said, saidAt, overAt, players, referee } = open, winners = referee?.winners ?? null
    if (said.size === 0) return null
    // Whoever leaves it has said before how it ended, if he knew.
    const areAll = players.every(token => said.has(token))
    // As long as it runs the word of one page is not enough: it might say what is not so, and the match goes on.
    const areMost = players.filter(token => said.has(token)).length * 2 > players.length
    const isTime = overAt === null ? !referee && areMost && (areAll || now - saidAt > LOOKS_ON) : (areAll || now - overAt > SAYS) && (!referee || winners !== null || referee.isGone || now - overAt > JUDGES)
    const settled = isTime ? agreed([...said.values()], winners) : null
    return settled && resultOf(open, settled)
  }

  /** The name under which they lie on the shelf beside a room with this code, like a state of a match that has the number 0. Null: there is nothing. */
  nameFor(code: string): string | null { return this.all.length > 0 ? `${code}-0` : null }
  /** What the shelf keeps with the room itself */
  get begun(): Begun[] { return this.open.map(({ began, number, match, settings, pack, names }) => ({ began, number, match, settings, pack, names: [...names].map(([slot, name]) => ({ slot, name })) })) }
  /** Writes down what has changed. */
  keep(shelf: Shelf, code: string): void {
    const name = this.nameFor(code)
    if (!this.isChanged || !name) return
    this.isChanged = false
    shelf.begin(name, toBytes(kept, this.all.map(({ result }) => result)))
  }
  /** The room has another code from now on, or is no more. */
  goesTo(shelf: Shelf | null, code: string): void {
    if (this.nameFor(code)) shelf?.remove(`${code}-0`)
    this.isChanged = true
  }
  /** And what was written down. */
  static of(shelf: Shelf, code: string, begun: readonly Begun[]): Results {
    const own = new Results(), bytes = shelf.read(`${code}-0`)
    for (const { names, ...one } of begun) own.begins(one, names)
    try {
      if (bytes) own.all.push(...fromBytes(kept, bytes).map(result => ({ version: ++own.version, result })))
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
    }
    return own
  }
}
