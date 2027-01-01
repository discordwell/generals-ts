// The referees of the rooms on this relay: `rust/x run line referee port=8200` on the same machine plays along in each game that all play with the engine in Rust, over a connection for each. src/net/referee.ts says what they are for.

import { mkdirSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { Reader } from '../../src/net/entries.ts'
import { type Referee, REFEREE, type Referees } from '../../src/net/referee.ts'
import type { Store } from '../../src/net/streams.ts'

/** The kinds of messages, both ways: rust/line/src/referee.rs. */
const BEGIN = 0, FRAME = 1, STATE = 2, END = 3, SUM = 4
/** So much may wait for a machine that is too slow before the game goes on without it: some minutes of orders. */
const WAITS = 1 << 22
/** So long it has to say the whole game at the end. */
const LAST_WORDS = 20_000
/** Each works out a whole game, so there is one for each processor of the machine. A relay has up to four processes, which share them. */
const MOST = Math.ceil(availableParallelism() / 4)

const word = (number: number): Uint8Array => new Uint8Array(new Uint32Array([number]).buffer)

class Playing implements Referee {
  private readonly line: Socket
  /** With the code of the room in it, so it stands in no log. */
  private readonly name: string
  /** Where the games are kept, or null. */
  private readonly folder: string | null
  private readonly tell: (line: string) => void
  private readonly reader: Reader
  /** So many frames it has. */
  private frame = 0
  private said: { frame: number; sum: number }[] = []
  /** The frames whose states or sums are on their way, behind which it does not say its word, and the states that are there. */
  private readonly asked: number[] = []
  private readonly states = new Map<number, { sum: number; bytes: Uint8Array }>()
  private heard: Buffer[] = []
  private size = 0
  isGone = false
  winners: readonly number[] | null = null

  constructor(port: number, name: string, settings: string, slots: number, folder: string | null, tell: (line: string) => void) {
    this.name = name
    this.tell = tell
    this.folder = folder
    this.reader = new Reader(slots)
    this.line = connect(port, '127.0.0.1').setNoDelay(true).on('error', () => {}).on('close', () => this.leave('its line has ended')).on('data', bytes => this.hear(bytes))
    this.line.unref()
    this.say(BEGIN, new TextEncoder().encode(settings))
  }
  private leave(why: string): void {
    if (this.isGone) return
    this.isGone = true
    this.tell(`A referee has gone: ${why}`)
    this.line.destroy()
  }
  private say(kind: number, bytes: Uint8Array): void {
    if (this.isGone) return
    this.line.write(Buffer.concat([word(bytes.length + 1), Uint8Array.of(kind), bytes]))
    if (this.line.writableLength > WAITS) this.leave('it is too slow')
  }
  follow(stream: Store): void {
    if (this.isGone) return
    for (const { entries, giver } of this.reader.read(stream)) {
      this.say(FRAME, entries)
      this.frame++
      if (giver === null) continue
      this.asked.push(this.frame)
      this.say(giver === REFEREE ? STATE : SUM, new Uint8Array())
    }
  }
  private hear(bytes: Buffer): void {
    this.heard.push(bytes)
    this.size += bytes.length
    // A state comes in many parts: they are put together once all of it is there.
    for (let length = this.nextLength(); length !== null && this.size >= 4 + length; length = this.nextLength()) {
      const all = Buffer.concat(this.heard)
      this.heard = [all.subarray(4 + length)]
      this.size -= 4 + length
      this.take(all[4]!, all.subarray(5, 4 + length))
    }
  }
  private nextLength(): number | null {
    if (this.size < 4) return null
    if (this.heard[0]!.length < 4) this.heard = [Buffer.concat(this.heard)]
    return this.heard[0]!.readUInt32LE(0)
  }
  private take(kind: number, bytes: Buffer): void {
    if (kind === BEGIN && bytes.length > 0) this.leave(bytes.toString())
    else if (kind === FRAME) {
      for (let at = 0; at < bytes.length; at += 8) {
        const frame = bytes.readUInt32LE(at)
        if (!this.asked.includes(frame)) this.said.push({ frame, sum: bytes.readUInt32LE(at + 4) })
      }
    } else if (kind === STATE || kind === SUM) {
      const frame = this.asked.shift()!, sum = bytes.readUInt32LE(0)
      this.said.push({ frame, sum })
      if (kind === SUM) return
      if (this.states.size > 3) this.states.delete(this.states.keys().next().value!)
      this.states.set(frame, { sum, bytes: Uint8Array.from(bytes.subarray(4)) })
    } else if (kind === END) this.keep(bytes)
  }
  /** The winners by their slots, and the game for `rust/x run line again`. */
  private keep(bytes: Buffer): void {
    const count = bytes[0]!, winners = [...bytes.subarray(1, 1 + count)]
    this.tell(`A game with a referee is over after ${Math.round(this.frame / 30)} seconds, ${count > 0 ? `won by slot ${winners.map(slot => slot + 1).join(', ')}` : 'and nobody has won'}`)
    if (this.folder !== null) {
      mkdirSync(this.folder, { recursive: true })
      writeFileSync(join(this.folder, `${this.name}.game`), bytes.subarray(1 + count))
      writeFileSync(join(this.folder, `${this.name}.json`), JSON.stringify({ winners, seconds: Math.round(this.frame / 30) }))
    }
    this.winners = winners
    this.isGone = true
    this.line.end()
  }
  sums(): readonly { frame: number; sum: number }[] { return this.said.splice(0) }
  state(frame: number): { sum: number; bytes: Uint8Array } | null { return this.states.get(frame) ?? null }
  end(why: 'over' | 'wrong'): void {
    // What was wrong with it is seen in the game that it says.
    if (why === 'wrong') this.tell('A referee has come to something else than all the players of his game.')
    this.say(END, new Uint8Array())
    setTimeout(() => this.leave('it does not come to an end'), LAST_WORDS).unref()
  }
}

export class NativeReferees implements Referees {
  private readonly port: number
  private readonly folder: string | null
  private readonly tell: (line: string) => void
  private readonly most: number
  private playing: Playing[] = []

  /** With `folder` each game is kept there, with who has won. `most`: so many games have one at the same time, and those that begin then have none. */
  constructor(port: number, folder: string | null = null, tell: (line: string) => void = console.log, most = MOST) {
    this.port = port
    this.tell = tell
    this.folder = folder
    this.most = most
  }
  attend(name: string, settings: string, slots: number): Referee | null {
    this.playing = this.playing.filter(({ isGone }) => !isGone)
    if (this.playing.length >= this.most) return null
    const one = new Playing(this.port, name, settings, slots, this.folder, this.tell)
    this.playing.push(one)
    return one
  }
}
