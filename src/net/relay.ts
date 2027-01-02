// The relay: rooms, and the connections of the players to them. Time, connections and random numbers are given to it.

import { fromBytes, Malformed, toBytes, toHex } from './bytes.ts'
import { MOST_BESIDE, MOST_TOGETHER, type Neighbours } from './beside.ts'
import type { Listed } from './listing.ts'
import type { Machines } from './machines.ts'
import { ONE_RUNS } from './runs.ts'
import type { Referees } from './referee.ts'
import { closeWith, type Connection, type Member } from './member.ts'
import { type Closed, downPacket, FRAMES_PER_SECOND, OtherProtocol, SLOTS, type UpPacket, upPacket, USUAL_SLOTS } from './protocol.ts'
import type { Answer } from './claims.ts'
import { type Entry, type Missing, RelayRoom, type RoomNow, type RoomSeen } from './room.ts'
import { Memory } from './saves.ts'
import type { Streamed } from './streaming.ts'
import { fromEntries, type Shelf } from './shelf.ts'

export const LIMITS = {
  rooms: 500,
  /** For one address: a hall full of players may be behind it. */
  roomsOfAddress: 24,
  connectionsOfAddress: 120,
  /** So many of them stand in the list. */
  listedOfAddress: 8,
  /** So many of its people count for how many this relay bears (`crowd`). */
  crowdOfAddress: 24,
  /** Bytes of all rooms together, and of those that one address has made. */
  bytes: 1 << 30,
  bytesOfAddress: 1 << 28,
  /** Milliseconds: a connection from which nothing comes, one that does not say who it is, a room with nobody in it, any room. */
  silent: 20_000,
  unknown: 5_000,
  empty: 10 * 60_000,
  /** The same while a match runs in it: a house may have no line for a while, or no power. Where a machine plays it nobody else can have that one meanwhile (ALONE in rust/host/src/play.rs). */
  inMatch: 2 * 3600_000,
  inMatchOfMachine: 35 * 60_000,
  old: 24 * 3600_000,
  /** Packets of one connection, in a second and at once. */
  packets: 600,
  packetsAtOnce: 3000,
}

/** Another relay, which has rooms of this one or has had them: tools/relay/twin.ts. */
export interface Beside {
  /** Of a code that is not known here. 'here': it is now. 'wait': perhaps it will be, and who asks goes on asking. 'elsewhere': the other one has it. */
  ask(code: string, token: string): 'here' | 'wait' | 'elsewhere' | 'none'
  /** Whether whoever asks for it will get in, here or there. */
  knows(code: string): boolean
  /** No room can have gone on at the other one without its word. */
  readonly isSure: boolean
}

interface Peer {
  address: string
  /** Sits at the machine on which this runs, or in the same house. */
  isOwner: boolean
  isNear: boolean
  room: RelayRoom | null
  member: Member | null
  openedAt: number
  heardAt: number
  packets: number
}
interface Kept {
  room: RelayRoom
  address: string
  /** The token of whoever made it, and which page of his. */
  maker: string
  madeAt: number
  usedAt: number
  /** When it had to stand again after a fault of this program. */
  mendedAt: number
}
/** In so many milliseconds that helps once. What comes again so soon is in what was kept too. */
const MENDED = 60_000

/** Bytes a second that go to a player in a small room, and to one in a larger room, with so many more for each who plays with him: with the heads of all layers, by judge/netcost.ts. The line has other work too, and some lose packets. */
const OF_FEW = 3700
const OF_MANY = 1850
const EACH = 14
const SPARE = 1.5
/** The same where a machine plays and each gets letters with what he sees (rust/host): 30 a second with up to sixteen people, and else 15 larger ones. As in the worst minutes of matches of eight and of sixty-four. */
const OF_LETTERS = 6500
const OF_LARGE_LETTERS = 20_000
type Need = Pick<RoomNow, 'people' | 'isPlayed'>
const ofEach = ({ people, isPlayed }: Need): number => {
  if (isPlayed) return people > 16 ? OF_LARGE_LETTERS : OF_LETTERS
  return people > USUAL_SLOTS ? OF_MANY + EACH * people : OF_FEW
}
/** Bits a second for these rooms. One of each sits where the relay is. */
const needOf = (rooms: readonly Need[]): number => rooms.reduce((sum, room) => sum + Math.max(0, room.people - 1) * ofEach(room) * 8 * SPARE, 0)

/** No letters that look alike. 32 of them, so that each stands for five random bits. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz023456789'
const CODE = 12

export class Relay {
  private readonly random: (size: number) => Uint8Array
  private readonly limits: typeof LIMITS
  private readonly sign: string
  /** Where running games are kept. It is set before anybody comes. */
  shelf: Shelf | null = null
  beside: Beside | null = null
  /** Who plays matches for rooms with Anti-maphack. Null: nobody, and no room can have it. */
  machines: Machines | null = null
  /** One of them plays every match of more than eight, and nobody has to choose it. */
  oneRuns = ONE_RUNS
  /** Who plays games along that are worked out on each machine. Null: nobody. */
  referees: Referees | null = null
  private readonly rooms = new Map<string, Kept>()
  /** Codes that rooms have had before. They are good only for those who have a place there. */
  private readonly before = new Map<string, RelayRoom>()
  /** Codes that are good before anybody is there, and again after everybody has gone. With each how many games it has had: a page that is still there, and whoever keeps recordings, know a game by its number. */
  private readonly standing = new Map<string, number>()
  private readonly peers = new Map<Connection, Peer>()
  private lookAt: number = 0
  /** Bits a second that somebody from outside has got from here. */
  private carries: number = 0
  /** No new rooms, for the sake of those that are there. */
  isFull = false
  /** No new rooms, since there is a newer version of the program. */
  isRetired = false

  /** What the clock on the wall says now, in milliseconds since 1970, and how far it is ahead of the one that is given to this relay. */
  wall: () => number = Date.now
  private ahead = 0
  private readonly neighbours: Neighbours = {
    open: (main, token, now) => {
      const rooms = [...this.rooms.values()].map(({ room }) => room).filter(({ mainCode }) => mainCode === main.code)
      const fullest = rooms.filter(room => room.freeFor(main) > 0).sort((a, b) => b.members.length - a.members.length)[0]
      const open = rooms.find(room => room.isFor(token)) ?? fullest
      if (open) return open.code
      // One that is full grows, if there is a machine for so many.
      const larger = rooms.find(room => room.slotCount > USUAL_SLOTS) ?? (this.machines?.canPlayBeside && (!this.machines.takesPass || main.hasPass) ? rooms.find(room => room.phase === 'room') : undefined)
      if (larger?.phase === 'room' && larger.slotCount < MOST_TOGETHER) {
        larger.resizeBeside(larger.slotCount + USUAL_SLOTS)
        return larger.code
      }
      if (this.isFull || this.rooms.size >= this.limits.rooms || rooms.length >= MOST_BESIDE) return null
      return this.add(this.newCode(), this.rooms.get(main.code)?.address ?? '', '', now, main).room.code
    },
    roomOf: code => this.rooms.get(code)?.room ?? this.before.get(code) ?? null,
    date: now => now + this.ahead,
  }

  /** `random` has to be one that nobody can guess. The codes of all rooms begin with `sign`. */
  constructor(random: (size: number) => Uint8Array, limits: Partial<typeof LIMITS> = {}, sign = '') {
    this.random = random
    this.limits = { ...LIMITS, ...limits }
    this.sign = sign
  }
  /** A room with its game, as Shelf has kept it. `isWhole`: nothing that was written down can be missing. `isOld`: only a game that was running counts. So many of the bytes are good, and the next ones come behind them. Null: it cannot stand again, or there is no place for it. */
  again(bytes: Uint8Array, now: number, { isWhole = true, isOld = false } = {}): number | null {
    try {
      const entries = fromEntries(bytes)
      if (!entries || this.rooms.size >= this.limits.rooms || this.bytes + entries.stream.length > this.limits.bytes) return null
      const { kept, stream, size } = entries
      const { code } = kept.room
      if (this.rooms.has(code) || !code.startsWith(this.sign) || (isOld && kept.room.phase === 'room')) return null
      const room = RelayRoom.again(kept, stream, { random: this.random, now, shelf: this.shelf ?? new Memory(), isWhole, renew: this.renew, machines: this.machines, oneRuns: this.oneRuns, referees: this.referees, neighbours: this.neighbours })
      if (kept.isStanding) this.standing.set(code, room.games)
      for (const code of room.before) this.before.set(code, room)
      this.rooms.set(code, { room, address: '', maker: '', madeAt: now, usedAt: now, mendedAt: -Infinity })
      return size
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      return null
    }
  }
  /** All codes that stand. */
  get codes(): string[] {
    return [...this.standing.keys()]
  }
  get counts(): { rooms: number; players: number; watchers: number } {
    const places = [...this.peers.values()].flatMap(({ member }) => member ? [member.seat.place] : [])
    const players = places.filter(place => place < SLOTS).length
    return { rooms: this.rooms.size, players, watchers: places.length - players }
  }
  /** People in rooms, for the number with which there are no new ones. Of one address no more than a few rooms full of them: else two with nothing but open lines would shut everybody out. What a whole hall behind one address costs is seen by the processor and the memory. */
  get crowd(): number {
    const all = new Map<string, number>()
    for (const { address, member } of this.peers.values()) if (member) all.set(address, (all.get(address) ?? 0) + 1)
    return [...all.values()].reduce((sum, count) => sum + Math.min(count, this.limits.crowdOfAddress), 0)
  }
  /** For whoever runs it, about all rooms with somebody in them. */
  get list(): RoomNow[] {
    return [...this.rooms.values()].flatMap(({ room }) => room.members.length > 0 ? [room.now] : [])
  }
  seen(now: number): RoomSeen[] {
    return [...this.rooms.values()].flatMap(({ room }) => room.members.length > 0 ? [room.seen(now)] : [])
  }
  /** What anybody may see: the rooms whose hosts want it, and the oldest of each address, so that nobody fills the list. */
  get listed(): Listed[] {
    const counts = new Map<string, number>()
    return [...this.rooms.values()].flatMap(({ room, address }) => {
      const count = counts.get(address) ?? 0
      const listed = address === '' || count < this.limits.listedOfAddress ? room.listed : null
      if (!listed) return []
      counts.set(address, count + 1)
      return [listed]
    })
  }
  /** Whoever sits at the machine on which this runs is in a room. */
  get isOwnerHere(): boolean {
    return [...this.peers.values()].some(({ isOwner, member }) => isOwner && member !== null)
  }
  /** What lies on the shelf beside the rooms themselves. */
  get saved(): Set<string> {
    return new Set([...this.rooms.values()].flatMap(({ room }) => room.saved))
  }
  /** How many people are in each room now. */
  get here(): { code: string; people: number }[] {
    return [...this.rooms].map(([code, { room }]) => ({ code, people: room.members.filter(({ connection }) => connection).length }))
  }
  /** Of each room, with those that it had before behind it. */
  get codesOfRooms(): string[][] {
    return [...this.rooms].map(([code, { room }]) => [code, ...room.before])
  }
  get allCodes(): string[] { return this.codesOfRooms.flat() }
  /** Another relay has these rooms now. Who is in them has to go there, and a match that a machine plays goes on. */
  giveAway(codes: readonly string[]): void {
    for (const code of codes) {
      const kept = this.rooms.get(code)
      if (!kept) continue
      this.standing.delete(code)
      this.end(kept, true)
    }
  }
  /** Of everybody in a room who comes back to it by himself, as hexadecimal numbers: not of those who play beside it. */
  tokensOf(code: string): string[] {
    return this.rooms.get(code)?.room.members.filter(({ beside }) => beside === '').map(({ token }) => token) ?? []
  }
  /** For somebody who has the link and has loaded nothing yet. */
  entryOf(code: string): Entry {
    return this.rooms.get(code)?.room.entry ?? (this.standing.has(code) || this.beside?.knows(code) ? 'open' : 'none')
  }
  /** Whether somebody is missing in the match of this room whom whoever has this token could be. */
  missingFor(code: string, token: string): Missing { return this.rooms.get(code)?.room.missingFor(token) ?? '' }
  hostsNameIn(code: string): string { return this.rooms.get(code)?.room.hostsName ?? '' }
  /** Somebody who has loaded nothing yet says that he was playing there, by this name. `address` as in open. */
  givePass(code: string, token: string, word: string): boolean { return this.rooms.get(code)?.room.givePass(token, word) ?? false }
  claim(code: string, token: string, name: string, address: string, now: number): Answer { return this.rooms.get(code)?.room.claim(token, name, address, now) ?? 'nobody' }
  /** The code that this room has now. '': there is none. */
  codeOf(code: string): string { return this.rooms.has(code) ? code : this.before.get(code)?.code ?? '' }
  private roomOf(code: string): RelayRoom | undefined { return this.rooms.get(this.codeOf(code))?.room }
  private roomOfMatch(match: string): RelayRoom | undefined { return this.roomOf(match.slice(0, match.lastIndexOf('-'))) }
  /** Whether whoever has this token is in this room. */
  isIn(code: string, token: string): boolean { return this.roomOf(code)?.holds(token) ?? false }
  /** Whether his page may play its match for all. */
  mayPlay(code: string, token: string): boolean { return this.roomOf(code)?.mayPlay(token) ?? false }
  mayFollow(code: string, token: string): boolean { return this.roomOf(code)?.mayFollow(token) ?? false }
  /** Of everybody in the match of this name, as long as a machine plays it. Null: no room is in it. */
  ticketsOf(match: string): Uint8Array[] | null { return this.roomOfMatch(match)?.ticketsOf(match) ?? null }
  hasTicket(match: string, ticket: Uint8Array): boolean { return this.roomOfMatch(match)?.hasTicket(match, ticket) ?? false }
  namedIn(code: string): RelayRoom['named'] { return this.roomOf(code)?.named ?? { runs: '', standsBy: '' } }
  hostOf(code: string): string { return this.roomOf(code)?.hostsToken ?? '' }
  /** So many can play there. A page is made for eight, or for more: it asks before it begins. */
  slotsOf(code: string): number {
    return this.rooms.get(code)?.room.slotCount ?? USUAL_SLOTS
  }
  /** The rooms whose hosts have an address for the window of a stream, by the word in it */
  get streamed(): Map<string, Streamed> {
    return new Map([...this.rooms.values()].flatMap(({ room: { streamed } }) => (streamed ? [[streamed.key, streamed] as const] : [])))
  }
  /** Whether this is the word of the room that has this code, or had it. */
  isStreamOf(code: string, key: string): boolean {
    return (this.rooms.get(code)?.room ?? this.before.get(code))?.streamed?.key === key
  }
  /** The code of a room whose link can be given away at once. It is the owner's as soon as he is there. */
  stand(): string {
    const code = this.newCode()
    this.standing.set(code, 0)
    return code
  }
  /** People in the largest room, those included for whom a place is open, and for how many the line is enough beside the other rooms: null when it is, or when nobody has shown yet what it carries. */
  get thin(): { people: number; enough: number } | null {
    const [largest, ...others] = this.list.sort((a, b) => b.people - a.people)
    if (!largest || this.carries === 0 || needOf([largest, ...others]) <= this.carries) return null
    const { people, isPlayed } = largest
    let enough = 1
    while (needOf([{ people: enough + 1, isPlayed }, ...others]) <= this.carries) ++enough
    return { people, enough }
  }
  private get bytes(): number {
    return [...this.rooms.values()].reduce((sum, { room }) => sum + room.size, 0)
  }

  /** `address` is only compared with others. */
  open(connection: Connection, address: string, now: number, isOwner = false, isNear = isOwner): void {
    if ([...this.peers.values()].filter(peer => peer.address === address).length >= this.limits.connectionsOfAddress) return closeWith(connection, 'busy')
    this.peers.set(connection, { address, isOwner, isNear, room: null, member: null, openedAt: now, heardAt: now, packets: this.limits.packetsAtOnce })
  }
  /** Something came from it that shows only that it is there. */
  heard(connection: Connection, now: number): void {
    const peer = this.peers.get(connection)
    if (peer) peer.heardAt = now
  }
  closed(connection: Connection, now: number): void {
    const peer = this.peers.get(connection)
    if (!peer) return
    this.peers.delete(connection)
    if (peer.member?.connection === connection) peer.room!.disconnect(peer.member, now)
  }
  receive(connection: Connection, packet: Uint8Array, now: number): void {
    const peer = this.peers.get(connection)
    if (!peer) return
    const { packets, packetsAtOnce } = this.limits
    peer.packets = Math.min(packetsAtOnce, peer.packets + (now - peer.heardAt) * packets / 1000) - 1
    peer.heardAt = now
    if (peer.packets < 0) return this.close(connection, 'busy', now)
    try {
      const content = fromBytes(upPacket, packet)
      if (!peer.member) this.enter(connection, peer, content, now)
      if (peer.member?.connection === connection) peer.room!.receive(peer.member, content, now)
    } catch (error) {
      if (error instanceof Malformed || error instanceof OtherProtocol) this.close(connection, error instanceof Malformed ? 'malformed' : 'version', now)
      else if (peer.room) this.meet(error, peer.room, now)
      else throw error
    }
  }
  private close(connection: Connection, reason: Closed, now: number): void {
    closeWith(connection, reason)
    this.closed(connection, now)
  }
  private enter(connection: Connection, peer: Peer, { hello }: UpPacket, now: number): void {
    if (!hello) {
      // One of several WebSockets that was opened again after the relay had lost all of them. An answer would let the player believe that he is still here, and without one he comes anew.
      connection.close()
      return this.closed(connection, now)
    }
    const token = toHex(hello.token)
    if (hello.code === '' && this.isRetired) return this.close(connection, 'version', now)
    if (hello.code !== '' && this.beside && !this.rooms.has(hello.code) && !this.standing.has(hello.code) && !this.before.has(hello.code)) {
      const where = this.beside.ask(hello.code, token)
      if (where === 'wait') return // He says it again with his next packet.
      if (where === 'elsewhere') {
        connection.close()
        return this.closed(connection, now)
      }
    }
    const isStanding = this.standing.has(hello.code)
    const kept = hello.code === '' ? this.make(`${token} ${hello.life}`, peer.address, now) : this.rooms.get(hello.code) ?? this.byOldCode(hello.code, token) ?? (isStanding ? this.add(hello.code, '', '', now) : null)
    if (!kept) return this.close(connection, hello.code === '' ? 'busy' : 'no room', now)
    const member = kept.room.join(connection, token, hello, peer.address, now, hello.code === '' || (isStanding && peer.isOwner), peer.isOwner)
    if (typeof member === 'string') return this.close(connection, member, now)
    peer.room = kept.room
    peer.member = member
    if (!peer.isNear) this.carries = Math.max(this.carries, hello.loads * 1000)
    kept.usedAt = now
  }
  /** The same room when the same page asks twice, because the answer was lost. */
  private make(maker: string, address: string, now: number): Kept | null {
    const rooms = [...this.rooms.values()]
    const made = rooms.find(kept => kept.maker === maker && now - kept.madeAt < 60_000)
    if (made) return made
    if (this.isFull || rooms.length >= this.limits.rooms || rooms.filter(({ address: other, room }) => other === address && room.mainCode === '').length >= this.limits.roomsOfAddress) return null
    return this.add(this.newCode(), address, maker, now)
  }
  private byOldCode(code: string, token: string): Kept | null {
    const room = this.before.get(code)
    return room?.knows(token) ? this.rooms.get(room.code) ?? null : null
  }
  /** The room stands under another code from now on. */
  private readonly renew = (room: RelayRoom): string => {
    const old = room.code, code = this.newCode(), kept = this.rooms.get(old)!
    this.rooms.delete(old)
    this.rooms.set(code, kept)
    this.before.set(old, room)
    for (const { room: other } of this.rooms.values()) if (other.mainCode === old) other.mainCode = code
    for (const [code, of] of this.before) if (of === room && !room.before.includes(code)) this.before.delete(code)
    if (this.standing.delete(old)) this.standing.set(code, room.games)
    this.onRenewed?.(old, code)
    return code
  }
  /** Whoever gives links away hears that one is no longer good, and which one is. */
  onRenewed: ((old: string, code: string) => void) | null = null
  private newCode(): string {
    return this.sign + Array.from(this.random(CODE), byte => LETTERS[byte % 32]).join('')
  }
  /** `main`: beside that one. */
  private add(code: string, address: string, maker: string, now: number, main: RelayRoom | null = null): Kept {
    const games = this.standing.get(code)
    const kept = { room: new RelayRoom(code, this.random, now, { games, shelf: this.shelf, isStanding: games !== undefined, renew: this.renew, machines: this.machines, oneRuns: this.oneRuns, referees: this.referees, neighbours: this.neighbours, main }), address, maker, madeAt: now, usedAt: now, mendedAt: -Infinity }
    this.rooms.set(code, kept)
    return kept
  }

  /** A fault of ours in one room must not end the games of the others, in its round or when it hears a letter. */
  private meet(fault: unknown, room: RelayRoom, now: number): void {
    console.error(fault)
    const kept = this.rooms.get(room.code)
    if (kept?.room === room && !this.mend(kept, now)) this.end(kept)
  }
  /** Says when it wants to be called again. */
  step(now: number): number {
    this.ahead = this.wall() - now
    let next = now + 1000 / FRAMES_PER_SECOND
    for (const kept of this.rooms.values()) {
      try {
        kept.room.step(now)
      } catch (error) {
        this.meet(error, kept.room, now)
      }
      next = Math.min(next, kept.room.wakes)
    }
    if (now >= this.lookAt) {
      this.lookAt = now + 1000
      this.look(now)
    }
    return next
  }
  private look(now: number): void {
    const { silent, unknown, empty, inMatch, inMatchOfMachine, old, bytes, bytesOfAddress } = this.limits
    for (const [connection, peer] of this.peers) {
      if (now - peer.heardAt <= silent && (peer.member || now - peer.openedAt <= unknown)) continue
      connection.close()
      this.closed(connection, now)
    }
    for (const kept of this.rooms.values()) {
      if (kept.room.members.some(({ connection, beside }) => connection || beside !== '')) kept.usedAt = now
      const { phase, isPlayed } = kept.room.now
      if (kept.room.isLeft || now - kept.usedAt > (phase === 'room' ? empty : isPlayed ? inMatchOfMachine : inMatch) || now - kept.madeAt > old) this.end(kept, !kept.room.isLeft && this.beside?.isSure === false)
    }
    if (this.bytes > bytes || (this.largest?.ofAddress ?? 0) > bytesOfAddress) this.endLargest()
  }
  /** Of whoever takes the most memory with all of his rooms, the one that takes the most of it. So nobody's large match ends since somebody else has made many small ones. Those of whoever runs this relay come last. */
  private get largest(): { kept: Kept; ofAddress: number } | null {
    const all = [...this.rooms.values()].map(kept => ({ kept, size: kept.room.size, whose: kept.address || kept.room.code, isStanding: this.standing.has(kept.room.code) })), sums = new Map<string, number>()
    for (const { whose, size } of all) sums.set(whose, (sums.get(whose) ?? 0) + size)
    const [first] = all.sort((a, b) => Number(a.isStanding) - Number(b.isStanding) || sums.get(b.whose)! - sums.get(a.whose)! || Number(a.kept.room.mainCode === '') - Number(b.kept.room.mainCode === '') || b.size - a.size)
    return first ? { kept: first.kept, ofAddress: first.isStanding ? 0 : sums.get(first.whose)! } : null
  }
  /** It takes the memory of the others. */
  endLargest(): void {
    const { largest } = this
    if (largest) this.end(largest.kept)
  }
  /** Every frame that anybody has is on the shelf, so the room goes on from there as after a crash, and its pages come back by themselves. False: it has to end. */
  private mend(kept: Kept, now: number): boolean {
    const { room, address, maker, madeAt, mendedAt } = kept, { code } = room
    const bytes = now - mendedAt > MENDED ? this.shelf?.read(code) : null
    if (!bytes) return false
    this.rooms.delete(code)
    try {
      const size = this.again(bytes, now)
      if (size === null) return false
      if (size < bytes.length) this.shelf!.begin(code, bytes.slice(0, size))
    } catch (error) {
      console.error(error)
      return false
    }
    Object.assign(this.rooms.get(code)!, { address, maker, madeAt, mendedAt: now })
    room.leave()
    for (const { connection } of room.members) {
      connection?.close()
      if (connection) this.peers.delete(connection)
    }
    return true
  }
  private end({ room }: Kept, isGivenAway = false): void {
    this.rooms.delete(room.code)
    for (const code of room.before) this.before.delete(code)
    // Those beside it are rooms like any other from now on.
    if (!isGivenAway) for (const { room: other } of this.rooms.values()) if (other.mainCode === room.code) other.mainCode = ''
    room.forget(isGivenAway)
    if (this.standing.has(room.code)) this.standing.set(room.code, room.games)
    for (const { connection } of room.members) {
      if (!connection) continue
      if (isGivenAway) connection.close()
      else closeWith(connection, 'no room')
      this.peers.delete(connection)
    }
  }
}
