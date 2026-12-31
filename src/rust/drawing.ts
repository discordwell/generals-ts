// The crate in a page or a worker: a canvas, and what is drawn on it.

import { glImports } from './gl.ts'
import { systemFor } from './system.ts'

interface Exports {
  memory: WebAssembly.Memory
  _initialize?(): void
  room(words: number): number
  add_model(): number
  add_animation(model: number): number
  add_skin(number: number): void
  set_weather(): number
  set_ground(): number
  set_shadows(way: number): void
  take_frame(): number
  draw(): number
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

/** The ways to draw them, by their numbers. docs/rust-draw.md */
export const SHADOWS = ['none', 'map', 'volumes'] as const
/** The number of the shroud among the skins */
export const SHROUD = 0xffffffff

export class Drawing {
  readonly gl: WebGL2RenderingContext
  private readonly crate: Exports

  constructor(gl: WebGL2RenderingContext, module: WebAssembly.Module) {
    this.gl = gl
    gl.getExtension('WEBGL_compressed_texture_s3tc')
    let crate: Exports | null = null
    const memory = (): WebAssembly.Memory => crate!.memory
    const system = systemFor(module, memory, { words: ['draw'], print: line => console.log(line) })
    const instance = new WebAssembly.Instance(module, { ...system, gl: glImports(gl, memory) })
    this.crate = crate = instance.exports as unknown as Exports
    crate._initialize?.()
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
  /** A block of format.rs */
  takeFrame(block: Uint32Array): void {
    this.put(block)
    if (!this.crate.take_frame()) throw new Error('This is no frame.')
  }
  /** `View` of scene.rs. How many units are in the picture. */
  draw(view: Float32Array): number {
    this.put(view)
    return this.crate.draw()
  }
}
