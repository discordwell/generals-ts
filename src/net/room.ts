// A room of the relay: who is in it, what they have chosen, and what goes to each of them. It knows no sockets, no time of its own and nothing of what is played.

import { fromBytes, Malformed, toBytes } from './bytes.ts'
import { blocksOf, Game } from './game.ts'
import { Handover } from './handover.ts'
import { type Listed, SHOWN, SHOWN_OF_HOST } from './listing.ts'
import { closeWith, type Connection, emptySeat, Member } from './member.ts'
import { isSame, News } from './news.ts'
import { type KeptRoom, keptRoom, type Shelf, toEntry } from './shelf.ts'
import { downLetter, downPacket, FACTS, FIXED, type Frames, FRAMES_PER_SECOND, GAME, type Hello, LISTED, MOST, PLACES, type Room, room as roomField, roomFor, type Seat, SLOTS, SOLE, type UpLetter, upLetter, type UpPacket, USUAL_SLOTS, usualWaiting, type Values, type Waiting, WATCHERS } from './protocol.ts'
import { HEAD } from './streams.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
const PACKETS_AT_ONCE = 32
/** So many frames go together to those who watch: a moment later is no matter to them. */
const WATCHES = 10
const WATCHES_BADLY = 3
/** Milliseconds after which something is answered when nothing else goes there. */
const ANSWERS = 100
/** The relay's clock is not even to the millisecond. */
const EARLY = 5
/** Milliseconds from telling what has changed in the room to the next time, and so many more for each who is there. */
const NEWS = 100
const NEWS_OF_EACH = 6
/** Milliseconds by which somebody's delay has to change before the others hear of it, and until they do. */
const UNSTEADY = 15
const NEWS_OF_LINES = 5000
/** After so many milliseconds without a connection a place in the room is free again, but not in a running game. */
const FORGOTTEN = 60_000
/** Of so many whose places are free again the ends of the streams are kept: their pages may still be there, and go on with them. */
const ABSENT = 8
/** After so many another one is the host, until he is back. */
const AWAY = 10_000
/** All names and values of a seat and of the game, in bytes. All seats together have to fit into one letter. */
const SEAT_VALUES = 1000
const GAME_VALUES = 16000
/** What a letter costs beside its bytes: more, when all others get something for it. So nobody can say more than three lines or give more than 60 orders a second for long. */
const COSTS: { readonly [K in UpLetter['kind']]?: number } = { chat: 16_000, rename: 4000, move: 4000, slots: 4000, slot: 4000, watch: 4000, wait: 4000, want: 4000, order: 700 }
const CHEAP = 100
/** What changes all the time and is kept too, such as how long somebody has been gone, is kept again after so many milliseconds. */
const KEEPS = 5000
/** When the disk was full, or something else has failed, all of it is tried again after so many. */
const KEEPS_AGAIN = 30_000
/** Whoever was sent away so often does not come again. */
const SENT_AWAY = 2

/** The player's own map, on its way to those who lack it. */
interface File {
  name: string
  size: number
  have: number
  pieces: Uint8Array[]
  usedAt: number
}

/** What whoever runs the relay may see of a room. */
export interface RoomNow {
  code: string
  phase: Room['phase']
  /** The games of a room are counted from 1. */
  game: number
  /** Of the running game. */
  seconds: number
  players: string[]
  watchers: string[]
  /** All of them, and those who can still come to play. */
  people: number
}

export class RelayRoom {
  readonly code: string
  members: Member[] = []
  private absent: Member[] = []
  /** The time of the frame that is open. */
  private next: number
  private readonly random: (size: number) => Uint8Array
  /** Those of the members, and the empty ones. */
  private slots: Seat[] = Array.from({ length: USUAL_SLOTS }, (_, place) => emptySeat(place))
  private host: number = 0
  private watch: number | null = 0
  /** What the host has chosen, or null as long as it is the usual. */
  private wait: Waiting | null = null
  private changes: number = 0
  private readonly sentAway: { token: string; address: string }[] = []
  private readonly values: Values = new Map()
  private seed: number = 0
  private game: Game | null = null
  private handover: Handover | null = null
  /** So many games have begun here. */
  games: number
  private isChanged = false
  private isLineChanged = false
  private readonly news = new News()
  private toldAt: number = 0
  private list: Listed | null = null
  private listedAt: number = -1
  private file: File | null = null
  /** Where this room is kept while a game runs, so that it stands again when this program has ended. */
  private readonly shelf: Shelf | null
  private readonly isStanding: boolean
  /** What of it is there: so much of the game's stream, and the room as it was at this time. Null: nothing. */
  private kept: { size: number; room: Uint8Array; at: number } | null = null
  /** When it is tried again. */
  private keepsAt: number = -Infinity

  /** `isStanding`: its code was given away before anybody was there. */
  constructor(code: string, random: (size: number) => Uint8Array, now: number, { games = 0, shelf = null, isStanding = false }: { games?: number; shelf?: Shelf | null; isStanding?: boolean } = {}) {
    this.games = games
    this.code = code
    this.random = random
    this.next = now
    this.shelf = shelf
    this.isStanding = isStanding
  }

  /** What Shelf has kept stands again. All who were there are gone for now. `isWhole`: nothing of it can be missing. */
  static again({ room, isUsualWait, isStanding, isPaused, members, sentAway, pending }: KeptRoom, stream: Uint8Array, random: (size: number) => Uint8Array, now: number, shelf: Shelf | null, isWhole: boolean): RelayRoom {
    const own = new RelayRoom(room.code, random, now, { games: room.game, shelf, isStanding })
    Object.assign(own, { slots: room.seats.filter(({ place }) => place < SLOTS), host: room.host, watch: room.watch, wait: isUsualWait ? null : room.wait, changes: room.changes, seed: room.seed })
    for (const [name, value] of room.values) own.values.set(name, value)
    own.sentAway.push(...sentAway.map(token => ({ token, address: '' })))
    const players: Member[] = []
    for (const { place, token, isOwner, hasLeft, isPlaying, lost, waited } of members) {
      const seat = room.seats.find(seat => seat.place === place)
      if (!seat) throw new Malformed('seat')
      const member = new Member(token, null, seat, now)
      Object.assign(member, { isOwner, hasLeft })
      member.lost.inAll = lost
      member.waited.inAll = waited
      own.members.push(member)
      if (isPlaying) players.push(member)
    }
    const [first] = blocksOf(stream)
    if (!first) throw new Malformed('game')
    own.game = new Game(fromBytes(roomField, first.block), players, { stream, isPaused, pending, isWhole })
    if (room.phase === 'playing') own.game.phase = 'playing'
    own.kept = { size: stream.length, room: new Uint8Array(0), at: now }
    return own
  }

  /** Milliseconds from one frame to the next. */
  private get period(): number {
    return PERIOD * 100 / (this.game?.speed ?? 100)
  }
  /** When it wants to be called again. A frame with an order in it is closed at once and not at its time, but only one: so the clock is never more than one frame ahead, and no order waits longer than it would otherwise. */
  get wakes(): number {
    return this.game?.isAwaited ? this.next - this.period : this.next
  }
  get phase(): Room['phase'] {
    return this.game && this.game.phase !== 'over' ? this.game.phase : 'room'
  }
  /** Bytes that it keeps. */
  get size(): number {
    const games = new Set([this.game, ...this.members.map(({ game }) => game)])
    return [...games].reduce((sum, game) => sum + (game?.stream.length ?? 0), (this.file?.have ?? 0) + (this.handover?.size ?? 0))
  }

  get now(): RoomNow {
    const { code, phase, game } = this
    const names = (isPlayer: boolean): string[] => this.members.map(({ seat }) => seat).filter(({ place }) => place < SLOTS === isPlayer).toSorted((a, b) => a.place - b.place).map(({ name }) => name)
    return { code, phase, game: game?.number ?? 0, seconds: phase === 'playing' ? Math.floor(game!.closed / FRAMES_PER_SECOND) : 0, players: names(true), watchers: names(false), people: this.members.length + (phase === 'room' ? this.slots.filter(({ kind }) => kind === 'open').length : 0) }
  }

  /** What everybody may see of it, when the host wants that and somebody is here. The same object as long as nobody in the room has been told of a change. */
  get listed(): Listed | null {
    if (this.listedAt !== this.toldAt) this.list = this.asListed()
    this.listedAt = this.toldAt
    return this.list
  }
  private asListed(): Listed | null {
    const { code, host, phase, slots, values } = this
    const owner = this.members.find(({ seat }) => seat.place === host)?.seat
    if (!values.get(LISTED) || !owner || !this.members.some(({ connection }) => connection)) return null
    const used = slots.filter(({ kind }) => kind !== 'closed')
    return {
      code, name: owner.name, hasBegun: phase !== 'room', canWatch: this.watchersPlace() !== null, places: used.length, taken: used.filter(({ kind }) => kind !== 'open').length,
      players: used.filter(({ kind }) => kind === 'player').map(({ name }) => name), values: new Map([...SHOWN.map(name => [name, values.get(name) ?? ''] as const), [SHOWN_OF_HOST, owner.values.get(SHOWN_OF_HOST) ?? '']]),
    }
  }

  // Coming and going

  /** Whoever has this token, or somebody new. `address` is only compared with others. `isOwner`: he has made the room, or runs the relay. Whoever came first, the room is his. */
  join(connection: Connection, token: string, { life, name, isBack, has, hasStates }: Hello, address: string, now: number, isOwner = false): Member | 'full' | 'removed' | 'anew' {
    let member = this.members.find(member => member.token === token)
    if (isBack && !(member ? [member] : this.absent.filter(other => other.token === token)).some(other => other.life === life)) return 'anew'
    if (!member) {
      if (this.staysAway(token, address)) return 'removed'
      const place = (this.phase === 'room' ? this.slots.find(seat => seat.kind === 'open')?.place : undefined) ?? this.watchersPlace()
      if (place === null) return 'full'
      member = this.absent.find(member => member.token === token && member.life === life)
      this.absent = this.absent.filter(other => other !== member)
      const seat: Seat = { ...emptySeat(place), kind: 'player', name: this.nameFor(member?.seat.name ?? name, null) || 'Player' }
      if (member) {
        for (const [name, value] of member.seat.values) if (!SOLE.has(name)) seat.values.set(name, value)
        member.seat = seat
      } else member = new Member(token, life, seat, now)
      if (this.running && member.game !== this.running) member.watch(this.running)
      this.members.push(member)
      this.sit(member, place)
      if (this.members.length === 1) this.host = place
      else if (isOwner && !this.members.some(({ isOwner }) => isOwner)) {
        this.host = place
        this.askNewHost()
      }
      member.isOwner = isOwner
      this.changeSetup()
    }
    // Of the same page an older connection may come through last. Then the page has to come once more, but it is not told to stay away.
    if (member.connection && member.life === life) member.connection.close()
    else if (member.connection) closeWith(member.connection, 'elsewhere')
    member.address = address
    member.hasStates = hasStates
    this.handover?.restart(member)
    if (member.connect(connection, life)) {
      this.handover?.forget(member)
      member.watch(member.hasLeft ? null : this.running)
      if (this.phase !== 'room') member.seat.loaded = 0
      if (has) this.goOn(member, has)
      if (member.seat.place === this.host) this.askNewHost()
    }
    this.isChanged = true
    return member
  }
  /** His page is in the middle of a game, and this relay has not known him. */
  private goOn(member: Member, has: NonNullable<Hello['has']>): void {
    const { game } = this
    // It was not kept, or is none of this room.
    if (game?.number !== has.game) return member.tell({ kind: 'over', game: has.game, frames: 0 })
    this.say(member, game, has, game.agreed(has))
  }
  private say(member: Member, game: Game, has: NonNullable<Hello['has']>, right: number): void {
    member.watch(game, right)
    if (right > 0 && right < has.bytes) member.lacking = has
    member.tell({ kind: 'stands', game: game.number, right, frames: game.closed, isOn: game.isOn })
  }
  private takeRest(member: Member, at: number, bytes: Uint8Array): void {
    const { game, lacking } = member
    if (!game || !lacking) return
    // Another one has given some of it meanwhile.
    const isLate = at !== game.stream.length
    this.say(member, game, lacking, isLate || game.lacked(at, bytes, lacking.sum) ? game.agreed(lacking) : 0)
  }
  /** In a house or a hall all have one address, so it says nothing when somebody else is here with it. */
  private staysAway(token: string, address: string): boolean {
    const isShared = this.members.some(member => member.address === address)
    return this.sentAway.filter(other => other.token === token || (other.address === address && !isShared)).length >= SENT_AWAY
  }
  /** Nothing that cannot be seen, nothing that stands between the names in a recording, and no two the same. '' when nothing is left. */
  private nameFor(wanted: string, member: Member | null): string {
    const name = wanted.normalize('NFKC').replace(/[\p{C}\p{Z}]+/gu, ' ').replace(/[,:;]/g, '').trim()
    const others = new Set(this.members.filter(other => other !== member).map(({ seat }) => seat.name.toLowerCase()))
    const cut = (length: number): string => name.slice(0, length).trim()
    let own = cut(MOST.player)
    for (let count = 2; own !== '' && others.has(own.toLowerCase()); ++count) own = `${cut(MOST.player - 3)} ${count}`
    return own
  }
  disconnect(member: Member, now: number): void {
    member.connection = null
    member.goneAt = now
    member.seat.isHere = false
    this.isChanged = true
  }
  private get running(): Game | null {
    return this.phase === 'room' ? null : this.game
  }
  private watchersPlace(): number | null {
    if (this.watch === null) return null
    for (let place = SLOTS; place < PLACES; ++place) if (this.isFree(place)) return place
    return null
  }
  private isFree(place: number): boolean {
    return place < SLOTS ? this.slots[place]?.kind === 'open' : !this.members.some(({ seat }) => seat.place === place)
  }
  private sit(member: Member, place: number): void {
    const from = member.seat.place
    if (from < SLOTS && this.slots[from] === member.seat) this.slots[from] = emptySeat(from)
    member.seat.place = place
    if (place < SLOTS) this.slots[place] = member.seat
  }
  private sendAway(member: Member): void {
    if (member.connection) closeWith(member.connection, 'removed')
    this.remove(member)
  }
  private remove(member: Member): void {
    this.game?.leave(member)
    this.members = this.members.filter(other => other !== member)
    const { place } = member.seat
    if (place < SLOTS) this.slots[place] = emptySeat(place)
    if (this.host === place) {
      this.host = -1
      this.passOn(this.members)
      this.host = Math.max(0, this.host)
    }
    this.changeSetup()
  }
  private passOn(to: Member[]): void {
    const [next] = to.toSorted((a, b) => Number(b.isOwner) - Number(a.isOwner) || Number(b.seat.isHere) - Number(a.seat.isHere) || a.seat.place - b.seat.place)
    if (!next || next.seat.place === this.host) return
    this.host = next.seat.place
    this.isChanged = true
    this.askNewHost()
  }
  /** Nobody waits long for a host whose line is gone, and the owner is the host again when he is back. */
  private lookForHost(now: number): void {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    const here = this.members.filter(({ connection }) => connection)
    if ((host && !host.connection && now - host.goneAt > AWAY) || (!host?.isOwner && here.some(({ isOwner }) => isOwner))) this.passOn(here)
  }

  // What a player says

  receive(member: Member, packet: UpPacket, now: number): void {
    const { confirmed, ping, frames, letters, loses, state, hasState } = packet
    if (confirmed !== undefined) {
      member.letters.confirm(confirmed, now)
      member.letters.store.forget(member.letters.confirmed)
    }
    if (ping) {
      if (Math.abs(ping.delay - member.seat.delay) > UNSTEADY) {
        member.seat.delay = ping.delay
        this.isLineChanged = true
      }
      member.ping = { id: ping.id, at: now }
    }
    if (frames && member.frames && frames.game === member.game!.number && frames.took === member.took) {
      member.frames.confirm(frames.confirmed, now)
      member.ran = Math.max(member.ran, Math.min(frames.ran, member.game!.closed))
      member.isBehind(frames.behind, now)
    }
    // When nobody needs it any more he hears that all of it is here, or he would send it for ever.
    if (state && !this.handover?.take(member, state, now)) member.connection?.send(toBytes(downPacket, { hasState: { game: state.game, frame: state.frame, has: state.size, stamp: state.stamp, held: 0 } }))
    if (hasState) this.handover?.confirm(member, hasState, now)
    member.loses(loses?.isMissing ?? false, this.isSmall ? (loses ? 2 : 1) : loses?.more ?? 0)
    if (letters) {
      member.inflow.add(letters)
      member.owesConfirm = true
      this.read(member, now)
      this.step(now)
    }
  }
  /** As many letters as he may send now. The others wait, and he sends no more as long as these are not confirmed. */
  private read(member: Member, now: number): void {
    while (member.connection && member.maySend(now) && !this.game?.isFull) {
      const block = member.inflow.block()
      if (!block) return
      const letter = fromBytes(upLetter, block)
      member.owesConfirm = true
      member.pay((letter.kind === 'piece' ? block.length / 16 : block.length) + (COSTS[letter.kind] ?? CHEAP))
      this.hear(member, letter, now)
    }
  }
  private hear(member: Member, letter: UpLetter, now: number): void {
    const { seat } = member
    const { phase, game } = this
    const isHost = seat.place === this.host
    const isPlaying = game !== null && game.players.includes(member)
    switch (letter.kind) {
      case 'order': return game?.order(member, letter.bytes)
      case 'sum': {
        if (letter.game !== game?.number) return
        this.handover?.hearSum(member, letter.frame, letter.sum)
        const differs = game.compare(member, letter.frame, letter.sum)
        if (!differs) return
        for (const other of differs.parted) other.isParted = true
        const hear = differs.parted.length > 0 ? differs.parted : isPlaying ? this.members : [member]
        for (const other of hear) if (!other.isFull) other.tell({ kind: 'differs', game: letter.game, frame: letter.frame, sums: differs.sums })
        return
      }
      case 'stuck':
        if (letter.game === game?.number) game.stuck(member, letter.frame)
        return
      case 'took':
        if (letter.game !== member.game?.number || this.handover?.took(member, letter, now)) break
        // It was taken back while it was on its way, and he may be at a place of the stream that nobody here knows: he says anew what he has.
        if (member.connection) closeWith(member.connection, 'anew')
        return this.disconnect(member, now)
      case 'loaded':
        if (phase === 'room' || letter.game !== game!.number || letter.percent <= seat.loaded) return
        seat.loaded = letter.percent
        break
      case 'leave':
        if (letter.game !== member.game?.number) return
        if (isPlaying) game.leave(member)
        if (seat.place < SLOTS) member.hasLeft = true
        else member.watch(member.game === game ? null : this.running)
        break
      case 'pause':
        if (isPlaying) game.askPause(member, letter.is, now)
        break
      case 'without':
        if (phase !== 'room' && isPlaying) seat.without = [...seat.without.filter(slot => slot !== letter.slot), ...(letter.is ? [letter.slot] : [])]
        break
      case 'chat': {
        // Who watches a running game may know what the players do not.
        const to = seat.place >= SLOTS && phase !== 'room' ? [WATCHERS] : letter.to
        for (const other of this.members) {
          const isMeant = other === member || to === null || to.includes(Math.min(other.seat.place, WATCHERS))
          if (isMeant && !other.isFull) other.tell({ kind: 'chat', place: seat.place, name: seat.name, text: letter.text })
        }
        return
      }
      case 'rename':
        // In a game nobody becomes somebody else.
        if (phase === 'room') seat.name = this.nameFor(letter.name, member) || seat.name
        break
      case 'ready':
        if (phase === 'room' && letter.changes === this.changes) seat.isReady = letter.is
        break
      case 'set': return this.set(member, letter)
      case 'watch':
        if (!isHost || phase !== 'room') return
        this.watch = letter.seconds
        if (this.watch === null) for (const other of this.members) if (other !== member && other.seat.place >= SLOTS) this.sendAway(other)
        return this.changeSetup()
      case 'wait':
        if (!isHost || phase !== 'room') return
        this.wait = letter.wait
        return this.changeSetup()
      case 'move': return this.move(member, letter.from, letter.to)
      case 'slots': {
        const count = Math.max(letter.count, this.slots.findLastIndex(({ kind }) => kind === 'player' || kind === 'computer') + 1, 1)
        if (!isHost || phase !== 'room' || count === this.slots.length) return
        this.slots = Array.from({ length: count }, (_, place) => this.slots[place] ?? emptySeat(place))
        return this.changeSetup()
      }
      case 'slot':
        if (!isHost || phase !== 'room' || (this.slots[letter.slot]?.kind ?? 'player') === 'player') return
        this.slots[letter.slot] = { ...emptySeat(letter.slot), kind: letter.becomes }
        return this.changeSetup()
      case 'remove': {
        const other = this.members.find(({ seat }) => seat.place === letter.place)
        if (!isHost || phase !== 'room' || !other || other === member) return
        this.sentAway.push({ token: other.token, address: other.address })
        return this.sendAway(other)
      }
      case 'start':
        if (isHost && phase === 'room') this.start(member)
        return
      case 'want':
        member.wants = { name: letter.name, next: -1 }
        if (this.file?.name !== letter.name) this.askFor(letter.name)
        return
      case 'file':
        if (!isHost) return
        this.file = { name: letter.name, size: letter.size, have: 0, pieces: [], usedAt: now }
        for (const { wants } of this.members) if (wants?.name === letter.name) wants.next = -1
        return
      case 'piece':
        if (!isHost || !this.file) return
        // Small ones would need more memory than what is in them.
        if (letter.bytes.length === 0 || letter.bytes.length !== Math.min(MOST.piece, this.file.size - this.file.have)) throw new Malformed('file')
        this.file.have += letter.bytes.length
        this.file.pieces.push(letter.bytes)
        this.file.usedAt = now
        return
      case 'rest':
        if (letter.game === member.game?.number) this.takeRest(member, letter.at, letter.bytes)
        break
      case 'bye': {
        const { connection } = member
        this.remove(member)
        member.connection = null
        return connection?.close()
      }
    }
    this.isChanged = true
  }
  private set(member: Member, { place, name, value }: Extract<UpLetter, { kind: 'set' }>): void {
    if (this.phase !== 'room') return
    const isHost = member.seat.place === this.host
    const seat = place === member.seat.place ? member.seat : this.slots[place]
    if (place === GAME ? !isHost : seat !== member.seat && !(isHost && seat?.kind === 'computer')) return
    if (SOLE.has(name) && value !== '' && this.slots.some(other => other !== seat && other.values.get(name) === value)) return
    const values = place === GAME ? this.values : seat!.values
    if (values.get(name) === value) return
    if (place === GAME && values.has(FIXED) && (name === FIXED || values.get(FIXED)!.split(',').includes(name))) return
    const size = [...values].reduce((sum, [other, value]) => other === name ? sum : sum + (other.length + value.length) * 3, (name.length + value.length) * 3)
    if (size > (place === GAME ? GAME_VALUES : SEAT_VALUES) || (!values.has(name) && values.size === MOST.values)) return
    values.set(name, value)
    if (FACTS.has(name)) this.isChanged = true
    else this.changeSetup()
  }
  private move(member: Member, from: number, to: number): void {
    const isHost = member.seat.place === this.host
    if (this.phase !== 'room' || !this.isFree(to) || (to >= SLOTS && this.watch === null && !isHost)) return
    if (from === member.seat.place) {
      this.sit(member, to)
      if (isHost) this.host = to
    } else {
      const seat = this.slots[from]
      if (!isHost || seat?.kind !== 'computer' || to >= SLOTS) return
      this.slots[from] = emptySeat(from)
      this.slots[to] = Object.assign(seat, { place: to })
    }
    this.changeSetup()
  }
  /** The players have to look again whether they are ready. */
  private changeSetup(): void {
    ++this.changes
    if (this.phase === 'room') for (const { seat } of this.members) seat.isReady = false
    this.isChanged = true
  }
  private start(host: Member): void {
    const players = this.members.filter(({ seat }) => seat.place < SLOTS)
    if (players.length === 0 || players.some(player => player !== host && !(player.seat.isReady && player.connection))) return
    const [a, b, c, d] = this.random(4) as Uint8Array & [number, number, number, number]
    this.seed = (a | b << 8 | c << 16 | d << 24) >>> 0
    this.file = null
    for (const { seat } of this.members) Object.assign(seat, { isReady: false, loaded: 0, isOut: false, isLetGo: false, left: 0, asksPause: false, without: [] })
    for (const member of this.members) member.hasLeft = false
    this.handover = null
    this.game = new Game({ ...this.view(0), phase: 'loading', game: ++this.games }, players)
    // Who still watches the end of the game before comes to this one when he has seen it.
    for (const member of this.members) if (member.seat.place < SLOTS || !member.game || !member.connection || member.ran === 0) member.watch(this.game)
    this.isChanged = true
  }

  // What goes to the players

  private view(me: number): Room {
    const watchers = this.members.map(({ seat }) => seat).filter(({ place }) => place >= SLOTS)
    const { code, host, phase, seed, watch, changes, values, game } = this
    const wait = this.wait ?? usualWaiting(this.slots.filter(({ kind }) => kind === 'player').length)
    return { code, me, host, phase, game: game?.number ?? 0, seed, held: game?.held ?? null, slow: game?.slow ?? [], wait, watch, changes, values, seats: [...this.slots, ...watchers] }
  }
  private askFor(name: string): void {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    if (host && !host.isFull) host.tell({ kind: 'wanted', name })
  }
  /** He does not know what is missing, and of what he has not begun he cannot send the rest. */
  private askNewHost(): void {
    if (this.file && this.file.have < this.file.size) this.file = null
    for (const name of new Set(this.members.flatMap(({ wants }) => wants ? [wants.name] : []))) if (name !== this.file?.name) this.askFor(name)
  }
  private feed(member: Member, now: number): void {
    const { wants } = member
    const { file } = this
    if (!wants || !file || file.name !== wants.name || member.isFull) return
    if (wants.next < 0) {
      member.tell({ kind: 'file', name: file.name, size: file.size })
      wants.next = 0
    }
    while (wants.next < file.pieces.length && !member.isFull) member.tell({ kind: 'piece', bytes: file.pieces[wants.next++]! })
    file.usedAt = now
    if (wants.next === file.pieces.length && file.have === file.size) member.wants = null
  }

  step(now: number): void {
    if (now < this.wakes) return
    // A relay that has been busy for longer does not hurry: nobody could have given orders meanwhile.
    this.next = Math.max(this.next, now - 250)
    for (; this.wakes <= now; this.next += this.period) this.tick(now)
    this.keep(now)
    for (const member of this.members) {
      this.read(member, now)
      this.feed(member, now)
    }
    if (this.game?.phase === 'playing') (this.handover ??= new Handover(this.game)).step(this.members, now)
    else this.handover = null
    this.tellNews(now)
    for (const member of this.members) {
      if (!member.connection) continue
      this.send(member, member.connection, now)
      this.handover?.send(member, now)
    }
    if (this.file && now - this.file.usedAt > FORGOTTEN) this.file = null
  }
  /** Before anybody gets what has come to the game since the last time. */
  private keep(now: number): void {
    const { shelf, running: game } = this
    if (!shelf) return
    if (!game) {
      if (this.kept) shelf.remove(this.code)
      this.kept = null
      return
    }
    const { kept } = this, { length } = game.stream
    if (!kept && now < this.keepsAt) return
    const room = !kept || this.isChanged || (game.held && now - kept.at > KEEPS) ? this.asKept(game) : null
    const bytes = room && toBytes(keptRoom, room)
    const isNew = bytes !== null && !isSame(kept?.room, bytes)
    if (kept?.size === length && !isNew) return
    const entry = toEntry(isNew ? room : null, game.stream.read(kept?.size ?? 0, length))
    if (kept ? shelf.add(this.code, entry) : shelf.begin(this.code, entry)) this.kept = { size: length, room: isNew ? bytes : kept!.room, at: isNew ? now : kept!.at }
    else {
      this.kept = null
      this.keepsAt = now + KEEPS_AGAIN
    }
  }
  private asKept(game: Game): KeptRoom {
    const room = this.view(0)
    return {
      room: { ...room, held: null, slow: [], seats: room.seats.map(seat => ({ ...seat, isHere: false, isReady: false, loaded: seat.loaded === 100 ? 100 : 0, left: 0, without: [], delay: 0 })) },
      isUsualWait: this.wait === null, isStanding: this.isStanding, isPaused: game.isPausedNow,
      members: this.members.map(member => {
        const { seat, token, isOwner, hasLeft, lost, waited } = member
        return { place: seat.place, token, isOwner, hasLeft, isPlaying: game.players.includes(member), lost: Math.floor(lost.inAll), waited: Math.floor(waited.inAll) }
      }),
      sentAway: this.sentAway.map(({ token }) => token), pending: game.pending,
    }
  }
  /** The room is no more. */
  forget(): void {
    if (this.kept) this.shelf!.remove(this.code)
  }
  private tellNews(now: number): void {
    const { members, news } = this
    const hears = members.filter(({ connection, isFull }) => connection && !isFull)
    const isTime = (this.isChanged || (this.isLineChanged && now - this.toldAt > NEWS_OF_LINES)) && now - this.toldAt >= NEWS + members.length * NEWS_OF_EACH
    if (!isTime && hears.every(({ knows }) => knows === news.version)) return
    const room = this.view(0)
    const changed = news.next(room)
    let whole: Uint8Array | null = null
    for (const member of hears) {
      const letter = member.knows === news.version - 1 ? changed : (whole ??= toBytes(downLetter, { kind: 'room', room }))
      member.tellBytes(roomFor(letter, member.seat.place))
      member.knows = news.version
    }
    this.isChanged = this.isLineChanged = false
    this.toldAt = now
  }
  private tick(now: number): void {
    const { game } = this
    if (game && game.phase !== 'over') {
      game.tick(now, this.next, this.members.some(member => member.connection))
      if (game.isChanged) this.isChanged = true
      game.isChanged = false
      if (this.phase === 'room') this.changeSetup()
    }
    if (this.phase === 'room') this.lookForHost(now)
    for (const member of this.members) {
      const { game } = member
      if (game?.phase !== 'over' || member.isToldOver || member.hasLeft) continue
      if (game.shown.at !== now) game.showRest(now)
      if (game.shown.frames < game.closed) continue
      member.isToldOver = true
      member.tell({ kind: 'over', game: game.number, frames: game.closed })
    }
    for (const member of this.members) {
      if (!member.connection && now - member.goneAt > FORGOTTEN && !(this.phase !== 'room' && member.seat.place < SLOTS && !member.hasLeft)) {
        this.remove(member)
        this.absent = [member, ...this.absent].slice(0, ABSENT)
      }
    }
  }
  private send(member: Member, connection: Connection, now: number): void {
    if (!this.isTime(member, connection, now)) return
    const isAnswer = this.hasAnswer(member)
    member.sentAt = now
    member.sentFrames = this.shownTo(member, now)?.frames ?? 0
    this.sendRound(member, connection, now)
    // His own order comes back over another line too: the packet may be lost, or the line held up by one that was.
    if (isAnswer && connection.repeats === 2 && member.frames!.more > 0) this.sendRound(member, connection, now)
  }
  private sendRound(member: Member, connection: Connection, now: number): void {
    const room = connection.most - HEAD
    for (let isFirst = true, count = 0; count < PACKETS_AT_ONCE; isFirst = false, ++count) {
      const letters = member.letters.next(now, room, connection.repeats, isFirst)
      const frames = this.framesFor(member, connection, now, room, isFirst)
      const { ping, owesConfirm } = member
      if (!letters && !frames && !ping && !owesConfirm) return
      const isTogether = !letters || !frames || letters.bytes.length + frames.piece.bytes.length <= room
      if (!isTogether) connection.send(toBytes(downPacket, { letters }))
      connection.send(toBytes(downPacket, {
        ...(ping && { pong: { id: ping.id, held: Math.round(now - ping.at) } }), ...(owesConfirm && { confirmed: member.inflow.confirmed }), ...(letters && isTogether && { letters }), ...(frames && { frames }),
      }))
      member.owesConfirm = false
      member.ping = null
    }
  }
  /** Each packet costs him and the relay more than what is in it. So frames wait for the next ones, but for those with an order of his own: he feels only how soon these come. */
  private isTime(member: Member, { repeats }: Connection, now: number): boolean {
    const { letters, frames, seat, sentFrames } = member
    if (letters.isNew()) return true
    const waited = now - member.sentAt + EARLY
    // What was lost comes with the next packet, so over a line that loses them that one has to be soon.
    const isLosing = this.isSmall ? letters.more > 1 : letters.more > 0
    const together = seat.place >= SLOTS ? (isLosing ? WATCHES_BADLY : WATCHES) : isLosing ? 1 : this.together
    const shown = this.shownTo(member, now)
    if (shown && frames?.isNew(shown.end)) {
      if (shown.frames - sentFrames >= together || waited >= (together + 1) * PERIOD || this.hasAnswer(member)) return true
    }
    if (letters.isUnsure(repeats) || frames?.isUnsure(repeats)) return waited >= (together + 1) * PERIOD
    return (member.ping !== null || member.owesConfirm) && waited >= ANSWERS
  }
  /** An order of his is in a frame that he has not been sent. */
  private hasAnswer({ game, frames, seat, sentFrames }: Member): boolean {
    return frames !== null && seat.place < SLOTS && (game!.given[seat.place] ?? 0) > sentFrames
  }
  /** Where few play all that they do has few bytes beside the heads of the packets. So it goes twice over each line, and thrice over one that has lost packets. */
  private get isSmall(): boolean {
    return this.slots.length <= USUAL_SLOTS
  }
  private get together(): number {
    return this.isSmall ? 1 : 2
  }
  private shownTo(member: Member, now: number): { frames: number; end: number; at: number; early: number } | null {
    const { game, seat, hasLeft } = member
    if (!game || hasLeft) return null
    if (game === this.game && this.handover?.holds(member, now)) return { frames: 0, end: game.stream.after(0), at: game.closedAt, early: 0 }
    return seat.place < SLOTS ? { frames: game.closed, end: game.stream.length, at: game.closedAt, early: game.early } : game.shown
  }
  private framesFor(member: Member, { repeats }: Connection, now: number, room: number, isFirst: boolean): Frames | null {
    const { game } = member
    const shown = this.shownTo(member, now)
    if (!shown) return null
    const { frames, end, at, early } = shown
    const piece = member.frames!.next(now, room, repeats, isFirst, end)
    return piece && { game: game!.number, closed: frames, stamp: Math.floor(at) % 0x100000000, early: Math.round(early), speed: Math.round(game!.speed), piece }
  }
}
