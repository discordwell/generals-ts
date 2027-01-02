// Models of our own in the place of the game's, in the worker that draws (docs/own-models.md). The engine says which of the models that it shows we have one for; its file is fetched when the better graphics are on, and the crate
// draws it from the picture on in which it is there. Whatever is wrong with a file, the game's own model stays.

import { addedUp } from '../formats/differences.ts'
import { pictureSize } from '../formats/picturesize.ts'
import { sha256 } from '../formats/sha256.ts'
import { through } from '../formats/zip.ts'
import { giveBack } from '../engine/giveback.ts'
import { fitOwnModel, MOST, type OwnModel, readOwnModel, type Theirs } from '../formats/ownmodel.ts'
import { wordsOfTree } from '../formats/owntree.ts'
import { byTable, type TraitLine } from '../formats/traitstable.ts'
import { type Men, readMen, wordsOfMen } from '../formats/movements.ts'
import type { Drawing } from '../rust/drawing.ts'
import { savesData, Turn } from '../net/errands.ts'
import { collect } from './garbage.ts'
import type { Larger } from './larger.ts'
import { hasAlpha, toCard, unpack, type Unpacked } from './truecolours.ts'

/** What the engine says of a model of the game: the addresses of our file, from where the scripts of the page lie, with a blank between them, that of the movements if it is one of our men, those of the pictures that lie beside it by
 * their names, what the table of traits says of it, and on what it has to fit. `thing`: the name of the thing that has it, if that table asks for it. `until`: OwnAddress in cratemodels.ts */
export interface OwnWish extends Theirs { address: string; men: string | null; isAlways?: boolean; pictures?: Readonly<Record<string, string>>; traits?: readonly TraitLine[]; thing?: string; until?: readonly Pick<OwnWish, 'address' | 'traits'>[] }
/** One that nobody has asked for yet */
export type OwnFile = Pick<OwnWish, 'address' | 'pictures'>
/** Of a kind of tree for which we have a file. `offset`: wordsOfTree */
export type TreeWish = Required<OwnFile> & { offset: [number, number, number] }
/** `words` once it is laid on the game's, and `less` its simpler forms: undefined as long as they are on their way. `isBegun`: somebody has had it. `stands`: since when another form of ours stands there, and 0 when none shall any more. */
interface Waiting { number: number; wish: OwnWish; words?: Uint32Array; less?: Uint32Array | null; isBegun?: boolean; stands?: number }

/** The numbers that our pictures have in the crate begin here. Those of the game count from 1. */
const SKINS = 1 << 20

/** A file of the store (tools/models/store.ts) has its sum for a name, and what comes has to have that sum. */
const sumIn = (address: string): string | null => /\/([0-9a-f]{64})\.[\w.]+$/.exec(address)?.[1] ?? null
/** The browser's own is quick, and is there only with https. */
const sumOf = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> =>
  globalThis.crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('') : sha256(bytes)
/** Models lie in the store packed, and with their numbers as differences. What is packed says so in its first two bytes, wherever it comes from. */
const unpacked = async (bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> => (bytes[0] === 0x1f && bytes[1] === 0x8b ? addedUp(await through(bytes, new DecompressionStream('gzip'), MOST.bytes)) : bytes)
/** The houses of a map are many files, and nobody waits for them: they come behind the first picture of the game that somebody sees, so many milliseconds, and so many at a time. */
const BEHIND = 2000, AT_ONCE = 2
/** So many models have their pictures unpacked and wait for their turn. A picture has 4 to 16 MB of points then, a model has three, and with a battle thirty models come. */
const UNPACKED = 3
/** But debris is small, and a dozen kinds of it are there at once for a second or two. What has no more points in all its pictures than this waits for nobody, and what has no more faces than that has its simpler forms made here, in less time than a letter takes.
 * So many milliseconds of a picture are for models that come: the last one begins within them. */
const SMALL_PICTURES = 1 << 19, SMALL_SHAPE = 500, A_LOOK = 3
/** So many milliseconds what was not hit yet may stand for what is: whoever is nearly done has to look like it, if need be as the game's own. */
const STANDS = 4000
/** What nobody in or near the picture has had for so many milliseconds rests: its pictures have no more than so many points on a side then. Where one usually plays one hardly sees it, and a moment after somebody has it again it is whole, 2^20 points in each picture.
 * That begins when all of them together take so many bytes of the card, with the oldest, a few each second. Who is there is asked ten times a second. */
const RESTS = 60_000, RESTING = 256, ROOM = 64e6, EACH = 1000, ASKS = 100

/** One for each picture, however many models have it. */
class Picture {
  private readonly source: Blob
  private readonly hasAlpha: boolean
  /** Unpacked, on its way to the card */
  bitmap: Unpacked | null = null
  texture: WebGLTexture | null = null
  /** It is packed by now, for the next look */
  packed: WebGLTexture | null = null
  /** In the crate. 0: it has not heard of it */
  number = 0
  /** Goes up when its textures are given back, or another one takes their place. */
  round = 0
  /** When somebody has had it last */
  seenAt = 0
  /** It has the size of RESTING, or gets it now. */
  isResting = false
  /** As it is when it is whole */
  size: readonly [width: number, height: number] = [0, 0]
  /** Of the card, more or less */
  bytes = 0

  private coming: { isResting: boolean; done: Promise<void> } | null = null

  constructor(bytes: Uint8Array<ArrayBuffer>, type: string) {
    this.source = new Blob([bytes], { type })
    this.hasAlpha = hasAlpha(bytes)
  }
  /** Once, whoever asks. */
  unpack(gl: WebGL2RenderingContext, isResting = false): Promise<void> {
    this.isResting = isResting
    if (this.coming?.isResting === isResting) return this.coming.done
    const coming = { isResting, done: this.make(gl, isResting).finally(() => { if (this.coming === coming) this.coming = null }) }
    this.coming = coming
    return coming.done
  }
  private async make(gl: WebGL2RenderingContext, isResting: boolean): Promise<void> {
    const [resizeWidth, resizeHeight] = this.size.map(side => Math.max(1, Math.round(side * RESTING / Math.max(...this.size)))) as [number, number]
    const bitmap = await unpack(gl, this.source, this.hasAlpha, isResting ? { resizeWidth, resizeHeight, resizeQuality: 'high' } : {})
    if (Math.max(bitmap.width, bitmap.height) > MOST.picture) throw new Error(`a picture has more than ${MOST.picture} points on a side`)
    if (this.isResting !== isResting) return bitmap.close() // Meanwhile somebody wants it in its other size.
    this.drop()
    this.bitmap = bitmap
  }
  drop(): void {
    this.bitmap?.close()
    this.bitmap = null
  }
}
export type Beside = Pick<Larger, 'pack' | 'simplify' | 'letGo'>
interface Ready { model: OwnModel; pictures: Picture[]; /** Of its own pictures together */ points: number; /** The parts of the game's model on which it lies */ on?: readonly string[]; /** Out of a pack: also with the original's graphics */ isAlways: boolean }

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
  private readonly wishes: Waiting[] = []
  /** The kinds of trees of the map that wait for their file, by their numbers, and those files that the crate has: they stand all over the map, so their pictures never rest. */
  private readonly trees = new Map<number, TreeWish>()
  private readonly planted = new Set<Ready>()
  /** So many files and pictures are on their way, and so many models wait for the pictures of others to go to the card. */
  private due = 0
  private queued = 0
  get waiting(): number { return this.due + this.queued }
  /** What may be wanted soon, and whether one of these is on its way: `expect` */
  private readonly ahead: OwnFile[] = []
  private isAhead = false
  private last = SKINS
  /** The models that the crate has, by their numbers */
  private readonly given = new Map<number, Ready>()
  /** Pictures that are on the card and get their other size */
  private readonly changing = new Set<Picture>()
  private askedAt = 0
  private restedAt = 0
  private beside: Beside | null = null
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
  /** The map has these kinds of trees, and no longer those of before. Null: the game's own stays. */
  wantTrees(kinds: readonly (TreeWish | null)[]): void {
    this.trees.clear()
    this.planted.clear()
    kinds.forEach((wish, kind) => wish && this.trees.set(kind, wish))
  }
  /** Debris and wrecks are there all at once and are gone again in seconds, so their files come ahead: one at a time, and only while nothing else is on its way and no letter of a match is late. Nothing of them goes to the card before somebody has one. */
  expect(files: readonly OwnFile[]): void { if (!savesData()) this.ahead.push(...files) }
  private fetchAhead(): void {
    if (this.isAhead || this.waiting > 0 || this.turn.is === 'wait' || this.turn.is === 'stop' || performance.now() - this.seenAt < this.behind) return
    let next = this.ahead.shift()
    while (next && this.files.has(next.address)) next = this.ahead.shift()
    if (!next) return
    this.isAhead = true
    void this.fetch(next, true).finally(() => (this.isAhead = false))
  }
  /** It begins anew, and with it the numbers of its models. */
  restart(): void {
    this.wishes.length = this.ahead.length = this.queued = 0
    this.hasMen = false
    this.seenAt = Infinity
    this.unpacked.clear()
    this.given.clear()
    this.wantTrees([])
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

  /** Between two pictures: what has come goes to the crate, as much as there is time for. Its simpler forms (enhance_fewer.rs) take many milliseconds, so a worker beside makes them, if there is one.
   * `isThere`: somebody on the map has this model. What the engine has only read, whatever may be built in this game, stays where it lies. But what somebody has had comes to its end also when he is gone: debris lives for a second or two,
   * and the next one wants it as well. True if there was something.
   * Without `isBetter` the graphics are the original's, and only what a pack brings is looked at. `isSeen`: somebody will see this picture, and it is none that is drawn behind the loading screen. */
  look(drawing: Drawing, beside: Beside | null = null, isThere: (number: number) => boolean = () => true, isBetter = true, isSeen = true): boolean {
    this.queued = 0
    this.beside = beside
    this.seenAt = isSeen ? Math.min(this.seenAt, performance.now()) : Infinity
    if (isBetter && this.away) return this.comeBack(drawing)
    for (const picture of this.pictures()) if (picture.packed) this.change(picture, drawing)
    if (isBetter) {
      this.rest(drawing, isThere)
      this.plant(drawing)
    }
    const begun = performance.now()
    let hasChanged = false
    for (const one of this.wishes) if (isBetter || one.wish.isAlways) {
      one.isBegun ||= isThere(one.number)
      if (one.isBegun && one.wish.until && this.standIn(one, one.wish.until, drawing)) hasChanged = true
    }
    for (const one of [...this.wishes]) {
      const { number, wish } = one
      if (!one.isBegun || (!isBetter && !wish.isAlways)) continue
      const ready = this.files.get(wish.address)
      if (ready === undefined && (sumIn(wish.address) === null || (this.coming < AT_ONCE && performance.now() - this.seenAt >= this.behind))) void this.fetch(wish)
      if (wish.men !== null && this.men === undefined) void this.fetchMen(wish.men)
      if (!ready || (wish.men !== null && !this.men)) continue
      ready.isAlways ||= wish.isAlways ?? false
      try {
        if (!one.words) {
          if (!this.isUnpacked(ready, wish.address)) {
            this.queued++
            continue
          }
          let { model } = ready
          try {
            model = byTable(model, wish.traits ?? [], wish.thing)
          } catch (error) {
            console.warn(`${wish.address} has its traits as the names of its meshes say: ${(error as Error).message}`)
          }
          ready.on = wish.parts.map(({ name }) => name)
          one.words = fitOwnModel(model, wish, this.skinsOf(ready, drawing), this.men, wish.isAlways)
          if (beside && one.words[1]! > SMALL_SHAPE) {
            this.due++
            beside.simplify(one.words, less => {
              this.due--
              one.less = less
            })
            if (performance.now() - begun > A_LOOK) return hasChanged
            continue
          }
        } else if (one.less === undefined) continue
        this.wishes.splice(this.wishes.indexOf(one), 1)
        this.given.set(number, ready)
        if (wish.men !== null && !this.hasMen) {
          const words = wordsOfMen(this.men!)
          drawing.setMen(words)
          giveBack(words.buffer)
          this.hasMen = true
        }
        if (!drawing.setOwn(number, one.words, one.less, wish.isAlways)) throw new Error('It does not fit on the bones.')
        hasChanged = true
        if (performance.now() - begun > A_LOOK) return true
      } catch (error) {
        const at = this.wishes.indexOf(one)
        if (at >= 0) this.wishes.splice(at, 1)
        if (one.stands) drawing.dropOwn(number)
        console.warn(`${wish.address} is not shown: ${(error as Error).message}`)
      }
    }
    if (isBetter) this.fetchAhead()
    return hasChanged
  }

  /** Whoever is hit goes on as he was until the file of his next form is there: with the game's own in between he would turn into that and back. True if it changes something. */
  private standIn(one: Waiting, until: NonNullable<OwnWish['until']>, drawing: Drawing): boolean {
    if (one.stands) {
      if (performance.now() - one.stands < STANDS) return false
      one.stands = 0
      drawing.dropOwn(one.number)
      return true
    }
    if (one.stands !== undefined) return false
    // Only who stands there already: of another one the crate would have to make the simpler forms now, in this picture.
    const shown = new Set(this.given.values()), before = until.find(({ address }) => { const ready = this.files.get(address); return ready && shown.has(ready) && ready.pictures.every(({ texture }) => texture) })
    if (!before) return false
    one.stands = 0
    const ready = this.files.get(before.address)!
    try {
      const words = fitOwnModel(byTable(ready.model, before.traits ?? [], one.wish.thing), one.wish, this.skinsOf(ready, drawing), null, false, ready.on)
      if (!drawing.setOwn(one.number, words)) return false
      one.stands = performance.now()
      this.given.set(one.number, ready)
      return true
    } catch {
      return false // It does not fit on these bones, so the game's own stands there.
    }
  }

  /** Trees of ours whose files have come take the place of the game's. They come while the map loads, all at once: one is some kilobytes, and a family has one picture. */
  private plant(drawing: Drawing): void {
    for (const [kind, wish] of this.trees) {
      const { address, offset } = wish, ready = this.files.get(address)
      if (ready === undefined) void this.fetch(wish)
      if (!ready) continue
      if (!this.isUnpacked(ready, address)) {
        this.queued++
        continue
      }
      this.trees.delete(kind)
      try {
        const [skin] = this.skinsOf(ready, drawing)
        if (!drawing.setOwnTree(kind, wordsOfTree(ready.model, skin!, offset))) throw new Error('There is no such kind.')
        this.planted.add(ready)
      } catch (error) {
        console.warn(`${address} is not shown: ${(error as Error).message}`)
      }
    }
  }

  /** Whether all its pictures are on the card or can go there. Those that are not are unpacked when it is their turn. */
  private isUnpacked(ready: Ready, address: string): boolean {
    const rest = ready.pictures.filter(({ bitmap, texture }) => !bitmap && !texture)
    if (rest.length === 0) return true
    const isSmall = ready.points <= SMALL_PICTURES
    if (this.unpacked.has(ready) || (!isSmall && [...this.unpacked].filter(({ points }) => points > SMALL_PICTURES).length >= UNPACKED)) return false
    this.unpacked.add(ready)
    this.due++
    void Promise.all(rest.map(picture => picture.unpack(this.gl))).catch((error: unknown) => {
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

  /** What was seen in this picture or near it is whole, and of what was not for long some more rests. */
  private rest(drawing: Drawing, isThere: (number: number) => boolean): void {
    let points = 0
    for (const picture of this.changing) if (picture.bitmap && points < 1 << 20) {
      points += picture.bitmap.width * picture.bitmap.height
      this.give(picture, drawing)
      if (!picture.isResting) this.askedAt = 0 // There is room for the next one.
    }
    const now = performance.now()
    if (now - this.askedAt < ASKS) return
    this.askedAt = now
    for (const { pictures } of this.planted) for (const picture of pictures) picture.seenAt = now
    for (const [number, { pictures }] of this.given) if (isThere(number)) for (const picture of pictures) {
      picture.seenAt = now
      if (picture.isResting && !this.changing.has(picture) && this.changing.size < UNPACKED) this.resize(picture, false)
    }
    if (now - this.restedAt < EACH) return
    this.restedAt = now
    const all = [...new Set(this.pictures())], isOld = ({ texture, isResting, size, seenAt }: Picture): boolean => texture !== null && !isResting && Math.max(...size) > RESTING && now - seenAt >= RESTS
    let bytes = all.reduce((sum, picture) => sum + picture.bytes, 0)
    for (const picture of all.filter(isOld).sort((a, b) => a.seenAt - b.seenAt)) {
      if (bytes <= ROOM || this.changing.size >= UNPACKED) return
      bytes -= picture.bytes
      this.resize(picture, true)
    }
  }
  private resize(picture: Picture, isResting: boolean): void {
    this.changing.add(picture)
    picture.unpack(this.gl, isResting).then(() => { if (![...this.pictures()].includes(picture)) picture.drop() /* Its game is over. */ }, (error: unknown) => {
      console.warn(error)
      this.changing.delete(picture)
    })
  }

  private letGo(texture: WebGLTexture | null): void {
    if (!texture) return
    if (this.beside) this.beside.letGo(texture)
    else this.gl.deleteTexture(texture)
  }
  private free(picture: Picture): void {
    for (const texture of [picture.texture, picture.packed]) this.letGo(texture)
    picture.texture = picture.packed = null
    picture.bytes = 0
    picture.round++ // What is being packed is of no use any more.
    this.changing.delete(picture)
    if (picture.isResting) picture.drop()
    picture.isResting = false
  }
  /** The card gets back what it holds for them. The crate has been told to show the game's own: Drawing.giveBack. */
  giveBack(): void {
    for (const picture of this.pictures(false)) this.free(picture)
    if (this.away !== 'coming') this.away = 'gone'
  }
  /** True when they are there again. */
  private comeBack(drawing: Drawing): boolean {
    if (this.away === 'gone') {
      this.away = 'coming'
      const gone = new Set([...this.pictures(false)].filter(({ number, texture, bitmap }) => number > 0 && !texture && !bitmap))
      void Promise.all([...gone].map(picture => picture.unpack(this.gl))).catch(console.warn).then(() => void (this.away = 'there'))
    }
    if (this.away !== 'there') return false
    // One at a time: all of them are some hundred megabytes, and the game would stand still for so long.
    for (const picture of this.pictures(false)) if (picture.number > 0 && picture.bitmap) {
      this.give(picture, drawing)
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
  private async bytes(address: string, read: (bytes: Uint8Array<ArrayBuffer>) => void | Promise<void>, isAhead = false): Promise<void> {
    const isOfStore = sumIn(address) !== null
    if (!isAhead) this.due++
    if (isOfStore) this.coming++
    try {
      await read(await unpacked(await this.get(address.split(' '))))
    } catch (error) {
      this.failed.add(address)
      console.warn(`${address} is not shown: ${(error as Error).message}`)
    } finally {
      if (!isAhead) this.due--
      if (isOfStore) this.coming--
      if (this.due === 0 && !isAhead) collect() // To read a model makes much that nobody needs then, and this worker makes little else.
    }
  }
  private fetchMen(address: string): Promise<void> {
    this.men = null
    return this.bytes(address, bytes => void (this.men = readMen(bytes)))
  }
  private fetch({ address, pictures: lying = {} }: OwnFile, isAhead = false): Promise<void> {
    this.files.set(address, null)
    return this.bytes(address, async bytes => {
      const model = readOwnModel(bytes, address)
      const pictures = await Promise.all(model.pictures.map(one => ('beside' in one ? this.share(one.beside, lying[one.beside]) : new Picture(one.bytes, one.type))))
      const points = model.pictures.reduce((sum, one) => { const size = 'bytes' in one ? pictureSize(one.bytes) : null; return sum + (size ? size.width * size.height : 0) }, 0)
      model.pictures.length = 0 // Each has its own by now, and nobody reads them in the file once more.
      const ready = { model, pictures, points, isAlways: false }
      this.files.set(address, ready)
      if (isAhead) return
      this.fresh.add(ready)
      this.isUnpacked(ready, address) // Somebody wants it: if there is room it begins now.
    }, isAhead)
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
  private skinsOf(ready: Ready, drawing: Drawing): number[] {
    this.used.add(ready)
    this.unpacked.delete(ready)
    return ready.pictures.map(picture => this.give(picture, drawing))
  }
  /** It is on the card from now on, if it was not, and the crate knows it by this number. */
  private give(picture: Picture, drawing: Drawing): number {
    const { gl } = this, { bitmap } = picture, before = bitmap ? [picture.texture, picture.packed] : []
    picture.number ||= this.last++
    if (bitmap) {
      const { width, height } = bitmap, round = ++picture.round
      picture.packed = null
      picture.bytes = 4 * width * height * 4 / 3
      if (!picture.isResting) {
        picture.size = [width, height]
        picture.seenAt = performance.now()
      }
      const texture = picture.texture = gl.createTexture(), finer = gl.getExtension('EXT_texture_filter_anisotropic')
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(width, height))), gl.RGBA8, width, height)
      toCard(gl, bitmap)
      gl.generateMipmap(gl.TEXTURE_2D)
      if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 4)
      this.beside?.pack(texture, width, height, this.filters, packed => void (picture.packed = packed), () => picture.round !== round)
      picture.drop()
      this.changing.delete(picture)
    }
    drawing.addTexture(picture.number, picture.texture!, 0, this.filters)
    for (const texture of before) this.letGo(texture)
    return picture.number
  }
  private get filters(): number[] { return [this.gl.LINEAR_MIPMAP_LINEAR, this.gl.LINEAR, this.gl.REPEAT, this.gl.REPEAT] }

  /** The packed picture takes the place of the one that was there. */
  private change(picture: Picture, drawing: Drawing): void {
    const before = picture.texture
    picture.texture = picture.packed
    picture.packed = null
    picture.bytes /= 4
    drawing.addTexture(picture.number, picture.texture!, 0, this.filters)
    this.letGo(before)
  }
}
