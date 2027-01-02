// The larger pictures that pages of tools have made (src/browser/page/larger.ts), in one folder for all tools on this machine: each game has a browser with an empty storage, and would make them anew. They are made from the game's files, and
// nobody else may have them.
//
// What lies here is believed by everybody who comes later. So it has the name of its picture and, as its folder, a number over all that makes one: whoever tries another way to make them has a folder of his own. And a page whose card draws
// nothing may take and not lay: such a card gives nothing back either, and what the page makes larger is not the game's picture but zeros.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const MAKERS = [
  'rust/enlarge', 'rust/drawpage/src/larger.rs', 'src/browser/page/larger.ts', 'src/browser/page/net.ts', 'src/browser/page/bars', 'src/browser/larger.ts', 'src/browser/artpoints.ts', 'src/browser/cuts.ts',
]
/** Of other makers those go that nobody has asked for since then. What lies beside them is another tool's (tools/models/showpage.ts). */
const OLD = 24 * 3600_000

const sumOf = (): string => {
  const sum = createHash('sha256')
  for (const maker of MAKERS) {
    const place = join(root, maker)
    const files = statSync(place).isFile() ? [place] : readdirSync(place, { recursive: true, withFileTypes: true }).filter(file => file.isFile()).map(file => join(file.parentPath, file.name)).sort()
    for (const file of files) sum.update(readFileSync(file))
  }
  return sum.digest('hex').slice(0, 12)
}

export class Kept {
  private readonly folder: string
  private readonly place: string
  private readonly lays: boolean
  private halves = 0

  /** `maker` is for tests. */
  constructor(folder: string, { lays = true, maker = sumOf() }: { lays?: boolean; maker?: string } = {}) {
    this.folder = resolve(folder)
    this.place = join(this.folder, maker)
    this.lays = lays
    if (existsSync(this.place)) utimesSync(this.place, new Date(), new Date())
  }
  /** `name`: its number and the picture's, as the page says it. */
  take(name: string): Uint8Array | null {
    const file = join(this.place, name)
    return existsSync(file) ? readFileSync(file) : null
  }
  lay(name: string, content: Uint8Array): void {
    if (!this.lays) return
    if (!existsSync(this.place)) {
      mkdirSync(this.place, { recursive: true })
      for (const other of readdirSync(this.folder)) if (/^([0-9a-f]{12}|\d)$/.test(other) && Date.now() - statSync(join(this.folder, other)).mtimeMs > OLD) rmSync(join(this.folder, other), { recursive: true, force: true })
    }
    // Whoever reads beside this has the whole file or none.
    const file = join(this.place, name), half = `${file}.${process.pid}-${++this.halves}`
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(half, content)
    renameSync(half, file)
  }
}
