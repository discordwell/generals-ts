// The worker in which the page of a player works the match of his room out for all (src/host/machine.ts). It has nothing to do with the engine beside it, which shows him what he may see like any other guest's.

import { type Around, helpersFor, HostMachine, type WhoPlays } from '../../host/machine.ts'
import { filesFolder } from '../disk.ts'
import { pageFunctions } from '../../rust/functions.ts'
import { helperFrom } from '../../rust/helper.ts'
import { load } from '../../rust/program.ts'
import type { GameFile } from './folders.ts'
import type { PageMap } from './pagemaps.ts'

/** `address`: of the relay's process that has the room, as wss://HOST/SIGN. `program` and `helper`: where the page has them. `share`: the folder of the game and that of Generals beside it. */
export interface HostStart { address: string; program: string; helper: string; share: GameFile[][]; who: WhoPlays }
export type FromHost = { kind: 'match'; match: string } | { kind: 'say'; what: string }
export type ToHost = HostStart | 'goes'

const through = async (bytes: Uint8Array, by: GenericTransformStream): Promise<Uint8Array> => new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(by as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>)).arrayBuffer())
const tell = (what: FromHost): void => self.postMessage(what)
/** Milliseconds for the last word to the relay */
const GOES = 500

/** The files of a map that comes with the page. They are asked for from inside of the program, which cannot wait for the net, so they are here before it begins. None: it is one of the game's. */
async function filesOf(map: string): Promise<GameFile[]> {
  const answer = await fetch(new URL('maps.json', self.location.href)).catch(() => null), named = map.split('/').at(-1)!.toLowerCase()
  const known = answer?.ok ? ((await answer.json()) as PageMap[]).find(({ name }) => name.toLowerCase() === named) : undefined
  return Promise.all((known?.files ?? []).map(async ({ name, size, address }) => {
    const file = await fetch(new URL(address, self.location.href))
    if (!file.ok) throw new Error(`${name}: the server answers ${file.status}`)
    return { path: `Maps/${known!.name}/${name}`, size, time: 0, source: new File([await file.blob()], name) }
  }))
}

let machine: HostMachine | null = null
function begin({ address, program, helper, share, who }: HostStart): void {
  let module: Promise<WebAssembly.Module> | null = null
  const around: Around = {
    connect: name => new WebSocket(`${address}/host/${name}`),
    async load(map, said, failed) {
      module ??= WebAssembly.compileStreaming(fetch(new URL(program, self.location.href)))
      // A page that could not get it asks again the next time.
      module.catch(() => { module = null })
      const [compiled, ofMap] = await Promise.all([module, filesOf(map)]), folders = share.map((files, i) => (i === 0 ? [...files, ...ofMap] : files))
      return load(compiled, { words: ['host'], print: (line, isError) => (isError ? console.error : console.log)(`[host] ${line}`) }, Array.from({ length: helpersFor(who.threads) }, () => helperFrom(new URL(helper, self.location.href).href)), {
        share: folders, functions: memory => pageFunctions(folders.map(files => filesFolder(files)), memory, said), onSaid: letter => said(letter as Parameters<typeof said>[0]), onFailed: failed,
      })
    },
    pack: bytes => through(bytes, new CompressionStream('gzip')),
    unpack: bytes => through(bytes, new DecompressionStream('gzip')),
    say: what => tell({ kind: 'say', what }),
  }
  machine = new HostMachine(around, who)
  machine.onMatch = match => tell({ kind: 'match', match })
}
self.onmessage = ({ data }: MessageEvent<ToHost>) => {
  if (data !== 'goes') return begin(data)
  machine?.close()
  setTimeout(() => self.close(), GOES)
}
