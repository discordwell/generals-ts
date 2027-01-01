// What is the matter with an evening, in words for whoever sits beside the host, and what is to be done about it. It is told what was seen of the two relays and the two machines that play, and when. It does nothing itself, so a test can
// break everything without a machine (test/eveningside.test.ts).
//
// Two rules hold for all that it wants done: never two things at once, and nothing that throws somebody out of a match.

import { SLOTS } from '../../src/net/protocol.ts'
import type { RoomSeen } from '../../src/net/room.ts'
import type { RoomsSeen } from '../relay/rooms.ts'
import type { Beat } from './eye.ts'

export const FOUR = ['relay1', 'relay2', 'machine1', 'machine2'] as const
export type Who = (typeof FOUR)[number]
export const NAMES: { [who in Who]: string } = { relay1: 'The first relay', relay2: 'The second relay', machine1: 'The first machine', machine2: 'The second machine' }
const OTHER: { [who in Who]: Who } = { relay1: 'relay2', relay2: 'relay1', machine1: 'machine2', machine2: 'machine1' }
const isRelay = (who: Who): boolean => who.startsWith('relay')

/** Starts it, ends one that does not answer so that it is started again, takes away our own old logs, or leads the address of the evening there. */
export interface Deed { kind: 'start' | 'restart' | 'clean' | 'lead'; who: Who }
/** What the page shows. `wait`: something is wrong and is being mended. `act`: somebody has to do something. */
export interface Saying {
  colour: 'well' | 'wait' | 'act'
  text: string
  /** `copy`: puts `link` into the clipboard. `again`: starts all that does not answer, whatever is lost by it. */
  button?: { kind: 'copy' | 'again'; text: string; link?: string }
}

const SECOND = 1000, MINUTE = 60 * SECOND
/** So long without a beat, and our line to a machine is dead. */
const DEAF = 6 * SECOND
/** So long a program may be silent that runs, until it is ended and started again. By then everybody has gone to the other one. */
const HUNG = 20 * SECOND
/** So long a program has answered from within until somebody asks why nobody gets to it, and so long nobody does. */
const SETTLED = 6 * SECOND
/** So long a program that runs may take to answer, on a machine with much to do, before anybody says that it is gone. */
const QUIET = 3 * SECOND
/** So long nothing of it runs: what starts it again is dead too. */
const DEAD = 3 * SECOND
/** What is tried once more, after so long, and then after twice that. */
const TRIES = 5 * SECOND, LONGEST = MINUTE
/** So long the page still says that something was wrong. */
const TOLD = MINUTE
/** Megabytes. */
export const LITTLE_DISK = 1000, LITTLE_MEMORY = 300
const CLEANS = 5 * MINUTE
/** So long nobody gets to the first relay until the address of the evening is led to the second one. */
const GONE = MINUTE
/** So long a match may be behind its own clock until somebody reads of it, and with how much of its speed it is in order. */
const SLOW = 30 * SECOND, FULL_SPEED = 0.85
const STANDS = 8 * SECOND
/** So long the page waits before it tells of what may be over at once. */
const PATIENCE = 2 * SECOND
/** So many at once, and a quarter of all: that is no accident of each. */
const MANY = 3, AT_ONCE = 10 * SECOND
const LAST_HOUR = 60 * MINUTE

interface Known {
  beat: Beat | null
  heardAt: number
  /** When its program has last answered, and when something of it was last seen running. */
  answeredAt: number
  ranAt: number
  /** Since when it answers, each time it is asked. */
  wellSince: number
  /** Whether it answers where the guests come, and since when it does not. */
  isShut: boolean
  shutAt: number
  /** It has an address, so somebody knows that. One that calls the relays has none, and there these say whether it is there. */
  hasDoor: boolean
}
interface Trouble {
  since: number
  /** For the page, and for the log when it lasts. */
  now: string
  /** For both when it is over. */
  over: (time: string) => string
  /** Only for the log: nobody who plays notices it. */
  isQuiet?: boolean
  /** What is over sooner was nothing. */
  least?: number
  /** Of one of the four, whatever it is: nobody hears it, or nobody gets to it. As it changes it stays one thing, and is told as the worst that it was. */
  worst?: number
  /** What was done about it. */
  deed?: string
  isTold?: boolean
}
type Found = Omit<Trouble, 'since' | 'isTold'> & { key: string; since?: number; colour?: Saying['colour']; button?: Saying['button'] }

/** 4 seconds, 3 minutes. */
export function span(time: number): string {
  const seconds = Math.max(1, Math.round(time / SECOND)), minutes = Math.round(seconds / 60), hours = Math.round(minutes / 60)
  const say = (count: number, what: string): string => `${count} ${what}${count === 1 ? '' : 's'}`
  return seconds < 100 ? say(seconds, 'second') : minutes < 100 ? say(minutes, 'minute') : say(hours, 'hour')
}

/** What a machine says of a match that it cannot play. */
export const CANNOT = /a match cannot begin: (.*)/

export interface WatchOptions {
  /** Where the guests find each relay, the first one at the address of the evening: https://A. '': there is no second one. */
  urls: { relay1: string; relay2: string }
  /** A second one that there is not. */
  absent?: readonly Who[]
  /** Somebody has said how the address of the evening is led to another machine. */
  canLead?: boolean
  /** When the machines are no longer ours. Null: nobody has said so. */
  until: number | null
  log: (line: string) => void
}
export class Watch {
  private readonly four: { [who in Who]: Known }
  private readonly options: WatchOptions
  private readonly all: readonly Who[]
  private readonly troubles = new Map<string, Trouble>()
  private last: { text: string; at: number } | null = null
  private readonly tried = new Map<string, { times: number; at: number }>()
  private room: RoomSeen | null = null
  private roomAt: Who | null = null
  private leader: Who | null = null
  /** How far the clock of the match was, and when. */
  private clock: { seconds: number; at: number }[] = []
  /** Since when the name of the evening leads to our relays, or no longer does. Null: it has never done so. */
  private named: { isOurs: boolean; since: number } | null = null
  private readonly gone = new Map<number, number>()
  /** When we have last seen none of them. */
  private blindAt = -Infinity
  /** Who has lost his line at the same moment as many others, until most of them are back. */
  private together: { at: number; places: ReadonlySet<number> } | null = null
  /** Who was gone for a while and is back, until nobody more comes back: one line for all of them. */
  private back: { places: number[]; longest: number; at: number } | null = null
  /** Since when people sit in the room without a match. */
  private waitsSince: number | null = null
  /** For the line at the end of a match. */
  private match: { began: number; game: number; people: Set<number>; fell: number; longestStand: number } | null = null

  constructor(options: WatchOptions, now: number) {
    this.options = options
    this.all = FOUR.filter(who => !options.absent?.includes(who))
    const fresh = (): Known => ({ beat: null, heardAt: now, answeredAt: now, ranAt: now, wellSince: now, isShut: false, shutAt: now, hasDoor: false })
    this.four = { relay1: fresh(), relay2: fresh(), machine1: fresh(), machine2: fresh() }
  }

  // What it is told

  hear(who: Who, beat: Beat, now: number): void {
    const known = this.four[who]
    Object.assign(known, { beat, heardAt: now })
    if (beat.programs.length > 0) known.ranAt = now
    if (beat.answers === null) known.wellSince = Infinity
    else {
      known.wellSince = Math.min(known.wellSince, now)
      known.answeredAt = now
    }
    for (const line of beat.log) this.read(who, line)
  }
  /** Whether it answers at the address by which guests come, or the relays. */
  door(who: Who, isOpen: boolean, now: number): void {
    const known = this.four[who]
    known.hasDoor = true
    if (known.isShut === isOpen) Object.assign(known, { isShut: !isOpen, shutAt: now })
  }
  /** Whether the name by which people come leads here, where there is one before the relays. */
  name(isOurs: boolean, now: number): void {
    if (this.named ? this.named.isOurs !== isOurs : isOurs) this.named = { isOurs, since: now }
  }
  /** What the programs themselves say that nobody sees from outside. */
  private read(who: Who, line: string): void {
    const { log } = this.options
    const words: [RegExp, string][] = [
      [/the sums differ before step/, 'has come to another state than the one that plays, and takes the whole match anew'],
      [/it has broken off \((.*)\)/, 'has had a fault, and its program starts again'],
      [/is no longer written down|this state is not kept/, 'can write nothing down any more'],
      [/is not taken: (.*)/, 'could not make the page'],
      [CANNOT, 'cannot begin the match'],
    ]
    for (const [sign, what] of words) if (sign.test(line)) log(`${NAMES[who]} ${what}.`)
  }

  // What is seen in it

  /** A machine without an address, which the relay where the room is does not hear. */
  private isMissedByRelays(who: Who, now: number): boolean {
    if (isRelay(who) || this.four[who].hasDoor) return false
    return this.processes(this.roomAt === 'relay2' ? 'relay2' : 'relay1', now).some(({ machines }) => machines[who === 'machine1' ? 0 : 1] === null)
  }
  private processes(who: 'relay1' | 'relay2', now: number): RoomsSeen[] {
    const { beat, heardAt } = this.four[who]
    return now - heardAt < DEAF ? beat?.relay?.processes.flatMap(({ seen }) => seen ?? []) ?? [] : []
  }
  /** That of the evening is the one with the most people. Those who are out of its match may be more, in a room beside it. */
  private findRoom(now: number): void {
    const all = (['relay1', 'relay2'] as const).flatMap(who => this.processes(who, now).flatMap(({ rooms }) => rooms.filter(({ isBeside }) => !isBeside).map(room => ({ who, room }))))
    const count = ({ room }: (typeof all)[number]): number => room.people.filter(({ isHere }) => isHere).length + (room.phase === 'room' ? 0 : 0.5)
    const [found] = all.sort((a, b) => count(b) - count(a))
    if (!found || (count(found) < 1 && this.roomAt !== null && found.who !== this.roomAt)) return
    // A room that has got a new link is the same one.
    const { room } = this, isSame = room !== null && (found.room.code === room.code || (found.who === this.roomAt && found.room.game === room.game && found.room.game > 0))
    if (isSame && this.roomAt !== found.who) this.options.log(`The room has gone over to ${NAMES[found.who].toLowerCase()}, with ${found.room.people.length} people.`)
    if (!isSame) {
      this.match = null
      this.clock = []
      this.gone.clear()
    }
    this.room = found.room
    this.roomAt = found.who
  }
  /** The machine that leads the match, as the relays hear it. */
  private findMatch(now: number): { seconds: number; isOver: boolean } | null {
    const states = (['relay1', 'relay2'] as const).flatMap(who => this.processes(who, now)).flatMap(({ machines }) => machines.slice(0, 2).map((state, i) => ({ state, who: FOUR[2 + i]! })))
    // One whose line is there again still says it for a moment, without anybody.
    const [found] = states.filter(({ state }) => state && state.match !== '').sort((a, b) => b.state!.here - a.state!.here)
    if (!found) return null
    if (this.leader !== null && this.leader !== found.who && this.match) this.options.log(`${NAMES[found.who]} has taken over the match.`)
    this.leader = found.who
    return found.state
  }
  private has(who: Who): boolean { return this.all.includes(who) }
  private get here(): number { return this.room?.people.filter(({ isHere }) => isHere).length ?? 0 }
  /** Who is there, how many should be, and how long they have waited for a match. */
  private count(now: number): string {
    const { room, waitsSince } = this
    if (!room || this.here === 0) return 'Nobody is in the room.'
    const players = room.people.filter(({ place, isOut, isHere }) => place < SLOTS && (isHere || !isOut)), here = players.filter(({ isHere }) => isHere).length
    const of = room.phase === 'room' ? room.places : players.length
    return `${here} of ${of} are here.${waitsSince !== null && now - waitsSince > 3 * MINUTE ? ` The first one has waited for ${span(now - waitsSince)}.` : ''}`
  }

  private find(now: number): Found[] {
    // Four that are gone at the same moment: then it is this computer, and the evening goes on.
    if (this.all.every(who => now - this.four[who].heardAt > QUIET)) {
      const since = Math.max(...this.all.map(who => this.four[who].heardAt))
      this.blindAt = now
      return now - since > DEAF ? [{ key: 'ours', since, now: 'Our own computer has no line, and sees nothing. The match does not need it.', over: time => `Our own computer had no line for ${time}. What was meanwhile nobody has seen.` }] : []
    }
    const all: Found[] = [], { relay1, relay2 } = this.four, isPlaying = this.room?.phase === 'playing'
    for (const who of this.all) {
      const { beat, heardAt, answeredAt, wellSince, isShut, shutAt } = this.four[who], name = NAMES[who], other = this.four[OTHER[who]], isOtherWell = this.has(OTHER[who]) && now - other.answeredAt < DEAF && !other.isShut
      // Each of them comes back by itself when our own line does, and who knocked meanwhile has knocked in vain.
      const isDeaf = now - Math.max(heardAt, this.blindAt) > DEAF, isSilent = !isDeaf && answeredAt < heardAt && (now - answeredAt > QUIET || !beat?.programs.some(({ part }) => part === 'program')), isInUse = isRelay(who) ? this.roomAt === who : this.leader === who
      const helped = !isOtherWell ? '' : isInUse ? ' The other one takes over.' : isRelay(who) ? ' The room is at the other one.' : isPlaying ? ' The match goes on with the other one.' : ' The other one can play.'
      const is = (worst: number, since: number, now: string, over: (time: string) => string, isQuiet = false): void => void all.push({ key: who, worst, since, now, over, isQuiet })
      if (isSilent) is(3, answeredAt, `${name} is gone.${helped} We are starting it again.`, time => `${name} was gone for ${time} and is back.`)
      else if (isDeaf && (isShut || this.isMissedByRelays(who, now))) is(3, heardAt, `${name} cannot be reached.${helped}`, time => `${name} could not be reached for ${time} and is back.`)
      else if (isDeaf && who === 'relay1' && this.tried.has('lead')) is(3, heardAt, 'The first relay is gone, and the address of the evening leads to the second one.', time => `The first relay is back after ${time}. Is the address of the evening to lead there again?`, true)
      // The guests come all the same.
      else if (isDeaf) is(1, heardAt, `We cannot see ${name.toLowerCase()}, but it answers.`, time => `We could not see ${name.toLowerCase()} for ${time}, but it answered.`, true)
      else if (isShut && now - wellSince > SETTLED && now - shutAt > QUIET && now - this.blindAt > 2 * DEAF) is(2, shutAt, `${name} runs, but nobody gets to it: what stands before it is dead.${helped}`, time => who === 'relay1' && this.tried.has('lead') ? `Nobody got to the first relay for ${time}. The address of the evening leads to the second one now.` : `Nobody got to ${name.toLowerCase()} for ${time}. It is well again.`)
      if (!beat || isDeaf) continue
      if (beat.disk.free < LITTLE_DISK) all.push({ key: `${who} disk`, isQuiet: true, now: `The disk of ${name.toLowerCase()} is almost full.`, over: time => `The disk of ${name.toLowerCase()} was almost full for ${time}.` })
      if (beat.memory.free < LITTLE_MEMORY) all.push({ key: `${who} memory`, isQuiet: true, least: 10 * SECOND, now: `${name} has hardly any memory left.`, over: time => `${name} had hardly any memory for ${time}.` })
      if (beat.relay?.warning) all.push({ key: `${who} warning`, isQuiet: true, now: beat.relay.warning, over: () => `${name} knows its guests apart again.` })
    }
    if (this.named?.isOurs === false && now - this.named.since > DEAF) {
      all.push({ key: 'name', since: this.named.since, now: 'The name of the evening does not lead to us any more. Whoever plays goes on, and nobody new gets in by the link.', over: time => `The name of the evening did not lead to us for ${time}.` })
    }
    if (this.has('relay2') && relay1.beat && relay2.beat && now - relay1.answeredAt < DEAF && now - relay2.answeredAt < DEAF && this.processes(this.roomAt === 'relay2' ? 'relay2' : 'relay1', now).some(({ hasSecond }) => hasSecond === false)) {
      all.push({ key: 'no second', isQuiet: true, least: 10 * SECOND, now: 'The two relays do not hear each other, and none could take over now.', over: time => `The two relays did not hear each other for ${time}.` })
    }
    return all
  }
  private findInMatch(now: number): Found[] {
    const all: Found[] = [], match = this.findMatch(now), { room } = this
    const isOn = match !== null && !match.isOver && room?.phase === 'playing'
    if (isOn) this.clock.push({ seconds: match.seconds, at: now })
    else this.clock = []
    // A match that has gone back begins anew here.
    if (this.clock.length > 1 && this.clock.at(-1)!.seconds < this.clock.at(-2)!.seconds) this.clock.splice(0, this.clock.length - 1)
    while (this.clock.length > 1 && now - this.clock[1]!.at > SLOW) this.clock.shift()
    const [first] = this.clock, last = this.clock.at(-1)
    if (first && last) {
      const stoodSince = this.clock.find(({ seconds }) => seconds === last.seconds)!.at, stood = now - stoodSince, ran = (last.seconds - first.seconds) * SECOND, isStanding = stood > STANDS
      if (this.match) this.match.longestStand = Math.max(this.match.longestStand, stood > 2 * SECOND ? stood : 0)
      const isMost = this.here * 2 < (room?.people.length ?? 0)
      if (isStanding) {
        all.push({ key: 'stands', since: stoodSince, over: last.seconds === 0 ? time => `The match has waited for ${time} until all had loaded it.` : time => `The clock of the match stood still for ${time}.`,
          now: isMost ? 'The match waits, since more than half have lost their connection.' : last.seconds === 0 ? 'The match waits until all have loaded it.' : 'The clock of the match stands still. If the host has made a pause, Shift and P ends it.' })
      } else if (now - first.at > SLOW * 0.9 && this.isSlow() && !this.troubles.has('stands')) {
        all.push({ key: 'slow', least: 15 * SECOND, now: `The match runs at ${Math.round(ran / (now - first.at) * 100)} % of its speed: its machine has too much to do.`, over: time => `The match was too slow for ${time}.` })
      }
    }
    this.tally(now, isOn)
    const lately = [...this.gone].filter(([, at]) => now - at < AT_ONCE).map(([place]) => place), isMany = (count: number, of: number): boolean => count >= MANY && count * 4 >= of
    if (room && room.phase !== 'room' && isMany(lately.length, room.people.length) && lately.length > (this.together?.places.size ?? 0)) this.together = { at: this.together?.at ?? now, places: new Set(lately) }
    if (this.together) {
      const { at, places } = this.together, missing = [...places].filter(place => this.gone.has(place)).length
      if (!isMany(missing, places.size) || room?.phase === 'room') this.together = null
      // When a relay has died all lose their line, and have it again within some seconds.
      else all.push({ key: 'many', since: at, ...(this.isMoving(now) && { least: AT_ONCE }), over: time => `${places.size} had lost their connection at the same time, and it took ${time} until most were back.`,
        now: now - at < 30 * SECOND ? `${missing} have lost their connection at the same time. They come back by themselves.` : `${missing} of ${places.size} who lost their connection at the same time are not back yet.` })
    }
    if (isOn && this.leader && this.has(OTHER[this.leader])) {
      const second = OTHER[this.leader], { beat, answeredAt } = this.four[second]
      if (now - answeredAt < DEAF && beat?.machine && (beat.machine.wrote ?? Infinity) > 90) all.push({ key: 'not followed', isQuiet: true, least: 10 * SECOND, now: 'The second machine does not follow the match yet. If the first one dies now the match waits for it.', over: time => `The second machine did not follow the match for ${time}.` })
    }
    return all
  }
  /** In each third of that time: one standstill does not make a match slow. */
  private isSlow(): boolean {
    const { clock } = this, [first] = clock, last = clock.at(-1)!, third = (last.at - first!.at) / 3
    const marks = [0, 1, 2, 3].map(i => clock.findLast(({ at }) => at <= first!.at + i * third)!)
    return marks.slice(1).every(({ seconds, at }, i) => (seconds - marks[i]!.seconds) * SECOND < (at - marks[i]!.at) * FULL_SPEED)
  }
  /** A relay is gone, or has been until now: then all lose their line for a moment, and it is not theirs. */
  private isMoving(now: number): boolean {
    return [...this.troubles.keys()].some(key => key === 'relay1' || key === 'relay2') || (this.last !== null && now - this.last.at < 2 * AT_ONCE && /relay/.test(this.last.text))
  }
  /** Who comes and goes, for the line at the end of a match. */
  private tally(now: number, isOn: boolean): void {
    const { room } = this
    if (!room) return
    this.waitsSince = room.phase === 'room' && this.here > 0 ? this.waitsSince ?? now : null
    for (const { place, name, isHere, isOut, away } of room.people) {
      if (isHere) {
        const at = this.gone.get(place)
        this.gone.delete(place)
        if (at !== undefined && now - at > 20 * SECOND && this.match) this.back = { places: [...this.back?.places ?? [], place], longest: Math.max(this.back?.longest ?? 0, now - at), at: now }
      } else if (!this.gone.has(place) && !isOut && name !== '') {
        this.gone.set(place, now - away)
        if (this.match && !this.isMoving(now)) this.match.fell += 1
      }
    }
    if (this.back && now - this.back.at > 5 * SECOND) {
      const { places, longest } = this.back
      this.options.log(places.length > 3 ? `${places.length} people were gone for up to ${span(longest)} and are back.` : `Player ${places.map(place => place + 1).join(', ')} was gone for ${span(longest)} and is back.`)
      this.back = null
    }
    for (const place of this.gone.keys()) if (!room.people.some(person => person.place === place)) this.gone.delete(place)
    if (isOn && !this.match) {
      this.match = { began: now, game: room.game, people: new Set(), fell: 0, longestStand: 0 }
      this.options.log(`Match ${room.game} has begun with ${room.people.filter(({ place }) => place < SLOTS).length} people.`)
    }
    if (this.match && isOn) for (const { place } of room.people) if (place < SLOTS) this.match.people.add(place)
    if (this.match && !isOn && (room.phase === 'room' || this.findMatch(now)?.isOver)) {
      const { began, game, people, fell, longestStand } = this.match
      this.options.log(`Match ${game} is over after ${span(now - began)}. ${people.size} people were in it, ${fell} times somebody lost his connection, and ${longestStand > 0 ? `the clock stood still for ${span(longestStand)} at the longest` : 'the clock never stood still'}.`)
      this.match = null
    }
  }

  /** Each second. */
  look(now: number): Saying {
    this.findRoom(now)
    const found = [...this.find(now), ...this.findInMatch(now)], { log, until } = this.options
    for (const { key, since = now, now: text, over, isQuiet = false, least = 0, worst = 0 } of found) {
      const trouble: Trouble = this.troubles.get(key) ?? { since, now: text, over, worst }
      Object.assign(trouble, { now: text, isQuiet, least, ...(worst >= trouble.worst! && { over, worst }) })
      this.troubles.set(key, trouble)
      if (!trouble.isTold && now - trouble.since > 30 * SECOND) {
        trouble.isTold = true
        log(`${text} That has been so for ${span(now - trouble.since)}.`)
      }
    }
    for (const [key, { since, over, isQuiet, least = 0, worst = 0, deed = '' }] of this.troubles) {
      if (found.some(other => other.key === key)) continue
      this.troubles.delete(key)
      if (now - since < least) continue
      const text = over(span(now - since))
      log(text + deed)
      if (!isQuiet || worst > 1) this.last = { text, at: now }
    }
    return this.say(now, until)
  }
  private say(now: number, until: number | null): Saying {
    const since = (who: Who): number => {
      const trouble = this.troubles.get(who)
      return trouble && !trouble.isQuiet ? now - trouble.since : 0
    }
    const isLost = (who: Who): boolean => since(who) > PATIENCE, lostFor = (...both: [Who, Who]): number => Math.min(...both.filter(who => this.has(who)).map(who => (isLost(who) ? since(who) : 0)))
    const { urls } = this.options
    const noRelay = lostFor('relay1', 'relay2')
    if (noRelay > 0) {
      if (noRelay < 90 * SECOND) return { colour: 'wait', text: 'Nobody can play at the moment. We are at it, and the match goes on by itself. Nobody should close the page.' }
      return { colour: 'act', text: `Nobody has been able to play for ${span(noRelay)}. Tell the viewers that it takes a while.`, button: { kind: 'again', text: 'Start everything again' } }
    }
    if (lostFor('machine1', 'machine2') > MINUTE) {
      return this.room?.phase === 'playing'
        ? { colour: 'act', text: 'No machine plays the match any more. It is kept here, and goes on when a machine is there again: whoever looks after them can put another one in its place. To give the match up the host presses Escape and End match, and takes the tick from Anti-maphack in the room.', button: { kind: 'again', text: 'Start the machines again' } }
        : { colour: 'act', text: 'There is no machine for the match. The host takes the tick from Anti-maphack in the room, and everybody can play.', button: { kind: 'again', text: 'Start the machines again' } }
    }
    // When the name of the evening has been led to the second one the old links are good again.
    if (isLost('relay1') && !this.named?.isOurs && this.four.relay1.isShut && this.roomAt === 'relay2' && this.room && since('relay1') > 10 * SECOND) {
      return { colour: 'wait', text: `The first relay is gone, and all go on at the second one. ${this.count(now)} Whoever opens the link for the first time needs a new one.`, button: { kind: 'copy', text: 'Copy the new link', link: `${urls.relay2}/${this.room.code}` } }
    }
    if (this.troubles.has('name') && !isLost('relay1') && this.room) {
      return { colour: 'wait', text: this.troubles.get('name')!.now, button: { kind: 'copy', text: 'Copy a link without the name', link: `${urls.relay1}/${this.room.code}` } }
    }
    if (until !== null && until - now < LAST_HOUR) return { colour: 'act', text: until > now ? `The four machines end in ${span(until - now)}. Tell whoever has rented them.` : 'The time of the four machines is over. They may end at any moment.' }
    // What stops everybody comes before what has a second one.
    const [worst] = [...this.troubles].filter(([, { isQuiet, since, least = 0 }]) => !isQuiet && now - since > Math.max(PATIENCE, least)).sort(([a], [b]) => Number(b === 'stands') - Number(a === 'stands'))
    if (worst) return { colour: 'wait', text: worst[1].now }
    return { colour: 'well', text: this.last && now - this.last.at < TOLD ? `${this.last.text} ${this.count(now)}` : `All is well. ${this.count(now)}` }
  }

  // What is to be done

  /** One thing, or nothing. Whoever asks does it before he asks again. */
  next(now: number): Deed | null {
    const { relay1, relay2 } = this.four, isSecondWell = this.has('relay2') && now - relay2.answeredAt < DEAF && !relay2.isShut
    // When only what stands before it is dead it answers from within all the same. With people in its room it is our own way there that is broken.
    const hasGuests = now - relay1.answeredAt < DEAF && this.roomAt === 'relay1' && this.here > 0
    if (this.options.canLead && relay1.isShut && now - relay1.shutAt > GONE && !hasGuests && isSecondWell && this.may('lead', now, CLEANS)) return { kind: 'lead', who: 'relay2' }
    for (const who of this.all) {
      const { beat, heardAt, answeredAt, ranAt } = this.four[who]
      if (!beat || now - heardAt > DEAF) continue // What cannot be reached cannot be mended.
      const parts = beat.programs.map(({ part }) => part)
      if (beat.disk.free < LITTLE_DISK && this.may(`clean ${who}`, now, CLEANS)) return { kind: 'clean', who }
      if (answeredAt >= heardAt) {
        this.tried.delete(`start ${who}`)
        continue
      }
      // Whoever still stands by it starts it himself.
      if (!parts.includes('program') && !parts.includes('keeper') && heardAt - Math.max(answeredAt, parts.length > 0 ? 0 : ranAt) >= DEAD && this.may(`start ${who}`, now)) return this.told({ kind: 'start', who }, ' Nothing ran there any more, and it was started from here.')
      if (parts.includes('program') && now - answeredAt > HUNG && this.isSafe(who, now) && (beat.programs.find(({ part }) => part === 'program')!.age * SECOND > HUNG) && this.may(`restart ${who}`, now, HUNG)) return this.told({ kind: 'restart', who }, ' It ran and did not answer, and was ended from here.')
    }
    return null
  }
  /** With what is wrong there the log says what was done. */
  private told(deed: Deed, words: string): Deed {
    const trouble = this.troubles.get(deed.who)
    if (trouble) trouble.deed = words
    return deed
  }
  /** Whether nobody is thrown out when it ends now: no relay has a room there, or hears that it leads a match. */
  private isSafe(who: Who, now: number): boolean {
    if (isRelay(who)) return this.four[who].isShut || this.roomAt !== who || this.here === 0
    return !(['relay1', 'relay2'] as const).some(relay => this.processes(relay, now).some(({ machines }) => machines[FOUR.indexOf(who) - 2]))
  }
  private may(what: string, now: number, each = TRIES): boolean {
    const { times, at } = this.tried.get(what) ?? { times: 0, at: -Infinity }
    if (now - at < Math.min(Math.max(LONGEST, each), each * 2 ** Math.max(0, times - 1))) return false
    this.tried.set(what, { times: times + 1, at: now })
    return true
  }
  /** For whoever tries this: what is wrong now, also what the page does not say, who has the room and who leads the match. */
  get state(): { troubles: string[]; roomAt: Who | null; leader: Who | null } { return { troubles: [...this.troubles.keys()], roomAt: this.roomAt, leader: this.leader } }
  /** All that does not answer now, for the button. */
  get silent(): Who[] { return this.all.filter(who => this.four[who].answeredAt < this.four[who].heardAt) }
}
