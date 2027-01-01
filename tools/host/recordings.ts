// A recording of each game that is played here, in a folder beside the start files. The players' pages write them (src/browser/page/recording.ts), and all of one game show the same, so the longest stays.

import { createReadStream } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { createGzip, gunzip } from 'node:zlib'
import type { Relay } from '../../src/net/relay.ts'

/** A recording in the folder. */
interface Kept { file: string; frames: number; bytes: number }
interface Game {
  began: string
  players: string[]
  /** Of those who play or watch it. Nobody else has a recording of it. */
  seats: Set<string>
  /** In a room whose link the host has given away, and not in one that somebody has made for himself. */
  isOfHost: boolean
  /** So many seconds of it have been played. */
  seconds: number
  /** What the host's own page has sent. Nobody else can put another one in its place. */
  own: Kept | null
  others: Kept | null
  /** How many frames somebody has said that his has, and how often he has sent one. */
  said: Map<string, { frames: number; times: number }>
  /** Those that come now: so many frames they have. */
  coming: { frames: number }[]
}

const LARGEST = 32 << 20
const LARGEST_PACKED = 8 << 20
/** What unpacks to more than so many times its size is no recording. */
const PACKED = 30
/** Somebody who is let in could play as many games as he likes. In all together, in bytes. Rooms that players have made for themselves get half of it at most, so that there is always a place for the host's. */
const MOST = 1000
const ROOM = 2 * 2 ** 30
/** So many of one game come at once, and of all: each waits in memory until it is there. Shorter ones do not count against a longer one, and the host's own page need not wait for anybody. */
const AT_ONCE = 3
const AT_ONCE_IN_ALL = 16
/** So often somebody sends one of the same game: when it is decided, when it ends, and again when his page was loaded anew. */
const TIMES = 8
/** Of a name: systems take 255 bytes, and Windows wants the folders before it and the name in 260 letters. */
const LETTERS = 150
const BYTES = 230
/** What is shorter was only tried. */
const SHORTEST = 30 * 30
/** A second of a game has so many frames at most, and the relay may be so many seconds behind a page. */
const STEPS = 60
const AHEAD = 10
/** One of another player counts beside the host's own when it is so much longer: the host has left before the end. */
const LONGER = 5 * STEPS

const two = (part: number): string => String(part).padStart(2, '0')
function clock(now: Date): string {
  const [day, time] = [[now.getMonth() + 1, now.getDate()], [now.getHours(), now.getMinutes()]].map(parts => parts.map(two)) as [string[], string[]]
  return `${now.getFullYear()}-${day.join('-')} ${time.join('.')}`
}

export class Recordings {
  private readonly folder: string
  private readonly relay: Relay
  private readonly say: (count: number) => void
  private readonly games = new Map<string, Game>()
  private readonly fetching = new Set<string>()
  /** One after the other is unpacked and written. */
  private turn: Promise<unknown> = Promise.resolve()

  /** `say` hears how many there are. */
  constructor(folder: string, relay: Relay, say: (count: number) => void) {
    this.folder = folder
    this.relay = relay
    this.say = say
  }

  /** Every second. Who has played is known only as long as the game runs. */
  look(): void {
    for (const { code, phase, game, players, seconds } of this.relay.list) {
      if (phase === 'room') continue
      const key = `${code}/${game}`
      if (!this.games.has(key)) {
        const isOfHost = this.relay.codes.includes(code)
        if (this.of(isOfHost).length >= this.shareOf(isOfHost, MOST)) continue
        this.games.set(key, { began: clock(new Date(Date.now() - seconds * 1000)), players, seats: new Set(), isOfHost, seconds, own: null, others: null, said: new Map(), coming: [] })
      }
      const known = this.games.get(key)!
      known.seconds = Math.max(known.seconds, seconds)
      for (const token of this.relay.tokensOf(code)) known.seats.add(token)
    }
  }
  /** Those with which a game of this kind has to share. */
  private of(isOfHost: boolean): Game[] {
    return [...this.games.values()].filter(game => isOfHost || !game.isOfHost)
  }
  private kept(isOfHost: boolean): Kept[] {
    return this.of(isOfHost).flatMap(({ own, others }) => [own, others]).filter(kept => kept !== null)
  }
  private shareOf(isOfHost: boolean, all: number): number { return isOfHost ? all : all / 2 }
  /** The longest that there is. */
  private best({ own, others }: Game): Kept | null { return others && others.frames > (own ? own.frames + LONGER : 0) ? others : own }

  private isWanted(game: Game, frames: number, isHere: boolean): boolean {
    const { seconds, own, others } = game
    if (!(frames >= SHORTEST && frames <= (seconds + AHEAD) * STEPS)) return false
    return isHere ? frames > (own?.frames ?? 0) : frames > Math.max(others?.frames ?? 0, own ? own.frames + LONGER : 0)
  }
  private hasRoom({ coming, isOfHost }: Game, said: { frames: number; times: number }, isHere: boolean): boolean {
    if (isHere || said.times >= TIMES) return isHere
    const inAll = this.of(isOfHost).reduce((sum, { coming }) => sum + coming.length, 0)
    return coming.filter(({ frames }) => frames >= said.frames).length < AT_ONCE && inAll < this.shareOf(isOfHost, AT_ONCE_IN_ALL)
  }
  /** When it began, who has won and who else played, in letters that every system takes. Of many players only as many as have room. */
  private nameOf(game: Game, winners: readonly string[], old: Kept | null): string {
    const taken = new Set(this.kept(true).filter(kept => kept !== old).map(({ file }) => file.toLowerCase()))
    const hasWon = (player: string): boolean => winners.includes(player)
    const players = game.players.toSorted((a, b) => Number(hasWon(b)) - Number(hasWon(a))).map(player => (player + (hasWon(player) ? ' (won)' : '')).replace(/[<>:"/\\|?*\p{C}]/gu, '_'))
    const nameWith = (count: number): string => `${game.began} ${players.slice(0, count).join(', ')}${count < players.length ? ` +${players.length - count}` : ''}`
    let count = players.length
    while (nameWith(count).length > LETTERS || Buffer.byteLength(nameWith(count)) > BYTES) --count
    const name = nameWith(count)
    for (let count = 1; ; ++count) {
      const file = `${name}${count > 1 ? ` ${count}` : ''}.rep`
      if (!taken.has(file.toLowerCase())) return file
    }
  }

  /** `path` is what stands behind recording/ in the address. `isHere`: it comes from the browser of whoever hosts. */
  async answer(path: string, request: IncomingMessage, response: ServerResponse, isHere = false): Promise<void> {
    const [key = '', frames] = path.split('?frames=')
    const game = this.games.get(key), seat = String(request.headers.seat)
    const answer = (status: number): void => void response.writeHead(status, { 'cache-control': 'no-store', connection: 'close' }).end()
    if (!game?.seats.has(seat)) return answer(404)
    if (request.method === 'GET' && frames === undefined) {
      // For somebody who came in the middle, and has seen only the end.
      const kept = this.best(game)
      if (!kept) return answer(204)
      if (this.fetching.has(seat)) return answer(429)
      this.fetching.add(seat)
      response.writeHead(200, { 'content-type': 'application/gzip', 'cache-control': 'no-store', connection: 'close' })
      return pipeline(createReadStream(join(this.folder, kept.file)), createGzip(), response).finally(() => this.fetching.delete(seat))
    }
    const said = game.said.get(seat) ?? { frames: 0, times: 0 }
    game.said.set(seat, said)
    if (request.method === 'GET') {
      said.frames = Number(frames)
      return answer(this.isWanted(game, said.frames, isHere) && this.hasRoom(game, said, isHere) ? 200 : 204)
    }
    if (request.method !== 'POST') return answer(405)
    if (!this.hasRoom(game, said, isHere)) return answer(204)
    said.times += 1
    const coming = { frames: said.frames }
    game.coming.push(coming)
    try {
      const pieces: Buffer[] = []
      let size = 0
      for await (const piece of request as AsyncIterable<Buffer>) {
        pieces.push(piece)
        if ((size += piece.length) > LARGEST_PACKED) return answer(413)
      }
      const winners = decodeURIComponent(String(request.headers.winners ?? '')).split('\n')
      await (this.turn = this.turn.catch(() => {}).then(() => this.keep(game, Buffer.concat(pieces.splice(0)), winners, isHere)))
      answer(204)
    } finally {
      game.coming.splice(game.coming.indexOf(coming), 1)
    }
  }
  private async keep(game: Game, packed: Buffer, winners: readonly string[], isHere: boolean): Promise<void> {
    const recording = await promisify(gunzip)(packed, { maxOutputLength: Math.min(LARGEST, packed.length * PACKED) })
    const frames = recording.subarray(0, 6).toString('latin1') === 'GENREP' ? recording.readUInt32LE(14) : 0
    const whose = isHere ? 'own' : 'others', old = game[whose], hadNone = !this.best(game)
    const used = this.kept(game.isOfHost).reduce((sum, { bytes }) => sum + bytes, recording.length - (old?.bytes ?? 0))
    if (!this.isWanted(game, frames, isHere) || used > this.shareOf(game.isOfHost, ROOM)) return
    const file = this.nameOf(game, winners, old)
    await mkdir(this.folder, { recursive: true })
    await writeFile(join(this.folder, `${file}.new`), recording)
    await rename(join(this.folder, `${file}.new`), join(this.folder, file))
    game[whose] = { file, frames, bytes: recording.length }
    if (old && old.file !== file) await rm(join(this.folder, old.file), { force: true })
    if (game.others && this.best(game) !== game.others) {
      await rm(join(this.folder, game.others.file), { force: true })
      game.others = null
    }
    if (hadNone) this.say([...this.games.values()].filter(game => this.best(game)).length)
  }
}
