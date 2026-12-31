// The worker that gets the enlarged pictures of the game from the net and keeps them (artset.ts). Those who unpack them ask it, each over a port of its own.

import type { ArtPicture, Large, Sum } from '../artform.ts'
import { ArtSet, type Line, LineError, type Store } from '../artset.ts'
import { linkTo } from '../link.ts'

/** Letters to it: over its own port the first two, over those that it was given the others. */
export interface ToArt {
  /** The addresses of the set, each with a / at its end: the first, and those that are asked when it does not answer. */
  open: { addresses: string[]; /** When no byte comes for so many milliseconds nobody waits any longer. */ still?: number }
  port: MessagePort
  ask: { id: number; sum: Sum; large: Large }
  expect: { sum: Sum; large: Large }
}
/** Its answers, one for each question. */
export interface FromArt { picture: { id: number; picture: ArtPicture | null } }

/**
 * It asks from a worker that has no address, so whoever hands the pictures out does not hear from which page they are asked for: that would be the address of a player's friend, in whose house the page comes from. It says no
 * language either, sends no cookie and keeps none.
 */
const hidden = (still: number): string => `onmessage = async ({ data: { id, address, priority, cache } }) => {
  const stop = new AbortController()
  let timer
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), ${still}) }
  try {
    wait()
    const answer = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'accept-language': '*' }, priority, cache, signal: stop.signal })
    if (!answer.ok) return postMessage({ id, status: answer.status, rest: answer.status === 429 || answer.status === 503 ? Number(answer.headers.get('retry-after')) || 0 : null })
    const parts = []
    let size = 0
    for (const reader = answer.body.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      size += value.length
      wait()
    }
    const all = new Uint8Array(size) // Safari reads no Blob without an address.
    for (let i = 0, at = 0; i < parts.length; at += parts[i++].length) all.set(parts[i], at)
    postMessage({ id, bytes: all.buffer }, [all.buffer])
  } catch { postMessage({ id, status: 0, rest: null }) } finally { clearTimeout(timer) }
}`

type Answer = { id: number } & ({ bytes: ArrayBuffer } | { bytes?: undefined; status: number; rest: number | null })
function lineTo({ addresses, still = 15_000 }: ToArt['open']): Line {
  const worker = new Worker(`data:text/javascript,${encodeURIComponent(hidden(still))}`)
  const waiting = new Map<number, (answer: Answer) => void>()
  let last = 0
  worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
    waiting.get(data.id)?.(data)
    waiting.delete(data.id)
  })
  // No browser that is known, but nobody shall wait for ever.
  worker.addEventListener('error', () => {
    for (const [id, tell] of waiting) tell({ id, status: 0, rest: null })
    waiting.clear()
  })
  /** The address that has answered last. */
  let first = 0
  const ask = (address: string, { isUrgent, isNew }: Parameters<Line>[1]): Promise<Answer> => new Promise(resolve => {
    waiting.set(++last, resolve)
    worker.postMessage({ id: last, address, priority: isUrgent ? 'auto' : 'low', cache: isNew ? 'reload' : 'default' })
  })
  return async (path, how) => {
    let answer: Answer | null = null
    for (let i = 0; i < addresses.length; i++) {
      const number = (first + i) % addresses.length
      answer = await ask(addresses[number]! + path, how)
      if (answer.bytes) {
        first = number
        return answer.bytes
      }
    }
    throw answer && !answer.bytes ? new LineError(answer.status, answer.rest) : new LineError(0)
  }
}

const settled = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
/** A database and no files: the browser gives it also to a page that comes from a friend's machine without https, and nothing in it is ever half there. */
async function openStore(): Promise<Store> {
  const PACKS = 'packs'
  const opening = indexedDB.open('generals-ts pictures')
  opening.onupgradeneeded = () => void opening.result.createObjectStore(PACKS)
  const open = await settled(opening).catch(error => (console.warn('The browser keeps no pictures for this page.', error), null))
  const within = <T>(mode: IDBTransactionMode, act: (packs: IDBObjectStore) => IDBRequest, none: T): Promise<T> => {
    try {
      return open ? settled<T>(act(open.transaction(PACKS, mode).objectStore(PACKS))).catch(() => none) : Promise.resolve(none)
    } catch {
      return Promise.resolve(none) // The browser has closed it.
    }
  }
  return {
    read: name => within<ArrayBuffer | null>('readonly', packs => packs.get(name), null).then(bytes => bytes ?? null),
    write: (name, bytes) => void within('readwrite', packs => packs.put(bytes, name), null),
    names: () => within<IDBValidKey[]>('readonly', packs => packs.getAllKeys(), []) as Promise<string[]>,
    remove: name => void within('readwrite', packs => packs.delete(name), null),
  }
}

const link = linkTo(self as unknown as Worker)
const set = new Promise<ArtSet>(resolve => link.on<ToArt['open']>('open', async open => resolve(new ArtSet(lineTo(open), await openStore()))))
link.on<ToArt['expect']>('expect', async ({ sum, large }) => (await set).expect(sum, large))
link.on<ToArt['port']>('port', port => {
  const asker = linkTo(port)
  port.start()
  asker.on<ToArt['ask']>('ask', async ({ id, sum, large }) => {
    const picture = await (await set).ask(sum, large)
    asker.send('picture', { id, picture } satisfies FromArt['picture'], picture ? [picture.colour.buffer, ...(picture.cover ? [picture.cover.buffer] : [])] : [])
  })
})
