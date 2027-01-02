// The files of a mod as its maker has them, in archives and open, and the game's own beside them: a pack holds nothing that the game has already.

import { createHash } from 'node:crypto'
import { closeSync, openSync, readdirSync, readSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { readBigEntries } from '../../src/formats/big.ts'

export interface OneFile { path: string; size: number; read(): Uint8Array<ArrayBuffer> }

const plain = (path: string): string => path.replaceAll('\\', '/').replace(/^\/+/, '')
function pieceOf(file: string, offset: number, size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size), from = openSync(file, 'r')
  try {
    let at = 0
    for (let got = 1; at < size && got > 0; at += got) got = readSync(from, bytes, at, size - at, offset + at)
    return at === size ? bytes : bytes.slice(0, at)
  } finally {
    closeSync(from)
  }
}
const keyOf = (path: string): string => `${/^zh_generals\//i.test(path) ? 1 : 0}${path.toLowerCase()}`
/** All that lies in a folder and in the archives there, or in one archive. What is open goes before what is in an archive, and of two archives the one whose name comes first, as the engine has it: the first game's, which lies in a folder of Zero Hour's, last, and the second INIZH.big of some editions never. */
export function filesIn(root: string): Map<string, OneFile> {
  const isFolder = statSync(root).isDirectory(), base = isFolder ? root : dirname(root), all = new Map<string, OneFile>()
  const paths = (isFolder ? readdirSync(root, { recursive: true, encoding: 'utf8' }) : [basename(root)]).filter(path => statSync(join(base, path)).isFile() && !/^data\/ini\/inizh\.big$/i.test(path)).sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : 1))
  const put = (file: OneFile): void => void (all.has(file.path.toLowerCase()) || all.set(file.path.toLowerCase(), file))
  for (const path of paths) if (!/\.big$/i.test(path)) {
    const { size } = statSync(join(base, path))
    put({ path: plain(path), size, read: () => pieceOf(join(base, path), 0, size) })
  }
  for (const path of paths) if (/\.big$/i.test(path)) {
    for (const { name, offset, size } of readBigEntries((offset, length) => pieceOf(join(base, path), offset, length)) ?? []) put({ path: plain(name), size, read: () => pieceOf(join(base, path), offset, size) })
  }
  return all
}

const sumOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('base64')
/** Knows the game's own files by their contents, whatever they are called. */
export class Theirs {
  private readonly bySize = new Map<number, OneFile[]>()
  private readonly sums = new Map<number, Set<string>>()
  readonly files: ReadonlyMap<string, OneFile>

  constructor(game: string) {
    this.files = filesIn(game)
    for (const file of this.files.values()) this.bySize.set(file.size, [...this.bySize.get(file.size) ?? [], file])
  }
  has(bytes: Uint8Array): boolean {
    const same = this.bySize.get(bytes.length)
    if (!same) return false
    let sums = this.sums.get(bytes.length)
    if (!sums) this.sums.set(bytes.length, (sums = new Set(same.map(file => sumOf(file.read())))))
    return sums.has(sumOf(bytes))
  }
}
