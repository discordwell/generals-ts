// The pack of this page (docs/packs.md): behind ?pack=author/pack it is that game. What its author says of it comes first and is small; the pack itself comes when somebody presses Play, is counted while it comes, has to have the sum
// that stands there, and stays in the browser by that sum, so the next time nothing comes. Once it is here nothing of it is asked for over the net.

import { type Files, openPack, type Opened, sumOf, unpackFile } from '../../packs/pack.ts'
import { HEAVIEST, type Lying, placeOf, readShelf, type Shelf, SHELF, type Version } from '../../packs/address.ts'
import { sha256 } from '../../formats/sha256.ts'
import { type Line, LineError } from '../artset.ts'
import { lineTo } from '../hiddenline.ts'

type Bytes = Uint8Array<ArrayBuffer>

// ---- what is kept

const KEPT = 512 << 20
interface Keeper {
  has(sum: string): Promise<boolean>
  read(sum: string): Promise<Bytes | null>
  write(sum: string, bytes: Bytes): Promise<void>
  /** versions.json as it came last from an address, for whoever has no line now */
  shelf(address: string, text?: string): Promise<string | null>
}
const settled = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
/** A browser that keeps nothing, as in some private windows, gets the pack anew each time. */
async function openKeeper(): Promise<Keeper> {
  const opening = indexedDB.open('generals-ts packs')
  opening.onupgradeneeded = () => {
    for (const name of ['packs', 'sizes', 'shelves']) opening.result.createObjectStore(name)
  }
  const open = await settled(opening)
  const all = (mode: IDBTransactionMode): [IDBObjectStore, IDBObjectStore] => {
    const both = open.transaction(['packs', 'sizes'], mode)
    return [both.objectStore('packs'), both.objectStore('sizes')]
  }
  return {
    has: async sum => (await settled(all('readonly')[1].getKey(sum))) !== undefined,
    async read(sum) {
      const bytes = (await settled(all('readonly')[0].get(sum))) as Bytes | undefined
      if (bytes) await settled(all('readwrite')[1].put([Date.now(), bytes.length], sum))
      return bytes ?? null
    },
    async write(sum, bytes) {
      const [, before] = all('readonly'), keys = (await settled(before.getAllKeys())) as string[], sizes = (await settled(all('readonly')[1].getAll())) as [number, number][]
      const [packs, its] = all('readwrite')
      let room = KEPT - bytes.length
      for (const { key, size } of keys.map((key, i) => ({ key, at: sizes[i]![0], size: sizes[i]![1] })).sort((a, b) => b.at - a.at)) {
        room -= size
        if (room < 0 && key !== sum) for (const store of [packs, its]) store.delete(key)
      }
      its.put([Date.now(), bytes.length], sum)
      await settled(packs.put(bytes, sum))
    },
    async shelf(address, text) {
      const store = open.transaction('shelves', text === undefined ? 'readonly' : 'readwrite').objectStore('shelves')
      if (text !== undefined) await settled(store.put(text, address))
      return text ?? ((await settled(store.get(address))) as string | undefined) ?? null
    },
  }
}
let keeping: Promise<Keeper | null> | null = null
const keeper = (): Promise<Keeper | null> => (keeping ??= openKeeper().catch(error => (console.warn('The browser keeps no packs for this page.', error), null)))
export const keptPack = async (sum: string): Promise<Bytes | null> => {
  const bytes = await (await keeper())?.read(sum).catch(() => null) ?? null
  return bytes && sha256(bytes) === sum ? bytes : null
}
export const keepPack = async (sum: string, bytes: Bytes): Promise<void> => void (await (await keeper())?.write(sum, bytes).catch(error => console.warn('The pack is not kept.', error)))

// ---- what comes from its author

/** The examples of this repository lie beside the page, and examples/wizards is the first one's address. */
const OURS = /^examples\/([\w-]+)$/
function lineFor(address: string): Line {
  const [, ours] = OURS.exec(address) ?? []
  if (ours === undefined) return lineTo({ addresses: [placeOf(address)] })
  return async (file, { most = Infinity }) => {
    const answer = await fetch(new URL(`pack-${ours}-${file}`, import.meta.url)).catch(() => null)
    if (!answer?.ok) throw new LineError(answer?.status ?? 0)
    const bytes = await answer.arrayBuffer()
    if (bytes.byteLength > most) throw new LineError(0)
    return bytes
  }
}

export class PackPlace {
  readonly address: string
  private readonly line: Line
  constructor(address: string) {
    this.address = address
    this.line = lineFor(address)
  }
  /** What its author has said of it when somebody here last asked, or null */
  async kept(): Promise<Shelf | null> {
    try {
      const text = await (await keeper())?.shelf(this.address)
      return text ? readShelf(text) : null
    } catch {
      return null
    }
  }
  /** What he says of it now. Throws with a word for people. */
  async shelf(): Promise<Shelf> {
    const keep = await keeper()
    let status = 0
    try {
      const text = new TextDecoder().decode(await this.line(SHELF, { isUrgent: true, isNew: false, most: HEAVIEST.shelf })), shelf = readShelf(text)
      void keep?.shelf(this.address, text).catch(() => null)
      return shelf
    } catch (error) {
      if (!(error instanceof LineError)) throw new Error(`What ${this.address} says of itself cannot be read: ${(error as Error).message}.`)
      ;({ status } = error)
    }
    throw new Error(status === 404 ? `There is no pack at ${this.address}.` : `${this.address} does not answer.`)
  }
  /** One of its files. Null when it does not come, or is not what versions.json says. */
  async file({ file, size, sum }: Lying, onBytes?: (have: number) => void): Promise<Bytes | null> {
    const bytes = await this.line(file, { isUrgent: true, isNew: false, most: size, ...(onBytes && { onBytes }) }).then(bytes => new Uint8Array(bytes), () => null)
    return bytes && bytes.length === size && sha256(bytes) === sum ? bytes : null
  }
  isHere({ sum }: Version): Promise<boolean> { return keeper().then(keep => keep?.has(sum) ?? false).catch(() => false) }
  /** A version of it, from this browser or else from there */
  async pack(version: Version, onBytes?: (have: number) => void): Promise<Bytes | null> {
    const kept = await keptPack(version.sum)
    if (kept) return kept
    const bytes = await this.file(version, onBytes)
    if (bytes) await keepPack(version.sum, bytes)
    return bytes
  }
}

/** A pack as it lies here, opened, with its files and its sum */
export async function opened(bytes: Bytes): Promise<Opened & { files: Files; sum: string }> {
  const files = await unpackFile(bytes)
  return { ...openPack(files), files, sum: sumOf(files) }
}
