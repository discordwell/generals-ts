// Which engine plays: the one in TypeScript (src/engine), or with ?rust in the address of the page the one in Rust (rust/). This is the only place of the page that knows of two. Each runs in a worker of its own,
// worker.ts here and src/rust/page.ts there, and both have the same letters with the page.

declare const WORKER: string
/** Null when the page was built without the engine in Rust. */
declare const RUST: { rust: string } | null

/** ?rust&threads=4: on so many threads, for whoever measures. */
export function engineWorker(): Worker {
  const words = new URLSearchParams(location.search)
  const isRust = RUST !== null && words.has('rust')
  if (!isRust && words.has('rust')) console.warn('This page was built without the engine in Rust. The one in TypeScript plays.')
  const script = new URL(isRust ? RUST!.rust : WORKER, document.baseURI)
  if (isRust && words.has('threads')) script.searchParams.set('threads', words.get('threads')!)
  return new Worker(script, { type: 'module' })
}
