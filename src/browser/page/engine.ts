// Which engine plays: the one in TypeScript (src/engine), or with ?rust in the address of the page the one in Rust (rust/). This is the only place of the page that knows of two. Each runs in a worker of its own,
// worker.ts here and src/rust/page.ts there, and both have the same letters with the page.

import { enhanceFrom, MOST } from '../../rust/enhance.ts'
import type { Settings } from './settings.ts'

declare const WORKER: string
declare const PICTURE: string
/** Null when the page was built without the engine in Rust. */
declare const RUST: { rust: string } | null

/** A program of one function that does nothing but use SIMD. The engine in Rust needs that, and browsers from before 2023 may not have it. */
const SIMD = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11)

/** ?rust&threads=4: on so many threads, for whoever measures. */
export function engineWorker(): Worker {
  const words = new URLSearchParams(location.search)
  const isRust = words.has('rust') && RUST !== null && WebAssembly.validate(SIMD)
  if (words.has('rust') && !isRust) console.warn(`The engine in TypeScript plays: ${RUST ? 'this browser has no SIMD' : 'this page was built without the one in Rust'}.`)
  const script = new URL(isRust ? RUST!.rust : WORKER, document.baseURI)
  if (isRust && words.has('threads')) script.searchParams.set('threads', words.get('threads')!)
  return new Worker(script, { type: 'module' })
}

/** With ?draw=new, or for the better graphics, a worker of its own draws (picture.ts). Else null, and the engine's worker does it. */
export function pictureWorker(isEnhanced: boolean): Worker | null {
  const words = new URLSearchParams(location.search)
  return (isEnhanced || words.get('draw') === 'new') && !words.has('rust') ? new Worker(new URL(PICTURE, document.baseURI), { type: 'module' }) : null
}

/** What of the better graphics is on (src/rust/enhance.ts), as the player has chosen, or as ?enhance=213 in the address says, for whoever tries one of them. */
export function enhanceOf({ graphics }: Settings): number {
  const words = new URLSearchParams(location.search)
  return words.has('enhance') ? enhanceFrom(words.get('enhance')!) : graphics === 'enhanced' ? MOST : 0
}
