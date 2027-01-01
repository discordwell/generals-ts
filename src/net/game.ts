// One game of a room: the relay's clock, the frames that it closes, and for whom it stands still.

import { joined, Malformed, toBytes } from './bytes.ts'
import { type FrameChange, type FrameEntry, isOfPlayer } from './line.ts'
import { usual } from './handover.ts'
import { type Member, Toll } from './member.ts'
import { anew, isAnew, Pack } from './pack.ts'
import { FRAMES_PER_SECOND, type Held, MOST, NEAR, type Room, room, SLOTS, slotsIn, STATES, type Waiting, USUAL_SLOTS } from './protocol.ts'
import type { Referee } from './referee.ts'
import { beginning, EACH, Memory, Saves } from './saves.ts'
import type { Shelf } from './shelf.ts'
import { lengthIn, LARGEST_BLOCK, Store, sumOn } from './streams.ts'

/** After so many milliseconds without a connection a player is gone. */
const GONE = 1000
/** After so many milliseconds without any player a game is over, if somebody is in the room who may want another one. */
const ABANDONED = 30_000
/** From so many players on the others have a time for each standstill, and not for each person: whatever comes straight behind it has only what is left. Among fewer a longer wait for each of them is fairer than a computer. */
const CROWD = 5
/** The others can go on without somebody before his time is up: after this part of it. A line that stumbles is no reason. */
const SOONER = { each: 1 / 2, inAll: 1 / 3 }
/** While the map loads other times hold, in milliseconds: the least for somebody without a connection, whose page may be on its way, and for one who is there, and when the others can go on without him. */
const LOADING = { gone: 20_000, here: 120_000, sooner: 60_000 }
/** The same when a game goes on from an earlier moment, since something has gone wrong: many have to open their browsers again. */
const GONE_TOO = 60_000
/** When the relay has started again all are gone at once, and it is nobody's fault: they have so many milliseconds at least to come back, which cost them nothing. Whoever has to open his page again, too, needs some forty seconds for that and the map. */
const RETURNS = 60_000
/** When all has been well for so many milliseconds the votes against somebody are forgotten. */
const FORGIVEN = 10_000
/** Milliseconds from the moment in which his time is up to the one in which everybody sees that the clock goes on. Nobody shall stand for longer than the room says. */
const PROMPT = 300
/**
 * At the start all machines have much to do at once. Whoever is here keeps his army until he has played so many frames himself, or is so many behind, and then until he was once with the others, or is so many behind. Where he would lose for good his
 * time does not run for so many milliseconds.
 */
const FIRST = { frames: 10 * FRAMES_PER_SECOND, behind: 60 * FRAMES_PER_SECOND, comes: 30 * FRAMES_PER_SECOND, spared: 30_000 }
/** Whoever stays no more than so many frames behind for so many milliseconds plays as well as his machine can, and has his army back. */
const STEADY = { frames: 5 * FRAMES_PER_SECOND, long: 10_000 }
/** Nobody waits for a slow machine. Its player has his army until he is so many frames behind. And whoever is gone, when he is not waited for any more, until he has been gone for so many milliseconds: mostly he is back before, and a computer that leads an army for two seconds only gets in its way. */
const FAR = 15 * FRAMES_PER_SECOND
const FAR_GONE = 5000
/** Whoever has used up all of his time is not waited for again before so many milliseconds have passed. */
const LET_GO = 10_000
/** When a machine has said that 60 steps a second are too many, all have 30 for so long at least: each change costs every machine something. A page that means it asks later (src/rust/steps.ts). */
const HALVED = 20_000
/** So long a wish for a pause holds, and so long the others have when the first one wants to go on. */
const PAUSE = 30_000
/** Where more than eight play nobody gets all of them to agree, so the host alone can have a pause: so often in a game, and so long. */
const OF_HOST = { times: 2, longest: 180_000 }
/** So many frames behind a player has caught up while the clock stands still. While it runs it is NEAR. */
const CLOSE = 15
/**
 * The clock goes at full speed for everybody, however slow the machine of one is. Only when more than half of those who play cannot keep up it is the game that is too much: computers would play it among
 * themselves. Then the clock goes as the machine in the middle can. One does not keep up that stays so many frames behind. At least so many percent, and so many in a second it gets quicker again, more when nobody is behind at all.
 */
const SLOW = 5
const SLOWEST = 20
const RECOVERS = 4
const RECOVERS_FREELY = 10
/** So many frames behind his player is told that his computer is too slow. */
const FELT = 2 * FRAMES_PER_SECOND
/** While it catches up it is slower still, by so many percent at most. */
const CATCHES_UP = 10
/** A machine that is behind for fewer milliseconds has only stumbled. */
const STUMBLES = 3000
/** No more orders into a frame that has so many bytes. */
const FULL = LARGEST_BLOCK - MOST.order - 0x1000
/** So many bytes of orders are kept while the clock stands still. They fill the frames behind it. */
const KEPT = 1 << 20
/** The game sends a checksum each 100 frames. No more than one for so many are kept that one player has begun. */
const SUMS = 20
/** So many sums of the referee wait for those of the players. */
const JUDGED = 200
/** When he is so many frames behind, the others do not wait for his word. */
const LATE = 10 * FRAMES_PER_SECOND
/** When all were told that they differ, and have not come together again in so many frames, they are told once more: what one of them had to say of it may have been lost, or another one has parted meanwhile. */
const TOLD_AGAIN = 60 * FRAMES_PER_SECOND
/** Whoever has not said any for so many frames says none, and the others are compared without him. */
const UNSAID = 20 * FRAMES_PER_SECOND

/** What a game knows beside its stream. */
export interface Past {
  stream: Uint8Array
  isPaused: boolean
  isHalved: boolean
  /** What happens to players in the next frame. */
  pending: FrameChange[]
  /** No frame that anybody got can be missing. Whoever says that he has more has made it up. */
  isWhole: boolean
  saves: Saves
  /** It goes on from an earlier moment: the clock begins when everybody has come as far as that. Else 0. */
  from: number
}

/** How far somebody may see the game: so many frames, which end there in the stream. The last of them was closed at this time, so much before its own. */
export interface View {
  frames: number
  end: number
  at: number
  early: number
}

/** What the players, or the referee, have come to, and those who shall come to the same again */
export interface Differing {
  sums: { slot: number; sum: number }[]
  parted: Member[]
}
const allOf = (sums: ReadonlyMap<number, number>): Differing['sums'] => [...sums].map(([slot, sum]) => ({ slot, sum }))

const sizeOf = (entry: FrameEntry): number => 'bytes' in entry ? entry.bytes.length + 4 : 1

export class Game {
  readonly number: number
  /** The room as it was at the start, and behind it a block for each frame. */
  readonly stream = new Store(0x10000)
  /** Whether its state may go from one machine to another. */
  readonly hasStates: boolean
  private readonly slots: number
  /** Null when this is the game of a relay that has ended, as long as no frame has come to it here. */
  private pack: Pack | null
  private readonly isWhole: boolean
  /** Where the stream is packed anew. */
  private readonly anew = new Set<number>()
  /** At this place sits somebody who shall give the state, in the next frame. */
  private asked: number | null = null
  /** Where that stands in the stream, and the frame behind which it is. */
  marked: { frame: number; at: number; place: number } | null = null
  /** For each slot the last frame with something of his. */
  readonly given: number[] = []
  /** The moments from which it can go on. */
  readonly saves: Saves
  /** It has gone on from this frame of the one before it, or 0. */
  readonly from: number
  /** Before each of them is asked whether somebody shall give the state of his engine there: his place, or null. */
  giver: (now: number) => number | null = () => null
  /** The slots that began it, and those of whoever has come later. */
  private readonly began: number[]
  /** Frames that those who watch are behind. */
  private readonly late: number
  private readonly wait: Waiting
  /** Those who have not left. */
  players: Member[]
  phase: 'loading' | 'playing' | 'over' = 'loading'
  held: Held | null = null
  /** The clock's speed in percent. */
  speed: number = 100
  /** The slots whose machines are too slow: some seconds behind, or the clock goes slower for them. Each is told it himself. */
  slow: readonly number[] = []
  closed: number = 0
  /** The time of the last frame that is closed, and by how much it was closed before that. */
  closedAt: number = 0
  early: number = 0
  /** What those may see who see it so many frames later. */
  private readonly views = new Map<number, View>()
  isChanged = false
  /** So many milliseconds the clock has stood for somebody, less those for which it has run since. */
  private stood = 0
  private isPaused = false
  /** The game goes on with 30 steps a second and not with 60, as the last word of that in the stream says. */
  isHalved = false
  /** When the pause ends, whoever still wants it. */
  private resumesAt: number = Infinity
  /** So many pauses the host still has. */
  private pauses: number = OF_HOST.times
  private beganAt: number | null = null
  private tickedAt: number = 0
  private open: FrameEntry[] = []
  private openSize: number = 0
  private readonly sums = new Map<number, Map<number, number>>()
  /** Of how many frames each slot was the first to say one. */
  private readonly begun: number[] = []
  private differsAt: number = Infinity
  /** Who was in the game when the relay ended, and has not come back yet. */
  private readonly returning = new Set<Member>()
  /** One more machine that plays along, if there is one, and what it has come to behind the last of its frames */
  private judge: Referee | null = null
  private readonly judged = new Map<number, number>()
  private judgedTo = 0
  /** The states of these frames have brought a machine to something else than the players. */
  readonly spoilt = new Set<number>()
  /** Who has worked that frame out again, and came to the same as before. */
  private readonly stuckAt = new Set<Member>()

  /** `past`: of a game that goes on here. */
  constructor(setup: Room, players: Member[], past: Past | null = null, shelf: Shelf = new Memory()) {
    this.number = setup.game
    this.late = (setup.watch ?? 0) * FRAMES_PER_SECOND
    this.wait = { ...setup.wait, each: Math.max(0, setup.wait.each * 1000 - PROMPT), inAll: setup.wait.inAll * 1000 }
    this.players = players
    this.hasStates = setup.values.get(STATES) === '1'
    this.slots = slotsIn(setup)
    this.isWhole = past?.isWhole ?? true
    this.began = setup.seats.filter(({ place, kind }) => place < SLOTS && kind === 'player').map(({ place }) => place)
    this.isMany = this.began.length > USUAL_SLOTS
    this.from = past?.from ?? 0
    if (past) {
      // Not a single frame is closed before they are back.
      for (const player of players) {
        Object.assign(player, { isWaitedFor: !player.seat.isLetGo, isLeftBehind: false })
        if (player.isWaitedFor) this.returning.add(player)
      }
      this.pack = null
      this.append(past.stream)
      this.closed -= 1 // The first block is the room.
      this.isPaused = past.isPaused
      for (const player of players) player.hasPlayed = player.wasThere = this.closed - this.from >= FIRST.frames
      this.isHalved = past.isHalved
      for (const change of past.pending) this.add(change)
    } else {
      for (const player of players) Object.assign(player, { lost: new Toll(), waited: new Toll(), isLeftBehind: false, hasPlayed: false, wasThere: false, lateSince: Infinity, slowSince: Infinity, bearsFull: true, slowAt: -Infinity })
      this.pack = new Pack(this.slots)
      this.stream.block(toBytes(room, setup))
    }
    this.saves = past?.saves ?? new Saves(shelf, `${setup.code}-${setup.game}`, beginning(this.stream.length))
  }
  private append(blocks: Uint8Array): void {
    for (const { at, block } of blocksOf(blocks)) {
      if (isAnew(block)) this.anew.add(this.stream.length + at)
      else this.closed += 1
    }
    this.stream.append(blocks)
  }
  /** How many of the bytes that a player has of this game are right. What this relay lacks is so until he has given it. */
  agreed({ bytes, sum }: { bytes: number; sum: number }): number {
    if (bytes > this.stream.length) return this.pack || this.isWhole ? 0 : this.stream.length
    return sumOn(0, this.stream.read(0, bytes)) === sum ? bytes : 0
  }
  /**
   * The end of the stream from a player who has got more of it than this relay, by what is in it: how far each block goes, and whether there is nothing but orders of the one in this slot. `sum` is that of all of it. Null: none of it counts. Only whoever
   * reads the stream from its beginning can read its end. It may be no frames at all.
   */
  restOf(bytes: Uint8Array, sum: number, slot: number): { end: number; isOwn: boolean }[] | null {
    if (this.pack || this.isWhole || !this.isNext(bytes, sum)) return null
    const before = this.stream.read(0, this.stream.length), starts = [...blocksOf(bytes)].map(({ at }) => at)
    const strange = new Set([...framesOf(joined([before, bytes]), this.slots)].filter(({ entries }) => entries.some(entry => 'change' in entry || entry.slot !== slot)).map(({ at }) => at - before.length))
    return starts.map((at, i) => ({ end: starts[i + 1] ?? bytes.length, isOwn: !strange.has(at) }))
  }
  /** Whether the stream and these bytes behind it have this sum. */
  isNext(bytes: Uint8Array, sum: number): boolean {
    return sumOn(sumOn(0, this.stream.read(0, this.stream.length)), bytes) === sum
  }
  /** They are right, as far as somebody can know. What has become of players in these frames nobody here knows. */
  goOnWith(bytes: Uint8Array): void {
    const { length } = this.stream, changes: FrameChange[] = []
    for (const { at, entries } of framesOf(joined([this.stream.read(0, length), bytes]), this.slots)) if (at >= length) for (const entry of entries) if ('change' in entry) changes.push(entry)
    this.append(bytes)
    for (const change of changes) this.know(change)
  }
  private know(entry: FrameChange): void {
    const { slot, change } = entry
    // It may have been kept as what was still to come.
    const waits = this.open.findIndex(entry => 'change' in entry && entry.slot === slot && entry.change === change)
    if (waits >= 0) this.openSize -= sizeOf(this.open.splice(waits, 1)[0]!)
    if (!isOfPlayer(entry)) {
      this.isHalved = change === 'steps30'
      return
    }
    const player = this.players.find(({ seat }) => seat.place === slot)
    if (!player) return
    player.seat.isLetGo = change === 'computer' || change === 'stands'
    if (player.seat.isLetGo || change === 'back') return
    player.seat.isOut = true
    this.players = this.players.filter(other => other !== player)
  }
  /** A frame has been closed here, so nobody can give any more that were closed before. */
  get isOn(): boolean {
    return this.pack !== null
  }
  get pending(): FrameChange[] {
    return this.open.filter((entry): entry is FrameChange => 'change' in entry)
  }
  get isPausedNow(): boolean {
    return this.isPaused
  }

  /** The next letters have to wait for the next frame. Not where none comes: while the clock stands still, or not all have loaded, the one that lets it go on may be among them, and behind the end they are about the next game. */
  get isFull(): boolean {
    return this.openSize > FULL && this.phase === 'playing' && !this.held
  }
  /** What becomes of the army of somebody who is sent away. */
  get whenGone(): Waiting['then'] {
    return this.wait.then
  }
  /** Somebody waits for the end of the frame that is open. */
  get isAwaited(): boolean {
    return this.open.length > 0 && this.phase === 'playing' && !this.held
  }
  order(player: Member, bytes: Uint8Array): void {
    // In a game that goes on from an earlier moment whoever has come as far sees it, and may give orders while the others are on their way.
    const mayGive = this.phase === 'playing' || (this.phase === 'loading' && this.from > 0)
    if (this.openSize > KEPT || !mayGive || player.seat.loaded < 100 || !this.players.includes(player)) return
    this.add({ slot: player.seat.place, bytes })
  }
  private add(entry: FrameEntry): void {
    this.open.push(entry)
    this.openSize += sizeOf(entry)
  }
  /** More play than the original knows. */
  private readonly isMany: boolean
  /** `isHost` also when he only watches. Where many play it is he alone who counts. */
  askPause(player: Member, is: boolean, now: number, isHost = false): void {
    if (this.phase !== 'playing') return
    if (this.isMany) {
      if (!isHost || is === this.isPaused || (is && this.pauses === 0)) return
      if (is) this.pauses -= 1
      this.isPaused = this.isChanged = true
      this.resumesAt = is ? now + OF_HOST.longest : now
      return
    }
    if (!this.players.includes(player)) return
    player.seat.asksPause = is
    player.asksPauseAt = now
    if (!this.isPaused) return
    this.resumesAt = !is ? Math.min(this.resumesAt, now + PAUSE) : this.players.every(({ seat }) => seat.asksPause) ? Infinity : this.resumesAt
  }
  /** Whoever comes late takes the army of a computer. It leads it until he has come as far as the others, and then the frames say that he is back, as of anybody. Not where somebody who is gone loses. */
  get letsPlay(): boolean { return this.phase === 'playing' && this.hasStates && !this.isFinal }
  comes(player: Member): void {
    Object.assign(player, { lost: new Toll(), waited: new Toll(), isLeftBehind: false, isWaitedFor: false, hasPlayed: false, wasThere: false, lateSince: Infinity, slowSince: Infinity, bearsFull: true, slowAt: -Infinity, letGoAt: -Infinity })
    Object.assign(player.seat, { isLetGo: true, isOut: false, loaded: 0, left: 0 })
    this.players = [...this.players, player]
    this.sits(player.seat.place)
    this.isChanged = true
  }
  /** Somebody has played in this slot, though a computer began there. */
  sits(slot: number): void { if (!this.began.includes(slot)) this.began.push(slot) }
  leave(player: Member, change: FrameChange['change'] = 'left'): void {
    if (!this.players.includes(player)) return
    this.players = this.players.filter(other => other !== player)
    this.add({ slot: player.seat.place, change })
    player.seat.isOut = this.isChanged = true
    this.forgetVotes(player)
  }

  /** One round of the clock. `time` is that of the frame that ends with it. */
  tick(now: number, time: number, isSomebodyHere: boolean): void {
    const passed = now - (this.beganAt === null ? now : this.tickedAt)
    this.beganAt ??= now
    this.tickedAt = now
    if (this.players.length === 0 || (isSomebodyHere && this.players.every(player => !player.connection && now - player.goneAt > ABANDONED))) return this.end()
    for (const player of this.players) this.look(player, now)
    this.pause(now)
    const isStanding = this.held !== null && !this.isPaused && this.phase === 'playing'
    if (this.returning.size > 0) this.stood = 0 // The relay itself has ended: that is another thing.
    else this.stood = Math.max(0, this.stood + (isStanding ? passed : -passed))
    // One after the other: when the time of several runs out at once, the last of them may be needed.
    for (const player of this.players) {
      this.count(player, passed, now)
      this.vote(player, now)
    }
    if (this.phase === 'loading' && this.players.every(player => this.isLoaded(player) || player.seat.isLetGo)) {
      this.phase = 'playing'
      for (const player of this.players) {
        player.lost.once = player.waited.once = 0
        if (player.connection) player.isWaitedFor = false
      }
      this.isChanged = true
      return
    }
    if (this.phase !== 'playing') return
    this.choose(now)
    this.hold(passed, now)
    // For a state one frame comes also while the clock stands still: mostly somebody is waited for who needs it.
    if (!this.held || this.asked !== null) this.close(now, time)
  }
  ask(place: number): void {
    this.asked = place
  }
  /**
   * With how many steps a second the game goes on. A machine that is too slow for 60 says so before it falls behind (src/rust/steps.ts): then all have 30, which nobody sees but in how finely things move, and nobody waits for it. An
   * engine that has only 30 never says anything.
   */
  private choose(now: number): void {
    const slow = this.players.find(({ bearsFull, slowAt, seat, connection }) => (!bearsFull || now - slowAt < HALVED) && (connection !== null || !seat.isLetGo))
    if ((slow !== undefined) === this.isHalved) return
    this.isHalved = !this.isHalved
    this.add({ slot: (slow ?? this.players[0]!).seat.place, change: slow ? 'steps30' : 'steps60' })
  }
  /** The computer of somebody is too slow for this battle: he was with the others once, has been behind for so many milliseconds, and sees it, though all have 30 steps a second for his sake. */
  isTooSlow(now: number, long: number): boolean {
    const isSlow = ({ connection, wasThere, slowSince, takesUpUntil, isWaitedFor, ran }: Member): boolean => connection !== null && wasThere && !isWaitedFor && now > takesUpUntil && now - slowSince > long && this.closed - ran > FELT
    return this.phase === 'playing' && this.isHalved && this.players.some(isSlow)
  }
  /** Somebody is out of step, and has not come right yet. */
  get isApart(): boolean { return this.differsAt < Infinity || this.players.some(({ isParted, connection }) => isParted && connection) }
  private saidOf(frame: number): { isParted: boolean; sum: number }[] { return [...this.sums.get(frame) ?? []].map(([slot, sum]) => ({ isParted: this.players.find(({ seat }) => seat.place === slot)?.isParted ?? false, sum })) }
  /** Whether this is what the players have come to behind a frame: 'all' when more than half of them say the same. Null: nobody knows it. Where no more than half of them agree it is enough that one of them has the same. */
  isRight(frame: number, sum: number): 'all' | 'one' | 'none' | null {
    const sums = this.saidOf(frame), right = usual(sums)
    return right !== null ? (right === sum ? 'all' : 'none') : sums.some(said => said.sum === sum) ? 'one' : sums.length > 0 && sums.length === this.players.length ? 'none' : null
  }
  /** The players were together behind this frame and for so many more, as far as they have said. */
  wereTogether(frame: number, long: number): boolean {
    const said = [...this.sums.keys()].filter(at => at > frame).sort((a, b) => a - b), last = said.findIndex(at => at - frame >= long)
    return last >= 0 && said.slice(0, last + 1).map(at => this.saidOf(at)).every(sums => sums.length === 0 || usual(sums) !== null)
  }
  /** It goes over to a machine: whatever has come so far is in its last frame. */
  finish(now: number): void {
    do this.close(now, now)
    while (this.open.length > 0)
    this.end()
  }
  /** Nobody plays it any more. */
  end(): void {
    this.phase = 'over'
    this.held = null
    this.slow = []
    this.speed = 100
    this.isChanged = true
  }
  /** Has the map, and has come as far as the game when that goes on from an earlier moment. */
  private isLoaded({ seat, ran }: Member): boolean {
    return seat.loaded === 100 && this.from - ran <= CLOSE
  }
  private look(player: Member, now: number): void {
    const { seat, connection, isWaitedFor: wasWaitedFor } = player
    const behind = this.closed - player.ran
    if (player.ran - this.from >= FIRST.frames) player.hasPlayed = true
    if (player.hasPlayed && this.keepsUp(player)) player.wasThere = true
    if (this.phase === 'loading') player.isWaitedFor = !seat.isLetGo && !this.isLoaded(player)
    else if (this.isWithout(player)) {
      player.isWaitedFor = false
      if (this.keepsUp(player) && now - player.letGoAt > LET_GO) {
        if (seat.isLetGo) this.add({ slot: seat.place, change: 'back' })
        seat.isLetGo = player.isLeftBehind = false
        this.isChanged = true
      } else if (seat.isLetGo && !this.isFinal) {
        player.lateSince = connection !== null && seat.loaded === 100 && behind <= STEADY.frames ? Math.min(player.lateSince, now) : Infinity
        if (now - player.lateSince > STEADY.long) this.giveBack(player)
      }
    } else if (connection ? player.comesAnew && behind > CLOSE && now > player.takesUpUntil : now - player.goneAt > GONE) player.isWaitedFor = true // Whoever was gone is waited for until he has caught up.
    else if (connection && behind <= CLOSE) {
      player.isWaitedFor = player.comesAnew = false
      this.returning.delete(player)
    }
    // Whoever is missing himself does not know who else is, and what he has said may have been on its way all the time: it comes with the first packet of his new line.
    if ((player.isWaitedFor || wasWaitedFor) && seat.without.length > 0) {
      seat.without = []
      this.isChanged = true
    }
  }
  private pause(now: number): void {
    if (this.isMany) {
      // Of a relay that has started again nobody knows when it began.
      if (this.isPaused && this.resumesAt === Infinity) this.resumesAt = now + OF_HOST.longest
      if (!this.isPaused || now < this.resumesAt) return
      this.isPaused = false
      this.resumesAt = Infinity
      this.isChanged = true
      return
    }
    const asking = this.players.filter(({ seat }) => seat.asksPause)
    if (!this.isPaused && asking.length > 0 && this.players.every(({ seat }) => seat.asksPause || seat.isLetGo)) {
      this.isPaused = true
      this.resumesAt = Infinity
    } else if (this.isPaused && (asking.length === 0 || now >= this.resumesAt)) this.isPaused = false
    else if (this.isPaused || !asking.some(player => now - player.asksPauseAt > PAUSE)) return
    if (!this.isPaused) for (const { seat } of asking) seat.asksPause = false
    this.isChanged = true
  }
  /** The clock goes on without him. */
  private isWithout({ seat, isLeftBehind }: Member): boolean {
    return seat.isLetGo || isLeftBehind
  }
  /** Whoever has lost when his time is up. The others can go on sooner, but they cannot make him lose. */
  private get isFinal(): boolean {
    return this.wait.then === 'lost' || this.wait.then === 'allies'
  }
  private keepsUp({ seat, connection, ran }: Member): boolean {
    return connection !== null && seat.loaded === 100 && this.closed - ran <= NEAR
  }
  /** Those who are held up by him. */
  private othersOf(player: Member): Member[] {
    return this.players.filter(other => other !== player && other.connection && !other.isWaitedFor)
  }
  /** What the others lose while the clock stands still for him. Whoever has lost at the end of it loses the time without the others too, until he keeps up again. */
  private count(player: Member, passed: number, now: number): void {
    const { seat, connection } = player
    const { each, inAll } = this.wait
    const isLoading = this.phase === 'loading', isReturning = this.returning.has(player)
    const isAlone = this.isPaused || this.othersOf(player).length === 0
    const isStanding = player.isWaitedFor || (seat.isLetGo && this.isFinal && !this.keepsUp(player))
    const isSpared = this.isFinal && connection !== null && !isLoading && !player.hasPlayed && player.lost.inAll < FIRST.spared
    if (!isStanding && !seat.isLetGo) player.lost.once = player.waited.once = 0
    if (isStanding && !isAlone) {
      player.lost.add(passed, isLoading || isReturning)
      if (!isSpared) player.waited.add(passed, isLoading || isReturning)
    }
    let left = isReturning ? Math.max(each, RETURNS) - player.waited.once : Math.min(each - player.waited.once, inAll - player.waited.inAll)
    if (this.began.length >= CROWD && !this.isFinal && !isReturning) left = Math.min(left, each - this.stood)
    if (isLoading) left = Math.max(LOADING.here, inAll) - player.waited.once
    if (isLoading && !connection) left = Math.min(left, Math.max(this.from > 0 ? GONE_TOO : LOADING.gone, each) - (now - player.goneAt))
    seat.left = Math.max(isAlone ? 1 : 0, Math.ceil(left))
  }
  /** Goes on without him when his time is up, or when the others want it. */
  private vote(player: Member, now: number): void {
    const { seat } = player
    if (seat.isLetGo) {
      if (this.isFinal && seat.left === 0) this.leave(player, this.wait.then)
      return
    }
    const isAgainst = (other: Member): boolean => other.seat.without.includes(seat.place)
    if (!player.isWaitedFor) {
      if (now - player.troubledAt > FORGIVEN && this.players.some(isAgainst)) this.forgetVotes(player)
      return this.replaceIfFar(player, now)
    }
    player.troubledAt = now
    const isUp = seat.left === 0
    if (isUp && this.isFinal) return this.leave(player, this.wait.then)
    if (!isUp) {
      const { each, inAll } = this.wait
      if (this.phase === 'loading' ? now - this.beganAt! < LOADING.sooner : player.lost.once < each * SOONER.each && player.lost.inAll < inAll * SOONER.inAll) return
      const others = this.othersOf(player).filter(other => !this.isWithout(other))
      if (others.filter(isAgainst).length * 2 <= others.length) return
    }
    player.letGoAt = player.waited.inAll >= this.wait.inAll ? now : -Infinity
    player.isWaitedFor = false
    player.isLeftBehind = true
    this.forgetVotes(player)
    if (this.isFinal || this.phase === 'loading') this.replace(player)
    else this.replaceIfFar(player, now)
  }
  private replaceIfFar(player: Member, now: number): void {
    if (this.phase !== 'playing') return
    const isFar = player.connection ? now > player.takesUpUntil && this.closed - player.ran > (player.wasThere ? FAR : player.hasPlayed ? FIRST.comes : FIRST.behind) : now - player.goneAt > GONE + FAR_GONE
    if (isFar) this.replace(player)
  }
  /** He is a little late for good: his army is his. */
  private giveBack(player: Member): void {
    player.seat.isLetGo = player.isLeftBehind = false
    this.isChanged = true
    this.add({ slot: player.seat.place, change: 'back' })
  }
  /** His army is in other hands until he has caught up. */
  private replace(player: Member): void {
    const { seat } = player
    player.lateSince = Infinity
    player.isLeftBehind = seat.asksPause = false
    seat.isLetGo = this.isChanged = true
    this.add({ slot: seat.place, change: this.isFinal ? 'stands' : this.wait.then })
  }
  private forgetVotes({ seat }: Member): void {
    for (const other of this.players) other.seat.without = other.seat.without.filter(slot => slot !== seat.place)
    this.isChanged = true
  }
  private hold(passed: number, now: number): void {
    const gone = slotsOf(this.players.filter(player => player.isWaitedFor && !player.connection))
    const behind = slotsOf(this.players.filter(player => player.isWaitedFor && player.connection))
    const paused = this.isPaused ? slotsOf(this.players.filter(player => player.seat.asksPause)) : []
    const reason = this.isPaused ? 'pause' : gone.length > 0 ? 'gone' : behind.length > 0 ? 'behind' : null
    const held: Held | null = reason && { reason, slots: { gone, behind, pause: paused }[reason], left: this.isPaused && this.resumesAt !== Infinity ? Math.ceil(Math.max(0, this.resumesAt - now)) : 0 }
    if (held?.reason !== this.held?.reason || !isSame(held?.slots, this.held?.slots)) this.isChanged = true
    this.held = held
    this.speed = this.speedFor(passed, now)
    const isToldNow = (player: Member): boolean => player.behind > SLOW && (this.slow.includes(player.seat.place) || this.speed < 100 || this.closed - player.ran > FELT)
    const slow = slotsOf(this.players.filter(player => player.connection && !player.isWaitedFor && !this.isWithout(player) && isToldNow(player)))
    if (!isSame(slow, this.slow)) this.isChanged = true
    this.slow = slow
  }
  private speedFor(passed: number, now: number): number {
    const playing = this.players.filter(({ connection, seat }) => connection && seat.loaded === 100), isFree = playing.every(({ behind }) => behind === 0), free = Math.min(100, this.speed + (isFree ? RECOVERS_FREELY : RECOVERS) * passed / 1000)
    for (const player of playing) player.slowSince = player.behind > SLOW ? Math.min(player.slowSince, now) : Infinity
    const able = playing.map(({ behind, rate, slowSince }) => now - slowSince < STUMBLES ? Infinity : rate * 100 / FRAMES_PER_SECOND - Math.min(CATCHES_UP, behind - SLOW)).sort((a, b) => b - a)
    return Math.max(SLOWEST, Math.min(free, able[Math.ceil(able.length / 2) - 1] ?? Infinity))
  }
  private close(now: number, time: number): void {
    const isSaved = (this.closed + 1) % EACH === 0
    // Behind the end of a relay the first place is for nobody: by it those who have stayed on their pages know that the game goes on, and give their orders. Who needs a state has it one frame later.
    const isFirst = this.pack === null, asked = isFirst ? null : this.asked ?? (isSaved ? this.giver(now) : null)
    let count = 0
    for (let size = 0; count < this.open.length && size <= FULL; ++count) size += sizeOf(this.open[count]!)
    const entries = this.open.splice(0, count)
    this.openSize = this.open.reduce((sum, entry) => sum + sizeOf(entry), 0)
    if (!this.pack || asked !== null) {
      if (asked !== null) this.marked = { frame: this.closed + 1, at: this.stream.length, place: asked }
      this.anew.add(this.stream.length)
      this.stream.block(anew(asked))
      this.pack = new Pack(this.slots)
      if (!isFirst) this.asked = null
    }
    this.stream.block(this.pack.write(entries))
    this.closed += 1
    if (entries.some(entry => 'change' in entry)) this.isChanged = true
    if (isSaved || (asked !== null && this.saves.wants(this.closed))) {
      const playing = this.players.map(({ seat }) => seat.place)
      this.saves.mark({ frame: this.closed, end: this.stream.length, isOut: this.began.filter(slot => !playing.includes(slot)), isLetGo: slotsOf(this.players.filter(({ seat }) => seat.isLetGo)), isHalved: this.isHalved })
      this.isChanged = true
    }
    for (const { slot } of entries) this.given[slot] = this.closed
    this.closedAt = time
    this.early = Math.max(0, time - now)
    for (const [late, view] of this.views) this.show(view, this.closed - late, time, this.early)
  }
  /** For somebody who plays, or as late as he wants it who looks on, but for those who only watch no sooner than the host has said. */
  viewOf({ seat, late }: Member): View {
    if (seat.place >= SLOTS) return this.viewAt(Math.max(this.late, late ?? 0))
    return late === null ? { frames: this.closed, end: this.stream.length, at: this.closedAt, early: this.early } : this.viewAt(late)
  }
  /** The room and the first frame, for whoever gets a state: an engine begins with that frame, and takes no state before. */
  get beginning(): View {
    const view = { frames: 0, end: this.stream.after(0), at: this.closedAt, early: 0 }
    this.show(view, Math.min(1, this.closed), this.closedAt, 0)
    return view
  }
  private viewAt(late: number): View {
    let view = this.views.get(late)
    if (view) return view
    const from = this.saves.marks.findLast(({ frame }) => frame <= Math.max(0, this.closed - late))!
    this.views.set(late, view = { frames: from.frame, end: from.end, at: 0, early: 0 })
    this.show(view, this.closed - late, this.closedAt, 0)
    return view
  }
  /** Behind the end of the game: the rest comes to those who watch as slowly as before, or they would see the end in a hurry. */
  showRest(now: number): void {
    for (const view of this.views.values()) if (view.at !== now) this.show(view, Math.min(view.frames + 1, this.closed), now, 0)
  }
  private show(view: View, until: number, at: number, early: number): void {
    if (view.frames < until) Object.assign(view, { at, early })
    for (; view.frames < until; ++view.frames) view.end = this.stream.after(this.anew.has(view.end) ? this.stream.after(view.end) : view.end)
  }

  /** Whether he can give his state of this game, and take another one's. */
  canTake({ hasStates }: Member): boolean { return this.hasStates && hasStates }
  /** What he has said he has not worked out from the state that he has now, or another page of his has said it. Each wrong word would count against him once more, as soon as the slowest of the others says his. */
  forgetSums({ seat }: Member): void {
    for (const sums of this.sums.values()) sums.delete(seat.place)
  }
  /** The checksums of all when they are there and differ. `parted` are those who get the state of the others, and nobody else has to hear of it. Without them it is for everybody, the first time and then once a minute. */
  compare(member: Member, frame: number, sum: number): Differing | null {
    if (frame > this.closed) return null
    member.hasSaid(frame)
    const isPlayer = this.players.includes(member)
    const sums = this.sums.get(frame) ?? new Map<number, number>()
    if (!isPlayer) return !member.isParted && sums.size > 0 && allOf(sums).every(other => other.sum !== sum) ? { sums: allOf(sums), parted: this.canTake(member) ? [member] : [] } : null
    const { place } = member.seat
    if (sums.size === 0 && (this.begun[place] = (this.begun[place] ?? 0) + 1) * SUMS > this.closed + 1000) return null
    sums.set(place, sum)
    this.sums.set(frame, sums)
    return this.weigh(frame, sums)
  }
  get referee(): Referee | null {
    return this.judge
  }
  set referee(referee: Referee | null) {
    this.judge = referee
    this.judged.clear()
    this.judgedTo = 0
  }
  /** Who has said no sum for too long, and plays on. He has parted from the others like one whose sum is wrong, and hears their newest: an engine that can answer is back by that, and any other one gets the state. */
  silent(members: readonly Member[]): (Differing & { frame: number }) | null {
    const parted = this.phase === 'playing' ? members.filter(member => member.game === this && member.connection && !member.hasLeft && !member.isParted && this.canTake(member) && member.isSilent) : []
    if (parted.length === 0) return null
    const most = Math.min(...parted.map(({ ran }) => ran)), [frame, sums] = [...this.sums].findLast(([frame, { size }]) => frame <= most && size * 2 > this.players.length - parted.length) ?? [most, new Map<number, number>()]
    return { frame, sums: allOf(sums), parted }
  }
  /** As compare, when the referee has said his sum. */
  compareWithReferee(frame: number, sum: number): Differing | null {
    this.judged.set(frame, sum)
    this.judgedTo = Math.max(this.judgedTo, frame)
    if (this.judged.size > JUDGED) this.judged.delete(this.judged.keys().next().value!)
    const sums = this.sums.get(frame)
    return sums ? this.weigh(frame, sums) : null
  }
  private weigh(frame: number, sums: ReadonlyMap<number, number>): Differing | null {
    const its = this.judge ? this.judged.get(frame) : undefined
    if (this.judge && its === undefined && frame - this.judgedTo < LATE) return null // He will say it in a moment.
    // Not whoever has left, or has no line: he cannot come to the same any more, and the others would be told of his word for ever.
    const here = this.players.filter(({ connection }) => connection)
    if (here.some(player => !player.seat.isLetGo && !player.isParted && !sums.has(player.seat.place) && frame - player.said < UNSAID)) return null
    const said = here.flatMap(player => sums.has(player.seat.place) ? [{ player, isParted: player.isParted, slot: player.seat.place, sum: sums.get(player.seat.place)! }] : [])
    const right = its === undefined ? usual(said) : usual([...said, { isParted: false, sum: its }]) ?? its
    if (its !== undefined && its !== right) {
      this.judge!.end('wrong')
      this.referee = null
    }
    // What he had before that says nothing: others say it late, who catch up.
    for (const { player, sum } of said) if (sum === right && frame >= (player.partedAt ?? Infinity)) player.partedAt = null
    if (new Set(said.map(({ sum }) => sum)).size < 2 && (its !== right || said.every(({ sum }) => sum === right))) {
      if (frame >= this.differsAt) this.differsAt = Infinity // They have worked it out again, and are together once more.
      return null
    }
    const parted = right === null ? [] : said.flatMap(({ player, isParted, sum }) => sum === right || isParted ? [] : [player])
    const all = its === right && its !== undefined ? [{ slot: 0, sum: its }] : said.map(({ slot, sum }) => ({ slot, sum }))
    if (parted.length > 0 && parted.every(player => this.canTake(player))) return { sums: all, parted }
    if (said.some(({ isParted }) => isParted)) return null
    if (frame >= this.differsAt && (!this.hasStates || frame - this.differsAt < TOLD_AGAIN)) return null
    this.differsAt = frame
    this.stuckAt.clear()
    return { sums: all, parted: [] }
  }
  /** Behind a frame for which nobody has the sum of the most. When all have tried in vain the one in the first slot is right, and the others get his state. */
  stuck(member: Member, frame: number): void {
    if (frame !== this.differsAt || !this.players.includes(member)) return
    this.stuckAt.add(member)
    const here = this.players.filter(player => player.connection && !player.seat.isLetGo)
    if (!here.every(player => this.stuckAt.has(player) && this.canTake(player))) return
    const sums = this.sums.get(frame), [first, ...others] = here.sort((a, b) => a.seat.place - b.seat.place)
    for (const other of others) if (sums?.get(other.seat.place) !== sums?.get(first!.seat.place)) other.partedAt = frame
    this.differsAt = Infinity
    this.stuckAt.clear()
  }
}

/** Throws Malformed when the last one is not whole. */
export function* blocksOf(bytes: Uint8Array): Generator<{ at: number; block: Uint8Array }> {
  for (let at = 0; at < bytes.length;) {
    const length = lengthIn(bytes, at)
    const from = at + (length?.head ?? 0), to = from + (length?.size ?? 0)
    if (!length || to > bytes.length) throw new Malformed('block')
    yield { at, block: bytes.subarray(from, to) }
    at = to
  }
}
/** All frames of a stream, from its first block on, which is the room. */
function* framesOf(stream: Uint8Array, slots: number): Generator<{ at: number; entries: readonly FrameEntry[] }> {
  let pack = new Pack(slots)
  for (const { at, block } of blocksOf(stream)) {
    if (at === 0) continue
    if (isAnew(block)) pack = new Pack(slots)
    else {
      const entries = pack.read(block)
      if (entries.some(({ slot }) => slot >= slots)) throw new Malformed('slot')
      yield { at, entries }
    }
  }
}
const slotsOf = (players: Member[]): number[] => players.map(({ seat }) => seat.place)
const isSame = (a: readonly number[] | undefined, b: readonly number[] | undefined): boolean => a?.join() === b?.join()
