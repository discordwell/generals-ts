// The worker of a page of tools/rust.ts in which a program in Rust runs its main.

import { filesFolder } from '../../src/browser/disk.ts'
import type { GameFile } from '../../src/browser/page/folders.ts'
import { type Letter, pageFunctions } from '../../src/rust/functions.ts'
import { helperFrom, mayShare } from '../../src/rust/helper.ts'
import { isThreaded, load, main } from '../../src/rust/program.ts'

export interface Order { program: string; words: string[]; threads: number; share: GameFile[][] }
export type Said = { line: string; isError: boolean } | { code: number } | { error: string }

const say = (said: Said): void => self.postMessage(said)
const print = (line: string, isError: boolean): void => say({ line, isError })
/** As the program says it natively. */
const sayLetter = ([kind, data]: Letter): void => print(`${kind}: ${new TextDecoder().decode(data)}`, false)

self.addEventListener('message', async ({ data: { program, words, threads, share } }: MessageEvent<Order>) => {
  try {
    const module = await WebAssembly.compileStreaming(fetch(program))
    // One more than the program needs for work that is cut into parts, for something that goes on beside it.
    const helpers = isThreaded(module) && mayShare() ? Array.from({ length: threads }, () => helperFrom('thread.js')) : []
    const functions = (memory: () => WebAssembly.Memory) => pageFunctions(share.map(files => filesFolder(files)), memory, sayLetter)
    const loaded = await load(module, { words, environment: [`THREADS=${threads}`], print }, helpers, { share, functions, onSaid: letter => sayLetter(letter as Letter) })
    const code = main(loaded)
    // What the helpers have said is on its way.
    setTimeout(() => say({ code }))
  } catch (error) {
    say({ error: String((error as Error).stack ?? error) })
  }
})
