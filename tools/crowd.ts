// Many people without a page, for rehearsals of a room for more than eight: they come by its link within some minutes, each with three lines of his own, take an army and a name, are ready sooner or later, and stay for the match, whether a machine
// plays it for all (docs/hosted.md) or all work it out. They have no engine, so they give no orders that mean anything, and need no files of the game. What each of them has met with is told at the end.
//
//   node tools/crowd.ts LINK [--people 56] [--within 120] [--late 2] [--gone 2] [--lead 20] [--minutes 10] [--matches 1]
//
//   --within SECONDS  until the last of them has opened the link
//   --late N          so many are never ready: the host starts without them, or waits
//   --gone N          so many lose their lines in the middle of the match, for 5 to 40 seconds
//   --lead N          so many go for good after half a minute of the match, so that computers have armies and there is a war. They stay in the room
//   --minutes LIST    of each match, until all of them give up, and the host is left, but for those whose armies computers lead. 0: they stay until it is over
//   --seed N          who does what
// It ends when so many matches are over, or the room is.

import { parseArgs } from 'node:util'
import { Dice } from '../judge/dice.ts'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { HostedLine } from '../src/net/hosted.ts'
import { ANTI_MAPHACK, type Room, SLOTS } from '../src/net/protocol.ts'
import { codeIn } from '../src/net/words.ts'
import { Guest } from '../src/seen/guest.ts'

const { values, positionals: [link] } = parseArgs({ allowPositionals: true, options: {
  people: { type: 'string', default: '56' }, within: { type: 'string', default: '120' }, late: { type: 'string', default: '0' }, gone: { type: 'string', default: '0' }, lead: { type: 'string', default: '0' }, minutes: { type: 'string', default: '10' }, matches: { type: 'string', default: '1' }, seed: { type: 'string', default: '1' },
} })
if (!link) throw new Error('usage: node tools/crowd.ts LINK [--people 56] [--within 120], see the head of this file')
const people = Number(values.people), within = Number(values.within) * 1000, lengths = values.minutes.split(',').map(Number), matches = Number(values.matches), dice = new Dice(Number(values.seed))
const address = new URL(link), code = codeIn(address.pathname)
const isThere = await fetch(new URL(`/${code.slice(0, 2)}/room/${code}`, address)).then(answer => answer.ok ? answer.text() : '', () => '')
/** Beside the page's own programs, which a relay has in the folder of its sign. */
const base = /<base href="([^"]+)"/.exec(await fetch(address).then(answer => answer.text()))?.[1] ?? '/'
const lineAddress = new URL('line', new URL(base, address)).href.replace(/^http/, 'ws')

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
  silences: { at: number; for: number }[] = []
  letters = 0
  bytes = 0
  roomBytes = 0
  drops = 0
  trouble: string[] = []
  over = 0
  private matchAt = 0

  constructor(number: number) {
    this.number = number
    this.name = `${NAMES[number % NAMES.length]}${number < NAMES.length ? '' : ` ${1 + Math.floor(number / NAMES.length)}`}`
    this.opensAt = number === people - 1 ? within : dice.between(0, within)
    this.readyAfter = dice.between(5000, 40_000)
    this.talksAt = dice.chance(0.4) ? this.opensAt + dice.between(3000, 30_000) : null
    this.isLate = number < Number(values.late)
    this.leads = number >= people - Number(values.lead)
    this.goneAt = !this.isLate && number < Number(values.late) + Number(values.gone) ? dice.between(60_000, 120_000) : null
  }
  private counted(): ReturnType<typeof abreast> {
    const connect = abreast(lineAddress)
    return hears => connect({ ...hears, packet: (bytes, cameAt) => {
      this.roomBytes += bytes.length
      hears.packet(bytes, cameAt)
    } })
  }

  step(now: number): void {
    const since = now - began
    if (since < this.opensAt) return
    const client = this.client ??= new Client({ connect: this.counted(), code, token: crypto.getRandomValues(new Uint8Array(16)), name: this.name })
    client.step()
    for (const _ of client.events());
    if (client.closed) return
    const { room } = client
    if (!room) return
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
    if (room.me >= SLOTS || this.isLate || since < this.opensAt + this.readyAfter) return
    if (!mine.values.get('side')) client.tell({ kind: 'set', place: room.me, name: 'side', value: String(2 + this.number % 12) })
    else if (!mine.isReady && since - this.askedAt > 1500) {
      this.askedAt = since
      client.ready()
    } else if (mine.isReady) this.ready ??= (since - this.opensAt) / 1000
  }
  private askedAt = -Infinity
  private gaveUpIn = ''

  // A match that a machine plays

  private sitDown(match: string, ticket: Uint8Array, now: number): void {
    this.line?.close()
    this.match = match
    this.guest = null
    this.hasLeft = false
    this.matchAt = this.heardAt = now
    this.line = new HostedLine([abreast(lineAddress.replace(/line$/, `play/${match}`))], ticket)
    this.line.onDrop = why => {
      if (this.isCut) return
      ++this.drops
      this.trouble.push(`his line ends: ${why}`)
    }
  }
  private watch(client: Client, line: HostedLine, now: number): void {
    const inMatch = now - this.matchAt
    const wasCut = this.isCut
    this.isCut = this.goneAt !== null && inMatch > this.goneAt && inMatch < this.goneAt + 5000 + 1000 * (this.number % 8) * 5
    if (this.isCut) {
      if (!wasCut) line['drop']('he pulls the plug')
      this.heardAt = now
      return
    }
    line.step(now)
    const { setup } = line
    if (setup) line.look({ x: setup.across / 2, y: setup.across / 2, across: 600, up: 400 })
    for (const news of line.takeNews()) {
      if (news.kind === 'setup') this.player = news.players.find(({ slot }) => slot === news.me)?.index ?? 127
      if (news.kind === 'over') return this.end(client, now)
    }
    if (line.closed) {
      if (line.closed !== 'over') this.trouble.push(`the machine ends his line: ${line.closed}`)
      return this.end(client, now)
    }
    const letters = line.letters()
    if (letters.length > 0 || !this.guest) {
      if (this.guest && now - this.heardAt > SILENCE) this.silences.push({ at: inMatch / 1000, for: (now - this.heardAt) / 1000 })
      if (this.guest || letters.length > 0) this.heardAt = now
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
    if (!this.hasLeft && this.leads && inMatch > 30_000 + 200 * this.number) {
      this.hasLeft = true
      line.say({ kind: 'leave' })
    } else if (!this.hasLeft && this.minutes > 0 && inMatch > this.minutes * 60_000) {
      this.hasLeft = true
      line.order(this.guest?.newest ?? 0, GIVES_UP)
    }
    if (this.minutes > 0 && inMatch > this.minutes * 60_000 + 5000) this.end(client, now)
  }
  private end(client: Client, now: number): void {
    this.line?.close()
    this.line = this.guest = null
    ++this.over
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
    if ((this.leads && this.frame > 900 + 6 * this.number) || (this.minutes > 0 && this.frame > this.minutes * 1800) || client.room?.phase === 'room') {
      this.hasLeft = true
      ++this.over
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
}
say(`${people} people open ${address.pathname}, which is '${isThere}'`)
await new Promise<void>(done => {
  const clock = setInterval(() => {
    const now = performance.now()
    for (const visitor of all) visitor.step(now)
    if (now - told > 10_000) {
      told = now
      tell()
    }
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
say(`longer than a second without one: ${silent.length} times${silent.length > 0 ? `, the longest: ${silent.slice(0, 5).map(it => `${it.name} ${it.for.toFixed(1)} s at ${it.at.toFixed(0)} s`).join(', ')}` : ''}`)
const troubles = all.flatMap(({ name, trouble }) => trouble.map(what => `${name}: ${what}`))
say(`trouble: ${troubles.length === 0 ? 'none' : `${troubles.length}, such as ${troubles.slice(0, 8).join('; ')}`}`)
for (const visitor of all) visitor.quit()
setTimeout(() => process.exit(), 500)
