// What src/host/machine.ts needs of Node: then a program without a page plays a match for its room, with the same WebAssembly as the page of a player.

import { Worker as NodeWorker } from 'node:worker_threads'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import { nodeFolder } from '../../judge/disk.ts'
import { type Around, helpersFor } from '../../src/host/machine.ts'
import { pageFunctions } from '../../src/rust/functions.ts'
import { type Helper, load } from '../../src/rust/program.ts'

function helper(): Helper {
  const worker = new NodeWorker(new URL('node-host-thread.ts', import.meta.url))
  return {
    send: message => worker.postMessage(message),
    onMessage(hear) {
      worker.on('message', hear)
      worker.on('error', error => hear({ kind: 'failed', error: String(error) }))
    },
    end: () => void worker.terminate(),
  }
}
/** `address`: that of the relay, as ws://HOST. `folders`: of the game that is played, and of Generals beside Zero Hour. */
export const aroundInNode = (address: string, module: WebAssembly.Module, folders: string[], threads: number, say: (what: string) => void = console.log): Around => ({
  connect: name => new WebSocket(`${address}/host/${name}`),
  load: (_map, said, failed) => load(module, { words: ['host'], print: (line, isError) => (isError ? console.error : console.log)(line) }, Array.from({ length: helpersFor(threads) }, helper), {
    share: folders, functions: memory => pageFunctions(folders.map(nodeFolder), memory, said), onSaid: letter => said(letter as Parameters<typeof said>[0]), onFailed: failed,
  }),
  pack: async bytes => promisify(gzip)(bytes, { level: 4 }),
  unpack: async bytes => promisify(gunzip)(bytes),
  say,
})
