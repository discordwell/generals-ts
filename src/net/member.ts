// Somebody in a room of the relay, with or without a connection.

import { toBytes } from './bytes.ts'
import type { Game } from './game.ts'
import { CLOSED, type Closed, type DownLetter, downLetter, downPacket, type Hello, type Seat } from './protocol.ts'
import { Inflow, Outflow, Store } from './streams.ts'

/** A line to one player, as the server makes it. */
export interface Connection {
  /** Bytes that fit into one packet. */
  readonly most: number
  /** As in Transport. */
  readonly repeats: number
  send(packet: Uint8Array): void
  close(): void
}

export function closeWith(connection: Connection, reason: Closed): void {
  connection.send(toBytes(downPacket, { closed: CLOSED[CLOSED.indexOf(reason)]! }))
  connection.close()
}

export const emptySeat = (place: number): Seat => ({
  place, kind: 'open', id: 0, name: '', isHere: false, isReady: false, loaded: 0, isOut: false, isLetGo: false, left: 0, asksPause: false, isBeside: false, without: [], delay: 0, values: new Map(),
})

/** So many bytes of letters may wait for somebody whose line is slow. */
const WAITING = 0x10000
/** Bytes that a player may send: at once, and for a long time in a second. */
const BURST = 256_000
const RATE = 48_000

/** Whoever plays for so many milliseconds without a word of his state is out of step. They count as long as his engine goes on, and no more for one step of it than the second number says. */
const SILENT = 5000
const AT_A_TIME = 500
/** And for so many frames at least: a slow clock makes no word late. An engine says one each 20 frames, and none waits longer than 100. */
const OWED = 100

/** So many lines of a chat at once, and later one in so many milliseconds. So many more wait, and what is beyond them is lost. */
export const LINES = 5
export const LINE_EACH = 2000
const LINES_WAIT = 8
interface Line {
  to: readonly number[] | null
  text: string
}
/** What somebody says to the others, as quickly as they can bear it. */
export class Talk {
  private readonly waiting: Line[] = []
  private may: number
  private at: number

  constructor(may: number, now: number) {
    this.may = may
    this.at = now
  }
  /** False when he has said far too much already. */
  wants(line: Line): boolean {
    return this.waiting.length < LINES_WAIT && this.waiting.push(line) > 0
  }
  next(now: number): Line | null {
    if (this.waiting.length === 0) return null
    this.may = Math.min(LINES, this.may + (now - this.at) / LINE_EACH)
    this.at = now
    if (this.may < 1) return null
    this.may -= 1
    return this.waiting.shift()!
  }
}

/** Milliseconds: since the trouble began, and in the whole game. */
export class Toll {
  once: number = 0
  inAll: number = 0
  add(time: number, isLoading: boolean): void {
    this.once += time
    if (!isLoading) this.inAll += time
  }
}

export class Member {
  /** Another one when somebody has come from another computer: RelayRoom.giveSeat. */
  token: string
  /** Seat.id. */
  readonly id: number
  seat: Seat
  connection: Connection | null = null
  /** Where he came from last. It is compared and never told. */
  address: string = ''
  /** The room is his. */
  isOwner = false
  /** He sits at the computer on which the relay runs. */
  isAtRelay = false
  goneAt: number
  /** Which page of the player it is that holds the other ends of the streams. Null: none, since the relay has started again. */
  life: number | null
  inflow = new Inflow()
  letters = new Outflow(new Store())
  /** The game that he plays or watches, and what he has of it. */
  game: Game | null = null
  frames: Outflow | null = null
  /** What he has of it, when that is more than the relay has. */
  lacking: NonNullable<Hello['has']> | null = null
  /** His engine can give its state and take that of another one (handover.ts). Until then it is not asked, since it has given one that was not right, or none. */
  hasStates = false
  isNotAskedUntil = -Infinity
  /** From this frame on his state is another one than that of most, or nobody knows it. */
  partedAt: number | null = null
  /** The last frame of it of which he has said the sum. */
  said = 0
  /** So many milliseconds he has played on since then, and when he had run the last frame that this relay knows of. */
  private unsaid = 0
  private ranAt = -Infinity
  /** So many times he has gone on from the state of another one in this game, or has thrown one away. */
  took = 0
  /** So many states have been sent to him, or begun to be. */
  deliveries = 0
  /** He goes on from the state of another one, and until then he has time to run what has come since. */
  takesUpUntil = -Infinity
  /** He knows that it is over. */
  isToldOver = false
  /** Frames of it that he has run, and that were on their way when he was last sent something. */
  ran: number = 0
  /** He has lost, and sees the rest so many frames later, so that nobody has anything of what he tells or shows to others. Null: as his place says. */
  late: number | null = null
  /** He hears nothing of what these say, by their tokens: also when they leave and come again. Or of what anybody says. */
  readonly muted = new Set<string>()
  hearsNobody = false
  toldMuted = ''
  toldClaims = ''
  /** The newest of the room's results that he has: results.ts */
  toldResult = 0
  /** Behind this frame of the game his engine has ended with an error. */
  fell: number | null = null
  /** His page was in the middle of the game when this relay began, and has not said yet how far it is. */
  isUnheard = false
  sentFrames: number = 0
  sentAt: number = -Infinity
  /** The clock stands still for him. */
  isWaitedFor = false
  /** His page has to play all of the game first, since he has opened it in the middle of it: as if he were gone. */
  comesAnew = false
  /** Has played the first seconds of this game, and was with the others after them. */
  hasPlayed = false
  wasThere = false
  /** Since when he is only a little late, while others have his army. */
  lateSince = Infinity
  /** The clock no longer waits for him, but his army is his: he is somewhat late, and may be back at once. */
  isLeftBehind = false
  /** Has left the game by himself, and wants nothing more of it. */
  hasLeft = false
  /** He came while this game of the room was running. 0: before one. */
  cameTo = 0
  /** The code of the room beside this one in which he plays, or ''. */
  beside = ''
  /** When he was last seen there. */
  besideAt = -Infinity
  /** He came to play, and there was no free slot for him. */
  waitsForSeat = false
  /** A game has begun without him, since he was not ready. He sat at this place, and has it again behind that game. */
  sitsOut: number | null = null
  /** What the others have lost by him since the clock stands still or is slow for him, and what of it has cost him of his own time. */
  lost = new Toll()
  waited = new Toll()
  troubledAt: number = -Infinity
  asksPauseAt: number = 0
  /** The last word about his mouse. */
  pointedAt: number = -Infinity
  /** His machine bears 60 steps a second, as far as he has said, and when he last said that it does not. */
  bearsFull = true
  slowAt: number = -Infinity
  /** When the others last went on without him. */
  letGoAt: number = -Infinity
  /** Since when his machine has been some frames behind without a moment in which it was not. */
  slowSince = Infinity
  readonly talk: Talk
  owesConfirm = false
  /** What he has asked at `at`, until it is answered. */
  ping: { id: number; at: number } | null = null
  /** The version of the room that he has been told, and -1 before that. */
  knows: number = -1
  /** The file that he lacks, and the next piece of it. -1: it is not announced yet. */
  wants: { name: string; next: number } | null = null
  private behindNow: number = 0
  private behindBefore: number = 0
  private behindSince: number = 0
  private ranBefore: number = 0
  /** Frames that he runs in a second. */
  rate: number = 0
  private budget: number = BURST
  private budgetAt: number

  /** The seat has his number already. He may say so many lines at once. */
  constructor(token: string, life: number | null, seat: Seat, now: number, lines = LINES) {
    this.talk = new Talk(lines, now)
    this.token = token
    this.id = seat.id
    this.life = life
    this.seat = seat
    this.goneAt = this.budgetAt = now
  }
  /** True when the page is another one, which knows nothing. */
  connect(connection: Connection, life: number): boolean {
    const isNew = life !== this.life
    if (isNew) {
      this.life = life
      this.inflow = new Inflow()
      this.letters = new Outflow(new Store())
      this.wants = null
      this.knows = -1
      this.toldMuted = this.toldClaims = ''
      this.toldResult = 0
    }
    this.connection = connection
    this.seat.isHere = this.owesConfirm = true
    this.ping = null
    this.sentAt = -Infinity
    this.letters.restart()
    this.frames?.restart()
    return isNew
  }
  /** `from`: he has so many bytes of it. */
  watch(game: Game | null, from = 0): void {
    if (game !== this.game) this.late = null
    this.game = game
    this.frames = game && new Outflow(game.stream, 1, from)
    if (this.frames) this.frames.more = this.letters.more
    this.ran = this.sentFrames = this.ranBefore = this.behindNow = this.behindBefore = 0
    this.isWaitedFor = this.isToldOver = this.hasLeft = false
    this.partedAt = null
    this.comesAnew = game !== null && game.closed > 0
    this.takesUpUntil = -Infinity
    this.took = this.said = this.unsaid = 0
    this.lacking = null
    this.fell = null
    this.isUnheard = from > 0
  }
  get isParted(): boolean { return this.partedAt !== null }
  /** His engine is so far. */
  hasRun(frame: number, now: number): void {
    // He goes on in the middle of the game. What he has said before that nobody here knows.
    if (this.isUnheard) this.said = Math.max(this.said, frame)
    this.isUnheard = false
    if (frame <= this.ran) return
    this.ran = frame
    this.unsaid += Math.min(now - this.ranAt, AT_A_TIME) // While his computer sleeps he owes nothing.
    this.ranAt = now
  }
  hasSaid(frame: number): void {
    this.said = Math.max(this.said, frame)
    this.unsaid = 0
  }
  /** He plays on, and for so long he has said no sum of what his engine has come to: nobody knows whether he still has the game of the others. */
  get isSilent(): boolean {
    return this.unsaid > SILENT && this.ran - this.said > OWED
  }
  /** What he says of his line. */
  loses(isMissing: boolean, more: number): void {
    for (const stream of [this.letters, this.frames]) {
      if (!stream) continue
      stream.more = more
      if (isMissing) stream.restart()
    }
    if (isMissing) this.sentAt = -Infinity
  }
  tell(letter: DownLetter): void {
    this.tellBytes(toBytes(downLetter, letter))
  }
  tellBytes(letter: Uint8Array): void {
    this.letters.store.block(letter)
  }
  /** Too much waits for him already. Whoever tells him something asks this first, or the relay's memory fills up for somebody who hears nothing. */
  get isFull(): boolean {
    return this.letters.waiting >= WAITING
  }
  /** The least that he was behind in the last seconds, in frames. A machine that has only stumbled comes to 0 again, one that is too slow does not. */
  get behind(): number {
    return Math.min(this.behindNow, this.behindBefore)
  }
  isBehind(frames: number, now: number): void {
    if (now - this.behindSince > 750) {
      this.rate = (this.ran - this.ranBefore) * 1000 / (now - this.behindSince)
      this.ranBefore = this.ran
      this.behindBefore = this.behindNow
      this.behindNow = frames
      this.behindSince = now
    } else this.behindNow = Math.min(this.behindNow, frames)
  }
  maySend(now: number): boolean {
    this.budget = Math.min(BURST, this.budget + (now - this.budgetAt) * RATE / 1000)
    this.budgetAt = now
    return this.budget > 0
  }
  pay(cost: number): void {
    this.budget -= cost
  }
}
