// Where a pack lies, and what its author says of it there. Its address is author/pack, and that is a repository at GitHub: of whoever owns it, and of nobody else. In its root lies `versions.json`, which `node tools/pack.ts put` writes, and beside
// it the one file of each version and the two pictures. So a page knows the name, the look and the weight of a game before it fetches it, and everything that comes is counted and has to have the sum that stands there.

import { PACK_ADDRESS } from '../engine/packmark.ts'
import { sortOf } from './assets.ts'
import { type Brand, type Colors, ownName, readColors, shortText, USUAL } from './brand.ts'
import { type Entry, Mistake, type Node, readJson5 } from './json5.ts'

/** A file beside `versions.json` */
export interface Lying { file: string; size: number; sum: string }
export interface Version extends Lying { version: string }
export interface Shelf {
  name: string
  author: string
  says: string
  /** 'Zero Hour', 'Generals' or 'both', and the pack on which this one builds, or '' */
  for: string
  on: string
  colors: Colors
  logo: Lying | null
  title: Lying | null
  /** The newest first, and never none */
  versions: readonly Version[]
}
export const SHELF = 'versions.json'
/** Bytes: of versions.json, of a picture that is shown before the pack is there, and of a pack */
export const HEAVIEST = { shelf: 64 << 10, picture: 1 << 20, pack: 64 << 20 }
const VERSIONS = 100

export const isAddress = (text: string): boolean => PACK_ADDRESS.test(text)
/** ?pack=author/pack of the address of a page, or '' */
export function packIn(words: URLSearchParams): string {
  const address = words.get('pack') ?? ''
  return isAddress(address) ? address : ''
}
/** From where its files come. The same files for everybody, and nobody's page is asked for there. */
export const placeOf = (address: string): string => `https://raw.githubusercontent.com/${address}/HEAD/`
/** Where a person looks at it */
export const homeOf = (address: string): string => `https://github.com/${address}`

const FILE = /^[\w-][\w.-]{0,99}$/, SUM = /^[\da-f]{64}$/
function lying(node: Node, what: string, most: number): Lying {
  const its = new Map((node.is === 'group' ? node.all : []).map(({ name, value }) => [name, value])), file = its.get('file'), size = its.get('size'), sum = its.get('sum')
  if (file?.is !== 'text' || !FILE.test(file.text) || size?.is !== 'number' || !Number.isInteger(size.number) || size.number < 1 || sum?.is !== 'text' || !SUM.test(sum.text)) throw new Mistake(node.line, `${what} has a file beside ${SHELF}, its size in bytes and its sum`)
  if (size.number > most) throw new Mistake(node.line, `${what} has ${Math.ceil(size.number / 1e6)} MB, and ${most >> 20} is the most`)
  return { file: file.text, size: size.number, sum: sum.text }
}
/** Throws a Mistake. Words that a later program may write there are passed over. */
export function readShelf(text: string): Shelf {
  const node = readJson5(text)
  const its = new Map((node.is === 'group' ? node.all : []).map(entry => [entry.name, entry]))
  const need = (name: string): Entry => its.get(name) ?? ((): never => { throw new Mistake(node.line, `it says no ${name}`) })()
  const word = (name: string, most: number): string => (its.has(name) ? shortText(its.get(name)!, most) : '')
  const picture = (name: string): Lying | null => {
    const entry = its.get(name), it = entry ? lying(entry.value, name, HEAVIEST.picture) : null
    if (it && sortOf(it.file) !== 'picture') throw new Mistake(entry!.line, `${name} is a PNG, a JPEG or a WebP`)
    return it
  }
  const { line, value: all } = need('versions')
  if (all.is !== 'list' || all.all.length === 0 || all.all.length > VERSIONS) throw new Mistake(line, `versions is a list of 1 to ${VERSIONS}`)
  const versions = all.all.map((one): Version => {
    const version = one.is === 'group' ? one.all.find(({ name }) => name === 'version') : undefined
    if (!version) throw new Mistake(one.line, 'a version has a number')
    return { version: shortText(version, 20), ...lying(one, 'a version', HEAVIEST.pack) }
  })
  const on = word('on', 140)
  return {
    name: ownName(need('name')), author: ownName(need('author')), says: word('says', 200), for: word('for', 20) || 'Zero Hour', on: isAddress(on) ? on : '', colors: its.has('colors') ? readColors(its.get('colors')!.value) : USUAL, logo: picture('logo'), title: picture('title'), versions,
  }
}
export const writeShelf = (shelf: Shelf): string => `${JSON.stringify({ ...shelf, logo: shelf.logo ?? undefined, title: shelf.title ?? undefined, on: shelf.on || undefined }, null, 2)}\n`

/** Who has made it, where it lies, and on what it builds. Anybody can write any author into his pack, and the address is the one thing that nobody else can have. */
export const madeBy = ({ author, on, for: game }: Pick<Shelf, 'author' | 'on' | 'for'>, version: string, address: string): string => `${version} by ${author}${isAddress(address) && !address.startsWith('examples/') ? `, from github.com/${address}` : ''}, on ${on === '' ? '' : `${on}, on `}${game === 'both' ? 'Generals / Zero Hour' : game}`

/** "4.2 MB" */
export const weightOf = (size: number): string => (size < 950_000 ? `${Math.max(1, Math.round(size / 1000))} KB` : `${(size / 1e6).toFixed(1)} MB`)

/** What an author puts into his repository for one more version: the file of the pack, its two pictures, and versions.json with the versions that were there. By the names of files beside each other. */
export function shelve(pack: { name: string; author: string; version: string; says: string; for: string; on: string; brand: Brand; assets: ReadonlyMap<string, Uint8Array<ArrayBuffer>> }, file: Uint8Array<ArrayBuffer>, sum: (bytes: Uint8Array) => string, before: Shelf | null): Map<string, Uint8Array<ArrayBuffer>> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>()
  const lay = (name: string, bytes: Uint8Array<ArrayBuffer>): Lying => {
    files.set(name, bytes)
    return { file: name, size: bytes.length, sum: sum(bytes) }
  }
  const word = (text: string): string => text.normalize('NFD').toLowerCase().replace(/[^a-z\d.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'pack'
  const old = before?.versions.find(({ version }) => version === pack.version), its = sum(file)
  if (old && old.sum !== its) throw new Error(`version ${pack.version} is out already, and this is another one: give it the next number in pack.json5`)
  const picture = (path: string, as: string): Lying | null => {
    const bytes = pack.assets.get(path)
    if (path === '' || !bytes) return null
    if (bytes.length > HEAVIEST.picture) throw new Error(`${path} has ${weightOf(bytes.length)}, and it is shown before anything else is there: ${HEAVIEST.picture >> 20} MB at most`)
    return lay(`${as}.${/\w+$/.exec(path)![0].toLowerCase()}`, bytes)
  }
  const { name, author, says, brand } = pack
  const shelf: Shelf = {
    name, author, says, for: pack.for, on: pack.on, colors: brand.colors, logo: picture(brand.logo, 'logo'), title: picture(brand.title, 'title'),
    versions: [{ version: pack.version, ...lay(`${word(name)}-${word(pack.version)}.zip`, file) }, ...(before?.versions ?? []).filter(({ version }) => version !== pack.version)].slice(0, VERSIONS),
  }
  files.set(SHELF, new TextEncoder().encode(writeShelf(shelf)) as Uint8Array<ArrayBuffer>)
  return files
}
