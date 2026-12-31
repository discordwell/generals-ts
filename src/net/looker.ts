// The page's end of the list of open rooms (listing.ts). Nothing here waits, and somebody has to call `step` all the time.

import { fromBytes, Malformed, toBytes } from './bytes.ts'
import type { Connect, Transport } from './client.ts'
import { downLook, type Listed, LISTING, readListed, upLook } from './listing.ts'

/** Milliseconds between two questions how far away the list is: the first few, and later. */
const FIRST = 300
const LATER = 5000
/** Of so many answers the quickest counts: what this machine was busy with is no distance. */
const TRIPS = 4
/** Without an answer for so long the line is gone, and so are the rooms that it has shown. */
const LOST = 15_000
const RETRY = 500
const LONGEST_RETRY = 10_000

export class Looker {
  /** By their codes. Another object after each change. */
  rooms: ReadonlyMap<string, Listed> = new Map()
  /** Milliseconds to the relay and back, or null. All rooms of a relay are as far away as this. */
  distance: number | null = null
  /** There is no list for a page as old as this one, or for so many. */
  closed: 'version' | 'busy' | null = null

  private readonly connect: Connect
  private readonly now: () => number
  private line: Transport | null = null
  private isOpen = false
  private comesAt: number = -Infinity
  private retry: number = RETRY
  private heardAt: number = 0
  private asked: { id: number; at: number; isAnswered: boolean } = { id: 0, at: -Infinity, isAnswered: false }
  private trips: number[] = []
  private isOver = false

  constructor(connect: Connect, now = (): number => performance.now()) {
    this.connect = connect
    this.now = now
    this.step()
  }
  step(): void {
    const now = this.now()
    if (this.isOver) return
    if (!this.line) return now >= this.comesAt ? this.open(now) : undefined
    if (now - this.heardAt > LOST) return this.lost(now)
    if (this.isOpen && now - this.asked.at >= (this.asked.isAnswered && this.trips.length < TRIPS ? FIRST : LATER)) this.ask(now)
  }
  /** Nobody looks any more. */
  end(): void {
    const { line } = this
    this.isOver = true
    this.line = null
    line?.close()
  }

  private open(now: number): void {
    this.isOpen = false
    this.heardAt = now
    this.trips = []
    // What an old line still says is not heard.
    const line: Transport = this.connect({
      opened: () => {
        if (this.line !== line) return
        this.isOpen = true
        this.ask(this.now())
      },
      packet: bytes => this.line === line && this.receive(bytes),
      closed: () => this.line === line && this.lost(this.now()),
    })
    this.line = line
  }
  private lost(now: number): void {
    const { line } = this
    this.line = null
    line?.close()
    this.rooms = new Map()
    this.distance = null
    // When a relay starts anew, all who look do not come at the same moment.
    this.comesAt = now + this.retry * (0.5 + Math.random())
    this.retry = Math.min(this.retry * 2, LONGEST_RETRY)
  }
  private ask(now: number): void {
    this.asked = { id: this.asked.id + 1, at: now, isAnswered: false }
    this.line!.send(toBytes(upLook, { version: LISTING, id: this.asked.id }))
  }
  private receive(bytes: Uint8Array): void {
    const now = this.now()
    this.heardAt = now
    this.retry = RETRY
    try {
      const { closed, pong, news } = fromBytes(downLook, bytes)
      if (closed) {
        this.closed = closed
        return this.end()
      }
      if (pong === this.asked.id) {
        this.asked.isAnswered = true
        this.trips = [now - this.asked.at, ...this.trips].slice(0, TRIPS)
        this.distance = Math.min(...this.trips)
      }
      if (!news) return
      const rooms = new Map(news.isAll ? [] : this.rooms)
      for (const code of news.gone) rooms.delete(code)
      for (const room of news.rooms.map(readListed)) rooms.set(room.code, room)
      this.rooms = rooms
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      this.lost(now)
    }
  }
}
