// A match that each page works out goes over to one machine while it runs, and nobody leaves it: when somebody has parted from the others more than once, or is too slow (RelayRoom.goOver). The machine plays it along first, from the last
// state of a page that the relay has kept (saves.ts) and with the frames since then, faster than the clock. When it has come as far, and has said the same as the players, the room closes the last frame of its own, and the machine
// leads from there on. Until then nobody notices anything. docs/multiplayer.md says what becomes of the pages, and rust/host/src/along.rs is the other end.

import { joined } from './bytes.ts'
import { fourBytes, Reader } from './entries.ts'
import type { Game } from './game.ts'
import type { Machines, Purpose } from './machines.ts'

/** So many frames before the clock is as far as the clock: the rest it has before anybody's page has begun to show what it says. */
const NEAR = 15
/** Milliseconds: it is not for this battle when it has not come so far by then. */
const PATIENCE = 120_000
/** Bytes of frames at once */
const AT_ONCE = 1 << 20
/**
 * A state comes from the page of one player, who may have put into it what he likes, and a word says in each frame only the sum of a share of it (SHARES in rust/line/src/game.rs). So many frames behind it the players have said all of it, and as long they have to
 * have been together, and the machine with them: else it would lead the match that one of them has made.
 */
const WHOLE = 140

export class GoesOver {
  private readonly game: Game
  private readonly machines: Machines
  private readonly match: string
  private readonly reader: Reader
  private readonly since: number
  /** So many frames it has been given, of those of the game, and so many it has played. */
  private given: number
  private came = 0
  /** Behind these the players say something else than a word. */
  private readonly asked = new Set<number>()
  /** Behind this frame is the state with which it began, or 0. */
  private readonly from: number
  /** So far it has had what most of the players had. */
  private agreedTo = 0

  /** Null: there is no machine for it. */
  static begin(game: Game, machines: Machines, match: string, purpose: Purpose, settings: string, map: Uint8Array, slots: number, now: number): GoesOver | null {
    const state = game.saves.states.findLast(({ frame }) => !game.spoilt.has(frame) && game.wereTogether(frame, WHOLE)), bytes = state ? game.saves.read(state) : null
    if (!machines.along(match, purpose, settings, map, bytes)) return null
    // Behind its place in the stream comes first the frame whose end it is.
    return state && bytes ? new GoesOver(game, machines, match, new Reader(slots, state.at), state.frame - 1, 1, now) : new GoesOver(game, machines, match, new Reader(slots), 0, 0, now)
  }
  private constructor(game: Game, machines: Machines, match: string, reader: Reader, frame: number, known: number, now: number) {
    this.game = game
    this.machines = machines
    this.match = match
    this.since = now
    this.reader = reader
    this.given = frame
    this.from = frame + known
    this.give(known)
  }
  /** `known`: so many of them it has in its state. */
  private give(known = 0): void {
    const pieces: Uint8Array[] = []
    let size = 0
    const send = (): void => {
      if (size > 0) this.machines.frames(this.match, joined(pieces.splice(0)))
      size = 0
    }
    for (const [i, { entries, giver }] of this.reader.read(this.game.stream).entries()) {
      this.given += 1
      if (giver !== null) this.asked.add(this.given)
      if (i < known) continue
      pieces.push(fourBytes(entries.length), entries)
      size += 4 + entries.length
      if (size > AT_ONCE) send()
    }
    send()
  }
  /** 'lost': the machine is gone, comes to something else than the players, or is too slow. */
  step(now: number): 'plays along' | 'ready' | 'lost' {
    this.give()
    const came = this.machines.cameOf(this.match)
    if (!came || now - this.since > PATIENCE) return 'lost'
    this.came = Math.max(this.came, came.frame)
    for (const { frame, sum } of came.words) {
      const is = this.asked.has(frame) ? null : this.game.isRight(frame, sum)
      if (is === 'none') {
        console.warn(`${this.match}: the machine that plays along differs from the players behind frame ${frame}`)
        if (this.from > 0) this.game.spoilt.add(this.from)
        return 'lost'
      }
      if (is === 'all') this.agreedTo = Math.max(this.agreedTo, frame)
    }
    const hasAgreed = this.from > 0 ? this.agreedTo - this.from >= WHOLE : this.agreedTo > 0
    return hasAgreed && this.game.closed - this.came <= NEAR ? 'ready' : 'plays along'
  }
  /** The last frame is closed: it gets what it has not yet. */
  finish(): void { this.give() }
}
