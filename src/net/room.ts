// A room of the relay: who is in it, what they have chosen, and what goes to each of them. It knows no sockets, no time of its own and nothing of what is played.

import { fromBytes, Malformed, toBytes } from './bytes.ts'
import { Game } from './game.ts'
import { closeWith, type Connection, emptySeat, Member } from './member.ts'
import { downLetter, downPacket, FRAMES_PER_SECOND, GAME, MOST, PLACES, type Room, roomFor, RULES, type Seat, SLOTS, TO_ALL, TO_WATCHERS, type UpLetter, upLetter, type UpPacket, type Values } from './protocol.ts'
import { HEAD, type Piece } from './streams.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
const PACKETS_AT_ONCE = 32
/** Milliseconds between two pictures of the room. */
const NEWS = 100
/** After so many milliseconds without a connection a place in the room is free again, but not in a running game. */
const FORGOTTEN = 60_000
/** All names and values of a seat and of the game, in bytes. */
const SEAT_VALUES = 3000
const GAME_VALUES = 16000
/** What a letter costs beside its bytes: more, when all others get something for it. */
const COSTLY = 4000
const CHEAP = 100
const COSTLY_KINDS: ReadonlySet<UpLetter['kind']> = new Set(['chat', 'rename', 'move', 'slot', 'rules', 'want'])

/** The player's own map, on its way to those who lack it. */
interface File {
  name: string
  size: number
  have: number
  pieces: Uint8Array[]
  usedAt: number
}

export class RelayRoom {
  readonly code: string
  members: Member[] = []
  /** When it wants to be called again. */
  next: number
  private readonly random: (size: number) => Uint8Array
  /** Those of the members, and the empty ones. */
  private readonly slots: Seat[] = Array.from({ length: SLOTS }, (_, place) => emptySeat(place))
  private host: number = 0
  private rules = RULES
  private readonly values: Values = new Map()
  private seed: number = 0
  private game: Game | null = null
  private isChanged = false
  private toldAt: number = 0
  private file: File | null = null

  constructor(code: string, random: (size: number) => Uint8Array, now: number) {
    this.code = code
    this.random = random
    this.next = now
  }

  get phase(): Room['phase'] {
    return this.game && this.game.phase !== 'over' ? this.game.phase : 'room'
  }
  /** Bytes that it keeps. */
  get size(): number {
    return (this.game?.stream.length ?? 0) + (this.file?.have ?? 0)
  }

  // Coming and going

  /** Whoever has this token, or somebody new. Null when there is no place. */
  join(connection: Connection, token: string, life: number, name: string, now: number): Member | null {
    let member = this.members.find(member => member.token === token)
    if (!member) {
      const place = (this.phase === 'room' ? this.slots.find(seat => seat.kind === 'open')?.place : undefined) ?? this.watchersPlace()
      if (place === null) return null
      member = new Member(token, life, { ...emptySeat(place), kind: 'player', name }, now)
      member.watch(this.stream)
      this.members.push(member)
      this.sit(member, place)
      if (this.members.length === 1) this.host = place
      this.changeSetup()
    }
    // Of the same page an older connection may come through last. Then the page has to come once more, but it is not told to stay away.
    if (member.connection && member.life === life) member.connection.close()
    else if (member.connection) closeWith(member.connection, 'elsewhere')
    if (member.connect(connection, life)) {
      member.watch(member.seat.isOut ? null : this.stream)
      if (this.phase !== 'room') member.seat.loaded = 0
      if (member.seat.place === this.host) this.askNewHost()
    }
    this.isChanged = true
    return member
  }
  disconnect(member: Member, now: number): void {
    member.connection = null
    member.goneAt = now
    member.seat.isHere = false
    this.isChanged = true
  }
  /** What a page that knows nothing needs of a running game. */
  private get stream(): Game['stream'] | null {
    return this.phase === 'room' ? null : this.game!.stream
  }
  private watchersPlace(): number | null {
    for (let place = SLOTS; place < PLACES; ++place) if (this.isFree(place)) return place
    return null
  }
  private isFree(place: number): boolean {
    return place < SLOTS ? this.slots[place]!.kind === 'open' : !this.members.some(({ seat }) => seat.place === place)
  }
  private sit(member: Member, place: number): void {
    const from = member.seat.place
    if (from < SLOTS && this.slots[from] === member.seat) this.slots[from] = emptySeat(from)
    member.seat.place = place
    if (place < SLOTS) this.slots[place] = member.seat
  }
  private remove(member: Member): void {
    this.game?.leave(member)
    this.members = this.members.filter(other => other !== member)
    const { place } = member.seat
    if (place < SLOTS) this.slots[place] = emptySeat(place)
    if (this.host === place) {
      const next = this.members.toSorted((a, b) => Number(b.seat.isHere) - Number(a.seat.isHere) || a.seat.place - b.seat.place)[0]
      this.host = next?.seat.place ?? 0
      this.askNewHost()
    }
    this.changeSetup()
  }

  // What a player says

  receive(member: Member, packet: UpPacket, now: number): void {
    const { confirmed, ping, frames, letters } = packet
    if (confirmed !== undefined) {
      member.letters.confirm(confirmed, now)
      member.letters.store.forget(member.letters.confirmed)
    }
    if (ping) {
      if (Math.abs(ping.delay - member.seat.delay) > 10 && now - this.toldAt > 3000) this.isChanged = true
      member.seat.delay = ping.delay
    }
    if (frames && member.frames && frames.game === this.game?.number) {
      member.frames.confirm(frames.confirmed, now)
      member.ran = Math.max(member.ran, Math.min(frames.ran, this.game.closed))
      member.isBehind(frames.behind, now)
    }
    if (letters) {
      member.inflow.add(letters)
      member.owesConfirm = true
      this.read(member, now)
    }
  }
  /** As many letters as he may send now. The others wait, and he sends no more as long as these are not confirmed. */
  private read(member: Member, now: number): void {
    while (member.connection && member.maySend(now) && !this.game?.isFull) {
      const block = member.inflow.block()
      if (!block) return
      const letter = fromBytes(upLetter, block)
      member.owesConfirm = true
      member.pay(COSTLY_KINDS.has(letter.kind) ? block.length + COSTLY : letter.kind === 'piece' ? block.length / 16 + CHEAP : block.length + CHEAP)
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
        const sums = letter.game === game?.number ? game.compare(member, letter.frame, letter.sum) : null
        if (sums) for (const other of isPlaying ? this.members : [member]) if (!other.isFull) other.tell({ kind: 'differs', game: letter.game, frame: letter.frame, sums })
        return
      }
      case 'loaded':
        if (phase === 'room' || letter.game !== game!.number || letter.percent <= seat.loaded) return
        seat.loaded = letter.percent
        break
      case 'leave':
        if (letter.game !== game?.number) return
        if (isPlaying) game.leave(member)
        else member.watch(null)
        break
      case 'pause':
        if (phase === 'playing' && isPlaying) seat.asksPause = letter.is
        break
      case 'without':
        if (phase !== 'room' && isPlaying) seat.without = letter.is ? seat.without | 1 << letter.slot : seat.without & ~(1 << letter.slot)
        break
      case 'chat': {
        // Who watches a running game may know what the players do not.
        const to = seat.place >= SLOTS && phase !== 'room' ? TO_WATCHERS : letter.to
        for (const other of this.members) {
          const isMeant = other === member || to === TO_ALL || to >> Math.min(other.seat.place, SLOTS) & 1
          if (isMeant && !other.isFull) other.tell({ kind: 'chat', place: seat.place, name: seat.name, text: letter.text })
        }
        return
      }
      case 'rename':
        seat.name = letter.name
        break
      case 'ready':
        if (phase === 'room') seat.isReady = letter.is
        break
      case 'set': return this.set(member, letter)
      case 'rules':
        if (!isHost || phase !== 'room') return
        this.rules = { ...letter.rules, wait: Math.max(2, letter.rules.wait) }
        return this.changeSetup()
      case 'move': return this.move(member, letter.from, letter.to)
      case 'slot':
        if (!isHost || phase !== 'room' || this.slots[letter.slot]!.kind === 'player') return
        this.slots[letter.slot] = { ...emptySeat(letter.slot), kind: letter.becomes }
        return this.changeSetup()
      case 'remove': {
        const other = this.members.find(({ seat }) => seat.place === letter.place)
        if (!isHost || phase !== 'room' || !other || other === member) return
        if (other.connection) closeWith(other.connection, 'removed')
        return this.remove(other)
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
      case 'bye': {
        const { connection } = member
        this.remove(member)
        member.connection = null
        return connection?.close()
      }
    }
    this.isChanged = true
  }
  private set(member: Member, { place, name, value, as }: Extract<UpLetter, { kind: 'set' }>): void {
    if (this.phase !== 'room') return
    const isHost = member.seat.place === this.host
    const seat = place === member.seat.place ? member.seat : this.slots[place]
    if (place === GAME ? !isHost : seat !== member.seat && !(isHost && seat?.kind === 'computer')) return
    if (as === 'sole' && this.slots.some(other => other !== seat && other.values.get(name) === value)) return
    const values = place === GAME ? this.values : seat!.values
    if (values.get(name) === value) return
    const size = [...values].reduce((sum, [other, value]) => other === name ? sum : sum + (other.length + value.length) * 3, (name.length + value.length) * 3)
    if (size > (place === GAME ? GAME_VALUES : SEAT_VALUES) || (!values.has(name) && values.size === MOST.values)) return
    values.set(name, value)
    if (as === 'fact') this.isChanged = true
    else this.changeSetup()
  }
  private move(member: Member, from: number, to: number): void {
    if (this.phase !== 'room' || !this.isFree(to)) return
    const isHost = member.seat.place === this.host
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
    if (this.phase === 'room') for (const { seat } of this.members) seat.isReady = false
    this.isChanged = true
  }
  private start(host: Member): void {
    const players = this.members.filter(({ seat }) => seat.place < SLOTS)
    if (players.length === 0 || players.some(player => player !== host && !(player.seat.isReady && player.connection))) return
    const [a, b, c, d] = this.random(4) as Uint8Array & [number, number, number, number]
    this.seed = (a | b << 8 | c << 16 | d << 24) >>> 0
    this.file = null
    for (const { seat } of this.members) Object.assign(seat, { isReady: false, loaded: 0, isOut: false, isLetGo: false, asksPause: false, without: 0 })
    this.game = new Game({ ...this.view(0), phase: 'loading', game: (this.game?.number ?? 0) + 1 }, players)
    for (const member of this.members) member.watch(this.game.stream)
    this.isChanged = true
  }

  // What goes to the players

  private view(me: number): Room {
    const watchers = this.members.map(({ seat }) => seat).filter(({ place }) => place >= SLOTS)
    const { code, host, phase, seed, rules, values, game } = this
    return { code, me, host, phase, game: game?.number ?? 0, seed, held: game?.held ?? null, slow: game?.slow ?? 0, rules, values, seats: [...this.slots, ...watchers] }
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
    if (now < this.next) return
    // A relay that has been busy for longer does not hurry: nobody could have given orders meanwhile.
    this.next = Math.max(this.next, now - 250)
    for (; this.next <= now; this.next += PERIOD * 100 / (this.game?.speed ?? 100)) this.tick(now)
    if (this.isChanged && now - this.toldAt >= NEWS) {
      for (const member of this.members) member.isStale = true
      this.isChanged = false
      this.toldAt = now
    }
    for (const member of this.members) {
      this.read(member, now)
      this.feed(member, now)
    }
    // The same for all but for one byte, and long when many are here.
    const news = this.members.some(member => member.isStale && member.connection) ? toBytes(downLetter, { kind: 'room', room: this.view(0) }) : null
    for (const member of this.members) if (member.connection) this.send(member, member.connection, news, now)
    if (this.file && now - this.file.usedAt > FORGOTTEN) this.file = null
  }
  private tick(now: number): void {
    const { game } = this
    if (game && game.phase !== 'over') {
      game.tick(now, this.members.some(member => member.connection))
      if (game.isChanged) this.isChanged = true
      game.isChanged = false
      if (this.phase === 'room') this.changeSetup()
    }
    for (const member of this.members) {
      if (!member.connection && now - member.goneAt > FORGOTTEN && !(this.phase !== 'room' && game!.players.includes(member))) this.remove(member)
    }
  }
  private send(member: Member, connection: Connection, news: Uint8Array | null, now: number): void {
    if (news && member.isStale && !member.isFull) {
      member.tellBytes(roomFor(news, member.seat.place))
      member.isStale = false
    }
    const room = connection.most - HEAD
    for (let isFirst = true, count = 0; count < PACKETS_AT_ONCE; isFirst = false, ++count) {
      const letters = member.letters.next(now, room, connection.repeats, isFirst)
      const frames = this.framesFor(member, connection, now, room, isFirst)
      if (!letters && !frames && !member.owesConfirm) return
      const isTogether = !letters || !frames || letters.bytes.length + frames.piece.bytes.length <= room
      if (!isTogether) connection.send(toBytes(downPacket, { letters }))
      connection.send(toBytes(downPacket, { confirmed: member.inflow.confirmed, ...(letters && isTogether && { letters }), ...(frames && { frames }) }))
      member.owesConfirm = false
    }
  }
  private framesFor(member: Member, { repeats }: Connection, now: number, room: number, isFirst: boolean): { game: number; closed: number; stamp: number; speed: number; piece: Piece } | null {
    const { game } = this
    if (!game || !member.frames || member.seat.isOut) return null
    const { frames, end } = member.seat.place < SLOTS ? { frames: game.closed, end: game.stream.length } : game.shown
    const piece = member.frames.next(now, room, repeats, isFirst, end)
    return piece && { game: game.number, closed: frames, stamp: Math.floor(game.closedAt) % 0x100000000, speed: Math.round(game.speed), piece }
  }
}
