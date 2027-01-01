// A recording of each game that is played here, in a folder beside the start files. The players' pages write them (src/browser/page/recording.ts), and all of one game show the same, so the longest stays.

import { createReadStream, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { createGzip, gunzip } from 'node:zlib'
import type { Relay } from '../../src/net/relay.ts'

interface Game {
  began: string
  players: string[]
  /** Of those who play or watch it. Nobody else has a recording of it. */
  seats: Set<string>
  /** The recording that is there. */
  file: string
  frames: number
}

const LARGEST = 32 << 20
const LARGEST_PACKED = 8 << 20
/** Somebody who is let in could play as many games as he likes. In all together, in bytes. */
const MOST = 1000
const ROOM = 2 * 2 ** 30
/** Of a name: systems take 255 bytes, and Windows wants the folders before it and the name in 260 letters. */
const LETTERS = 150
const BYTES = 230
/** What is shorter was only tried. */
const SHORTEST = 30 * 30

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
  private bytes: number = 0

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
      if (!this.games.has(key) && this.games.size < MOST) this.games.set(key, { began: clock(new Date(Date.now() - seconds * 1000)), players, seats: new Set(), file: '', frames: 0 })
      for (const token of this.relay.tokensOf(code)) this.games.get(key)?.seats.add(token)
    }
  }
  /** When it began, who has won and who else played, in letters that every system takes. Of many players only as many as have room. */
  private nameOf(game: Game, winners: readonly string[]): string {
    const others = new Set([...this.games.values()].filter(other => other !== game).map(({ file }) => file.toLowerCase()))
    const hasWon = (player: string): boolean => winners.includes(player)
    const players = game.players.toSorted((a, b) => Number(hasWon(b)) - Number(hasWon(a))).map(player => (player + (hasWon(player) ? ' (won)' : '')).replace(/[<>:"/\\|?*\p{C}]/gu, '_'))
    const nameWith = (count: number): string => `${game.began} ${players.slice(0, count).join(', ')}${count < players.length ? ` +${players.length - count}` : ''}`
    let count = players.length
    while (nameWith(count).length > LETTERS || Buffer.byteLength(nameWith(count)) > BYTES) --count
    const name = nameWith(count)
    for (let count = 1; ; ++count) {
      const file = `${name}${count > 1 ? ` ${count}` : ''}.rep`
      if (!others.has(file.toLowerCase())) return file
    }
  }

  /** `path` is what stands behind recording/ in the address. */
  async answer(path: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const [key = '', frames] = path.split('?frames=')
    const game = this.games.get(key)
    const answer = (status: number): void => void response.writeHead(status, { 'cache-control': 'no-store', connection: 'close' }).end()
    if (!game?.seats.has(String(request.headers.seat))) return answer(404)
    if (request.method === 'GET' && frames === undefined) {
      // For somebody who came in the middle, and has seen only the end.
      if (game.frames === 0) return answer(204)
      response.writeHead(200, { 'content-type': 'application/gzip', 'cache-control': 'no-store', connection: 'close' })
      return pipeline(createReadStream(join(this.folder, game.file)), createGzip(), response)
    }
    if (request.method === 'GET') return answer(Number(frames) >= SHORTEST && Number(frames) > game.frames ? 200 : 204)
    const pieces: Buffer[] = []
    let size = 0
    for await (const piece of request as AsyncIterable<Buffer>) {
      pieces.push(piece)
      if ((size += piece.length) > LARGEST_PACKED) return answer(413)
    }
    const recording = await promisify(gunzip)(Buffer.concat(pieces), { maxOutputLength: LARGEST })
    const length = recording.subarray(0, 6).toString('latin1') === 'GENREP' ? recording.readUInt32LE(14) : 0
    this.bytes += recording.length
    if (length < SHORTEST || length <= game.frames || this.bytes > ROOM) return answer(204)
    const isFirst = game.frames === 0
    const old = game.file
    game.file = this.nameOf(game, decodeURIComponent(String(request.headers.winners ?? '')).split('\n'))
    mkdirSync(this.folder, { recursive: true })
    writeFileSync(join(this.folder, `${game.file}.new`), recording)
    renameSync(join(this.folder, `${game.file}.new`), join(this.folder, game.file))
    game.frames = length
    if (old !== '' && old !== game.file) rmSync(join(this.folder, old), { force: true })
    if (isFirst) this.say([...this.games.values()].filter(({ frames }) => frames > 0).length)
    answer(204)
  }
}
