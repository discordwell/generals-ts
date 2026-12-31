// The page and the rooms, in a thread of their own: whoever marks a text in a window of Windows halts the thread that writes there, and no game may stand still for that.

import { join } from 'node:path'
import { parentPort } from 'node:worker_threads'
import type { AddressInfo } from 'node:net'
import type { RoomNow } from '../../src/net/room.ts'
import { isFromHere, Page, relayServer } from '../relay/server.ts'

export type FromServer =
  /** `code` is that of the room for this evening. */
  | { kind: 'open'; port: number; code: string }
  | { kind: 'rooms'; rooms: RoomNow[] }
  /** Somebody has come from another machine. */
  | { kind: 'visited' }
  | { kind: 'failed'; why: string }
/** The address that is good for the others. */
export type ToServer = { kind: 'link'; address: string }

/** All codes and all addresses of files begin with it. */
const SIGN = 'go'
const PORTS = 10

export function serve(folder: string, wanted: number): void {
  const say = (message: FromServer): void => parentPort!.postMessage(message)
  let link = ''
  let isVisited = false
  const { server, rooms: { relay } } = relayServer(new Page(join(folder, 'page'), SIGN), SIGN, true, (request, response) => {
    const isHere = isFromHere(request)
    if (!isHere && !isVisited) say({ kind: 'visited' })
    isVisited ||= !isHere
    // The host's own page stands at an address that is good for nobody else, and asks for the one behind "Copy link".
    if (!isHere || request.url !== `/${SIGN}/link.txt`) return false
    response.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(link)
    return true
  })
  parentPort!.on('message', ({ address }: ToServer) => void (link = address))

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
    const rooms = relay.list
    const now = JSON.stringify(rooms)
    if (now !== said) say({ kind: 'rooms', rooms })
    said = now
  }, 1000)
  // A fault with one player must not end the games of all others.
  process.on('uncaughtException', console.error)
}
