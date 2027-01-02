// The page and the rooms, in a thread of their own: whoever marks a text in a window of Windows halts the thread that writes there, and no game may stand still for that.

import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { parentPort } from 'node:worker_threads'
import type { AddressInfo } from 'node:net'
import type { Relay } from '../../src/net/relay.ts'
import type { RoomNow } from '../../src/net/room.ts'
import { keepFaults } from './faults.ts'
import { Here, SIGN } from './here.ts'
import { Pictures } from './pictures.ts'
import { programOf } from './plays.ts'
import { Recordings } from './recordings.ts'
import { namedMachines } from '../relay/machines.ts'
import { doesOneRun } from '../relay/rooms.ts'
import { HAS_MACHINES, HAS_OWN_MACHINE, isFromHere, isNear, NO_LIST, Page, PAGES_PLAY, relayServer } from '../relay/server.ts'
import { Disk } from '../relay/shelf.ts'

export type FromServer =
  /** `codes`: that of the room for this evening, or those whose links were given away before the program ended in the middle of a game. Then `isBack`: that game goes on. */
  /** `mayPlay`: the program itself can play the matches of its rooms (plays.ts). */
  | { kind: 'open'; port: number; codes: string[]; isBack: boolean; mayPlay: boolean }
  /** So it is, and nobody on this machine has come back to it. */
  | { kind: 'alone' }
  /** Nothing is left of the games that ran. */
  | { kind: 'forgotten' }
  /** `thin`: the line to the outside is too thin for so many people. */
  | { kind: 'rooms'; rooms: RoomNow[]; thin: Relay['thin'] }
  /** Another room, whose link can be given away. */
  | { kind: 'stands'; code: string }
  /** A host has given his room another one, and the old link is dead. */
  | { kind: 'renewed'; old: string; code: string }
  /** So many recordings are in the folder. */
  | { kind: 'recordings'; count: number }
  /** All guests come from one address, whose limits they share. */
  | { kind: 'shared'; why: string }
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
  /** No game shall go on when this program starts again. */
  | { kind: 'forget' }

const PORTS = 10
/** Cloudflare lets 200 through at once, and no single address shall have them all. A player has three. */
const LINES = 120
/** So many milliseconds a page that is still open may take to come back. */
const COMES_BACK = 8000

/** Where running games are kept. A link has the port in it, so they can only go on at the same one. */
export const keptAt = (folder: string, port: number): string => join(folder, 'rooms', String(port))
/** And the matches that the program itself plays for all: plays.ts. */
const playedAt = (folder: string, port: number): string => join(keptAt(folder, port), 'played')

/** What the thread of the window says to this one when it begins. */
export interface HostOptions {
  port: number
  hasList: boolean
  /** That of Here. */
  word: string
  /** By it the relay knows the program's own player of matches: PlaysOptions.own. */
  own: string
}

export function serve(folder: string, { port: wanted, hasList, word, own }: HostOptions): void {
  keepFaults(folder)
  const say = (message: FromServer): void => parentPort!.postMessage(message)
  let link = ''
  let isVisited = false
  const here = new Here(word)
  const RECORDING = `/${SIGN}/recording/`
  const PICTURES = `/${SIGN}/art/`
  // A rented machine may play the matches of this house: docs/hosted.md.
  const machines = namedMachines()
  const page = new Page(join(folder, 'page'), SIGN, `<meta name="recordings">${hasList ? '' : NO_LIST}${machines ? (machines.isHere ? HAS_OWN_MACHINE : HAS_MACHINES) : ''}${doesOneRun() ? PAGES_PLAY : ''}`, 'art/'), pictures = new Pictures(join(folder, '../pictures'), page.art)
  const { server, rooms } = relayServer(page, { sign: SIGN, isProxied: true, linesBehindProxy: LINES, hasList, isHere: here.is, tellShared: why => say({ kind: 'shared', why }), answer: (request, response) => {
    if (here.opens(request, response)) return true
    const isVisit = !isFromHere(request)
    if (isVisit && !isVisited) say({ kind: 'visited' })
    isVisited ||= isVisit
    if (request.url!.startsWith(RECORDING)) {
      recordings.answer(request.url!.slice(RECORDING.length), request, response, here.is(request)).catch(() => response.destroy())
      return true
    }
    if (request.url!.startsWith(PICTURES)) {
      pictures.answer(request.url!.slice(PICTURES.length), isNear(request), response).catch(() => response.destroy())
      return true
    }
    // The host's own page stands at an address that is good for nobody else, and asks for the one behind "Copy link".
    if (isVisit || request.url !== `/${SIGN}/link.txt`) return false
    response.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(link)
    return true
  } })
  const { relay } = rooms
  if (machines) rooms.letPlay(machines)
  // Who hosts can choose that his computer plays for all, and until one machine has every match of more than eight (src/net/runs.ts) that is this program alone.
  const canPlay = programOf(folder) !== null
  if (canPlay || relay.oneRuns) rooms.letPagesPlay(own, !relay.oneRuns)
  relay.onRenewed = (old, code) => say({ kind: 'renewed', old, code })
  // A recording may come over a slow line.
  server.requestTimeout = 120_000
  const recordings = new Recordings(join(folder, '../recordings'), relay, count => say({ kind: 'recordings', count }))
  parentPort!.on('message', (message: ToServer) => {
    if (message.kind === 'link') link = message.address
    else if (message.kind === 'files') page.beside = message.address
    else if (message.kind === 'forget') {
      disk?.clear()
      rmSync(playedAt(folder, port), { recursive: true, force: true })
      say({ kind: 'forgotten' })
    } else say({ kind: 'stands', code: relay.stand() })
  })

  let port = wanted
  let disk: Disk | null = null
  server.on('error', (error: NodeJS.ErrnoException) => {
    const isTaken = !server.listening && (error.code === 'EADDRINUSE' || error.code === 'EACCES')
    if (isTaken && ++port < wanted + PORTS) server.listen(port)
    else say({ kind: 'failed', why: error.message })
  })
  server.on('listening', () => {
    const { port } = server.address() as AddressInfo
    disk = new Disk(keptAt(folder, port))
    const isBack = rooms.keepIn(disk, playedAt(folder, port)) > 0
    const { codes } = relay
    say({ kind: 'open', port, codes: codes.length > 0 ? codes : [relay.stand()], isBack, mayPlay: canPlay })
    if (isBack) setTimeout(() => relay.isOwnerHere || say({ kind: 'alone' }), COMES_BACK)
  })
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
