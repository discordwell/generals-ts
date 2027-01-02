// The door for whoever makes a pack (docs/pack-brand.md): `?pack=mine` is the page of a pack that lies on his own disk, as a folder or as a ZIP, or one that he drops onto the page. It is that game like any other pack, is read anew
// each time he presses Play, and what is wrong with it stands there by file and line. Nothing of it leaves his machine but to those who come into his room.
// `?pack=sent` is the same page for a friend to whom he has given the file: it asks for it, and keeps it in the browser.

import { brandIn } from '../../packs/brand.ts'
import { LARGEST, openPack, type Pack, packFile, type Said, sumOf, unpackFile } from '../../packs/pack.ts'
import { PackPage } from './brand.ts'
import { keepSent, sent, type Tried } from './edit/drafts.ts'
import { Theirs } from './edit/theirs.ts'
import { theirsIn, theirSounds } from './edit/theirprints.ts'
import { button } from './fault.ts'
import type { Games } from './folders.ts'
import { showSaid } from './sets.ts'

type Bytes = Uint8Array<ArrayBuffer>
/** Reads all of it as it is now. Throws with a word when it is no longer there. */
type Source = () => Promise<Map<string, Bytes>>

declare global {
  interface Window { showDirectoryPicker?(options: { id: string }): Promise<FileSystemDirectoryHandle> }
}

/** What lies in it, and no more than a pack may have */
class Files {
  readonly all = new Map<string, Bytes>()
  private left: number = LARGEST.pack
  async add(path: string, file: File): Promise<void> {
    if (path.split('/').some(name => name.startsWith('.'))) return
    if ((this.left -= file.size) < 0 || this.all.size >= LARGEST.files) throw new Error(`A pack has ${LARGEST.pack >> 20} MB and ${LARGEST.files} files at most.`)
    this.all.set(path, new Uint8Array(await file.arrayBuffer()))
  }
}
async function inFolder(folder: FileSystemDirectoryHandle, files = new Files(), before = ''): Promise<Map<string, Bytes>> {
  if (before.split('/').length > 8) return files.all
  for await (const [name, it] of folder.entries() as AsyncIterable<[string, FileSystemHandle]>) {
    if (it.kind === 'directory') await inFolder(it as FileSystemDirectoryHandle, files, `${before}${name}/`)
    else await files.add(before + name, await (it as FileSystemFileHandle).getFile())
  }
  return files.all
}
async function inEntry(entry: FileSystemDirectoryEntry, files = new Files(), before = ''): Promise<Map<string, Bytes>> {
  if (before.split('/').length > 8) return files.all
  const reader = entry.createReader(), all: FileSystemEntry[] = []
  for (let some: FileSystemEntry[]; (some = await new Promise((done, fail) => reader.readEntries(done, fail))).length > 0;) all.push(...some) // A hundred at a time
  for (const it of all) {
    if (it.isDirectory) await inEntry(it as FileSystemDirectoryEntry, files, `${before}${it.name}/`)
    else await files.add(before + it.name, await new Promise<File>((done, fail) => (it as FileSystemFileEntry).file(done, fail)))
  }
  return files.all
}
const ofZip = (file: File): Source => async () => unpackFile(new Uint8Array(await file.arrayBuffer().catch(() => { throw new Error(`${file.name} has changed or is gone. Choose it once more.`) })))

/** A pack among what was dropped onto the page, or null. It has to be asked at once: the browser forgets what it was. `isFile`: one file, as somebody gets it from a friend, and not the folder of whoever makes it */
export function dropped(items: readonly DataTransferItem[]): Promise<{ source: Source; isFile: boolean } | null> | null {
  for (const item of items) {
    const entry = item.webkitGetAsEntry(), file = item.getAsFile()
    if (entry?.isFile && file && /\.zip$/i.test(file.name)) return Promise.resolve({ source: ofZip(file), isFile: true })
  }
  const [folder] = items.flatMap(item => {
    const entry = item.webkitGetAsEntry()
    return entry?.isDirectory ? [{ entry: entry as FileSystemDirectoryEntry, handle: isSecureContext ? item.getAsFileSystemHandle?.().catch(() => null) : null }] : []
  })
  if (!folder) return null
  return new Promise<boolean>(done => folder.entry.getFile('pack.json5', {}, () => done(true), () => done(false))).then(async is => {
    const handle = is ? await folder.handle : null
    return !is ? null : { source: handle ? () => inFolder(handle as FileSystemDirectoryHandle) : () => inEntry(folder.entry), isFile: false }
  })
}

export class OwnPack extends PackPage {
  private source: Source | null = null
  /** A map in it is one of the game's, and cannot go out to others. A room would give it to everybody, so the game has none. */
  staysHere = false
  /** Out of the editor: it has said already whether the pack may go out. */
  private tried: Tried | null = null
  private declare readonly games: () => Games
  private theirs: { readonly of: Games; readonly ask: Theirs } | null = null
  /** The page shows it: main.ts */
  onShown = (): void => {}
  /** He has it from a friend. */
  private declare readonly isSent: boolean
  constructor(games: () => Games, isSent: boolean) {
    super(isSent ? 'sent' : 'mine')
    this.games = games
    this.isSent = isSent
  }
  override async open(shown: () => void): Promise<void> {
    const kept = this.isSent ? await sent().catch(() => null) : await null // The page is not whole yet.
    if (kept && !this.source) await this.take(() => unpackFile(kept))
    else shown()
  }

  async take(source: Source, tried: Tried | null = null): Promise<void> {
    this.source = source
    this.tried = tried
    const file = await this.read(true)
    if (file && this.isSent) await keepSent(file).catch(error => console.warn('This browser does not keep the file.', error))
  }
  /** Null when it cannot be played, and then he reads why. */
  private async read(isNew = false): Promise<Bytes | null> {
    const { source } = this
    if (!source) return null
    let name = this.shelf?.name ?? '', why = ''
    const said: Said[] = []
    try {
      const files = await source(), { pack, mistakes } = openPack(files)
      said.push(...mistakes)
      if (pack) {
        const brand = brandIn(pack.head, ({ line, message }) => void said.push({ file: 'pack.json5', line, text: message })), file = packFile(files)
        ;({ name } = pack)
        const kept = this.tried ? [] : await this.whose(pack)
        said.push(...kept)
        this.staysHere = this.tried?.staysHere ?? kept.length > 0
        this.version = { version: pack.version, file: '', size: file.length, sum: sumOf(files) }
        this.shelf = { name, author: pack.author, says: pack.says, for: pack.for, on: pack.on, colors: brand.colors, logo: null, title: null, versions: [this.version] }
        this.pictures = { logo: pack.assets.get(brand.logo) ?? null, title: pack.assets.get(brand.title) ?? null }
        this.isHere = true
        this.onShown()
        if (isNew && said.length > 0) showSaid(name, '', said)
        return file
      }
    } catch (error) {
      why = (error as Error).message
    }
    showSaid(name, why, said)
    return null
  }

  /** Of the maps in it those that are the game's, as far as his own copy says. The first time it takes some seconds. */
  private async whose({ maps, assets }: Pack): Promise<Said[]> {
    const { zeroHour, generals } = this.games()
    if (!generals) return [] // It is read again when he plays, and then the game is there.
    const said = await theirSounds(new Map([...assets].map(([file, bytes]) => [`assets/${file}`, bytes])), [zeroHour, generals])
    if (![...maps.keys()].some(path => /\.map$/i.test(path))) return said
    // He may have chosen his other game, or another folder, since the last time.
    if (this.theirs?.of.zeroHour !== zeroHour || this.theirs.of.generals !== generals) {
      this.theirs?.ask.end()
      this.theirs = { of: { zeroHour, generals }, ask: new Theirs({ zeroHour, generals }) }
    }
    const { ask } = this.theirs
    return [...said, ...await theirsIn(maps, map => ask.behind(map))]
  }

  private pick(isFolder: boolean): HTMLInputElement {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: isFolder ? '' : '.zip', webkitdirectory: isFolder })
    input.addEventListener('change', () => {
      const files = [...input.files ?? []]
      if (files.length === 0) return
      void this.take(isFolder ? async () => {
        const all = new Files()
        // The folder itself is the first name of each.
        for (const file of files) await all.add(file.webkitRelativePath.replace(/^[^/]*\//, ''), file)
        return all.all
      } : ofZip(files[0]!))
    })
    return input
  }
  /** He comes by the link of a friend, and has not yet given the page the file: there is nothing to play. */
  get isAsking(): boolean { return this.isSent && !this.source }
  /** Asks for the file */
  choose(): void { this.pick(false).click() }
  override get words(): (string | HTMLElement)[] {
    if (this.tried) return ['Out of the editor, as it was when you pressed "Play the campaign".']
    if (this.isAsking) return this.games().generals ? ['Or drop it onto this page.'] : ['You were sent a file? Drop it onto this page, or', button('Open it', () => this.choose())]
    if (this.isSent) return ['It stays in your browser.', button('Open another file', () => this.choose())]
    const open = button('Open folder', async () => {
      if (!window.showDirectoryPicker) return this.pick(true).click()
      const folder = await window.showDirectoryPicker({ id: 'pack' }).catch(() => null)
      if (folder) await this.take(() => inFolder(folder))
    })
    return [this.source ? 'Read from your disk, anew each time you press Play.' : 'Your own pack:', open, button('Open ZIP', () => this.choose())]
  }
  override async get(): Promise<Bytes | null> {
    this.why = ''
    const file = await this.read()
    if (!file) this.why = this.source ? 'Your pack cannot be played yet.' : this.isSent ? 'First open the file that you were sent.' : 'First open your pack.'
    return file
  }
}
