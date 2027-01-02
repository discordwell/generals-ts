// The line to the host of the match, as the engine and its windows know a line (src/net/line.ts): so a game that is only shown here is a game over a network for them like any other.

import { GameMessage_Type, GameMessageArgumentDataType, orderFromBytes, orderToBytes, type GameMessage } from '../engine/all.ts'
import type { HostedLine, HostedPlayer, HostedScore, News } from '../net/hosted.ts'
import type { FrameEntry, Line, LineEvent } from '../net/line.ts'
import { cleanLine } from '../net/words.ts'
import { type Letters, WATCHER } from './letters.ts'

const T = GameMessage_Type
/** What these change only this page shows: they count at once. */
const AT_ONCE: ReadonlySet<GameMessage_Type> = new Set([T.MSG_CREATE_SELECTED_GROUP, T.MSG_CREATE_SELECTED_GROUP_NO_SOUND, T.MSG_REMOVE_FROM_SELECTED_GROUP, T.MSG_DESTROY_SELECTED_GROUP])
/** The host says himself how his units shall answer, and hears each second of it otherwise. */
const isAtOnce = (type: GameMessage_Type): boolean => AT_ONCE.has(type) || (type >= T.MSG_CREATE_TEAM0 && type <= T.MSG_ADD_TEAM9)

/** Whose letters come: the player's in the engine */
export const readerOf = ({ me, players }: Pick<Extract<News, { kind: 'setup' }>, 'me' | 'players'>): number => players.find(({ slot }) => slot === me)?.index ?? WATCHER

export type SeatNow = Extract<News, { kind: 'seat' }>['is']

interface Given { bytes: Uint8Array; block: number }

export class GuestLine implements Line {
  readonly slot: number
  private readonly hosted: HostedLine
  private readonly letters: Letters
  /** The name that the host has given to the thing with this number, or -1. */
  private readonly nameOf: (id: number) => number
  private given: Given[] = []
  private told: LineEvent[] = []
  private readonly names: Map<number, string>
  private readonly seats = new Map<number, SeatNow>()
  /** What the score is in the end. */
  over: Extract<News, { kind: 'over' }> | null = null
  onLeave: () => void = () => {}
  onName: (slot: number, name: string) => void = () => {}
  /** What the army of this player has done, when he is out. */
  onScore: (score: HostedScore) => void = () => {}
  /** Said once more: whoever has lost may know what chance has made of the others. */
  onPlayers: (players: readonly HostedPlayer[]) => void = () => {}
  /** Why the clock of the match stands, for whom and how many more, and until when at most: 0 when nobody knows. */
  stands: { why: 'pause' | Exclude<Extract<News, { kind: 'waits' }>['why'], 'nobody'>; name: string; more: number; until: number } | null = null
  /** For whom it stands still, since when and until when at most, and how many of so many others want to go on without him */
  away: readonly { slot: number; isHere: boolean; since: number; until: number; votes: number }[] = []
  others = 0
  private readonly voted = new Set<number>()
  /** Somebody is here, gone or out, or a computer plays for him, and it was otherwise before. */
  onSeat: (slot: number, is: SeatNow, was: SeatNow) => void = () => {}

  constructor(slot: number, hosted: HostedLine, letters: Letters, nameOf: (id: number) => number, names: Map<number, string>) {
    this.slot = slot
    this.hosted = hosted
    this.letters = letters
    this.nameOf = nameOf
    this.names = names
  }

  /** In each round: hears and answers. */
  step(now: number): void {
    this.hosted.step(now)
    // For whom the letters are comes first: whoever has lost gets those of somebody who watches.
    for (const news of this.hosted.takeNews()) this.hear(news, now)
    for (const letter of this.hosted.letters()) this.letters.read(letter, now)
  }
  private hear(news: News, now: number): void {
    switch (news.kind) {
      case 'chat': {
        // In a room the relay cleans what strangers write. This has not come by it.
        const text = cleanLine(news.text, news.text.length)
        if (text) this.told.push({ kind: 'chat', slot: news.slot, name: news.name || (this.names.get(news.slot) ?? ''), text })
        break
      }
      case 'pause':
        this.told.push(news.is ? { kind: 'held', reason: 'pause', slots: [] } : { kind: 'goes on' })
        this.stands = news.is ? { why: 'pause', name: news.name, more: 0, until: news.seconds > 0 ? now + 1000 * news.seconds : 0 } : null
        break
      case 'waits':
        this.stands = news.why === 'nobody' ? null : { why: news.why, name: news.name, more: news.more, until: news.seconds > 0 ? now + 1000 * news.seconds : 0 }
        break
      case 'away': {
        const before = new Map(this.away.map(({ slot, since }) => [slot, since]))
        this.away = news.all.map(({ slot, isHere, seconds, votes }) => ({ slot, isHere, since: before.get(slot) ?? now, until: now + 1000 * seconds, votes }))
        this.others = news.others
        for (const slot of this.voted) if (!this.away.some(other => other.slot === slot)) this.voted.delete(slot)
        break
      }
      case 'name':
        this.names.set(news.slot, news.name)
        this.onName(news.slot, news.name)
        break
      case 'seat': {
        // At the beginning all come, and nobody comes back.
        const was = this.seats.get(news.slot) ?? 'here'
        this.seats.set(news.slot, news.is)
        if (was !== news.is) this.onSeat(news.slot, news.is, was)
        break
      }
      case 'score':
        this.onScore(news.score)
        break
      case 'over':
        this.over = news
        this.letters.isOver = true
        break
      case 'setup':
        // Whether the clock stands comes behind it once more. Another machine that goes on with the match knows of no pause, and what has gone back has none.
        if (this.stands?.why === 'pause') this.told.push({ kind: 'goes on' })
        this.stands = null
        this.away = []
        this.letters.player = readerOf(news)
        this.onPlayers(news.players)
        break
    }
  }

  take(_frame: number): readonly FrameEntry[] | null {
    // As long as the clock waits at the beginning the loading screen stays, as in every room: else whoever has loaded sooner looks at a game that stands still.
    if (!this.letters.isReady || this.letters.ran === 0 && this.stands?.why === 'loading') return null
    const { heard } = this.hosted, back = this.given.filter(({ block }) => block < heard)
    if (back.length > 0) this.given = this.given.filter(({ block }) => block >= heard)
    return back.map(({ bytes }) => ({ slot: this.slot, bytes }))
  }
  due(now: number, most: number): number {
    this.step(now)
    return this.letters.due(now, most)
  }
  wait(now: number): number { return this.letters.wait(now) }
  time(now: number): number { return this.letters.time(now) }
  behind(now: number): number { return this.letters.behind(now) }

  send(...orders: Uint8Array[]): void {
    for (const bytes of orders) {
      const order = orderFromBytes(bytes)
      if (!order) continue
      const isOnlyHere = isAtOnce(order.getType())
      const block = this.hosted.order(this.letters.newest, orderToBytes(this.withNames(order))!)
      this.given.push({ bytes, block: isOnlyHere ? -1 : block })
    }
  }
  /** 1 and the name for each thing, 0 for nobody. */
  private withNames(order: GameMessage): GameMessage {
    for (let i = 0; i < order.getArgumentCount(); i++) {
      if (order.getArgumentDataType(i) === GameMessageArgumentDataType.ARGUMENTDATATYPE_OBJECTID) order.getArgument(i).objectID = 1 + this.nameOf(order.getArgument(i).objectID)
    }
    return order
  }

  ran(): void {}
  loaded(): void {}
  chat(text: string, to: readonly number[] | null): void { this.hosted.say({ kind: 'chat', isForAllies: to !== null && to.length > 0 && to.length < this.names.size, text }) }
  /** The match shall go on without him, for whom it stands still. */
  goOnWithout(slot: number): void {
    this.voted.add(slot)
    this.hosted.say({ kind: 'without', slot })
  }
  hasVoted(slot: number): boolean { return this.voted.has(slot) }
  get isOut(): boolean { return this.seats.get(this.slot) === 'out' }
  askPause(is: boolean): void { this.hosted.say({ kind: 'pause', is }) }
  leave(): void {
    this.hosted.say({ kind: 'leave' })
    this.onLeave()
  }
  events(): LineEvent[] {
    const { told } = this
    this.told = []
    if (this.hosted.closed) told.push({ kind: 'closed', reason: this.hosted.closed })
    return told
  }
  get delay(): number { return this.hosted.roundTrip + this.letters.cushion }
}
