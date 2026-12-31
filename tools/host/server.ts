// The page and the rooms, in a thread of their own: whoever marks a text in a window of Windows halts the thread that writes there, and no game may stand still for that.

import { join } from 'node:path'
import { parentPort } from 'node:worker_threads'
import type { AddressInfo } from 'node:net'
import type { Relay } from '../../src/net/relay.ts'
import type { RoomNow } from '../../src/net/room.ts'
import { Pictures } from './pictures.ts'
import { Recordings } from './recordings.ts'
import { isFromHere, isNear, NO_LIST, Page, relayServer } from '../relay/server.ts'

export type FromServer =
  /** `code` is that of the room for this evening. */
  | { kind: 'open'; port: number; code: string }
  /** `thin`: the line to the outside is too thin for so many people. */
  | { kind: 'rooms'; rooms: RoomNow[]; thin: Relay['thin'] }
  /** Another room, whose link can be given away. */
  | { kind: 'stands'; code: string }
  /** So many recordings are in the folder. */
  | { kind: 'recordings'; count: number }
  /** Somebody has come from another machine. */
  | { kind: 'visited' }
  | { kind: 'failed'; why: string }
export type ToServer =
  /** The address that is good for the others. */
  | { kind: 'link'; address: string }
  /** Where the browser on this machine gets the game's files. */
  | { kind: 'files'; address: string }
  /** One more room, please. */
  | { kind: 'stand' }

/** All codes and all addresses of files begin with it. */
const SIGN = 'go'
const PORTS = 10

/** What the thread of the window says to this one when it begins. */
export interface HostOptions { port: number; hasList: boolean }

export function serve(folder: string, { port: wanted, hasList }: HostOptions): void {
  const say = (message: FromServer): void => parentPort!.postMessage(message)
  let link = ''
  let isVisited = false
  const RECORDING = `/${SIGN}/recording/`
  const PICTURES = `/${SIGN}/art/`
  const page = new Page(join(folder, 'page'), SIGN, `<meta name="recordings">${hasList ? '' : NO_LIST}`, 'art/'), pictures = new Pictures(join(folder, '../pictures'), page.art)
  const { server, rooms: { relay } } = relayServer(page, { sign: SIGN, isProxied: true, hasList, answer: (request, response) => {
    const isHere = isFromHere(request)
    if (!isHere && !isVisited) say({ kind: 'visited' })
    isVisited ||= !isHere
    if (request.url!.startsWith(RECORDING)) {
      recordings.answer(request.url!.slice(RECORDING.length), request, response).catch(() => response.destroy())
      return true
    }
    if (request.url!.startsWith(PICTURES)) {
      pictures.answer(request.url!.slice(PICTURES.length), isNear(request), response).catch(() => response.destroy())
      return true
    }
    // The host's own page stands at an address that is good for nobody else, and asks for the one behind "Copy link".
    if (!isHere || request.url !== `/${SIGN}/link.txt`) return false
    response.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(link)
    return true
  } })
  // A recording may come over a slow line.
  server.requestTimeout = 120_000
  const recordings = new Recordings(join(folder, '../recordings'), relay, count => say({ kind: 'recordings', count }))
  parentPort!.on('message', (message: ToServer) => {
    if (message.kind === 'link') link = message.address
    else if (message.kind === 'files') page.beside = message.address
    else say({ kind: 'stands', code: relay.stand() })
  })

  let port = wanted
  server.on('error', (error: NodeJS.ErrnoException) => {
    const isTaken = !server.listening && (error.code === 'EADDRINUSE' || error.code === 'EACCES')
    if (isTaken && ++port < wanted + PORTS) server.listen(port)
    else say({ kind: 'failed', why: error.message })
  })
  server.on('listening', () => say({ kind: 'open', port: (server.address() as AddressInfo).port, code: relay.stand() }))
  server.listen(port)

  let said = ''
  setInterval(() => {
    recordings.look()
    const { list: rooms, thin } = relay
    const now = JSON.stringify([rooms, thin])
    if (now !== said) say({ kind: 'rooms', rooms, thin })
    said = now
  }, 1000)
  // A fault with one player must not end the games of all others.
  process.on('uncaughtException', console.error)
}
