// What src/host/machine.ts needs of Node: then a program without a page plays a match for its room, with the same WebAssembly as the page of a player.

import { Worker as NodeWorker } from 'node:worker_threads'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import { nodeFolder, withMaps } from '../../judge/disk.ts'
import type { DiskFolder } from '../../src/engine/disk.ts'
import { type Around, helpersFor } from '../../src/host/machine.ts'
import { pageFunctions } from '../../src/rust/functions.ts'
import { type Helper, load } from '../../src/rust/program.ts'

/** What each of its threads reads: the folder of the game that is played, that of Generals beside Zero Hour, and one with more maps, or '' */
export interface Shared { folders: string[]; maps: string }
export const sharedFolders = ({ folders, maps }: Shared): DiskFolder[] => folders.map((folder, i) => (i === 0 && maps !== '' ? withMaps(nodeFolder(folder), nodeFolder(maps)) : nodeFolder(folder)))

const script = (): NodeWorker => new NodeWorker(new URL('node-host-thread.ts', import.meta.url))
function helper(begin: () => NodeWorker): Helper {
  const worker = begin()
  return {
    send: message => worker.postMessage(message),
    onMessage(hear) {
      worker.on('message', hear)
      worker.on('error', error => hear({ kind: 'failed', error: String(error) }))
    },
    end: () => void worker.terminate(),
  }
}
/** `address`: that of the relay, as ws://HOST. `begin`: another thread of node-host-thread.ts, for whoever has it in one file with the rest. */
export const aroundInNode = (address: string, module: WebAssembly.Module, share: Shared, threads: number, say: (what: string) => void = console.log, begin = script): Around => ({
  connect: name => new WebSocket(`${address}/host/${name}`),
  load: (_map, said, failed) => load(module, { words: ['host'], print: (line, isError) => (isError ? console.error : console.log)(line) }, Array.from({ length: helpersFor(threads) }, () => helper(begin)), {
    share, functions: memory => pageFunctions(sharedFolders(share), memory, said), onSaid: letter => said(letter as Parameters<typeof said>[0]), onFailed: failed,
  }),
  pack: async bytes => promisify(gzip)(bytes, { level: 4 }),
  unpack: async bytes => promisify(gunzip)(bytes),
  say,
})
