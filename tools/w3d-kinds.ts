/**
 * Says which kinds of chunks the W3D files of a game folder hold, also inside `.big` archives: how many of each, how many bytes, and how many of those nobody reads.
 *
 *   node tools/w3d-kinds.ts <folder>
 *
 * A kind is written as the way to it: MESH/VERTICES for W3D_CHUNK_VERTICES inside W3D_CHUNK_MESH. At the end come the objects by their classes, and all files that could not be read.
 */
import { readSync } from 'node:fs'
import { open, readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { HAnimClass } from '../src/engine/hanim.ts'
import { HCompressedAnimClass } from '../src/engine/hcanim.ts'
import { HMorphAnimClass } from '../src/engine/hmorphanim.ts'
import { HRawAnimClass } from '../src/engine/hrawanim.ts'
import { HTreeClass } from '../src/engine/htree.ts'
import { readBigEntries } from '../src/formats/big.ts'
import { ChunkLoadClass, MemoryFile } from '../src/formats/chunkio.ts'
import { Chunk_Name, Load_3D_Assets, Load_Prototype } from '../src/formats/w3d.ts'
import * as F from '../src/formats/w3d_file.ts'

const root = process.argv[2]
if (!root) throw new Error('usage: node tools/w3d-kinds.ts <folder>')

const kinds = new Map<string, { count: number; size: number; unread: number }>()
const objects = new Map<string, number>()
const failed: string[] = []
let files = 0
const seen = (what: string): void => { objects.set(what, (objects.get(what) ?? 0) + 1) }

/** Stands for the tree of any animation, which mostly lies in another file. */
const tree = new HTreeClass()
tree['NumPivots'] = 256

function read(name: string, bytes: Uint8Array): void {
  files++
  const cload = new ChunkLoadClass(new MemoryFile(bytes))
  cload.onClose = (ids, size, unread) => {
    const kind = ids.map((_, i) => Chunk_Name(ids.slice(0, i + 1)).replace('W3D_CHUNK_', '')).join('/')
    const k = kinds.get(kind) ?? { count: 0, size: 0, unread: 0 }
    kinds.set(kind, { count: k.count + 1, size: k.size + size, unread: k.unread + Math.max(unread, 0) })
  }
  try {
    Load_3D_Assets(cload, {
      Load_Tree(cload) {
        const code = new HTreeClass().Load_W3D(cload)
        seen(code ? 'broken hierarchy' : 'hierarchy')
      },
      Load_Anim(cload) {
        const id = cload.Cur_Chunk_ID()
        const get = (): HTreeClass => tree
        if (id === F.W3D_CHUNK_ANIMATION) seen(new HRawAnimClass().Load_W3D(cload, get) ? 'broken animation' : 'animation')
        else if (id === F.W3D_CHUNK_COMPRESSED_ANIMATION) {
          const anim = new HCompressedAnimClass()
          seen(anim.Load_W3D(cload, get) ? 'broken compressed animation' : `compressed animation of flavor ${anim.Get_Flavor()}`)
        } else seen(new HMorphAnimClass().Load_W3D(cload, get, (): HAnimClass | null => null) ? 'broken morph animation' : 'morph animation')
      },
      Load_Prototype(cload) {
        const id = cload.Cur_Chunk_ID()
        seen(Load_Prototype(cload)?.kind ?? `nothing from ${Chunk_Name([id])}`)
      },
    })
  } catch (e) {
    failed.push(`${name}: ${(e as Error).message}`)
  }
}

const w3d = /\.w3d$/i
for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
  const path = join(entry.parentPath, entry.name)
  if (!entry.isFile() || !/\.(big|w3d)$/i.test(entry.name)) continue
  const file = await open(path)
  const part = (offset: number, length: number): Uint8Array => {
    const bytes = new Uint8Array(length)
    return bytes.subarray(0, readSync(file.fd, bytes, 0, length, offset))
  }
  const name = relative(root, path)
  if (w3d.test(name)) read(name, part(0, (await file.stat()).size))
  else {
    const entries = readBigEntries(part)
    if (!entries) throw new Error(`${name} is not a whole BIG archive`)
    for (const e of entries.filter(e => w3d.test(e.name))) read(`${name}:${e.name}`, part(e.offset, e.size))
  }
  await file.close()
}

const row = (...cells: (string | number)[]): void => console.log(cells.map((c, i) => (i ? String(c).padStart(12) : String(c).padEnd(90))).join(''))
row('kind of chunk', 'count', 'bytes', 'not read')
for (const [kind, k] of [...kinds].sort(([a], [b]) => (a < b ? -1 : 1))) row(kind, k.count, k.size, k.unread)
console.log()
for (const [what, n] of [...objects].sort((a, b) => b[1] - a[1])) row(what, n)
console.log(`\n${files} files`)
for (const f of failed) console.log(`FAILED ${f}`)
process.exitCode = failed.length ? 1 : 0
