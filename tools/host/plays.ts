// The download plays a match for all on the computer of the host (docs/hosted.md): with the program that a player's page has for it too (src/host/machine.ts), in threads beside that of the rooms. So it goes on when the host loads his page
// again, and nobody has to install anything. To the relay, which is in the same process, it is a page like any other that can play, and belongs to every room here (Pages.own).

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { parentPort, Worker } from 'node:worker_threads'
import type { PageMap } from '../../src/browser/page/pagemaps.ts'
import { HostMachine } from '../../src/host/machine.ts'
import { aroundInNode, type Shared } from '../rust/node-host.ts'
import { keepFaults } from './faults.ts'

export interface PlaysOptions {
  /** That of the relay, as ws://HOST:PORT/SIGN */
  relay: string
  /** By it the relay knows this program: 32 hexadecimal digits. */
  own: string
  /** Of Zero Hour, of Generals beside it, and where ours maps lie */
  share: Shared
  /** The file with the WebAssembly */
  program: string
}
/** What stands in the folder of the program for it, or null: a download from before had none. */
export function programOf(folder: string): string | null {
  const [name] = readdirSync(join(folder, 'page')).filter(name => /^threads-\w+\.wasm$/.test(name))
  return name === undefined ? null : join(folder, 'page', name)
}
/** The maps that come with the page, as folders of a game: beside its scripts each file has an address in the place of its name. */
export function mapsIn(folder: string): string {
  const page = join(folder, 'page'), maps = join(folder, 'maps'), list = join(page, 'maps.json')
  for (const { name, files } of existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) as PageMap[] : []) {
    mkdirSync(join(maps, name), { recursive: true })
    for (const { name: file, address } of files) cpSync(join(page, address), join(maps, name, file))
  }
  return existsSync(maps) ? maps : ''
}

/** In these rooms somebody is. Said when it is otherwise. */
export interface ToPlays { codes: string[] }

/** The page of the host runs here too, and whatever else he has open. */
const threads = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)))

export function playForAll(folder: string, { relay, own, share, program }: PlaysOptions, script: URL): void {
  keepFaults(folder)
  const token = new Uint8Array(Buffer.from(own, 'hex')), rooms = new Map<string, HostMachine>()
  let compiled: WebAssembly.Module | null = null
  /** Read and compiled with the first match that this program plays: on most evenings there is none. */
  const module = (): WebAssembly.Module => compiled ??= new WebAssembly.Module(readFileSync(program))
  let codes: string[] = []
  const offer = (): void => {
    // One match at a time, as any machine: the computer is that of somebody who plays too.
    const [playing] = [...rooms].find(([, { match }]) => match !== '') ?? [], wanted = playing === undefined ? codes : [playing]
    for (const [code, machine] of rooms) if (!wanted.includes(code)) {
      rooms.delete(code)
      machine.close()
    }
    for (const code of wanted) if (!rooms.has(code)) rooms.set(code, new HostMachine(aroundInNode(relay, module, share, threads, undefined, () => new Worker(script, { workerData: { kind: 'helps' } })), { code, token, threads, loads: 0 }))
  }
  parentPort!.on('message', (message: ToPlays) => {
    ;({ codes } = message)
    offer()
  })
  // Behind a match the other rooms have it again.
  setInterval(offer, 1000)
  // A fault with one match must not end the others.
  process.on('uncaughtException', console.error)
}
