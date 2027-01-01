// The program of somebody who hosts games for others: the page, the rooms, and a window that shows the link. tools/host.ts builds it, and start files for each system start it.
//
//   node host.mjs [ADDRESS] [--port 8080] [--no-page] [--no-list]
//
// ADDRESS: where others find this machine already, by a tunnel or a web server. --no-page: does not open the page in a browser.
// --no-list: nobody finds a room here without its link, and ONLINE in the game's menu stays grey

import { setFlagsFromString } from 'node:v8'
import { isMainThread, workerData } from 'node:worker_threads'
import { keepFaults } from './faults.ts'
import { type GamesOptions, handOutGames } from './games.ts'
import { playForAll, type PlaysOptions } from './plays.ts'
import { type HostOptions, serve } from './server.ts'
import { GUARD, guardTunnel } from './tunnel.ts'
import { showWindow } from './window.ts'

export type Work = { kind: 'rooms' } & HostOptions | { kind: 'games' } & GamesOptions | { kind: 'plays' } & PlaysOptions | { kind: 'helps' }

// Else the program that plays matches ends this one without a word, some minutes after its beginning: docs/rust.md, "V8".
if (isMainThread) setFlagsFromString('--no-wasm-loop-unrolling')

const work = workerData as Work
const [word, ...words] = process.argv.slice(2)
if (isMainThread && word === GUARD) guardTunnel(words[0]!, words[1]!, Number(words[2]))
else if (isMainThread) await showWindow(new URL(import.meta.url))
else if (work.kind === 'rooms') serve(import.meta.dirname, work)
else if (work.kind === 'plays') playForAll(import.meta.dirname, work, new URL(import.meta.url))
else if (work.kind === 'helps') {
  keepFaults(import.meta.dirname)
  await import('../rust/node-host-thread.ts')
}
else await handOutGames(import.meta.dirname, work)
