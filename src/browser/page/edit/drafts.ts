// The campaigns that somebody makes, kept in his browser beside his maps (shelf.ts), and the pack that he tries out last.

import type { Draft } from '../../../editor/campaignwork.ts'

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
type Store = 'drafts' | 'tried'
async function store(name: Store, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const request = indexedDB.open('editor campaigns', 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('drafts', { keyPath: 'id' })
    request.result.createObjectStore('tried')
  }
  const open = await done(request), { objectStoreNames } = open
  // The next question opens it anew, so that two pages with the editor do not wait for each other.
  const transaction = open.transaction([...objectStoreNames], mode)
  transaction.oncomplete = transaction.onabort = () => open.close()
  return transaction.objectStore(name)
}

/** The newest first */
export const allDrafts = async (): Promise<Draft[]> => (await done((await store('drafts', 'readonly')).getAll() as IDBRequest<Draft[]>)).sort((a, b) => b.changed - a.changed)
export const keepDraft = async (draft: Draft): Promise<void> => void (await done((await store('drafts', 'readwrite')).put(draft)))
export const dropDraft = async (id: string): Promise<void> => void (await done((await store('drafts', 'readwrite')).delete(id)))

/** A pack for the page beside this one: `?pack=mine&try=1` takes it from here. */
const TRIED = 'pack'
/** `staysHere`: it has maps that cannot go out to others, and a room would give it to everybody in it. */
export interface Tried { readonly file: Uint8Array<ArrayBuffer>; readonly staysHere: boolean }
export const keepTried = async (pack: Tried): Promise<void> => void (await done((await store('tried', 'readwrite')).put(pack, TRIED)))
export const tried = async (): Promise<Tried | null> => await done((await store('tried', 'readonly')).get(TRIED) as IDBRequest<Tried | undefined>) ?? null

/** `?pack=sent` is the page for a pack that somebody has got from a friend: it asks for the file, and has it from here the next evening. */
export const SENT = 'sent'
export const keepSent = async (file: Uint8Array<ArrayBuffer>): Promise<void> => void (await done((await store('tried', 'readwrite')).put(file, SENT)))
export const sent = async (): Promise<Uint8Array<ArrayBuffer> | null> => await done((await store('tried', 'readonly')).get(SENT) as IDBRequest<Uint8Array<ArrayBuffer> | undefined>) ?? null
