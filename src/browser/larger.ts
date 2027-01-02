// Larger pictures in the place of the game's own, in the worker that draws. This is the one place that decides which picture is bound. Each texture that is seen in the world and stems from a file is asked for once, of
// workers beside this one (page/larger.ts), and comes by and by. Until then, and when the better graphics are off, the game's own is bound: it stays on the card as it is.

import { giveBack } from '../engine/giveback.ts'
import type { Errand } from '../net/errands.ts'
import { Large, nameOf, type Sum } from './artform.ts'
import type { Cut } from './cuts.ts'
import type { Card, Texture } from './d3d8resources.ts'

/** Of the pictures on: src/rust/enhance.ts. */
export const picturesOf = (enhance: number): number => enhance >> 8 & 15

/** A picture and all its smaller ones, packed for the card. */
export interface Packed {
  width: number
  height: number
  /** WebGL's number: BC7, ASTC of 4 by 4 points, or RGBA8 */
  format: number
  /** From the largest down to a single point */
  levels: Uint8Array[]
}
/** What a picture is on: `Kind` of rust/enlarge/src/make.rs. A body is whoever lives. A bar is a window that may be the frame of the control bar, which is drawn anew (page/bars) and never comes to the crate as one. */
export const Kind = { POINTER: 0, GROUND: 1, THING: 2, BODY: 3, WINDOW: 4, BAR: 5 } as const
export type Kind = (typeof Kind)[keyof typeof Kind]
/** Letters to one of the workers. */
export interface ToLarger {
  /**
   * The checksum of the file (FNV-1a of 64 bits, the lower half first, or 0 and 0 if there is none), the colour of a player that was put in, 0 for none, or which layer it is for the card to put it in (isLayer of artpoints.ts),
   * how large it shall be when it is in the set (artform.ts), and how many times as large when it is made here. Once as large it is only packed.
   * `cuts` are pictures in it that are drawn each by itself; then nothing else of it is.
   */
  ask: { id: number; sum: [number, number]; colour: number; large: Large; scale: number; format: number; kind: Kind; cuts?: Cut[] }
  /** The game's own picture, four bytes for each point, because nobody has a larger one yet. */
  make: { order: ToLarger['ask']; width: number; height: number; points: ArrayBuffer }
  /** A model of our own, as the crate takes it: its simpler forms are wanted. */
  simplify: { id: number; words: ArrayBuffer }
}
export interface FromLarger {
  /** The larger picture. `isByCard`: whether the net has made it there just now. Not there: no net has. */
  there: { id: number; picture: Packed; isByCard?: boolean }
  /** There is none yet: send the game's own. */
  missing: number
  /** None can be made. */
  failed: number
  /** The simpler forms of a model. */
  simpler: { id: number; words: ArrayBuffer }
}
/** What is only packed, or drawn, needs none. */
export const needsNet = ({ scale, kind }: ToLarger['ask']): boolean => scale > 1 && kind !== Kind.BAR
export interface LargerWorkers {
  send<K extends keyof ToLarger>(kind: K, data: ToLarger[K], transfer?: Transferable[]): void
  /** The one with the net ends, and nobody answers what it was asked to make. False: it has other things to do too, and goes on. */
  stop(): boolean
  /** What may be fetched now beside a match: src/net/errands.ts */
  errand(is: Errand): void
  /** The game has this picture now, and will show it before long. */
  expect(sum: [number, number], large: Large): void
  /**
   * The card has too little to spare, and mostly no memory of its own: no larger picture is made for it, since the net would work for minutes beside the game and take up to a gigabyte meanwhile. It gets those that are there already, out
   * of the set or the browser's storage, and everything else stays the game's own.
   */
  readonly isWeak: boolean
}

/** What stands beside a texture of a file. */
export interface Source {
  sum: [number, number]
  colour: number
  /** Pictures in it that are drawn each by itself */
  cuts?: Cut[]
  /** The squares of a texture that is put together of several files. */
  pieces?: { sum: [number, number]; x: number; y: number; size: number }[]
  /** Null until it was seen. */
  wanted: Wanted | null
  larger: WebGLTexture | null
}

/** Whether the frame of the control bar can lie in this texture: one picture nearly as wide as the screen that the original draws for, and a third as high. */
const hasBar = ({ width, height }: Pick<Texture, 'width' | 'height'>, { cuts }: Source): boolean => width === 1024 && height === 256 && cuts?.some(([,, wide, high]) => wide >= 780 && high >= 170) === true

/** One picture on its way. */
interface Wanted {
  order: ToLarger['ask']
  /** That it will have on the card, more or less */
  bytes: number
  /** Where the game's own is. */
  from: WebGLTexture
  level: number
  x: number
  y: number
  width: number
  height: number
  /** Where the larger one goes: a texture of its own, a layer of one, or a square in one. */
  target: Target
  layer: number
  /** In points of the larger one. So many levels go there, from the one on that is `wide`, with so many points of the other side around the first. Null: it is all there is. */
  square: { x: number; y: number; wide: number; level: number; levels: number; around: number } | null
}
interface Target {
  /** All of it, where the first picture that comes is only a part of it. */
  size: { width: number; height: number; levels: number } | null
  /** So many levels it has more than the game's own, where `size` is said. */
  more?: number
  layers: number
  isFlat: boolean
  filters: number[]
  name: WebGLTexture | null
  /** Of the first picture that has come */
  width?: number
  /** So many pictures are to come for it. */
  missing: number
  /** One of them has not come, so there is none at all. */
  isLost?: boolean
  done(name: WebGLTexture): void
  isGone(): boolean
  /** So many of the largest levels of the game's own are left out when it is drawn, where the player wants less of its pictures: SetLOD. */
  less?(): number
}
/** A picture of the crate's, with three layers if it takes the colour of a player. */
interface Skin { sums: [number, number][]; own: WebGLTexture; larger: WebGLTexture | null; isGone: boolean; isAsked: boolean; /** When it is seen the first time */ ask(): void }

/** Bytes that go to the card between two pictures: so none of them is late. */
const PIECE = 1 << 20
/** Pictures that are read back at once. */
const READING = 2
const LEAST = 16, LARGEST = 2048
/** From this step of the pictures on those of the set are as large as they come, on a screen that has so many points from top to bottom. */
const FULL = 3, FINE = 1200
/** What is read back at once, if none is wider: pictures of our own models can be. */
const WIDE = 1024, HIGH = 2048
/** Points of the other side around a square: TILE_OFFSET / 2 in terraintex.ts */
const AROUND = 4
/** Bytes that the larger ones may have on the card together, also those that are still to come: a whole game keeps less than a gigabyte there. */
const ROOM = 4e8
/** And on a weak card */
const LITTLE_ROOM = 1.2e8
/** Milliseconds in which one that has come becomes as fine as it is, from where it looks like the game's own, so that nobody sees it jump. */
const RISE = 600
/** So many milliseconds after the original's picture was chosen the card has its room again. Whoever only compares the two goes back before. */
export const COMPARES = 10_000
/** Milliseconds after which the one that draws does himself what was asked of a worker beside */
const PATIENCE = 4_000
/** Steps for each level on that way */
export const BLURS = 8

/** A part of a level, as it goes to the card. */
interface Part { level: number; x: number; y: number; width: number; height: number; bytes: Uint8Array }

export class Larger {
  /** The step of the pictures. */
  step = 0
  private readonly card: Card
  private readonly workers: LargerWorkers
  private readonly format: number
  /** Puts another texture in the place of one of the crate's. */
  private readonly swap: (from: WebGLTexture, to: WebGLTexture) => void
  /** Tells the crate what stands out of one of its pictures: rust/draw/src/enhance_relief.rs. */
  raise: ((number: number, relief: Uint8Array) => void) | null = null
  /** The same by the checksum of the picture's file */
  private readonly reliefs = new Map<string, Uint8Array>()
  private readonly wanted = new Map<number, Wanted>()
  private toRead: Wanted[] = []
  /** What the net is making, and what it shall make when it may again */
  private readonly making = new Map<number, Wanted>()
  private readonly later: Wanted[] = []
  private isHeld = false
  /** Who waits for the simpler forms of a model of our own */
  private readonly forms = new Map<number, (less: Uint32Array | null) => void>()
  private reading: { wanted: Wanted; buffer: WebGLBuffer; sync: WebGLSync }[] = []
  private toSend: { wanted: Wanted; picture: Packed; parts: Part[]; row: number }[] = []
  private readonly skins = new Map<number, Skin>()
  private readonly skinOf = new Map<WebGLTexture, Skin>()
  /** All larger ones on the card, and how many bytes each has. */
  private readonly made = new Map<WebGLTexture, number>()
  private bytes = 0
  /** Bytes of those that were asked for and are not there yet */
  private coming = 0
  /** Those that have just come: since when, how many levels they have more than the game's own, and where. */
  private readonly rising = new Map<WebGLTexture, { since: number; levels: number; isFlat: boolean }>()
  private now = 0
  private last = 0
  private programs: { flat: WebGLProgram; layers: WebGLProgram } | null = null
  private frame: { name: WebGLFramebuffer; store: WebGLRenderbuffer; wide: number } | null = null

  /** Null where the card has no format for larger pictures. */
  static on(card: Card, workers: LargerWorkers, swap: (from: WebGLTexture, to: WebGLTexture) => void): Larger | null {
    const { gl } = card
    const format = gl.getExtension('EXT_texture_compression_bptc')?.COMPRESSED_RGBA_BPTC_UNORM_EXT ?? gl.getExtension('WEBGL_compressed_texture_astc')?.COMPRESSED_RGBA_ASTC_4x4_KHR
    if (!format) return null
    card.larger = new Larger(card, workers, format, swap)
    card.live.add(card.larger)
    return card.larger
  }
  private constructor(card: Card, workers: LargerWorkers, format: number, swap: (from: WebGLTexture, to: WebGLTexture) => void) {
    this.card = card
    this.workers = workers
    this.format = format
    this.swap = swap
  }

  /** How many are still to come. */
  get waiting(): number { return this.wanted.size }

  /** What is bound for this texture, which is seen now, in the world or on the screen. */
  of(texture: Texture, source: Source, isScreen: boolean): WebGLTexture {
    const isBar = isScreen && hasBar(texture, source)
    if (this.step < (!isBar && (isScreen || source.pieces) ? 2 : 1)) return texture.name!
    if (source.larger) return source.larger
    if (!source.wanted && !this.isFull && texture.width >= LEAST && texture.height >= LEAST) {
      const target: Target = { size: null, layers: 1, isFlat: true, filters: [], name: null, missing: 1, done: name => void (source.larger = name), isGone: () => texture.name === null || texture.source !== source, less: () => texture.lod }
      if (source.pieces) source.wanted = this.askPieces(source.pieces, texture, target)
      // Windows were drawn for a screen 600 points high.
      else source.wanted = this.ask(source, { from: texture.name!, level: 0, x: 0, y: 0, width: texture.width, height: texture.height, target, layer: 0, square: null }, isScreen ? this.isFine || isBar ? 4 : 2 : this.scaleFor(texture.width, texture.height), isBar ? Kind.BAR : isScreen ? Kind.WINDOW : Kind.THING)
    }
    return texture.name!
  }
  /** How much too soft this one is still to be seen, in parts of a level (BLURS). 0: as it is. */
  blurOf(texture: WebGLTexture): number {
    const one = this.rising.size > 0 ? this.rising.get(texture) : undefined
    // It may have come since the last picture, whose time `now` is. No softer than the game's own, or a tank is one plain colour for a moment.
    return one ? Math.ceil(BLURS * one.levels * (1 - Math.min(1, Math.max(0, (this.now - one.since) / RISE)))) : 0
  }

  /** The ground: each square is made for itself, since it goes on at its edges with its other side. What is seen from far away stays as it is. */
  private askPieces(pieces: NonNullable<Source['pieces']>, { name, width, height, levels }: Texture, target: Target): Wanted | null {
    const { gl } = this.card, scale = 2, more = Math.log2(scale), own = { from: name!, target, layer: 0 }
    if (Math.max(width, height) * scale > gl.getParameter(gl.MAX_TEXTURE_SIZE) || width >> 1 > WIDE || height >> 1 > HIGH) return null
    target.size = { width: width * scale, height: height * scale, levels: levels + more }
    target.more = more
    target.missing = pieces.length + levels - 1
    let last: Wanted | null = null
    for (const { sum, x, y, size } of pieces) last = this.ask({ sum, colour: 0 }, { ...own, level: 0, x, y, width: size, height: size, square: { x: x * scale, y: y * scale, wide: size * scale, level: 0, levels: 1 + more, around: AROUND * scale } }, scale, Kind.GROUND)
    for (let level = 1; level < levels; level++) last = this.ask({ sum: [0, 0], colour: 0 }, { ...own, level, x: 0, y: 0, width: width >> level, height: height >> level, square: { x: 0, y: 0, wide: width >> level, level: level + more, levels: 1, around: 0 } }, 1, Kind.GROUND)
    return last
  }

  /** What stands out of the picture that this file has, for the models that are there and for those that come. */
  setRelief(sum: Sum, relief: Uint8Array): void {
    this.reliefs.set(nameOf(sum), relief)
    for (const [number, { sums }] of this.skins) if (sums.some(own => nameOf(own) === nameOf(sum))) this.raise?.(number, relief)
  }

  /** The crate has got a picture: `own` with a layer for each of these textures. */
  addSkin(number: number, textures: readonly Texture[], own: WebGLTexture, filters: Iterable<number>, kind: Kind): void {
    this.dropSkin(number)
    const [first] = textures, sources = textures.flatMap(({ source }) => source ?? [])
    if (!first || first.width < LEAST || first.height < LEAST || sources.length < textures.length) return
    const { width, height } = first
    const skin: Skin = { sums: sources.map(({ sum }) => sum), own, larger: null, isGone: false, isAsked: false, ask: () => {
      const target = targetNow()
      sources.forEach((source, layer) => this.ask(source, { from: own, level: 0, x: 0, y: 0, width, height, target, layer, square: null }, this.scaleFor(width, height), kind))
    } }
    this.skins.set(number, skin)
    this.skinOf.set(own, skin)
    const relief = this.reliefs.get(nameOf(skin.sums[0]!))
    if (relief) this.raise?.(number, relief)
    const all = [...filters], targetNow = (): Target => ({
      size: null, layers: textures.length, isFlat: false, filters: all, name: null, missing: textures.length, isGone: () => skin.isGone,
      done: name => {
        skin.larger = name
        if (this.step > 0) this.swap(own, name)
      },
    })
  }
  /** Packs a picture that is on the card and no larger one of anything, as those of our own models are (ownmodels.ts): so it needs a quarter of the room there. `done` hears of the packed one. */
  readonly pack = (from: WebGLTexture, width: number, height: number, filters: number[], done: (packed: WebGLTexture) => void, isGone: () => boolean = () => false): void => {
    if (Math.max(width, height) > LARGEST || width % 4 || height % 4) return
    this.ask({ sum: [0, 0], colour: 0 }, { from, level: 0, x: 0, y: 0, width, height, layer: 0, square: null, target: { size: null, layers: 1, isFlat: true, filters, name: null, missing: 1, done, isGone } }, 1, Kind.THING)
  }
  /** Whoever has packed a picture gives it back here: its bytes count for the room that all of them have. */
  readonly letGo = (texture: WebGLTexture): void => this.delete(texture)
  /** Has the simpler forms of a model of our own worked out beside: `done` gets the words that come behind those of the model, or null when nobody has done it in time. */
  readonly simplify = (words: Uint32Array, done: (less: Uint32Array | null) => void): void => {
    const id = ++this.last, own = words.slice()
    this.forms.set(id, done)
    this.workers.send('simplify', { id, words: own.buffer }, [own.buffer])
    setTimeout(() => this.simpler({ id, words: null }), PATIENCE)
  }
  simpler({ id, words }: { id: number; words: ArrayBuffer | null }): void {
    const done = this.forms.get(id)
    this.forms.delete(id)
    done?.(words && words.byteLength > 0 ? new Uint32Array(words) : null)
  }
  /** The crate draws with this one: so it is in sight. */
  readonly onBound = (texture: WebGLTexture | null): void => {
    const skin = this.step > 0 && texture ? this.skinOf.get(texture) : undefined
    if (!skin || skin.isAsked || this.isFull) return
    skin.isAsked = true
    skin.ask()
  }
  /** The crate begins anew. */
  dropSkins(): void { for (const number of this.skins.keys()) this.dropSkin(number) }
  /** The crate forgets this one: what it knows has to be the one that it made. */
  dropSkin(number: number): void {
    const skin = this.skins.get(number)
    if (!skin) return
    skin.isGone = true
    this.skinOf.delete(skin.own)
    this.skins.delete(number)
    if (!skin.larger) return
    if (this.step > 0) this.swap(skin.larger, skin.own)
    this.delete(skin.larger)
  }
  /** A texture of the tape is freed. */
  free(source: Source): void {
    if (source.larger) this.delete(source.larger)
    source.larger = source.wanted = null
  }
  private delete(texture: WebGLTexture): void {
    this.card.gl.deleteTexture(texture)
    this.bytes -= this.made.get(texture) ?? 0
    this.made.delete(texture)
    this.rising.delete(texture)
  }
  /** The card has lost everything. */
  forget(): void {
    this.made.clear()
    this.rising.clear()
    this.bytes = this.coming = 0
    this.wanted.clear()
    this.toRead.length = this.reading.length = this.toSend.length = this.later.length = 0
    this.making.clear()
    this.skins.clear()
    this.skinOf.clear()
    this.programs = this.frame = null
  }

  setStep(step: number): void {
    if ((step > 0) !== (this.step > 0)) for (const { own, larger } of this.skins.values()) if (larger) this.swap(step > 0 ? own : larger, step > 0 ? larger : own)
    this.step = step
    this.now = performance.now()
    if (step > 0) this.seen = this.now
    else if (this.seen > 0 && this.now - this.seen > COMPARES) this.giveBack()
  }
  /** When larger pictures were shown last. 0: none since the card has its room again. */
  private seen = 0
  /** What is wanted once more comes out of the browser's storage. */
  private giveBack(): void {
    this.seen = 0
    this.forgetWishes()
    for (const skin of this.skins.values()) {
      if (skin.larger) this.delete(skin.larger)
      skin.larger = null
      skin.isAsked = false
    }
    for (const thing of this.card.live) {
      const { source } = thing as Partial<Texture>
      if (source) this.free(source)
    }
  }
  /** What is still on its way for the better graphics: nobody puts it onto the card now, so all that comes would wait here, some hundred megabytes of it. What is only packed stays wanted. */
  private forgetWishes(): void {
    for (const { order, square } of [...this.wanted.values()]) if (order.scale > 1 || square) this.drop(order.id, true)
    const isWanted = ({ order }: Wanted): boolean => this.wanted.has(order.id), { gl } = this.card
    this.toRead = this.toRead.filter(isWanted)
    this.later.length = 0 // All of these are for the net.
    this.making.clear()
    this.toSend = this.toSend.filter(({ wanted }) => isWanted(wanted))
    this.reading = this.reading.filter(({ wanted, buffer, sync }) => {
      if (isWanted(wanted)) return true
      gl.deleteBuffer(buffer)
      gl.deleteSync(sync)
      return false
    })
  }

  /** Asked before the first of all that go into one texture, never between them: with some of its pieces it would lie on the card for ever and never be shown. What is only packed takes a quarter of the room that it has, so nobody asks. */
  private get isFull(): boolean { return this.bytes + this.coming > (this.workers.isWeak ? LITTLE_ROOM : ROOM) }
  private get isFine(): boolean { return this.card.gl.drawingBufferHeight > FINE }
  /** What has few points is drawn out most. */
  private scaleFor(width: number, height: number): number { return this.large === Large.FULL && Math.max(width, height) <= 256 ? 4 : 2 }
  private get large(): Large { return this.step >= FULL && this.isFine ? Large.FULL : Large.HALF }
  expect({ sum, pieces }: Source, { width, height }: Texture): void {
    if (this.step === 0) return
    if (pieces) for (const { sum } of pieces) this.workers.expect(sum, Large.HALF)
    else if (Math.min(width, height) >= LEAST && Math.max(width, height) < LARGEST) this.workers.expect(sum, this.large)
  }
  private ask({ sum, colour, cuts }: Pick<Source, 'sum' | 'colour' | 'cuts'>, what: Omit<Wanted, 'order' | 'bytes'>, wish: number, kind: Kind): Wanted | null {
    const id = ++this.last, scale = Math.min(wish, LARGEST / Math.max(what.width, what.height))
    if (scale < wish && scale < 2) return null
    const order = { id, sum, colour, large: what.square ? Large.HALF : wish > 2 ? Large.FULL : this.large, scale, format: this.format, kind, ...(cuts?.length && what.target.isFlat && { cuts }) }, wanted: Wanted = { ...what, order, bytes: what.width * what.height * scale * scale * 4 / 3 }
    this.wanted.set(id, wanted)
    this.coming += wanted.bytes
    this.workers.send('ask', order)
    return wanted
  }

  // ---- What the workers say

  missing(id: number): void {
    const wanted = this.wanted.get(id)
    if (wanted) this.make(wanted)
  }
  /** One that is only packed needs no net. */
  private make(wanted: Wanted): void {
    if (this.workers.isWeak && wanted.order.scale > 1 && wanted.order.kind !== Kind.BAR) return this.drop(wanted.order.id, true)
    // That makes room on the card at once: nobody waits for it behind the pictures of the net.
    if (wanted.order.scale === 1) this.toRead.unshift(wanted)
    else (this.isHeld && needsNet(wanted.order) ? this.later : this.toRead).push(wanted)
  }
  /** While a map is loaded or a film is shown nobody makes a picture larger: a third of a gigabyte of memory, and a processor or a part of the card, are for the game then. What was in sight before it mostly is not any more. */
  hold(is: boolean): void {
    if (is === this.isHeld) return
    this.isHeld = is
    if (!is) return void this.toRead.push(...this.later.splice(0))
    const before = this.toRead.splice(0)
    if (this.workers.stop()) {
      before.push(...this.making.values())
      this.making.clear()
    }
    for (const wanted of before) if (wanted.target.isGone()) this.drop(wanted.order.id, true); else this.make(wanted)
  }
  failed(id: number): void {
    const wanted = this.wanted.get(id)
    this.making.delete(id)
    if (wanted?.order.kind !== Kind.BAR) return this.drop(id, true)
    // The frame is not the game's own, but that of a mod: it is made larger as any other window is.
    this.drop(id)
    this.ask(wanted.order, wanted, this.isFine ? 4 : 2, Kind.WINDOW)
  }
  /** It is done. Or it has failed, or nobody wants it any more: then those that belong to it are of no use either. */
  private drop(id: number, isLost = false): void {
    const wanted = this.wanted.get(id)
    if (!wanted) return
    this.wanted.delete(id)
    this.coming -= wanted.bytes
    if (!isLost) return
    const { target } = wanted
    target.isLost = true
    if (target.name) this.delete(target.name)
    target.name = null
  }
  there({ id, picture, isByCard = this.isByCard }: FromLarger['there']): void {
    const wanted = this.wanted.get(id)
    this.isByCard = isByCard
    this.making.delete(id)
    if (!wanted) return
    const { square, target } = wanted
    // A square has to be filled, and all layers of one texture are as large as each other, or it stays as it is.
    if (square && picture.width < square.wide) this.make(wanted)
    else if (!square && (target.width ??= picture.width) !== picture.width) this.drop(id, true)
    else this.toSend.push({ wanted, picture, parts: partsOf(picture, square), row: 0 })
  }

  /** The net works on the card, as long as nobody has heard otherwise. */
  private isByCard = 'gpu' in navigator
  /** It is at work there, and takes time from the pictures until all are made. On a processor, where it has minutes to do, it takes none from them. */
  get isMaking(): boolean { return this.isByCard && this.making.size > 0 }

  // ---- Between two pictures

  /** Also with the original's graphics: what a pack brings is packed then too. */
  get hasWork(): boolean { return this.toRead.length + this.reading.length + this.toSend.length + this.rising.size > 0 }
  /** A little of what is to be done on the card. Whoever draws has to look at all its states again. */
  work(): void {
    if (this.card.gl.isContextLost()) return
    this.rise()
    this.takeRead()
    if (this.reading.length < READING) this.read()
    for (let left = PIECE; left > 0 && this.toSend.length > 0;) left -= this.send()
  }

  /** Flat ones are bound with samplers, which know it from blurOf. */
  private rise(): void {
    const { gl } = this.card
    for (const [texture, { isFlat }] of this.rising) {
      const blur = this.blurOf(texture)
      if (!isFlat) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_LOD, blur / BLURS)
      }
      if (blur === 0) this.rising.delete(texture)
    }
  }

  /** The game's own picture as the card has unpacked it. The card is not waited for. */
  private read(): void {
    const wanted = this.toRead.shift()
    if (!wanted) return
    if (wanted.target.isGone()) return this.drop(wanted.order.id, true)
    const { gl } = this.card, { width, height, target } = wanted
    this.programs ??= { flat: program(gl, false), layers: program(gl, true) }
    if (!this.frame || this.frame.wide < width) {
      const { name, store } = (this.frame ??= { name: gl.createFramebuffer(), store: gl.createRenderbuffer(), wide: 0 })
      this.frame.wide = Math.max(WIDE, width)
      gl.bindRenderbuffer(gl.RENDERBUFFER, store)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, this.frame.wide, HIGH)
      gl.bindFramebuffer(gl.FRAMEBUFFER, name)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store)
    }
    const used = target.isFlat ? this.programs.flat : this.programs.layers
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame.name)
    gl.viewport(0, 0, width, height)
    gl.disable(gl.CULL_FACE)
    gl.colorMask(true, true, true, true) // The world leaves out how much of it one sees through.
    gl.useProgram(used)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindSampler(0, null)
    gl.bindTexture(target.isFlat ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, wanted.from)
    gl.uniform4i(gl.getUniformLocation(used, 'place'), wanted.x, wanted.y, wanted.layer, wanted.level)
    // A card counts levels from the first that is not left out. With one too many it reads past the end of most of them, and that is black.
    const less = target.less?.() ?? 0
    if (less > 0) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (less > 0) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, less)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
    gl.bufferData(gl.PIXEL_PACK_BUFFER, 4 * width * height, gl.STREAM_READ)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    this.reading.push({ wanted, buffer, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! })
    gl.flush()
  }
  private takeRead(): void {
    const { gl } = this.card
    while (this.reading.length > 0 && gl.getSyncParameter(this.reading[0]!.sync, gl.SYNC_STATUS) === gl.SIGNALED) {
      const { wanted, buffer, sync } = this.reading.shift()!, { order, width, height } = wanted, isMade = needsNet(order)
      if (this.isHeld && isMade) this.later.push(wanted)
      else {
        const points = new Uint8Array(4 * width * height)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, points)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
        if (isMade) this.making.set(order.id, wanted)
        this.workers.send('make', { order, width, height, points: points.buffer }, [points.buffer])
      }
      gl.deleteBuffer(buffer)
      gl.deleteSync(sync)
    }
  }

  /** All levels of a picture lie in one piece of memory. */
  private sent(): void { giveBack(this.toSend.shift()!.picture.levels[0]?.buffer) }
  /** A piece of the next larger picture, and how many bytes it had. */
  private send(): number {
    const now = this.toSend[0]!, { wanted: { order: { id }, target, layer }, picture } = now, { gl } = this.card
    if (target.isGone() || target.isLost) {
      this.sent()
      this.drop(id, true)
      return 0
    }
    const kind = target.isFlat ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY
    const isNew = target.name === null
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(kind, target.name ??= gl.createTexture())
    if (isNew) {
      const { width, height, levels } = target.size ?? { ...picture, levels: picture.levels.length }
      let bytes = 0
      for (let level = 0; level < levels; level++) bytes += 16 * Math.ceil((width >> level || 1) / 4) * Math.ceil((height >> level || 1) / 4) * target.layers
      this.bytes += bytes
      this.made.set(target.name, bytes)
      if (target.isFlat) gl.texStorage2D(kind, levels, picture.format, width, height)
      else gl.texStorage3D(kind, levels, picture.format, width, height, target.layers)
      ;[gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name, i) => { if (target.filters[i]) gl.texParameteri(kind, name, target.filters[i]) })
      // On what lies back the card else takes a level by the longer side of a point, and of a larger picture that is a softer one than the game's own.
      const along = gl.getExtension('EXT_texture_filter_anisotropic')
      if (along) gl.texParameterf(kind, along.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(along.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number))
    }
    const { level, x, y, width, height, bytes } = now.parts[0]!, pitch = 16 * Math.ceil(width / 4)
    const rows = Math.min(Math.ceil(height / 4) - now.row, Math.max(1, Math.floor(PIECE / pitch)))
    const piece = bytes.subarray(now.row * pitch, (now.row + rows) * pitch), top = 4 * now.row, high = Math.min(4 * rows, height - top)
    if (target.isFlat) gl.compressedTexSubImage2D(kind, level, x, y + top, width, high, picture.format, piece)
    else gl.compressedTexSubImage3D(kind, level, x, y + top, layer, width, high, 1, picture.format, piece)
    now.row += rows
    if (top + high < height) return piece.length
    now.row = 0
    now.parts.shift()
    if (now.parts.length > 0) return piece.length
    this.sent()
    this.drop(id)
    if (--target.missing === 0) {
      const { width } = now.wanted
      this.rising.set(target.name, { since: performance.now(), levels: target.more ?? Math.log2(picture.width / width), isFlat: target.isFlat })
      target.done(target.name)
    }
    return piece.length
  }
}

/** All levels, or those that go into a square of a larger texture. */
function partsOf({ width, height, levels }: Packed, square: Wanted['square']): Part[] {
  const own = levels.map((bytes, level) => ({ level, x: 0, y: 0, width: Math.max(1, width >> level), height: Math.max(1, height >> level), bytes }))
  if (!square) return own
  // The set of pictures may have a finer one than was asked for.
  const first = Math.log2(width / square.wide)
  return own.slice(first, first + square.levels).map(({ width, height, bytes }, level) => {
    // Everything here is a multiple of the four points of a block.
    const around = square.around >> level, [across, down, rim] = [width / 4, height / 4, around / 4]
    const x = (square.x >> level) - around, y = (square.y >> level) - around
    if (rim === 0) return { level: square.level + level, x, y, width, height, bytes }
    const wide = across + 2 * rim, high = down + 2 * rim, all = new Uint8Array(16 * wide * high)
    for (let row = 0; row < high; row++) {
      const from = 16 * across * ((row - rim + down) % down), to = 16 * wide * row
      all.set(bytes.subarray(from + 16 * (across - rim), from + 16 * across), to)
      all.set(bytes.subarray(from, from + 16 * across), to + 16 * rim)
      all.set(bytes.subarray(from, from + 16 * rim), to + 16 * (rim + across))
    }
    return { level: square.level + level, x, y, width: 4 * wide, height: 4 * high, bytes: all }
  })
}

/** Lays a texture onto the picture, point for point. */
function program(gl: WebGL2RenderingContext, hasLayers: boolean): WebGLProgram {
  const made = gl.createProgram()
  const add = (type: number, source: string): void => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  add(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }')
  add(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform highp ${hasLayers ? 'sampler2DArray' : 'sampler2D'} own;
uniform highp ivec4 place;
out vec4 colour;
void main() { colour = texelFetch(own, ${hasLayers ? 'ivec3(ivec2(gl_FragCoord.xy) + place.xy, place.z)' : 'ivec2(gl_FragCoord.xy) + place.xy'}, place.w); }`)
  gl.linkProgram(made)
  return made
}
