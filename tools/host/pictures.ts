// The set of enlarged pictures (src/browser/artform.ts) for the browsers of this house: each pack comes over the line once, stays in a folder beside the start files, and goes from there to all who play here. Whoever comes from
// outside gets none of it here, for that would go over the host's line: his browser gets it from where the set lies.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { ServerResponse } from 'node:http'
import { dirname, join } from 'node:path'
import { ArtIndex, INDEX, nameOf } from '../../src/browser/artform.ts'
import { checksum } from '../../src/browser/checksum.ts'

/** Milliseconds for one file, and for the index when an older one is there. */
const LONG = 60_000, SHORT = 5000

export class Pictures {
  private readonly folder: string
  private readonly addresses: readonly string[]
  /** What is on its way. The index comes once for as long as the program runs. */
  private readonly coming = new Map<string, Promise<Buffer | null>>()

  constructor(folder: string, addresses: readonly string[]) {
    this.folder = folder
    this.addresses = addresses
  }

  async answer(path: string, isNear: boolean, response: ServerResponse): Promise<void> {
    const bytes = isNear && /^(index|[0-9a-f]{2}\/[0-9a-f]{14})$/.test(path) ? await this.get(path) : null
    response.shouldKeepAlive = false // As for the files of the page: the relay counts who is connected.
    // The worker that asks has no address of its own.
    response.writeHead(bytes ? 200 : 404, { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin', 'cache-control': 'no-store', 'content-type': 'application/octet-stream', 'content-length': bytes?.length ?? 0 })
    response.end(bytes ?? undefined)
  }

  private get(path: string): Promise<Buffer | null> {
    let coming = this.coming.get(path)
    if (!coming) {
      this.coming.set(path, coming = path === INDEX ? this.index() : this.pack(path))
      void coming.then(bytes => { if (path !== INDEX || !bytes) this.coming.delete(path) })
    }
    return coming
  }
  private kept(path: string): Promise<Buffer | null> { return readFile(join(this.folder, path)).catch(() => null) }

  private async index(): Promise<Buffer | null> {
    const kept = await this.kept(INDEX)
    return await this.fetch(INDEX, kept ? SHORT : LONG, bytes => {
      try {
        return new ArtIndex(new Uint8Array(bytes).buffer).packs > 0
      } catch {
        return false
      }
    }) ?? kept
  }
  private async pack(path: string): Promise<Buffer | null> {
    const isWhole = (bytes: Buffer): boolean => nameOf(checksum(bytes)) === path.replace('/', '')
    const kept = await this.kept(path)
    return kept && isWhole(kept) ? kept : this.fetch(path, LONG, isWhole)
  }
  private async fetch(path: string, long: number, isRight: (bytes: Buffer) => boolean): Promise<Buffer | null> {
    for (const address of this.addresses) {
      try {
        const answer = await fetch(address + path, { signal: AbortSignal.timeout(long) }), bytes = answer.ok ? Buffer.from(await answer.arrayBuffer()) : null
        if (!bytes || !isRight(bytes)) continue
        const file = join(this.folder, path)
        await mkdir(dirname(file), { recursive: true }).then(() => writeFile(`${file}.new`, bytes)).then(() => rename(`${file}.new`, file)).catch(() => {}) // A full disk is no reason to hold it back.
        return bytes
      } catch {} // The next address may have it.
    }
    return null
  }
}
