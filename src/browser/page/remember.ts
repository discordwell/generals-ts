// The folders of the last visit, and what can be played from them. A browser that hands out a way to a folder gives it back, and asks the player again whether the page may read it.

import type { Game } from './folders.ts'

const STORE = 'folders'

const finished = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const open = indexedDB.open('generals-ts', 1)
  open.onupgradeneeded = () => void open.result.createObjectStore(STORE)
  return (await finished(open)).transaction(STORE, mode).objectStore(STORE)
}

export interface Remembered {
  folders: FileSystemDirectoryHandle[]
  offers: Game[]
}

export async function rememberFolders({ folders, offers }: Remembered): Promise<void> {
  const kept = await store('readwrite')
  await Promise.all([finished(kept.put(folders, 'chosen')), finished(kept.put(offers, 'offers'))])
}

export async function rememberedFolders(): Promise<Remembered> {
  const kept = await store('readonly')
  const [folders, offers] = await Promise.all([finished<FileSystemDirectoryHandle[] | undefined>(kept.get('chosen')), finished<Game[] | undefined>(kept.get('offers'))])
  return { folders: folders ?? [], offers: offers ?? ['zeroHour', 'generals'] }
}
