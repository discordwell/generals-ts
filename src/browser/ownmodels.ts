// Models of our own in the place of the game's, in the worker that draws (docs/own-models.md). The engine says which of the models that it shows we have one for; its file is fetched when the better graphics are on, and the crate
// draws it from the picture on in which it is there. Whatever is wrong with a file, the game's own model stays.

import { pictureSize } from '../formats/picturesize.ts'
import { sha256 } from '../formats/sha256.ts'
import { through } from '../formats/zip.ts'
import { giveBack } from '../engine/giveback.ts'
import { fitOwnModel, MOST, type OwnModel, readOwnModel, type Theirs } from '../formats/ownmodel.ts'
import { byTable, type TraitLine } from '../formats/traitstable.ts'
import { type Men, readMen, wordsOfMen } from '../formats/movements.ts'
import type { Drawing } from '../rust/drawing.ts'
import { Turn } from '../net/errands.ts'
import { collect } from './garbage.ts'
import type { Larger } from './larger.ts'

/** What the engine says of a model of the game: the addresses of our file, from where the scripts of the page lie, with a blank between them, that of the movements if it is one of our men, those of the pictures that lie beside it by
 * their names, what the table of traits says of it, and on what it has to fit. `thing`: the name of the thing that has it, if that table asks for it. */
export interface OwnWish extends Theirs { address: string; men: string | null; isAlways?: boolean; pictures?: Readonly<Record<string, string>>; traits?: readonly TraitLine[]; thing?: string }

/** The numbers that our pictures have in the crate begin here. Those of the game count from 1. */
const SKINS = 1 << 20

/** A file of the store (tools/models/store.ts) has its sum for a name, and what comes has to have that sum. One that ends in .gz lies there packed. */
const sumIn = (address: string): string | null => /\/([0-9a-f]{64})\.[\w.]+$/.exec(address)?.[1] ?? null
/** The browser's own is quick, and is there only with https. */
const sumOf = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> =>
  globalThis.crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('') : sha256(bytes)
/** The houses of a map are many files, and nobody waits for them: they come behind the first picture of the game that somebody sees, so many milliseconds, and so many at a time. */
const BEHIND = 2000, AT_ONCE = 2
/** So many models have their pictures unpacked and wait for their turn. A picture has 4 to 16 MB of points then, a model has three, and with a battle thirty models come. */
const UNPACKED = 3

/** One for each picture, however many models have it. */
class Picture {
  private readonly source: Blob
  /** Unpacked, on its way to the card */
  bitmap: ImageBitmap | null = null
  texture: WebGLTexture | null = null
  /** It is packed by now, for the next look */
  packed: WebGLTexture | null = null
  /** In the crate. 0: it has not heard of it */
  number = 0
  /** Goes up when its textures are given back. */
  round = 0

  private coming: Promise<void> | null = null

  constructor(bytes: Uint8Array<ArrayBuffer>, type: string) { this.source = new Blob([bytes], { type }) }
  get isComing(): boolean { return this.coming !== null }
  /** Once, whoever asks. */
  unpack(): Promise<void> { return (this.coming ??= this.make().finally(() => (this.coming = null))) }
  private async make(): Promise<void> {
    const bitmap = await createImageBitmap(this.source, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    if (Math.max(bitmap.width, bitmap.height) > MOST.picture) throw new Error(`a picture has more than ${MOST.picture} points on a side`)
    this.bitmap = bitmap
  }
  drop(): void {
    this.bitmap?.close()
    this.bitmap = null
  }
}
interface Ready { model: OwnModel; pictures: Picture[]; /** Out of a pack: also with the original's graphics */ isAlways: boolean }

export class OwnModels {
  private readonly gl: WebGL2RenderingContext
  /** By their addresses. Null: it is on its way, or of no use. */
  private readonly files = new Map<string, Ready | null>()
  /** Those that lie beside the models, by their addresses */
  private readonly shared = new Map<string, Picture>()
  private readonly sharing = new Map<string, Promise<Picture>>()
  /** What did not come or is of no use is asked for once in each game. */
  private readonly failed = new Set<string>()
  /** When somebody first saw a picture of this game */
  private seenAt = Infinity
  /** So many files of the store are on their way. */
  private coming = 0
  /** Those whose pictures are being unpacked, or are and have not gone to the card yet */
  private readonly unpacked = new Set<Ready>()
  /** Of these somebody has had one in this game. */
  private readonly used = new Set<Ready>()
  /** They have come since the last one, mostly for it: in the next one they may be needed. */
  private readonly fresh = new Set<Ready>()
  /** Beside a match that comes over the same line. */
  readonly turn = new Turn()
  /** With Original nobody sees them, so their pictures are not on the card, and the crate draws the game's own: until they are unpacked again. */
  private away: 'gone' | 'coming' | 'there' | null = null
  /** `words` once it is laid on the game's, and `less` its simpler forms: undefined as long as they are on their way. */
  private readonly wishes: { number: number; wish: OwnWish; words?: Uint32Array; less?: Uint32Array | null }[] = []
  /** So many files and pictures are on their way, and so many models wait for the pictures of others to go to the card. */
  private due = 0
  private queued = 0
  get waiting(): number { return this.due + this.queued }
  private last = SKINS
  /** The movements of our men. Null: they are on their way, or of no use. */
  private men: Men | null | undefined
  /** The crate that draws now has them. */
  private hasMen = false

  /** So many seconds before each round through the addresses of a file */
  private readonly again: readonly number[]
  private readonly behind: number

  constructor(gl: WebGL2RenderingContext, again: readonly number[] = [0, 2, 15], behind = BEHIND) {
    this.gl = gl
    this.again = again
    this.behind = behind
  }

  /** The crate has got this model of the game, for which we have one. */
  want(number: number, wish: OwnWish): void { this.wishes.push({ number, wish }) }
  /** It begins anew, and with it the numbers of its models. */
  restart(): void {
    this.wishes.length = this.queued = 0
    this.hasMen = false
    this.seenAt = Infinity
    this.unpacked.clear()
    const before = new Set([...this.pictures(), ...this.shared.values()])
    // What the game before this one did not need either goes. Over an evening with all armies that would be all there are.
    for (const [address, ready] of this.files) if (ready && !this.used.has(ready) && !this.fresh.has(ready)) this.files.delete(address)
    this.used.clear()
    this.fresh.clear()
    for (const address of this.failed) this.files.delete(address)
    this.failed.clear()
    // Without the card the textures are gone too.
    for (const [address, ready] of this.files) if (ready?.pictures.some(({ texture }) => texture && !this.gl.isTexture(texture))) this.files.delete(address)
    const kept = new Set(this.pictures())
    for (const [address, picture] of this.shared) if (!kept.has(picture)) this.shared.delete(address)
    for (const picture of before) if (!kept.has(picture)) {
      this.free(picture)
      picture.drop()
    }
  }
  private *pictures(isOfAll = true): Generator<Picture> { for (const ready of this.files.values()) if (ready && (isOfAll || !ready.isAlways)) yield* ready.pictures }

  /** Between two pictures: what has come goes to the crate, one model at a time. Its simpler forms (enhance_fewer.rs) take many milliseconds, so a worker beside makes them, if there is one.
   * `isThere`: somebody on the map has this model. What the engine has only read, whatever may be built in this game, stays where it lies. True if there was something.
   * Without `isBetter` the graphics are the original's, and only what a pack brings is looked at. `isSeen`: somebody will see this picture, and it is none that is drawn behind the loading screen. */
  look(drawing: Drawing, beside: Pick<Larger, 'pack' | 'simplify'> | null = null, isThere: (number: number) => boolean = () => true, isBetter = true, isSeen = true): boolean {
    this.queued = 0
    this.seenAt = isSeen ? Math.min(this.seenAt, performance.now()) : Infinity
    if (isBetter && this.away) return this.comeBack(drawing, beside?.pack ?? null)
    for (const picture of this.pictures()) if (picture.packed) this.change(picture, drawing)
    const asked = new Set<Ready>()
    for (const one of [...this.wishes]) {
      const { number, wish } = one
      if (!isBetter && !wish.isAlways) continue
      if (!one.words && !isThere(number)) continue
      const ready = this.files.get(wish.address)
      if (ready === undefined && (sumIn(wish.address) === null || (this.coming < AT_ONCE && performance.now() - this.seenAt >= this.behind))) void this.fetch(wish)
      if (wish.men !== null && this.men === undefined) void this.fetchMen(wish.men)
      if (!ready || (wish.men !== null && !this.men)) continue
      ready.isAlways ||= wish.isAlways ?? false
      try {
        if (!one.words) {
          if (!this.isUnpacked(ready, wish.address)) {
            asked.add(ready)
            this.queued++
            continue
          }
          let { model } = ready
          try {
            model = byTable(model, wish.traits ?? [], wish.thing)
          } catch (error) {
            console.warn(`${wish.address} has its traits as the names of its meshes say: ${(error as Error).message}`)
          }
          one.words = fitOwnModel(model, wish, this.skinsOf(ready, drawing, beside?.pack ?? null), this.men, wish.isAlways)
          if (beside) {
            this.due++
            beside.simplify(one.words, less => {
              this.due--
              one.less = less
            })
            return false
          }
        } else if (one.less === undefined) continue
        this.wishes.splice(this.wishes.indexOf(one), 1)
        if (wish.men !== null && !this.hasMen) {
          const words = wordsOfMen(this.men!)
          drawing.setMen(words)
          giveBack(words.buffer)
          this.hasMen = true
        }
        if (!drawing.setOwn(number, one.words, one.less, wish.isAlways)) throw new Error('It does not fit on the bones.')
        return true
      } catch (error) {
        const at = this.wishes.indexOf(one)
        if (at >= 0) this.wishes.splice(at, 1)
        console.warn(`${wish.address} is not shown: ${(error as Error).message}`)
      }
    }
    if (this.queued > 0) this.makeRoom(asked)
    return false
  }

  /** Others wait for their turn, and nobody on the map has these any more: they are unpacked again when somebody has. */
  private makeRoom(asked: ReadonlySet<Ready>): void {
    for (const ready of this.unpacked) if (!asked.has(ready) && !ready.pictures.some(({ isComing }) => isComing)) {
      this.unpacked.delete(ready)
      const others = new Set([...this.unpacked].flatMap(({ pictures }) => pictures))
      for (const picture of ready.pictures) if (!others.has(picture)) picture.drop()
    }
  }

  /** Whether all its pictures are on the card or can go there. Those that are not are unpacked when it is their turn. */
  private isUnpacked(ready: Ready, address: string): boolean {
    const rest = ready.pictures.filter(({ bitmap, texture }) => !bitmap && !texture)
    if (rest.length === 0) return true
    if (this.unpacked.has(ready) || this.unpacked.size >= UNPACKED) return false
    this.unpacked.add(ready)
    this.due++
    void Promise.all(rest.map(picture => picture.unpack())).catch((error: unknown) => {
      if (this.files.get(address) === ready) this.files.set(address, null)
      this.unpacked.delete(ready)
      this.failed.add(address)
      console.warn(`${address} is not shown: ${(error as Error).message}`)
    }).finally(() => {
      this.due--
      const wanted = new Set(this.pictures())
      for (const picture of rest) if (!wanted.has(picture)) picture.drop() // Its game is over.
    })
    return false
  }

  private free(picture: Picture): void {
    for (const texture of [picture.texture, picture.packed]) if (texture) this.gl.deleteTexture(texture)
    picture.texture = picture.packed = null
    picture.round++ // What is being packed is of no use any more.
  }
  /** The card gets back what it holds for them. The crate has been told to show the game's own: Drawing.giveBack. */
  giveBack(): void {
    for (const picture of this.pictures(false)) this.free(picture)
    if (this.away !== 'coming') this.away = 'gone'
  }
  /** True when they are there again. */
  private comeBack(drawing: Drawing, pack: Larger['pack'] | null): boolean {
    if (this.away === 'gone') {
      this.away = 'coming'
      const gone = new Set([...this.pictures(false)].filter(({ number, texture, bitmap }) => number > 0 && !texture && !bitmap))
      void Promise.all([...gone].map(picture => picture.unpack())).catch(console.warn).then(() => void (this.away = 'there'))
    }
    if (this.away !== 'there') return false
    // One at a time: all of them are some hundred megabytes, and the game would stand still for so long.
    for (const picture of this.pictures(false)) if (picture.number > 0 && picture.bitmap) {
      this.give(picture, drawing, pack)
      return false
    }
    this.away = null
    drawing.ownBack()
    return true
  }

  /** From the first address that has it. What has its sum for a name never changes, so the browser asks nobody again for what it has kept, unless that was wrong. A host has none for who comes from outside (docs/hosting.md), and a line can be bad for a moment. */
  private async get(addresses: readonly string[]): Promise<Uint8Array<ArrayBuffer>> {
    let why = ''
    for (const seconds of this.again) {
      if (seconds > 0) await new Promise(resolve => setTimeout(resolve, 1000 * seconds))
      for (const address of addresses) {
        try {
          const sum = sumIn(address), place = new URL(address, self.location.href)
          const bytes = (this.turn.is !== 'free' && seconds === 0 ? await this.kept(place) : null) ?? await this.turn.take(async signal => {
            const answer = await fetch(place, { signal, ...(sum !== null && { priority: 'low', cache: seconds > 0 ? 'reload' : 'force-cache' }) })
            if (answer.ok) return new Uint8Array(await answer.arrayBuffer())
            throw new Error(`the server answers ${answer.status}`)
          })
          if (sum === null || await sumOf(bytes) === sum) return bytes
          why = 'what comes is another file than the page has in its list'
        } catch (error) {
          why = (error as Error).message
        }
      }
    }
    throw new Error(why)
  }
  /** What the browser has kept needs no line. It says so only of files that lie beside the page. */
  private async kept(place: URL): Promise<Uint8Array<ArrayBuffer> | null> {
    if (place.origin !== self.location.origin) return null
    const answer = await fetch(place, { cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null)
    return answer?.ok ? new Uint8Array(await answer.arrayBuffer()) : null
  }
  /** Without them, or if they cannot be read, the game's own model stays. */
  private async bytes(address: string, read: (bytes: Uint8Array<ArrayBuffer>) => void | Promise<void>): Promise<void> {
    const isOfStore = sumIn(address) !== null
    this.due++
    if (isOfStore) this.coming++
    try {
      await read(await this.get(address.split(' ')))
    } catch (error) {
      this.failed.add(address)
      console.warn(`${address} is not shown: ${(error as Error).message}`)
    } finally {
      this.due--
      if (isOfStore) this.coming--
      if (this.due === 0) collect() // To read a model makes much that nobody needs then, and this worker makes little else.
    }
  }
  private fetchMen(address: string): Promise<void> {
    this.men = null
    return this.bytes(address, bytes => void (this.men = readMen(bytes)))
  }
  private fetch({ address, pictures: lying = {} }: OwnWish): Promise<void> {
    this.files.set(address, null)
    return this.bytes(address, async bytes => {
      const model = readOwnModel(address.endsWith('.gz') ? await through(bytes, new DecompressionStream('gzip'), MOST.bytes) : bytes, address)
      const pictures = await Promise.all(model.pictures.map(one => ('beside' in one ? this.share(one.beside, lying[one.beside]) : new Picture(one.bytes, one.type))))
      model.pictures.length = 0 // Each has its own by now, and nobody reads them in the file once more.
      const ready = { model, pictures, isAlways: false }
      this.files.set(address, ready)
      this.fresh.add(ready)
      this.isUnpacked(ready, address) // Somebody wants it: if there is room it begins now.
    })
  }
  /** A picture that lies beside models, once for all of them */
  private share(name: string, address: string | undefined): Promise<Picture> {
    if (!address) return Promise.reject(new Error(`the picture ${name} does not lie beside it`))
    const there = this.shared.get(address), coming = there ? Promise.resolve(there) : this.sharing.get(address)
    if (coming) return coming
    const comes = this.get(address.split(' ')).then(bytes => new Picture(bytes, pictureSize(bytes)?.type ?? '')).then(picture => {
      this.shared.set(address, picture)
      return picture
    }).finally(() => this.sharing.delete(address))
    this.sharing.set(address, comes)
    return comes
  }

  /** The numbers of its pictures in this crate. */
  private skinsOf(ready: Ready, drawing: Drawing, pack: Larger['pack'] | null): number[] {
    this.used.add(ready)
    this.unpacked.delete(ready)
    return ready.pictures.map(picture => this.give(picture, drawing, pack))
  }
  /** It is on the card from now on, if it was not, and the crate knows it by this number. */
  private give(picture: Picture, drawing: Drawing, pack: Larger['pack'] | null): number {
    const { gl } = this, { bitmap, round } = picture
    picture.number ||= this.last++
    if (bitmap) {
      const texture = picture.texture = gl.createTexture(), finer = gl.getExtension('EXT_texture_filter_anisotropic')
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(bitmap.width, bitmap.height))), gl.RGBA8, bitmap.width, bitmap.height)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
      gl.generateMipmap(gl.TEXTURE_2D)
      if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 4)
      pack?.(texture, bitmap.width, bitmap.height, this.filters, packed => void (picture.packed = packed), () => picture.round !== round)
      picture.drop()
    }
    drawing.addTexture(picture.number, picture.texture!, 0, this.filters)
    return picture.number
  }
  private get filters(): number[] { return [this.gl.LINEAR_MIPMAP_LINEAR, this.gl.LINEAR, this.gl.REPEAT, this.gl.REPEAT] }

  /** The packed picture takes the place of the one that was there. */
  private change(picture: Picture, drawing: Drawing): void {
    const before = picture.texture
    picture.texture = picture.packed
    picture.packed = null
    drawing.addTexture(picture.number, picture.texture!, 0, this.filters)
    this.gl.deleteTexture(before)
  }
}
