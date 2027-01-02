// Pages that work a match out for their room (src/host/machine.ts), as the relay sees them. For a room such a page is a machine like any other: machines.ts says to it what to play and hears how it stands. What differs is that the page calls, that the lines of the guests end
// here and go on over its own, and that it may be gone at any moment: a player closes his tab. So the relay keeps what the page writes down of the match, without reading it, and when the page is gone another one of the room goes on from there.
// What the program beside the relay writes down lies on the disk too: played.ts.

import { timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Socket } from 'node:net'
import { join } from 'node:path'
import { fromBytes, joined, Malformed, toBytes } from '../../src/net/bytes.ts'
import { type Free, fromMachine, type ToMachine, toMachine } from '../../src/net/machines.ts'
import { BROUGHT, type FromPage, fromPage, LANES, LARGE_PIECE, MOST_KEPT, MOST_SAID, PAGE_HOST, SAVED, type ToPage, toPage } from '../../src/net/pagehost.ts'
import type { Hears, Way } from './called.ts'
import type { Far, FromFar } from './goeson.ts'
import { PageDoor, stamped } from './pagedoor.ts'
import { type Kept, Played, playedIn } from './played.ts'
import { WebSocketLine } from './websocket.ts'

/** Milliseconds: so long a line that has broken off may take to come back, so long a page may say nothing, until another one goes on with the match, and between two looks. */
const BACK = 700, SILENT = 3500, LOOKS = 100
/** The same where another page has played along: to change costs less than to wait then. */
const BACK_TO_SECOND = 100
/** What was said so shortly before a page was gone it may not have heard, or not written down. */
const UNHEARD = SILENT + 1500
/** That may be said twice. The rest asks for something that happens then. */
const ONCE_MORE: readonly ToMachine['kind'][] = ['seat', 'sit', 'unseat', 'again', 'name', 'host', 'over']
/** So long after one page has begun another one begins to play along. */
const FOLLOWS = 5000
/** The same while no state of the match is here: the first one is kept after half a minute, and until then whoever plays went with nobody beside him. So early the other page has played everything from the first step on in a moment. */
const FOLLOWS_ALL = 15_000
/** A page whose program has run for so long without a fault begins to count anew. */
const STEADY = 90_000
/** Milliseconds there and back, and kbit/s with which a page was loaded: a line beyond the one or below the other is taken only if there is no better. */
const FAR = 200, THIN = 4000
/** More than any line has as its number: the numbers of the relay before are nobody's. */
const ALL = 0xFFFFFFFF
/** So much more than others is somebody worth who is named already, by `Page.worth`: as much as one thread, or some milliseconds there and back would change it each second. */
const NAMED = 999
/** So many states of a match stay: the newest one may be spoilt. */
const STATES = 2
/** So much may lie here of one match, with what is on its way here, and of it a state, packed. One of sixty-four armies has 6 MB. */
const MOST_OF_MATCH = 5 << 24, MOST_OF_STATE = 1 << 24
/** The files of a match: rust/host/src/{log,faults}.rs */
const FILE = /^(?:match|faults|state-\d{1,9})$/
/** What one line of a page may bring while it plays: at once, and for a long time in a second, with so much more for each guest. Letters for somebody who sees a battle of sixty-four have up to 40 KB a second, and go over three lines. */
const PLAYS = { burst: 1 << 25, rate: 400_000, guest: 30_000 } as const
/** The longest message of a guest: LARGEST_UP in rust/host/src/form.rs */
const OF_GUEST = 0x8000
/** Milliseconds until a page that has ended by a fault again and again begins once more, and until somebody else plays along: each time longer, since all that is kept goes to him every time. */
const LONGEST_REST = { leads: 5000, follows: 60_000 } as const
/** So many states as the page that plays keeps itself */
const MOST_STATES = 8
export const MOST_OF_PAGE = MOST_SAID + 1000

/** One page that can play. */
class Page {
  readonly code: string
  readonly token: string
  readonly life: number
  readonly threads: number
  private readonly loads: number
  /** Milliseconds there and back, as the page has measured them */
  took = 0
  readonly lanes: (WebSocketLine | null)[] = Array.from({ length: LANES }, () => null)
  heardAt: number
  goneAt: number | null = null
  match: PageMatch | null = null
  /** These of its lines have broken off while it had a match, and nobody knows what was on its way there. */
  readonly broken = new Set<number>()
  /** What comes of it in pieces, by the names of the files. Of the states only the newest comes to its end. */
  readonly coming = new Map<string, { size: number; have: number; pieces: Uint8Array[] }>()
  private readonly now: () => number

  constructor({ code, life, threads, loads }: Extract<FromPage, { kind: 'hello' }>, token: string, now: () => number) {
    this.now = now
    this.heardAt = now()
    this.code = code
    this.token = token
    this.life = life
    this.threads = threads
    this.loads = loads
  }
  /** The more the better: a good line, since all others hang on it, then the host, whose token this is, then whoever has the most threads, and of these the nearest. */
  worth(host: string): number {
    const hasGoodLine = this.took < FAR && (this.loads === 0 || this.loads > THIN)
    return (hasGoodLine ? 1e7 : 0) + (this.token === host ? 1e6 : 0) + this.threads * 1000 - this.took
  }
  get isHere(): boolean { return this.lanes.some(line => line) && this.now() - this.heardAt < SILENT }
  /** Bytes that are here of what comes in pieces */
  get size(): number { return [...this.coming.values()].reduce((sum, { have }) => sum + have, 0) }
  /** And what waits for it */
  get backlog(): number { return this.lanes.reduce((sum, line) => sum + (line?.backlog ?? 0), 0) }
  /** What its lines may bring now: next to nothing as long as it only offers itself. */
  mayBring(guests = 0): void { for (const line of this.lanes) line?.bears(...(this.match ? [PLAYS.burst, PLAYS.rate + guests * PLAYS.guest] as const : [])) }
  say(what: ToPage, lane = 0): void { (this.lanes[lane] ?? this.lanes.find(line => line))?.send(toBytes(toPage, what)) }
  file(name: string, { isPacked, pieces, size }: Kept): void {
    const bytes = joined(pieces)
    for (let at = 0; at === 0 || at < size; at += LARGE_PIECE) this.say({ kind: 'file', name, isPacked, size, at, bytes: bytes.subarray(at, at + LARGE_PIECE) })
  }
}

/** Of a file with a state */
const stepOf = (name: string): number => Number(name.split('-')[1])

/** A match that a page plays, whichever it is now. */
export class PageMatch implements Way {
  readonly isHere = false
  readonly code: string
  private readonly pages: Pages
  private readonly hears: Hears
  page: Page | null = null
  /** It plays the match along and goes on at once when the first one is gone. It gives the states meanwhile, so the first one loses no moment for them. */
  second: Page | null = null
  private isReady = false
  name = ''
  private map = ''
  private word = ''
  /** What was said to the first page. As long as it has written nothing down the next one hears the same. */
  private opening: Uint8Array[] = []
  private missed: Uint8Array[] = []
  private lately: { bytes: Uint8Array; at: number }[] = []
  private readonly files = new Map<string, Kept>()
  /** The same on the disk, while the program beside the relay plays it. */
  private lies: Played | null = null
  /** Who cannot or will not play this match, and what speaks against the others: each fault of their programs, and that they are too slow. */
  private readonly out = new Set<Page>()
  private readonly against = new Map<string, number>()
  /** So often somebody has begun to play it along, one shortly after the other, and when last */
  private followed = { times: 0, at: -Infinity }
  private readonly guests: PageDoor
  private tries = 0
  private beganAt = 0
  /** Since when nobody plays it */
  private since: number
  isOver = false
  /** Somebody has won, and the page only shows the end of it until the next one begins, or until nobody can be there any more who wants to see it. */
  isDone = false
  onClosed: () => void = () => {}
  /** The pages of the room still work it out, and the one here only plays it along. Nobody else can go on with that. */
  private isAlong = false
  /** The host wants it for another day. */
  private isSaved = false

  constructor(code: string, pages: Pages, hears: Hears) {
    this.code = code
    this.pages = pages
    this.hears = hears
    this.since = pages.now()
    this.guests = new PageDoor((line, name) => this.page?.say({ kind: 'opened', line, name }, line % LANES), (line, bytes) => this.page?.say({ kind: 'message', line, bytes }, line % LANES), line => this.page?.say({ kind: 'closed', line }, line % LANES), ticket => pages.rooms.hasTicket(this.name, ticket), pages.now)
  }

  /** Whoever plays it learns no ticket (stampOf). */
  say(said: Uint8Array): void {
    const what = stamped(fromBytes(toMachine, said)), bytes = toBytes(toMachine, what)
    if (what.kind === 'begin' || what.kind === 'saved' || what.kind === 'along') {
      this.opening.push(bytes)
      if (what.kind === 'saved') return
      this.isAlong = what.kind === 'along'
      this.name = what.kind === 'begin' ? what.setup.name : what.match
      this.map = /;M=\d\d([^;]*)/.exec(what.kind === 'begin' ? what.setup.settings : what.settings)?.[1] ?? ''
      return this.next()
    }
    if (what.kind === 'leads') this.isAlong = false
    if (what.kind === 'end') return this.close()
    if (what.kind === 'save') this.isSaved = true
    if (what.kind === 'unseat') this.guests.forget(what.ticket, 'over')
    if (what.kind === 'again') this.guests.forget(what.was, 'elsewhere')
    if (this.page) this.page.say({ kind: 'said', bytes })
    if (ONCE_MORE.includes(what.kind)) {
      const now = this.pages.now()
      this.lately = [...this.lately.filter(({ at }) => at > (this.page ? now : this.since) - UNHEARD), { bytes, at: now }]
    } else if (!this.page) this.missed.push(bytes)
  }
  /** The match that begins goes on with this, which was saved on another day. Packed it goes faster to whoever plays it. */
  brings(saved: Uint8Array): void { this.files.set(BROUGHT, { isPacked: true, pieces: [saved], size: saved.length }) }
  close(): void {
    this.isOver = true
    this.release(this.page)
    this.release(this.second)
    this.page = this.second = null
    this.guests.close()
    this.files.clear()
    this.lies?.clear()
    this.pages.forget(this)
    this.onClosed()
  }
  /** Bytes that lie here of it, and that have come of what is on its way */
  get size(): number { return [...this.files.values()].reduce((sum, { size }) => sum + size, (this.page?.size ?? 0) + (this.second?.size ?? 0)) }
  get runsOn(): Free | null { return !this.page ? null : this.pages.isOwn(this.page.token) ? 'here' : { token: this.page.token, standsBy: this.second?.token ?? null } }
  /** All of its memory here */
  get weight(): number { return this.size + (this.page?.backlog ?? 0) + (this.second?.backlog ?? 0) }

  /** A machine elsewhere greets its guests itself. Here `take` does. */
  lead(_: (host: string) => Buffer, from: FromFar): Far {
    setTimeout(() => from.gone())
    return { send() {}, close() {} }
  }
  /** The line of a guest, which ends here. `name`: the one that his page has made for it, with the number of it behind */
  take(request: IncomingMessage, socket: Socket, head: Buffer, name: string): void {
    if (this.isOver) return void socket.destroy()
    this.comes(new WebSocketLine(request, socket, head, OF_GUEST, performance.now()), name)
  }
  comes(line: WebSocketLine, name: string): void {
    const gone = this.guests.take(line, name)
    this.pages.looksAfter(line, gone)
  }

  private release(page: Page | null): void {
    if (!page) return
    page.say({ kind: 'ends' })
    page.match = null
    page.coming.clear()
    page.broken.clear()
    page.mayBring()
  }
  /** The first one of those who can. `follows`: to play it along */
  private best(follows = false): Page | undefined {
    return this.pages.ofWorth(this.code, follows, this.against).find(page => !page.match && !this.out.has(page) && page.token !== (follows ? this.page?.token : undefined))
  }
  private begin(page: Page, follows: boolean): void {
    page.match = this
    page.goneAt = null
    page.mayBring(this.guests.count)
    page.say({ kind: 'begins', match: this.name, map: this.map, tries: follows ? 0 : this.tries, follows })
    for (const [name, file] of this.files) page.file(name, file)
    page.say({ kind: 'starts' })
  }
  private next(): void {
    const { second } = this, rests = this.tries > 1 && this.pages.now() - this.since < Math.min(LONGEST_REST.leads, 1000 * (this.tries - 1)), page = second ?? (rests ? undefined : this.best())
    if (!page) return
    console.log(`a page plays match ${this.name}${this.files.size > 0 ? `, ${Math.round(this.pages.now() - this.since)} ms after the last one, ${second ? 'which it has played along' : `with ${Math.round(this.size / 1000)} kB of it`}` : ''}`)
    this.page = page
    this.second = null
    this.word = ''
    this.beganAt = this.pages.now()
    if (!this.pages.isOwn(page.token)) {
      this.lies?.clear()
      this.lies = null
    } else if (!this.lies) {
      this.lies = this.pages.placeFor(this.name)
      this.lies?.begin(this.map, this.files)
    }
    if (second) page.say({ kind: 'leads' })
    else {
      this.begin(page, false)
      if (!this.files.has('match')) for (const bytes of this.opening) page.say({ kind: 'said', bytes })
    }
    for (const { bytes } of this.lately.filter(({ at }) => at > this.since - UNHEARD)) page.say({ kind: 'said', bytes })
    for (const bytes of this.missed.splice(0)) page.say({ kind: 'said', bytes })
    this.guests.meetAnew()
  }
  /** Whoever has played it does so no more. The lines of the guests stay. */
  private loses(why: string): void {
    console.log(`match ${this.name} has no page any more: ${why}`)
    this.release(this.page)
    this.page = null
    this.since = this.pages.now()
    this.hears.gone()
    if (this.isAlong) this.close()
    else this.next()
  }
  /** `isHis`: it is his doing, and the next time it is somebody else's turn. */
  private losesSecond(why: string, isHis = false): void {
    if (isHis) this.speaksAgainst(this.second!)
    console.log(`nobody plays match ${this.name} along any more: ${why}`)
    this.release(this.second)
    this.second = null
    this.page?.say({ kind: 'followed', is: false })
  }
  /** The relay has begun anew, and this page has the match. */
  goesOn(page: Page, name: string, map: string): void {
    console.log(`a page has match ${name} and goes on with it`)
    this.name = name
    this.map = map
    this.page = page
    page.match = this
    page.mayBring()
    this.beganAt = this.pages.now()
    page.say({ kind: 'again', from: ALL })
  }
  /** The relay has begun anew, and with it the program that had the match. So much lies there of it. */
  standsAgain(lies: Played, { map, files }: NonNullable<ReturnType<Played['read']>>): void {
    this.name = lies.match
    this.map = map
    this.lies = lies
    for (const [name, file] of files) this.files.set(name, file)
  }
  /** Its lines are whole again, and everything begins anew with them. */
  mends(page: Page): void {
    if (page === this.second) return this.losesSecond('a line of its has broken off', true)
    console.log(`match ${this.name}: a line of its page has broken off and is back`)
    page.coming.clear()
    page.mayBring(this.guests.count)
    page.say({ kind: 'again', from: this.guests.next })
    this.guests.meetAnew()
  }
  /** Its player has left the room, or was sent away. */
  losesPage(page: Page): void {
    if (page === this.second) this.losesSecond('its player is not in the room any more')
    else if (page === this.page) this.loses('its player is not in the room any more')
  }
  private tellWord(): void {
    const word = this.pages.rooms.wordOf(this.name), text = word ? Buffer.from(word).toString('hex') : ''
    if (!word || text === this.word) return
    this.word = text
    // Not the one that plays along: behind a relay that begins anew it could say that it has led.
    this.page?.say({ kind: 'word', word })
  }
  look(now: number): void {
    if (this.name === '') return
    this.tellWord()
    const gone = ({ goneAt, heardAt }: Page): string | null => (goneAt !== null && now - goneAt > (this.second ? BACK_TO_SECOND : BACK) ? 'its line is gone' : now - heardAt > SILENT ? 'it says nothing' : null)
    const second = this.second && gone(this.second), first = this.page && gone(this.page)
    if (second) this.losesSecond(second, true)
    else if (this.second && !this.pages.mayPlay(this.second, true)) this.losesSecond('its player may not see all of the match any more')
    if (first) this.loses(first)
    if (!this.page) return this.next()
    this.page.mayBring(this.guests.count)
    // With a state it has not to play everything from the first step on, which late in a match takes minutes.
    // The program beside the relay ends with it, and then there is nobody who could tell a second one to go on.
    if (this.second || this.pages.isOwn(this.page.token) || now - this.beganAt < (this.states[0] ? FOLLOWS : FOLLOWS_ALL) || !this.files.has('match')) return
    const { times, at } = this.followed
    if (times > 1 && now - at < Math.min(LONGEST_REST.follows, 1000 * 2 ** (times - 2))) return
    this.second = this.best(true) ?? null
    if (!this.second) return
    this.followed = { times: now - at > STEADY ? 1 : times + 1, at: now }
    this.isReady = false
    this.begin(this.second, true)
    this.page.say({ kind: 'followed', is: true })
  }
  /** The names of the states that are here, the newest first */
  private get states(): string[] {
    return [...this.files.keys()].filter(name => name.startsWith('state-')).sort((a, b) => stepOf(b) - stepOf(a))
  }

  hear(page: Page, what: FromPage): void {
    if (page === this.second) {
      if (what.kind === 'piece') this.keep(page, what)
      else if (what.kind === 'ready') this.isReady = true
      else if (what.kind === 'ends') {
        this.counts(page, what.why)
        this.losesSecond(what.why)
      }
      return
    }
    if (page !== this.page) return
    switch (what.kind) {
      case 'said':
        return this.says(what.bytes)
      case 'send': return this.guests.send(what.line, what.bytes)
      case 'close': return this.guests.end(what.line)
      case 'disk': return this.write(page, what.does, what.name, what.bytes.slice())
      case 'piece': return this.keep(page, what)
      case 'ends':
        if (what.why === 'fault') this.tries = this.pages.now() - this.beganAt > STEADY ? 1 : this.tries + 1
        this.counts(page, what.why)
        return this.loses(what.why)
      case 'slow':
        // To change helps only if somebody is ready who has not been slow himself.
        if (!this.second || !this.isReady || this.against.has(this.second.token)) return
        this.speaksAgainst(page)
        return this.loses('it is too slow')
    }
  }
  private says(bytes: Uint8Array): void {
    const what = fromBytes(fromMachine, bytes)
    // A page gives a whole match in another way.
    if (what.kind === 'saved') return
    if (what.kind === 'state') {
      if (this.isDone && what.match === '') return this.close()
      this.isDone ||= what.isOver
    }
    this.hears.said(bytes.slice())
  }
  private counts(page: Page, why: Extract<FromPage, { kind: 'ends' }>['why']): void {
    if (why === 'fault') this.speaksAgainst(page)
    else this.out.add(page)
  }
  private speaksAgainst({ token }: Page): void { this.against.set(token, (this.against.get(token) ?? 0) + 1) }
  private write(page: Page, does: Extract<FromPage, { kind: 'disk' }>['does'], name: string, bytes: Uint8Array): void {
    if (does !== 'all' && !FILE.test(name)) return
    const file = this.files.get(name)
    // From now on there is more than that.
    if (this.files.delete(BROUGHT)) this.lies?.remove(BROUGHT)
    if (does === 'all') {
      for (const name of this.files.keys()) this.lies?.remove(name)
      this.files.clear()
    } else if (does === 'remove') {
      this.files.delete(name)
      this.lies?.remove(name)
    } else if (does === 'add' && file && !file.isPacked) {
      if (name === 'match') this.second?.say({ kind: 'entries', bytes })
      file.pieces.push(bytes)
      file.size += bytes.length
      this.lies?.add(name, bytes)
      if (file.pieces.length > 1000) file.pieces = [joined(file.pieces)]
    } else if (does === 'back') {
      const step = new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(0, true)
      for (const later of this.states.filter(name => stepOf(name) > step)) {
        this.files.delete(later)
        this.lies?.remove(later)
      }
      // What was on its way was from then too.
      page.coming.clear()
      if (this.second) this.losesSecond('the match has gone back')
    } else if (does === 'cut' && file) {
      const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(0, true)
      file.pieces = [joined(file.pieces).slice(0, size)]
      file.size = Math.min(file.size, size)
      this.lies?.cut(name, file.size)
    } else if (does === 'write' || does === 'add') {
      // Whoever plays along has missed something.
      if (name === 'match' && does === 'write' && this.second) this.losesSecond('the match is told anew')
      const all = { isPacked: false, pieces: [bytes], size: bytes.length }
      this.files.set(name, all)
      this.lies?.put(name, all)
      this.leaves(MOST_STATES)
    }
    if (this.size > MOST_OF_MATCH) this.close()
  }
  private keep(page: Page, { name, size, at, bytes }: Extract<FromPage, { kind: 'piece' }>): void {
    const isSaved = name.startsWith(SAVED)
    // Of each kind one at a time, and for another day only when the host has asked for it.
    if (at === 0) {
      for (const other of page.coming.keys()) if (other.startsWith(SAVED) === isSaved) page.coming.delete(other)
      if (size <= MOST_OF_STATE && (isSaved ? this.isSaved && page === this.page : name.startsWith('state-') && FILE.test(name))) page.coming.set(name, { size, have: 0, pieces: [] })
    }
    page.say({ kind: 'has', at })
    const coming = page.coming.get(name)
    if (!coming || coming.have !== at) return
    coming.pieces.push(bytes.slice())
    coming.have += bytes.length
    if (coming.have < coming.size) return
    page.coming.delete(name)
    if (isSaved) {
      this.hears.saved(Number(name.slice(SAVED.length)) || 0, joined(coming.pieces))
      this.isSaved = false
      return
    }
    const all = { isPacked: true, pieces: coming.pieces, size }
    this.files.set(name, all)
    this.lies?.put(name, all)
    this.leaves(STATES)
  }
  /** So many of the states, the newest. */
  private leaves(count: number): void {
    for (const old of this.states.slice(count)) {
      this.files.delete(old)
      this.lies?.remove(old)
    }
  }
}

/** What the relay knows of its rooms. */
export interface RoomsOfPages {
  /** A room may get another code, and is still known by those that it had. '': there is none. */
  codeOf(code: string): string
  isIn(code: string, token: string): boolean
  /** His page may have all of the match of his room, which he then could see: he has an army in it or is the host, and has not been out of step with the others. Whoever only watches may be anybody who has the link. */
  mayPlay(code: string, token: string): boolean
  /** And it may play the match along while somebody else leads it. */
  mayFollow(code: string, token: string): boolean
  /** Whether this is the ticket of somebody in the match of this name. */
  hasTicket(match: string, ticket: Uint8Array): boolean
  /** The token of the host */
  hostOf(code: string): string
  /** The tokens of those of whom the room says that their computers have its match, or '' */
  namedIn(code: string): { runs: string; standsBy: string }
  /** What only those know who have played the match of this name for all. Null: no room is in it. */
  wordOf(match: string): Uint8Array | null
  /** That of the program beside the relay, on the same computer (tools/host/plays.ts), which is there for every room. '': there is none. */
  readonly own?: string
}

export class Pages {
  private readonly all = new Set<Page>()
  private readonly matches = new Set<PageMatch>()
  private readonly lines = new Set<WebSocketLine>()
  readonly rooms: RoomsOfPages
  /** Makes a machine of a match that a page brings along. */
  finds: ((match: string) => PageMatch) | null = null
  private readonly clock: NodeJS.Timeout

  readonly now: () => number

  /** `now`: milliseconds by any clock that never turns back */
  constructor(rooms: RoomsOfPages, now = (): number => performance.now()) {
    this.rooms = rooms
    this.now = now
    this.clock = setInterval(() => this.look(), LOOKS).unref()
  }
  of(code: string): Page[] {
    const now = this.rooms.codeOf(code)
    return [...this.all].filter(page => this.rooms.codeOf(page.code) === now)
  }
  /** Those of this room who are here and may play its match, or play it along, the best first. Whom the room has named comes before others that are only a little nearer. `against`: what speaks against some, by their tokens */
  ofWorth(code: string, follows = false, against: ReadonlyMap<string, number> = new Map()): Page[] {
    const host = this.rooms.hostOf(code), { runs, standsBy } = this.rooms.namedIn(code), named = follows ? standsBy : runs
    const order = (page: Page): number => this.worthOf(page, host) + (page.token === named ? NAMED : 0) - 1e8 * (against.get(page.token) ?? 0)
    return this.of(code).filter(page => page.isHere && this.mayPlay(page, follows)).sort((a, b) => order(b) - order(a))
  }
  /** Whose page would play the next match of this room, and whose would play it along. Null: nobody can. */
  freeFor(code: string): { token: string; standsBy: string | null } | null {
    const isFree = (page: Page): boolean => !page.match || page.match.isDone, token = this.ofWorth(code).find(isFree)?.token
    return token === undefined ? null : { token, standsBy: this.isOwn(token) ? null : this.ofWorth(code, true).find(page => isFree(page) && page.token !== token)?.token ?? null }
  }
  match(code: string, hears: Hears): PageMatch {
    const match = new PageMatch(code, this, hears)
    this.matches.add(match)
    return match
  }
  hostOf(code: string): string { return this.rooms.hostOf(code) }
  isOwn(token: string): boolean { return token !== '' && token === this.rooms.own }
  mayPlay({ code, token }: Page, follows = false): boolean { return this.isOwn(token) || (follows ? this.rooms.mayFollow(code, token) : this.rooms.mayPlay(code, token)) }
  /** The program beside the relay before any page: nobody closes it by mistake, and it has no line that could be bad. */
  worthOf(page: Page, host: string): number { return this.isOwn(page.token) ? 5e7 : page.worth(host) }
  forget(match: PageMatch): void { this.matches.delete(match) }
  /** Where the matches lie that the program beside the relay plays. '': nowhere, and they end with it. */
  private folder = ''
  placeFor(match: string): Played | null { return this.folder === '' ? null : new Played(join(this.folder, match)) }
  /** At the start, when the rooms stand again and before anybody comes: whose match lies here goes on with it. */
  keepIn(folder: string): void {
    this.folder = folder
    for (const lies of playedIn(folder)) {
      const kept = this.rooms.wordOf(lies.match) ? lies.read() : null
      if (kept && this.finds) this.finds(lies.match).standsAgain(lies, kept)
      else lies.clear()
    }
  }
  close(): void {
    clearInterval(this.clock)
    for (const match of [...this.matches]) match.close()
    for (const line of this.lines) line.close()
  }
  /** Now and then it is asked whether anybody is at its other end, until `gone`. */
  looksAfter(line: WebSocketLine, gone: () => void): void {
    this.lines.add(line)
    line.onGone = () => {
      this.lines.delete(line)
      gone()
    }
  }
  look(): void {
    const now = this.now()
    for (const line of this.lines) line.look(performance.now())
    for (const page of this.all) if (!this.isOwn(page.token) && !this.rooms.isIn(page.code, page.token)) this.sendAway(page)
    for (const match of this.matches) match.look(now)
    for (const page of this.all) if (!page.match && page.lanes.every(line => !line) && page.goneAt !== null && now - page.goneAt > BACK) this.all.delete(page)
  }

  /** Its player is not in the room any more. */
  private sendAway(page: Page): void {
    this.all.delete(page)
    page.match?.losesPage(page)
    for (const line of page.lanes) line?.close()
  }
  /** A page has opened one of its lines. Nothing that it says counts before it has said who it is. */
  comes(line: WebSocketLine): void {
    let page: Page | null = null, own = 0
    this.looksAfter(line, () => {
      if (!page || page.lanes[own] !== line) return
      page.lanes[own] = null
      if (page.match) page.broken.add(own)
      if (page.lanes.every(line => !line)) page.goneAt = this.now()
    })
    line.onMessage = bytes => {
      try {
        const what = fromBytes(fromPage, bytes)
        if (!page) {
          page = this.greet(what)
          if (!page || what.kind !== 'hello') return line.close()
          own = what.lane
          const old = page.lanes[own]
          page.lanes[own] = line
          old?.close()
          page.goneAt = null
          line.waiting = MOST_KEPT + MOST_SAID
          page.mayBring()
          this.comesWith(page, what)
          if (page.broken.delete(own) && page.broken.size === 0) page.match?.mends(page)
        }
        page.heardAt = this.now()
        if (what.kind === 'here') {
          page.took = what.took
          page.say({ kind: 'here' }, own)
        } else page.match?.hear(page, what)
      } catch (error) {
        if (!(error instanceof Malformed)) throw error
        line.close()
      }
    }
  }
  private greet(what: FromPage): Page | null {
    if (what.kind !== 'hello' || what.protocol !== PAGE_HOST) return null
    const token = Buffer.from(what.token).toString('hex')
    if (!this.isOwn(token) && !this.rooms.isIn(what.code, token)) return null
    const known = [...this.all].find(page => page.code === what.code && page.token === token && page.life === what.life)
    if (known) return known
    const page = new Page(what, token, this.now)
    this.all.add(page)
    return page
  }
  /** It has come with a match. The relay that has given it to this page may be gone: then the page goes on with it. Else somebody else has it by now. */
  private comesWith(page: Page, { plays, map, follows, word }: Extract<FromPage, { kind: 'hello' }>): void {
    if (plays === '' || page.match) return
    const known = [...this.matches].some(({ name }) => name === plays), own = this.rooms.wordOf(plays)
    if (!known && !follows && own && this.finds && timingSafeEqual(own, word)) this.finds(plays).goesOn(page, plays, map)
    else page.say({ kind: 'ends' })
  }
}
