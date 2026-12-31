// Looks through folders beside the page. Chromium makes so much of each file in them that a page which does it itself stands still for seconds in a large one.

import type { GameFile } from './folders.ts'
import { entryOfHandle, search } from './search.ts'

/** Of a folder in which a game may be, and at the end what is left of a small choice. */
export type FromSearch = { files: GameFile[]; chosen: number | null; way: string[] } | { rest: GameFile[] }
const tell = (words: FromSearch): void => self.postMessage(words)

self.onmessage = async ({ data }: MessageEvent<FileSystemDirectoryHandle[]>) => {
  // The page takes this worker away when it has enough.
  tell({ rest: await search(data.map(entryOfHandle), (files, chosen, way) => tell({ files, chosen, way }), new AbortController().signal) })
}
