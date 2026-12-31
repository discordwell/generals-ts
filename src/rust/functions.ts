// What the engine in Rust asks of the page from any of its threads, and gets at once: rust/engine/src/page.rs has the same names.

import { filesFolder } from '../browser/disk.ts'
import type { GameFile } from '../browser/page/folders.ts'
import { type Functions, textAt } from './program.ts'

/** What each thread gets to make these functions. */
export interface Share {
  /** Of the game that is played, and of Generals beside Zero Hour. */
  folders: [GameFile[], GameFile[]]
}
/** A letter from the engine. */
export type Letter = [kind: string, data: Uint8Array<ArrayBuffer>]

export function engineFunctions({ folders }: Share, memory: () => WebAssembly.Memory, say: (letter: Letter) => void): Functions {
  const disks = folders.map(filesFolder)
  let list = new Uint8Array()
  const text = (at: number, size: number): string => textAt(memory(), at, size)
  return {
    page: {
      say_letter: (kind, kindSize, data, size) => say([text(kind!, kindSize!), new Uint8Array(memory().buffer, data, size).slice()]),
      list_folder(folder, path, pathSize) {
        const lines = disks[folder!]!.list(text(path!, pathSize!)).map(({ name, isDirectory, size, time }) => `${isDirectory ? 1 : 0}\t${size}\t${time}\t${name}\n`)
        list = new TextEncoder().encode(lines.join(''))
        return list.length
      },
      take: into => new Uint8Array(memory().buffer).set(list, into),
      read_file: (folder, path, pathSize, offset, into, size) => disks[folder!]!.read(text(path!, pathSize!), offset!, new Uint8Array(memory().buffer, into, size)),
    },
  }
}
