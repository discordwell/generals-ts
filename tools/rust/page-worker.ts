// The worker of a page of tools/rust.ts in which a program in Rust runs its main.

import { helperFrom, mayShare } from '../../src/rust/helper.ts'
import { isThreaded, load, main } from '../../src/rust/program.ts'

export interface Order { program: string; words: string[]; threads: number }
export type Said = { line: string; isError: boolean } | { code: number } | { error: string }

const say = (said: Said): void => self.postMessage(said)
const print = (line: string, isError: boolean): void => say({ line, isError })

self.addEventListener('message', async ({ data: { program, words, threads } }: MessageEvent<Order>) => {
  try {
    const module = await WebAssembly.compileStreaming(fetch(program))
    const helpers = isThreaded(module) && mayShare() ? Array.from({ length: threads - 1 }, () => helperFrom('thread.js', print)) : []
    const loaded = await load(module, { words, environment: [`THREADS=${threads}`], print }, helpers)
    say({ code: main(loaded) })
  } catch (error) {
    say({ error: String((error as Error).stack ?? error) })
  }
})
