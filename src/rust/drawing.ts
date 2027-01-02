// The crate in a page or a worker: a canvas, and what is drawn on it.

import { GroundPart } from '../engine/crate.ts'
import { glImports } from './gl.ts'
import { systemFor } from './system.ts'

interface Exports {
  memory: WebAssembly.Memory
  _initialize?(): void
  begin_anew(): void
  room(words: number): number
  add_model(): number
  add_animation(model: number): number
  set_own(model: number, isAlways: number): number
  drop_own(model: number): void
  show_ours(): number
  is_there(model: number): number
  shows(model: number): number
  set_men(): number
  add_skin(number: number): void
  add_texture(number: number, texture: number, layers: number): void
  set_relief(number: number): number
  set_weather(): number
  set_ground(): number
  set_trees(): number
  set_props(): number
  set_tree_skin(texture: number): void
  set_own_tree(kind: number): number
  set_shadows(way: number): void
  set_enhance(number: number, strength: number): void
  prepare(number: number): number
  prepare_more(): void
  account(): number
  give_back(): void
  own_back(): void
  open_world(width: number, height: number): number
  darken_world(color: number, mask: number): number
  begin_water(): void
  clear_air(part: number): number
  end_water(): void
  close_world(to: number): void
  take_frame(): number
  take_effects(): number
  draw(): number
  begin(): number
  draw_part(part: number, kept: number): void
  draw_ground(part: number): void
  own_grounds(): number
  set_own_grounds(pictures: number): void
  paint_ground(kind: number, size: number, inBlocks: boolean): number
  pack_puff(size: number, form: number): number
  painted(): number
  paint_puff(kind: number, variant: number, size: number): number
  tell_puff(number: number): number
  set_own_puffs(texture: number): void
  add_tracks(count: number): number
  press_tracks(): void
  lay_on_roads(): void
  draw_tracks(): number
}

/** Pictures of one size and kind, one for each colour of a player or a single one. */
export interface Skin {
  width: number
  height: number
  levels: number
  layers: number
  internal: number
  /** 0 for a compressed one */
  format: number
  type: number
  minFilter: number
  magFilter: number
  wrapU: number
  wrapV: number
  /** All layers of the first level, then of the next */
  bytes: Uint8Array
}

/** By their numbers */
export const SHADOWS = ['none', 'volumes'] as const
/** The number of the shroud among the skins */
export const SHROUD = 0xffffffff
/** And of what lies on the ground where the crate draws alone */
export const TILES = 0xfffffffe, CLOUDS = 0xfffffffd, NOISE = 0xfffffffc

export class Drawing {
  readonly gl: WebGL2RenderingContext
  private readonly crate: Exports
  private readonly calls: ReturnType<typeof glImports>
  /** Of WebGL, by the numbers that the crate knows them by */
  private readonly objects: unknown[]
  /** Those that somebody else has made. */
  private readonly borrowed = new Set<WebGLTexture | WebGLFramebuffer>()

  /** Without a card for whoever only wants `paintGround`. `last`: one that is destroyed, with the same card and the same `onBound`. This one begins in its memory. */
  constructor(gl: WebGL2RenderingContext | null, module: WebAssembly.Module, onBound?: (texture: WebGLTexture | null) => void, last: Drawing | null = null) {
    this.gl = gl!
    this.objects = last?.objects ?? [null]
    this.objects.length = 1
    gl?.getExtension('WEBGL_compressed_texture_s3tc')
    if (last) {
      this.crate = last.crate
      this.calls = last.calls
      this.calls.begin_anew!()
      this.crate.begin_anew()
      return
    }
    let crate: Exports | null = null
    const memory = (): WebAssembly.Memory => crate!.memory
    const system = systemFor(module, memory, { words: ['draw'], print: line => console.log(line) })
    this.calls = glImports(gl!, memory, this.objects, onBound)
    const instance = new WebAssembly.Instance(module, { ...system, gl: this.calls })
    this.crate = crate = instance.exports as unknown as Exports
    crate._initialize?.()
  }

  /** Gives back what it has on the card. Nothing may be asked of it behind that. */
  destroy(): void {
    const { gl } = this
    for (const object of this.objects) {
      if (this.borrowed.has(object as WebGLTexture)) continue
      if (object instanceof WebGLTexture) gl.deleteTexture(object)
      else if (object instanceof WebGLBuffer) gl.deleteBuffer(object)
      else if (object instanceof WebGLVertexArrayObject) gl.deleteVertexArray(object)
      else if (object instanceof WebGLProgram) {
        for (const shader of gl.getAttachedShaders(object) ?? []) gl.deleteShader(shader) // Of one that nobody has drawn with yet
        gl.deleteProgram(object)
      }
      else if (object instanceof WebGLFramebuffer) gl.deleteFramebuffer(object)
      else if (object instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(object)
    }
    this.objects.length = 1
  }

  /** For tools: what the card works out for the last picture, eight words for each pass, kind and level: `Scene::account` of rust/draw/src/scene.rs */
  account(): Uint32Array {
    const count = this.crate.account(), at = this.crate.room(count)
    return new Uint32Array(this.crate.memory.buffer, at, count).slice()
  }

  private put(...parts: (Uint32Array | Float32Array | Uint8Array)[]): void {
    const size = parts.reduce((sum, part) => sum + part.byteLength, 0)
    let at = this.crate.room(Math.ceil(size / 4))
    const memory = new Uint8Array(this.crate.memory.buffer)
    for (const part of parts) {
      memory.set(new Uint8Array(part.buffer, part.byteOffset, part.byteLength), at)
      at += part.byteLength
    }
  }
  /** One of the functions of rust/drawpage by its name, with what it takes as bytes. */
  tell(name: 'add_model' | 'add_animation' | 'add_skin' | 'set_weather' | 'set_ground' | 'set_shadows' | 'take_frame' | 'take_effects' | 'set_trees' | 'tell_puff' | 'set_relief' | 'add_tracks' | 'set_props', number: number, bytes: Uint8Array): void {
    this.put(bytes)
    if (name === 'set_trees') this.areTreesNew = true
    const answer = (this.crate[name] as (number: number) => number | undefined)(number)
    if (answer !== undefined && (name.startsWith('add_') && name !== 'add_tracks' ? answer < 0 : !answer)) throw new Error(`The crate does not take it: ${name}`)
  }
  /** A model of our own in the place of the one with this number, as fitOwnModel (src/formats/ownmodel.ts) has laid it. False if it does not fit: then the game's own stays. `isAlways`: also with the original's graphics, as what a pack brings. */
  setOwn(model: number, words: Uint32Array, less: Uint32Array | null = null, isAlways = false): boolean {
    this.put(words, less ?? new Uint32Array(0))
    return this.crate.set_own(model, Number(isAlways)) !== 0
  }
  /** The game's own stands there again. */
  dropOwn(model: number): void { this.crate.drop_own(model) }
  /** A tree of our own in the place of this kind, as wordsOfTree (src/formats/owntree.ts) has it. False: there is no such kind any more. */
  setOwnTree(kind: number, words: Uint32Array): boolean {
    this.put(words)
    return this.crate.set_own_tree(kind) !== 0
  }
  /** A model of our own is seen from now on since its programs are there, and the picture that has begun is an old one. */
  showOurs(): boolean { return this.crate.show_ours() !== 0 }
  /** Somebody in the newest frame has this model. */
  isThere(model: number): boolean { return this.crate.is_there(model) !== 0 }
  /** One of ours stands in the place of this model, as the better graphics are set. */
  shows(model: number): boolean { return this.crate.shows(model) !== 0 }
  /** The skeleton and the movements of our own men (src/formats/movements.ts), before the first of them. */
  setMen(words: Uint32Array): void {
    this.put(words)
    if (!this.crate.set_men()) throw new Error('These are no movements.')
  }
  private wellDone(number: number, what: string): number {
    if (number < 0) throw new Error(`This is no ${what}.`)
    return number
  }

  /** The number that a unit's row gives as its look */
  addModel(words: Uint32Array): number {
    this.put(words)
    return this.wellDone(this.crate.add_model(), 'model')
  }
  /** The number that a unit's row gives as its animation */
  addAnimation(model: number, poses: Float32Array): number {
    this.put(poses)
    return this.wellDone(this.crate.add_animation(model), 'animation')
  }
  addSkin(number: number, { width, height, levels, layers, internal, format, type, minFilter, magFilter, wrapU, wrapV, bytes }: Skin): void {
    this.put(new Uint32Array([width, height, levels, layers, internal, format, type, minFilter, magFilter, wrapU, wrapV]), bytes)
    this.crate.add_skin(number)
  }
  /** The same for a texture that is on the card already, by its filters for smaller and larger ones and what is beyond its edges. One without layers is flat and stays its owner's: the shroud. */
  addTexture(number: number, texture: WebGLTexture, layers: number, [minFilter, magFilter, wrapU, wrapV]: Iterable<number>): void {
    const { gl } = this, isFlat = layers === 0, target = isFlat ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY
    if (isFlat) this.borrowed.add(texture)
    gl.bindTexture(target, texture)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, minFilter!)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, magFilter!)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrapU!)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrapV!)
    this.crate.add_texture(number, this.numberOf(texture), layers)
  }
  /** The crate goes on with the number that it has. */
  swapTexture(from: WebGLTexture, to: WebGLTexture): void {
    const number = this.objects.indexOf(from)
    if (number > 0) this.objects[number] = to
  }
  /** A bit for each kind of ground that the map has and that we have drawn ourselves: rust/paint */
  ownGrounds(): number { return this.crate.own_grounds() }
  /** An array with three layers for each, and which of them each kind is, or -1: src/browser/ownpaint.ts */
  setOwnGrounds(pictures: WebGLTexture, layers: Int32Array): void {
    this.borrowed.add(pictures)
    this.put(new Uint32Array(layers))
    this.crate.set_own_grounds(this.numberOf(pictures))
  }
  /** Puffs of our own, a layer for each variant of each kind, and the shape of each kind: src/browser/ownpaint.ts. Null: there are none any more. */
  setOwnPuffs(texture: WebGLTexture | null, shapes: Float32Array): void {
    if (texture) this.borrowed.add(texture)
    this.put(shapes)
    this.crate.set_own_puffs(texture ? this.numberOf(texture) : 0)
  }
  /** Four bytes for each point: `Points` of rust/paint/src/puff.rs */
  paintPuff(kind: number, variant: number, size: number): Uint8Array<ArrayBuffer> { return this.taken(this.crate.paint_puff(kind, variant, size)) }
  /** The one that was painted last, with all levels: `packed_puff` of rust/drawpage/src/larger.rs */
  packPuff(size: number, form: number): Uint8Array<ArrayBuffer> { return this.taken(this.crate.pack_puff(size, form)) }
  /** All levels of a ground: `packed_ground` of rust/drawpage/src/larger.rs */
  paintGround(kind: number, size: number, inBlocks: boolean): Uint8Array<ArrayBuffer> { return this.taken(this.crate.paint_ground(kind, size, inBlocks)) }
  /** What was painted last, so many words. */
  private taken(words: number): Uint8Array<ArrayBuffer> {
    return new Uint8Array(this.crate.memory.buffer as ArrayBuffer, this.crate.painted(), 4 * words).slice()
  }
  /** `Weather` of scene.rs */
  setWeather(weather: Float32Array): void {
    this.put(weather)
    if (!this.crate.set_weather()) throw new Error('This is no weather.')
  }
  /** `GroundHead` of ground.rs and what comes behind it */
  setGround(words: Uint32Array): void {
    this.put(words)
    if (!this.crate.set_ground()) throw new Error('This is no ground.')
  }
  setShadows(way: (typeof SHADOWS)[number]): void { this.crate.set_shadows(SHADOWS.indexOf(way)) }
  /** What of the better graphics is on: enhance.ts. And how much of the highest step of its light, from 0 to 1 */
  setEnhance(number: number, strength = 1): void { this.crate.set_enhance(number, strength) }
  /** What only the better graphics need goes from the card, and is made anew when they come again. */
  giveBack(): void { this.crate.give_back() }
  /** The pictures of our own models are on the card again, so they stand in the place of the game's once more. */
  ownBack(): void { this.crate.own_back() }
  /** Has the programs built that this needs for all that is known now, beside whoever draws, and says how many are still to come. */
  prepare(number: number): number { return this.crate.prepare(number) }
  /** Behind a picture that somebody has seen: a program more of those that are for later. */
  prepareMore(): void { this.crate.prepare_more() }
  /** A block of format.rs */
  takeFrame(block: Uint32Array): void {
    this.put(block)
    if (!this.crate.take_frame()) throw new Error('This is no frame.')
  }
  /** `EffectsHead` of effects.rs and what comes behind it. */
  takeEffects(...block: Uint32Array[]): void {
    this.put(...block)
    if (!this.crate.take_effects()) throw new Error('These are no effects.')
  }
  /** `View` of scene.rs. Nothing is drawn yet. How many units are in the picture. */
  begin(view: Float32Array): number {
    this.put(view)
    return this.crate.begin()
  }
  /** `Part` of scene.rs, in their order, of the picture that has begun. */
  drawPart(part: number, kept: number): void { this.crate.draw_part(part, kept) }
  /** A part of the ground or what stands on it (GroundPart of src/engine/crate.ts), with the states and textures of whoever asks: `Turn` of ground.rs, and its numbers. */
  drawGround(part: number, turn: Float32Array, numbers: Float32Array, phase: number): void {
    if (part === GroundPart.TREES) this.lookForTrees()
    new Uint32Array(turn.buffer, turn.byteOffset)[37] = numbers.length
    turn[38] = phase
    this.put(turn, numbers)
    this.crate.draw_ground(part)
  }
  /** The picture of the trees, as it is bound where they are drawn: with it they throw their shade before the next picture (enhance_green.rs). */
  private lookForTrees(): void {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0)
    const skin = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null
    if (!skin || (skin === this.treeSkin && !this.areTreesNew)) return
    this.treeSkin = skin
    this.areTreesNew = false
    this.borrowed.add(skin)
    this.crate.set_tree_skin(this.numberOf(skin))
  }
  private treeSkin: WebGLTexture | null = null
  private areTreesNew = true
  /** Tracks of vehicles are pressed into the ground of the picture that comes next: before anything of it is drawn, since a card that draws in tiles should not leave it again. enhance_tracks.rs */
  pressTracks(view: Float32Array): void {
    this.put(view)
    this.crate.press_tracks()
  }
  /** Sand from beside a road and the light of windows, before the marks of blasts are drawn */
  layOnRoads(view: Float32Array): void {
    this.put(view)
    this.crate.lay_on_roads()
  }
  /** What vehicles leave on roads and bridges. False: the crate has none of its own, and the original's are to be seen. */
  drawTracks(view: Float32Array): boolean {
    this.put(view)
    return this.crate.draw_tracks() !== 0
  }
  /** The better light has the world drawn into this framebuffer until it is closed: enhance_light.rs. Null: its step needs none. */
  openWorld(width: number, height: number): WebGLFramebuffer | null { return this.objects[this.crate.open_world(width, height)] as WebGLFramebuffer | null }
  /** `color` is that of a shadow, as Direct3D has it, and `mask` says where in the stencil buffer they are. From then on the world is drawn into this framebuffer. */
  darkenWorld(view: Float32Array, color: number, mask: number): WebGLFramebuffer | null {
    this.put(view)
    return this.objects[this.crate.darken_world(color, mask)] as WebGLFramebuffer | null
  }
  /** What is drawn until `endWater` is water, writes its depth and leaves something in the stencil buffer, which is empty now. */
  beginWater(): void { this.crate.begin_water() }
  /** `Scene::air`, or `Scene::pale_sign`, or null where it stays as the map has it */
  air(isSign = false): readonly number[] | null {
    const air = [0, 1, 2].map(part => this.crate.clear_air(isSign ? part + 3 : part))
    return air[0]! > 0 ? air : null
  }
  endWater(view: Float32Array): void {
    this.put(view)
    this.crate.end_water()
  }
  /** Null is the canvas. */
  closeWorld(to: WebGLFramebuffer | null): void {
    if (to) this.borrowed.add(to)
    this.crate.close_world(to ? this.numberOf(to) : 0)
  }
  private numberOf(object: unknown): number {
    const known = this.objects.indexOf(object)
    return known > 0 ? known : this.objects.push(object) - 1
  }
  /** `View` of scene.rs. How many units are in the picture. */
  draw(view: Float32Array): number {
    this.put(view)
    return this.crate.draw()
  }
}
