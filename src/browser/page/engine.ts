// Which engine plays: the one in TypeScript (src/engine), or with ?rust in the address of the page the one in Rust (rust/). As long as that one has no client of its own, ?rust is the logic in Rust under the client of the one in
// TypeScript, in the same worker (src/rust/logic.ts). ?rust=show is the one in Rust alone, src/rust/page.ts, which only shows models yet. All have the same letters with the page.

import { enhanceFrom, MOST } from '../../rust/enhance.ts'
import type { Borne, Chosen } from './graphics.ts'
import type { Settings } from './settings.ts'

declare const WORKER: string
declare const PICTURE: string
/** Null when the page was built without the engine in Rust. */
declare const RUST: { rust: string } | null

/** A program of one function that does nothing but use SIMD. The engine in Rust needs that, and browsers from before 2023 may not have it. */
const SIMD = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11)

const isRust = (words: URLSearchParams): boolean => words.has('rust') && RUST !== null && WebAssembly.validate(SIMD)
const isShown = (words: URLSearchParams): boolean => isRust(words) && words.get('rust') === 'show'

/** ?rust&threads=4: on so many threads, for whoever measures. */
export function engineWorker(): Worker {
  const words = new URLSearchParams(location.search)
  if (words.has('rust') && !isRust(words)) console.warn(`The engine in TypeScript plays: ${RUST ? 'this browser has no SIMD' : 'this page was built without the one in Rust'}.`)
  const script = new URL(isShown(words) ? RUST!.rust : WORKER, document.baseURI)
  if (isRust(words)) for (const word of ['rust', 'threads']) if (words.has(word)) script.searchParams.set(word, words.get(word)!)
  return new Worker(script, { type: 'module' })
}

/** With ?draw=new, or for the better graphics, a worker of its own draws (picture.ts). Else null, and the engine's worker does it. */
export function pictureWorker(isEnhanced: boolean): Worker | null {
  const words = new URLSearchParams(location.search)
  return (isEnhanced || words.get('draw') === 'new') && !isShown(words) ? new Worker(new URL(PICTURE, document.baseURI), { type: 'module' }) : null
}

const BORNE = 'generals-ts graphics'
/** Where the set of enlarged pictures lies (artset.ts), and where else when it does not answer. Whoever hands out the page writes it into its head: tools/page.ts. */
const art = (document.querySelector<HTMLMetaElement>('meta[name=art]')?.content ?? '').split(' ').filter(address => address !== '').map(address => new URL(address, document.baseURI).href)
/** What of the better graphics is wanted (src/rust/enhance.ts): as the player has chosen, or for whoever tries one of them just what ?enhance=213 in the address says. */
export function graphicsOf({ graphics }: Settings): Chosen {
  const tried = new URLSearchParams(location.search).get('enhance')
  let borne: Borne | null = null
  try {
    borne = JSON.parse(localStorage.getItem(BORNE) ?? 'null') as Borne | null
  } catch {} // Then the card is tried anew.
  return { most: tried ? enhanceFrom(tried) : graphics === 'upscaled' ? MOST : 0, isFixed: tried !== null, borne, art }
}
export function rememberBorne(borne: Borne): void {
  try {
    localStorage.setItem(BORNE, JSON.stringify(borne))
  } catch {}
}
