// Where the games lay at the last visit, and what can be played from there. A browser that hands out a way to a folder gives it back, and asks the player again whether the page may read it.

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

/** The folder that the player has chosen, for which the browser asks, and the way from there to the one with the game. */
export interface Home {
  chosen: FileSystemDirectoryHandle
  way: string[]
}

export interface Remembered {
  homes: Home[]
  offers: Game[]
}

export const remember = async (remembered: Remembered): Promise<void> => void (await finished((await store('readwrite')).put(remembered, 'games')))
export const remembered = async (): Promise<Remembered | undefined> => finished<Remembered | undefined>((await store('readonly')).get('games'))

/** Null when it is no longer there. */
export async function folderOf({ chosen, way }: Home): Promise<FileSystemDirectoryHandle | null> {
  let folder = chosen
  try {
    for (const name of way) folder = await folder.getDirectoryHandle(name)
    await folder.keys().next()
    return folder
  } catch {
    return null
  }
}
