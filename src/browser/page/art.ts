// The worker that gets the enlarged pictures of the game from the net and keeps them (artset.ts). Those who unpack them ask it, each over a port of its own.

import type { ArtPicture, Large, Sum } from '../artform.ts'
import { ArtSet, type Store } from '../artset.ts'
import type { Errand } from '../../net/errands.ts'
import { lineTo } from '../hiddenline.ts'
import { linkTo } from '../link.ts'

/** Letters to it: over its own port the first two, over those that it was given the others. */
export interface ToArt {
  /** The addresses of the set, each with a / at its end: the first, and those that are asked when it does not answer. */
  open: { addresses: string[]; /** When no byte comes for so many milliseconds nobody waits any longer. */ still?: number }
  port: MessagePort
  ask: { id: number; sum: Sum; large: Large }
  expect: { sum: Sum; large: Large }
  errand: Errand
}
/** Its answers, one for each question. */
export interface FromArt { picture: { id: number; picture: ArtPicture | null } }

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
link.on<ToArt['errand']>('errand', async is => void ((await set).turn.is = is))
link.on<ToArt['port']>('port', port => {
  const asker = linkTo(port)
  port.start()
  asker.on<ToArt['ask']>('ask', async ({ id, sum, large }) => {
    const picture = await (await set).ask(sum, large)
    asker.send('picture', { id, picture } satisfies FromArt['picture'], picture ? [picture.colour.buffer, ...(picture.cover ? [picture.cover.buffer] : [])] : [])
  })
})
