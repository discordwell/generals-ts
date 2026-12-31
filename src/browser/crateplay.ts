// The crate rust/draw in the worker that draws, on the card of the Direct3D that plays the tapes: d3d8play.ts gives it its turns. docs/rust-draw.md

import { Drawing } from '../rust/drawing.ts'
import { type CrateHere, VIEW_WORDS } from './d3d8play.ts'
import { TELL, TOLD } from './d3d8tape.ts'
import { OwnGrounds } from './ownpaint.ts'

export class CratePlayer implements CrateHere {
  private readonly gl: WebGL2RenderingContext
  private readonly module: WebAssembly.Module
  /** Null before the engine has said the first word to it, and from when the card is lost until it says it again. */
  drawing: Drawing | null = null
  /** Hears of each texture with which it draws. */
  onBound: ((texture: WebGLTexture | null) => void) | null = null
  private readonly begun = new Float32Array(VIEW_WORDS)
  /** How many of its units are in the picture. */
  visible = 0
  private isNew = true
  private enhance = 0
  private strength = 1
  readonly own: OwnGrounds

  constructor(gl: WebGL2RenderingContext, module: WebAssembly.Module) {
    this.gl = gl
    this.module = module
    this.own = new OwnGrounds(gl)
    new Drawing(gl, module).destroy() // Whoever cannot make one says so now.
  }

  /** How many of our own pictures are still being drawn: ownpaint.ts */
  get waiting(): number { return this.own.waiting }

  private get now(): Drawing | null { return this.gl.isContextLost() ? (this.drawing = null) : this.drawing }

  take(what: number, number: number, bytes: Uint8Array): void {
    this.isNew = true
    const name = TOLD[what]!
    if (name !== TOLD[TELL.RESTART]) return this.now?.tell(name, number, bytes)
    this.now?.destroy()
    this.drawing = this.gl.isContextLost() ? null : new Drawing(this.gl, this.module, texture => this.onBound?.(texture))
  }
  addTexture(number: number, texture: WebGLTexture, isFlat: boolean, filters: Iterable<number>): void { this.now?.addTexture(number, texture, isFlat, filters) }
  drawGround(part: number, turn: Float32Array, numbers: Float32Array, phase: number, enhance: number, strength: number): void {
    const drawing = this.now
    if (!drawing) return
    drawing.setEnhance(enhance, strength)
    if (enhance >> 8 >= 2) this.own.look(drawing)
    drawing.drawGround(part, turn, numbers, phase)
  }
  swapTexture(from: WebGLTexture, to: WebGLTexture): void { this.now?.swapTexture(from, to) }
  draw(stage: number, view: Float32Array, enhance: number, strength: number, kept: number): void {
    const drawing = this.now
    if (!drawing) return
    let isSame = !this.isNew && enhance === this.enhance && strength === this.strength
    for (let i = 0; i < VIEW_WORDS && isSame; i++) isSame = this.begun[i] === view[i]
    if (!isSame) {
      this.begun.set(view)
      this.isNew = false
      drawing.setEnhance(this.enhance = enhance, this.strength = strength)
      this.visible = drawing.begin(view)
    }
    drawing.drawPart(stage, kept)
  }
  open(width: number, height: number, enhance: number, strength: number): WebGLFramebuffer | null {
    this.now?.setEnhance(enhance, strength)
    return this.now?.openWorld(width, height) ?? null
  }
  darken(view: Float32Array, color: number, mask: number): void { this.now?.darkenWorld(view, color, mask) }
  beginWater(enhance: number): boolean {
    if ((enhance & 15) < 4 || !this.now) return false
    this.now.beginWater()
    return true
  }
  endWater(view: Float32Array): void { this.now?.endWater(view) }
  close(picture: WebGLFramebuffer): void { this.now?.closeWorld(picture) }
}
