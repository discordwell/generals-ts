// What a program in Rust asks of the page from any of its threads, and gets at once: rust/page/src/lib.rs has the same names. In Node tools/rust.ts gives the same.

import type { DiskFolder } from '../engine/disk.ts'
import { type Functions, textAt } from './program.ts'

/** From the engine. */
export type Letter = [kind: string, data: Uint8Array<ArrayBuffer>]

/** `disks`: of the game that is played, and of Generals beside Zero Hour. */
export function pageFunctions(disks: DiskFolder[], memory: () => WebAssembly.Memory, say: (letter: Letter) => void): Functions {
  let list = new Uint8Array()
  const text = (at: number, size: number): string => textAt(memory(), at, size)
  return {
    page: {
      say_letter: (kind, kindSize, data, size) => say([text(kind!, kindSize!), new Uint8Array(memory().buffer, data, size).slice()]),
      list_folder(folder, path, pathSize) {
        const lines = (disks[folder!]?.list(text(path!, pathSize!)) ?? []).map(({ name, isDirectory, size, time }) => `${isDirectory ? 1 : 0}\t${size}\t${time}\t${name}\n`)
        list = new TextEncoder().encode(lines.join(''))
        return list.length
      },
      take: into => new Uint8Array(memory().buffer).set(list, into),
      clock: () => performance.timeOrigin + performance.now(),
      read_file: (folder, path, pathSize, offset, into, size) => disks[folder!]!.read(text(path!, pathSize!), offset!, new Uint8Array(memory().buffer, into, size)),
    },
  }
}
