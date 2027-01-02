// The maps that somebody edits, kept in his browser: each as it was when he opened it, and every deed since then. So nothing is lost when the page is closed, and undo goes back to the beginning.

import type { Deed, MapDoc } from '../../../editor/doc.ts'
import type { Beside } from './words.ts'

export interface OnShelf {
  id: string
  title: string
  /** Where it has come from in the player's own game, or '' */
  path: string
  isOfGame: boolean
  /** Of the first game. Each has things that the other one does not know. */
  isGenerals?: boolean
  /** The map's file as it was then */
  bytes: Uint8Array
  beside: Beside[]
  /** So many of the deeds count: the others were undone. */
  at: number
  changed: number
}
/** Another number and what lies there is read without its deeds: the numbers of things, which the deeds name, come from the reader of maps. */
const FORM = 1

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

export class Shelf {
  private declare readonly database: IDBDatabase
  private constructor(database: IDBDatabase) { this.database = database }

  static async open(): Promise<Shelf> {
    const request = indexedDB.open('editor', FORM)
    request.onupgradeneeded = () => {
      const { result } = request
      for (const name of ['maps', 'deeds']) if (!result.objectStoreNames.contains(name)) result.createObjectStore(name, name === 'maps' ? { keyPath: 'id' } : {})
    }
    return new Shelf(await done(request))
  }
  /** One after the other: who does ten things in a second wants them in their order. */
  private last: Promise<unknown> = Promise.resolve()
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.last.then(work)
    this.last = next.catch(() => {})
    return next
  }
  private store(name: 'maps' | 'deeds', mode: IDBTransactionMode): IDBObjectStore { return this.database.transaction(name, mode).objectStore(name) }

  /** Those of one game */
  async ofGame(isGenerals: boolean): Promise<OnShelf[]> { return (await this.all()).filter(map => (map.isGenerals ?? false) === isGenerals) }
  /** The newest first */
  async all(): Promise<OnShelf[]> { return this.inTurn(async () => (await done(this.store('maps', 'readonly').getAll() as IDBRequest<OnShelf[]>)).sort((a, b) => b.changed - a.changed)) }
  put(map: OnShelf): Promise<void> { return this.inTurn(async () => void (await done(this.store('maps', 'readwrite').put(map)))) }
  async deeds(id: string): Promise<Deed[]> { return this.inTurn(() => done(this.store('deeds', 'readonly').getAll(ofMap(id)) as IDBRequest<Deed[]>)) }
  remove(id: string): Promise<void> {
    return this.inTurn(async () => {
      await done(this.store('maps', 'readwrite').delete(id))
      await done(this.store('deeds', 'readwrite').delete(ofMap(id)))
    })
  }

  /** From now on all that is done to `doc` is kept. `told` hears when it lies there, or why not. */
  keep(map: OnShelf, doc: MapDoc, told: (error: unknown) => void): () => void {
    return doc.hear(() => {
      const { at, deeds } = doc, newest = deeds.length === at ? deeds[at - 1] : undefined // Else something was undone, and may come back.
      const copy = { ...Object.assign(map, { at, changed: Date.now() }) }
      this.inTurn(async () => {
        if (newest) {
          const store = this.store('deeds', 'readwrite')
          store.put(newest, [map.id, at])
          await done(store.delete(IDBKeyRange.bound([map.id, at + 1], [map.id, Infinity])))
        }
        await done(this.store('maps', 'readwrite').put(copy))
      }).then(() => told(null), told)
    })
  }
}
const ofMap = (id: string): IDBKeyRange => IDBKeyRange.bound([id, 0], [id, Infinity])
