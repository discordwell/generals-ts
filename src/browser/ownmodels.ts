// Models of our own in the place of the game's, in the worker that draws (docs/own-models.md). The engine says which of the models that it shows we have one for; its file is fetched when the better graphics are on, and the crate
// draws it from the picture on in which it is there. Whatever is wrong with a file, the game's own model stays.

import { fitOwnModel, MOST, type OwnModel, readOwnModel, type Theirs } from '../formats/ownmodel.ts'
import { type Men, readMen, wordsOfMen } from '../formats/movements.ts'
import type { Drawing } from '../rust/drawing.ts'
import type { Larger } from './larger.ts'

/** What the engine says of a model of the game: the addresses of our file, from where the scripts of the page lie, with a blank between them, that of the movements if it is one of our men, and on what it has to fit. */
export interface OwnWish extends Theirs { address: string; men: string | null; isAlways?: boolean }

/** The numbers that our pictures have in the crate begin here. Those of the game count from 1. */
const SKINS = 1 << 20

interface Ready { model: OwnModel; pictures: ImageBitmap[]; /** Once they are on the card */ textures: WebGLTexture[]; first: number; /** Out of a pack: also with the original's graphics */ isAlways: boolean; /** Packed by now, in the place of which one: for the next picture */ packed: [number, WebGLTexture][]; /** Goes up when its textures are given back. */ round: number }

const picturesOf = ({ pictures }: OwnModel): Promise<ImageBitmap[]> => Promise.all(pictures.map(({ type, bytes }) => createImageBitmap(new Blob([bytes], { type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))

export class OwnModels {
  private readonly gl: WebGL2RenderingContext
  /** By their addresses. Null: it is on its way, or of no use. */
  private readonly files = new Map<string, Ready | null>()
  /** Of these somebody has had one in this game. */
  private readonly used = new Set<Ready>()
  /** With Original nobody sees them, so their pictures are not on the card, and the crate draws the game's own: until they are unpacked again. */
  private away: 'gone' | 'coming' | 'there' | null = null
  /** `words` once it is laid on the game's, and `less` its simpler forms: undefined as long as they are on their way. */
  private readonly wishes: { number: number; wish: OwnWish; words?: Uint32Array; less?: Uint32Array | null }[] = []
  /** How many files are on their way. */
  waiting = 0
  private last = SKINS
  /** The movements of our men. Null: they are on their way, or of no use. */
  private men: Men | null | undefined
  /** The crate that draws now has them. */
  private hasMen = false

  /** So many seconds before each round through the addresses of a file */
  private readonly again: readonly number[]

  constructor(gl: WebGL2RenderingContext, again: readonly number[] = [0, 2, 15]) {
    this.gl = gl
    this.again = again
  }

  /** The crate has got this model of the game, for which we have one. */
  want(number: number, wish: OwnWish): void { this.wishes.push({ number, wish }) }
  /** It begins anew, and with it the numbers of its models. */
  restart(): void {
    this.wishes.length = 0
    this.hasMen = false
    // What the game before this one did not need either goes. Over an evening with all armies that would be all there are.
    for (const [address, ready] of this.files) if (ready && !this.used.has(ready)) {
      this.free(ready)
      this.files.delete(address)
    }
    this.used.clear()
    // Without the card the textures are gone too.
    for (const [address, ready] of this.files) if (ready?.textures.some(texture => !this.gl.isTexture(texture))) this.files.delete(address)
  }

  /** Between two pictures: what has come goes to the crate, one model at a time. Its simpler forms (enhance_fewer.rs) take many milliseconds, so a worker beside makes them, if there is one.
   * `isThere`: somebody on the map has this model. What the engine has only read, whatever may be built in this game, stays where it lies. True if there was something.
   * Without `isBetter` the graphics are the original's, and only what a pack brings is looked at. */
  look(drawing: Drawing, beside: Pick<Larger, 'pack' | 'simplify'> | null = null, isThere: (number: number) => boolean = () => true, isBetter = true): boolean {
    if (isBetter && this.away) return this.comeBack(drawing, beside?.pack ?? null)
    for (const ready of this.files.values()) for (const [i, packed] of ready?.packed.splice(0) ?? []) this.change(ready!, i, packed, drawing)
    for (const one of [...this.wishes]) {
      const { number, wish } = one
      if (!isBetter && !wish.isAlways) continue
      if (!one.words && !isThere(number)) continue
      const ready = this.files.get(wish.address)
      if (ready === undefined) void this.fetch(wish.address)
      if (wish.men !== null && this.men === undefined) void this.fetchMen(wish.men)
      if (!ready || (wish.men !== null && !this.men)) continue
      ready.isAlways ||= wish.isAlways ?? false
      try {
        if (!one.words) {
          one.words = fitOwnModel(ready.model, wish, this.skinsOf(ready, drawing, beside?.pack ?? null), this.men, wish.isAlways)
          if (beside) {
            this.waiting++
            beside.simplify(one.words, less => {
              this.waiting--
              one.less = less
            })
            return false
          }
        } else if (one.less === undefined) continue
        this.wishes.splice(this.wishes.indexOf(one), 1)
        if (wish.men !== null && !this.hasMen) {
          drawing.setMen(wordsOfMen(this.men!))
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
    return false
  }

  private free(ready: Ready): void {
    for (const texture of [...ready.textures, ...ready.packed.map(([, packed]) => packed)]) this.gl.deleteTexture(texture)
    ready.textures = []
    ready.packed = []
    ready.round++ // What is being packed is of no use any more.
  }
  /** The card gets back what it holds for them. The crate has been told to show the game's own: Drawing.giveBack. */
  giveBack(): void {
    for (const ready of this.files.values()) if (ready && !ready.isAlways) this.free(ready)
    this.away ??= 'gone'
  }
  /** True when they are there again. */
  private comeBack(drawing: Drawing, pack: Larger['pack'] | null): boolean {
    if (this.away === 'gone') {
      this.away = 'coming'
      void Promise.all([...this.files.values()].map(async ready => void (ready && ready.first > 0 && !ready.isAlways && (ready.pictures = await picturesOf(ready.model))))).catch(console.warn).then(() => void (this.away = 'there'))
    }
    if (this.away !== 'there') return false
    this.away = null
    for (const ready of this.files.values()) if (ready && ready.first > 0 && !ready.isAlways) this.skinsOf(ready, drawing, pack)
    drawing.ownBack()
    return true
  }

  /** From the first address that has it. A host has none for who comes from outside (docs/hosting.md), and a line can be bad for a moment. */
  private async get(addresses: readonly string[]): Promise<Uint8Array<ArrayBuffer>> {
    let why = ''
    for (const seconds of this.again) {
      if (seconds > 0) await new Promise(resolve => setTimeout(resolve, 1000 * seconds))
      for (const address of addresses) {
        try {
          const answer = await fetch(new URL(address, self.location.href))
          if (answer.ok) return new Uint8Array(await answer.arrayBuffer())
          why = `the server answers ${answer.status}`
        } catch (error) {
          why = (error as Error).message
        }
      }
    }
    throw new Error(why)
  }
  /** Without them, or if they cannot be read, the game's own model stays. */
  private async bytes(address: string, read: (bytes: Uint8Array<ArrayBuffer>) => void | Promise<void>): Promise<void> {
    this.waiting++
    try {
      await read(await this.get(address.split(' ')))
    } catch (error) {
      console.warn(`${address} is not shown: ${(error as Error).message}`)
    } finally {
      this.waiting--
    }
  }
  private fetchMen(address: string): Promise<void> {
    this.men = null
    return this.bytes(address, bytes => void (this.men = readMen(bytes)))
  }
  private fetch(address: string): Promise<void> {
    this.files.set(address, null)
    return this.bytes(address, async bytes => {
      const model = readOwnModel(bytes, address)
      const pictures = await picturesOf(model)
      if (pictures.some(({ width, height }) => Math.max(width, height) > MOST.picture)) throw new Error(`a picture has more than ${MOST.picture} points on a side`)
      this.files.set(address, { model, pictures, textures: [], first: 0, isAlways: false, packed: [], round: 0 })
    })
  }

  /** The numbers of its pictures in this crate. */
  private skinsOf(ready: Ready, drawing: Drawing, pack: Larger['pack'] | null): number[] {
    const { gl } = this
    this.used.add(ready)
    if (ready.pictures.length > 0) {
      const finer = gl.getExtension('EXT_texture_filter_anisotropic'), { round } = ready
      if (ready.first === 0) {
        ready.first = this.last
        this.last += ready.pictures.length
      }
      ready.textures = ready.pictures.map((picture, i) => {
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
        gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(picture.width, picture.height))), gl.RGBA8, picture.width, picture.height)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture)
        gl.generateMipmap(gl.TEXTURE_2D)
        if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 4)
        pack?.(texture, picture.width, picture.height, this.filters, packed => void ready.packed.push([i, packed]), () => ready.round !== round)
        picture.close()
        return texture
      })
      ready.pictures = []
    }
    return ready.textures.map((texture, i) => {
      drawing.addTexture(ready.first + i, texture, 0, this.filters)
      return ready.first + i
    })
  }
  private get filters(): number[] { return [this.gl.LINEAR_MIPMAP_LINEAR, this.gl.LINEAR, this.gl.REPEAT, this.gl.REPEAT] }

  /** The packed picture takes the place of the one that was there. */
  private change(ready: Ready, i: number, packed: WebGLTexture, drawing: Drawing): void {
    const before = ready.textures[i]!
    ready.textures[i] = packed
    if (ready.first > 0) drawing.addTexture(ready.first + i, packed, 0, this.filters)
    this.gl.deleteTexture(before)
  }
}
