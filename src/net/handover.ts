// The state of a game goes from the machine of somebody who keeps up to those who are far behind or have parted from the others, so that nobody has to play the whole game again. Only for engines that can give all of their
// state as bytes (States in line.ts). docs/multiplayer.md says how.
//
// A block in the stream of the game asks for it, so everybody meets the question at the same frame: behind the next frame all say the sum of their state, and one gives the state itself. The frames are packed anew from
// that block on, so whoever has the state needs nothing of what came before.

import { toBytes } from './bytes.ts'
import { Freight } from './freight.ts'
import type { Game } from './game.ts'
import type { Member } from './member.ts'
import { downPacket, FRAMES_PER_SECOND, type HasState, NEAR, type OfState, SLOTS, type UpLetter } from './protocol.ts'
import { HEAD, Inflow, Store, sumOn } from './streams.ts'

/** Who has more frames before him gets the state. To play a minute again takes about as long as the state is on its way. */
const FAR = 60 * FRAMES_PER_SECOND
/** Milliseconds without anything from whoever was asked. Then it is another one's turn. */
const PATIENCE = 6000
/** So long the others have for their sums, when the first bytes are there. */
const SUMS = 1500
/** So long it is kept when nobody needs it. */
const KEPT = 10_000
/** One with so many more frames behind it is too old: another one is there sooner than they have run. */
const FRESH = 10 * FRAMES_PER_SECOND
/** So long nobody waits for somebody who runs what has come since his state. */
const TAKES_UP = 10_000
/** So long whoever has given a wrong one is not asked again, if there is anybody else. */
const NOT_ASKED = 60_000
/** So long whoever gets a state gets nothing else. */
const HOLDS = 20_000
const PACKETS_AT_ONCE = 16

interface State {
  /** Behind this frame, and the place in the stream from which on the frames go on. */
  frame: number
  at: number
  giver: Member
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
}
interface Flow {
  since: number
  state: State
  freight: Freight
}

export class Handover {
  private readonly game: Game
  /** The newest last. */
  private states: State[] = []
  /** Who was asked last, as long as it is not in the stream, and behind which frame. */
  private asked: { giver: Member; at: number } | null = null
  /** To whom it goes. */
  private readonly flows = new Map<Member, Flow>()

  constructor(game: Game) {
    this.game = game
  }
  /** Bytes that it keeps. */
  get size(): number {
    return this.states.reduce((sum, { store }) => sum + store.length, 0)
  }
  /** He sees the game some minutes later. */
  private isLate({ seat }: Member): boolean {
    return seat.place >= SLOTS && this.game.shown.frames < this.game.closed
  }
  private framesFor({ seat }: Member): number {
    return seat.place < SLOTS ? this.game.closed : this.game.shown.frames
  }
  private needs(member: Member): boolean {
    return member.connection !== null && member.hasStates && member.game === this.game && !member.hasLeft && (member.isParted || this.framesFor(member) - member.ran > FAR)
  }
  /** As long as the state is on its way to him the frames before it would only take its place on the line. But over a bad line they may be there sooner. */
  holds(member: Member, now: number): boolean {
    const flow = this.flows.get(member)
    return !member.isParted && (flow ? now - flow.since < HOLDS : (!this.isLate(member) && this.needs(member) && (this.asked !== null || this.states.some(({ size, store }) => size === 0 || store.length < size))))
  }
  /** He has begun anew. */
  forget(member: Member): void {
    this.flows.delete(member)
  }
  restart(member: Member): void {
    this.flows.get(member)?.freight.restart()
  }

  step(members: readonly Member[], now: number): void {
    const { game, asked } = this
    if (asked && game.marked && game.marked.frame > asked.at) {
      const { frame, at } = game.marked
      this.states.push({ frame, at, giver: asked.giver, inflow: new Inflow(), store: new Store(0x10000), size: 0, sum: null, sums: new Map(), movedAt: now, cameAt: 0, usedAt: now, before: sumOn(0, game.stream.read(0, at)) })
      this.asked = null
    }
    for (const state of [...this.states]) this.look(state, members, now)
    for (const [member, { freight }] of this.flows) if (!members.includes(member) || (freight.isOver && !this.needs(member))) this.flows.delete(member)
    for (const member of members) {
      if (this.flows.has(member) || !this.needs(member)) continue
      const frames = this.framesFor(member), isLate = this.isLate(member)
      const state = this.states.findLast(({ frame }) => frame <= frames && frames - frame <= (isLate ? FAR : FRESH)) ?? null
      const isComing = this.asked !== null || this.states.some(({ frame }) => frame > frames)
      if (!state) {
        if (!isComing) this.ask(members, now)
        continue
      }
      state.usedAt = now
      if (state.sum === null) continue
      member.tell({ kind: 'state', game: game.number, frame: state.frame, sum: state.sum, at: state.at, before: state.before })
      this.flows.set(member, { since: now, state, freight: new Freight(state.store, state.size) })
    }
  }
  private look(state: State, members: readonly Member[], now: number): void {
    const { giver, store, size, sums, cameAt, movedAt, frame } = state
    const isWhole = size > 0 && store.length === size
    if (!isWhole && (now - movedAt > PATIENCE || !members.includes(giver))) return this.fail(state, now)
    for (const flow of this.flows.values()) if (flow.state === state) state.usedAt = now
    // Those who see the game later need it later.
    const isForLater = frame > this.game.shown.frames && members.some(member => this.isLate(member) && this.needs(member))
    if (isWhole && !isForLater && now - state.usedAt > KEPT) return this.drop(state)
    if (state.sum !== null || size === 0 || (now - cameAt < SUMS && members.some(member => this.keepsUp(member) && !sums.has(member)))) return
    const sum = usual([...sums].map(([{ isParted }, sum]) => ({ isParted, sum })))
    if (sum === null || sum !== sums.get(giver)) return this.fail(state, now)
    state.sum = sum
  }
  private keepsUp(member: Member): boolean {
    const { seat, connection, hasStates, game, ran, isParted } = member
    return connection !== null && hasStates && game === this.game && !isParted && !seat.isOut && !this.isLate(member) && ran > 0 && this.game.closed - ran <= NEAR
  }
  /** Who only watches loses nothing by it. Of the others the one with the quickest line and machine. */
  private ask(members: readonly Member[], now: number): void {
    const cost = ({ seat, ran }: Member): number => (seat.place < SLOTS ? 1e6 : 0) + seat.delay + (this.game.closed - ran) * 1000 / FRAMES_PER_SECOND
    const [giver] = members.filter(member => this.keepsUp(member) && now > member.isNotAskedUntil).sort((a, b) => cost(a) - cost(b))
    if (!giver) return
    this.asked = { giver, at: this.game.closed }
    this.game.ask(giver.seat.place)
  }
  private fail(state: State, now: number): void {
    state.giver.isNotAskedUntil = now + NOT_ASKED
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
    member.connection?.send(toBytes(downPacket, { hasState: { game, frame, has: state.store.length, stamp, held: 0 } }))
    return true
  }
  confirm(member: Member, { game, frame, has, stamp, held }: HasState, now: number): void {
    const flow = this.flows.get(member)
    if (!flow || game !== this.game.number || frame !== flow.state.frame) return
    flow.freight.confirm(has, (Math.floor(now) % 0x100000000) - stamp - held, now)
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
    this.game.forgetSums(member, isRight ? frame : 0)
    if (isRight) {
      member.ran = member.sentFrames = frame
      member.takesUpUntil = now + TAKES_UP
    } else this.fail(flow.state, now)
    return true
  }
  send(member: Member, now: number): void {
    const flow = this.flows.get(member), { connection } = member
    if (!flow || !connection) return
    const { state: { frame, size }, freight } = flow
    for (let count = 0; count < PACKETS_AT_ONCE; ++count) {
      const piece = freight.next(now, connection.most - HEAD)
      if (!piece) return
      connection.send(toBytes(downPacket, { state: { game: this.game.number, frame, size, stamp: Math.floor(now) % 0x100000000, ...piece } }))
    }
  }
}

/** What more than half of them say, or null. Whoever is known to have parted counts only where the others do not agree: he may have come to the same again. */
export function usual(said: readonly { isParted: boolean; sum: number }[]): number | null {
  const ofMost = (sums: number[]): number | undefined => sums.find(sum => sums.filter(other => other === sum).length * 2 > sums.length)
  return ofMost(said.filter(({ isParted }) => !isParted).map(({ sum }) => sum)) ?? ofMost(said.map(({ sum }) => sum)) ?? null
}
