// The files of a page, as they go over the line. Each lies on the disk as it is and packed in two ways, and is read only when somebody asks for it.
//
// They are packed where the page is built, one after the other: brotli takes 100 MB for a large one. When each process of a relay packed them for itself as it started, all at once, it took 2 GB and 40 seconds of a processor.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

/** The best way first. By the word for it in a request, the end of the file's name. */
export const WAYS = { br: '.br', gzip: '.gz' } as const
export type Way = keyof typeof WAYS

const modelsIn = (dist: string): string => (existsSync(join(dist, 'models.json')) ? readFileSync(join(dist, 'models.json'), 'utf8') : '')
/** Whether our own models lie at a second address too (tools/page.ts), from which every guest gets them. */
export const hasModelsElsewhere = (dist: string): boolean => modelsIn(dist).includes(' https://')
/** The servers from which the page gets models */
export const modelsAt = (dist: string): string[] => [...new Set(modelsIn(dist).match(/https:\/\/[^/\s"]+/g))]
/** One of our own models, or a picture that several of them share: both begin so (modelFiles in tools/page.ts). */
export const isModel = (name: string): boolean => name.startsWith('model-')
/** Nothing is gained with these. */
export const isPacked = (name: string): boolean => /\.(woff2|webp|png|jpe?g)$/.test(name)
/** What each guest loads is worth every second. A map gains a tenth in all, and hardly more in four seconds than in a quarter of one. */
const qualityOf = (name: string, most: number): number => (/\.(js|wasm|md|json|html)$/.test(name) ? most : Math.min(most, 5))

export const pack = (name: string, way: Way, content: Buffer, most = 9): Promise<Buffer> => way === 'gzip' ? promisify(gzip)(content, { level: Math.min(most, 9) })
  : promisify(brotliCompress)(content, { params: { [constants.BROTLI_PARAM_QUALITY]: qualityOf(name, most), [constants.BROTLI_PARAM_SIZE_HINT]: content.length } })

/** Writes what is not there yet. The start page is written anew by whoever hands it out. */
export async function packFiles(dist: string): Promise<void> {
  const isElsewhere = hasModelsElsewhere(dist)
  for (const name of readdirSync(dist).filter(name => !/\.(html|br|gz)$/.test(name) && !isPacked(name) && !(isElsewhere && isModel(name)))) {
    for (const way of Object.keys(WAYS) as Way[]) {
      const path = join(dist, name + WAYS[way])
      if (!existsSync(path)) writeFileSync(path, await pack(name, way, readFileSync(join(dist, name)), constants.BROTLI_MAX_QUALITY))
    }
  }
}

export interface Body {
  readonly size: number
  read(): Promise<Buffer>
}
export const held = (content: Buffer): Body => ({ size: content.length, read: async () => content })

/** So long behind the last one who asked a file stays in memory, in milliseconds: when a room opens all come for the same ones. */
const STAYS = 20_000
export class OnDisk implements Body {
  readonly size: number
  private readonly path: string
  private content: Promise<Buffer> | null = null
  private timer: NodeJS.Timeout | undefined

  constructor(path: string, size: number) {
    this.path = path
    this.size = size
  }
  read(): Promise<Buffer> {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => (this.content = null), STAYS).unref()
    return this.content ??= readFile(this.path).catch((error: unknown) => {
      this.content = null
      throw error
    })
  }
}
