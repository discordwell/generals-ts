// The player's own game files, for the browser on this machine and for nobody else. They have a server of their own, on a port that stands in no link and to which no tunnel and no router leads.
//
// Before it gives anything away all of this has to be right:
// - The connection comes from this machine, by the address of the socket, whatever its headers say.
// - `Host` is this server's own address, so a foreign name that leads here gets nothing.
// - `Origin` is the page of this program, so no other page gets anything.
// - The path has the key. It is new at each start, but behind a crash, when pages may still be open. The page gets it for a ticket, which stands in the address that the program opens and is good for one page.
// A file has the number under which the search has found it. No name comes from whoever asks.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { constants } from 'node:fs'
import { type FileHandle, open } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { pipeline } from 'node:stream'
import type { GameFile, Games } from '../../src/browser/page/folders.ts'
import { realpath } from './search.ts'

const HERE = '127.0.0.1'
const isFromHere = (address = ''): boolean => /^(::ffff:)?127\.|^::1$/.test(address)
const secret = (): string => randomBytes(32).toString('hex')
const isSame = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** The search follows no link. One that has taken the place of a file since then leads out of the folder. */
async function openFound(path: string): Promise<FileHandle> {
  if (await realpath(path) !== path) throw new Error(`${path} is a link now`)
  return open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
}

/** Bytes that are read at once. */
const PIECE = 1 << 20
/** No answer is longer. */
const MOST = 2 ** 31
async function* piecesOf(handle: FileHandle, parts: readonly [start: number, end: number][]): AsyncGenerator<Uint8Array> {
  for (const [start, end] of parts) {
    for (let at = start; at < end;) {
      const { bytesRead, buffer } = await handle.read(Buffer.allocUnsafe(Math.min(PIECE, end - at)), { position: at })
      if (bytesRead === 0) throw new Error('The file has become shorter.')
      yield buffer.subarray(0, bytesRead)
      at += bytesRead
    }
  }
}

/** With it the next start of this program hands out the same files at the same address, so that a page which is still open reads on. It opens the files, so nobody else may read it. */
export interface Kept {
  port: number
  key: string
  /** Names, sizes and order of the files. */
  sum: string
}
const sumOf = (games: Games): string => createHash('sha256').update(JSON.stringify([games.zeroHour, games.generals].map(list => list?.map(({ path, size, time, source }) => [path, size, time, source])))).digest('hex')

export interface Share {
  /** Of this server, without a / at the end. */
  address: string
  /** As the page gets them, with addresses in place of paths on this machine. */
  games: Games
  /** What stands at the end of the page's address, behind the #, so that the page gets the files. `isLasting`: for as many pages as like. */
  ticket(isLasting?: boolean): string
  kept: Kept
  close(): void
}

/** `source` of each file is its path on this machine. `page` is the origin of the page: http://localhost:8080. `last`: the program has ended by a crash or with its window, and pages may still be open. */
export async function shareFiles(found: Games, page: string, last: Kept | null = null): Promise<Share> {
  const sum = sumOf(found)
  const isSameAgain = last !== null && last.sum === sum && /^[0-9a-f]{64}$/.test(last.key)
  const tickets = new Map<string, boolean>()
  const files: GameFile[] = []
  const opened = new Map<GameFile, Promise<FileHandle>>()

  /** Whether the word is a ticket, which it then no longer is. */
  function take(word: string): boolean {
    const ticket = [...tickets.keys()].find(ticket => isSame(ticket, word))
    if (ticket === undefined) return false
    if (!tickets.get(ticket)) tickets.delete(ticket)
    return true
  }

  async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { headers, method, url = '', socket } = request
    const nothing = (): void => void response.writeHead(404, { 'content-length': 0 }).end()
    const begin = (type: string, length: number): ServerResponse => response.writeHead(200, {
      'content-type': type, 'content-length': length, 'access-control-allow-origin': page, 'cache-control': 'no-store', 'cross-origin-resource-policy': 'same-origin', 'x-content-type-options': 'nosniff',
    })
    if (!isFromHere(socket.remoteAddress) || headers.host !== host || headers.origin !== page || method !== 'GET') return nothing()
    // One part of a file or several, one behind the other: 10-20,50-70
    const [, word, number, wanted] = /^\/([0-9a-f]{64})(?:\/(\d+)\?(\d+-\d+(?:,\d+-\d+)*))?$/.exec(url) ?? []
    if (word === undefined) return nothing()
    if (number === undefined) {
      if (!isSame(word, key) && !take(word)) return nothing()
      const body = Buffer.from(JSON.stringify({ key, games }))
      return void begin('application/json', body.length).end(body)
    }
    const file = files[Number(number)]
    const parts = wanted!.split(',').map(part => part.split('-').map(at => Math.min(Number(at), file?.size ?? 0)) as [number, number])
    const length = parts.reduce((sum, [start, end]) => sum + end - start, 0)
    if (!isSame(word, key) || !file || parts.some(([start, end]) => start >= end) || length > MOST) return nothing()
    if (!opened.has(file)) opened.set(file, openFound(file.source as string))
    const handle = await opened.get(file)!.catch(() => null)
    if (!handle) {
      opened.delete(file) // Another program may hold it for a moment.
      return nothing()
    }
    pipeline(piecesOf(handle, parts), begin('application/octet-stream', length), () => {}) // The browser may turn away before the end.
  }

  const server = createServer({ keepAliveTimeout: 3_600_000 }, (request, response) => void answer(request, response).catch(() => response.destroy()))
  const listen = (port: number): Promise<void> => new Promise((resolve, reject) => server.once('error', reject).listen(port, HERE, resolve))
  const isThere = isSameAgain && await listen(last.port).then(() => true, () => false)
  if (!isThere) await listen(0)
  const key = isThere ? last.key : secret()
  const { port } = server.address() as AddressInfo
  const host = `${HERE}:${port}`
  const address = `http://${host}`
  const shown = (list: GameFile[] | null): GameFile[] | null => list?.map(file => ({ ...file, source: `${address}/${key}/${files.push(file) - 1}` })) ?? null
  const games: Games = { zeroHour: shown(found.zeroHour), generals: shown(found.generals) }
  return {
    address, games, kept: { port, key, sum },
    ticket(isLasting = false) {
      const ticket = secret()
      tickets.set(ticket, isLasting)
      return `~${port}.${ticket}`
    },
    close() {
      server.close()
      server.closeAllConnections()
      for (const handle of opened.values()) void handle.then(handle => handle.close(), () => {})
    },
  }
}
