// The state of a game goes from the machine of somebody who keeps up to those who are far behind or have parted from the others, so that nobody has to play the whole game again. Only for engines that can give all of their
// state as bytes (States in line.ts). docs/multiplayer.md says how.
//
// A block in the stream of the game asks for it, so everybody meets the question at the same frame: behind the next frame all say the sum of their state, and one gives the state itself. The frames are packed anew from
// that block on, so whoever has the state needs nothing of what came before.
//
// One is asked for each minute and kept (saves.ts): for a game that goes on from an earlier moment, and for when nobody is left who could give one.

import { toBytes } from './bytes.ts'
import { Freight } from './freight.ts'
import type { Game } from './game.ts'
import type { Member } from './member.ts'
import { downPacket, FRAMES_PER_SECOND, type HasState, NEAR, type OfState, SLOTS, type UpLetter } from './protocol.ts'
import { REFEREE } from './referee.ts'
import type { SavedState } from './saves.ts'
import { HEAD, Inflow, Store, sumOn } from './streams.ts'

/** Who has more frames before him gets the state. To play a minute again takes about as long as the state is on its way. */
const FAR = 60 * FRAMES_PER_SECOND
/** Milliseconds without anything from whoever was asked. Then it is another one's turn. */
const PATIENCE = 6000
/** And so many bytes a millisecond have to come in the mean, or those who need it would wait for ever. */
const LEAST = 16
/** So long the others have for their sums, when the first bytes are there. */
const SUMS = 1500
/** So long it is kept when nobody needs it. */
const KEPT = 10_000
/** One with so many more frames behind it is too old: another one is there sooner than they have run. */
const FRESH = 10 * FRAMES_PER_SECOND
/** So long nobody waits for somebody who runs what has come since his state. */
const TAKES_UP = 10_000
/** When somebody out of step has all of a state for so long and does not go on from it, his page takes itself for healed: it had an answer to an older word of his. He is told anew with his next word that is another one. */
const NOT_TAKEN = 10_000
/** So long whoever has given a wrong one is not asked again, if there is anybody else. */
const NOT_ASKED = 60_000
/** So long whoever gets a state gets nothing else. */
const HOLDS = 20_000
/** So many have to say that a state is not right, when others go on from it already. Else one is enough. */
const REFUSED = 3
/** So many times another player is asked at once because of the same one, and then once in so many milliseconds: each costs him some of his line. States that are there anyway cost nobody anything. */
const ASKS = 3
const ASKS_AGAIN = 60_000
/** What it costs somebody that he has given one lately, in milliseconds of his line: so it goes around. */
const HAS_GIVEN = 40
const PACKETS_AT_ONCE = 16
/** Frames from one try to the next to get a state for a minute that has lost its own. */
const TRIES_AGAIN = 15 * FRAMES_PER_SECOND

interface State {
  /** Behind this frame, and the place in the stream from which on the frames go on. */
  frame: number
  at: number
  /** Null: it was kept, or the referee gives it. */
  giver: Member | null
  isOfReferee: boolean
  inflow: Inflow
  store: Store
  /** 0 until the first bytes have come. */
  size: number
  sums: Map<Member, number>
  /** What most of them have said, when it is sure that the giver is right. */
  sum: number | null
  /** When something of it came last, when it began to come and when somebody needed it last. */
  movedAt: number
  cameAt: number
  usedAt: number
  /** That of all bytes of the stream before `at`. */
  before: number
  /** So many have gone on from it. */
  taken: number
  /** For these it was not right. */
  readonly refused: Set<Member>
  /** The saves have it, if they want it. */
  isKept: boolean
}
interface Flow {
  delivery: number
  since: number
  state: State
  freight: Freight
  /** When all of it was there. */
  overAt: number
}

export class Handover {
  private readonly game: Game
  /** The newest last. */
  private states: State[] = []
  /** Who was asked last, as long as it is not in the stream, and behind which frame. */
  private asked: { giver: Member | null; at: number } | null = null
  private refereeRests = -Infinity
  /** Behind this frame somebody was asked for the state of a minute that had lost its own. */
  private triedAt = -Infinity
  /** To whom it goes. */
  private readonly flows = new Map<Member, Flow>()
  private members: readonly Member[] = []
  /** How often each has given one. */
  private readonly given = new Map<Member, number>()
  /** How often somebody was asked because of each, and when last. */
  private readonly causes = new Map<Member, { times: number; at: number }>()
  /** The frame of the state from which each has gone on last. When he parts again behind it, that one or an older one would only lead him there once more. */
  private readonly had = new Map<Member, number>()
  /** Who has said of a state that it was not right. Alone he is believed only the first time. */
  private readonly refusers = new Set<Member>()

  constructor(game: Game) {
    this.game = game
    game.giver = now => this.nextGiver(now)
  }
  /** Bytes that it keeps. */
  get size(): number {
    return this.states.reduce((sum, { store }) => sum + store.length, 0)
  }
  /** He sees the game some minutes later. */
  private isLate(member: Member): boolean {
    return this.framesFor(member) < this.game.closed
  }
  private framesFor(member: Member): number {
    return this.game.viewOf(member).frames
  }
  private needs(member: Member): boolean {
    return member.connection !== null && this.game.canTake(member) && member.game === this.game && !member.hasLeft && !member.isUnheard && this.lacks(member)
  }
  private lacks(member: Member): boolean {
    return member.isParted || this.framesFor(member) - member.ran > FAR
  }
  /** As long as the state is on its way to him the frames before it would only take its place on the line. But over a bad line they may be there sooner. */
  holds(member: Member, now: number): boolean {
    const flow = this.flows.get(member)
    return !member.isParted && (flow ? now - flow.since < HOLDS : (!this.isLate(member) && this.needs(member) && (this.asked !== null || this.states.some(({ size, store }) => size === 0 || store.length < size))))
  }
  /** He has begun anew. */
  forget(member: Member): void {
    this.flows.delete(member)
    this.had.delete(member)
  }
  restart(member: Member): void {
    this.flows.get(member)?.freight.restart()
  }

  step(members: readonly Member[], now: number): void {
    const { game, asked } = this
    this.members = members
    if (asked && game.marked && game.marked.frame > asked.at) {
      this.states.push({ ...this.begin(game.marked, now), giver: asked.giver, isOfReferee: asked.giver === null })
      this.asked = null
    }
    for (const state of [...this.states]) this.look(state, members, now)
    // When the relay or whoever gave it has ended before all of it was here. Else a game that goes on from then would be worked out anew by everybody.
    if (!this.asked && game.phase === 'playing' && game.hasStates && !game.held && game.closed - this.triedAt > TRIES_AGAIN && game.saves.lacks(game.closed) && !this.states.some(({ isKept }) => !isKept)) {
      this.triedAt = game.closed
      const place = this.nextGiver(now)
      if (place !== null) game.ask(place)
    }
    for (const [member, { freight }] of this.flows) if (!members.includes(member) || !this.lacks(member) || (freight.isOver && !this.needs(member))) this.flows.delete(member) // Whoever has come back by himself would get no frames as long as it goes.
    for (const [member, flow] of this.flows) {
      if (!member.isParted || !flow.freight.isOver) continue
      flow.overAt = Math.min(flow.overAt, now)
      if (now - flow.overAt < NOT_TAKEN) continue
      this.flows.delete(member)
      member.partedAt = null
    }
    for (const member of members) {
      const state = this.flows.has(member) || !this.needs(member) ? null : this.stateFor(member, now)
      if (!state) continue
      state.usedAt = now
      if (state.sum === null) continue
      member.tell({ kind: 'state', game: game.number, frame: state.frame, sum: state.sum, at: state.at, before: state.before })
      this.flows.set(member, { delivery: ++member.deliveries, since: now, state, freight: new Freight(state.store, state.size), overAt: Infinity })
    }
  }
  private begin({ frame, at }: { frame: number; at: number }, now: number): State {
    return {
      frame, at, giver: null, isOfReferee: false, inflow: new Inflow(), store: new Store(0x10000), size: 0, sum: null, sums: new Map(), movedAt: now, cameAt: 0, usedAt: now, before: sumOn(0, this.game.stream.read(0, at)), taken: 0, refused: new Set(), isKept: false,
    }
  }
  /** One that is there, or null: it has to come first. */
  private stateFor(member: Member, now: number): State | null {
    const frames = this.framesFor(member), { ran } = member
    const isLate = this.isLate(member)
    const isGood = ({ frame }: { frame: number }, age: number): boolean => frame <= frames && frames - frame <= age && (member.isParted ? frame > (this.had.get(member) ?? -1) : frame > ran)
    const state = this.states.findLast(state => isGood(state, isLate ? FAR : FRESH) && !state.refused.has(member))
    if (state) return state
    const kept = this.game.saves.states.findLast(({ frame }) => isGood({ frame }, Infinity) && !this.states.some(state => state.frame === frame && state.refused.has(member)))
    // Whoever sees the game later gets one of then, and the others one of now, if there is anybody who can give it.
    if (isLate && kept && isGood(kept, FAR)) return this.fromShelf(kept, now)
    if (this.asked || this.states.some(({ frame, giver, isOfReferee }) => (giver || isOfReferee) && frame > frames)) return null
    const { times, at } = this.causes.get(member) ?? { times: 0, at: 0 }
    const mayAsk = this.game.phase === 'playing' && (times < ASKS || now - at > ASKS_AGAIN) // Before that no frame is closed in which somebody could be asked.
    const place = mayAsk ? this.nextGiver(now) : null
    if (place !== null) {
      this.causes.set(member, { times: times + 1, at: now })
      this.game.ask(place)
    }
    return place === null && kept ? this.fromShelf(kept, now) : null
  }
  private fromShelf(saved: SavedState, now: number): State | null {
    const there = this.states.find(({ frame }) => frame === saved.frame)
    if (there) return there
    const bytes = this.game.saves.read(saved)
    if (!bytes) {
      this.game.saves.drop(saved.frame)
      return null
    }
    const state = this.begin(saved, now)
    state.store.append(bytes)
    Object.assign(state, { size: saved.size, sum: saved.sum, cameAt: now })
    this.states = [...this.states, state].sort((a, b) => a.frame - b.frame)
    return state
  }
  private look(state: State, members: readonly Member[], now: number): void {
    if (state.isOfReferee && state.size === 0) {
      const its = this.game.referee?.state(state.frame)
      if (!its) return this.game.referee && now - state.movedAt <= PATIENCE ? undefined : this.fail(state, now)
      state.store.append(its.bytes)
      Object.assign(state, { size: its.bytes.length, sum: its.sum, cameAt: now, movedAt: now })
      this.game.saves.take(state.frame, its.bytes, true)
    }
    const { giver, store, size, sums, cameAt, movedAt, frame } = state
    const isWhole = size > 0 && store.length === size
    if (!isWhole && (now - movedAt > PATIENCE || !giver || !members.includes(giver) || (size > 0 && store.length < (now - cameAt - PATIENCE) * LEAST))) return this.fail(state, now)
    if (state.sum === null && size > 0 && (now - cameAt >= SUMS || !members.some(member => this.keepsUp(member) && !sums.has(member)))) {
      const said = [...sums], ofPlayers = said.filter(([{ seat }]) => seat.place < SLOTS)
      const sum = usual((ofPlayers.length > 0 ? ofPlayers : said).map(([{ isParted }, sum]) => ({ isParted, sum })))
      if (sum === null || sum !== sums.get(giver!)) return this.fail(state, now)
      state.sum = sum
    }
    if (isWhole && state.sum !== null && !state.isKept) {
      state.isKept = true
      if (giver || state.isOfReferee) {
        this.game.saves.keep({ frame, at: state.at, sum: state.sum, size })
        this.game.isChanged = true // Else the room is not written down, and a relay that starts again throws away a state of which the room says nothing.
      }
    }
    for (const flow of this.flows.values()) if (flow.state === state) state.usedAt = now
    // Those who see the game later need it later.
    const isForLater = members.some(member => this.framesFor(member) < frame && this.needs(member))
    if (isWhole && !isForLater && now - state.usedAt > KEPT) this.drop(state)
  }
  private keepsUp(member: Member): boolean {
    const { seat, connection, game, ran, isParted } = member
    return connection !== null && this.game.canTake(member) && game === this.game && !isParted && !seat.isOut && !this.isLate(member) && ran > 0 && this.game.closed - ran <= NEAR
  }
  /**
   * The place of whoever shall give the state behind the next frame. Who only watches loses nothing by it. Of the others the one with the quickest line and machine, but not always the same, and the one whose room it is only when there
   * is nobody else: he may film the game too.
   */
  private nextGiver(now: number): number | null {
    const { members, game, given } = this
    if (game.referee && !this.asked && now > this.refereeRests) {
      this.asked = { giver: null, at: game.closed }
      return REFEREE
    }
    const cost = (member: Member): number => {
      const { seat, ran, isOwner } = member
      return (seat.place < SLOTS ? 1e6 : 0) + (isOwner ? 1e5 : 0) + seat.delay + (game.closed - ran) * 1000 / FRAMES_PER_SECOND + (given.get(member) ?? 0) * HAS_GIVEN
    }
    const [giver] = members.filter(member => this.keepsUp(member) && now > member.isNotAskedUntil).sort((a, b) => cost(a) - cost(b))
    if (!giver || this.asked) return null
    given.set(giver, (given.get(giver) ?? 0) + 1)
    this.asked = { giver, at: game.closed }
    return giver.seat.place
  }
  private fail(state: State, now: number): void {
    if (state.giver) state.giver.isNotAskedUntil = now + NOT_ASKED
    if (state.isOfReferee) this.refereeRests = now + NOT_ASKED
    this.game.saves.drop(state.frame)
    this.drop(state)
  }
  private drop(state: State): void {
    this.states = this.states.filter(other => other !== state)
    for (const [member, flow] of this.flows) if (flow.state === state) this.flows.delete(member)
  }

  hearSum(member: Member, frame: number, sum: number): void {
    this.states.find(state => state.frame === frame)?.sums.set(member, sum)
  }
  /** A part of it has come from whoever was asked. False: nobody waits for it. */
  take(member: Member, { game, frame, size, at, stamp, bytes }: OfState, now: number): boolean {
    const state = this.states.find(state => state.frame === frame && state.giver === member)
    if (!state || game !== this.game.number) return false
    if (size === 0) return true
    if (state.size === 0) Object.assign(state, { size, cameAt: now })
    if (at + bytes.length > state.size) return true
    state.inflow.add({ at, bytes })
    const fresh = state.inflow.take()
    if (fresh.length > 0) state.movedAt = now
    state.store.append(fresh)
    if (fresh.length > 0) this.game.saves.take(frame, fresh, state.store.length === fresh.length)
    member.connection?.send(toBytes(downPacket, { hasState: { game, frame, delivery: 0, has: state.store.length, stamp, held: 0, unheard: 0 } }))
    return true
  }
  confirm(member: Member, { game, frame, delivery, has, stamp, held, unheard }: HasState, now: number): void {
    const flow = this.flows.get(member)
    if (!flow || game !== this.game.number || frame !== flow.state.frame || delivery !== flow.delivery) return
    flow.freight.confirm(has, (Math.floor(now) % 0x100000000) - stamp - held, now, unheard)
    this.send(member, now)
  }
  /** He goes on from it, or it was not right. False: it is no longer the one that he is to have. */
  took(member: Member, { game, frame, isRight }: Extract<UpLetter, { kind: 'took' }>, now: number): boolean {
    const flow = this.flows.get(member)
    if (!flow || game !== this.game.number || frame !== flow.state.frame) return false
    this.flows.delete(member)
    const took = member.took + 1
    member.watch(this.game, isRight ? flow.state.at : 0)
    member.took = took
    this.game.forgetSums(member)
    if (isRight) {
      ++flow.state.taken
      this.had.set(member, frame)
      member.ran = member.sentFrames = frame
      member.takesUpUntil = now + TAKES_UP
    } else {
      const isAlone = flow.state.taken === 0 && !this.refusers.has(member)
      this.refusers.add(member)
      if (flow.state.refused.add(member).size >= (isAlone ? 1 : REFUSED)) this.fail(flow.state, now)
    }
    return true
  }
  send(member: Member, now: number): void {
    const flow = this.flows.get(member), { connection } = member
    if (!flow || !connection) return
    const { state: { frame, size }, freight, delivery } = flow
    freight.isAwaited = this.game.phase === 'loading'
    for (let count = 0; count < PACKETS_AT_ONCE; ++count) {
      const piece = freight.next(now, connection.most - HEAD)
      if (!piece) return
      connection.send(toBytes(downPacket, { state: { game: this.game.number, frame, delivery, size, stamp: Math.floor(now) % 0x100000000, ...piece } }))
    }
  }
}

/** What more than half of them say, or null. Whoever is known to have parted counts only where the others do not agree: he may have come to the same again. */
export function usual(said: readonly { isParted: boolean; sum: number }[]): number | null {
  const ofMost = (sums: number[]): number | undefined => sums.find(sum => sums.filter(other => other === sum).length * 2 > sums.length)
  return ofMost(said.filter(({ isParted }) => !isParted).map(({ sum }) => sum)) ?? ofMost(said.map(({ sum }) => sum)) ?? null
}
