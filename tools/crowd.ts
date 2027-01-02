// Many people without a page, for rehearsals of a room for more than eight: they come by its link within some minutes, each with three lines of his own, take an army and a name, are ready sooner or later, and stay for the match, whether a machine
// plays it for all (docs/hosted.md) or all work it out. They have no engine, and need no files of the game. What each of them has met with is told at the end.
//
//   node tools/crowd.ts LINK [--people 56] [--within 120] [--late 2] [--gone 2] [--lead 20] [--minutes 10] [--matches 1]
//
//   --within SECONDS  until the last of them has opened the link
//   --late N          so many are never ready: the host starts without them, or waits
//   --gone N          so many lose their lines in the middle of the match, for 5 to 40 seconds
//   --lead N          so many go for good after half a minute of the match, so that computers have armies and there is a war. They stay in the room
//   --out N           so many give up one after the other from second 20 of a match on, within --out-within 100 seconds, and play others beside it with those who are out (docs/multiplayer.md, "Beside a large match"), each to its end. They are back for the next one
//   --minutes LIST    of each match, until all of them give up, and the host is left, but for those whose armies computers lead. 0: they stay until it is over
//   --orders SECONDS  each sends some of his units somewhere, so often. Without it nobody gives an order. An army that somebody leads beside him is there where the match lasts (`lasting=yes`, rust/host)
//   --asleep FROM:FOR the last of them hears and says nothing for so many minutes, from that minute of the match on
//   --every MINUTES   so often a line with what the last minutes were like: letters, silences, and the memory of this program
//   --seed N          who does what
// It ends when so many matches are over, or the room is.

import { parseArgs } from 'node:util'
import { Dice } from '../judge/dice.ts'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { addressesIn, Ways } from '../src/net/either.ts'
import { reached } from '../src/net/reach.ts'
import { HostedLine } from '../src/net/hosted.ts'
import { ANTI_MAPHACK, GAME, ROOM_ON_MAP, type Room, SLOTS } from '../src/net/protocol.ts'
import { codeIn } from '../src/net/words.ts'
import { Guest } from '../src/seen/guest.ts'
import { F, PLACE } from '../src/seen/row.ts'
import { M } from '../src/seen/world.ts'

const { values, positionals: [link] } = parseArgs({ allowPositionals: true, options: {
  people: { type: 'string', default: '56' }, within: { type: 'string', default: '120' }, late: { type: 'string', default: '0' }, gone: { type: 'string', default: '0' }, lead: { type: 'string', default: '0' }, out: { type: 'string', default: '0' }, 'out-within': { type: 'string', default: '100' }, minutes: { type: 'string', default: '10' }, matches: { type: 'string', default: '1' }, orders: { type: 'string', default: '0' }, asleep: { type: 'string', default: '' }, every: { type: 'string', default: '0' }, seed: { type: 'string', default: '1' },
} })
if (!link) throw new Error('usage: node tools/crowd.ts LINK [--people 56] [--within 120], see the head of this file')
const orders = Number(values.orders) * 1000, [sleeps = Infinity, slept = 0] = values.asleep.split(':').filter(Boolean).map(minutes => Number(minutes) * 60_000)
const people = Number(values.people), within = Number(values.within) * 1000, lengths = values.minutes.split(',').map(Number), matches = Number(values.matches), dice = new Dice(Number(values.seed))
const address = new URL(link), code = codeIn(address.pathname)
const isThere = await fetch(new URL(`/${code.slice(0, 2)}/room/${code}`, address)).then(answer => answer.ok ? answer.text() : '', () => '')
/** As a page finds them: at the relay, at the second one when there are two, and by way of the address of the link when that only leads there. */
const lines = addressesIn(await fetch(address).then(answer => answer.text()), address.href)

// A relay that is started with --proxy takes each of them for somebody from elsewhere, as in life. Without it all have one address, and share what one may have: when both machines that play have ended, and everybody knocks again and again, the last wait for minutes.
let turn = 0
const Plain = globalThis.WebSocket
globalThis.WebSocket = class extends Plain {
  constructor(address: string | URL) { super(address, { headers: { 'x-forwarded-for': `10.0.0.${1 + turn++ % people}` } } as unknown as string[]) }
}

const NAMES = ['Ada', 'Bruno', 'Cleo', 'Dario', 'Edda', 'Finn', 'Gustav', 'Hanna', 'Ivo', 'Jana', 'Karim', 'Lotte', 'Milan', 'Nora', 'Otto', 'Pia', 'Quirin', 'Rosa', 'Sami', 'Tilda', 'Uwe', 'Vera', 'Wanja', 'Xenia', 'Yusuf', 'Zora']
const began = performance.now()
const say = (text: string): void => console.log(`${((performance.now() - began) / 1000).toFixed(1).padStart(6)}  ${text}`)
/** What people write who have to wait. */
const LINES = ['hi all', 'hello', 'good luck everybody', 'which map is it?', 'is this on stream?', 'I have the corner', 'when does it start?', 'gg in advance']
/** The middle of a list, the worst of 100, and the worst. */
const spread = (list: readonly number[], digits = 1): string => {
  const sorted = list.toSorted((a, b) => a - b), at = (part: number): string => (sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? NaN).toFixed(digits)
  return sorted.length === 0 ? 'none' : `${at(0.5)}, ${at(0.95)}, ${at(1)}`
}

/** MSG_SELF_DESTRUCT, and nobody gets what he has: as orderToBytes of src/engine/networkorders.ts writes it */
const GIVES_UP = Uint8Array.of(138, 17, 98, 2, 0)
/** So long somebody who has given up watches a match that does not end. */
const STAYS = 10 * 60_000
/** An order in the bytes of src/engine/networkorders.ts */
class Order {
  private readonly bytes: number[] = []
  private last = 0
  constructor(kind: number) { this.int(kind) }
  int(value: number): this {
    let n = ((value << 1) ^ (value >> 31)) >>> 0
    for (; n > 127; n >>>= 7) this.bytes.push(n & 127 | 128)
    this.bytes.push(n)
    return this
  }
  /** So many arguments of one kind follow. */
  row(letter: string, count: number): this {
    this.bytes.push(letter.charCodeAt(0))
    return this.int(count)
  }
  thing(name: number): this {
    this.int(name + 1 - this.last)
    this.last = name + 1
    return this
  }
  real(value: number): this {
    this.bytes.push(...new Uint8Array(new Float32Array([value]).buffer))
    return this
  }
  all(): Uint8Array { return Uint8Array.from(this.bytes) }
}
const MSG_CREATE_SELECTED_GROUP = 1001, MSG_DO_ATTACKMOVETO = 1069

/** Where a second without a letter is a standstill: the host sends fifteen a second. */
const SILENCE = 1000

class Visitor {
  readonly name: string
  private readonly number: number
  /** Milliseconds from the beginning. */
  private readonly opensAt: number
  private readonly readyAfter: number
  private talksAt: number | null
  private readonly isLate: boolean
  private readonly leads: boolean
  private readonly goneAt: number | null
  /** So many milliseconds after the beginning of a match of the first room he is out. */
  private readonly outAt: number | null
  private readonly token = crypto.getRandomValues(new Uint8Array(16))
  /** The room in which he is now, or beside which. */
  private code = code
  private isOutOf = 0
  private asksAt = Infinity
  private firstMap: [name: string, value: string][] = []
  /** Matches beside the large ones, and seconds from the button to the room there */
  beside = 0
  asides: number[] = []
  private pressedAt = 0
  private backAt: number | null = null
  private client: Client | null = null
  private line: HostedLine | null = null
  private guest: Guest | null = null
  private player = 0
  private match = ''
  /** Of this match */
  private get minutes(): number { return lengths[Math.min(this.over, lengths.length - 1)]! }
  private frame = 0
  private seat = ''
  private hasLeft = false
  private heardAt = 0
  private isCut = false
  // What he has met with, in seconds
  room: number | null = null
  ready: number | null = null
  begins: number[] = []
  silences: { at: number; for: number; how?: string }[] = []
  /** What has come and gone since his last letter. A silence alone does not say whether his line was dead, or only nobody wrote to him. */
  private since = { packets: 0, anew: 0, opened: 0, letters: 0, closed: '' }
  /** And without the room, as when its relay has died. */
  lost: { at: number; for: number }[] = []
  private lostAt: number | null = null
  letters = 0
  bytes = 0
  roomBytes = 0
  drops = 0
  trouble: string[] = []
  over = 0
  private matchAt = 0
  private orderAt = 0
  given = 0

  constructor(number: number) {
    this.number = number
    this.name = `${NAMES[number % NAMES.length]}${number < NAMES.length ? '' : ` ${1 + Math.floor(number / NAMES.length)}`}`
    this.opensAt = number === people - 1 ? within : dice.between(0, within)
    this.readyAfter = dice.between(5000, 40_000)
    this.talksAt = dice.chance(0.4) ? this.opensAt + dice.between(3000, 30_000) : null
    this.isLate = number < Number(values.late)
    this.leads = number >= people - Number(values.lead)
    this.outAt = number < people - Number(values.lead) && number >= people - Number(values.lead) - Number(values.out) ? 20_000 + dice.between(0, 1000 * Number(values['out-within'])) : null
    this.goneAt = !this.isLate && number < Number(values.late) + Number(values.gone) ? dice.between(60_000, 120_000) : null
  }
  private counted(): ReturnType<typeof abreast> {
    const { connect } = new Ways(lines.map(reached(abreast)))
    return hears => connect({ ...hears, packet: (bytes, cameAt) => {
      this.roomBytes += bytes.length
      hears.packet(bytes, cameAt)
    } })
  }

  step(now: number): void {
    const since = now - began
    if (since < this.opensAt) return
    const client = this.client ??= new Client({ connect: this.counted(), code: this.code, token: this.token, name: this.name })
    client.step()
    for (const _ of client.events());
    if (client.isLost) this.lostAt ??= since
    else if (this.lostAt !== null) {
      this.lost.push({ at: this.lostAt / 1000, for: (since - this.lostAt) / 1000 })
      this.lostAt = null
    }
    if (client.closed && this.code !== code) return this.go(code) // That room is no more.
    if (client.closed) return
    const { room } = client
    if (!room) return
    if (this.goesBeside(client, room, now)) return
    this.room ??= (since - this.opensAt) / 1000
    if (this.talksAt !== null && since > this.talksAt) {
      this.talksAt = null
      client.chat(LINES[this.number % LINES.length]!, null)
    }
    if (room.phase === 'room') this.prepare(client, room, since)
    const { played } = client
    if (played && played.game > 0 && played.match !== this.match && played.game === room.game) this.sitDown(played.match, played.ticket, now)
    if (this.line) this.watch(client, this.line, now)
    else if (client.setup && room.values.get(ANTI_MAPHACK) !== '1') this.workOut(client, now)
  }

  /** To another room, with the same place in the first one. */
  private go(to: string): void {
    this.client!['line']?.close()
    this.client = null
    this.line?.close()
    this.line = this.guest = null
    this.match = this.seat = ''
    this.frame = 0
    this.hasLeft = false
    this.code = to
  }
  /** What somebody does who is out: to a room beside the large match, and back when that is over and his own too. Whether he goes now */
  private goesBeside(client: Client, room: Room, now: number): boolean {
    if (room.main) {
      // He reads what stands there before he is ready.
      if (this.pressedAt > 0) this.askedAt = now - began + dice.between(3000, 30_000)
      if (this.pressedAt > 0) this.asides.push((now - this.pressedAt) / 1000)
      this.pressedAt = 0
      if (room.main.isPlaying) return false
      // Some want to see the end of their own first.
      this.backAt ??= now + (room.phase === 'room' ? 0 : dice.between(2000, 40_000))
      if (now < this.backAt) return false
      this.backAt = null
      if (!room.main.isPlaying) ++this.over
      this.ready = null
      this.askedAt = now - began
      client.quit()
      this.go(room.main.code)
      return true
    }
    if (this.outAt === null || room.phase === 'room') return false
    if (this.isOutOf !== room.game && this.isInMatch && now - this.matchAt > this.outAt) {
      this.isOutOf = room.game
      this.firstMap = ['map', 'mapSize', 'mapCRC'].map(name => [name, room.values.get(name) ?? ''])
      this.asksAt = now + 3000
      if (this.line) this.line.order(this.guest?.newest ?? 0, GIVES_UP)
      else client.send(GIVES_UP)
    }
    if (this.isOutOf === room.game && now > this.asksAt) {
      this.asksAt = now + 15_000
      this.pressedAt = now
      client.aside = null
      client.tell({ kind: 'aside' })
    }
    if (!client.aside) return false
    if (client.aside.code === '') {
      this.trouble.push('there is no room beside the match')
      client.aside = null
      return false
    }
    ++this.beside
    this.go(client.aside.code)
    return true
  }

  /** What a page says of itself comes from the host's: nobody here has another game, or an older program. */
  private prepare(client: Client, room: Room, since: number): void {
    const mine = room.seats.find(({ place }) => place === room.me)!, host = room.seats.find(({ place }) => place === room.host)?.values
    for (const name of ['program', 'files', 'has']) {
      const value = name === 'has' ? [room.values.get('mapCRC') ?? '', ...(room.values.get('balance') ? [room.values.get('balance')!.slice(0, 16)] : [])].join(' ') : host?.get(name)
      if (value && mine.values.get(name) !== value && this.seat !== `${name} ${value}`) {
        this.seat = `${name} ${value}`
        client.tell({ kind: 'set', place: room.me, name, value })
      }
    }
    // Where no page hosts nobody would choose a map: it is that of the first room, on which there is place for all.
    if (room.main && room.me === room.host && !room.values.has('mapCRC')) for (const [name, value] of [...this.firstMap, [ROOM_ON_MAP, String(SLOTS)]] as const) client.tell({ kind: 'set', place: GAME, name, value })
    if (room.me >= SLOTS || this.isLate || since < this.opensAt + this.readyAfter) return
    if (!mine.values.get('side')) client.tell({ kind: 'set', place: room.me, name: 'side', value: String(2 + this.number % 12) })
    else if (!mine.isReady && since - this.askedAt > 1500) {
      this.askedAt = since
      client.ready()
    } else if (mine.isReady) this.ready ??= (since - this.opensAt) / 1000
  }
  private askedAt = -Infinity
  private gaveUpIn = ''
  gaveUpAt: number | null = null
  private givesAt = 0
  /** Of the match that a machine plays: who has an army, and whether he leads it himself. */
  lives = new Map<number, { name: string; is: string }>()

  // A match that a machine plays

  private sitDown(match: string, ticket: Uint8Array, now: number): void {
    this.line?.close()
    this.match = match
    this.guest = null
    this.hasLeft = false
    this.gaveUpAt = null
    this.matchAt = this.heardAt = now
    this.line = new HostedLine(lines.map(line => line.replace(/line$/, `play/${match}`)).map(reached(abreast)), ticket)
    const line = this.line as unknown as { hear(packet: { letter?: unknown; anew?: unknown; closed?: string }, cameAt: number): void; open(): void }, hear = line.hear.bind(line), open = line.open.bind(line)
    line.hear = (packet, cameAt) => {
      ++this.since.packets
      if (packet.letter) ++this.since.letters
      if (packet.anew) ++this.since.anew
      if (packet.closed) this.since.closed = packet.closed
      hear(packet, cameAt)
    }
    line.open = () => {
      ++this.since.opened
      open()
    }
    this.line.onDrop = why => {
      if (this.isCut) return
      ++this.drops
      this.trouble.push(`his line ends: ${why}`)
    }
  }
  private watch(client: Client, line: HostedLine, now: number): void {
    const inMatch = now - this.matchAt
    const wasCut = this.isCut
    this.isCut = this.goneAt !== null && inMatch > this.goneAt && inMatch < this.goneAt + 5000 + 1000 * (this.number % 8) * 5 || this.number === people - 1 && inMatch > sleeps && inMatch < sleeps + slept
    if (this.isCut) {
      if (!wasCut) line['drop']('he pulls the plug')
      this.heardAt = now
      return
    }
    line.step(now)
    const { setup } = line
    if (setup) line.look({ x: setup.across / 2, y: setup.across / 2, across: 600, up: 400 })
    for (const news of line.takeNews()) {
      if (news.kind === 'setup') {
        this.player = news.players.find(({ slot }) => slot === news.me)?.index ?? 127
        this.lives = new Map(news.players.map(({ slot, name, isComputer }) => [slot, { name, is: isComputer ? 'computer' : 'here' }]))
      } else if (news.kind === 'seat' && this.lives.has(news.slot)) this.lives.get(news.slot)!.is = news.is
      if (news.kind === 'over') return this.end(client, now)
    }
    if (line.closed) {
      if (line.closed !== 'over') this.trouble.push(`the machine ends his line: ${line.closed}`)
      return this.end(client, now)
    }
    const letters = line.letters()
    if (letters.length > 0 || !this.guest) {
      if (this.guest && now - this.heardAt > SILENCE) {
        const { packets, anew, opened, letters, closed } = this.since
        this.silences.push({ at: inMatch / 1000, for: (now - this.heardAt) / 1000, how: `${packets} packets, ${letters} with a letter, ${anew} that ask who he is, his lines opened ${opened} times${closed && `, sent away: ${closed}`}` })
      }
      if (this.guest || letters.length > 0) {
        this.heardAt = now
        this.since = { packets: 0, anew: 0, opened: 0, letters: 0, closed: '' }
      }
    }
    for (const letter of letters) {
      if (!setup) continue
      if (!this.guest && this.begins.length === this.over) this.begins.push(inMatch / 1000)
      if (letter.isFirst || !this.guest) this.guest = new Guest(setup.across, setup.wide * setup.high, this.player)
      ++this.letters
      this.bytes += letter.bytes.length
      try {
        this.guest.read(letter.bytes)
        line.confirm(...this.guest.confirmation(), letter.cameAt)
      } catch (error) {
        this.trouble.push(`a letter does not fit: ${(error as Error).message}`)
        line.again()
        this.guest = null
        break
      }
    }
    if (orders > 0 && this.guest && now > this.orderAt) {
      this.orderAt = now + orders * dice.between(0.5, 1.5)
      this.sends(line, this.guest)
    }
    if (!this.hasLeft && this.leads && inMatch > 30_000 + 200 * this.number) {
      this.hasLeft = true
      line.say({ kind: 'leave' })
    // As a page: an order belongs to the letters behind which it was given, and just after his line was gone they begin anew.
    } else if (!this.hasLeft && this.minutes > 0 && inMatch > this.minutes * 60_000 && letters.length > 0 && this.guest) {
      this.hasLeft = true
      line.order(this.guest.newest, GIVES_UP)
      this.gaveUpAt = now
      this.givesAt = now
    } else if (this.gaveUpAt !== null && setup && letters.length > 0 && this.guest && now - this.givesAt > 5000 && this.lives.get(setup.me) !== undefined && this.lives.get(setup.me)!.is !== 'out') {
      this.givesAt = now
      this.trouble.push(`gives up once more in second ${Math.round(inMatch / 1000)}, since his army is still there: ${this.lives.get(setup.me)!.is}, ${line.heard} of his words heard`)
      line.order(this.guest.newest, GIVES_UP)
    }
    // He watches the rest. Who went out of it now would leave the others an army that a computer leads.
    if (this.gaveUpAt !== null && now - this.gaveUpAt > STAYS) this.end(client, now)
  }
  /** Up to twelve of his go somewhere near, and fight whom they meet. */
  private sends(line: HostedLine, guest: Guest): void {
    const army = [...guest.shown.values()].filter(({ row }) => row[F.OWNER] === this.player && !(row[F.MARKS]! & (M.BUILDING | M.DEAD | M.SHOT)))
    if (army.length === 0) return
    const first = Math.floor(dice.between(0, army.length)), chosen = army.slice(first, first + 12), { row } = chosen[0]!
    const choose = new Order(MSG_CREATE_SELECTED_GROUP).row('b', 1).int(1).row('o', chosen.length)
    for (const { name } of chosen) choose.thing(name)
    line.order(guest.newest, choose.all())
    const near = (at: number): number => Math.max(20, at / PLACE + dice.between(-400, 400))
    line.order(guest.newest, new Order(MSG_DO_ATTACKMOVETO).row('l', 1).real(near(row[F.X]!)).real(near(row[F.Y]!)).real(0).all())
    ++this.given
  }
  private end(client: Client, now: number): void {
    this.line?.close()
    this.line = this.guest = null
    if (!client.room?.main) ++this.over
    client.leave()
    this.ready = null
    this.askedAt = now - began + dice.between(2000, 15_000)
  }

  // A match that all work out: he says that he has run each frame, and nothing of what came of it

  private workOut(client: Client, now: number): void {
    const { setup } = client
    if (!setup || `${setup.game}` === this.match && this.hasLeft) return
    if (`${setup.game}` !== this.match) {
      this.match = `${setup.game}`
      this.frame = 0
      this.hasLeft = false
      this.matchAt = this.heardAt = now
      client.loaded(100)
    }
    let ran = 0
    for (const due = client.due(now, 30); ran < due && client.take(this.frame + 1); ran++) client.ran(++this.frame, null)
    if (ran > 0) {
      if (this.frame === ran) this.begins.push((now - this.matchAt) / 1000)
      else if (now - this.heardAt > SILENCE) this.silences.push({ at: (now - this.matchAt) / 1000, for: (now - this.heardAt) / 1000 })
      this.heardAt = now
      this.letters += ran
    }
    if (this.minutes > 0 && this.frame > this.minutes * 1800 - 90 && !this.hasLeft && this.match !== this.gaveUpIn) {
      this.gaveUpIn = this.match
      client.send(GIVES_UP)
    }
    if ((this.leads && this.frame > 900 + 6 * this.number) || (this.minutes > 0 && this.frame > this.minutes * 1800) || (this.frame > 0 && client.room?.phase === 'room')) {
      this.hasLeft = true
      if (!client.room?.main) ++this.over
      client.leave()
    }
  }

  get closed(): string | null { return this.client?.closed ?? null }
  get place(): number | null { return this.client?.room?.me ?? null }
  get isInMatch(): boolean { return this.line !== null || this.frame > 0 }
  quit(): void {
    this.line?.close()
    this.client?.quit()
  }
}

const all = Array.from({ length: people }, (_, i) => new Visitor(i))
let told = 0
const tell = (): void => {
  const here = all.filter(({ room }) => room !== null), ready = all.filter(({ ready }) => ready !== null), closed = all.filter(({ closed }) => closed !== null)
  say(`${here.length} of ${people} are in the room, ${here.filter(({ place }) => place !== null && place >= SLOTS).length} of them watch, ${ready.length} have been ready, ${all.filter(({ isInMatch }) => isInMatch).length} in a match, ${closed.length} sent away${closed.length > 0 ? ` (${[...new Set(closed.map(({ closed }) => closed))].join(', ')})` : ''}`)
  // A match that does not end although all of these have given up: for whom it waits.
  const witness = all.find(({ gaveUpAt, isInMatch }) => gaveUpAt !== null && isInMatch)
  if (witness) say(`armies that are left: ${[...witness.lives.values()].filter(({ is }) => is !== 'out').map(({ name, is }) => `${name}${is === 'here' ? '' : ` (${is})`}`).join(', ')}`)
}
say(`${people} people open ${address.pathname}, which is '${isThere}'`)
/** What the last minutes were like, for a match of hours */
const every = Number(values.every) * 60_000
let before = { at: performance.now(), letters: 0, bytes: 0, given: 0, silences: 0 }
const tellMinutes = (now: number): void => {
  const sum = (of: (visitor: Visitor) => number): number => all.reduce((total, visitor) => total + of(visitor), 0)
  const here = { at: now, letters: sum(it => it.letters), bytes: sum(it => it.bytes), given: sum(it => it.given), silences: sum(it => it.silences.length) }, seconds = (now - before.at) / 1000
  const longest = Math.max(0, ...all.flatMap(({ silences }) => silences.slice(-20)).filter(it => it.for > 1).map(it => it.for))
  say(`the last ${(seconds / 60).toFixed(0)} minutes: ${((here.letters - before.letters) / seconds / people).toFixed(1)} letters a second to each of ${((here.bytes - before.bytes) / Math.max(1, here.letters - before.letters)).toFixed(0)} bytes, ${here.given - before.given} orders, ${here.silences - before.silences} times longer than a second without one (of late ${longest.toFixed(1)} s at most), ${sum(it => it.drops)} lines ended, ${sum(it => it.trouble.length)} troubles; this program has ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB, ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} of it in use`)
  before = here
}
await new Promise<void>(done => {
  const clock = setInterval(() => {
    const now = performance.now()
    for (const visitor of all) visitor.step(now)
    if (now - told > 10_000) {
      told = now
      tell()
    }
    if (every > 0 && now - before.at > every) tellMinutes(now)
    if (all.every(({ closed, over }) => closed !== null || over >= matches)) {
      clearInterval(clock)
      done()
    }
  }, 15)
})
tell()
const numbers = <T>(of: (visitor: Visitor) => T | null): T[] => all.map(of).filter(value => value !== null)
say(`from the link to the list: ${spread(numbers(({ room }) => room), 2)} s (the middle one, 95 of 100, the last)`)
say(`from the start to the first letter or frame: ${spread(all.flatMap(({ begins }) => begins))} s`)
say(`over the line of the room to each: ${spread(numbers(({ roomBytes }) => roomBytes / 1000))} kB`)
say(`letters or frames to each: ${spread(numbers(({ letters }) => letters), 0)}, with ${spread(numbers(({ bytes }) => bytes / 1000), 0)} kB`)
const silent = all.flatMap(({ name, silences }) => silences.map(it => ({ name, ...it }))).toSorted((a, b) => b.for - a.for)
say(`longer than a second without one: ${silent.length} times${silent.length > 0 ? `, the longest: ${silent.slice(0, 5).map(it => `${it.name} ${it.for.toFixed(1)} s at ${it.at.toFixed(0)} s${it.how ? ` (${it.how})` : ''}`).join(', ')}` : ''}`)
say(`SILENT ${JSON.stringify(silent)}`) // for tools/evening.ts
// When it was, in tens of seconds of the match: what strikes all at once, such as the death of a relay, stands out there.
const times = [...new Set(silent.map(({ at }) => Math.floor(at / 10) * 10))].sort((a, b) => a - b)
if (silent.length > 5) say(`at second: ${times.map(from => ({ from, of: silent.filter(({ at }) => at >= from && at < from + 10) })).map(({ from, of }) => `${from} (${of.length} times, ${of[0]!.for.toFixed(1)} s at most)`).join(', ')}`)
const lost = all.flatMap(({ name, lost }) => lost.map(it => ({ name, ...it }))).toSorted((a, b) => b.for - a.for)
say(`without the room: ${lost.length} times${lost.length > 0 ? `, for ${spread(lost.map(it => it.for))} s, the longest: ${lost.slice(0, 5).map(it => `${it.name} ${it.for.toFixed(1)} s at ${it.at.toFixed(0)} s`).join(', ')}` : ''}`)
const troubles = all.flatMap(({ name, trouble }) => trouble.map(what => `${name}: ${what}`))
if (Number(values.out) > 0) say(`${numbers(({ beside }) => beside || null).length} of them have played beside it, ${all.reduce((sum, { beside }) => sum + beside, 0)} times; from the button to the room there: ${spread(all.flatMap(({ asides }) => asides))} s`)
say(`trouble: ${troubles.length === 0 ? 'none' : `${troubles.length}, such as ${troubles.slice(0, 8).join('; ')}`}`)
for (const visitor of all) visitor.quit()
setTimeout(() => process.exit(), 500)
