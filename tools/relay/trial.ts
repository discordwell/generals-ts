// Whether a page and its relay are fit to be handed out.

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { get } from 'node:http'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { pathToFileURL } from 'node:url'
import { abreast } from '../../src/net/abreast.ts'
import { Client } from '../../src/net/client.ts'

/** Loads the page at this address and its scripts, lets two invented players give orders in a room for five seconds, and begins the worker's script out of `dist`, in this process. */
export async function tryPage(address: string, dist: string): Promise<void> {
  let base = address
  // Not by fetch, whose large answers break off in some versions of Node when the server closes the connection behind them.
  const load = (path: string): Promise<string> => new Promise((resolve, reject) => {
    get(new URL(path, base), response => {
      if (response.statusCode !== 200) reject(new Error(`${path}: ${response.statusCode}`))
      else text(response).then(resolve, reject)
    }).once('error', reject)
  })
  const html = await load('/')
  base = new URL(/<base href="([^"]+)"/.exec(html)![1]!, address).href
  const [, script] = /src="(page-\w+\.js)"/.exec(html) ?? []
  const [worker] = /worker-\w+\.js/.exec(await load(script!)) ?? []
  await load(worker!)
  const { status, stderr } = spawnSync(process.execPath, ['--check', join(dist, script!)], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`${script}: ${stderr}`)

  const now = (): number => performance.now()
  const enter = (code: string): Client => new Client({ connect: abreast(new URL('line', base).href.replace(/^http/, 'ws')), code, token: randomBytes(16), name: '' })
  /** A machine that is busy is no fault of the page. */
  const until = async (what: string, is: () => boolean): Promise<void> => {
    for (const end = now() + 30_000; !is(); await new Promise(resolve => setTimeout(resolve, 5))) {
      for (const player of players) player.step()
      if (now() > end) throw new Error(`no ${what}`)
    }
  }
  let host = enter(''), cameAt = now()
  const players = [host]
  await until('room', () => {
    // A relay that has just begun on a busy machine makes no rooms for a moment.
    if (host.closed && now() - cameAt > 1000) [players[0], cameAt] = [host = enter(''), now()]
    return host.room !== null
  })
  const guest = enter(host.room!.code)
  players.push(guest)
  await until('second player', () => guest.room !== null)
  guest.ready()
  await until('readiness', () => host.room!.seats[1]!.isReady)
  host.tell({ kind: 'start', isWithout: false })
  await until('game', () => players.every(player => player.setup !== null))
  for (const player of players) player.loaded(100)
  // Each writes down what the frames bring, and says a checksum of it.
  const seen = players.map(() => createHash('sha1'))
  let given = 0
  let come = 0
  await until(`frame ${TRIED}`, () => {
    for (const [i, player] of players.entries()) {
      for (let due = player.due(now(), 5); due > 0 && player.progress.ran < TRIED; --due) {
        const frame = player.progress.ran + 1
        for (const entry of player.take(frame)!) {
          seen[i]!.update(`${frame} ${entry.slot} ${'bytes' in entry ? entry.bytes : entry.change}\n`)
          if (i === 0) come += 1
        }
        player.ran(frame, frame % 50 === 0 ? seen[i]!.copy().digest().readUInt32LE() : null)
        if (frame % 10 !== i || frame > TRIED - 50) continue
        player.send(randomBytes(20 + frame))
        given += 1
      }
    }
    return players.every(player => player.progress.ran === TRIED)
  })
  const [a, b] = seen.map(hash => hash.digest('hex'))
  if (a !== b || players.some(player => player.events().some(({ kind }) => kind === 'differs'))) throw new Error('the two players have not got the same')
  if (come !== given) throw new Error(`${come} of ${given} orders have come`)

  // The worker's script has the whole engine in it, and a wrong order of its files shows only when it begins. Without WebGL it says that it cannot draw, and waits.
  Object.assign(globalThis, { self: globalThis, location: new URL(worker!, base), addEventListener() {}, postMessage() {}, OffscreenCanvas: class { getContext(): null { return null } } })
  await import(pathToFileURL(join(dist, worker!)).href)
}
/** Five seconds. */
const TRIED = 150
