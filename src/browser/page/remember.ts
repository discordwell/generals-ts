// The folders of the last visit. A browser that hands out a way to a folder gives it back, and asks the player again whether the page may read it.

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

export async function rememberFolders(folders: FileSystemDirectoryHandle[]): Promise<void> {
  await finished((await store('readwrite')).put(folders, 'chosen'))
}

export async function rememberedFolders(): Promise<FileSystemDirectoryHandle[]> {
  return (await finished<FileSystemDirectoryHandle[] | undefined>((await store('readonly')).get('chosen'))) ?? []
}
